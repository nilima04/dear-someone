"""Turn the CHECK/INFO lines from a simulation run into RESULTS.md."""
import re
import sys
from datetime import date

lines = [m.group(0) for line in open(sys.argv[1]) for m in [re.search(r"(CHECK|INFO)\|.*", line)] if m]
checks = [l.split("|", 4) for l in lines if l.startswith("CHECK")]
info = [l.split("|", 2) for l in lines if l.startswith("INFO")]
passed = sum(c[2] == "PASS" for c in checks)

out = [f"# Simulation results", "",
       f"Last run {date.today():%B %-d, %Y}. **{passed} of {len(checks)} checks passed.**", "",
       "Every action below was done as the student themselves, with the same database security rules the live site uses. "
       "See [README.md](README.md) for how it works and how to run it.", ""]
for kind, phase, text in info:
    out.append(f"- **{phase.capitalize()}:** {text.strip()}")
phases = list(dict.fromkeys(c[1] for c in checks))
for ph in phases:
    out += ["", f"## {ph.capitalize()}", "", "| | Check | Result |", "|---|---|---|"]
    for _, _, status, name, detail in (c for c in checks if c[1] == ph):
        out.append(f"| {'✅' if status == 'PASS' else '❌'} | {name} | {detail.strip()} |")
open(sys.argv[2], "w").write("\n".join(out) + "\n")
print(f"{passed}/{len(checks)} checks passed -> {sys.argv[2]}")
sys.exit(0 if passed == len(checks) else 1)
