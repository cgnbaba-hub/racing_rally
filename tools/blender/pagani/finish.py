"""Sweep the arches into the bumper corners and calibrate the two overhangs."""
def fit(k,c):
    def ease(t):
        t=max(0,min(1,t))
        return t*t*(3-2*t)
    body=k.groups['Body']
    for sign, sweep in ((-1,.195),(1,.148)):
        extreme=max(sign*y for _,pts,_,_ in body for x,y,z in pts)
        def fair(x,y,z):
            f=ease((sign*y-1.81)/(extreme-1.81))
            y+=sign*f*(c.L/2-extreme-sweep*abs(x)**3.7)
            foot=ease((.511-z)/.412)*f
            return x*(1-.037*foot),y-sign*.077*foot*abs(x)**3,z
        for _,pts,_,_ in body:
            pts[:]=[fair(*pt) for pt in pts]
