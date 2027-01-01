"""Build the committed project in isolation, without the legacy EXE or developer caches."""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import sys

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as folder:
    dest = Path(folder)
    archive = dest / 'source.zip'
    run(['git', 'archive', '--format=zip', '--output', str(archive), 'HEAD'], cwd=root, check=True)
    with ZipFile(archive) as z:
        assert not any(name.lower().endswith(('.exe', '.lnk')) for name in z.namelist())
        z.extractall(dest)
    names = ['ICECREM.html', 'roadmap/plan.json', 'roadmap/BSU-1500.html', 'roadmap/BSU-7500.html', 'roadmap/1501-7500.md', 'roadmap/next.json', 'roadmap/1500.md']
    before = {name: (dest / name).read_bytes().replace(b'\r\n', b'\n') for name in names}
    run([sys.executable, 'tools/package.py'], cwd=dest, check=True)
    for name in names:
        generated = (dest / name).read_bytes()
        assert (generated if name == 'ICECREM.html' else generated.replace(b'\r\n', b'\n')) == before[name], name
    run(['node','tools/si_tables.js','--check'],cwd=dest,check=True)
    run(['node','tests/hpgl.cjs'],cwd=dest,check=True)
    run(['node','tests/plotter_sheet.cjs'],cwd=dest,check=True)
    run(['node','tests/plotter_gdi.cjs'],cwd=dest,check=True)
    run(['node','tests/oxidation_constraints.cjs'],cwd=dest,check=True)
    run(['node','tests/oxidation_nonfinite.cjs'],cwd=dest,check=True)
    run(['node','tests/runtime_settings.cjs'],cwd=dest,check=True)
    run(['node','tests/experimental_profiles.cjs'],cwd=dest,check=True)
    run(['node','tests/reference_limits.cjs'],cwd=dest,check=True)
    run(['node','tests/htii_diagnostics.cjs'],cwd=dest,check=True)
    run([sys.executable,'tests/test_icecrem_checks.py'],cwd=dest,check=True)
    run([sys.executable,'tests/test_project_soak_report.py'],cwd=dest,check=True)
    run([sys.executable,'tests/test_idle_summary.py'],cwd=dest,check=True)
    run([sys.executable,'tests/test_lock_cpu_report.py'],cwd=dest,check=True)
    run(['node','--max-old-space-size=96','tests/macro_locations.cjs'],cwd=dest,check=True)
    run(['node','--max-old-space-size=96','tests/macro_archive.cjs'],cwd=dest,check=True)
    run(['node','tests/macro_action_audit.cjs'],cwd=dest,check=True)
    run(['node','--max-old-space-size=48','tests/project_save.cjs'],cwd=dest,check=True)
    run(['node','--max-old-space-size=96','tests/folder_routes.cjs'],cwd=dest,check=True)
    for name in ['tests/engine.js', 'tests/advanced.js','tests/legacy_status.cjs', 'tests/growth.cjs','tests/sections.cjs','tests/ald_cycles.cjs','tests/specimen.cjs','tests/ion_flight.cjs','tests/anneal_series.cjs','tests/etch_front.cjs','tests/electro_map.cjs','tests/carrier_path.cjs','tests/reliability.cjs','tests/photo_spectrum.cjs','tests/pulse_heat.cjs','tests/fab.cjs','tests/fab_dispatch.cjs','tests/wafer_process.cjs','tests/pattern.cjs','tests/active.cjs','tests/wire.cjs','tests/device_bench.cjs','tests/assembly.cjs','tests/sort.cjs','tests/qualification.cjs','tests/assembly_qualification.cjs','tests/false_alarm_threshold.cjs','tests/teaching_chain.cjs','tests/preliminary_forecast.cjs','tests/lesson_comparison.cjs','tests/assignment_variants.cjs','tests/lab_grading.cjs','tests/offline_course.cjs','tests/quantity_cards.cjs','tests/keyboard_guide.cjs','tests/scientific_graph.cjs','tests/classroom_profiles.cjs','tests/low_resource.cjs','tests/power_journal.cjs','tests/visual_soak.cjs','tests/deferred_labs.cjs','tests/route_history.cjs','tests/tabular_export.cjs','tests/large_map.cjs','tests/installation_policy.cjs','tests/release_manifest.cjs','tests/local_diagnostics.cjs','tests/ice_audit.cjs','tests/ice_acceptance.cjs','tests/radiation.cjs','tests/sic_barrier.cjs','tests/physics_cases.cjs','tests/instrument.cjs','tests/evidence.cjs','tests/solver_bench.cjs','tests/digital_lab.cjs','tests/inverse_lab.cjs','tests/space_lab.cjs','tests/exchange.cjs','tests/lesson.cjs','tests/meter.cjs','tests/pilot.cjs','tests/window_plan.cjs','tests/ice_cases.cjs','tests/macro_steps.cjs','tests/document_steps.cjs','tests/resttl.cjs','tests/doinit.cjs','tests/implant_kernel.cjs','tests/cumin.cjs','tests/oxid1.cjs','tests/oxid2.cjs','tests/oxitri.cjs','tests/epi_kernel.cjs','tests/electrical_kernel.cjs','tests/output_kernel.cjs','tests/vector_gdi.cjs','tests/print_matrix.cjs','tests/branch_units.cjs','tests/series_memory.cjs']:
        run(['node', name], cwd=dest, check=True)
    run(['node','--max-old-space-size=96','tests/compact.cjs'],cwd=dest,check=True)
    # Deliberately break the isolated source, never the working tree.
    target = dest / 'ICECREM.html'
    good = target.read_bytes()
    for script in ('src/nano.js', 'src/engine.js'):
        src = dest / script
        original = src.read_bytes()
        src.write_bytes(original + b'\nconst broken = ;\n')
        bad = run([sys.executable, 'tools/build.py'], cwd=dest, capture_output=True)
        assert bad.returncode and b'SyntaxError' in bad.stderr, script
        assert target.read_bytes() == good, script
        src.write_bytes(original)
print('Clean build from HEAD and preservation of last good HTML passed')

