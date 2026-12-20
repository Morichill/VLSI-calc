"""Run all offline browser regressions on one installed Chromium channel."""
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
channel = sys.argv[1] if len(sys.argv) > 1 else "chrome"
failed = []
for test in "projects layout route editor inspector document_session navigation branches profile_open macro_files editor_steps macro_session macros debugger journal compat ice_workshop win_reader access profiles axes cursors compare layers fields volume evolution node_table plates wafer film_stack geometry solids mesh1 mesh3 front diffusion linear time_step materials silicon sige sic nitrides mobility arsenides dielectrics metals sheets interfaces crystal stoichiometry thermo phases defects oxide kinetic grains domains xrd beam ranges pearson target tilt channels bca damage erosion pulses lab_languages fick variableD mutual pairFlow ivBalance ted clusters activate segregation fastPaths furnace ambient deal massoud locos rta laserMelt homo hetero regrow transport_languages adsorb evaporate sputter cvd ald pecvd trench copper silicide cmp growth structure coating_languages maskLayout mask_roundtrip maskEdit maskRules abbe photoFilm developCD eBeam wetSi ionEtch cycles litho_languages bands fermiLabSi poissonFV unifiedMu junctionSG trapRates impactField contactIV biasModes heatDevice physics_languages hallBar pnCurve pinStorage gateCap planarIV gateShapes verticalBjt ganChannel powerCell testKeys device_languages device_route squareWell quantumCharge barrierStack wireDot filmLight yeeFilm photoCell stressFilm oxideAging metalLife nano_languages nano_validation measureImport simsSrp factorPlan seriesLab sensitivityLab profileFit tradeoff uncertainty identify validateModel research_languages guided assignment explainFick simulators probeBench labBook headless rfeBridge platformLab replayLab course_languages roadmap next_plan browser services".split():
    print(f"Running {test} ({channel})", flush=True)
    if subprocess.run([sys.executable, f"tests/{test}.py", channel], cwd=root).returncode:
        failed.append(test)
if failed:
    sys.exit("Failed: " + ", ".join(failed))
print("Suite passed", channel)
