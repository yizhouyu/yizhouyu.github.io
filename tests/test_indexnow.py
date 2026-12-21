"""Which addresses tools/indexnow.py sends, in a small made-up site. Nothing goes over the network. python3 -m unittest tests/test_indexnow.py"""
import contextlib, io, os, subprocess, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import indexnow as ix  # noqa: E402

PAGE = '<link href="/a.css?v={v}"><link href="https://f/css2?family=N&display=swap&text={t}" rel="stylesheet"><body>{b} <a href="http://x.org">x</a></body>\n</html>\n'


def sitemap(*paths):
    return "<urlset>" + "".join(f"<url><loc>https://yizhouyu.dev{p}</loc></url>" for p in paths) + "</urlset>"


class IndexNow(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.real, self.get, ix.R = ix.R, ix.get, self.tmp.name
        self.git("init", "-q")
        for p in ("", "a/", "b/", "hidden/"):
            self.page(p, "one")
        self.write("robots.txt", "Sitemap: https://yizhouyu.dev/sitemap.xml\n")
        self.write("sitemap.xml", sitemap("/", "/a/", "/other-app/"))
        self.write("b/sitemap.xml", sitemap("/b/", "/a/"))
        self.rev = self.commit()

    def tearDown(self):
        ix.R, ix.get = self.real, self.get
        self.tmp.cleanup()

    def git(self, *a):
        return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", *a], cwd=self.tmp.name, check=True, capture_output=True, text=True).stdout.strip()

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-qm", "x")
        return self.git("rev-parse", "HEAD")

    def write(self, path, text):
        f = os.path.join(self.tmp.name, path)
        os.makedirs(os.path.dirname(f), exist_ok=True)
        with open(f, "w", encoding="utf-8") as o:
            o.write(text)

    def page(self, p, body, v="1", t="字"):
        self.write(p + "index.html", PAGE.format(b=body, v=v, t=t))

    def test_only_listed_pages_that_changed(self):
        self.page("a/", "two")
        self.page("hidden/", "two")
        self.commit()
        self.assertEqual(ix.changed(self.rev), ["/a/"])

    def test_new_stamps_are_no_change(self):
        for p in ("", "a/"):
            self.page(p, "one", v="2", t="新字")
        self.commit()
        self.assertEqual(ix.changed(self.rev), [])

    def test_a_sitemap_added_to_robots_is_enough(self):
        self.write("robots.txt", "Sitemap: https://yizhouyu.dev/sitemap.xml\nSitemap: https://yizhouyu.dev/b/sitemap.xml\n")
        self.commit()
        self.assertEqual(ix.changed(self.rev), ["/b/"])
        self.assertEqual(ix.listed(), ["/", "/a/", "/b/"])  # each once; /other-app/ is not in this repository

    def test_a_named_sitemap_that_is_not_here(self):
        self.write("robots.txt", "Sitemap: https://yizhouyu.dev/sitemap.xml\nSitemap: https://yizhouyu.dev/gone/sitemap.xml\n")
        with contextlib.redirect_stdout(io.StringIO()) as o:
            self.assertEqual(ix.listed(), ["/", "/a/"])
        self.assertIn("gone/sitemap.xml", o.getvalue())

    def test_an_unknown_revision_stops(self):
        with self.assertRaises(subprocess.CalledProcessError):
            ix.changed("0" * 40)
        with self.assertRaises(subprocess.CalledProcessError):
            ix.changed("")

    def test_live_through_cloudflare(self):
        served = lambda p: ix.read(ix.file(p)).replace(b"http://", b"https://").replace(b"</body>", b"<script>/* theirs */</script></body>")
        ix.get = lambda url: served(url.split("yizhouyu.dev")[1].split("?")[0])
        self.assertTrue(ix.live(["/a/"]))
        ix.get = lambda url: served("/b/") if "/b/" in url else b"<body>an older one</body>"
        self.assertTrue(ix.live(["/", "/a/", "/b/"]))  # one page in its new version is enough
        self.assertFalse(ix.live(["/", "/a/"]))
        ix.get = lambda url: b""
        self.assertFalse(ix.live(["/a/"]))

    def test_live_without_the_email_comments(self):
        want = b"<body><p>Ask <!--email_off-->visas@example.org<!--/email_off--> first.</p></body>"
        self.assertEqual(ix.plain(want), ix.plain(b"<body><p>Ask visas@example.org first.</p></body>"))


class ThisSite(unittest.TestCase):
    def test_every_sitemap_in_robots_is_read(self):
        with contextlib.redirect_stdout(io.StringIO()) as o:
            paths = ix.listed()
        self.assertEqual(o.getvalue(), "")
        self.assertIn("/", paths)
        self.assertIn("/demo/visa/", paths)
        self.assertGreater(len(paths), 300)
        self.assertEqual(len(ix.key()), 32)


if __name__ == "__main__":
    unittest.main()
