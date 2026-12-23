"""Read Windows cumulative user and kernel time for Electron processes."""
import json
import sys
import time

import psutil


stamp = time.perf_counter() * 1000
wall = time.time() * 1000
processes = []
for argument in sys.argv[1:]:
    try:
        process = psutil.Process(int(argument))
        times = process.cpu_times()
        processes.append(dict(pid=process.pid, birth=process.create_time() * 1000,
                              cpu=times.user + times.system))
    except psutil.NoSuchProcess:
        pass
print(json.dumps(dict(time=stamp, wall=wall, processes=processes)))
