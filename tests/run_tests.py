"""Run every test at the same time and print one summary.

    python3 tests/run_tests.py                 # all tests
    python3 tests/run_tests.py smoke mc_options  # only these

A test passes when it finishes in time, exits normally and prints no FAIL line.
Each test gets TIME_LIMIT seconds, so a stuck test fails instead of hanging forever.
"""
import os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
TIME_LIMIT = int(os.environ.get("TIME_LIMIT", "300"))
SKIP = {"run_tests.py"}
SLOW = ["pressure_learning.py", "study_sounds.py", "ai_feedback.py"]  # started first

def find(names):
    if names:
        return [n if n.endswith(".py") else n + ".py" for n in names]
    return sorted(f for f in os.listdir(HERE) if f.endswith(".py") and f not in SKIP)

def run(name):
    start = time.time()
    try:
        r = subprocess.run([sys.executable, "-u", os.path.join(HERE, name)], capture_output=True, text=True, timeout=TIME_LIMIT)
        out = r.stdout + r.stderr
        fails = [l for l in out.splitlines() if l.startswith("FAIL") or " FAILED" in l or l.strip().endswith("FAILED")]
        ok = r.returncode == 0 and not fails and "PASS" in out
        why = "" if ok else (fails[0] if fails else f"exit code {r.returncode}: {out.strip().splitlines()[-1] if out.strip() else 'no output'}")
    except subprocess.TimeoutExpired as e:
        ok, out = False, (e.stdout or b"").decode(errors="replace") if isinstance(e.stdout, bytes) else (e.stdout or "")
        why = f"took longer than {TIME_LIMIT}s"
    return name, ok, time.time() - start, why, out

def main():
    names = find(sys.argv[1:])
    start = time.time()
    # one test per CPU core at a time (more makes timing-based checks flaky); slowest first so they finish sooner
    slow_first = sorted(names, key=lambda n: SLOW.index(n) if n in SLOW else len(SLOW))
    with ThreadPoolExecutor(max_workers=int(os.environ.get("WORKERS", os.cpu_count() or 2))) as pool:
        results = list(pool.map(run, slow_first))
    print()
    for name, ok, secs, why, out in sorted(results, key=lambda r: (r[1], r[0])):
        print(f"{'PASS' if ok else 'FAIL'}  {name:<24} {secs:5.0f}s  {why}")
    bad = [r for r in results if not r[1]]
    for name, ok, secs, why, out in bad:
        print(f"\n----- {name} (last lines) -----\n" + "\n".join(out.strip().splitlines()[-15:]))
    print(f"\n{len(results) - len(bad)}/{len(results)} tests passed in {time.time() - start:.0f}s")
    sys.exit(1 if bad else 0)

if __name__ == "__main__":
    main()
