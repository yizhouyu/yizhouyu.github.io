"""Read and rewrite the vlog links in scratch-map's visited.js (the rows of his own trips) without touching anything else.

The template repository (https://github.com/yizhouyu/scratch-map) knows nothing about the video catalog: this module lives on
this site's side only and edits nothing but the `vlog:` values of the rows (and, for a new regional playlist, one entry of
`const PL`). Everything else in the file, comments and spacing included, comes back byte for byte.

A trip is found by its key: "<when> <place code>", e.g. "2026-11 GTM" or "2026-10 US-NV" (a row's `when` and any code in its
`where`). For a row that gives each place its own words, the key names the place whose link is meant.
"""
import re

YT = "https://www.youtube.com/watch?v="


def _skip_string(s, i):
    q = s[i]
    i += 1
    while s[i] != q:
        i += 2 if s[i] == "\\" else 1
    return i + 1


def _match(s, i):
    """Index just past the bracket that closes the one at s[i] (strings and // comments skipped)."""
    depth = 0
    while True:
        c = s[i]
        if c in "'\"`":
            i = _skip_string(s, i)
            continue
        if s.startswith("//", i):
            i = s.index("\n", i)
            continue
        if c in "{[(":
            depth += 1
        elif c in "}])":
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1


def _keys(s, a, z):
    """Top-level `key: value` pairs of the object s[a:z] (a just past '{', z at '}'): {key: (start, end) of the value}."""
    out, i = {}, a
    while i < z:
        m = re.compile(r"\s*(?:'([^']+)'|\"([^\"]+)\"|([A-Za-z_$][\w$]*))\s*:\s*").match(s, i)
        if not m:
            break
        key = m.group(1) or m.group(2) or m.group(3)
        v = j = m.end()
        while j < z and s[j] not in ",}":
            if s[j] in "'\"`":
                j = _skip_string(s, j)
            elif s[j] in "{[(":
                j = _match(s, j)
            else:
                j += 1
        end = j
        while s[end - 1] in " \n":
            end -= 1
        out[key] = (v, end)
        i = j + 1
    return out


class Visited:
    def __init__(self, text):
        self.text = text
        a = text.index("const PL = {")
        self.pl_span = (a, _match(text, a + len("const PL = ")))
        self.pl = {k: re.search(r"list\('([^']+)'\)", text[v:e]).group(1)
                   for k, (v, e) in _keys(text, self.pl_span[0] + len("const PL = {"), self.pl_span[1] - 1).items()}
        self.slots = self._slots()

    def _slots(self):
        """One slot per place link: {key, when, codes, row, vlog: (start, end) or None, insert: index where a new vlog goes}."""
        t = self.text
        a = t.index("[", t.index("export const TRIPS"))
        z, i, slots = _match(t, a) - 1, a + 1, []
        while i < z:
            if t.startswith("//", i):
                i = t.index("\n", i)
            elif t[i] == "{":
                e = _match(t, i)
                row = _keys(t, i + 1, e - 1)
                when = t[slice(*row["when"])].strip("'") if "when" in row else ""
                w0, w1 = row["where"]
                if t[w0] == "[":
                    codes = re.findall(r"'([^']+)'", t[w0:w1])
                    slots.append(dict(when=when, codes=codes, row=(i, e), vlog=row.get("vlog"), insert=self._end(i, e)))
                else:
                    for code, (p0, p1) in _keys(t, w0 + 1, w1 - 1).items():
                        place = _keys(t, p0 + 1, p1 - 1)
                        slots.append(dict(when=when, codes=[code], row=(i, e), vlog=place.get("vlog"), insert=self._end(p0, p1)))
                i = e
            else:
                i += 1
        return slots

    def _end(self, a, e):
        """Where `, vlog: …` goes in the object t[a:e]: just after its last value."""
        j = e - 1
        while self.text[j - 1] in " \n":
            j -= 1
        return j

    def find(self, key):
        """Indexes of the slots a trip key names (one, unless the file has two trips that month for that place)."""
        when, code = key.split(" ", 1)
        return [i for i, s in enumerate(self.slots) if s["when"] == when and code in s["codes"]]

    def row_to(self, slot):
        """The row's `to` month, or None."""
        m = re.search(r"\bto: '([^']+)'", self.text[slot["row"][0]:slot["row"][1]])
        return m.group(1) if m else None

    def value(self, slot):
        """The link of a slot as (video id or None, playlist id or None, source text); None when the slot has no link."""
        if not slot["vlog"]:
            return None
        src = self.text[slice(*slot["vlog"])]
        m = re.fullmatch(r"yt\('([^']+)'\)", src)
        if m:
            return (m.group(1), None, src)
        m = re.fullmatch(r"PL\.(\w+)", src)
        if m:
            return (None, self.pl.get(m.group(1)), src)
        m = re.fullmatch(r"from\('([^']+)',\s*PL\.(\w+)\)", src)
        if m:
            return (m.group(1), self.pl.get(m.group(2)), src)
        m = re.fullmatch(r"list\('([^']+)'\)", src)
        if m:
            return (None, m.group(1), src)
        m = re.search(r"[?&]v=([\w-]{11})", src)
        p = re.search(r"[?&]list=([\w-]+)", src)
        return (m.group(1) if m else None, p.group(1) if p else None, src)

    def pl_key(self, playlist_id, name_en=None):
        """The PL entry for a playlist, adding one (named from its English title) when the file has none yet."""
        for k, v in self.pl.items():
            if v == playlist_id:
                return k
        words = re.findall(r"[A-Za-z]+", name_en or playlist_id)
        k = (words[0].lower() + "".join(w.capitalize() for w in words[1:])) if words else "p" + playlist_id[-6:]
        while k in self.pl:
            k += "2"
        a, z = self.pl_span
        body = self.text[a:z - 1].rstrip()
        sep = "" if body.endswith(",") else ","
        self.text = self.text[:a] + body + sep + "\n  " + k + ": list('" + playlist_id + "'),\n" + self.text[z - 1:]
        self.__init__(self.text)
        return k

    def set(self, slot_index, src):
        """Put `src` (a JS expression: yt('…'), PL.x, from('…', PL.x)) as the link of a slot; None removes the link."""
        s = self.slots[slot_index]
        t = self.text
        if s["vlog"]:
            v0, v1 = s["vlog"]
            if src is None:
                k = t.rindex(",", 0, v0)  # drop ", vlog: …"
                t = t[:k] + t[v1:]
            else:
                t = t[:v0] + src + t[v1:]
        elif src is not None:
            t = t[:s["insert"]] + ", vlog: " + src + t[s["insert"]:]
        self.__init__(t)
