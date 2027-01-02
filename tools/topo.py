#!/usr/bin/env python3
"""The contour lines behind the page heads (the white sheet .bh of the soft look).

One piece of terrain, drawn once: a height function is sampled on a grid, its contour lines are taken with marching
squares (so two lines can never cross: they are level sets of the same function), smoothed into cubic curves and
written as a small SVG. The SVG goes into the CSS as a data: URI mask (no extra request, nothing to load late), between
the markers `/* topo:start */` and `/* topo:end */`; each page only has an empty `<span class="topo">` and moves the
summit to where it fits through `--tx` / `--ty` (`--ts` scale, `--tr` turn; `--fade` and `--clip` keep the lines off the words).

    python3 tools/topo.py                 # rewrite the block in assets/site.css
    python3 tools/topo.py --css other.css # also (or instead) rewrite the block in another CSS file (the /weeks/ app)
    python3 tools/topo.py --svg out.svg   # also write the drawing as a plain file, for looking at it
    python3 tools/topo.py --check         # exit 1 if a CSS block is stale or two lines touch

Terrain coordinates are CSS pixels at scale 1 with the summit at (0, 0). The parameters are in TERRAIN below.
No dependencies beyond the standard library; the output is the same on every run.
"""
import argparse
import math
import re
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent

TERRAIN = {
    # the window of terrain that is drawn (px, summit at 0,0): left, top, right, bottom
    'box': (-600, -380, 440, 560),
    'grid': 3.0,                       # sampling step of the height function (px)
    # the ground: a sum of bumps that fall off like cones with a soft foot (exp of the distance):
    # (x, y, height, radius along, radius across, angle in degrees)
    'bumps': [
        (0, 0, 1.00, 200, 165, 70),        # the summit, a little taller than wide
        (135, 335, 0.72, 140, 110, 20),    # a lower second peak down and to the right; a saddle lies between the two
        (75, 170, 0.14, 170, 55, 65),      # the ridge joining them, bent a little off the straight line
        (-240, 200, 0.30, 320, 120, 150),  # a long spur falling to the lower left
        (180, -220, 0.12, 170, 100, 30),   # a shoulder behind the summit
    ],
    'soft': 0.12,                      # rounds the tip of each cone (0 = pointed): small, so rings go on to near the top
    'tilt': (0.00012, 0.0),            # the whole ground rises slowly to the right (per px, x and y)
    'wobble': (16, 760, 1.3),          # a soft wobble (px, wavelength px, phase): keeps lines from looking drawn with a compass
    # lines at equal steps of height, like a survey map: first, step, count (spacing widens away from the summit);
    # the last one is a small ring just under the top of the summit
    'levels': (0.06, 0.046, 25),
    'index': 5,                        # every 5th line is a little heavier
    'tol': 1.6,                        # how far the smoothed curve may stray from the traced line (px)
}


def height(T):
    """Return h(x, y), the height of the ground; the lines are its level sets (h = level)."""
    bumps = []
    for x, y, hgt, ra, rc, ang in T['bumps']:
        c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang))
        bumps.append((x, y, hgt, 1 / (2 * ra * ra), 1 / (2 * rc * rc), c, s))
    tx, ty = T['tilt']
    wa, wl, wp = T['wobble']
    soft = T['soft']
    k = 2 * math.pi / wl

    def h(x, y):
        # the wobble moves the point a little before the ground is read, so every line bends the same gentle way
        x2 = x + wa * math.sin(k * y + wp) + wa * .6 * math.sin(k * 1.7 * (x + y) + 2 * wp)
        y2 = y + wa * math.sin(k * .8 * x + 2.2 * wp) + wa * .6 * math.sin(k * 1.3 * (x - y) + wp)
        v = tx * x2 + ty * y2
        for bx, by, hgt, ia, ic, c, s in bumps:
            dx, dy = x2 - bx, y2 - by
            u, w = dx * c + dy * s, -dx * s + dy * c
            v += hgt * math.exp(soft - math.sqrt(2 * (u * u * ia + w * w * ic) + soft * soft))
        return v
    return h


def levels(T):
    first, step, n = T['levels']
    return [first + step * k for k in range(n)]


def trace(grid, xs, ys, level):
    nx, ny = len(xs), len(ys)
    pts = {}

    def edge(i, j, horiz):
        key = (i, j, horiz)
        if key not in pts:
            if horiz:   # between (i, j) and (i+1, j)
                a, b = grid[j][i], grid[j][i + 1]
                t = (level - a) / (b - a)
                pts[key] = (xs[i] + t * (xs[i + 1] - xs[i]), ys[j])
            else:       # between (i, j) and (i, j+1)
                a, b = grid[j][i], grid[j + 1][i]
                t = (level - a) / (b - a)
                pts[key] = (xs[i], ys[j] + t * (ys[j + 1] - ys[j]))
        return key

    nbr = {}

    def link(a, b):
        nbr.setdefault(a, []).append(b)
        nbr.setdefault(b, []).append(a)

    for j in range(ny - 1):
        row, row2 = grid[j], grid[j + 1]
        for i in range(nx - 1):
            a, b, c, d = row[i], row[i + 1], row2[i + 1], row2[i]   # tl, tr, br, bl
            code = (a > level) | ((b > level) << 1) | ((c > level) << 2) | ((d > level) << 3)
            if code in (0, 15):
                continue
            T, R, B, L = (i, j, True), (i + 1, j, False), (i, j + 1, True), (i, j, False)
            if code in (5, 10):
                centre = (a + b + c + d) / 4 > level
                if code == 5:   # tl and br inside
                    pairs = [(T, R), (B, L)] if not centre else [(T, L), (B, R)]
                else:           # tr and bl inside
                    pairs = [(T, L), (B, R)] if not centre else [(T, R), (B, L)]
            else:
                e = {1: (T, L), 2: (T, R), 3: (L, R), 4: (R, B), 6: (T, B), 7: (L, B), 8: (L, B),
                     9: (T, B), 11: (R, B), 12: (L, R), 13: (T, R), 14: (T, L)}[code]
                pairs = [e]
            for p, q in pairs:
                link(edge(*p), edge(*q))

    seen = set()
    lines = []
    # open lines start at an end (one neighbour); then closed loops
    starts = [k for k, v in nbr.items() if len(v) == 1] + list(nbr)
    for s in starts:
        if s in seen:
            continue
        line = [s]
        seen.add(s)
        prev, cur = None, s
        while True:
            nxt = [n for n in nbr[cur] if n != prev and n not in seen]
            if not nxt:
                if len(nbr[cur]) == 2 and s in nbr[cur] and len(line) > 2:
                    line.append(s)   # closed
                break
            prev, cur = cur, nxt[0]
            seen.add(cur)
            line.append(cur)
        lines.append([pts[k] for k in line])
    return lines


def smooth_dense(line, closed, passes=8):
    """Remove the grid's jaggies: a light Laplacian smoothing (ends kept)."""
    pts = line[:-1] if closed else line[:]
    n = len(pts)
    for _ in range(passes):
        out = []
        for i in range(n):
            if not closed and (i == 0 or i == n - 1):
                out.append(pts[i])
                continue
            p0, p1, p2 = pts[(i - 1) % n], pts[i], pts[(i + 1) % n]
            out.append(((p0[0] + 2 * p1[0] + p2[0]) / 4, (p0[1] + 2 * p1[1] + p2[1]) / 4))
        pts = out
    return pts + [pts[0]] if closed else pts


def resample(pts, spacing):
    out = [pts[0]]
    acc = 0.0
    for a, b in zip(pts, pts[1:]):
        seg = math.dist(a, b)
        while acc + seg >= spacing:
            t = (spacing - acc) / seg
            a = (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]))
            out.append(a)
            seg = math.dist(a, b)
            acc = 0.0
        acc += seg
    if math.dist(out[-1], pts[-1]) > spacing * .3:
        out.append(pts[-1])
    else:
        out[-1] = pts[-1]
    return out


def cr_point(p0, p1, p2, p3, t):
    c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
    c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
    u = 1 - t
    return (u ** 3 * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t ** 3 * p2[0],
            u ** 3 * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t ** 3 * p2[1])


def fit(dense, closed, tol, maxlen=90.0, step=4.0):
    """Pick few points on the dense line so that a uniform Catmull-Rom spline through them stays within tol.
    Uniform spacing keeps the spline well behaved, so the points are evenly spaced and the spacing is the largest
    that still fits (per line)."""
    total = sum(math.dist(a, b) for a, b in zip(dense, dense[1:]))
    fine = resample(dense, 2.0)
    best = None
    lo = 8.0
    s = maxlen
    while s >= lo:
        n = max(3 if not closed else 4, round(total / s))
        sp = total / n
        keys = resample(dense, sp)
        if closed:
            keys = keys[:-1]
        if spline_err(keys, closed, fine, per=max(10, int(sp / 1.5))) <= tol:
            best = keys
            break
        s *= 0.85
    if best is None:
        best = resample(dense, lo)[:-1] if closed else resample(dense, lo)
    return best


def spline_pts(keys, closed, per=12):
    n = len(keys)
    out = []
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        if closed:
            p0, p1, p2, p3 = keys[(i - 1) % n], keys[i], keys[(i + 1) % n], keys[(i + 2) % n]
        else:
            p0 = keys[i - 1] if i > 0 else (2 * keys[0][0] - keys[1][0], 2 * keys[0][1] - keys[1][1])
            p1, p2 = keys[i], keys[i + 1]
            p3 = keys[i + 2] if i + 2 < n else (2 * keys[-1][0] - keys[-2][0], 2 * keys[-1][1] - keys[-2][1])
        for k in range(per):
            out.append(cr_point(p0, p1, p2, p3, k / per))
    out.append(keys[0] if closed else keys[-1])
    return out


def spline_err(keys, closed, fine, per=10):
    sp = spline_pts(keys, closed, per=per)
    grid = {}
    cell = 12.0
    for p in sp:
        grid.setdefault((int(p[0] // cell), int(p[1] // cell)), []).append(p)
    worst = 0.0
    for q in fine[::2]:
        cx, cy = int(q[0] // cell), int(q[1] // cell)
        best = 1e9
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for p in grid.get((cx + dx, cy + dy), ()):
                    dd = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2
                    if dd < best:
                        best = dd
        worst = max(worst, math.sqrt(best))
    return worst


def fmt(v):
    r = round(v * 2) / 2
    s = ('%d' % r) if r == int(r) else ('%.1f' % r)
    return s.replace('0.', '.') if s.startswith('0.') else s.replace('-0.', '-.')


def path_d(keys, closed, origin):
    """Uniform Catmull-Rom through keys as cubic curves; after the first segment S (the reflected control point is
    exactly the Catmull-Rom one), in relative coordinates rounded to half a pixel."""
    ox, oy = origin
    n = len(keys)
    k = [(x - ox, y - oy) for x, y in keys]
    segs = []
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        if closed:
            p0, p1, p2, p3 = k[(i - 1) % n], k[i], k[(i + 1) % n], k[(i + 2) % n]
        else:
            p0 = k[i - 1] if i > 0 else (2 * k[0][0] - k[1][0], 2 * k[0][1] - k[1][1])
            p1, p2 = k[i], k[i + 1]
            p3 = k[i + 2] if i + 2 < n else (2 * k[-1][0] - k[-2][0], 2 * k[-1][1] - k[-2][1])
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        segs.append((p1, c1, c2, p2))
    # snap the points to the half-pixel grid first, so relative numbers add up exactly
    snap = lambda p: (round(p[0] * 2) / 2, round(p[1] * 2) / 2)
    out = []
    cur = snap(segs[0][0])
    out.append('M%s %s' % (fmt(cur[0]), fmt(cur[1])))
    flat = []   # the curve as drawn, for the crossing check
    first = True
    for p1, c1, c2, p2 in segs:
        c1s, c2s, p2s = snap(c1), snap(c2), snap(p2)
        rel = lambda p: '%s %s' % (fmt(p[0] - cur[0]), fmt(p[1] - cur[1]))
        if first:
            out.append('c' + ' '.join([rel(c1s), rel(c2s), rel(p2s)]))
            first = False
        else:
            out.append('s' + ' '.join([rel(c2s), rel(p2s)]))
            c1s = (2 * cur[0] - prev_c2[0], 2 * cur[1] - prev_c2[1])   # what S actually draws
        for t in range(12):
            tt = t / 12
            u = 1 - tt
            flat.append((u ** 3 * cur[0] + 3 * u * u * tt * c1s[0] + 3 * u * tt * tt * c2s[0] + tt ** 3 * p2s[0] + ox,
                         u ** 3 * cur[1] + 3 * u * u * tt * c1s[1] + 3 * u * tt * tt * c2s[1] + tt ** 3 * p2s[1] + oy))
        prev_c2 = c2s
        cur = p2s
    flat.append((cur[0] + ox, cur[1] + oy))
    if closed:
        out.append('z')
    d = ''.join(out)
    d = re.sub(r' -', '-', d)
    return d, flat


def build(T):
    f = height(T)
    x0, y0, x1, y1 = T['box']
    step = T['grid']
    nx = int((x1 - x0) / step) + 1
    ny = int((y1 - y0) / step) + 1
    xs = [x0 + i * step for i in range(nx)]
    ys = [y0 + j * step for j in range(ny)]
    grid = [[f(x, y) for x in xs] for y in ys]
    out = []
    for k, lv in enumerate(levels(T)):
        for line in trace(grid, xs, ys, lv):
            closed = len(line) > 3 and line[0] == line[-1]
            length = sum(math.dist(a, b) for a, b in zip(line, line[1:]))
            if length < 40:
                continue   # no crumbs at the edge of the window
            dense = smooth_dense(line, closed)
            keys = fit(dense, closed, T['tol'])
            n = len(levels(T))
            out.append({'k': k, 'level': lv, 'closed': closed, 'keys': keys,
                        'index': (n - 1 - k) % T['index'] == 0})
    return out


def crossings(curves):
    """Count places where two drawn curves (or one with itself) cross or come closer than 0.5 px."""
    segs = []
    for ci, c in enumerate(curves):
        pts = c['flat']
        for si, (a, b) in enumerate(zip(pts, pts[1:])):
            segs.append((ci, si, a, b, len(pts) - 1, c['closed']))
    cell = 8.0
    grid = {}
    for idx, (_, _, a, b, _, _) in enumerate(segs):
        for gx in range(int(min(a[0], b[0]) // cell), int(max(a[0], b[0]) // cell) + 1):
            for gy in range(int(min(a[1], b[1]) // cell), int(max(a[1], b[1]) // cell) + 1):
                grid.setdefault((gx, gy), []).append(idx)

    def cross(p, q, r, s):
        def orient(a, b, c):
            return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        d1, d2, d3, d4 = orient(r, s, p), orient(r, s, q), orient(p, q, r), orient(p, q, s)
        return (d1 > 0) != (d2 > 0) and (d3 > 0) != (d4 > 0)

    def segdist(p, q, r, s):
        def pd(pt, a, b):
            vx, vy = b[0] - a[0], b[1] - a[1]
            L = vx * vx + vy * vy or 1e-12
            t = max(0, min(1, ((pt[0] - a[0]) * vx + (pt[1] - a[1]) * vy) / L))
            return math.dist(pt, (a[0] + t * vx, a[1] + t * vy))
        return min(pd(p, r, s), pd(q, r, s), pd(r, p, q), pd(s, p, q))

    bad = []
    closest = 1e9
    done = set()
    for cellidx in grid.values():
        for i in range(len(cellidx)):
            for j in range(i + 1, len(cellidx)):
                a, b = cellidx[i], cellidx[j]
                if (a, b) in done:
                    continue
                done.add((a, b))
                ci, si, p, q, n1, cl1 = segs[a]
                cj, sj, r, s, n2, cl2 = segs[b]
                if ci == cj:
                    gap = abs(si - sj)
                    if gap <= 1 or (cl1 and gap >= n1 - 1):
                        continue   # neighbours on the same curve
                    if cross(p, q, r, s):
                        bad.append((ci, cj, p))
                    continue
                if cross(p, q, r, s):
                    bad.append((ci, cj, p))
                else:
                    closest = min(closest, segdist(p, q, r, s))
    return bad, closest


def svg(curves, T):
    x0, y0, x1, y1 = T['box']
    thin = ''.join(c['d'] for c in curves if not c['index'])
    bold = ''.join(c['d'] for c in curves if c['index'])
    return ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 %d %d'><g fill='none' stroke='%%23000'>"
            "<path d='%s'/><path stroke-width='1.6' d='%s'/></g></svg>" % (x1 - x0, y1 - y0, thin, bold))


def render(T=TERRAIN):
    curves = build(T)
    x0, y0 = T['box'][:2]
    for c in curves:
        # paths are written in the svg's own coordinates (window's top left = 0,0)
        keys = [(x - x0, y - y0) for x, y in c['keys']]
        d, flat = path_d(keys, c['closed'], (0, 0))
        c['d'] = d
        c['flat'] = [(x + x0, y + y0) for x, y in flat]
    return curves, svg(curves, T)


def css_block(svg_text, T):
    x0, y0, x1, y1 = T['box']
    uri = quote(svg_text.replace('%23', '#'), safe="=:/' ,.-")
    return ('/* topo:start (generated by tools/topo.py: do not edit by hand) */\n'
            ':root { --topo-img: url("data:image/svg+xml,%s"); --topo-w: %dpx; --topo-h: %dpx; --topo-x: %dpx; --topo-y: %dpx; }\n'
            '/* topo:end */' % (uri, x1 - x0, y1 - y0, x0, y0))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--css', action='append', help='CSS file(s) whose topo block to rewrite (default assets/site.css)')
    ap.add_argument('--svg', help='also write the drawing to this file')
    ap.add_argument('--check', action='store_true', help='only check: stale CSS block or crossing lines = exit 1')
    a = ap.parse_args()
    curves, svg_text = render()
    bad, closest = crossings(curves)
    print('%d lines, svg %d bytes; crossings: %d; closest approach of two lines: %.1f px'
          % (len(curves), len(svg_text), len(bad), closest))
    ok = not bad
    if a.svg:
        Path(a.svg).write_text(svg_text.replace('%23', '#'))
    block = css_block(svg_text, TERRAIN)
    for name in a.css or [str(ROOT / 'assets/site.css')]:
        p = Path(name)
        text = p.read_text()
        m = re.search(r'/\* topo:start.*?/\* topo:end \*/', text, re.S)
        if not m:
            print('%s: no topo block' % name)
            ok = False
            continue
        if a.check:
            if m.group(0) != block:
                print('%s: topo block is stale, run python3 tools/topo.py' % name)
                ok = False
        elif m.group(0) != block:
            p.write_text(text[:m.start()] + block + text[m.end():])
            print('wrote %s' % name)
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
