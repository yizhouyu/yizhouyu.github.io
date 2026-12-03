"""Rebuild the map data for /been/ (the scratch map). Only needed if the base maps change.

  python3 tools/been_data.py            # downloads Natural Earth states, rewrites been/data/*

Writes:
  been/data/world.json      copy of demo/visa/data/world.json (world-atlas countries-50m, Natural Earth 1:50m)
                            so both maps draw the same coastlines and borders
  been/data/places.json     country / territory codes and names, taken from demo/visa/data/visa.json
                            (ISO 3166-1 alpha-3 ids, ISO numeric = world-atlas feature id, names from Unicode CLDR)
                            plus `un: 1` for the 193 UN member states
  been/data/us-states.json  50 states + DC from Natural Earth 1:50m admin-1 (lakes cut out), delta-encoded

The list of visited places is NOT here: it is been/visited.js, edited by hand.
"""
import json, os, shutil, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "been", "data")
NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_1_states_provinces_lakes.geojson"

UN = """DZA AGO BEN BWA BFA BDI CPV CMR CAF TCD COM COG COD CIV DJI EGY GNQ ERI SWZ ETH GAB GMB GHA GIN GNB KEN LSO LBR
LBY MDG MWI MLI MRT MUS MAR MOZ NAM NER NGA RWA STP SEN SYC SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE
AFG ARM AZE BHR BGD BTN BRN KHM CHN CYP GEO IND IDN IRN IRQ ISR JPN JOR KAZ KWT KGZ LAO LBN MYS MDV MNG MMR NPL PRK
OMN PAK PHL QAT SAU SGP KOR LKA SYR TJK THA TLS TUR TKM ARE UZB VNM YEM
ALB AND AUT BLR BEL BIH BGR HRV CZE DNK EST FIN FRA DEU GRC HUN ISL IRL ITA LVA LIE LTU LUX MLT MDA MCO MNE NLD MKD
NOR POL PRT ROU RUS SMR SRB SVK SVN ESP SWE CHE UKR GBR
ATG ARG BHS BRB BLZ BOL BRA CAN CHL COL CRI CUB DMA DOM ECU SLV GRD GTM GUY HTI HND JAM MEX NIC PAN PRY PER KNA LCA
VCT SUR TTO USA URY VEN
AUS FJI KIR MHL FSM NRU NZL PLW PNG WSM SLB TON TUV VUT""".split()

ZH = {
    "AL": "亚拉巴马", "AK": "阿拉斯加", "AZ": "亚利桑那", "AR": "阿肯色", "CA": "加利福尼亚", "CO": "科罗拉多", "CT": "康涅狄格",
    "DE": "特拉华", "DC": "华盛顿特区", "FL": "佛罗里达", "GA": "佐治亚", "HI": "夏威夷", "ID": "爱达荷", "IL": "伊利诺伊",
    "IN": "印第安纳", "IA": "艾奥瓦", "KS": "堪萨斯", "KY": "肯塔基", "LA": "路易斯安那", "ME": "缅因", "MD": "马里兰",
    "MA": "马萨诸塞", "MI": "密歇根", "MN": "明尼苏达", "MS": "密西西比", "MO": "密苏里", "MT": "蒙大拿", "NE": "内布拉斯加",
    "NV": "内华达", "NH": "新罕布什尔", "NJ": "新泽西", "NM": "新墨西哥", "NY": "纽约州", "NC": "北卡罗来纳", "ND": "北达科他",
    "OH": "俄亥俄", "OK": "俄克拉何马", "OR": "俄勒冈", "PA": "宾夕法尼亚", "RI": "罗得岛", "SC": "南卡罗来纳", "SD": "南达科他",
    "TN": "田纳西", "TX": "得克萨斯", "UT": "犹他", "VT": "佛蒙特", "VA": "弗吉尼亚", "WA": "华盛顿州", "WV": "西弗吉尼亚",
    "WI": "威斯康星", "WY": "怀俄明",
}
Q = 1000  # 0.001 degree grid, finer than the 1:50m source


def main():
    os.makedirs(OUT, exist_ok=True)
    visa = os.path.join(ROOT, "demo", "visa", "data")
    shutil.copyfile(os.path.join(visa, "world.json"), os.path.join(OUT, "world.json"))

    assert len(UN) == 193 and len(set(UN)) == 193, len(set(UN))
    src = json.load(open(os.path.join(visa, "visa.json"), encoding="utf-8"))["places"]
    ids = {p["id"] for p in src}
    assert not [u for u in UN if u not in ids], [u for u in UN if u not in ids]
    places = []
    for p in src:
        row = {"id": p["id"], "n": p["n"], "zh": p["zh"], "en": p["en"], "ll": p["ll"]}
        if p["id"] in UN:
            row["un"] = 1
        places.append(row)
    json.dump(places, open(os.path.join(OUT, "places.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    path = sys.argv[1] if len(sys.argv) > 1 else None
    raw = open(path, encoding="utf-8").read() if path else urllib.request.urlopen(NE, timeout=60).read().decode("utf-8")
    states = []
    for f in json.loads(raw)["features"]:
        pr = f["properties"]
        if pr.get("iso_a2") != "US":
            continue
        ab = pr["postal"]
        g = f["geometry"]
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        enc = []
        for poly in polys:
            rings = []
            for ring in poly:
                flat, px, py = [], 0, 0
                for lon, lat in ring[:-1]:  # GeoJSON repeats the first point at the end
                    x, y = round(lon * Q), round(lat * Q)
                    if flat and x == px and y == py:
                        continue
                    flat += [x - px, y - py]
                    px, py = x, y
                if len(flat) >= 6:
                    rings.append(flat)
            if rings:
                enc.append(rings)
        states.append({"id": "US-" + ab, "ab": ab, "en": pr["name"], "zh": ZH[ab], "ll": [round(pr["longitude"], 2), round(pr["latitude"], 2)], "p": enc})
    states.sort(key=lambda s: s["id"])
    assert len(states) == 51, len(states)
    json.dump({"q": Q, "states": states}, open(os.path.join(OUT, "us-states.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for n in ("world.json", "places.json", "us-states.json"):
        print(n, os.path.getsize(os.path.join(OUT, n)))


if __name__ == "__main__":
    main()
