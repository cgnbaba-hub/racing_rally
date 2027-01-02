"""Small-scale details in local chassis coordinates, before bumper fairing."""
from math import sin, cos, pi
import kit as k

# Outlined racing registration text. Each path is a pen stroke on a 4 by 6 grid.
GLYPHS = {
 '0':['103041453616050110'],'1':['052620','0040'],'2':['0516364544030040'],
 '3':['063645333443413000'],'4':['360242','3630'],'5':['460603334341301001'],
 '6':['4536160100404303'],'7':['064620'],'8':['1030414505011030','0343'],
 '9':['014546060343'], 'A':['000516364540','0343'], 'B':['00063645332343413000'],
 'C':['4536160501103041'], 'D':['00062645412000'], 'E':['46060040','0333'],
 'F':['460600','0333'], 'G':['45361605011030414323'], 'H':['0006','0343','4640'],
 'I':['0646','2620','0040'], 'J':['4641301001'], 'K':['0006','0246','1340'],
 'L':['060040'], 'M':['0006234640'], 'N':['00064046'],'O':['103041453616050110'],
 'P':['00063645433303'], 'Q':['103041453616050110','2240'], 'R':['00063645433303','2340'],
 'S':['4536160503133341301001'], 'T':['0646','2620'], 'U':['060110304146'],
 'V':['062046'], 'W':['0600234046'], 'X':['0640','0046'],'Y':['062346','2320'],
 'Z':['06460040']
}
def badge(label,y,z,width,height,mat='gap',cx=0):
    step=width/len(label)
    for i,letter in enumerate(label):
        for path in GLYPHS.get(letter,[]):
            points=[(cx-width/2+step*(i+.12+.19*int(x)),y,z+height*(int(v)/6-.5))
                    for x,v in zip(path[::2],path[1::2])]
            for (x1,yy,z1),(x2,_,z2) in zip(points,points[1:]):
                d=max(.00001,((x2-x1)**2+(z2-z1)**2)**.5)
                dx=(x2-x1)*height*.071/d
                dz=(z2-z1)*height*.071/d
                k.panel(mat,[(x1-dx-dz,yy,z1-dz+dx),(x2+dx-dz,yy,z2+dz+dx),
                             (x2+dx+dz,yy,z2+dz-dx),(x1-dx+dz,yy,z1-dz-dx)])

def details(c):
    z=.303
    # Find the actual back of the central plate, including offset bumpers.
    def platePart(pts):
        return (abs(max(x for x,y,v in pts)-.22)<.04 and
                abs(max(v for x,y,v in pts)-z-.06)<.019 and min(y for x,y,v in pts)>c.L/2-.16)
    Y=max(y for _,pts,_,_ in k.groups['Body'] if platePart(pts) for x,y,v in pts)
    k.box('steel',(0,Y+.002,z),(.406,.003,.099))
    badge("HUAYRA",Y+.005,z,.344,.059)
    for s in [-1,1]:
        k.box('gap',(s*.188,Y+.005,z),(.008,.004,.008))
