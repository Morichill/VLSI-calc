"""Exercise the shipped branch trio in a clean browser and read its patch in Node."""
import json
from pathlib import Path
import subprocess
from science import studio

fixture = Path("examples/branches/oxidation.json")
with studio() as p:
    p.select_option("#lang", "en")
    p.click("#services")
    p.click('[data-action="recipeMerge"]')
    assert p.is_disabled("#recipePatchSave")
    assert not p.inner_text("#recipeMergePreview")
    p.set_input_files("#recipeBranchesInput", fixture)
    p.wait_for_selector("#recipePatchSave:enabled")
    clean = p.inner_text("#recipeMergePreview")
    assert "TEMP=1000 TIME=20" in clean

    with p.expect_download() as save:
        p.click("#recipePatchSave")
    result = subprocess.run(["node", "-e", """const fs=require('node:fs');
        const base=JSON.parse(fs.readFileSync(process.argv[1],'utf8')).base;
        const patch=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
        require('./src/recipeMerge').applyRecipePatch(base,patch)
        .then(result=>console.log(JSON.stringify(result)))
        .catch(e=>{console.error(e);process.exitCode=1});
        """, str(fixture), str(save.value.path())], check=True, capture_output=True)
    assert json.loads(result.stdout)["source"] == clean
    data = json.loads(fixture.read_bytes())
    data["right"]["operations"][2]["text"] = data["right"]["operations"][2]["text"].replace("1050", "950")
    p.fill("#recipeBranchesText", json.dumps(data))
    assert p.is_disabled("#recipePatchSave") and not p.inner_text("#recipeMergePreview")
    p.click("#recipeMergeRun")
    assert "oxidation:TEMP" in p.inner_text("#recipeMergeConflicts")
    assert p.is_disabled("#recipeMergeApply")
    p.select_option('[aria-label="oxidation:TEMP"]', "left")
    assert p.inner_text("#recipeMergePreview") == clean
    p.select_option('[aria-label="oxidation:TEMP"]', "right")
    assert "TEMP=950 TIME=20" in p.inner_text("#recipeMergePreview")
    p.click("#recipeMergeApply")
    p.wait_for_function("() => fileName==='merged.ice' && !!result && !worker")
    expected = subprocess.check_output(["node", "-e", """const simulate=require('./src/engine');
        console.log(simulate(process.argv[1],{},()=>{},require('./src/kernel')).plots.at(-1).ox);
        """, clean.replace("TEMP=1000", "TEMP=950")], text=True)
    assert abs(p.evaluate("current.ox") - float(expected)) < 1e-8
    assert "TEMP=950 TIME=20" in p.input_value("#editor")
    assert p.evaluate("docs.length") == 2

print("Recipe merge fixture, conflict resolution, independent patch reader and opening as a route passed")
