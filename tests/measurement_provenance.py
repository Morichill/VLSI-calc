"""Load the shipped example, follow the plot to its input, and verify an exported bundle."""
import json
from pathlib import Path
import subprocess
from science import studio

source = Path("examples/provenance/profile.csv")
with studio() as p:
    p.select_option("#lang", "en")
    p.click("#research")
    p.click("#measureImportLab")
    p.set_input_files("#rawFile", source)
    p.wait_for_function("() => $('measureImport_data').value.includes('2.50e24')")
    p.select_option("#measureImport_xu", "0.001")
    p.select_option("#measureImport_yu", "1e-6")
    p.locator("details").filter(has_text="Data provenance").locator("summary").click()
    p.fill("#measureOrigin_source", "Synthetic training data")
    p.click("#sheetRun")
    assert p.inner_text("#sheetError") == "Author"
    assert p.locator("#measurementLineage").count() == 0
    p.fill("#measureOrigin_author", "VLSI Studio")
    p.fill("#measureOrigin_date", "2026-01-15")
    p.fill("#measureOrigin_license", "CC0-1.0")
    p.click("#sheetRun")
    assert p.locator("#sheetResult svg").count() == 1
    assert "profile.csv" in p.inner_text("#measurementLineage")
    assert p.locator("#measurementLineage tbody tr").first.locator("td").all_inner_texts() == ["1","3","0.12","2.5e18"]
    with p.expect_download() as save:
        p.click("#measurementPackage")
    bundle = save.value.path()
    result = subprocess.run(["node", "-e", """const fs=require('node:fs');
        require('./src/measurementProvenance').readMeasurementPackage(fs.readFileSync(process.argv[1],'utf8'))
        .then(doc=>console.log(JSON.stringify({...doc,bytes:Array.from(doc.bytes)})))
        .catch(e=>{console.error(e);process.exitCode=1});
        """, str(bundle)], check=True, capture_output=True)
    parsed = json.loads(result.stdout)
    assert bytes(parsed["bytes"]) == source.read_bytes()
    assert [r["line"] for r in parsed["manifest"]["lineage"]["origins"]] == [3,5]
    assert parsed["manifest"]["lineage"]["nodes"][2]["units"]["x"] == "µm"
    assert parsed["rows"][0]["y"] == 2.5e18
    assert parsed["rows"][1]["x"] == .25
    p.select_option("#measureImport_xu", "1")
    assert p.locator("#measurementPackage").count() == 0
    p.click("#sheetRun")
    assert p.locator("#measurementLineage tbody tr").first.locator("td").all_inner_texts() == ["1","3","120","2.5e18"]

print("Measurement provenance example, normalization, stale view and independent package reader passed")
