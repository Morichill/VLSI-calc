GRID     DXSI=0.01um XMAX=6um 
SUBSTR   ORNT=111 ELEM=Boron CONC=1e+015cm^-3 
PARAMS   NDEC=6 B/W-P=TRUE 
         TEXT1="Example 9 of the ICECREM Version 4.3 User's Guide" 
         TEXT2="Example for epitaxy" 
         TEXT3="Substrat: <111> B, 1E15 cm^-2" 
         TEXT4="P-Epitaxy: T = 1050 oC, 18 min, Growthrate 0.2 um/min" 
EPITAXY  ELEM=Phosphorus TEMP=1050oC TIME=18min GROWTHR=0.2um/min 
         DOTPRES=1e-006bar 
PLOT     PAPER=TRUE 
