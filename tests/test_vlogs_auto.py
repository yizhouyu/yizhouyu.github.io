"""Where /vlogs/ puts a new episode before he confirms its place (tools/build_vlogs.py auto). python3 -m unittest tests/test_vlogs_auto.py"""
import copy, json, os, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build_vlogs as bv  # noqa: E402
import vlog_sync as vs  # noqa: E402

GB = "PLF-wsfoWAFfU"


class Auto(unittest.TestCase):
    def setUp(self):
        self.yt = json.load(open(bv.YT, encoding="utf-8"))
        self.pl = json.load(open(bv.PLACES, encoding="utf-8"))
        self.tmp = tempfile.mkdtemp()
        self.real = bv.YT

    def tearDown(self):
        bv.YT = self.real

    def new(self, vid, zh, en="", ll=None, pid=GB):
        yt = copy.deepcopy(self.yt)
        yt["videos"][vid] = {"zh": zh, "en": en, "published": "2026-12-10T15:00:00Z", "recorded": "2026-11-27", "seconds": 600, "place": "", "ll": ll}
        yt["playlists"][pid]["videos"].append(vid)
        return yt

    def build(self, yt):
        bv.YT = os.path.join(self.tmp, "yt.json")
        with open(bv.YT, "w", encoding="utf-8") as f:
            json.dump(yt, f, ensure_ascii=False)
        js = bv.build()[0]
        eps = [json.loads(l.rstrip(",")) for l in js.split("EPISODES = [\n")[1].split("\n];")[0].split("\n")]
        stops = json.loads(js.split("export const STOPS = ")[1].split(";\n")[0])
        return {e["id"]: e for e in eps}, stops

    def test_title_names_the_places(self):
        yt = self.new("AAAAAAAAAAA", "两天爬阿卡特南戈，夜里看富埃戈喷发｜危地马拉·伯利兹", "Acatenango Overnight")
        eps, stops = self.build(yt)
        self.assertEqual(eps["AAAAAAAAAAA"]["at"], ["acatenango"])
        self.assertEqual(eps["AAAAAAAAAAA"]["auto"], 1)
        self.assertIn("acatenango", stops)

    def test_english_title_and_order(self):
        yt = self.new("BBBBBBBBBBB", "一个岛上的小城，和丛林里的金字塔", "Flores and Tikal, Guatemala")
        eps, _ = self.build(yt)
        self.assertEqual(eps["BBBBBBBBBBB"]["at"], ["flores", "tikal"])

    def test_recording_location(self):
        yt = self.new("CCCCCCCCCCC", "鬣蜥爬上了我的肩膀", ll=[17.16, -89.07])
        eps, _ = self.build(yt)
        self.assertEqual(eps["CCCCCCCCCCC"]["at"], ["san-ignacio"])

    def test_nothing_known_goes_to_the_region(self):
        yt = self.new("DDDDDDDDDDD", "这一集没有地名")
        eps, stops = self.build(yt)
        k = eps["DDDDDDDDDDD"]["at"][0]
        self.assertEqual(k, "area-" + GB)
        self.assertEqual(stops[k]["zh"], "危地马拉·伯利兹")
        self.assertEqual(eps["DDDDDDDDDDD"]["en"], "这一集没有地名")  # no English title on YouTube: the Chinese one, never a crash

    def test_other_regions_places_are_not_matched(self):
        # a California episode that mentions a Mexico place stays in California (only its region's stops, and new ones)
        yt = self.new("EEEEEEEEEEE", "加州的墨西哥城风味小馆", pid="PLDGc-ufziWLg")
        eps, _ = self.build(yt)
        self.assertNotIn("mexico-city", eps["EEEEEEEEEEE"]["at"])

    def test_his_row_wins(self):
        self.assertEqual(self.build(self.yt)[0]["BAY8S_454bY"]["at"], ["antigua"])
        self.assertNotIn("auto", self.build(self.yt)[0]["BAY8S_454bY"])

    def test_explainer_is_on_the_map_but_not_a_travel_vlog(self):
        v = "gGej4sFkRBQ"
        yt = copy.deepcopy(self.yt)
        for y in (self.yt, yt):  # in no playlist, and also if it is ever put in a travel one
            e = self.build(y)[0][v]
            self.assertEqual((e["kind"], e["at"], e["when"]), ("explainer", ["costa-rica"], "2027-01"))
            self.assertNotIn(v, [x["id"] for x in bv.LAST["eps"]])  # the pages per state or country
            self.assertNotIn(v, vs.load(y)[3])  # the home page's count and the trips
            yt["playlists"][GB]["videos"].append(v)


if __name__ == "__main__":
    unittest.main()
