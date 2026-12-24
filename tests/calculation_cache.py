"""Exercise the cache with the packaged macro example and read its journal in Node."""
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

    def cache_dialog():
        p.click("#services")
        p.click('[data-action="calculationCache"]')
        return p.inner_text("#cacheStatus")

    assert cache_dialog() == "Cache is disabled"
    p.check("#cacheEnable")
    assert p.inner_text("#cacheStatus") == "No completed calculation"
    p.click("#close")

    def run():
        p.click("#run")
        p.wait_for_function("() => !!result && !worker")
        return p.evaluate("current.ox")

    first = run()
    assert abs(first - .025771133) < 1e-7
    assert "No saved result" in cache_dialog()
    p.click("#close")
    p.click("#project")
    p.fill("#projectName", "Renamed dry oxidation")
    with p.expect_download():
        p.click("#writeProject")
    p.wait_for_selector("#dialog", state="hidden")
    p.evaluate("() => {result.plots.at(-1).ox=-123}")
    assert run() == first
    assert "All dependencies matched" in cache_dialog()
    p.click("#close")

    p.set_input_files("#files", {"name":"oxidation.mac","mimeType":"text/plain",
                                  "buffer":attachment.replace("1050","1000").encode()})
    p.wait_for_function("() => files['oxidation.mac'].includes('1000') && !result")
    p.click("#close")
    assert cache_dialog() == "No completed calculation"
    p.click("#close")
    changed = run()
    assert 0 < changed < first
    assert "Recipe or attachments changed" in cache_dialog()
    with p.expect_download() as save:
        p.click("#cacheExport")
    log = subprocess.run(["node","-e","""const fs=require('node:fs');
      console.log(JSON.stringify(require('./src/calculationCache').readCalculationCacheLog(fs.readFileSync(process.argv[1],'utf8'))));
      """,str(save.value.path())],check=True,capture_output=True)
    records=json.loads(log.stdout)
    assert [r["status"] for r in records] == ["miss","hit","miss"]
    assert records[0]["signature"] == records[1]["signature"]
    assert records[1]["signature"]["inputs"] != records[2]["signature"]["inputs"]
    assert records[2]["oxide"] == {"value":changed,"unit":"µm"}
    assert records[2]["accuracy"]["frameLimit"] in [2048,50000]
    assert set(records[2]["signature"]) == {"model","inputs","grid","accuracy"}

print("Cache example, project rename, attachment invalidation, isolated result and independent journal reader passed")
