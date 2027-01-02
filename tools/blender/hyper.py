"""Body studies for five mid-engine cars, in metres. Horizontal axis y runs nose to tail."""
from copy import copy
from math import cos, sin, pi, sqrt
import kit as k
from kit import seq, loft, panel, tube, ell, box, rod, top, side, mix
from trim import badge

# Paint, wheel, glass header intersections and deck heights. Stations are
# interpolated independently of the actual wheelbase used for the openings.
FORM = {
    'chiron': ('#1967df','#e5e2d9',(-1.03,.76,-.23,.592,.51,.579,1.51,.69),(.63,.672,.793,.904,.86,.796,.95,.88,.822)),
    'jesko': ('#efede9','#323438',(-1.20,.74,-.238,.548,.425,.522,1.25,.61),(.344,.412,.64,.825,.786,.718,.895,.84,.723)),
    'laferrari': ('#cb090c','#bec5ca',(-1.11,.685,-.18,.514,.4,.504,1.24,.557),(.386,.455,.686,.852,.764,.711,.908,.818,.741)),
    'p1': ('#ff7504','#353840',(-1.19,.714,-.232,.51,.322,.49,1.3,.608),(.473,.519,.673,.859,.798,.723,.931,.803,.732)),
    'spyder918': ('#b2bcc6','#4c4d50',(-1.17,.747,-.282,.565,.353,.541,1.058,.666),(.435,.494,.623,.882,.768,.715,.866,.804,.786))
}
LIME='#a7ea39'

def deck(x,y,h=.008):
    return x,y,top(x,y)+h

def swage(y0,y1,width,mat):
    loft(mat,[[deck(x*width,y) for x in [-1,0,1]] for y in [mix(y0,y1,t) for t in seq(10 if k.low else 20)]])

def hull(c):
    paint,rims,cab,p = FORM[c.id]
    k.paint(paint)
    k.rims(rims)
    k.colors['dark']='#16191f'
    k.colors['glass']='#263846'
    (front,lip,hood,arch,shoulder,waist,hip,back,end)=p
    wf=.817 if c.id=='chiron' else .735 if c.id=='laferrari' else .777
    belt={'chiron':.955,'jesko':.883,'laferrari':.846,'p1':.848,'spyder918':.91}[c.id]
    a=c.A
    crown=max(arch,.145+2*c.R)
    P=[(c.F,wf,lip,front),(c.F+.057,wf+.068,lip+.035,front+.025),
       (mix(c.F,-a,.33),.923,mix(lip,crown,.39),mix(front,hood,.4)),
       (-a-.29,.98,crown-.073,hood-.074),(-a,1,crown,hood),
       (-a+.18,.993,crown-.014,hood+.028),(-a+.41,.944,shoulder,waist+.018),
       (-.41,belt+.019,waist+.032,waist+.03),(.03,belt,waist,waist+.041),
       (.46,belt+.047,waist+.043,waist+.06),(.87,.965,hip-.058,back+.014),
       (a-.153,1,hip-.013,back+.031),(a+.07,.997,hip,back+.025),
       (a+.311,.986,hip-.03,back), (c.B-.165,.959,end+.061,end+.05),
       (c.B-.045,.921,end+.016,end+.024),(c.B,.875,end-.006,end)]
    f,wf,rf,wr,rr,wb,r,wt=cab
    k.shell(c,P,[(f,wf,waist), (rf,wr,c.H-.017), (rr,wb,c.H-.023), (r,wt,back)])
    # Two-tone cladding. Split rear quarters along the seam of the Bugatti arc.
    for i,(mat,pts,faces,sm) in enumerate(list(k.groups['Body'])):
        if mat!='paint': continue
        if c.id=='chiron':
            rear=[];fore=[]
            for face in faces:
                x,y,z=[sum(pts[idx][axis] for idx in face)/len(face) for axis in range(3)]
                is_rear = y > .026 + .865*sqrt(max(0,1-((z-.659)/.517)**2))
                (rear if is_rear or z>1.08 else fore).append(face)
            if rear:
                k.groups['Body'][i]=('paint',pts,fore,sm)
                k.groups['Body'].append(('#10172a',list(pts),rear,sm))
        elif min(z for _,_,z in pts)>c.H-.116:
            k.groups['Body'][i]=('dark',pts,faces,sm)

def opening(c,ring,rear=True,mat='dark',depth=.024,inside='gap'):
    """Rolled carbon lip surrounding a recessed aperture."""
    d=1 if rear else -1
    base=c.B if rear else c.F
    u=sum(x for x,z in ring)/len(ring)
    v=sum(z for x,z in ring)/len(ring)
    def row(t,h):
        return [(mix(u,x,t),base+d*h,mix(v,z,t)) for x,z in ring]
    loft(mat,[row(1,.003),row(.978,depth),row(.905,depth+.002),row(.865,.011)],True)
    panel(inside,row(.87,.012))

def port(c,x,z,rx,rz,smoke=False):
    n=12 if c.low else 24
    def rim(r,d):
        return [(x+rx*r*cos(2*pi*i/n),c.B+d,z+rz*r*sin(2*pi*i/n)) for i in range(n)]
    loft('dark' if smoke else 'steel',[rim(1,.016),rim(1,.052),rim(.95,.074),rim(.86,.075),rim(.83,.059)],True)
    loft('gap',[rim(.83,.059),rim(.83,.023)],True)
    panel('gap',rim(.85,.025))

def splitter(c):
    # Variable rake through the leading air dam.
    for sign in (-1,1):
        stations=[(0,-.056,.123),(.335,-.066,.118),(.665,-.074,.109),
                  (.809,-.043,.116),(.922,.103,.135),(.957,.281,.147)]
        loft('dark',[[(sign*x,c.F+y+d,z+h) for d,h in [(.135,0),(0,0),(.002,.038),(.124,.042),(.135,0)]] for x,y,z in stations])
        if c.id=='jesko':
            tube(LIME,[(sign*x,c.F+y-.002,z+.028) for x,y,z in stations],.006)
        running=[(-.88,.859),(-.76,.916),(-.33,.946),(.12,.953),(.61,.956),(.85,.982)]
        loft('dark',[[(sign*(w*c.W+dx),y,z) for dx,z in [(-.185,.116),(-.006,.117),(.005,.16),(-.052,.201),(-.188,.145)]] for y,w in running])
        if c.id in ('p1','jesko','laferrari'):
            tube(LIME if c.id=='jesko' else 'paint',[(sign*w*c.W,y,.157+.018*cos(3*y)) for y,w in running],.012)
        # Carbon rear undertray with individual venturi walls.
        outline=[(0,.246),(.27,.262),(.53,.284),(.718,.306),(.848,.337),(.87,.267),(.762,.161),(.41,.118),(0,.116)]
        opening(c,[(sign*x,z) for x,z in outline],depth=.037)
        for x in [.132,.322,.507,.692,.807]:
            h=.228+x*.086
            offset=.014-.055*x*x
            edge=[(c.B-.342,.122),(c.B+offset,.097),(c.B+.046,h),(c.B-.212,h)]
            sides=[[(sign*x+d,y,z) for y,z in edge] for d in [-.008,.008]]
            loft('dark',sides,True)
            for face in sides:panel('dark',face)
        if not c.low:
            tube('red',[(sign*x,c.B+.033,z) for x,z in [(.681,.312),(.764,.33),(.836,.36)]],.008)

def marker(c,text,z):
    box('dark',(0,c.B+.035,z),(.422,.035,.122),.012)
    box('steel',(0,c.B+.056,z),(.397,.009,.094))
    badge(text,c.B+.064,z,.318,.058)
    for x in (-.184,.184):
        box('gap',(x,c.B+.064,z),(.009,.004,.009))

def vent(s,stations,trim='paint',cap='gap'):
    # A side scoop follows the interpolated waist of the actual car.
    def pt(y,z,d=.008):
        return s*(side(y,z)+d),y,z
    loft(cap,[[pt(y,mix(lo,hi,t)) for t in [0,.24,.74,1]] for y,lo,hi in stations])
    tube(trim,[pt(y,hi,.018) for y,lo,hi in stations],.018)
    tube('dark',[pt(y,lo,.013) for y,lo,hi in stations],.009)
    if not k.low:
        tube('dark',[pt(y,mix(lo,hi,.78),.017) for y,lo,hi in stations],.011)

def seam(s,stations):
    if not k.low:
        tube('gap',[(s*(side(y,z)+.004),y,z) for y,z in stations],.0035,5)

def headlamp(c,s,pairs,rows=1):
    # Project the blade housing onto the fender crown.
    def point(item,u,d=.015):
        y,x,w=item
        return deck(s*(x+u*w),y,d)
    loft('gap',[[point(a,u) for u in [-1,-.75,-.43,0,.43,.75,1]] for a in pairs])
    tube('lens',[point(a,.78,.029) for a in pairs],.011)
    if c.id=='p1':
        tube('lens',[point(a,-.8,.031) for a in pairs[:-2]],.009)
    for i in range(rows):
        y,x,w=pairs[1+i]
        z=top(x,y)
        ell('steel',(s*x,y,z+.025),(w*.62,.048,.024),(.43,0,0),12)
        ell('lens',(s*x,y-.012,z+.038),(w*.46,.042,.021),(.43,0,0),12)
    if not c.low:
        loft('crystal',[[point(a,u,.034+(1-u*u)*.017) for u in [-1,-.5,0,.5,1]] for a in pairs])

def wing(c,height,width,rear,attack):
    for s in [-1,1]:
        x=s*(.235 if attack else .478)
        base=top(x,rear-.24)
        if attack:
            tube('dark',[(x,rear-.36,base),(x,rear-.41,base+.114),(x,rear-.32,height+.041),(x,rear-.08,height+.071),(x,rear+.012,height+.032)],.029)
            box('dark',(s*width,rear,height+.015),(.024,.395,.172),.01,(-.18,0,0))
            box(LIME,(s*(width+.013),rear,height+.025),(.004,.352,.02),rot=(.07,0,0))
        else:
            box('dark',(x,rear-.087,(base+height)*.5),(.023,.125,height-base+.1),.01,(-.245,0,0))
    rows=[]
    for t in seq(12 if c.low else 24):
        u=t*2-1
        y=rear-.174*u*u
        h=height+.083*abs(u)**2.6
        rows.append([(u*width,y+d,h+z) for d,z in [(-.163,.001),(-.139,.017),(.027,.02),(.129,.037),(.153,.048),(.144,.021),(-.107,-.018),(-.163,.001)]])
    loft('dark',rows)
    tube(LIME if attack else 'paint',[p[4] for p in rows],.008)

def cover(c,x,y,b,w):
    # Engine bay vents with individual louvres running down the rear clamshell.
    def slat(y,d):
        return [deck(x+w*u,y,d) for u in [-1,-.5,0,.5,1]]
    loft('gap',[slat(mix(y,b,t),.009) for t in seq(12)])
    for t in seq(8 if c.low else 12)[1:-1]:
        v=mix(y,b,t)
        loft('dark',[slat(v-.016,.012),slat(v+.012,.03),slat(v+.016,.01)])

def chiron(c):
    f,b=c.F,c.B
    k.colors['paint']='#1384e9'
    k.colors['rim']='#a2acb6'
    k.colors['brake']='#1576be'
    # Round the horseshoe crown, tapering into the lower splitter.
    ring=[(-.143,.152),(-.183,.267),(-.195,.396)]
    ring += [(-.195*cos(t*pi),.396+.221*sin(t*pi)) for t in seq(18)[1:]]
    ring += [(.183,.267),(.143,.152)]
    opening(c,ring,False,'steel',.075)
    if not c.low:
        for j in range(23):
            x=(j-11)*.014
            h=.385+.181*sqrt(max(0,1-(x/.166)**2))
            rod('dark',(x,f-.024,.181),(x,f-.024,h),.0025,4)
        for i in range(21):
            z=.202+.017*i
            r=min(.161,.137+.18*(z-.202)) if z<.387 else .16*sqrt(1-((z-.387)/.185)**2)
            rod('dark',(-r,f-.023,z),(r,f-.023,z),.002,4)
    ell('steel',(0,f-.067,.521),(.060,.013,.032))
    ell('#a21117',(0,f-.077,.521),(.056,.010,.027))
    if not c.low:
        badge('BUGATTI',f-.088,.521,-.082,.012,'steel')
    # Chin, centre keel and two ribbed radiator inlets.
    tube('paint',[deck(0,mix(f+.009,-1.055,t),.006) for t in seq(22)],.009)
    for s in (-1,1):
        opening(c,[(s*x,z) for x,z in [
            (.243,.356),(.304,.376),(.675,.379),(.752,.366),(.794,.326),(.819,.229),
            (.804,.195),(.715,.182),(.309,.165),(.264,.187)]],False,'dark',.018)
        # Follow the nose curvature with a strip so the body cannot break
        # through a large triangulated fan near the outer air duct.
        loft('gap',[[(s*x,f-.018,z) for z in (lo,hi)] for x,lo,hi in [
            (.273,.205,.336),(.325,.182,.353),(.443,.186,.354),(.556,.189,.356),
            (.672,.193,.353),(.728,.199,.344),(.784,.228,.306)]])
        for j in range(6 if not c.low else 2):
            z=.204+j*(.027 if not c.low else .093)
            rod('dark',(s*.291,f-.025,z),(s*.764,f-.025,z+.014),.004,4)
        tube('paint',[(s*x,f-.027,z) for x,z in [(.25,.39),(.389,.407),(.576,.418),(.74,.419),(.803,.41)]],.009)
        # Four inset square optics under a single swept, smoked cover.
        lens=[(.312,.586),(.448,.605),(.637,.629),(.763,.646),(.80,.639),(.803,.613),
              (.784,.552),(.748,.532),(.645,.512),(.426,.496),(.379,.509)]
        def face(x,z,depth):
            return (s*x,f-depth,z)
        opening(c,[(s*x,z) for x,z in lens],False,'gap',.023)
        for i in range(4):
            x=.422+.091*i
            z=.549+.012*i
            box('dark',face(x,z,.028),(.085,.014,.066),.005)
            for t in (-1,1):
                box('lens',face(x+t*.034,z,.039),(.006,.008,.044))
            box('lens',face(x,z-.024,.038),(.068,.008,.005))
            if not c.low:
                ell('steel',face(x,z,.034),(.025,.008,.020),n=10)
                ell('glass',face(x,z,.040),(.021,.009,.017),n=10)
        panel('crystal',[face(x,z,.052) for x,z in lens])
        # Painted brow above the optic blends back into the front arch.
        loft('paint',[[face(x,z,.056),face(x,z+.015,.021),deck(x*s,f+.041,.003)] for x,z in lens[:5]])
        tube('gap',[deck(s*mix(.317,.598,t),mix(f+.006,-1.04,t),.002) for t in seq(18)],.0025)
        # Flowing C-line and an intake recessed within the two-tone division.
        arc=[(-.84,.173),(-.53,.155),(-.165,.148),(.112,.159),(.359,.201),(.581,.287),
             (.727,.372),(.817,.464),(.874,.554),(.895,.652),(.871,.754),(.804,.866),
             (.722,.952),(.624,1.023),(.506,1.093),(.36,1.128),(.152,1.146),(-.118,1.141)]
        tube('steel',[(s*(side(y,z)+.014-1.035*max(0,z-.797)),y,z) for y,z in arc],.017,8)
        vent(s,[(.38,.238,.25),(.52,.297,.465),(.65,.366,.639),(.761,.455,.761),
                (.82,.543,.759),(.853,.615,.728),(.861,.657,.688)],'#10172a')
        seam(s,[(-.713,.77),(-.82,.56),(-.734,.22),(-.282,.19),(.23,.203),(.381,.275),(.492,.575),(.516,.781)])
        box('paint',(s*(side(.33,.725)+.014),.33,.725),(.029,.155,.031),.014)
        cover(c,s*.423,1.51,b-.23,.166)
        # Wide black perforated rear valance, floating lamp and rounded pockets.
        opening(c,[(s*x,z) for x,z in [(0,.33),(.57,.321),(.778,.305),(.848,.373),(.875,.498),
                                       (.873,.647),(.849,.733),(.788,.762),(.484,.749),(0,.731)]],mat='#10172a')
        if not c.low:
            for j in range(13):
                z=.369+j*.026
                rod('dark',(s*.011,b+.016,z),(s*(.772+.045*sin(j*pi/12)),b+.016,z),.0036,4)
        rail=[(s*x,b+.046,z) for x,z in [(0,.608),(.27,.61),(.56,.611),(.745,.613),(.797,.611),(.814,.608)]]
        tube('dark',rail,.033,8)
        tube('red',[(x,y+.029,z) for x,y,z in rail],.012,8)
        tube('red',[(x,y+.027,z+.015) for x,y,z in rail[2:]],.008,6)
        tube('gap',[(s*x,b+.016,z) for x,z in [(.008,.79),(.418,.791),(.781,.783)]],.006)
        # Each satin trapezoid surrounds two dark internal tailpipes.
        opening(c,[(s*x,z) for x,z in [(.006,.287),(.265,.29),(.298,.261),(.251,.147),(.066,.134),(.018,.16)]],
                mat='steel',depth=.057)
        for x in (.082,.194):
            port(c,s*x,.218,.049,.042,True)
    tube('#10172a',[deck(0,mix(1.46,b,t),.012) for t in seq(16)],.012)
    # Raised deck blade and the slender joint between the two rear grilles.
    tube('gap',[(x,b+.006,.801-.023*(x/.734)**4) for x in [i*.061 for i in range(-12,13)]],.005)
    marker(c,'CHIRON',.431)
    badge('EB',b+.080,.672,.101,.058,'steel')

def jesko(c):
    f,b=c.F,c.B
    swage(f+.036,-1.208,.072,'dark')
    swage(f+.036,-1.208,.021,LIME)
    opening(c,[(-.382,.179),(-.318,.295),(.318,.295),(.382,.179)],False)
    for s in (-1,1):
        opening(c,[(s*x,z) for x,z in [(.382,.353),(.786,.385),(.773,.221),(.557,.169),(.415,.213)]],False)
        headlamp(c,s,[(f+.109,.544,.016),(f+.19,.608,.077),(f+.285,.681,.092),(f+.394,.757,.063),(f+.509,.806,.008)],2)
        for j in range(3):
            tube('dark',[deck(s*(.723+t*.196),-c.A-.118+j*.091+.043*t,.019) for t in seq(5)],.017)
        loft('gap',[[deck(s*(.171+t*.232),y) for t in seq(4)] for y in [f+.42,f+.49,f+.58,f+.65]])
        seam(s,[(-.736,.665),(-.762,.367),(-.69,.211),(-.18,.21),(.273,.275),(.56,.686)])
        vent(s,[(-.4,.212,.222),(-.168,.222,.275),(.19,.254,.413),(.45,.268,.645),(.671,.302,.714),(.846,.426,.718),(.913,.59,.643)],'dark')
        tube(LIME,[(s*(side(y,z)+.026),y,z) for y,z in [(-.17,.233),(.368,.275),(.601,.303),(.792,.406)]],.009)
        cover(c,s*.418,1.274,b-.312,.132)
        opening(c,[(s*x,z) for x,z in [(.086,.315),(.542,.291),(.745,.371),(.854,.581),(.812,.676),(.542,.619),(.237,.576)]])
        ring=[(s*x,b+.042,z) for x,z in [(.404,.534),(.478,.57),(.66,.593),(.813,.622),(.797,.559),(.681,.542),(.513,.518)]]
        tube('red',ring,.011,7,True)
        for j in range(3):
            tube('dark',[(s*x,b+.022,.345+j*.05+(x-.21)*.15) for x in (.249,.361,.595,.731)],.007)
        tube(LIME,[(s*x,b+.044,z) for x,z in [(.35,.253),(.578,.282),(.764,.344),(.837,.448)]],.008)
    # Roof snorkel and central fin run into a suspended attack wing.
    ell('dark',(0,.197,c.H-.026),(.131,.322,.075),n=18)
    ell('gap',(0,-.017,c.H+.006),(.107,.102,.041),n=14)
    loft('dark',[[(s*.022,.23,c.H+.037),(s*.018,.964,1.067),(s*.012,b-.267,1.116),(s*.012,b-.208,.799),(s*.014,1.02,.846)] for s in (-1,1)],True)
    for s in (-1,1):
        panel('dark',[(s*.018,.32,c.H),(s*.02,1.045,1.06),(s*.014,b-.27,1.11),(s*.014,b-.226,.796),(s*.022,1.015,.856)])
    wing(c,c.H-.044,.937,b-.153,True)
    port(c,0,.283,.178,.092)
    marker(c,'JESKO',.465)
    badge('JESKO',b+.041,.641,.276,.032,'dark')

def laferrari(c):
    f,b=c.F,c.B
    for s in (-1,1):
        opening(c,[(s*x,z) for x,z in [(.023,.15),(.161,.292),(.414,.386),(.708,.387),(.762,.225),(.538,.173)]],False)
        tube('paint',[(s*.016,f-.025,.142),(s*.103,f-.04,.231),(s*.323,f-.013,.35)],.019)
        headlamp(c,s,[(f+.105,.562,.014),(f+.243,.679,.082),(f+.354,.734,.098),
                    (f+.477,.765,.068),(f+.612,.797,.041),(-c.A+.119,.834,.028),(-c.A+.282,.848,.008)])
        for j in range(5):
            y=-c.A-.273+j*.084
            x=.802+.012*j
            ell('lens',deck(s*x,y,.028),(.015,.023,.009),n=8)
        loft('gap',[[deck(s*x,y) for x in [lo,(lo+hi)/2,hi]] for y,lo,hi in
              [(f+.566,.067,.36),(f+.669,.081,.329),(f+.771,.098,.243),(f+.826,.108,.114)]])
        tube('paint',[deck(s*mix(.145,.501,t),mix(f+.008,-1.105,t),.008) for t in seq(16)],.013)
        vent(s,[(-.372,.227,.236),(.052,.229,.306),(.331,.254,.446),(.541,.273,.614),
             (.771,.347,.703),(.917,.544,.683)],'paint')
        seam(s,[(-.732,.677),(-.864,.319),(-.72,.204),(.197,.205),(.402,.35),(.47,.678)])
        tube('paint',[(s*side(y,z),y,z) for y,z in [(-.345,.351),(.13,.451),(.571,.648),(.757,.74)]],.024)
        # Flying buttresses flanking a black engine canopy.
        tube('paint',[(s*.488,.343,c.H-.087),(s*.553,.623,1.038),(s*.621,1.119,.943),(s*.672,1.644,.859)],.039,10)
        cover(c,s*.41,1.248,b-.26,.137)
        opening(c,[(s*x,z) for x,z in [(.215,.424),(.53,.407),(.789,.397),(.829,.557),(.735,.654),(.493,.62),(.347,.597)]])
        for i in range(4):
            rod('dark',(s*.31,b+.024,.442+i*.036),(s*.75,b+.024,.464+i*.03),.005,6)
        x=s*.674
        z=.614
        def ring(radius,d):
            n=18 if c.low else 32
            return [(x+radius*cos(2*pi*i/n),b+d,z+radius*sin(2*pi*i/n)) for i in range(n)]
        loft('dark',[ring(.117,.017),ring(.11,.052),ring(.099,.06)],True)
        loft('red',[ring(.099,.058),ring(.091,.073),ring(.064,.071),ring(.058,.057)],True)
        panel('gap',ring(.06,.056))
        loft('red',[ring(.04,.058),ring(.031,.064),ring(.001,.064)],True)
        for x in [.53,.675]:
            port(c,s*x,.316,.065,.064)
    swage(1.238,b-.157,.259,'glass')
    box('dark',(0,b-.022,.739),(1.59,.151,.045),.018)
    box('red',(0,b+.056,.735),(.473,.016,.018))
    marker(c,'LA FERRARI',.487)
    box('red',(0,b+.046,.223),(.18,.025,.051),.009)

def p1(c):
    f,b=c.F,c.B
    ell('dark',(0,.188,c.H-.027),(.128,.308,.07),n=18)
    ell('gap',(0,-.051,c.H),(.106,.061,.032),n=12)
    opening(c,[(-.437,.167),(-.378,.289),(-.112,.335),(0,.332),(.112,.335),(.378,.289),(.437,.167)],False)
    for s in (-1,1):
        opening(c,[(s*x,z) for x,z in [(.413,.329),(.646,.457),(.765,.435),(.808,.278),(.662,.208),(.472,.216)]],False)
        headlamp(c,s,[(f+.064,.443,.012),(f+.168,.563,.091),(f+.26,.632,.125),
                   (f+.342,.707,.132),(f+.389,.773,.086),(f+.48,.842,.012)],2)
        # Raised blades over the recessed channels on the bonnet.
        hood=[(f+.48,.221,.401),(f+.523,.211,.422),(f+.599,.203,.44),(f+.71,.218,.436),(-1.31,.291,.389)]
        loft('gap',[[deck(s*x,y) for x in [lo,(lo+hi)/2,hi]] for y,lo,hi in hood])
        tube('dark',[deck(s*hi,y,.022) for y,lo,hi in hood],.015)
        vent(s,[(-.657,.514,.555),(-.392,.413,.641),(-.116,.298,.672),(.182,.22,.689),(.48,.219,.681),(.719,.25,.67),(.847,.342,.669),(.945,.624,.689)],'dark')
        # Disappearing scallop under the signature dihedral door.
        tube('paint',[(s*(side(y,z)+.038),y,z) for y,z in [(-.702,.568),(-.415,.465),(-.118,.37),(.158,.314),(.377,.356),(.551,.498),(.676,.675)]],.029,9)
        seam(s,[(-.711,.681),(-.777,.464),(-.526,.241),(-.408,.195),(.369,.211),(.684,.557)])
        cover(c,s*.362,1.284,b-.229,.192)
        opening(c,[(s*x,z) for x,z in [(.017,.354),(.345,.315),(.674,.331),(.826,.481),(.877,.685),(.806,.705),(.595,.648),(.352,.651),(.013,.684)]])
        if not c.low:
            for j in range(6):
                tube('dark',[(s*x,b+.016,.372+j*.042+.149*max(0,x-.41)) for x in (.193,.41,.738,.784)],.005,5)
        # Thin recurved lamp floating over the open rear mesh.
        arc=[(.192,.588),(.382,.611),(.557,.636),(.723,.681),(.796,.685),(.837,.664),(.845,.618),(.818,.544),(.781,.477),(.712,.421),(.636,.398),(.591,.407)]
        tube('dark',[(s*x,b+.035,z) for x,z in arc],.027)
        tube('red',[(s*x,b+.061,z) for x,z in arc],.012)
        tube('paint',[(s*x,b+.039,z) for x,z in [(.257,.299),(.57,.313),(.74,.36),(.832,.438),(.866,.549)]],.019)
    wing(c,.869,.803,b-.141,False)
    opening(c,[(-.149,.55),(-.106,.649),(.106,.649),(.149,.55),(.125,.489),(-.125,.489)],True,'steel',.07)
    marker(c,'P1',.374)

def spyder918(c):
    f,b=c.F,c.B
    k.colors['brake']=LIME
    opening(c,[(-.311,.321),(-.246,.186),(.246,.186),(.311,.321)],False)
    for s in (-1,1):
        opening(c,[(s*x,z) for x,z in [(.321,.393),(.627,.471),(.766,.43),(.792,.245),(.705,.197),(.344,.203)]],False)
        for j in range(3):
            rod('dark',(s*.367,f-.023,.224+j*.059),(s*.721,f-.023,.245+j*.067),.012)
        tube('lens',[(s*.402,f-.036,.352),(s*.576,f-.036,.377),(s*.683,f-.036,.396)],.009)
        headlamp(c,s,[(f+.146,.694,.019),(f+.251,.713,.121),(f+.394,.732,.136),(f+.503,.755,.093),(f+.55,.771,.023)])
        for y in (f+.276,f+.389):
            for x in (.682,.786):
                ell('lens',deck(s*x,y,.041),(.021,.025,.012),n=10)
        tube('gap',[deck(s*mix(.372,.521,t),mix(f+.087,-1.199,t)) for t in seq(14)],.003)
        seam(s,[(-.897,.682),(-.847,.283),(-.737,.197),(.245,.198),(.428,.263),(.556,.668)])
        vent(s,[(.069,.25,.263),(.268,.239,.304),(.479,.221,.441),(.626,.215,.589),(.805,.29,.687),(.906,.531,.657)],'paint')
        # Twin humps behind the removable roof and pair of top-exit pipes.
        ell('paint',(s*.41,.84,.965),(.215,.532,.12),(-.203,0,0),22)
        cover(c,s*.411,1.312,b-.176,.204)
        x=s*.405
        y=1.305
        h=top(x,y)+.044
        ell('dark',(x,y,h),(.146,.199,.042),(-.155,0,0),16)
        rod('steel',(x,y-.037,h),(x,y+.055,h+.102),.092,20)
        rod('gap',(x,y+.048,h+.095),(x,y+.06,h+.108),.077,20)
        opening(c,[(s*x,z) for x,z in [(.211,.419),(.36,.387),(.775,.355),(.833,.556),(.63,.545),(.42,.505)]])
        for i in range(3):
            rod('dark',(s*.397,b+.028,.41+.029*i),(s*.749,b+.028,.408+.041*i),.007)
        # Wrapped twin red blades with a bright white reversing insert.
        rim=[(.33,.622),(.438,.676),(.792,.705),(.866,.686),(.834,.61),(.497,.587),(.371,.592)]
        opening(c,[(s*x,z) for x,z in rim],True,'red',.04)
        rod('red',(s*.429,b+.046,.628),(s*.785,b+.048,.662),.012)
        rod('lens',(s*.471,b+.049,.615),(s*.621,b+.049,.627),.006)
        tube('dark',[(s*x,b+.026,z) for x,z in [(.02,.759),(.44,.762),(.81,.758)]],.011)
    swage(1.064,b-.194,.134,'dark')
    box('paint',(0,b-.11,.811),(1.412,.235,.048),.021)
    marker(c,'918',.408)
    badge('PORSCHE',b+.039,.602,.42,.037,'dark')
    badge('918',b+.039,.538,.166,.049,LIME)

def build(c):
    car=copy(c)
    car.F+=.078
    car.B-=.079
    hull(car)
    splitter(car)
    {'chiron':chiron,'jesko':jesko,'laferrari':laferrari,'p1':p1,'spyder918':spyder918}[car.id](car)
    # Remove empty scraps from the two-tone split.
    k.groups['Body']=[part for part in k.groups['Body'] if part[2]]
