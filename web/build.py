"""Bundles web/src into one index.html and copies it to the app assets."""

from pathlib import Path

WEB = Path(__file__).parent
SRC = WEB / "src"
SCRIPTS = ["three.min.js", "levels.js", "calib.gen.js", "sim.js", "render3d.js", "main.js"]

html = (SRC / "index.html").read_text("utf-8")
js = "\n".join((SRC / f).read_text("utf-8") for f in SCRIPTS)
html = html.replace("/*CSS*/", (SRC / "style.css").read_text("utf-8"))
html = html.replace("<script>/*JS*/</script>", f"<script>\n{js}\n</script>")

for out in (WEB / "dist" / "index.html", WEB.parent / "app/src/main/assets/index.html"):
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, "utf-8", newline="\n")
    print(out)
