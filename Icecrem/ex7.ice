DATA     FILE=ex6.out MODE="Load: Experimental profiles" 
GRID     DXSI=0.25um XMAX=100um 
PARAMS   NDEC=9 TOTAL=TRUE CARRIER=FALSE B/W-P=FALSE REFFIL=ex7.ref 
         TEXT1="Example 7 of the ICECREM Version 4.3 User's Guide" 
         TEXT2="SIEMENS Al drive-in: T = 1240 oC, t = 6 h" 
         TEXT3="Experimental data used with the kind permission of" 
         TEXT4="Dr. H.-J. Schulze, SIEMENS AG Muenchen" 
PLOT     PAPER=TRUE 
DMODEL   ELEM=Aluminium MODE="Oxide properties" OXDC=2.1e+010um^2/min 
         OXEA=3.36eV SEGR=1 EVAP=1e+010um/min EVEA=3.36eV 
DMODEL   ELEM=Aluminium MODE="Standard diffusion model" 
         SIDC=2.1e+010um^2/min 
OXIDIZE  TEMP=800oC TIME=146.666min TRTE=3oC/min 
OXIDIZE  TEMP=1240oC TIME=360min 
OXIDIZE  TEMP=1240oC TIME=440min TRTE=-1oC/min 
PLOT     
