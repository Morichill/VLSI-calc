"""Assemble and verify the offline distribution from the current sources."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
from subprocess import run
import sys

root = Path(__file__).resolve().parents[1]
for script in ("build.py", "roadmap.py", "next_plan.py"):
    run([sys.executable, str(root / "tools" / script)], cwd=root, check=True)
paths = [
    "roadmap/22531-23530.md", "examples/passport/oxidation.vlsi", "examples/provenance/profile.csv",
    "src/measurementProvenance.js", "src/calculationPassport.js",
    "examples/branches/oxidation.json", "src/recipeMerge.js", "src/recipeFields.js",
    "src/calculationCache.js", "src/profileArchiveUI.js", "examples/archive/two-stages.vlsi",
    "src/projectTemplate.js", "examples/templates/dry-oxidation.json", "examples/templates/dry-oxidation-r2.json",
    "src/draftRecovery.js", "examples/recovery/dry-oxidation.json",
    "src/profileUnits.js", "examples/units/profile-um.csv", "examples/units/profile-m.csv",
    "src/trainingExport.js", "examples/training/private-profile.csv",
    "examples/training/teaching-chain.json",
    "examples/training/preliminary-forecast.json",
    "examples/training/lesson-model-comparison.json",
    "examples/training/assignment-variants.json",
    "examples/training/lab-grading.json",
    "examples/training/offline-course.json",
    "examples/training/quantity-cards.json",
    "examples/training/keyboard-guide.json",
    "examples/training/scientific-graph.json",
    "examples/training/classroom-profile.json",
    "examples/training/low-resource-pc.json",
    "examples/training/power-journal.json",
    "examples/training/visualization-soak.json",
    "examples/training/deferred-labs.json",
    "src/batchQueue.js", "examples/batch/oxidation.json",
    "src/adaptiveDiffusion.js", "src/transport.js", "examples/diffusion/closed-boron.json",
    "src/multiSegregation.js", "examples/segregation/moving-stack.json",
    "examples/anneal/radial-budget.json",
    "src/mbeShutters.js", "examples/mbe/shutter-switch.json",
    "src/cvdDepletion.js", "examples/cvd/depleted-channel.json",
    "src/carbonizeBudget.js", "src/carbonizeStep.js", "examples/carbonization/silicon-budget.json",
    "src/magnetronGeometry.js", "examples/pvd/magnetron-trench.json",
    "src/ebeamRotation.js", "examples/pvd/ebeam-rotation.json",
    "src/porousDensification.js", "src/radialAnneal.js", "examples/films/porous-anneal.json",
    "src/grainTexture.js", "examples/films/grain-texture.json",
    "examples/devices/mos-interface.json",
    "examples/devices/sic-contact-iv.json",
    "examples/devices/bolometer-membrane.json",
    "examples/devices/diode-feedback.json",
    "examples/devices/mos-self-heat.json",
    "examples/devices/contact-noise.json",
    "examples/devices/photodiode-ac.json",
    "examples/devices/piezoresistive-bridge.json",
    "examples/devices/wafer-variation.json",
    "examples/devices/model-corners.json",
    "examples/devices/joint-calibration.json",
    "examples/devices/sensitivity-spectrum.json",
    "examples/devices/likelihood-profile.json",
    "examples/devices/correlated-monte-carlo.json",
    "examples/devices/global-sensitivity.json",
    "examples/devices/robust-optimization.json",
    "examples/devices/active-experiment.json",
    "examples/devices/multi-fidelity-oxidation.json",
    "examples/devices/timed-optimization.json",
    "examples/devices/calibration-transfer.json",
    "examples/devices/wafer-registration.json",
    "examples/devices/spectrum-background.json",
    "examples/devices/sims-depth.json",
    "examples/devices/ellipsometry-fit.json",
    "examples/devices/dislocation-map.json",
    "examples/devices/afm-roughness.json",
    "examples/devices/temperature-iv.json",
    "examples/devices/detection-limits.json",
    "examples/devices/method-reproducibility.json",
    "examples/devices/measurement-protocol.json",
    "examples/exchange/thermal-field.json",
    "examples/exchange/circuit-port.json",
    "examples/exchange/em-package-heat.json",
    "examples/exchange/dielectric-dispersion.json",
    "examples/exchange/irradiation-lot.json",
    "examples/exchange/assembly-qualification.json",
    "examples/exchange/false-alarm-threshold.json",
    "examples/exchange/single-events.json",
    "examples/exchange/nonuniform-dose.json",
    "examples/exchange/tid-drift.json",
    "examples/exchange/interlayer-defects.json",
    "examples/exchange/interface-deformation.json",
    "examples/exchange/mesh-assembly.json",
    "examples/devices/barrier-study.json",
    "examples/exchange/accelerated-life.json",
    "examples/exchange/competing-risks.json",
    "examples/exchange/thermal-cycling.json",
    "examples/exchange/shared-components.json",
    "examples/exchange/material-passport.json",
    "examples/exchange/external-resistor.json",
    "examples/exchange/spectral-coating.json",
    "api/run.cjs", "api/vlsi.py", "api/profile_archive.py", "api/example.ipynb", "api/pn.json", "api/project-v1.schema.json",
    "src/engine.js", "src/kernel.js", "src/paths.js", "src/macros.js",
    "ICECREM.html", "preview.png", "README.md", "GUIDE.md", "REVERSE.md", "PRINT-TEST.md", "PERFORMANCE.md", "tools/EPIDGL.md", "src/vendor/NOTICE.md", "roadmap/BSU-1500.html", "roadmap/BSU-7500.html", "roadmap/1501-7500.md", "roadmap/next.json",
    'docs/sic-barriers.md','roadmap/fab/BSU-22500.html','roadmap/fab/sic.md',"docs/verification-061.md",'docs/verification-073.md','docs/verification-074.md','docs/instruments-074.md','docs/grid-073.md', "roadmap/COMPARISON.md", "roadmap/1500.md", "roadmap/plan.json",
]
output = root / "ICECREM-portable.zip"
temp = output.with_suffix(".zip.tmp")
with ZipFile(temp, "w", ZIP_DEFLATED, compresslevel=9) as archive:
    for name in paths:
        archive.write(root / name, arcname=name)
with ZipFile(temp) as archive:
    for name in paths:
        if archive.read(name) != (root / name).read_bytes():
            raise RuntimeError(f"Archive mismatch for {name}")
temp.replace(output)
print(output, output.stat().st_size, "bytes")
