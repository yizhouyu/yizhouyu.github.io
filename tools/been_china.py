"""Build been/data/cn-provinces.json: China's 34 province-level divisions for the /been/ map.

Needs shapely (pip install shapely) and downloads about 55 MB once. Run only if the base map has to change:

  python3 tools/been_china.py [folder-with-the-three-downloaded-files]

Source: Natural Earth 1:10m (public domain), in its "point of view: China" edition, so the outline follows the way
China draws its own borders (Taiwan, the south of Tibet and Aksai Chin are inside):
  ne_10m_admin_0_countries_chn                         the outline, plus Hong Kong and Macao
  ne_10m_admin_1_states_provinces                      the lines between provinces
  ne_10m_admin_0_boundary_lines_maritime_indicator_chn the dashed line in the South China Sea
Land that the outline has and the provinces file lacks is joined to the province next to it; Taiwan becomes its own unit.
This is NOT an officially reviewed map (no 审图号); Natural Earth draws nine dashes in the South China Sea.
"""
import json, os, sys, urllib.request
import shapely
from shapely.geometry import shape, mapping, Point
from shapely.ops import unary_union

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
Q = 100  # 0.01 degree grid

NAMES = {  # code: (zh, en)
    "BJ": ("北京", "Beijing"), "TJ": ("天津", "Tianjin"), "HE": ("河北", "Hebei"), "SX": ("山西", "Shanxi"), "NM": ("内蒙古", "Inner Mongolia"),
    "LN": ("辽宁", "Liaoning"), "JL": ("吉林", "Jilin"), "HL": ("黑龙江", "Heilongjiang"), "SH": ("上海", "Shanghai"), "JS": ("江苏", "Jiangsu"),
    "ZJ": ("浙江", "Zhejiang"), "AH": ("安徽", "Anhui"), "FJ": ("福建", "Fujian"), "JX": ("江西", "Jiangxi"), "SD": ("山东", "Shandong"),
    "HA": ("河南", "Henan"), "HB": ("湖北", "Hubei"), "HN": ("湖南", "Hunan"), "GD": ("广东", "Guangdong"), "GX": ("广西", "Guangxi"),
    "HI": ("海南", "Hainan"), "CQ": ("重庆", "Chongqing"), "SC": ("四川", "Sichuan"), "GZ": ("贵州", "Guizhou"), "YN": ("云南", "Yunnan"),
    "XZ": ("西藏", "Tibet"), "SN": ("陕西", "Shaanxi"), "GS": ("甘肃", "Gansu"), "QH": ("青海", "Qinghai"), "NX": ("宁夏", "Ningxia"),
    "XJ": ("新疆", "Xinjiang"),
    # names of these three as on /demo/visa/ (Unicode CLDR)
    "TW": ("中国台湾", "Taiwan"), "HK": ("中国香港", "Hong Kong SAR"), "MO": ("中国澳门", "Macao SAR"),
}


def load(folder, name):
    path = os.path.join(folder, name + ".geojson") if folder else None
    if path and os.path.exists(path):
        return json.load(open(path, encoding="utf-8"))
    alt = os.path.join(folder, "admin1_10m.geojson") if folder and name.endswith("states_provinces") else None
    if alt and os.path.exists(alt):
        return json.load(open(alt, encoding="utf-8"))
    return json.loads(urllib.request.urlopen(BASE + name + ".geojson", timeout=300).read().decode("utf-8"))


def polys(g):
    return [g] if g.geom_type == "Polygon" else [p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else None
    pov = load(folder, "ne_10m_admin_0_countries_chn")["features"]
    by = {f["properties"].get("NAME"): shape(f["geometry"]).buffer(0) for f in pov if f["properties"].get("NAME") in ("China", "Hong Kong", "Macao")}
    china = by["China"]
    prov = {}
    for f in load(folder, "ne_10m_admin_1_states_provinces")["features"]:
        p = f["properties"]
        if p.get("adm0_a3") != "CHN":
            continue
        code = "HI" if p["name"] == "Paracel Islands" else p["iso_3166_2"].split("-")[1]
        g = shape(f["geometry"]).buffer(0)
        prov[code] = g if code not in prov else unary_union([prov[code], g])
    assert len(prov) == 31, sorted(prov)
    # land in the outline that no province covers: Taiwan is its own unit, everything else joins the nearest province
    rest = china.difference(unary_union(list(prov.values())))
    extra = {k: [] for k in prov}
    taiwan = []
    codes = list(prov)
    for piece in polys(rest):
        if piece.area < 1e-9:
            continue
        c = piece.representative_point()
        d = [prov[k].distance(piece) for k in codes]
        if min(d) > 0.3 and 119.3 < c.x < 122.3 and 21.8 < c.y < 25.4:
            taiwan.append(piece)
        else:
            extra[codes[d.index(min(d))]].append(piece)
    units = {k: unary_union([prov[k]] + extra[k]) for k in codes}
    units["TW"] = unary_union(taiwan)
    units["HK"], units["MO"] = by["Hong Kong"], by["Macao"]
    assert Point(121, 23.7).within(units["TW"]) and Point(94.5, 28).within(units["XZ"]) and Point(79.5, 35).within(units["XJ"])
    order = sorted(units)
    try:  # simplify all units together so that neighbours keep sharing one border
        simp = shapely.coverage_simplify([units[k] for k in order], 0.012)
        units = dict(zip(order, simp))
    except Exception as e:  # not a clean coverage: keep the full detail, the grid below still thins it
        print("coverage_simplify skipped:", e)
    out = []
    for k in order:
        g = units[k]
        enc = []
        for poly in sorted(polys(g), key=lambda p: -p.area):
            rings = []
            for ring in [poly.exterior] + list(poly.interiors):
                flat, px, py, n = [], 0, 0, 0
                pts = list(ring.coords)[:-1]
                for lon, lat in pts:
                    x, y = round(lon * Q), round(lat * Q)
                    if n and x == px and y == py:
                        continue
                    flat += [x - px, y - py]
                    px, py, n = x, y, n + 1
                if n >= 2 and px == round(pts[0][0] * Q) and py == round(pts[0][1] * Q):
                    flat, n = flat[:-2], n - 1
                if n >= 3:
                    rings.append(flat)
                elif ring is poly.exterior:
                    break
            if rings:
                enc.append(rings)
        c = max(polys(g), key=lambda p: p.area).representative_point()
        out.append({"id": "CN-" + k, "zh": NAMES[k][0], "en": NAMES[k][1], "ll": [round(c.x, 2), round(c.y, 2)], "p": enc})
    dash = []
    for f in load(folder, "ne_10m_admin_0_boundary_lines_maritime_indicator_chn")["features"]:
        g = shape(f["geometry"])
        for line in ([g] if g.geom_type == "LineString" else list(g.geoms)):
            dash.append([round(v * Q) for pt in line.coords for v in pt[:2]])
    path = os.path.join(ROOT, "been", "data", "cn-provinces.json")
    json.dump({"q": Q, "provinces": out, "dash": dash}, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(len(out), "units,", len(dash), "dashes,", os.path.getsize(path), "bytes,", sum(len(r) // 2 for u in out for p in u["p"] for r in p), "points")
    print("joined to a neighbour:", {k: round(sum(p.area for p in v), 3) for k, v in extra.items() if sum(p.area for p in v) > 0.01})


if __name__ == "__main__":
    main()
