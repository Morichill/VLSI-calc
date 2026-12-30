'use strict';
// Each row defines a bounded teaching model. Coefficients are illustrative.
const lessonModels=[
 ['Рост сухого оксида|Dry oxidation|干氧氧化','t (min)','SiO₂ (nm)',0,120,'O₂ · 1000 °C · Si(100)','√(100² + 160x) − 100',x=>Math.sqrt(10000+160*x)-100,0,'1 h = 60 min'],
 ['Паровое окисление|Steam oxidation|湿氧氧化','t (min)','SiO₂ (nm)',0,90,'H₂O · 1000 °C · Si(100)','√(200² + 4800x) − 200',x=>Math.sqrt(40000+4800*x)-200,0,'1 µm = 1000 nm'],
 ['Фотолитографическая доза|Exposure dose|光刻剂量','D (mJ/cm²)','PAC (%)',0,120,'365 nm · 1 µm · D₀ = 48 mJ/cm²','100 exp(−x/48)',x=>100*Math.exp(-x/48),1,'1 J/cm² = 1000 mJ/cm²'],
 ['Фокусировка проекции|Projection focus|投影聚焦','Δz (µm)','MTF (%)',-1,1,'365 nm · NA = 0.5 · 500 mm⁻¹','90 exp(−(x/0.55)²)',x=>90*Math.exp(-((x/.55)**2)),2,'1 µm = 1000 nm'],
 ['Селективность проявления|Development selectivity|显影选择比','S (1)','Δh (nm)',2,32,'h₀ = 800 nm · R₁/R₂ = S · R₁t = h₀','800/x',x=>800/x,1,'S = R₁/R₂ ≠ R₂/R₁'],
 ['Анизотропное травление|Anisotropic etching|各向异性刻蚀','A (%)','ΔCD (nm)',0,100,'h = 300 nm · A = 100(1 − vₓ/vᵧ)','600(1 − x/100)',x=>600*(1-x/100),1,'90% = 0.90'],
 ['Распределение пробега ионов|Ion range distribution|离子射程分布','z (nm)','C (10¹⁸ cm⁻³)',0,200,'Q = 10¹⁴ cm⁻² · Rp = 100 nm · σ = 30 nm','13.298076 exp(−0.5((x−100)/30)²)',x=>13.298076*Math.exp(-.5*((x-100)/30)**2),2,'1 nm = 10⁻⁷ cm'],
 ['Активация после отжига|Anneal activation|退火激活','t (s)','Nₐ/N (%)',0,120,'1000 °C · τ = 30 s · N = 10¹⁹ cm⁻³','95(1 − exp(−x/30))',x=>95*(1-Math.exp(-x/30)),0,'1 min = 60 s'],
 ['Разгонка фосфора|Phosphorus drive-in|磷扩散','t (min)','σ (nm)',0,120,'P · D = 2 nm²/s · σ₀ = 30 nm','√(900 + 240x)',x=>Math.sqrt(900+240*x),0,'1 cm² = 10¹⁴ nm²'],
 ['Сопротивление базы|Base sheet resistance|基区方块电阻','N (10¹⁷ cm⁻³)','R□ (Ω/□)',1,10,'μ = 150 cm²/(V·s) · h = 1 µm · q = 1.602×10⁻¹⁹ C','1/(0.0002403x)',x=>1/(.0002403*x),1,'1 µm = 10⁻⁴ cm'],
 ['Формирование перехода|Junction formation|结形成','Cs/Nb (1)','xⱼ (nm)',2,100,'C(z) = Cs exp(−z²/(2σ²)) · σ = 80 nm · Nb = 10¹⁶ cm⁻³','80√(2 ln x)',x=>80*Math.sqrt(2*Math.log(x)),0,'ln ≠ log₁₀'],
 ['Молекулярно-лучевой рост|Molecular beam epitaxy|分子束外延','t (min)','h (nm)',0,45,'Si · F = 1 ML/s · s = 0.9 · 0.136 nm/ML','0.136 × 0.9 × 60x',x=>.136*.9*60*x,0,'1 min = 60 s'],
 ['Рост SiC на Si|SiC on Si|硅基碳化硅','t (s)','SiC (nm)',0,300,'Si(111) · 1250 °C · k = 3 nm²/s · h₀ = 2 nm','√(4 + 3x)',x=>Math.sqrt(4+3*x),0,'k [nm²/s] ≠ v [nm/s]'],
 ['Магнетронное покрытие|Magnetron coating|磁控溅射','P (W)','h (nm)',30,300,'Al · Ar 0.5 Pa · t = 10 min · 0.08 nm/(min·W)','0.8x',x=>.8*x,0,'1 kW = 1000 W'],
 ['Испарение металла|Metal evaporation|金属蒸发','r (cm)','h (nm)',0,20,'Al · H = 15 cm · h(0) = 150 nm · cos θ','150/(1 + (x/15)²)²',x=>150/(1+(x/15)**2)**2,1,'1 cm = 10 mm'],
 ['Насыщение ALD|ALD saturation|原子层沉积饱和','t (s)','GPC (Å/cycle)',0,2,'Al₂O₃ · 200 °C · τ = 0.4 s','1.1(1 − exp(−x/0.4))',x=>1.1*(1-Math.exp(-x/.4)),0,'1 Å = 0.1 nm'],
 ['Смыкание островков|Island coalescence|岛状聚合','r (nm)','θ (%)',0,24,'N = 0.002 nm⁻² · Poisson','100(1 − exp(−0.002πx²))',x=>100*(1-Math.exp(-.002*Math.PI*x*x)),0,'1 nm⁻² = 10¹⁴ cm⁻²'],
 ['Релаксация SiGe|SiGe relaxation|硅锗弛豫','h (nm)','R (%)',0,160,'Si₀.₈Ge₀.₂ · hc = 20 nm · λ = 50 nm','100(1 − exp(−max(0,x−20)/50))',x=>100*(1-Math.exp(-Math.max(0,x-20)/50)),0,'20 nm = 0.02 µm'],
 ['Пористая плёнка|Porous film|多孔薄膜','φ (%)','ρ (g/cm³)',0,75,'Si · ρ₀ = 2.33 g/cm³ · ρgas = 0','2.33(1 − x/100)',x=>2.33*(1-x/100),1,'1 g/cm³ = 1000 kg/m³'],
 ['Текстура поликристалла|Polycrystal texture|多晶织构','ω (°)','I/I₀ (%)',-15,15,'(111) · σ = 5° · ω₀ = 0°','100 exp(−0.5(x/5)²)',x=>100*Math.exp(-.5*(x/5)**2),2,'π rad = 180°']
];
if(typeof module!=='undefined')module.exports=lessonModels;
