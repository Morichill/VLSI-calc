"""Run the original ReadProcessFile_, CheckInputLine_ and numeric reader on ICE streams."""
from pathlib import Path
import json, subprocess
from win386 import parse
from win_catalog import generate

def verify():
    assert Path('src/winTable.js').read_text()==generate()
    files=[Path('Icecrem/ex%d.ice'%j).read_text() for j in (7,8,9)]
    cases=files+[
        'grid DXSI = 1.2um[S]\tXMAX=2','GRID\nDXSI=1\nXMAX=2\nPLOT',
        '* comment\n  grid DXSI=.2\n* note\n\tXMAX=5','GRID DXSI=[void]um[S]',
        'SUBSTR ELEM="Boron" ORNT=111 CONC=2e15','TITLE TITLE="Title with spaces"',
        'PRINT ALL=TRUE NONE=FALSE','MACRO\nEND','GRID DXSI=11.2UM','GRID DXSI=1e31',
        'GRID DXSI=2nm XMAX=4','GRID DXSI=1e-3um[S]','END','GRID DXSI=1 DXSI=2',
        'GRID DXSI=1.0e-3um[S] XMAX=2um','PLOT PAPER=true','print all=true',
        'MACRO FILE=test.mac','SUBSTR ELEM=B','GRID DXSI=1d-3','GRID DXSI=1e-31',
        'GRID DXSI=+1E-30','GRID DXSI=[void]','GRID DXSI=3um[s]','PARAMS NDEC=1.0',
        'IMPLANT ENERGY=10keV','GRID DXSI=1um[S]\nXMAX=1um[S]',
        'DATA FILE=x NV1=1','PRINT FILE=test.txt','TITLE TITLE=""',
        'GRID DXSI=2[S]um','PLOT PAPER=FALSE[S]','PARAMS NDEC=1[S]',
        'PARAMS NDEC=4','GRID DXSI = .03 XMAX = 2','PLOT PAPER=TRUE SCREEN=FALSE',
        'GRID DXSI=1\nXMAX=1\nDXSI=1','SUBSTR ELEM=boron','ABCDEF','GRID DXSI=1e',
        'GRID XMAX=2 DXSI=.01','GRID DXSI=.01 XMAX=2\nSUBSTR ORNT=111 CONC=1e15 ELEM=B\nPLOT',
        'grid dxsi=.01 xmax=2\n  ! comment\nPLOT',
        'GRID DXSI=+0.01um XMAX=2','GRID DXSI=.01\n\tXMAX = 2',
        'SUBSTR ELEM=B CONC=1e15\nOXIDIZE TIME=10 TEMP=1050\nPLOT',
        'GRID DXSI=.01 XMAX=2\nEND\nGRID DXSI=.02 XMAX=4',
        'GRID DXSI=".1','TITLE TITLE="unfinished','GRID DXSI=.1\nXMAX="2',
        '  * leading comment','\t* leading comment','GRID DXSI = .1\n\nXMAX=2',
        'GRID dxsi=.1 XMAX=2','GRID DXSI=.1 XMAX=2 PLOT','GRID DXSI=',
        'TITLE TITLE="A" XMAX=2','GRID DXSI=1.e2 XMAX=2','TITLE TITLE="A=B"',
        'ABCDEFGHI','GRID ABCDEFGHI=1 XMAX=2','ABCDEFGHI XYZ=1','GRID ABCDEFGHI =',
        'GRID DXSI=.01 =2','GRID DXSI=1 = 2','GRID DXSI=.1\n\t=2','==a','==',
        'GRID DXSI==1','TITLE TITLE="a"TAIL','TITLE TITLE='+'a'*98,'TITLE TITLE='+'a'*99,
        'GRID ABCDEFGHI='+'a'*99,'ABCDEFGHI='+'a'*99,'GRID ABCDEFGHI="unterminated',
        'GRID SOMETHING','GRID DXSI=.01 = PLOT','GRID DXSI=.01\n=abc=def',
        'GRID DXSI=.01\nTITLE TITLE="a""b"','TITLE TITLE='+'a'*99+' XMAX=2',
        'GRID ABCDEFGHI=1 ABCDEFGHI=2','GRID DXSI=1\nBOGUS KEY=1\nGRID DXSI=.02',
        'TITLE TITLE="ends here" PLOT','GRID\nDXSI=1\n\tXXXXXXXXX = 2',
        'GRID DXSI=-0 XMAX=1e+2','GRID DXSI=1.2e+01um XMAX=.5',
        'GRID DXSI=1e+ XMAX=2','GRID DXSI=1e--2','GRID DXSI=-.125',
        'DATA FILE="scan points.txt" NV1=2','PLOT SCREEN=TRUE PAPER=FALSE',
        'PLOT SCREEN=FALSE\nPAPER=TRUE\nPRINT ALL=FALSE',
        'GRID DXSI=.01\x00XMAX=2\nPLOT','GRID DXSI=.01\x00 XMAX=2',
        'GRID DXSI=\x00\nPLOT','TITLE TITLE="a\x00b"\nPLOT',
        'GRID\x00A DXSI=1','GRID\x00ABCDE DXSI=1','GRID DXSI\x00XX=1',
        'GRID X\x00MAX=2','GRID DXSI=1\x00'+'x'*100,
        'TITLE TITLE="a"\x00tail\nPLOT','GRID DXSI="1\x00blah" XMAX=2',
    ]
    texts=[s.replace('\r','').rstrip('\n').replace('\n','\r\n')+'\r\n' for s in cases]
    texts.extend([
        'GRID DXSI=1\rPLOT\r', 'GRID DXSI=1\r\rPLOT\r\n',
        '* comment\rGRID DXSI=1\r\nPLOT\r\n',
        'GRID DXSI=1\rTITLE TITLE="unfinished\rPLOT\r\n',
        'GRID DXSI=1\rDXSI=2\nPLOT\n',
        'GRID DXSI=1\r* note\rPLOT\n',
        'GRID DXSI=1\r  * note\rPLOT\n',
        'GRID DXSI=1\r\n\rDXSI=2\rPLOT\n',
        'GRID\rDXSI=\rXMAX=2\nPLOT\n','GRID\r\\\rPLOT\n',
        'GRID DXSI=1\r\nPLOT\n',
    ])
    inputs=[dict(text=text,legacyEOF=False) for text in texts]
    inputs.extend(dict(text=text,legacyEOF=True) for text in [
        'PLOT','PLOT ','PLOT\r','GRID DXSI=1','GRID DXSI=1 ','GRID DXSI=',
        'GRID DXSI=1\nPLOT','GRID DXSI=1\nDXSI=2','TITLE TITLE="a"',
        'TITLE TITLE="a','TITLE TITLE="a"TAIL','GRID DXSI=1 XMAX=2',
        'GRID DXSI=1 XMAX=2 ','PLOT\nGRID DXSI=','GRID DXSI=1\nXMAX=2\t',
        'PLOT\t','PLOT   ','GRID DXSI=  ','GRID DXSI=1\rXMAX=2',
        'GRID DXSI=1\nXMAX=','PLOT\nTITLE TITLE="a','GRID DXSI=1 \t',
        'GRID DXSI=1\x00','GRID DXSI=1\x00 ','GRID DXSI=1\n  ',
        'GRID DXSI=1\nXMAX=2 ','PLOT\nGRID DXSI=   ',
        'GRID DXSI=1\n\t','TITLE TITLE="a" ','GRID DXSI=1 PLOT',
        'GRID DXSI=1 PLOT ','GRID DXSI','GRID DXSI ',
        'GRID XMAX=', 'GRID XMAX=\t', 'GRID XMAX=2',
        'END ', 'PLOT \t', 'GRID\n\tDXSI=.01',
        'TITLE TITLE=""', 'GRID DXSI=1\r\nXMAX=2 ',
        'GRID DXSI=1e-3um[S] XMAX=1.5um', 'GRID DXSI=2um[S] XMAX=1',
        'GRID DXSI=2UM[S] XMAX=1', 'GRID DXSI=[void][S] XMAX=1.0',
        'GRID DXSI=+1e-3um[S]\nXMAX=1.5um ', 'GRID DXSI=2um[S]\t',
        'GRID DXSI=1e-\nXMAX=1', 'TITLE TITLE="A B"\t',
        'OXIDIZE TIME=10min TEMP=1050oC', 'OXIDIZE TIME=10min\nTEMP=1050oC ',
        'OXIDIZE TIME=10min\t', 'OXIDIZE TEMP=1050oC\nTIME=10min\t',
        'DIFFUSE TIME=10min ', 'PRINT ALL=TRUE\t', 'SUBSTR ELEM=B ',
        'TITLE TITLE="temperature"',
        'EPITAXY ELEM=Ge', 'EPITAXY TEMP=1050oC\nTIME=10min ',
        'EPITAXY TIME=5min TEMP=1000oC ', 'EPITAXY TIME=5min\t',
        'EPITAXY ELEM=\n', 'EPITAXY ELEM= ', 'PLOT PAPER=TRUE\t',
        'PRINT ALL=TRUE\nFILE="run.txt"',
        'EPITAXY GROWTHR=.2um/min TIME=5min ', 'EPITAXY TEMP=1000oC\nGROWTHR=.2um/min ',
        'EPITAXY DOTPRES=1e-6bar\t', 'EPITAXY TIME=.1min\nTEMP=900oC',
        'DEPOSIT OXTHI=.02um ', 'DEPOSIT OXTHI=.02um\nPLOT',
        'PLOT PAPER=FALSE SCREEN=TRUE ', 'PRINT ALL=TRUE\nFILE="reactor.txt"\t',
        'OXIDIZE TIME=20min MODE="Dry oxidation" ', 'OXIDIZE TEMP=1100oC\nTIME=1min ',
        'DEPOSIT OXTHI=0um\t', 'ETCH OXTHI=.02um ', 'ETCH OXTHI=.02um\nEND',
        'GRID XMAX=1.5um\nDXSI=.01um\t', 'PLOT PAPER=TRUE\nSCREEN=TRUE ',
        'PRINT FILE="conversion.txt"\t',
        'GRID XMAX=1um DXSI=.01um ', 'EPITAXY ELEM=Ge\nGROWTHR=.2um/min ',
        'DEPOSIT OXTHI=0um ', 'PLOT PAPER=FALSE\nSCREEN=TRUE\t',
        'TITLE TITLE="magnetron" ', 'PRINT ALL=TRUE FILE="pvd.txt" ',
        'ETCH OXTHI=.02um\t', 'END\t',
        'GRID DXSI=.03um\nXMAX=3um ', 'EPITAXY ELEM=P\nTEMP=900oC ',
        'DEPOSIT OXTHI=.05um\t', 'PLOT PAPER=TRUE\nSCREEN=FALSE\t',
        'TITLE TITLE="evaporation" ', 'PRINT ALL=FALSE FILE="film.txt" ',
        'ETCH OXTHI=.03um\t', 'END \t',
        'OXIDIZE TIME=5min TEMP=950oC\t', 'GRID XMAX=.5um\nDXSI=.005um ',
        'DEPOSIT OXTHI=.08um\t', 'PLOT PAPER=TRUE\nSCREEN=TRUE\t',
        'TITLE TITLE="annealing" ', 'PRINT ALL=TRUE FILE="anneal.txt"\t',
        'ETCH OXTHI=.04um\t', 'END  ',
        'GRID XMAX=2.5um\nDXSI=.025um ', 'OXIDIZE TIME=8min TEMP=900oC\t',
        'SUBSTR ELEM=B\nORNT=111 ', 'DEPOSIT OXTHI=.09um\t',
        'TITLE TITLE="grain texture" ', 'PRINT ALL=TRUE FILE="grain.txt"\t',
        'ETCH OXTHI=.06um\t', 'END   ',
        'DOCUMENT NSS=5e10cm^-2 ', 'DOCUMENT NSS=0\t',
        'SUBSTR CONC=1e16cm^-3\nELEM=B ', 'DEPOSIT OXTHI=.01um\t',
        'TITLE TITLE="MOS CV" ', 'PRINT ALL=TRUE FILE="cv.txt"\t',
        'GRID XMAX=4um\nDXSI=.04um ', 'END\t ',
        'SUBSTR ELEM=N\nCONC=4e15cm^-3 ', 'SUBSTR ORNT=100\t',
        'DOCUMENT NSS=9e9cm^-2\t', 'TITLE TITLE="SiC contact IV" ',
        'PLOT SCREEN=TRUE\nPAPER=FALSE ', 'PRINT ALL=FALSE FILE="schottky.txt"\t',
        'DEPOSIT OXTHI=.002um ', 'END  \t',
        'GRID XMAX=.25um\nDXSI=.005um ', 'DEPOSIT OXTHI=.15um\t',
        'ETCH OXTHI=.045um ', 'TITLE TITLE="bolometer membrane"\t',
        'PLOT PAPER=TRUE\nSCREEN=FALSE ', 'PRINT ALL=TRUE FILE="membrane.txt" ',
        'OXIDIZE TEMP=1000oC\nTIME=3min ', 'END \t ',
        'GRID XMAX=7um\nDXSI=.1um ', 'SUBSTR ORNT=111\nELEM=P ',
        'SUBSTR CONC=8e15cm^-3\t', 'TITLE TITLE="power diode" ',
        'PLOT PAPER=FALSE\nSCREEN=TRUE\t', 'PRINT ALL=TRUE FILE="power-diode.txt"\t',
        'DEPOSIT OXTHI=.12um ', 'END \t\t',
        'GRID XMAX=1.2um\nDXSI=.012um\t', 'DOCUMENT NSS=7e10cm^-2 ',
        'SUBSTR CONC=2e16cm^-3\nORNT=100 ', 'DEPOSIT OXTHI=.025um\t',
        'TITLE TITLE="MOS self heating" ', 'PLOT PAPER=TRUE\nSCREEN=TRUE\t',
        'PRINT ALL=FALSE FILE="mos-heat.txt" ', 'END\t  ',
        'TITLE TITLE="contact noise"\t', 'DOCUMENT NSS=4e11cm^-2 ',
        'GRID XMAX=1.8um\nDXSI=.018um ', 'SUBSTR ELEM=B\nCONC=5e16cm^-3 ',
        'PLOT PAPER=FALSE SCREEN=TRUE ', 'PRINT ALL=FALSE\nFILE="noise.txt"\t',
        'DEPOSIT OXTHI=.035um ', 'END \t\t ',
        'GRID XMAX=1.6um\nDXSI=.016um ', 'DOCUMENT NSS=9e10cm^-2\t',
        'SUBSTR CONC=6e15cm^-3\nELEM=P ', 'TITLE TITLE="photodiode ac" ',
        'DEPOSIT OXTHI=.018um\t', 'PLOT PAPER=TRUE\nSCREEN=TRUE ',
        'PRINT ALL=TRUE FILE="photodiode.txt"\t', 'END \t \t',
        'GRID XMAX=2.8um\nDXSI=.028um ', 'SUBSTR ORNT=110\nELEM=B ',
        'DOCUMENT NSS=1e10cm^-2\t', 'TITLE TITLE="piezoresistive bridge" ',
        'PLOT PAPER=FALSE\nSCREEN=TRUE\t', 'PRINT ALL=TRUE FILE="bridge.txt" ',
        'DEPOSIT OXTHI=.045um\t', 'END \t  ',
        'GRID XMAX=3.9um\nDXSI=.039um ', 'SUBSTR ORNT=100\nCONC=2e17cm^-3 ',
        'TITLE TITLE="wafer variation"\t', 'DOCUMENT NSS=5e9cm^-2 ',
        'DEPOSIT OXTHI=.006um ', 'PLOT PAPER=TRUE\nSCREEN=TRUE\t',
        'PRINT ALL=TRUE FILE="wafer.txt"\t', 'END \t\t  ',
        'GRID XMAX=1.5um\nDXSI=.015um ', 'SUBSTR ORNT=111\nCONC=4e16cm^-3 ',
        'TITLE TITLE="model corners"\t', 'DOCUMENT NSS=4e9cm^-2 ',
        'DEPOSIT OXTHI=.004um ', 'PLOT PAPER=FALSE\nSCREEN=TRUE\t',
        'PRINT ALL=FALSE FILE="corners.txt"\t', 'END   \t',
        'GRID XMAX=1.1um\nDXSI=.011um ', 'SUBSTR ORNT=111\nCONC=8e15cm^-3 ',
        'TITLE TITLE="joint calibration"\t', 'DOCUMENT NSS=9e9cm^-2 ',
        'OXIDIZE TEMP=900oC\nTIME=6min ', 'PLOT PAPER=FALSE\nSCREEN=TRUE\t',
        'PRINT ALL=TRUE FILE="calibration.txt"\t', 'END  \t ',
        'GRID XMAX=1.9um\nDXSI=.019um ', 'SUBSTR ORNT=100\nCONC=9e15cm^-3 ',
        'TITLE TITLE="sensitivity spectrum"\t', 'DOCUMENT NSS=8e9cm^-2 ',
        'DEPOSIT OXTHI=.02um ', 'PLOT PAPER=FALSE\nSCREEN=TRUE\t',
        'PRINT ALL=FALSE FILE="spectrum.txt"\t', 'END  \t  ',
        'GRID XMAX=1.7um\nDXSI=.017um ', 'SUBSTR ORNT=111\nCONC=7e16cm^-3 ',
        'TITLE TITLE="likelihood profile"\t', 'DOCUMENT NSS=9e9cm^-2 ',
        'OXIDIZE TEMP=1000oC\nTIME=7min ', 'PLOT PAPER=TRUE\nSCREEN=TRUE\t',
        'PRINT ALL=TRUE FILE="profile.txt"\t', 'END  \t \t',
        'GRID XMAX=1.3um\nDXSI=.013um ', 'SUBSTR ORNT=100\nCONC=4e16cm^-3 ',
        'TITLE TITLE="monte carlo"\t', 'DOCUMENT NSS=5e9cm^-2 ',
        'DEPOSIT OXTHI=.03um ', 'PLOT PAPER=FALSE\nSCREEN=TRUE\t',
        'PRINT ALL=FALSE FILE="mc.txt"\t', 'END  \t  ',
        'GRID XMAX=1.4um\nDXSI=.014um ', 'SUBSTR ORNT=111\nCONC=5e16cm^-3 ',
        'TITLE TITLE="global sensitivity"\t', 'DOCUMENT NSS=7e9cm^-2 ',
        'DEPOSIT OXTHI=.018um ', 'PLOT PAPER=TRUE\nSCREEN=TRUE\t',
        'PRINT ALL=TRUE FILE="sobol.txt"\t', 'END \t \t ',
        'GRID XMAX=1.75um\nDXSI=.0175um ', 'SUBSTR ORNT=100\nCONC=4.5e16cm^-3 ',
        'TITLE TITLE="robust optimization"\t', 'DOCUMENT NSS=4e9cm^-2 ',
        'OXIDIZE TEMP=925oC\nTIME=4min ', 'PLOT PAPER=FALSE\nSCREEN=TRUE\t',
        'PRINT ALL=TRUE FILE="robust.txt"\t', 'END \t  \t',
    ])
    script="""const read=require('./src/winReader');
    console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(({text,legacyEOF})=>read(text,{legacyEOF}))))"""
    results=json.loads(subprocess.check_output(['node','-e',script],input=json.dumps(inputs).encode()))
    keys={'Duplicate':'DUP','Unrecognizable key':'KEY','Unrecognizable command':'CMD',
          'Real':'REAL','Integer':'INT','Logical':'BOOL','Invalid combo':'BOX',
          '[S]':'VOID','Key belongs':'INACTIVE','closing double quotes':'QUOTE',
          'Command found after keywords':'TRAIL',"Command trailed by '='":'ASSIGN',
          'Command name too long':'LONG_KEY','Key name too long':'LONG_KEY','Argument too long':'LONG_ARG'}
    count=fields=0
    for spec,result in zip(inputs,results):
        text=spec['text']
        packed=[]
        status,records,errors=parse(text,packed)
        assert records==result['records'],(text[:50],[(a,b) for a,b in zip(records,result['records']) if a!=b][:1])
        if status:
            msg,line,col,end=errors[0]
            key=next(k for s,k in keys.items() if msg.split(': ')[-1].startswith(s))
            assert result['errors'] and [result['errors'][0][j] for j in ('code','line','col','end')]==[key,line,col,end],(text,errors,result['errors'])
        else:
            assert result['errors']==[],(text,result['errors'])
            for a,b in zip(packed,result['packed']):
                assert a==b,(text[:40],a,b)
            assert len(packed)==len(result['packed'])
            fields+=sum(len(row[1]) for row in packed)
        count+=len(records)
    print('Win386 reader:',len(inputs),'files,',count,'commands,',fields,'packed fields and error positions matched')

if __name__=='__main__':verify()
