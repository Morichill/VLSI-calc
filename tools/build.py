"""Build a portable, offline HTML file from the lifted kernel, UI and examples."""
import base64, json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def read(name):
    return (root/'src'/name).read_text(encoding='utf-8-sig')
examples={p.name:p.read_text(encoding='ascii') for p in sorted((root/'Icecrem').glob('ex*'))}
html=read('index.html').replace('/*CSS*/',read('style.css')+read('projects.css'))
html=html.replace('/*PARSER*/',base64.b64encode((root/'src/vendor/layout-engine.bin').read_bytes()).decode())
html=html.replace('/*CLIP*/',read('vendor/clipper.js')+'\n/*\n'+read('vendor/NOTICE.md').replace('*/','* /')+'\n*/')
html=html.replace('/*CORE*/',read('kernel.js')+read('paths.js')+read('macros.js')+read('engine.js'))
html=html.replace('/*DATA*/',json.dumps(examples).replace('<',r'\u003c'))
html=html.replace('/*UI*/','const epiRef='+read('epiRef.json')+';\nconst oxidationRef='+read('oxidationRef.json')+';\nconst thermalRef='+read('thermalRef.json')+';\nconst amorphDoses='+read('amorphous.json')+';\nconst impGrid='+read('ranges.json')+';\nconst umodSamples='+read('umod.json')+';\n'+'\n'.join(read(f+'.js') for f in ['paths','macros','catalog','locale','ui','axes','cursors','compare','layers','fields','volume','evolution','dataTable','plates','wafer','materials','siDefaults','silicon','sige','sic','nitrides','arsenides','dielectrics','metals','sheets','interfaces','crystal','stoichiometry','thermo','phases','defects','labSheet','oxide','kinetic','grains','domains','xrd','beam','ranges','pearson','target','tilt','channels','bca','damage','erosion','pulses','transport','fick','variableD','mutual','pairFlow','ivBalance','ted','clusters','activate','segregation','fastPaths','furnace','ambient','deal','massoud','locos','rta','laserMelt','homo','hetero','regrow','coatings','adsorb','evaporate','sputter','cvd','ald','pecvd','trench','copper','silicide','cmp','maskLayout','maskEdit','maskRules','abbe','photoFilm','developCD','eBeam','wetSi','ionEtch','cycles','physics','bands','fermiLabSi','poissonFV','unifiedMu','junctionSG','trapRates','impactField','contactIV','biasModes','heatDevice','devices','hallBar','pnCurve','pinStorage','gateCap','planarIV','gateShapes','verticalBjt','ganChannel','powerCell','testKeys','nano','squareWell','quantumCharge','barrierStack','wireDot','filmLight','yeeFilm','photoCell','stressFilm','oxideAging','metalLife','filmStack','geometry','solids','mesh1','mesh3','front','linear','timeStep','diffusion','profiles','chart','studio','mobility','services','projects','layout','route','inspector','debug','history','report','compat','access','code']))
(root/'ICECREM.html').write_bytes(html.encode('utf8'))

