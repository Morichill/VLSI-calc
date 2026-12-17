GRID     DXSI=0.01um XMAX=3um 
DATA     FILE=ex8.rf1 MODE="Load: Experimental profiles" 
PARAMS   B/W-P=TRUE REFFIL=ex8.rf2 
         TEXT1="Example 8 of the ICECREM version 4.3 User's Guide" 
         TEXT2="Implantation of phosphorus with 1E16 cm^-2 @ 150keV" 
         TEXT3="RTA activation at 1000 oC for 20s" 
         TEXT4="Drive-in at 1000 oC for 30 min, 120 min, and 480 min (inert)" 
PLOT     PAPER=TRUE 
OXIDIZE  TEMP=799.998oC TIME=40min TRTE=5oC/min 
OXIDIZE  TEMP=999.998oC TIME=30min 
OXIDIZE  TEMP=999.998oC TIME=40min TRTE=-5oC/min 
PLOT     PAPER=TRUE 
TITLE    TITLE="Phosphorus diffusion at 1000 oC for 120 min" 
DATA     FILE=ex8.rf1 MODE="Load: Experimental profiles" 
OXIDIZE  TEMP=799.998oC TIME=40min TRTE=5oC/min 
OXIDIZE  TEMP=999.998oC TIME=120min 
OXIDIZE  TEMP=999.998oC TIME=40min TRTE=-5oC/min 
PLOT     PAPER=TRUE 
TITLE    TITLE="Phosphorus diffusion at 1000 oC for 480 min" 
DATA     FILE=ex8.rf1 MODE="Load: Experimental profiles" 
OXIDIZE  TEMP=799.998oC TIME=40min TRTE=5oC/min 
OXIDIZE  TEMP=999.998oC TIME=480min 
OXIDIZE  TEMP=999.998oC TIME=40min TRTE=-5oC/min 
PLOT     PAPER=TRUE 
