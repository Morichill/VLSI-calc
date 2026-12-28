"""Build a portable, offline HTML file from the lifted kernel, UI and examples."""
import base64, hashlib, json, re, shutil, subprocess
from tempfile import NamedTemporaryFile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def read(name):
    text=(root/'src'/name).read_text(encoding='utf-8-sig')
    if name=='adaptiveDiffusionUI.js':
        sample=(root/'examples/diffusion/closed-boron.json').read_text(encoding='utf-8')
        text=text.replace("/*ADAPTIVE_EXAMPLE*/''",json.dumps(sample))
    if name=='multiSegregationUI.js':
        sample=(root/'examples/segregation/moving-stack.json').read_text(encoding='utf-8')
        text=text.replace("/*MULTISEG_EXAMPLE*/''",json.dumps(sample))
    if name=='radialAnnealUI.js':
        sample=(root/'examples/anneal/radial-budget.json').read_text(encoding='utf-8')
        text=text.replace("/*RADIAL_EXAMPLE*/''",json.dumps(sample))
    if name=='mbeShuttersUI.js':
        sample=(root/'examples/mbe/shutter-switch.json').read_text(encoding='utf-8')
        text=text.replace("/*SHUTTER_EXAMPLE*/''",json.dumps(sample))
    if name=='cvdDepletionUI.js':
        sample=(root/'examples/cvd/depleted-channel.json').read_text(encoding='utf-8')
        text=text.replace("/*DEPLETION_EXAMPLE*/''",json.dumps(sample))
    if name=='carbonizeBudgetUI.js':
        sample=(root/'examples/carbonization/silicon-budget.json').read_text(encoding='utf-8')
        text=text.replace("/*CARBON_BUDGET_EXAMPLE*/''",json.dumps(sample))
    if name=='magnetronGeometryUI.js':
        sample=(root/'examples/pvd/magnetron-trench.json').read_text(encoding='utf-8')
        text=text.replace("/*MAGNETRON_EXAMPLE*/''",json.dumps(sample))
    if name=='ebeamRotationUI.js':
        sample=(root/'examples/pvd/ebeam-rotation.json').read_text(encoding='utf-8')
        text=text.replace("/*EBEAM_ROTATION_EXAMPLE*/''",json.dumps(sample))
    if name=='porousDensificationUI.js':
        sample=(root/'examples/films/porous-anneal.json').read_text(encoding='utf-8')
        text=text.replace("/*DENSIFICATION_EXAMPLE*/''",json.dumps(sample))
    if name=='grainTextureUI.js':
        sample=(root/'examples/films/grain-texture.json').read_text(encoding='utf-8')
        text=text.replace("/*GRAIN_TEXTURE_EXAMPLE*/''",json.dumps(sample))
    if name=='mosInterfaceUI.js':
        sample=(root/'examples/devices/mos-interface.json').read_text(encoding='utf-8')
        text=text.replace("/*MOS_INTERFACE_EXAMPLE*/''",json.dumps(sample))
    if name=='sicContactFitUI.js':
        sample=(root/'examples/devices/sic-contact-iv.json').read_text(encoding='utf-8')
        text=text.replace("/*SIC_CONTACT_FIT_EXAMPLE*/''",json.dumps(sample))
    if name=='bolometerMembraneUI.js':
        sample=(root/'examples/devices/bolometer-membrane.json').read_text(encoding='utf-8')
        text=text.replace("/*BOLOMETER_MEMBRANE_EXAMPLE*/''",json.dumps(sample))
    if name=='diodeFeedbackUI.js':
        sample=(root/'examples/devices/diode-feedback.json').read_text(encoding='utf-8')
        text=text.replace("/*DIODE_FEEDBACK_EXAMPLE*/''",json.dumps(sample))
    if name=='mosSelfHeatUI.js':
        sample=(root/'examples/devices/mos-self-heat.json').read_text(encoding='utf-8')
        text=text.replace("/*MOS_SELF_HEAT_EXAMPLE*/''",json.dumps(sample))
    if name=='contactNoiseUI.js':
        sample=(root/'examples/devices/contact-noise.json').read_text(encoding='utf-8')
        text=text.replace("/*CONTACT_NOISE_EXAMPLE*/''",json.dumps(sample))
    if name=='photodiodeACUI.js':
        sample=(root/'examples/devices/photodiode-ac.json').read_text(encoding='utf-8')
        text=text.replace("/*PHOTODIODE_AC_EXAMPLE*/''",json.dumps(sample))
    if name=='piezoresistiveBridgeUI.js':
        sample=(root/'examples/devices/piezoresistive-bridge.json').read_text(encoding='utf-8')
        text=text.replace("/*PIEZORESISTIVE_EXAMPLE*/''",json.dumps(sample))
    if name=='waferVariationUI.js':
        sample=(root/'examples/devices/wafer-variation.json').read_text(encoding='utf-8')
        text=text.replace("/*WAFER_VARIATION_EXAMPLE*/''",json.dumps(sample))
    if name=='modelCornersUI.js':
        sample=(root/'examples/devices/model-corners.json').read_text(encoding='utf-8')
        text=text.replace("/*MODEL_CORNERS_EXAMPLE*/''",json.dumps(sample))
    if name=='jointCalibrationUI.js':
        sample=(root/'examples/devices/joint-calibration.json').read_text(encoding='utf-8')
        text=text.replace("/*JOINT_CALIBRATION_EXAMPLE*/''",json.dumps(sample))
    if name=='sensitivitySpectrumUI.js':
        sample=(root/'examples/devices/sensitivity-spectrum.json').read_text(encoding='utf-8')
        text=text.replace("/*SENSITIVITY_SPECTRUM_EXAMPLE*/''",json.dumps(sample))
    if name=='likelihoodProfileUI.js':
        sample=(root/'examples/devices/likelihood-profile.json').read_text(encoding='utf-8')
        text=text.replace("/*LIKELIHOOD_PROFILE_EXAMPLE*/''",json.dumps(sample))
    if name=='correlatedMonteCarloUI.js':
        sample=(root/'examples/devices/correlated-monte-carlo.json').read_text(encoding='utf-8')
        text=text.replace("/*CORRELATED_MONTE_CARLO_EXAMPLE*/''",json.dumps(sample))
    if name=='globalSensitivityUI.js':
        sample=(root/'examples/devices/global-sensitivity.json').read_text(encoding='utf-8')
        text=text.replace("/*GLOBAL_SENSITIVITY_EXAMPLE*/''",json.dumps(sample))
    if name=='robustOptimizationUI.js':
        sample=(root/'examples/devices/robust-optimization.json').read_text(encoding='utf-8')
        text=text.replace("/*ROBUST_OPTIMIZATION_EXAMPLE*/''",json.dumps(sample))
    if name=='activeExperimentUI.js':
        sample=(root/'examples/devices/active-experiment.json').read_text(encoding='utf-8')
        text=text.replace("/*ACTIVE_EXPERIMENT_EXAMPLE*/''",json.dumps(sample))
    if name=='multiFidelityUI.js':
        sample=(root/'examples/devices/multi-fidelity-oxidation.json').read_text(encoding='utf-8')
        text=text.replace("/*MULTI_FIDELITY_EXAMPLE*/''",json.dumps(sample))
    if name=='timedOptimizationUI.js':
        sample=(root/'examples/devices/timed-optimization.json').read_text(encoding='utf-8')
        text=text.replace("/*TIMED_OPTIMIZATION_EXAMPLE*/''",json.dumps(sample))
    if name=='calibrationTransferUI.js':
        sample=(root/'examples/devices/calibration-transfer.json').read_text(encoding='utf-8')
        text=text.replace("/*CALIBRATION_TRANSFER_EXAMPLE*/''",json.dumps(sample))
    if name=='waferRegistrationUI.js':
        sample=(root/'examples/devices/wafer-registration.json').read_text(encoding='utf-8')
        text=text.replace("/*WAFER_REGISTRATION_EXAMPLE*/''",json.dumps(sample))
    if name=='spectrumBackgroundUI.js':
        sample=(root/'examples/devices/spectrum-background.json').read_text(encoding='utf-8')
        text=text.replace("/*SPECTRUM_BACKGROUND_EXAMPLE*/''",json.dumps(sample))
    if name=='simsDepthUI.js':
        sample=(root/'examples/devices/sims-depth.json').read_text(encoding='utf-8')
        text=text.replace("/*SIMS_DEPTH_EXAMPLE*/''",json.dumps(sample))
    if name=='ellipsometryFitUI.js':
        sample=(root/'examples/devices/ellipsometry-fit.json').read_text(encoding='utf-8')
        text=text.replace("/*ELLIPSOMETRY_FIT_EXAMPLE*/''",json.dumps(sample))
    if name=='dislocationMapUI.js':
        sample=(root/'examples/devices/dislocation-map.json').read_text(encoding='utf-8')
        text=text.replace("/*DISLOCATION_MAP_EXAMPLE*/''",json.dumps(sample))
    if name=='afmRoughnessUI.js':
        sample=(root/'examples/devices/afm-roughness.json').read_text(encoding='utf-8')
        text=text.replace("/*AFM_ROUGHNESS_EXAMPLE*/''",json.dumps(sample))
    if name=='temperatureIVUI.js':
        sample=(root/'examples/devices/temperature-iv.json').read_text(encoding='utf-8')
        text=text.replace("/*TEMPERATURE_IV_EXAMPLE*/''",json.dumps(sample))
    if name=='detectionLimitsUI.js':
        sample=(root/'examples/devices/detection-limits.json').read_text(encoding='utf-8')
        text=text.replace("/*DETECTION_LIMITS_EXAMPLE*/''",json.dumps(sample))
    if name=='exchange.js':
        files='top.gds top.oas top.cif top.dxf top.svg surface.stl surface.obj surface.vtu surface.xdmf surface.msh profile.h5 profile.nc profile.npy profile.csv profile.tsv route.vlsi passive.cir reflection.s1p resonance_rf.csv report.ipynb'.split()
        fixtures={f:base64.b64encode((root/'examples'/'exchange'/f).read_bytes()).decode() for f in files}
        text=text.replace('/*EXCHANGE_FILES*/',json.dumps(fixtures))
    return text
examples={p.name:p.read_text(encoding='ascii') for p in sorted((root/'Icecrem').glob('ex*'))}
html=read('index.html').replace('/*CSS*/',read('style.css')+read('projects.css')+read('workspace.css'))
html=html.replace('/*LOGO*/','data:image/svg+xml;base64,'+base64.b64encode((root/'src/logo.svg').read_bytes()).decode())
html=html.replace('/*PARSER*/',base64.b64encode((root/'src/vendor/layout-engine.bin').read_bytes()).decode())
html=html.replace('/*CLIP*/',read('vendor/clipper.js')+'\n/*\n'+read('vendor/NOTICE.md').replace('*/','* /')+'\n*/')
html=html.replace('/*CORE*/',read('kernel.js')+read('paths.js')+read('macros.js')+read('solverWire.js')+read('engine.js')+'\n'+read('seriesLab.js').split('function rsSeriesView')[0]+'\n'+read('thermalCases.js')+'\n'+read('electricalCases.js'))
html=html.replace('/*DATA*/',json.dumps(examples).replace('<',r'\u003c'))
fixtures={key:json.loads((root/'tests'/name).read_text(encoding='utf8'))['vectors']
          for key,name in [('implant','implant_kernel.json'),('cumin','cumin.json')]}
electrical=json.loads((root/'tests/electrical_kernel.json').read_text(encoding='utf8'))
fixtures['electrical']={proc:[row['outputs'] for row in rows] for proc,rows in electrical.items()}
fixtures['thermal']={}
for proc,file in [('OXID1','oxid1'),('OXID2','oxid2'),('OXITRI','oxitri'),('EPI','epi_kernel')]:
    rows=json.loads((root/'tests'/(file+'.json')).read_text(encoding='utf8'))
    fixtures['thermal'][proc]={name:[row['outputs'],row.get('steps',[])] for name,row in rows.items()}
worker=html.split('<script id="worker" type="text/plain">',1)[1].split('</script>',1)[0]
version=json.loads((root/'desktop/package.json').read_text(encoding='utf8'))['version']
calculation_build=dict(version=version,engineSHA256=hashlib.sha256(worker.encode('utf8')).hexdigest())
html=html.replace('/*UI*/','const calculationBuild='+json.dumps(calculation_build)+';\nconst kernelFixtures='+json.dumps(fixtures,separators=(',',':'))+';\nconst epiRef='+read('epiRef.json')+';\nconst oxidationRef='+read('oxidationRef.json')+';\nconst thermalRef='+read('thermalRef.json')+';\nconst amorphDoses='+read('amorphous.json')+';\nconst impGrid='+read('ranges.json')+';\nconst umodSamples='+read('umod.json')+';\n'+'\n'.join(read(f+'.js') for f in ['paths','macros','solverWire','catalog','winTable','winReader','iceCases','iceWorkshop','macroReference','macroSession','editorReference','editorSession','documentReference','documentSession','navigationReference','navigation','branchReference','branch','winWriter','winPrint','winExport','locale','recipeFields','calculationPassport','recipeMerge','recipeMergeUI','calculationPassportUI','calculationCache','calculationCacheUI','profileArchiveUI','projectTemplate','projectTemplateUI','batchQueue','batchQueueUI','ui','axes','cursors','compare','svgView','layers','fields','volume','evolution','dataTable','plates','vectorPrint','vectorLab','wafer','materials','siDefaults','silicon','sige','sic','nitrides','arsenides','dielectrics','metals','sheets','interfaces','crystal','stoichiometry','thermo','phases','defects','labSheet','observation','oxide','kinetic','grains','domains','xrd','beam','ranges','cumin','pearson','target','tilt','channels','bca','ionFlight','damage','erosion','pulses','transport','adaptiveDiffusion','adaptiveDiffusionUI','fick','variableD','mutual','pairFlow','ivBalance','ted','clusters','activate','segregation','multiSegregation','multiSegregationUI','fastPaths','furnace','annealSeries','radialAnneal','radialAnnealUI','ambient','deal','massoud','locos','rta','laserMelt','homo','hetero','regrow','coatings','growth','epiGrowth','mbeFront','mbeProgram','mbeShutters','mbeShuttersUI','mbeStructure','cvdFlow','cvdDepletion','cvdDepletionUI','cvdMix','carbonizeStep','carbonize','carbonizeBudget','carbonizeBudgetUI','sicPairs','vacuumGrowth','pvdTrace','magnetronGeometry','magnetronGeometryUI','ebeamRotation','ebeamRotationUI','aldCycles','filmStructure','porousDensification','porousDensificationUI','grainTexture','grainTextureUI','sectionStats','adsorb','evaporate','sputter','cvd','ald','pecvd','trench','copper','silicide','cmp','maskLayout','maskEdit','maskRules','abbe','patternCore','patternProcess','patternLab','activeProcess','activeLab','wireProcess','wireLab','photoFilm','developCD','eBeam','wetSi','ionEtch','etchFront','cycles','physics','bands','fermiLabSi','poissonFV','electroMap','unifiedMu','junctionSG','trapRates','impactField','contactIV','biasModes','heatDevice','pulseHeat','sicBarrier','devices','carrierPath','hallBar','pnCurve','pinStorage','gateCap','mosInterface','mosInterfaceUI','sicContactFit','sicContactFitUI','diodeFeedback','diodeFeedbackUI','mosSelfHeat','mosSelfHeatUI','contactNoise','contactNoiseUI','photodiodeAC','photodiodeACUI','piezoresistiveBridge','piezoresistiveBridgeUI','waferVariation','waferVariationUI','modelCorners','modelCornersUI','planarIV','gateShapes','verticalBjt','ganChannel','powerCell','testKeys','nano','squareWell','quantumCharge','deviceBench','deviceBenchUI','assemblyProcess','assemblyLab','sortModel','sortProcess','sortLab','barrierStack','wireDot','filmLight','bolometerMembrane','bolometerMembraneUI','photoSpectrum','yeeFilm','photoCell','stressFilm','oxideAging','metalLife','reliability','qualStats','qualProcess','qualLab','radPath','radResponse','radLab','research','detectionLimits','detectionLimitsUI','temperatureIV','temperatureIVUI','afmRoughness','afmRoughnessUI','dislocationMap','dislocationMapUI','ellipsometryFit','ellipsometryFitUI','jointCalibration','jointCalibrationUI','sensitivitySpectrum','sensitivitySpectrumUI','likelihoodProfile','likelihoodProfileUI','correlatedMonteCarlo','correlatedMonteCarloUI','globalSensitivity','globalSensitivityUI','robustOptimization','robustOptimizationUI','activeExperiment','activeExperimentUI','multiFidelity','multiFidelityUI','timedOptimization','timedOptimizationUI','calibrationTransfer','calibrationTransferUI','waferRegistration','waferRegistrationUI','spectrumBackground','spectrumBackgroundUI','exchange','spaceLab','solverBench','specimen','measurementProvenance','profileUnits','trainingExport','measureImport','digitalLab','fab','fabUI','waferProcess','waferLab','simsSrp','simsDepth','simsDepthUI','factorPlan','windowPlan','seriesLab','sensitivityLab','profileFit','tradeoff','uncertainty','identify','inverseLab','validateModel','course','guided','lesson','meter','pilot','assignment','explainFick','simulators','probeBench','labBook','rfeBridge','diffusionWasm','platformLab','replayLab','filmStack','geometry','solids','mesh1','mesh3','front','linear','timeStep','diffusion','profiles','chart','studio','mobility','services','draftRecovery','draftRecoveryUI','projects','layout','route','inspector','debug','history','report','kernelCheck','compat','access','reviewer','workspace','code']))
# Keep the previous runnable document until the complete script blocks parse.
# Standalone Python builds remain available on systems without Node.
node=shutil.which('node')
if node:
    for attrs,body in re.findall(r'<script([^>]*)>(.*?)</script>',html,re.S):
        if 'id="layoutEngine"' not in attrs:
            subprocess.run([node,'--check','-'],input=body.encode('utf8'),check=True)
target=root/'ICECREM.html'
with NamedTemporaryFile(dir=root,delete=False) as f:
    temp=Path(f.name)
    f.write(html.encode('utf8'))
try:
    temp.chmod(target.stat().st_mode if target.exists() else 0o644)
    temp.replace(target)
finally:
    temp.unlink(missing_ok=True)

