"""Build a portable, offline HTML file from the lifted kernel, UI and examples."""
import base64, hashlib, json, re, shutil, subprocess
from tempfile import NamedTemporaryFile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bundled_examples = {
    'acceleratedLifeUI.js': ('examples/exchange/accelerated-life.json', "/*ACCELERATED_LIFE_EXAMPLE*/''"),
    'competingRisksUI.js': ('examples/exchange/competing-risks.json', "/*COMPETING_RISKS_EXAMPLE*/''"),
    'thermalCyclingUI.js': ('examples/exchange/thermal-cycling.json', "/*THERMAL_CYCLING_EXAMPLE*/''"),
    'sharedComponentsUI.js': ('examples/exchange/shared-components.json', "/*SHARED_COMPONENTS_EXAMPLE*/''"),
    'materialPassportUI.js': ('examples/exchange/material-passport.json', "/*MATERIAL_PASSPORT_EXAMPLE*/''"),
    'externalCalcUI.js': ('examples/exchange/external-resistor.json', "/*EXTERNAL_JOB_EXAMPLE*/''"),
    'barrierStudyUI.js': ('examples/devices/barrier-study.json', "/*BARRIER_STUDY_EXAMPLE*/''"),
    'meshAssemblyUI.js': ('examples/exchange/mesh-assembly.json', "/*MESH_ASSEMBLY_EXAMPLE*/''"),
    'spectralCoatingUI.js': ('examples/exchange/spectral-coating.json', "/*SPECTRAL_COATING_EXAMPLE*/''"),
    'iceLexicalUI.js': ('examples/training/ice-lexical.json', "/*ICE_LEXICAL_EXAMPLE*/''"),
    'iceCorpusUI.js': ('examples/training/ice-corpus.json', "/*ICE_CORPUS_EXAMPLE*/''"),
    'iceAcceptanceUI.js': ('examples/training/ice-acceptance.json', "/*ICE_ACCEPTANCE_EXAMPLE*/''"),
    'iceLibraryUI.js': ('examples/training/ice-library.json', "/*ICE_LIBRARY_EXAMPLE*/''"),
    'icePrintAuditUI.js': ('examples/training/ice-print-audit.json', "/*ICE_PRINT_AUDIT_EXAMPLE*/''"),
    'iceNumericUI.js': ('examples/training/ice-numeric.json', "/*ICE_NUMERIC_EXAMPLE*/''"),
    'iceBinaryArchiveUI.js': ('examples/training/ice-binary-archive.json', "/*ICE_BINARY_ARCHIVE_EXAMPLE*/''"),
    'iceRecordingUI.js': ('examples/training/ice-recording.json', "/*ICE_RECORDING_EXAMPLE*/''"),
    'iceMacroTraceUI.js': ('examples/training/ice-macro-trace.json', "/*ICE_MACRO_TRACE_EXAMPLE*/''"),
    'iceSyntaxUI.js': ('examples/training/ice-syntax.json', "/*ICE_SYNTAX_EXAMPLE*/''"),
    'localDiagnosticsUI.js': ('examples/training/local-diagnostics.json', "/*LOCAL_DIAGNOSTICS_EXAMPLE*/''"),
    'releaseManifestUI.js': ('examples/training/release-manifest.json', "/*RELEASE_MANIFEST_EXAMPLE*/''"),
    'installationPolicyUI.js': ('examples/training/installation-policy.json', "/*INSTALLATION_POLICY_EXAMPLE*/''"),
    'largeMapUI.js': ('examples/training/large-map.json', "/*LARGE_MAP_EXAMPLE*/''"),
    'tabularExportUI.js': ('examples/training/tabular-export.json', "/*TABULAR_EXPORT_EXAMPLE*/''"),
    'routeHistoryUI.js': ('examples/training/route-history.json', "/*ROUTE_HISTORY_EXAMPLE*/''"),
    'deferredLabsUI.js': ('examples/training/deferred-labs.json', "/*DEFERRED_LABS_EXAMPLE*/''"),
    'visualSoakUI.js': ('examples/training/visualization-soak.json', "/*VISUAL_SOAK_EXAMPLE*/''"),
    'powerJournalUI.js': ('examples/training/power-journal.json', "/*POWER_JOURNAL_EXAMPLE*/''"),
    'lowResourceUI.js': ('examples/training/low-resource-pc.json', "/*LOW_RESOURCE_EXAMPLE*/''"),
    'classroomProfilesUI.js': ('examples/training/classroom-profile.json', "/*CLASSROOM_PROFILE_EXAMPLE*/''"),
    'scientificGraphUI.js': ('examples/training/scientific-graph.json', "/*SCIENTIFIC_GRAPH_EXAMPLE*/''"),
    'keyboardGuideUI.js': ('examples/training/keyboard-guide.json', "/*KEYBOARD_GUIDE_EXAMPLE*/''"),
    'quantityCardsUI.js': ('examples/training/quantity-cards.json', "/*QUANTITY_CARDS_EXAMPLE*/''"),
    'offlineCourseUI.js': ('examples/training/offline-course.json', "/*OFFLINE_COURSE_EXAMPLE*/''"),
    'labGradingUI.js': ('examples/training/lab-grading.json', "/*LAB_GRADING_EXAMPLE*/''"),
    'assignmentVariantsUI.js': ('examples/training/assignment-variants.json', "/*ASSIGNMENT_VARIANTS_EXAMPLE*/''"),
    'lessonComparisonUI.js': ('examples/training/lesson-model-comparison.json', "/*LESSON_COMPARISON_EXAMPLE*/'{}'"),
    'preliminaryForecastUI.js': ('examples/training/preliminary-forecast.json', "/*PRELIMINARY_FORECAST_EXAMPLE*/'{}'"),
    'teachingChainUI.js': ('examples/training/teaching-chain.json', "/*TEACHING_CHAIN_EXAMPLE*/''"),
    'falseAlarmThresholdUI.js': ('examples/exchange/false-alarm-threshold.json', "/*FALSE_ALARM_EXAMPLE*/''"),
    'assemblyQualificationUI.js': ('examples/exchange/assembly-qualification.json', "/*ASSEMBLY_QUALIFICATION_EXAMPLE*/''"),
    'irradiationLotUI.js': ('examples/exchange/irradiation-lot.json', "/*IRRADIATION_LOT_EXAMPLE*/''"),
    'singleEventsUI.js': ('examples/exchange/single-events.json', "/*SINGLE_EVENTS_EXAMPLE*/''"),
    'nonuniformDoseUI.js': ('examples/exchange/nonuniform-dose.json', "/*NONUNIFORM_DOSE_EXAMPLE*/''"),
    'tidDriftUI.js': ('examples/exchange/tid-drift.json', "/*TID_DRIFT_EXAMPLE*/''"),
    'interlayerDefectsUI.js': ('examples/exchange/interlayer-defects.json', "/*INTERLAYER_DEFECTS_EXAMPLE*/''"),
    'interfaceDeformationUI.js': ('examples/exchange/interface-deformation.json', "/*INTERFACE_DEFORMATION_EXAMPLE*/''"),
    'dielectricDispersionUI.js': ('examples/exchange/dielectric-dispersion.json', "/*DIELECTRIC_EXAMPLE*/''"),
    'emPackageHeatUI.js': ('examples/exchange/em-package-heat.json', "/*EM_PACKAGE_EXAMPLE*/''"),
    'circuitPortUI.js': ('examples/exchange/circuit-port.json', "/*CIRCUIT_PORT_EXAMPLE*/''"),
    'thermalExchangeUI.js': ('examples/exchange/thermal-field.json', "/*THERMAL_EXAMPLE*/''"),
    'measurementProtocolUI.js': ('examples/devices/measurement-protocol.json', "/*MEASUREMENT_PROTOCOL_EXAMPLE*/''"),
    'methodReproducibilityUI.js': ('examples/devices/method-reproducibility.json', "/*METHOD_REPRODUCIBILITY_EXAMPLE*/''"),
    'adaptiveDiffusionUI.js': ('examples/diffusion/closed-boron.json', "/*ADAPTIVE_EXAMPLE*/''"),
    'multiSegregationUI.js': ('examples/segregation/moving-stack.json', "/*MULTISEG_EXAMPLE*/''"),
    'radialAnnealUI.js': ('examples/anneal/radial-budget.json', "/*RADIAL_EXAMPLE*/''"),
    'mbeShuttersUI.js': ('examples/mbe/shutter-switch.json', "/*SHUTTER_EXAMPLE*/''"),
    'cvdDepletionUI.js': ('examples/cvd/depleted-channel.json', "/*DEPLETION_EXAMPLE*/''"),
    'carbonizeBudgetUI.js': ('examples/carbonization/silicon-budget.json', "/*CARBON_BUDGET_EXAMPLE*/''"),
    'magnetronGeometryUI.js': ('examples/pvd/magnetron-trench.json', "/*MAGNETRON_EXAMPLE*/''"),
    'ebeamRotationUI.js': ('examples/pvd/ebeam-rotation.json', "/*EBEAM_ROTATION_EXAMPLE*/''"),
    'porousDensificationUI.js': ('examples/films/porous-anneal.json', "/*DENSIFICATION_EXAMPLE*/''"),
    'grainTextureUI.js': ('examples/films/grain-texture.json', "/*GRAIN_TEXTURE_EXAMPLE*/''"),
    'mosInterfaceUI.js': ('examples/devices/mos-interface.json', "/*MOS_INTERFACE_EXAMPLE*/''"),
    'sicContactFitUI.js': ('examples/devices/sic-contact-iv.json', "/*SIC_CONTACT_FIT_EXAMPLE*/''"),
    'bolometerMembraneUI.js': ('examples/devices/bolometer-membrane.json', "/*BOLOMETER_MEMBRANE_EXAMPLE*/''"),
    'diodeFeedbackUI.js': ('examples/devices/diode-feedback.json', "/*DIODE_FEEDBACK_EXAMPLE*/''"),
    'mosSelfHeatUI.js': ('examples/devices/mos-self-heat.json', "/*MOS_SELF_HEAT_EXAMPLE*/''"),
    'contactNoiseUI.js': ('examples/devices/contact-noise.json', "/*CONTACT_NOISE_EXAMPLE*/''"),
    'photodiodeACUI.js': ('examples/devices/photodiode-ac.json', "/*PHOTODIODE_AC_EXAMPLE*/''"),
    'piezoresistiveBridgeUI.js': ('examples/devices/piezoresistive-bridge.json', "/*PIEZORESISTIVE_EXAMPLE*/''"),
    'waferVariationUI.js': ('examples/devices/wafer-variation.json', "/*WAFER_VARIATION_EXAMPLE*/''"),
    'modelCornersUI.js': ('examples/devices/model-corners.json', "/*MODEL_CORNERS_EXAMPLE*/''"),
    'jointCalibrationUI.js': ('examples/devices/joint-calibration.json', "/*JOINT_CALIBRATION_EXAMPLE*/''"),
    'sensitivitySpectrumUI.js': ('examples/devices/sensitivity-spectrum.json', "/*SENSITIVITY_SPECTRUM_EXAMPLE*/''"),
    'likelihoodProfileUI.js': ('examples/devices/likelihood-profile.json', "/*LIKELIHOOD_PROFILE_EXAMPLE*/''"),
    'correlatedMonteCarloUI.js': ('examples/devices/correlated-monte-carlo.json', "/*CORRELATED_MONTE_CARLO_EXAMPLE*/''"),
    'globalSensitivityUI.js': ('examples/devices/global-sensitivity.json', "/*GLOBAL_SENSITIVITY_EXAMPLE*/''"),
    'robustOptimizationUI.js': ('examples/devices/robust-optimization.json', "/*ROBUST_OPTIMIZATION_EXAMPLE*/''"),
    'activeExperimentUI.js': ('examples/devices/active-experiment.json', "/*ACTIVE_EXPERIMENT_EXAMPLE*/''"),
    'multiFidelityUI.js': ('examples/devices/multi-fidelity-oxidation.json', "/*MULTI_FIDELITY_EXAMPLE*/''"),
    'timedOptimizationUI.js': ('examples/devices/timed-optimization.json', "/*TIMED_OPTIMIZATION_EXAMPLE*/''"),
    'calibrationTransferUI.js': ('examples/devices/calibration-transfer.json', "/*CALIBRATION_TRANSFER_EXAMPLE*/''"),
    'waferRegistrationUI.js': ('examples/devices/wafer-registration.json', "/*WAFER_REGISTRATION_EXAMPLE*/''"),
    'spectrumBackgroundUI.js': ('examples/devices/spectrum-background.json', "/*SPECTRUM_BACKGROUND_EXAMPLE*/''"),
    'simsDepthUI.js': ('examples/devices/sims-depth.json', "/*SIMS_DEPTH_EXAMPLE*/''"),
    'ellipsometryFitUI.js': ('examples/devices/ellipsometry-fit.json', "/*ELLIPSOMETRY_FIT_EXAMPLE*/''"),
    'dislocationMapUI.js': ('examples/devices/dislocation-map.json', "/*DISLOCATION_MAP_EXAMPLE*/''"),
    'afmRoughnessUI.js': ('examples/devices/afm-roughness.json', "/*AFM_ROUGHNESS_EXAMPLE*/''"),
    'temperatureIVUI.js': ('examples/devices/temperature-iv.json', "/*TEMPERATURE_IV_EXAMPLE*/''"),
    'detectionLimitsUI.js': ('examples/devices/detection-limits.json', "/*DETECTION_LIMITS_EXAMPLE*/''"),
}

def read(name):
    if name=='externalContract.js':
        return (root/'desktop/externalContract.cjs').read_text(encoding='utf8')
    text=(root/'src'/name).read_text(encoding='utf-8-sig')
    example = bundled_examples.get(name)
    if example is not None:
        path, placeholder = example
        sample = (root / path).read_text(encoding='utf-8')
        text = text.replace(placeholder, json.dumps(sample))
    if name=='exchange.js':
        files='top.gds top.oas top.cif top.dxf top.svg surface.stl surface.obj surface.vtu surface.xdmf surface.msh profile.h5 profile.nc profile.npy profile.csv profile.tsv route.vlsi passive.cir reflection.s1p resonance_rf.csv report.ipynb'.split()
        fixtures={f:base64.b64encode((root/'examples'/'exchange'/f).read_bytes()).decode() for f in files}
        text=text.replace('/*EXCHANGE_FILES*/',json.dumps(fixtures))
    return text
examples={p.name:p.read_text(encoding='ascii') for p in sorted((root/'Icecrem').glob('ex*'))}
html=read('index.html').replace('/*CSS*/',read('style.css')+read('projects.css')+read('workspace.css')+read('sharedComponents.css'))
html=html.replace('/*LOGO*/','data:image/svg+xml;base64,'+base64.b64encode((root/'src/logo.svg').read_bytes()).decode())
html=html.replace('/*PARSER*/',base64.b64encode((root/'src/vendor/layout-engine.bin').read_bytes()).decode())
html=html.replace('/*CLIP*/',read('vendor/clipper.js')+'\n/*\n'+read('vendor/NOTICE.md').replace('*/','* /')+'\n*/')
html=html.replace('/*CORE*/',read('kernel.js')+read('recipeFields.js')+read('paths.js')+read('macros.js')+read('solverWire.js')+read('studioReader.js')+read('engine.js')+'\n'+read('seriesLab.js').split('function rsSeriesView')[0]+'\n'+read('thermalCases.js')+'\n'+read('electricalCases.js'))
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
html=html.replace('/*UI*/','const calculationBuild='+json.dumps(calculation_build)+';\nconst implantIons='+json.dumps(list(json.loads(read('ranges.json'))))+';\n'+'\n'.join(read(f+'.js') for f in ['paths','classroomProfiles','macros','solverWire','catalog','winTable','winReader','iceCases','iceWorkshop','macroReference','macroSession','editorReference','editorSession','documentReference','documentSession','navigationReference','navigation','branchReference','branch','watcomFloat','winWriter','winPrint','winExport','locale','recipeFields','calculationPassport','recipeMerge','recipeMergeUI','calculationPassportUI','calculationCache','calculationCacheUI','profileArchiveUI','projectTemplate','projectTemplateUI','batchQueue','batchQueueUI','ui','axes','cursors','compare','svgView','layers','fields','volume','evolution','dataTable','plates','vectorPrint','vectorLab','wafer','materials','siDefaults','silicon','sige','sic','nitrides','arsenides','dielectrics','metals','sheets','interfaces','crystal','stoichiometry','thermo','phases','defects','labSheet','observation','oxide','kinetic','grains','domains','xrd','beam','ranges','cumin','pearson','target','tilt','channels','bca','ionFlight','damage','erosion','pulses','transport','adaptiveDiffusion','adaptiveDiffusionUI','fick','variableD','mutual','pairFlow','ivBalance','ted','clusters','activate','segregation','multiSegregation','multiSegregationUI','fastPaths','furnace','annealSeries','radialAnneal','radialAnnealUI','ambient','deal','massoud','locos','rta','laserMelt','homo','hetero','regrow','coatings','growth','epiGrowth','mbeFront','mbeProgram','mbeShutters','mbeShuttersUI','mbeStructure','cvdFlow','cvdDepletion','cvdDepletionUI','cvdMix','carbonizeStep','carbonize','carbonizeBudget','carbonizeBudgetUI','sicPairs','vacuumGrowth','pvdTrace','magnetronGeometry','magnetronGeometryUI','ebeamRotation','ebeamRotationUI','aldCycles','filmStructure','porousDensification','porousDensificationUI','grainTexture','grainTextureUI','sectionStats','adsorb','evaporate','sputter','cvd','ald','pecvd','trench','copper','silicide','cmp','maskLayout','maskEdit','maskRules','abbe','patternCore','patternProcess','patternLab','activeProcess','activeLab','wireProcess','wireLab','photoFilm','developCD','eBeam','wetSi','ionEtch','etchFront','cycles','physics','bands','fermiLabSi','poissonFV','electroMap','unifiedMu','junctionSG','trapRates','impactField','contactIV','biasModes','heatDevice','pulseHeat','sicBarrier','devices','carrierPath','hallBar','pnCurve','pinStorage','gateCap','mosInterface','mosInterfaceUI','sicContactFit','sicContactFitUI','diodeFeedback','diodeFeedbackUI','mosSelfHeat','mosSelfHeatUI','nonnegativeFit','contactNoise','contactNoiseUI','photodiodeAC','photodiodeACUI','piezoresistiveBridge','piezoresistiveBridgeUI','waferVariation','waferVariationUI','modelCorners','modelCornersUI','planarIV','gateShapes','verticalBjt','ganChannel','powerCell','testKeys','nano','squareWell','quantumCharge','deviceBench','deviceBenchUI','assemblyProcess','assemblyLab','sortModel','sortProcess','sortLab','barrierStack','wireDot','filmLight','bolometerMembrane','bolometerMembraneUI','photoSpectrum','yeeFilm','photoCell','stressFilm','oxideAging','metalLife','reliability','riskSets','arrhenius','qualStats','qualProcess','qualLab','reliabilityInput','competingRisks','competingRisksUI','acceleratedLife','acceleratedLifeUI','thermalCycling','thermalCyclingUI','radPath','radResponse','radLab','radiationDose','irradiationPassport','tidDrift','tidDriftUI','voxelOverlap','nonuniformDose','nonuniformDoseUI','singleEvents','singleEventsUI','irradiationLot','irradiationLotUI','assemblyQualification','assemblyQualificationUI','falseAlarmThreshold','falseAlarmThresholdUI','research','sharedComponents','sharedComponentsUI','materialPassportUI','externalContract','externalCalcUI','barrierStudy','barrierStudyUI','meshAssembly','meshAssemblyUI','spectralCoating','spectralCoatingUI','interfaceDeformation','interfaceDeformationUI','interlayerDefects','interlayerDefectsUI','dielectricDispersion','dielectricDispersionUI','emPackageHeat','emPackageHeatUI','circuitPort','circuitPortUI','thermalExchange','thermalHdf','thermalExchangeUI','measurementProtocol','measurementProtocolUI','methodReproducibility','methodReproducibilityUI','detectionLimits','detectionLimitsUI','temperatureIV','temperatureIVUI','afmRoughness','afmRoughnessUI','dislocationMap','dislocationMapUI','ellipsometryFit','ellipsometryFitUI','jointCalibration','jointCalibrationUI','sensitivitySpectrum','sensitivitySpectrumUI','likelihoodProfile','likelihoodProfileUI','correlatedMonteCarlo','correlatedMonteCarloUI','globalSensitivity','globalSensitivityUI','robustOptimization','robustOptimizationUI','activeExperiment','activeExperimentUI','multiFidelity','multiFidelityUI','timedOptimization','timedOptimizationUI','calibrationTransfer','calibrationTransferUI','waferRegistration','waferRegistrationUI','spectrumBackground','spectrumBackgroundUI','exchange','spaceLab','solverBench','specimen','measurementProvenance','profileUnits','materialPassport','trainingExport','measureImport','digitalLab','fab','fabUI','waferProcess','waferLab','simsSrp','simsDepth','simsDepthUI','factorPlan','windowPlan','seriesLab','sensitivityLab','profileFit','tradeoff','uncertainty','identify','inverseLab','validateModel','course','guided','lessonModels','lessonNumerics','lesson','teachingChain','teachingChainUI','preliminaryForecast','preliminaryForecastUI','lessonComparison','lessonComparisonUI','meter','pilot','assignmentPhysics','assignmentVariants','assignmentVariantsUI','labGrading','labGradingUI','offlineCourse','offlineCourseUI','quantityCards','quantityCardsUI','keyboardGuide','keyboardGuideUI','scientificGraph','scientificGraphUI','classroomProfilesUI','lowResource','lowResourceUI','powerJournal','powerJournalUI','visualSoak','visualSoakUI','deferredLabs','deferredLabsUI','routeHistory','routeHistoryUI','tabularExport','tabularExportUI','projectSave','largeMap','largeMapUI','installationPolicy','installationPolicyUI','releaseManifest','releaseManifestUI','localDiagnostics','localDiagnosticsUI','iceAudit','iceAuditUI','studioReader','iceLexical','iceLexicalUI','iceSyntax','iceSyntaxUI','iceMacroTrace','iceMacroTraceUI','iceRecording','iceRecordingUI','iceBinaryArchive','iceBinaryArchiveUI','iceNumeric','iceNumericUI','icePrintAudit','icePrintAuditUI','iceLibrary','iceLibraryUI','iceAcceptance','iceAcceptanceUI','iceCorpus','iceCorpusUI','assignment','explainFick','simulators','probeBench','labBook','rfeBridge','diffusionWasm','platformLab','replayLab','filmStack','geometry','solids','mesh1','mesh3','front','linear','timeStep','diffusion','profiles','chart','studio','mobility','services','draftRecovery','draftRecoveryUI','routePicker','dependencyView','projects','layout','route','inspector','debug','history','report','kernelCheck','compat','access','reviewer','runtimeUI','workspace','code']))
deferred_data={
    'kernelFixtures':json.dumps(fixtures,separators=(',',':')),
    'thermalTemplate':(root/'src/thermalHdfTemplate.json').read_text(encoding='utf8').strip(),
}
deferred_data.update({name:read(file+'.json') for name,file in (('epiRef', 'epiRef'), ('oxidationRef', 'oxidationRef'), ('thermalRef', 'thermalRef'), ('amorphDoses', 'amorphous'), ('impGrid', 'ranges'), ('umodSamples', 'umod'))})
def deferred_tag(name,data):
    data=data.replace('<','\\u003c')
    return f'<script id="deferred-{name}" type="application/json">{data}</script>'
html=html.replace('<!--DEFERRED_ASSETS-->','\n'.join(deferred_tag(name,data) for name,data in deferred_data.items()))
# Keep the previous runnable document until the complete script blocks parse.
# Standalone Python builds remain available on systems without Node.
node=shutil.which('node')
if node:
    for attrs,body in re.findall(r'<script([^>]*)>(.*?)</script>',html,re.S):
        if 'id="layoutEngine"' not in attrs and 'type="application/json"' not in attrs:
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

