"""Rebuild the two equivalent teaching layouts using KLayout."""
from pathlib import Path
import klayout.db as k

def example():
    l=k.Layout()
    l.dbu=.001
    base=l.create_cell('BEND')
    layer=l.layer(35,10)
    base.shapes(layer).insert(k.Polygon([k.Point(x,y) for x,y in [(0,0),(400,0),(400,120),(300,120),(300,250),(0,250)]]))
    base.shapes(layer).insert(k.Path([k.Point(0,350),k.Point(400,350),k.Point(400,550)],40))
    child=l.create_cell('DEV')
    for i in range(8):
        child.insert(k.CellInstArray(base.cell_index(),k.Trans(i%4,i>=4,(i%4)*2000,(i//4)*2200)))
    t=l.create_cell('CHIP')
    t.insert(k.CellInstArray(child.cell_index(),k.Trans(1,False,2000,-1000),k.Vector(7000,0),k.Vector(0,11000),2,3))
    return l

if __name__=='__main__':
    folder=Path(__file__).resolve().parent
    for suffix in ['gds','oas']:
        example().write(str(folder/('nested.'+suffix)))
