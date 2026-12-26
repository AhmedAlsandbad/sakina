"""Station schedules (row 9), round 4: run the real fetcher in CI (the sources can't be reached from the work machine)
and keep what it wrote."""
import os, subprocess, sys, shutil
out = sys.argv[2]; os.makedirs(f"{out}/sched", exist_ok=True)
r = subprocess.run([sys.executable, "scripts/station_schedules.py"], capture_output=True, text=True)
open(f"{out}/sched/log.txt", "w").write(r.stdout + "\n" + r.stderr)
if os.path.exists("data/schedules.json"): shutil.copy("data/schedules.json", f"{out}/sched/schedules.json")
print("ok")
