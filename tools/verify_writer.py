"""Drive the original file reader, ProcessFileWrite_ and Watcom sprintf_."""
import subprocess,json
from pathlib import Path
from win386 import Machine, R, sym, SP

def write(src):
    m=Machine()
    m.run(sym['__setEFGfmt_'])
    m.w(SP,0xefffc)
    m.run(sym['combox_'])
    m.w(SP,0xefffc)
    m.hook('free_',lambda:m.ret())
    m.read_file(src.replace('\n','\r\n')+'\r\n')
    assert m.r(R[0])==0
    out=[]
    def capture():
        sp=m.r(SP)
        n=m.word(sp+4)
        out.append(m.string(m.word(sp+8),n))
        m.ret(n,3)
    m.hook('_LWRITE',capture)
    m.hook('_LCREAT',lambda:m.ret(1,2))
    m.w(R[0],0);m.w(R[1],0);m.w(R[2],0x90000)
    m.w(SP,0xefffc)
    # File does not exist, take the new-file branch.
    m.hook(0x94a3,lambda:m.w(R[0],65535))
    m.run(sym['ProcessFileWrite_'])
    return ''.join(out)
texts=[Path('Icecrem/ex%d.ice'%n).read_text().strip() for n in [7,8,9]]+[
 'GRID DXSI=[void]um[S] XMAX=1.234567um[S]',
 'GRID DXSI=1e-5 XMAX=1e6\nSUBSTR ELEM=Boron CONC=2e15\nPRINT ALL=TRUE\nEND',
 'TITLE TITLE="Title with spaces"\nIMPLANT ELEM=Phosphorus ENERGY=50 DOSE=1e-6 SI-RANG=.00001 SI-STDV=.35\nPARAMS NDEC=5 TOTAL=TRUE',
 'DATA FILE="test.sta" MODE="Save: Internal status file"\nMACRO',
 'GRID DXSI=.1234565 XMAX=999999.5',
 'GRID DXSI=-0 XMAX=1e-30',
 'OXIDIZE TIME=7.5min TEMP=875oC\nTRTE=.1234565',
 'OXIDIZE TEMP=875oC TRTE=12.34565 TIME=7min\nOXIDIZE MODE="Dry oxidation" TIME=1e-5min TEMP=1075oC',
 'TITLE TITLE="temperature with spaces"\nPLOT PLOTFIL="thermal cycling report.plt" SCREEN=TRUE',
 'GRID DXSI=1.234565um XMAX=0.00009999995um',
 'GRID DXSI=1.25e-4um XMAX=99999.95um',
 'DEPOSIT OXTHI=.001um[S] NOELEM=1 ELEM1=Boron CONC1=1.234565e20cm^-3[S]',
 'PLOT PAPER=TRUE SCREEN=FALSE PLOTFIL="a b.plt"\nSUBSTR ELEM="Boron" ORNT=111 CONC=3e15']+[
 key+value for key in ('TITLE TITLE=', 'DATA FILE=', 'PLOT PLOTFIL=')
 for value in ('"a\0b"', '"a b\0c"', '"a\x0bb"', '"a\x0cb"', '""', 'a\0b')
]+[
 'SUBSTR ELEM="Boron\0discarded" ORNT="111\0discarded"',
 'SUBSTR ELEM=" \0discarded"',
 'OXIDIZE MODE="Dry oxidation\0discarded" TIME=7min',
 'DATA MODE="Save: Internal status file\0discarded" FILE="alt.sta"',
 'IMPLANT ELEM="Phosphorus\0discarded" ENERGY=50',
 'XMODEL MODE="Dry oxidation\0discarded" MODEL="Power-law oxidation\0discarded" A0=.1um',
]+[
 key+'thermal'+space+'profile'
 for key in ('TITLE TITLE=', 'DATA FILE=', 'PLOT PLOTFIL=')
 for space in ('\x0b', '\x0c', '\xa0')
]+[
 'GRID "label" DXSI=.01um',
 'DATA FILE "old lot.sta" MODE "Save: Internal status file"',
 'XMODEL A0=.1um MODEL="Power-law oxidation" MODE="Dry oxidation"',
 'XMODEL B0=2 A0=.1um MODE="Dry oxidation" MODEL="Power-law oxidation"',
 'XMODEL K2=.2min/um CLEAR=TRUE MODEL="Point defect generation" MODE="Wet oxidation"',
 'DMODEL OXEA=.3eV ELEM=Boron OXDC=.01um^2/min MODE="Oxide properties"',
 'DMODEL BETA=.2 MODE="Standard diffusion model" ELEM=Phosphorus SIDC=.025um^2/min',
 'DATA NV1=1 MODE="Save: COMPOSITE & COMPOWER format" FILE=out NV2=2',
 'DATA IGNVRSN=TRUE YPOS=.05um FILE=in MODE="Load: COMPOSITE & COMPOWER format"',
]
js="console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(require('./src/winWriter'))))"
got=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(texts).encode()))
for src,out in zip(texts,got,strict=True):
    original=write(src)
    assert original==out, (repr(src), repr(original), repr(out))
print(len(texts),'files,',sum(len(x) for x in got),'bytes match native ProcessFileWrite_')

# Native output omits quotes around a tab-only separator. Retain the quotes
# in portable output so the saved string is accepted by the process reader.
tabbed='TITLE TITLE="thermal\tprofile"'
assert write(tabbed)=='TITLE    TITLE=thermal\tprofile \r\n'
portable=subprocess.check_output(
    ['node','-e',"process.stdout.write(require('./src/winWriter')(JSON.parse(require('fs').readFileSync(0,'utf8'))))"],
    input=json.dumps(tabbed).encode())
assert portable==b'TITLE    TITLE="thermal\tprofile" \r\n'


# A NUL immediately after the opening quote leaves no text. Keep a quoted
# empty value because the native writer's bare assignment cannot be read back.
empty='TITLE TITLE="\0discarded"'
assert write(empty)=='TITLE    TITLE= \r\n'
both=[tabbed,empty]
checks="""const fs=require('fs'), write=require('./src/winWriter'), read=require('./src/winReader');
const output=JSON.parse(fs.readFileSync(0,'utf8')).map(write);
if(output.some(row=>read(row).errors.length))process.exit(1);
console.log(JSON.stringify(output));
"""
assert json.loads(subprocess.check_output(['node','-e',checks],input=json.dumps(both).encode()))==[
    'TITLE    TITLE="thermal\tprofile" \r\n','TITLE    TITLE="" \r\n']

legacy_pages=[
    ('cp1251','TITLE TITLE "Опыт № 7"\nDATA FILE="замер №7.sta"'),
    ('cp866','TITLE TITLE="Пластина ё"\nPLOT SCREEN=TRUE PLOTFIL="слой 7.plt"'),
    ('cp1252','TITLE TITLE="Étalon – série µ"\nDATA FILE="mesuré €1.sta"'),
    ('cp866','TITLE TITLE="Пластина ║ 25"\nDATA FILE="рост.sta"'),
    ('cp1252','TITLE TITLE="Série œ"\nPLOT PLOTFIL="mesure £.plt"'),
    ('cp1251','TITLE TITLE="Слой µ"\nPLOT PLOTFIL="профиль ё.plt"'),
]
# MACRO FILE is a Studio directive. Compare only the expanded physical
# records with the Win386 reader/writer, including the 72-byte wrap point.
archives=legacy_pages+[
    ('cp1251','TITLE\n\n* TITLE "ignored"\n\tTITLE "Пластина ё"'),
    ('cp866','PLOT\n PLOTFIL "слой 7.plt" SCREEN=TRUE'),
    ('cp1252','DATA\n FILE "mesuré €1.sta" MODE "Save: Internal status file"'),
]+[
    (page,'* archive\nTITLE TITLE="'+letter*length+'"')
    for page,letter in [('cp1251','Я'),('cp866','я'),('cp1252','É')]
    for length in (56,57)
]+[
    ('cp1251','GRID DXSI='+value)
    for value in ('1e','1e+','1e-','+','-','.','+.','1e.3','e2','um','1eum','1e+um[S]','1e.3um','+um[S]')
]


def verify_pages(rows,expanded=False):
    script="""const fs=require('fs'), expand=require('./src/macros'), {iceKey}=require('./src/paths');
const winExport=require('./src/winExport'), write=require('./src/winWriter'), {iceEncode}=require('./src/iceWorkshop');
const {rows,expanded}=JSON.parse(fs.readFileSync(0,'utf8'));
console.log(JSON.stringify(rows.map(([page,text])=>{
  if(expanded){
    const trace=expand('MACRO FILE=archive.mac',{'archive.mac':text},iceKey,'test.ice');
    text=winExport(trace,page);
  }
  return Buffer.from(iceEncode(write(text),page)).toString('hex');
})));
"""
    payload=json.dumps(dict(rows=rows,expanded=expanded)).encode()
    got=json.loads(subprocess.check_output(['node','-e',script],input=payload))
    for (page,text),out in zip(rows,got,strict=True):
        native=write(text.encode(page).decode('latin1')).encode('latin1')
        assert out==native.hex(),(page,text,out,native)
    label='expanded archives,' if expanded else 'code-page exports,'
    print(len(rows),label,sum(len(x)//2 for x in got),'bytes match native ProcessFileWrite_')


verify_pages(legacy_pages)
verify_pages(archives,expanded=True)
