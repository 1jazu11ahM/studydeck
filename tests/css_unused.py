"""Fails if css/app.css has style rules for classes or ids that no page uses any more (left over from removed
features). Keeps the stylesheet from growing dead weight. A name built in code like `b-${x}` counts as used."""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
css = open(os.path.join(ROOT, "css/app.css")).read()
src = open(os.path.join(ROOT, "index.html")).read() + "".join(open(f).read() for f in glob.glob(os.path.join(ROOT, "js/*.js")))

def used(tok):
    if tok in src: return True
    for i in range(len(tok) - 1, 1, -1):  # dynamic names: 'b-' + x, `r${n}`
        if tok[i] in "-_" and re.search(re.escape(tok[:i + 1]) + r"(\$\{|'\s*\+|\"\s*\+)", src): return True
    return bool(tok[-1].isdigit() and re.search(re.escape(tok.rstrip("0123456789")) + r"(\$\{|'\s*\+)", src))

body = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
dead = set()
for prelude in re.findall(r"([^{}@]+)\{[^{}]*\}", body):
    for sel in prelude.split(","):
        sel = re.sub(r":(not|is|where|has)\([^()]*\)", "", sel)
        for t in re.findall(r"[.#]([A-Za-z_][\w-]*)", sel):
            if not re.fullmatch(r"[0-9a-fA-F]{3,8}", t) and not used(t): dead.add(t)
if dead:
    print("Unused in css/app.css (no page uses them; delete those rules):", ", ".join(sorted(dead)))
    sys.exit(1)
print("PASSED: every CSS class is used")
