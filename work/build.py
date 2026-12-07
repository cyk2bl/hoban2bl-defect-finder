# 빌드: 도면 크롭 이미지 + 안티그래비티 판독값(sheets/*.json) + src → dist/index.html (단일 파일)
import base64, io, json, re, sys
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(r"G:\내 드라이브\Claude")
HERE = ROOT / "사전점검하자"
SRC, DIST, SHEETS = HERE / "src", HERE / "dist", HERE / "work" / "sheets"
TYPES = ["66A", "66B", "84A", "84B", "84C", "84D", "84E", "84F", "99A"]
DIST.mkdir(exist_ok=True)
log = []

def crop_plan(png):
    im = Image.open(png).convert("L")
    W, H = im.size
    im = im.crop((int(W * .05), int(H * .08), int(W * .715), int(H * .86)))  # 범례·표제란 제외
    box = ImageOps.invert(im).point(lambda v: 255 if v > 40 else 0).getbbox()
    if box:
        pad = 20
        im = im.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(im.width, box[2] + pad), min(im.height, box[3] + pad)))
    im.thumbnail((1700, 1700))
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=58, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()

def cnt(items, pat):
    return sum(int(x.get("count") or 0) for x in items if re.search(pat, x.get("symbol") or ""))

sheets, plans = {}, {}
for i, t in enumerate(TYPES):
    plans[t] = [crop_plan(ROOT / "도면" / f"{i + 10:02d}_전1.PNG"), crop_plan(ROOT / "도면" / f"{i + 1:02d}_전1.PNG")]
    rooms = {}
    pw, lt = SHEETS / f"sheet_{t}_power.json", SHEETS / f"sheet_{t}_light.json"
    total = None
    if pw.exists():
        d = json.loads(pw.read_text(encoding="utf-8"))
        total = (d.get("standbyTable") or {}).get("total")
        s = 0
        for r in d.get("rooms", []):
            n = cnt(r.get("items", []), r"콘센트|WP|AC|에어컨")
            if n: rooms.setdefault(r["name"], {})["콘센트"] = n; s += n
        log.append(f"{t} 전열: 실별 합 {s} / 도면 표 전체 {total}" + ("" if str(total) == str(s) else "  ← 불일치(판독 확인 필요)"))
    if lt.exists():
        d = json.loads(lt.read_text(encoding="utf-8"))
        for r in d.get("rooms", []):
            n = cnt(r.get("items", []), r"등|라이트|조명")
            if n: rooms.setdefault(r["name"], {})["조명"] = n
    if rooms:
        sb = (json.loads(pw.read_text(encoding="utf-8")).get("standbyTable") or {}) if pw.exists() else {}
        sheets[t] = {"rooms": rooms, "outletTotal": total, "standby": sb.get("standby")}
sheets["99B"] = sheets.get("99A")  # 99B 시트 없음 → 99A 준용(앱에 표시)
plans["99B"] = plans["99A"]

js = "// 자동 생성(build.py)\nwindow.SHEETS = " + json.dumps(sheets, ensure_ascii=False) + ";\nwindow.PLANS = " + json.dumps(plans) + ";\n"
(SRC / "sheets.js").write_text(js, encoding="utf-8")
html = (SRC / "index.html").read_text(encoding="utf-8")
for name in ["glossary.js", "extra.js", "data.js", "sheets.js"]:
    body = (SRC / name).read_text(encoding="utf-8").replace("</script", "<\\/script")
    html = html.replace(f'<script src="{name}"></script>', f"<script>\n{body}\n</script>")
(DIST / "index.html").write_text(html, encoding="utf-8")
print("\n".join(log))
print("dist size KB", round((DIST / "index.html").stat().st_size / 1024))
