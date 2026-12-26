// Use Playwright's Electron driver with a temporary user data directory.
'use strict';
const { _electron }=require(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
  const [exe,dir]=process.argv.slice(2);
  const project=path.join(dir,'Проверка.vlsi');
  const recipe='GRID DXSI=.01 XMAX=2\nSUBSTR ELEM=B CONC=1e15 ORNT=111\nOXIDIZE MODE="Dry oxidation" TEMP=1050 TIME=10\nPLOT';
  fs.writeFileSync(project,JSON.stringify({format:'VLSI-Studio',version:1,name:'Проверка',active:0,routes:[{name:'example.ice',source:recipe,files:{}}]}));
  const app=await _electron.launch({executablePath:exe,args:['--vlsi-compact','--user-data-dir='+path.join(dir,'profile'),project],timeout:30000});
  try{
    const page=await app.firstWindow();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.waitForFunction(()=>typeof projectName!=='undefined'&&projectName==='Проверка'&&typeof current!=='undefined'&&Math.abs(current?.ox-.025771133)<1e-7,null,{timeout:20000});
    assert.equal(await page.evaluate(()=>typeof require),'undefined');
    assert(await app.evaluate(({app})=>app.isPackaged));
    assert(await page.evaluate(()=>compactMode&&result.frameLimit===2048));
    console.log('Working sets KiB',await app.evaluate(({app})=>app.getAppMetrics().map(x=>[x.type,x.memory.workingSetSize])));
    if(process.argv.includes('--idle'))await require('./idle.cjs').measureIdle(app,'after-project-open');
    await page.click('#services');
    await page.click('[data-action="profileArchive"]');
    assert.equal(await page.locator('#archiveStage option').count(),1);
    assert((await page.innerText('#archiveSummary')).includes('B'));
    assert(await page.isEnabled('#archiveExport'));
    await page.click('#close');
    await page.click('#services');
    await page.click('[data-action="projectTemplates"]');
    assert(await page.isDisabled('#templateApply'));
    await page.setInputFiles('#templateOpen',path.resolve('examples/templates/dry-oxidation.json'));
    await page.waitForSelector('[data-field=temperature][aria-invalid=true]');
    await page.click('#templateSample');
    assert(await page.isEnabled('#templateApply'));
    await page.click('#close');
    await page.click('#project');
    await page.click('#openDrafts');
    await page.setInputFiles('#draftImport',path.resolve('examples/recovery/dry-oxidation.json'));
    await page.waitForSelector('input[name=draftCopy][value="1"]');
    assert(await page.isEnabled('#draftRestore'));
    await page.click('#close');
    await page.click('#services');
    await page.click('[data-action="batchQueue"]');
    await page.setInputFiles('#batchFile',path.resolve('examples/batch/oxidation.json'));
    await page.waitForSelector('#batchRun:enabled');
    await page.click('#batchRun');
    await page.waitForSelector('[data-job=cool][data-state=done]');
    assert.equal(await page.locator('[data-job=blocked]').getAttribute('data-state'),'blocked');
    await page.click('#close');
    await page.click('#materials');
    await page.selectOption('#matList','AlGaN.wz');
    await page.click('#matCommit');
    assert(Math.abs(await page.evaluate(()=>docs[active].materials[0].result.model.bound_C_m2)-.013)<1e-8);
    await page.click('#samplePassport');
    assert.equal(await page.locator('#specimen_material option').count(),20);
    assert.equal(await page.locator('#sheetResult tbody tr').count(),9);
    await page.click('#close');
    await page.click('#chemLab');
    await page.click('#thermoLab');
    assert(await page.isEnabled('#thSave'));
    assert((await page.innerText('#thResult')).includes('75448'));
    await page.click('#close');
    await page.click('#implants');
    await page.click('#rangesLab');
    assert(await page.isEnabled('#sheetJSON'));
    assert((await page.innerText('#sheetResult')).includes('0.2683'));
    await page.click('#ionFlightLab');
    assert.equal(await page.locator('#ionFlight_pair option').count(),20);
    assert(await page.isEnabled('#sheetJSON'));
    await page.click('#pulsesLab');
    assert(await page.isEnabled('#sheetCSV'));
    await page.click('#close');
    await page.click('#transport');
    await page.click('#adaptiveDiffusionLab');
    await page.waitForSelector('#adaptiveBalance[data-after="12"]');
    assert(await page.isEnabled('#sheetJSON'));
    await page.click('#multiSegregationLab');
    await page.waitForSelector('#multiSegBalance[data-interfaces="2"]');
    assert((await page.innerText('#multiSegInterfaces')).includes('0.61'));
    await page.click('#annealSeriesLab');
    assert.equal(await page.locator('#annealSeries_pair option').count(),20);
    assert(await page.isEnabled('#sheetJSON'));
    await page.click('#radialAnnealLab');
    assert.equal(await page.locator('#radialAnnealMaps svg').count(),2);
    assert((await page.innerText('#radialAnnealMaps')).includes('33.8366'));
    await page.click('#dealLab');
    assert(await page.isEnabled('#sheetJSON'));
    await page.click('#regrowLab');
    assert(await page.isEnabled('#sheetCSV'));
    await page.click('#close');
    await page.click('#coatings');
    assert(await page.isEnabled('#sheetJSON'));
    await page.click('#mbeShuttersLab');
    assert((await page.innerText('#mbeShutterLayers')).includes('0.85'));
    assert(await page.isEnabled('#sheetCSV'));
    await page.click('#cvdDepletionLab');
    assert((await page.innerText('#cvdDepletionBalance')).includes('0.176582'));
    assert(await page.isEnabled('#sheetCSV'));
    await page.click('#carbonizeBudgetLab');
    assert((await page.innerText('#carbonBudgetSummary')).includes('5.53048'));
    assert.equal(await page.locator('#carbonBudgetProfile tbody tr').count(),2);
    await page.click('#magnetronGeometryLab');
    assert.equal(await page.locator('#magnetronMaps svg').count(),3);
    assert(await page.isEnabled('#sheetCSV'));
    await page.click('#ebeamRotationLab');
    assert(await page.isVisible('#ebeamRotationSummary'));
    assert(await page.isEnabled('#ebeamTurnsCSV'));
    await page.click('#porousDensificationLab');
    assert((await page.innerText('#densificationSummary')).includes('75'));
    assert(await page.isEnabled('#densificationLayer'));
    await page.click('#grainTextureLab');
    assert(await page.isVisible('#grainTextureMap'));
    assert(await page.isEnabled('#sheetJSON'));
    await page.click('#sectionStatsLab');
    assert.equal(await page.locator('#sectionStats_metric option').count(),20);
    await page.selectOption('#sectionStats_metric','grain');
    await page.click('#sheetRun');
    assert(await page.isVisible('#sectionScale'));
    assert(await page.isEnabled('#sheetCSV'));
    for(const name of ['mbe','mbeFront','mbeProgram','mbeStructure','cvdFlow','cvdMix','epiCvd','carbonize','sicPairs','magFilm','ebeamFilm','pvdTrace','aldCycles']){
      await page.click('#'+name+'Lab');
      assert(await page.isEnabled('#sheetJSON'),name);
      assert(await page.isEnabled('#growthStack'),name);
      if(name==='aldCycles')assert(await page.isVisible('#aldMap'));
      if(name==='pvdTrace'){
        assert.equal(await page.locator('#pvdTrace_mode option').count(),20);
        await page.selectOption('#pvdTrace_mode','react_TaN');
        await page.click('#sheetRun');
        assert.equal(await page.locator('.pvdMap').count(),4);
      }
      if(name==='sicPairs'){
        assert.equal(await page.locator('#sicPairs_axis option').count(),20);
        await page.selectOption('#sicPairs_axis','soi');
        await page.click('#sheetRun');
        assert.equal(await page.locator('#sheetResult tbody tr').count(),5);
        assert(await page.isVisible('#sicImage'));
      }
      if(name==='cvdMix'){
        assert.equal(await page.locator('#cvdMix_recipe option').count(),13);
        await page.selectOption('#cvdMix_recipe','tin');
        await page.click('#sheetRun');
        assert(await page.locator('#cvdMap rect').count()>600);
      }
      if(name==='cvdFlow'){
        await page.selectOption('#cvdFlow_feed','Ge2H6');
        await page.click('#sheetRun');
        assert(await page.locator('#cvdMap rect').count()>600);
        assert(await page.isEnabled('#sheetCSV'));
      }
      if(name==='mbeStructure'){
        assert.equal(await page.locator('#mbeStructure_mode option').count(),6);
        await page.selectOption('#mbeStructure_mode','well');
        await page.click('#sheetRun');
        assert(await page.isEnabled('#sheetCSV'));
        assert.equal(await page.locator('#sheetResult tbody tr').count(),3);
      }
      if(name==='mbeProgram'){
        assert.equal(await page.locator('#mbeProgram_mode option').count(),8);
        await page.selectOption('#mbeProgram_mode','delta');
        await page.click('#sheetRun');
        assert(await page.isEnabled('#sheetCSV'));
        assert.equal(await page.locator('#mbeMap svg').count(),1);
      }
      if(name==='mbeFront'){
        assert.equal(await page.locator('#mbeFront_face option').count(),6);
        assert.equal(await page.locator('#mbeMap svg').count(),1);
        assert((await page.innerText('#mbeMap')).includes('1.92899'));
      }
    }
    for(const name of ['porosity','misfitNet','columns']){
      await page.click('#'+name+'Lab');
      assert(await page.isEnabled('#sheetJSON'),name);
      assert(await page.isEnabled('#growthKeep'),name);
    }
    await page.click('#aldLab');
    assert(await page.isEnabled('#sheetCSV'));
    await page.click('#cmpLab');
    assert((await page.locator('#sheetResult svg').count())>=5);
    await page.click('#close');
    await page.click('#radLab');
    for(let i=0;i<5;i++){
      await page.click('#rad'+i+'Lab');
      assert(await page.isEnabled('#radSave'));
    }
    await page.click('#close');
    await page.click('#qualLab');
    for(let i=0;i<5;i++){
      await page.click('#qual'+i+'Lab');
      assert(await page.isEnabled('#qualSave'));
    }
    await page.click('#close');
    await page.click('#sortLab');
    for(let i=0;i<5;i++){
      await page.click('#sort'+i+'Lab');
      assert(await page.isEnabled('#sortSave'));
    }
    await page.click('#close');
    await page.click('#assemblyLab');
    for(let i=0;i<5;i++){
      await page.click('#assembly'+i+'Lab');
      assert(await page.isEnabled('#assemblySave'));
    }
    await page.click('#close');
    await page.click('#deviceBench');
    for(let i=0;i<5;i++){
      await page.click('#bench'+i+'Lab');
      assert(await page.isEnabled('#benchSave'));
    }
    await page.click('#close');
    await page.click('#wireLab');
    for(let i=0;i<5;i++){
      await page.click('#wire'+i+'Lab');
      assert(await page.isEnabled('#wireSave'));
    }
    await page.click('#close');
    await page.click('#activeAreas');
    for(let i=0;i<5;i++){
      await page.click('#area'+i+'Lab');
      assert(await page.isEnabled('#areaA'));
    }
    await page.click('#close');
    await page.click('#lithography');
    const sample=await page.evaluate(()=>Array.from(maskGds([maskBox(0,0,1,1)],4,2)));
    await page.setInputFiles('#maskFile',{name:'mask.gds',mimeType:'application/octet-stream',buffer:Buffer.from(sample)});
    await page.waitForFunction(()=>maskState.format==='GDSII' && maskState.layer==='4/2');
    await page.click('#etchFrontLab');
    assert.equal(await page.locator('#etchFront_pair option').count(),20);
    assert(await page.isEnabled('#sheetJSON'));
    for(const lab of ['reticle2','projection2','resist2','direct2','transfer2']){
      await page.click('#'+lab+'Lab');
      assert.equal(await page.locator('#patternWindow td').count(),35,lab);
      assert(await page.isEnabled('#patternSave'));
    }
    await page.click('#abbeLab');
    await page.selectOption('#abbe_mode','layout');
    await page.click('#sheetRun');
    assert(await page.isEnabled('#sheetJSON'));
    assert.deepEqual(await page.evaluate(()=>lastAbbe.cuts),[[0,1]]);
    await page.click('#close');
    await page.click('#devicePhysics');
    await page.click('#sicBarrierLab');
    assert.equal(await page.locator('#sheetResult svg').count(),4);
    await page.click('#close');
    await page.click('#devicePhysics');
    assert(await page.isEnabled('#sheetJSON'));
    await page.click('#pulseHeatLab');
    assert.equal(await page.locator('#pulseHeat_mode option').count(),20);
    assert(await page.isEnabled('#sheetCSV'));
    assert.equal(await page.locator('#sheetResult svg').count(),4);
    await page.click('#electroMapLab');
    assert.equal(await page.locator('#electroMap_pair option').count(),20);
    assert(await page.isVisible('#emMap'));
    await page.click('#junctionSGLab');
    await page.selectOption('#junctionSG_method','N');
    await page.click('#sheetRun');
    assert(await page.isEnabled('#sheetCSV'));
    assert.equal(await page.locator('#sheetResult svg').count(),3);
    await page.click('#close');
    await page.click('#devices');
    await page.click('#mosInterfaceLab');
    assert(await page.isVisible('#mosInterfaceSummary'));
    assert.equal(await page.locator('#mosInterfaceResiduals tbody tr').count(),2);
    await page.click('#sicContactFitLab');
    assert(await page.isVisible('#sicContactFitSummary'));
    assert.equal(await page.locator('#sicContactFitRegions p').count(),2);
    await page.click('#bolometerMembraneLab');
    assert(await page.isVisible('#bolometerSummary'));
    assert.equal(await page.locator('#bolometerLosses tbody tr').count(),3);
    await page.click('#diodeFeedbackLab');
    assert(await page.isVisible('#diodeFeedbackSummary'));
    assert.equal(await page.locator('#diodeFeedbackPoints tbody tr').count(),129);
    await page.click('#mosSelfHeatLab');
    assert(await page.isVisible('#mosSelfHeatSummary'));
    assert.equal(await page.locator('#mosSelfHeatMap rect').count(),561);
    assert(await page.isEnabled('#mosSelfHeatSpice'));
    await page.click('#contactNoiseLab');
    assert(await page.isVisible('#contactNoiseSummary'));
    assert.equal(await page.locator('#sheetResult svg').count(),3);
    await page.click('#photodiodeACLab');
    assert(await page.isVisible('#photodiodeACSummary'));
    assert.equal(await page.locator('#photodiodeACBranches tbody tr').count(),3);
    await page.click('#piezoresistiveBridgeLab');
    assert(await page.isVisible('#piezoresistiveSummary'));
    assert.equal(await page.locator('#piezoresistiveArms tbody tr').count(),4);
    await page.click('#waferVariationLab');
    assert(await page.isVisible('#waferVariationSummary'));
    assert.equal(await page.locator('#waferVariationMaps svg').count(),4);
    await page.selectOption('#waferVariationDie','D09-09');
    assert.equal(await page.locator('#waferVariationMaps rect[stroke-width="2"]').count(),4);
    await page.click('#modelCornersLab');
    assert(await page.isVisible('#modelCornersSummary'));
    assert.equal(await page.locator('#modelCornersCoverage tbody tr').count(),6);
    assert(await page.isEnabled('#modelCornersSpice'));
    await page.click('#hallBarLab');
    await page.selectOption('#hallBar_source','route');
    await page.click('#sheetRun');
    assert(await page.isEnabled('#sheetJSON'));
    assert((await page.innerText('#sheetResult')).includes('CHASUM'));
    await page.click('#carrierPathLab');
    assert.equal(await page.locator('#carrierPath_kind option').count(),20);
    await page.selectOption('#carrierPath_source','route');
    await page.click('#sheetRun');
    assert(await page.isEnabled('#sheetJSON'));
    await page.click('#testKeysLab');
    assert(await page.isEnabled('#sheetCSV'));
    assert.equal(await page.locator('#sheetResult svg').count(),3);
    await page.click('#close');
    await page.click('#nano');
    assert(await page.isEnabled('#sheetJSON'));
    await page.click('#reliabilityLab');
    assert.equal(await page.locator('#reliability_mode option').count(),20);
    assert.equal(await page.locator('.lifePlot').count(),3);
    await page.click('#photoSpectrumLab');
    assert.equal(await page.locator('#photoSpectrum_mode option').count(),20);
    assert(await page.isEnabled('#sheetCSV'));
    assert.equal(await page.locator('#sheetResult svg').count(),4);
    await page.click('#yeeFilmLab');
    assert(await page.isEnabled('#sheetCSV'));
    await page.click('#photoCellLab');
    await page.selectOption('#photoCell_source','fdtd');
    await page.click('#sheetRun');
    assert(await page.isEnabled('#sheetJSON'));
    assert.equal(await page.locator('#sheetResult svg').count(),3);
    await page.click('#close');
    await page.keyboard.press('F2');
    assert.equal(await page.locator('#rvTool option').count(),20);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#rvDialog',{state:'detached'});
    await page.click('#research');
    for(const lab of ['feedstock','boule','bulkDefect','waferFinish','engineeredWafer']){
      await page.click('#'+lab+'Lab');
      assert.equal(await page.locator('#waferMap [data-i]').count(),73,lab);
      assert(await page.isEnabled('#waferSave'));
    }
    await page.click('#fabLab');
    assert.equal(await page.inputValue('#fab_id'),'B10');
    await page.click('#fab_demo');
    assert((await page.innerText('#fab_schedule')).includes('Q2'));
    await page.click('#close');
    await page.click('#research');
    assert(await page.isEnabled('#sheetJSON'));
    await page.setInputFiles('#rawFile',path.resolve('examples/units/profile-m.csv'));
    await page.waitForFunction(()=>$('measureImport_data').raw?.name==='profile-m.csv');
    await page.selectOption('#measureImport_xu','1000000');
    await page.selectOption('#measureImport_yu','1e-6');
    await page.click('#sheetRun');
    assert((await page.innerText('#measureUnitView')).includes('0.25'));
    assert(await page.isEnabled('#measureUnitCSV'));
    await page.click('#trainingExport summary');
    await page.waitForSelector('#trainingSave:enabled');
    assert((await page.innerText('#trainingPreview')).includes('metadata.author'));
    await page.click('#windowPlanLab');
    assert.equal(await page.locator('#windowPlan_mode option').count(),20);
    assert(await page.isVisible('#wpHTML'));
    await page.click('#exchangeLab');
    assert.equal(await page.locator('#exchange_mode option').count(),20);
    await page.click('#exAccept');
    assert(await page.isEnabled('#exSave'));
    await page.click('#spaceLab');
    assert.equal(await page.locator('#space_mode option').count(),20);
    assert(await page.isEnabled('#sheetCSV'));
    assert(await page.isVisible('#spaceCanvas'));
    await page.click('#inverseLab');
    assert.equal(await page.locator('#inverse_mode option').count(),20);
    assert(await page.isEnabled('#sheetCSV'));
    assert.equal(await page.locator('#sheetResult svg').count(),3);
    await page.click('#digitalLabLab');
    assert.equal(await page.locator('#digitalLab_mode option').count(),20);
    assert(await page.isEnabled('#sheetCSV'));
    assert.equal(await page.locator('#sheetResult svg').count(),2);
    await page.click('#solverBenchLab');
    assert.equal(await page.locator('#solverBench_mode option').count(),20);
    assert(await page.isEnabled('#sheetCSV'));
    assert.equal(await page.locator('#sheetResult svg').count(),4);
    await page.click('#validateModelLab');
    assert(await page.isEnabled('#sheetCSV'));
    await page.click('#close');
    await page.click('#course');
    await page.click('#lessonLab');
    assert.equal(await page.locator('#lesson_mode option').count(),20);
    await page.selectOption('#lsForecast','0');
    await page.click('#lsRun');
    assert(await page.isVisible('#lsAnswer'));
    await page.click('#meterLab');
    assert.equal(await page.locator('#meter_mode option').count(),20);
    await page.click('#meterAdd');
    assert(await page.isEnabled('#meterBook'));
    await page.click('#pilotLab');
    assert.equal(await page.locator('#pilot_mode option').count(),20);
    assert(await page.isVisible('#pilotHTML'));
    await page.click('#platformLabLab');
    assert.equal(await page.evaluate(()=>window.studioDesktop.architecture),process.env.VLSI_ARCH||process.arch);
    assert(await page.evaluate(()=>platformBoot));
    await page.click('#close');
    await page.click('#profiles');
    await page.click('#diffusionLab');
    assert(await page.isEnabled('#bcExport'));
    await page.click('#close');
    await page.selectOption('#lang','zh');
    await page.selectOption('#lang','en');
    await page.selectOption('#lang','ru');
    if(process.argv.includes('--idle'))await require('./idle.cjs').measureIdle(app,'after-labs-close');
    assert.deepEqual(errors,[]);
    console.log('Native runtime',await app.evaluate(()=>[process.platform,process.arch,process.versions.electron]));
    console.log('Packaged UI, project launch, x86 profile, sandbox and three languages passed');
  }finally{await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
