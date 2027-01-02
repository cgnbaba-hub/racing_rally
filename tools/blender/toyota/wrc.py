"""GR rally hatchbacks. Local coordinates in metres, Y runs towards the tail."""
from kit import *
import kit
from trim import GLYPHS
import math
D='dark'
K='gap'
P='paint'
M='steel'
W='#f3f6ff'
R='#e90823'
B='#14171d'

def path(m,p,r=.003):
    tube(m,p,r,5)

def lettering(m,label,surface,cx,z,width,height):
    step=width/len(label)
    for i,letter in enumerate(label):
        for stroke in GLYPHS.get(letter,[]):
            line=[(cx-width/2+step*(i+.13+.185*int(x)),z+height*(int(v)/6-.5))
                  for x,v in zip(stroke[::2],stroke[1::2])]
            for (a,b),(x,y) in zip(line,line[1:]):
                d=math.hypot(x-a,y-b)
                if d<.00001:continue
                u,v=(x-a)*height*.076/d,(y-b)*height*.076/d
                panel(m,[surface(q,t) for q,t in [(a-u-v,b-v+u),(x+u-v,y+v+u),(x+u+v,y+v-u),(a-u+v,b-v-u)]])

def strip(m,fn,guide,steps=1,n=1):
    rows=[]
    for p,q in zip(guide,guide[1:]):
        for t in seq(steps)[:-1]:
            x,l,h=[mix(a,b,t) for a,b in zip(p,q)]
            rows.append([fn(x,mix(l,h,r)) for r in seq(n)])
    x,l,h=guide[-1]
    rows.append([fn(x,mix(l,h,r)) for r in seq(n)])
    loft(m,rows)

def build(c):
    global low,h,A,F,T,H,V
    low=c.low
    h=c.id=='yaris1'
    A=c.A
    F=c.F+.065
    T=c.B-(.158 if h else .065)
    H=c.H-.062
    # Bonnet centreline and shoulder heights.
    V=[(F,.683,.739),(F+.074,.72,.781),(F+.264,.768,.814),(-A,.851,.87),
       (-.968,.907,.913),(-.782,.932,.933),(-.23,.943,.942),(.45,.962,.972),
       (.98,.995,1.015),(1.39,1.028,1.04),(T-.147,1.018,1.039),(T,.969,.987)]
    paint('#f8f9fc' if h else '#bdc8d6')
    rims('#555762' if h else '#c1c6cd')
    body(c)
    canopy(c)
    nose(c)
    tail(c)
    wing(c)
    for s in (-1,1):
        flank(c,s)
        arch(c,s,-A)
        arch(c,s,A)
    # Fit the aero envelope, keeping axle spacing fixed.
    parts=kit.groups['Body']
    peak=max(z for _,pts,_,_ in parts for _,y,z in pts)
    ext=[max(s*y for _,pts,_,_ in parts for _,y,z in pts) for s in [-1,1]]
    def fit(x,y,z):
        a=A+.39
        i=int(y>0)
        f=unit((abs(y)-a)/(ext[i]-a))
        # Round off the bumper ends, roll the rocker and reinforce the shoulder.
        u=unit((abs(y)-A-.37)/.18)*unit((1.02-z)/.17)
        x*=1-u*(.045*unit((.39-z)/.24)**2+.017*unit((z-.68)/.26)**2)
        return x,y+(1 if i else -1)*(c.B-ext[i])*f,z+(c.H-peak)*unit((z-1.12)/(.001+peak-1.12))
    for m,pts,faces,sm in parts:
        pts[:]=[fit(*v) for v in pts]
        # Orient open skin patches towards daylight before ray baking.
        normal=Vector()
        area=0
        for f in faces:
            p,q,r=map(lambda i:Vector(pts[i]),(f[0],f[1],f[-1]))
            d=(q-p).cross(r-p)
            area+=d.length
            normal+=d
        if normal.length < .62*area:continue
        x,y,z=sum((Vector(v) for v in pts),Vector())/len(pts)
        outward=Vector((x,4*(y-max(-1.5,min(1.5,y))),z-.56))
        if normal.dot(outward)<0:faces[:]=[f[::-1] for f in faces]

def top(x,y):
    a=abs(x)
    base=spline(V,y,1)
    hi=spline(V,y,2)
    # Smooth bonnet power bulge, character crease and rolled outer edge.
    crest=.013*math.exp(-((a-.36)/.087)**2)*unit((-y-.81)*4)
    return mix(base,hi,unit(a/.692)**2)+crest-.071*(unit((a-.703)/.132)**2.55)

def side(y,z):
    edge=top(.835,y)
    return .835+unit(min(y-F,T-y)*6)*(.006*sin(pi*unit((edge-z)/.21))-.034*unit((edge-z)/.58)**1.32)

def rake(x,y,z):
    k=abs(x)/.835
    if y<0:
        return y+(.177*k**3.65+.033*unit((z-.525)/.15)-.017*math.exp(-((z-.48)/.079)**2)+.022*unit((.245-z)/.13))*unit((-y-A-.365)/(-F-A-.365))
    return y-(.152*k**3.7+.078*unit((z-.85)/.147)+.032*unit((.352-z)/.2)-.025*math.exp(-((z-.435)/.074)**2))*unit((y-A-.365)/(T-A-.365))

def body(c):
    rc=c.R+.042
    yy=[mix(F,T,t) for t in seq(33 if low else 76)]+[q[0] for q in V]
    for a in [-A,A]:
        yy += [a-rc*cos(pi*t) for t in seq(14 if low else 34)]+[a-rc-.001,a+rc+.001]
    yy=sorted(set(yy))
    for s in (-1,1):
        rows=[]
        for y in yy:
            d=abs(abs(y)-A)
            start=c.R+sqrt(max(0,rc**2-d*d)) if d<rc+.00001 else .157
            end=top(.835,y)
            row=[]
            for t in seq(3 if low else 8):
                z=mix(start,end,t)
                x=s*side(y,z)
                row.append((x,rake(x,y,z),z))
            rows.append(row)
        if h:
            split=next(i for i,y in enumerate(yy) if y>=-.82)
            loft(B,rows[:split+1])
            loft(P,rows[split:])
        else:loft(P,rows)
        xs=[0,.18,.36,.52,.63,.708,.764,.809,.835] if low else [0,.089,.154,.215,.273,.314,.358,.4,.46,.492,.55,.625,.677,.703,.742,.775,.798,.817,.835]
        rows=[]
        for y in yy:
            row=[]
            for x in xs:
                z=top(x,y)-.339*unit(min((y+.813)*6,(T-.21-y)*7,(.70-x)*10))
                row.append((s*x,rake(x,y,z),z))
            rows.append(row)
        if h:
            for a,b,m in [(0,xs.index(.18 if low else .154),R),(xs.index(.18 if low else .154),xs.index(.52 if low else .492),P),(xs.index(.52 if low else .492),len(xs)-1,B)]:
                i=next(i for i,y in enumerate(yy) if y>=-.82)
                loft(m,[r[a:b+1] for r in rows[:i+1]])
            loft(P,rows[i:])
        else:loft(P,rows)
        for y in [F,T]:
            xx=sorted(set([.835*t for t in seq(12 if low else 30)]+xs))
            zz=[.157,.235,.41,.49,.58,.63] if low else [.157,.202,.244,.301,.354,.391,.431,.463,.499,.539,.584,.623,.653]
            rows=[[(s*x,rake(x,y,z),z) for z in zz+[top(x,y)]] for x in xx]
            if y==F and h:
                split=xx.index(.52 if low else .55)
                loft(P,rows[:split+1])
                loft(B,rows[split:])
            else:loft(P,rows)
    box(K,(0,0,.164),(1.185,T-F-.411,.045))

def arch(c,s,a):
    front=a<0
    rc=c.R+.042
    # Blister return, machined lip and recessed inner tub.
    profiles=[(-.042,.157),(-.042,.25)]+[(t*pi,0) for t in seq(16 if low else 38)]+[(3.2,.25),(3.2,.157)]
    rows=[]
    for q,b in profiles:
        row=[]
        for t in ([0,.16,.59,1] if low else [0,.052,.14,.23,.45,.66,.84,.96,1]):
            v=unit(q/pi)
            f=sin(v*pi)
            r=rc+t*(.137-.039*f if front else .166+.044*f)
            y=a-r*cos(v*pi)
            z=b or c.R+r*f
            z=min(z,top(.835,y)-.014)
            amount=(.97+.03*f)*(1-t**(2.95 if front else 2.1))
            x=mix(side(y,z)+.001,c.W,amount)
            row.append((s*x,rake(x,y,z),z))
        rows.append(row)
    m=B if front and h else P
    loft(m,rows)
    lip=[r[0] for r in rows]
    loft(K,[[(s*(c.W-.325),y,z),(x,y,z)] for x,y,z in lip])
    panel(K,[(s*(c.W-.325),y,z) for x,y,z in lip])
    if not low:
        path(D,[r[-1] for r in rows],.0019)
        path(m,lip,.005)
        for row in rows[5:-4:5]:
            x,y,z=row[3]
            rod(M,(x,y,z),(x+s*.004,y,z),.006,7)
    # Folded brake duct extending behind each wheel.
    end=a+rc+(.114 if front else .192)
    z=.712 if front else .617
    rows=[]
    for t in seq(4 if low else 8):
        u=mix(a+rc-.002,end,t)
        rows.append([(s*(side(u,k)+.001+(.063+.011*t)*v),rake(.84,u,k),k) for k,v in
                     [(.202,.14),(.233,.46),(.309,.74),(.519,1),(z-.037,.989),(z-.012,.821),(z+.003,.46),(z+.019,0)]])
    loft(m,rows)
    panel(K,rows[-1]+[(s*.796,rows[-1][-1][1],.209)])
    panel(K,rows[0]+[(s*.798,a+rc,.209)])
    if not low:
        for i in [3,5]:
            path(m,[r[i] for r in rows],.008)
        for j in range(3):
            y=rows[-1][-1][1]
            zz=.393+j*.075
            path(D,[(s*.82,y+.003,zz),(s*.886,y+.003,zz+.012)],.006)
    u=a+rc+.006
    loft(D,[[(s*x,u+(1-t)*.029,.063+.249*t) for x in [c.W-.227,c.W-.006]] for t in seq(3)])

def canopy(c):
    # Arc-length stations along the windscreen, roof rails and curved hatch.
    stations=[(-.964,.753,.907,0),(-.49,.675,H-.171,.68),(-.271,.626,H-.063,.89),
              (-.126,.608,H-.021,1),(.24,.603,H,1),(.729,.592,H-.005,1),
              (1.008,.583,H-.021,.99),(1.215,.582,H-.059,.96),
              (1.427,.632,H-.145,.74),(T-.202,.728,1.04,0)]
    def roof(u,y):
        x=spline(stations,y,1)*u
        z=spline(stations,y,2)
        v=spline(stations,y,3)
        yy=y+(.125*unit(-y/.974)-.103*unit((y-1)/.756))*u*u
        z+=-.046*abs(u)**2.67*v+(top(x,yy)-z)*max(0,1-v*1.88)**3
        return x,yy,z
    def sill(y):
        x,Y,z=roof(1,y)
        w=.753+.038*sin(pi*unit((Y+.84)/2.52))-.025*unit((Y-1.18)/.48)
        return w,Y,top(w,Y)-.003
    def window(y,t,s=1):
        x,Y,z=roof(1,y)
        w,_,Z=sill(y)
        return s*(mix(w,x,t)+.019*sin(t*pi)*unit((z-Z)/.24)),Y,mix(Z,z,t)
    spans=[(-.964,-.923,K,2),(-.923,-.267,'glass',5),(-.267,-.154,B,2),(-.154,1.185,P,9),(1.185,1.259,K,2),(1.259,T-.261,'glass',6),(T-.261,T-.202,K,2)]
    ys=[]
    for a,b,m,n in spans:
        yy=[mix(a,b,t) for t in seq(n if low else 2*n)]
        ys+=yy[:-1]
        loft(m,[[roof((2*t-1)*.918,y) for t in seq(12 if low else 26)] for y in yy])
        for s in [-1,1]:
            loft(P,[[roof(t*s,y) for t in [.918,.956,1]] for y in yy])
    ys.append(T-.202)
    if not low:
        lettering(W,'TOYOTA   RACING',lambda x,z:(lambda p:(p[0],p[1]-.005,p[2]+.004))(roof(-x/.616,-.211+z)),0,0,.69,.074)
        for y in [1.32+i*.053 for i in range(7)]:
            loft(D,[[(x,Y+.003,z+.004) for x,Y,z in [roof(u,t) for u in [i/10 for i in range(-9,10)]]] for t in (y,y+.003)])
        for s in [-1,1]:
            path(K,[(x,y-.007,z+.007) for x,y,z in [roof(s*.395+(i-5)*.067,-.89+.011*i) for i in range(11)]],.008)
            path(D,[roof(s*.397,-.95),roof(s*.397,-.835)],.009)
    for s in [-1,1]:
        curves=[(-.964,.5,.51),(-.857,.42,.43),(-.79,.161,.496),(-.618,.061,.744),(-.32,.034,.821),(-.088,.035,.87),(.406,.036,.884),(.804,.041,.872),(1.078,.065,.78),(1.201,.107,.648),(1.3,.208,.454),(1.332,.298,.305),(T-.202,.31,.32)]
        ys=sorted(set(ys+[a[0] for a in curves]+[.42,.493]))
        for a,b,m in [(-.964,-.857,P),(-.857,.42,'glass'),(.42,.493,B),(.493,1.332,'glass'),(1.332,T-.202,P)]:
            yy=[y for y in ys if a<=y<=b]
            rows=[]
            for y in yy:
                l=spline(curves,y,1)
                u=spline(curves,y,2)
                rows.append([window(y,t,s) for t in [0,l,*[mix(l,u,v) for v in seq(2 if low else 6)[1:-1]],u,mix(u,1,.61),1]])
            loft(m,[r[1:-2] for r in rows])
            loft(P if m==P else K,[r[:2] for r in rows])
            loft(P,[r[-2:] for r in rows])
            loft(P if m==P else K,[r[-3:-1] for r in rows])
            if m!=P and not low:
                path(K,[r[-3] for r in rows],.006)
                path(K,[r[1] for r in rows],.005)
        # Integral bucket backs, cross-brace, harnesses and teardrop mirrors.
        x=s*.342
        box('seat',(x,.261,.894),(.387,.152,.527),.061,(-.217,0,0))
        box(K,(x,.327,1.163),(.241,.13,.195),.06)
        for j in [-1,1]:
            rod(R,(x+j*.096,.205,1.117),(x+j*.081,.11,.78),.024)
        rod(M,(s*.511,.755,1.319),(-s*.571,1.35,.758),.021)
        rod(M,(s*.511,.755,1.319),(s*.61,-.491,.858),.022)
        y=-.577
        path(K,[(s*.75,y,.982),(s*.864,y,.99),(s*.934,y,1.034)],.018)
        ell(B,(s*.914,y,1.036),(.101,.063,.047),n=16)
        ell(M,(s*.914,y+.041,1.036),(.082,.022,.036),n=14)
    box(D,(0,-.606,.848),(1.31,.29,.137),.045)
    rows=[]
    for y,w,z in [(-.019,.192,.055),(.028,.191,.062),(.125,.179,.052),(.248,.157,.019),(.322,.137,-.002)]:
        rows.append([(w*u,y,H+z*v-.003) for u,v in [(-1,-.2),(-.997,.571),(-.911,.897),(-.65,.974),(0,1),(.65,.974),(.911,.897),(.997,.571),(1,-.2)]])
    loft(R if h else D,rows)
    panel(K,rows[0])
    path(R if h else D,rows[0],.008)
    if not low:rod(K,(0,.907,H-.018),(0,.99,H+.035),.007)

def flank(c,s):
    def surface(d):
        return lambda y,z:(s*(side(y,z)+d),y,z)
    def decal(m,p,d):
        strip(m,surface(d),p,1 if low else 4,2 if low else 6)
    # Tapered printed bands use body-space UVs to follow the swage.
    decal(B,[(-.861,.161,.33),(-.516,.161,.349),(.11,.161,.386),(.401,.161,.461),(.723,.161,.599),(.784,.161,.632),(.812,.221,.645)],.004)
    if h:
        decal(R,[(-.646,.352,.372),(-.26,.373,.404),(.2,.415,.459),(.61,.544,.594),(.802,.622,.674)],.008)
        decal(R,[(-.183,.805,.89),(.168,.814,.908),(.537,.841,.934)],.005)
        decal(R,[(.161,.166,.188),(.411,.166,.281),(.797,.49,.702)],.009)
    else:
        decal(B,[(-.684,.267,.339),(-.232,.284,.489),(.245,.297,.695),(.593,.366,.842),(.792,.422,.899),(.837,.674,.91),(.973,.827,.921),(1.159,.926,.93)],.006)
        decal(R,[(-.734,.344,.365),(-.28,.455,.522),(.234,.686,.774),(.56,.822,.882),(.801,.889,.927),(1.018,.942,.946)],.01)
        decal(R,[(-.717,.183,.194),(-.101,.19,.264),(.342,.238,.476),(.783,.502,.766),(.854,.664,.813),(.991,.842,.853)],.011)
    if h:
        # Hybrid cooling intake has a swept, rolled rim.
        guide=[(.49,1.042),(.501,1.063),(.709,1.056),(.777,1.013),(.816,.806),(.804,.748),(.642,.746),(.609,.786)]
        rim=[(s*.93,y,z) for y,z in guide]
        loft(P,[rim,[(s*.852,y+.124,z) for y,z in guide],[(s*.718,y+.255,z-.042) for y,z in guide]],True)
        panel(K,rim)
        tube(P,rim,.016,8,True)
    d=.010
    decal(B,[(-.573,.488,.803),(-.245,.488,.803)],d)
    decal(R,[(-.574,.752,.805),(-.246,.752,.805)],d+.002)
    lettering(W,'01' if h else '02',lambda y,z:surface(.015)(-.409-s*y,z),0,.617,.253,.17)
    if not low:
        lettering(W,'RALLY',lambda y,z:surface(.02)(-.409-s*y,z),0,.778,.17,.029)
        if h:lettering(B,'TOYOTA',lambda y,z:surface(.019)(.071-s*y,z),0,.669,.48,.079)
        if not h:
            lettering(W,'YARIS',lambda y,z:surface(.018)(.389-s*y,z+.43*(-s*y)),0,.602,.313,.054)
        path(K,[surface(.011)(y,z) for y,z in [(-.67,.924),(-.71,.766),(-.711,.438),(-.659,.24),(-.59,.213),(-.195,.213),(.181,.211),(.29,.22),(.352,.306),(.384,.541),(.41,.816),(.447,.961)]],.003)
    x,y,z=surface(.007)(.277,.841)
    ell(D,(x,y,z),(.012,.077,.027),n=12)
    ell(P,(x+s*.012,y,z),(.021,.091,.017),n=12)
    loft(D,[[(s*(x+.041*abs(y)**2),y,z) for x,z in [(.78,.157),(.808,.208),(.835,.188),(.844,.149),(.831,.133),(.768,.141)]] for y in [-.888,-.74,-.384,0,.44,.75,.886]],True)

def facade(s,y,d):
    return lambda x,z:(s*x,rake(x,y,z)+(d if y>0 else -d),z)

def grille(c):
    # Reticulated intake screen with centre post and folded rim.
    g=[(0,.164,.538),(.344,.164,.533),(.451,.171,.523),(.495,.181,.504),(.519,.203,.463),(.532,.402,.442)]
    n=2 if low else 5
    for s in (-1,1):
        strip(D,facade(s,F,.011),g,n,5)
        strip(K,facade(s,F,.018),[(0,.247,.497),(.321,.244,.491),(.398,.243,.48),(.442,.273,.444),(.447,.32,.418)],n,5)
        if not low:
            for i in range(28):
                x=.016*i
                zz=.26+.038*unit((x-.384)/.056)
                strip(D,facade(s,F,.023),[(x,zz,.478-(zz-.26)*1.4),(x+.003,zz,.478-(zz-.26)*1.4)],1,4)
            for i in range(12):
                z=.265+i*.018
                strip(D,facade(s,F,.024),[(0,z,z+.003),(.392+.043*sin(pi*i/11),z,z+.003)],7)
            for i in range(10):
                x=.032+.043*i
                rod(M,facade(s,F,.022)(x,.212),facade(s,F,.028)(x,.212),.004,6)
        for f in [0,.487]:
            strip(K,facade(s,F,.028),[(f,.174,.487 if f==0 else .439),(f+.021,.17,.487 if f==0 else .45)],1,6)
        path(K,[facade(s,F,.021)(x,z) for x,z in [(0,.539),(.234,.536),(.402,.531),(.477,.517),(.521,.478),(.53,.45)]],.009)
        strip(K,facade(s,F,.009),[(0,.575,.65),(.14,.59,.646),(.307,.595,.639),(.399,.613,.634)],4,3)
        path(D,[facade(s,F,.013)(x,z) for x,z in [(0,.582),(.115,.6),(.221,.601),(.354,.615)]],.007)
        if h:
            strip(R,facade(s,F,.012),[(0,.532,.579),(.128,.532,.591)],3,4)
            strip(R,facade(s,F,.012),[(0,.649,.684),(.154,.647,.685)],3,2)
    for m,d,r in [(M,.019,.061),(K,.022,.054)]:
        rod(m,facade(1,F,.006)(0,.615),facade(1,F,d)(0,.615),r,24)
    if not low:
        lettering(W,'GR',lambda x,z:facade(-1,F,.029)(x,z),0,.619,.077,.034)

def nose(c):
    grille(c)
    rows=[]
    for u in seq(22 if low else 56):
        t=u*pi
        x=.893*cos(t)
        y=F-.053+.159*abs(cos(t))**4+.219*(1-sin(t))**3
        z=.142+.013*abs(x)**4
        rows.append([(x*v,y+j,z+k) for v,j,k in [(1,0,-.013),(1,-.003,.015),(.99,.008,.026),(.947,.083,.037),(.736,.27,.029),(.74,.27,-.025)]])
    loft(K,rows)
    for s in [-1,1]:
        f=lambda d:facade(s,F,d)
        # Black swept lens surround, prisms and continuous LED guide.
        guide=[(.29,.636,.64),(.363,.582,.66),(.439,.577,.673),(.576,.588,.709),(.676,.616,.729),(.752,.691,.739),(.769,.732,.738)]
        strip(K,f(.014),guide,2 if low else 4,3)
        loft(K,[[(s*x,rake(x,F,z)+d,z) for x,_,z in guide] for d in [-.018,.033]])
        path(B,[f(.019)(x,z) for x,_,z in guide],.008)
        path('lens',[f(.024)(x,z) for x,z in [(.339,.619),(.393,.593),(.456,.591),(.573,.603),(.661,.628),(.719,.695)]],.006)
        for i in range(3):
            x=.424+.093*i
            z=.635+.014*i
            strip(M,f(.019),[(x-.055,z-.008,z+.011),(x-.029,z-.029,z+.022),(x+.017,z-.024,z+.027),(x+.047,z+.023,z+.033)],2,2)
            for m,d,r in [(D,.025,.028),(M,.031,.023),('lens',.037,.0165)]:
                rod(m,f(d-.015)(x,z),f(d)(x,z),r,8 if low else 16)
        if not low:
            strip('crystal',f(.038),[(x,l+.006,u-.003) for x,l,u in guide[1:-1]],3,3)
        # Outer bumper air curtains and adjustable turning vanes.
        guide=[(.559,.234,.439),(.611,.186,.458),(.734,.175,.476),(.786,.228,.48),(.811,.334,.477)]
        strip(K,f(.014),guide,4,5)
        strip(D,f(.02),[(.598,.249,.411),(.661,.217,.438),(.758,.245,.444),(.767,.341,.437)],3,4)
        if h:
            for m,r,d in [(K,.085,.041),(M,.069,.051),(D,.055,.058),('lens',.039,.065)]:
                rod(m,f(d-.052)(.68,.33),f(d)(.68,.33),r,20)
        else:
            for j in range(2):
                z=.283+.083*j
                loft(B,[[f(d)(x,z+l) for l,d in [(-.018,.012),(-.009,.053),(.001,.061),(.012,.058),(.024,.012)]] for x in [.59,.632,.69,.749,.775]])
        path(B,[f(.037)(x,z) for x,z in [(.56,.46),(.631,.475),(.692,.484),(.766,.492),(.807,.493)]],.011)
        # Bonnet scoop and captive fasteners.
        def hood(d):
            return lambda y,x:(s*x,rake(x,y,top(x,y)),top(x,y)+d)
        strip(K,hood(.009),[(-1.543,.352,.433),(-1.474,.324,.516),(-1.34,.351,.567),(-1.063,.381,.581),(-1.042,.418,.539)],3,5)
        for i in range(6):
            y=-1.464+.063*i
            loft(D,[[hood(z)(y+u,x+.008*i) for u,z in [(0,.012),(.012,.024),(.03,.024),(.046,.011)]] for x in [.349,.393,.446,.508]])
        path(K,[hood(.004)(y,x) for y,x in [(F,.499),(F+.095,.515),(-1.665,.558),(-1.455,.604),(-1.22,.634),(-.949,.667),(-.866,.702)]])
        y=F+.243
        path(D,[hood(.008)(y+v,.421) for v in [-.047,0,.049]],.014)
        rod(M,hood(.01)(y,.421),hood(.026)(y,.421),.011,8)
    if h and not low:
        lettering(B,'TOYOTA',lambda x,z:(-x,-1.713+z,top(x,-1.713+z)+.007),0,0,.536,.092)

def tail(c):
    for s in [-1,1]:
        f=lambda d:facade(s,T,d)
        # Liftgate mask and continuous rear lamps.
        p=[(0,.795,.963),(.311,.796,.966),(.44,.772,.959),(.563,.749,.939),(.712,.761,.941),(.813,.854,.92),(.829,.888,.902)]
        strip(B,f(.012),p,3,5)
        strip(K,f(.019),[(.344,.834,.888),(.446,.79,.912),(.54,.768,.92),(.698,.774,.929),(.804,.88,.908)],3,4)
        path('red',[f(.024)(x,z) for x,z in [(.056,.852),(.174,.854),(.318,.855),(.411,.865),(.529,.895),(.616,.896),(.714,.896),(.791,.897),(.733,.841),(.671,.799),(.539,.803),(.464,.823),(.406,.862)]],.012)
        strip('red',f(.026),[(.481,.864,.87),(.553,.86,.874),(.667,.85,.876),(.727,.869,.878)],2,1)
        strip('lens',f(.027),[(.511,.837,.845),(.653,.825,.837),(.702,.839,.842)],3)
        path(K,[f(.005)(x,z) for x,z in [(0,.492),(.248,.49),(.411,.51),(.467,.568),(.499,.703),(.526,.753)]])
        strip(K,f(.011),[(.634,.292,.366),(.686,.252,.397),(.758,.249,.466),(.806,.375,.484)],3,5)
        path('red',[f(.021)(x,z) for x,z in [(.658,.357),(.712,.393),(.762,.439)]],.009)
        strip(R,f(.009),[(.465,.475,.48),(.578,.477,.509),(.713,.51,.547),(.803,.561,.563)],4,2)
        strip(D,f(.017),[(0,.156,.383),(.412,.156,.384),(.491,.157,.358),(.568,.157,.332),(.622,.164,.291),(.751,.163,.225),(.814,.168,.188)],3,7)
        strip(K,f(.025),[(0,.151,.33),(.361,.151,.328),(.489,.151,.278),(.611,.157,.199),(.702,.157,.165)],4,4)
        for x in [.075,.224,.379,.638]:
            y=f(.054)(x,.192)[1]
            row=[(s*x,y+j,z) for j,z in [(-.307,.128),(-.059,.137),(.003,.173),(.002,.209),(-.019,.236),(-.124,.237)]]
            rows=[row,[(x+s*.012,y,z) for x,y,z in row]]
            loft(D,rows,True)
            for r in rows:panel(D,r)
        if not h or s>0:
            x=.509
            y=f(.075)(x,.228)[1]
            loft(M,[[(s*x+r*cos(tau*t),y+d,.234+r*sin(tau*t)) for t in seq(12 if low else 26)[:-1]] for d,r in [(-.114,.063),(-.011,.067),(0,.064),(.002,.057),(-.008,.055)]],True)
            rod(K,(s*x,y-.121,.234),(s*x,y-.009,.234),.056,20)
        if not low:
            if s>0:
                strip(D,f(.013),[(.321,.578,.636),(.427,.578,.636)])
                strip(R,f(.015),[(.321,.578,.636),(.373,.578,.636)])
                lettering(W,'GR',f(.018),.374,.608,.078,.036)
            else:
                lettering(M,'YARIS',facade(1,T,.008),-.377,.615,.149,.031)
            # Reinforcement beads between the tailpipes.
            for i in range(3):
                path(D,[f(.036)(x,.298-.034*i) for x in [0,.113,.228,.353]],.006)
    for m,d,r in [(M,.029,.055),(K,.032,.049)]:
        rod(m,(0,T-.014,.86),(0,T+d,.86),r,24)
    lettering(W,'GR',facade(1,T,.043),0,.866,.062,.03)
    box(B,(0,T+.009,.613),(.525,.028,.157),.013)
    box(W,(0,T+.029,.615),(.472,.015,.113),.007)
    lettering(B,'GR RALLY1' if h else 'GR RALLY2',lambda x,z:(x,T+.04,z),0,.614,.381,.062)
    if not low:
        lettering(K,'TOYOTA',facade(1,T,.008),0,.741,.278,.034)
        tube(R,[(.282,T+.009,.322),(.281,T+.062,.215),(.346,T+.063,.215),(.346,T+.009,.322)],.011,7)

def wing(c):
    # Inverted aerofoils swept forwards towards the endplates.
    w=.837 if h else .746
    b=c.B
    z=H-.046
    def foil(chord,forward,drop,m):
        rows=[]
        for i in seq(14 if low else 42):
            u=2*i-1
            y=b-forward-.092*u**2-.037*u**6
            height=z-drop+.036*u**2
            width=chord*(1-.107*u**2)
            rows.append([(w*u,y-width*(1-v),height+.049*v**2+.048*d) for v,d in
                         [(0,0),(.023,.172),(.087,.26),(.23,.308),(.46,.27),(.732,.136),(.963,.09),(1,.178),(.995,-.076),(.72,-.134),(.41,-.369),(.205,-.381),(.074,-.288),(.01,-.121)]])
        loft(m,rows,True)
        for row in [rows[0],rows[-1]]:panel(m,row)
    foil(.283 if h else .248,.012,0,B)
    if h:foil(.265,.089,.145,D)
    # Two tapered brackets tie the racing wing to the carbon hatch flange.
    for s in [-1,1]:
        if h:
            shape=[(-.516,-.099),(-.429,.034),(-.333,.071),(-.203,.089),(-.129,.078),(-.101,.055),(-.093,.01),(-.097,-.177),(-.119,-.202),(-.211,-.218),(-.333,-.208)]
        else:
            shape=[(-.509,-.099),(-.422,.012),(-.358,.046),(-.217,.087),(-.147,.082),(-.129,.065),(-.135,.021),(-.163,-.078),(-.2,-.127),(-.241,-.141),(-.311,-.139)]
        rows=[[(s*x,b+y,z+d) for y,d in shape] for x in [w-.015,w+.004]]
        loft(B,rows,True)
        for row in rows:panel(B,row)
        if not low:
            tube(D,rows[1],.004,5,True)
            for t in [-.19,-.298]:
                rod(M,(s*w,b+t,z+.028),(s*(w+.009),b+t,z+.028),.005,6)
        # Canted swan-neck profile and lateral brace.
        shape=[(-.604,-.142),(-.416,.005),(-.353,.022),(-.139,.03),(-.171,-.014),(-.321,-.032),(-.42,-.217)]
        rows=[[(s*x,b+y,z+d) for y,d in shape] for x in [.479,.505]]
        loft(D,rows,True)
        for row in rows:panel(D,row)
        loft(B,[[(s*x,b+y+dy,z+dz) for dy,dz in [(-.034,-.163),(-.019,-.127),(.014,-.112),(.043,-.142),(.031,-.163)]] for x,y in [(.478,-.479),(.586,-.409),(w,-.318)]],True)
        if h:
            loft(D,[[(s*x,b+y,z+d) for y,d in [(-.368,-.164),(-.311,.003),(-.197,.025),(-.234,-.101)]] for x in [.278,.291]],True)
    # Raised hatch fairing and third brake light.
    loft(B,[[(x,y,z-.037*(x/.598)**2) for y,z in [(1.121,H-.04),(1.19,H-.032),(1.297,H-.037),(1.36,H-.055),(1.352,H-.09),(1.23,H-.136)]] for x in [1.19*(t-.5) for t in seq(18)]],True)
    path('red',[(x,1.361,H-.071-.037*(x/.598)**2) for x in [-.22,0,.22]],.009)
