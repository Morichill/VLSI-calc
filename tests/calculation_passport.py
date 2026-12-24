"""Run the shipped passport example through the offline Studio UI."""
import hashlib
import json
from pathlib import Path
import subprocess
from science import studio

project = Path("examples/passport/oxidation.vlsi")
attachment = json.loads(project.read_bytes())["routes"][0]["files"]["oxidation.mac"]

with studio() as p:
    p.select_option("#lang", "en")
    p.set_input_files("#files", project)
    p.wait_for_function("() => projectName==='Dry oxidation passport' && !!result && !worker")
    assert abs(p.evaluate("result.plots.at(-1).ox") - .025771133) < 1e-7

    def open_passport():
        p.click("#services")
        p.click('[data-action="calculationPassport"]')

    def passport():
        open_passport()
        p.wait_for_selector("#passportSave:enabled")
        return json.loads(p.inner_text("#passportCurrent"))

    first = passport()
    assert first["files"]["oxidation.mac"] == hashlib.sha256(attachment.encode()).hexdigest()
    assert {"value": 1050, "unit": "oC"} in first["parameters"].values()
    assert {"value": 10, "unit": "min"} in first["parameters"].values()
    with p.expect_download() as save:
        p.click("#passportSave")
    exported = save.value.path()
    result = subprocess.run(["node", "-e", """const fs=require('node:fs');
        require('./src/calculationPassport').readCalculationPassport(fs.readFileSync(process.argv[1],'utf8'))
        .then(doc=>console.log(JSON.stringify(doc))).catch(e=>{console.error(e);process.exitCode=1});
        """, str(exported)], check=True, capture_output=True)
    assert json.loads(result.stdout) == first
    p.click("#close")
    p.evaluate("replacement=>{files['oxidation.mac']=replacement;run()}", attachment.replace("1050", "1000"))
    p.wait_for_function("() => !!result && !worker")
    second = passport()
    assert first["id"] != second["id"]
    p.set_input_files("#passportImport", exported)
    p.wait_for_function("() => $('passportDiff').textContent.includes('TEMP')")
    assert "files.oxidation.mac" in p.inner_text("#passportDiff")
    p.click("#close")
    p.evaluate("() => {$('editor').value='BOGUS';run()}")
    p.wait_for_function("() => !!lastError && !worker")
    open_passport()
    assert p.inner_text("#passportStatus") == "Run the calculation first."
    assert p.locator("#passportCurrent").count() == 0

print("Passport example, export, independent reader, comparison and stale-result guard passed")
