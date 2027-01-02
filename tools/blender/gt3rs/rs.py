"""992 GT3 RS body study, in metres. Section heights and trim estimated from studio photos."""
from math import sin, cos, pi
from copy import copy
from kit import *
import kit

# A common group of small lofts, cut to follow the underlying body surface.
def slice_x(mat, x1, x2, yz):
    rows = [[(x,y,z) for y,z in yz] for x in (x1,x2)]
    loft(mat,rows,True)
    for row in rows:
        panel(mat,row)


def sticker(mat, chain, point):
    for left,right in zip(chain,chain[1:]):
        # Keep each segment flat enough for its host surface.
        loft(mat,[[point(y,a),point(y,b)] for y,a,b in (left,right)])


def wing():
    # Lower fixed element, dark leading edge and separate DRS flap.
    for mat,section in [
        ('dark',[(1.839,1.180),(1.854,1.199),(1.905,1.202),(2.047,1.200),
                 (2.112,1.199),(2.11,1.19),(1.987,1.162),(1.909,1.156),(1.852,1.166)]),
        ('gap',[(2.042,1.23),(2.065,1.245),(2.134,1.246),(2.26,1.263),
                (2.26,1.252),(2.139,1.223),(2.067,1.217)])]:
        loft(mat,[[(x,y,z+.013*(x/.927)**4) for y,z in section]
            for x in [-.93,-.86,-.72,-.44,0,.44,.72,.86,.93]],True)
    for s in [-1,1]:
        slice_x('dark',s*.922,s*.944,[
            (1.734,1.092),(1.751,1.138),(1.817,1.223),(1.881,1.273),
            (1.957,1.299),(2.204,1.321),(2.28,1.319),(2.286,1.289),
            (2.268,1.254),(2.181,1.188),(2.06,1.135),(1.87,1.107)])
        for x in [.313,.331]:
            rod('disc',(s*x,1.709,1.205),(s*x,1.863,1.199),.01,8)
        for y,z in [(1.919,1.19),(2.163,1.249)]:
            rod('steel',(s*.943,y,z),(s*.946,y,z),.006,8)
        # Swan neck and slim secondary strut. The first support bridges both elements.
        slice_x('dark',s*.31,s*.343,[
            (1.506,.934),(1.614,1.128),(1.689,1.244),(1.729,1.276),
            (1.779,1.288),(1.947,1.290),(2.093,1.273),(2.101,1.238),
            (2.042,1.239),(2.001,1.25),(1.98,1.201),(1.915,1.201),
            (1.916,1.254),(1.787,1.249),(1.759,1.222),(1.69,.89)])
        slice_x('dark',s*.315,s*.336,[(1.713,1.138),(1.748,1.168),(1.874,.876),(1.834,.88)])
        box('gap',(s*.327,1.696,.956),(.091,.454,.035),.009,(-.22,0,0))
        box('red',(s*.328,2.117,1.22),(.102,.023,.015))
        if not kit.low:
            for y,z in [(1.945,1.185),(2.084,1.246)]:
                rod('steel',(s*.312,y,z),(s*.348,y,z),.009,8)
            tube('red',[(s*x,2.26,1.258+.013*(x/.927)**4) for x in [.0,.20,.44,.72,.87,.92]],.0025,5)
    # Small upturned lip on the engine cover.
    rows=[]
    for i in range(-9,10):
        t=i/9
        y=2.088-.06*t*t
        h=.936-.072*t*t
        rows.append([(.548*t,y+dy,z) for dy,z in [(-.13,h-.11),(-.09,h-.032),
            (.032,h),(.048,h-.001),(.02,h-.082),(-.01,h-.123)]])
    loft('paint',rows,True)
    panel('paint',rows[0])
    panel('paint',rows[-1])


def lamps(s):
    # Each lens is inset in the individual fender, tangent to the local body.
    def project(u,v,h):
        y=-1.827+v
        x=.676+.063*v+u
        return (s*x,y,top(x,y)+h)
    n=16 if kit.low else 40
    def oval(a,b,z):
        return [project(.134*a*cos(i*tau/n),.175*b*sin(i*tau/n),z) for i in range(n)]
    loft('dark',[oval(1.07,1.06,-.004),oval(1.06,1.05,.008),oval(1,1,.016)],True)
    loft('gap',[oval(1,1,.016),oval(.81,.81,.02),oval(.48,.48,.022),oval(.015,.015,.022)],True)
    loft('steel',[oval(.956,.954,.017),oval(.936,.934,.018)],True)
    # Projector, four DRL signatures and tinted domed cover.
    for i in (-1,1):
        for j in (-1,1):
            u,v=i*.059,j*.067
            if not kit.low:
                ell('disc',project(u,v,.026),(.026,.032,.013),(.49,0,0),12)
            ell('lens',project(u,v,.039),(.018,.02,.006),(.49,0,0),10)
    ell('dark',project(0,0,.029),(.042,.051,.026),(.47,0,0),10)
    ell('steel',project(0,-.01,.047),(.029,.03,.013),(.47,0,0),10)
    if not kit.low:
        ell('glass',project(0,-.014,.052),(.025,.028,.012),(.47,0,0),14)
        loft('lens',[oval(.902,.911,.022),oval(.883,.892,.024)],True)
    if kit.low:
        loft('crystal',[oval(1,1,.016),oval(.7,.7,.059),oval(.005,.005,.073)],True)
        return
    loft('crystal',[oval(a,a,h) for a,h in [(1,.016),(.8,.048),(.53,.061),(.15,.065),(.001,.065)]],True)


def bonnet(s):
    def p(x,y,h=.003):
        return (s*x,y,top(x,y)+h)
    tube('gap',[p(x,y) for x,y in [(0,-2.096),(.16,-2.094),(.329,-2.081),(.393,-2.07),
        (.414,-2.052),(.434,-1.96),(.47,-1.81),(.49,-1.685),(.522,-1.53),
        (.561,-1.395),(.606,-1.27),(.635,-1.117),(.663,-.918),(.679,-.779)]],.0026,5)
    tube('gap',[p(x,y) for x,y in [(.408,-2.056),(.517,-2.044),(.658,-2.025),(.753,-1.992),(.82,-1.941),(.86,-1.868)]],.0023,4)
    # Paired hood exhausts, with a raised longitudinal flow divider.
    points=[(-1.804,.116,.314),(-1.798,.107,.35),(-1.744,.108,.382),
            (-1.662,.112,.401),(-1.589,.119,.42),(-1.531,.125,.433),
            (-1.478,.134,.442),(-1.461,.138,.437)]
    loft('gap',[[p(a+(b-a)*i/6,y,.01) for i in range(7)] for y,a,b in points])
    for y,a,b in points[1:-1] if not kit.low else []:
        tube('dark',[p(a+(b-a)*i/5,y,.012) for i in range(6)],.004,5)
    rows=[]
    for y,a,h in [(-1.819,.096,.004),(-1.776,.102,.031),(-1.644,.104,.066),
            (-1.488,.112,.08),(-1.307,.137,.063),(-1.23,.145,.023),(-1.208,.15,.001)]:
        rows.append([p(x,y,z) for x,z in [(a,-.005),(a,h),(a+.067,h+.004),
                                          (a+.099,h*.53),(a+.107,-.005)]])
    loft('dark',rows,True)
    loft('dark',[[p(a+(b-a)*u,y,z*(1-u*.6)) for u in [0,.24,.54,.84,1]]
                 for y,a,b,z in [(-1.81,.107,.318,.004),(-1.777,.107,.338,.029),
                                 (-1.71,.112,.353,.033),(-1.70,.115,.348,.001)]])
    # Fender extractor blades sweep from shoulder to arch edge.
    loft('gap',[[p(x,y,.008) for x,y in row] for row in [
        [(.747,-1.336),(.80,-1.361),(.856,-1.396),(.902,-1.433)],
        [(.76,-1.234),(.82,-1.205),(.862,-1.175),(.901,-1.144)],
        [(.786,-1.129),(.831,-1.092),(.873,-1.042),(.90,-1.001)]]])
    for i in (0,1):
        pts=[(.745,-1.303),(.787,-1.287),(.837,-1.268),(.886,-1.229),(.911,-1.198)]
        loft('dark',[[p(x+.025*i,y+.112*i+dy,h) for dy,h in [(-.044,.005),(-.019,.026),(.005,.029),(.007,.007)]]
                      for x,y in pts])


def flanks(s):
    def p(y,z,d=.006):
        return (s*(side(y,z)+d),y,z)
    # Rocker and vertical fences extend into the wheel wakes.
    loft('dark',[[p(y,z,d) for z,d in [(.104,.009),(.125,.028),(.159,.017),(.171,-.01),(.095,-.105)]]
                 for y in [-.821,-.715,-.54,-.21,0,.35,.579,.732,.822]],True)
    for start,poly in [(-1.616,[(-.196,.142),(-.124,.443),(-.081,.467),(.012,.477),(.017,.135)]),
                       (-.842,[(.0,.122),(.007,.562),(.131,.539),(.173,.14)]),
                       (1.632,[(-.02,.136),(-.023,.518),(.104,.501),(.137,.45),(.229,.175),(.278,.124)])]:
        near=[p(start+y,z,.018) for y,z in poly]
        far=[p(start+y,z,-.052) for y,z in poly]
        loft('dark',[near,far],True)
        panel('dark',near)
    chain=[(-.685,.724),(-.668,.582),(-.653,.421),(-.632,.311),(-.593,.234),
           (-.547,.202),(-.347,.2),(-.067,.2),(.17,.201),(.245,.224),
           (.297,.278),(.361,.392),(.427,.508),(.483,.647),(.492,.738)]
    tube('gap',[p(y,z) for y,z in chain],.0032,5)
    # Air channel aft of the front wheel opening.
    sticker('gap',[(-.828,.216,.546),(-.789,.207,.551),(-.752,.311,.547),(-.705,.53,.542)],p)
    tube('dark',[p(y,z,.01) for y,z in [(-.846,.558),(-.761,.552),(-.68,.544),(-.52,.531),(-.29,.527)]],.004,5)
    # Canted door release and recessed vertical rear brake cooling intake.
    ell('gap',p(.302,.682,.007),(.012,.113,.025),(0,0,-s*.043),10)
    ell('paint',p(.302,.688,.015),(.017,.105,.019),(0,0,-s*.043),10)
    tunnel=[(.627,.51,.538),(.647,.511,.598),(.675,.525,.669),(.71,.562,.709),
            (.752,.62,.744),(.811,.692,.756),(.851,.73,.753),(.87,.75,.754)]
    sticker('gap',tunnel,p)
    tube('dark',[p(y,z,.011) for y,z in [(y,a) for y,a,b in tunnel]+[(y,b) for y,a,b in tunnel[::-1]]],.008,6,True)
    if not kit.low:
        # A recessed throat and a rounded lip at the forward edge of the rear arch.
        for j in range(3):
            tube('dark',[p(y,z,.01) for y,z in [(.659+j*.025,.543+j*.042),(.711+j*.029,.61+j*.047)]],.004,6)
        # Return the leading edge of the door into the window sill.
        tube('gap',[p(y,z) for y,z in [(-.685,.724),(-.683,.758),(-.672,.79)]],.0031,5)
        tube('gap',[p(y,z) for y,z in [(.492,.738),(.493,.766),(.492,.785)]],.0031,5)
        for y in [-.847,1.616]:
            a=y+.019
            loft('dark',[[p(a+delta,z,d) for d,delta in [(.014,0),(.026,.01),(.023,.034),(.012,.071)]]
                     for z in [.152,.191,.38,.435,.498]])
    # Aerodynamic sill stripe.
    stripe=lambda y,z:p(y,z,.019 if kit.low else .007)
    sticker('#D1DBE8',[(-.605,.25,.327),(-.524,.25,.329),(-.4,.25,.329),(-.28,.25,.329),(-.18,.25,.329),
            (.01,.25,.329),(.19,.25,.329),(.334,.25,.329),(.43,.25,.329),(.521,.25,.329),(.603,.25,.329),(.696,.25,.329),(.766,.25,.314)],stripe)
    sticker('dark',[(-.59,.238,.244),(-.39,.238,.244),(-.107,.238,.244),(.19,.238,.244),
            (.46,.238,.244),(.766,.238,.244)],p)
    glyphs=[
        [(1,.96),(.18,1),(0,.78),(0,.22),(.19,0),(.92,0),(1,.48),(.52,.48)],
        [(0,1),(1,1),(.5,1),(.5,0)],
        [(0,1),(.86,1),(1,.83),(.89,.56),(.35,.5),(.91,.47),(1,.21),(.81,0),(0,0)],
        [(0,0),(0,1),(.88,1),(1,.83),(.91,.56),(.22,.54),(.91,0)],
        [(1,1),(.22,1),(0,.8),(.11,.564),(.88,.442),(1,.201),(.78,0),(0,0)]]
    for i,g in enumerate(glyphs):
        tube('gap',[p(.089-s*((i-2)*.156+(x-.5)*.12+v*.031),.265+v*.052,.026 if kit.low else .014) for x,v in g],.006,5)


def nose(c,s):
    # A dark wraparound nacelle with a deeply recessed central grille.
    def p(x,z,d=0):return (s*x,c.F-d,z)
    # Rounded aperture following the rake of the nose.
    contour=[(0,.146),(.248,.146),(.418,.148),(.472,.149),(.502,.155),(.517,.173),
             (.518,.206),(.512,.246),(.501,.273),(.488,.288),(.463,.295),(.405,.299),(.25,.301),(0,.301)]
    def ring(w,h,d):
        return [p(x*w,.221+h*(z-.221),d) for x,z in contour]
    loft('gap',[ring(1,1,-.064),ring(1.021,1.04,-.028),ring(1.02,1.06,.012)])
    panel('gap',ring(1.01,1.01,-.064))
    loft('dark',[ring(1.018,1.049,.011),ring(1.026,1.096,.019),
                 ring(1.039,1.172,.019),ring(1.062,1.239,.01)])
    if not c.low:
        for n in range(7):
            z=.16+n*.021
            rod('dark',p(0,z,-.054),p(.498,z,-.054),.0031,5)
        for i in range(16):
            x=.017+.03*i
            rod('dark',p(x,.15,-.051),p(x,.295,-.051),.0023,4)
    else:
        for z in [.177,.223,.27]:rod('dark',p(0,z,-.053),p(.495,z,-.053),.005,4)
    # Bridge to the painted bumper and roll into the outboard air curtains.
    loft('dark',[[p(x,z,d) for z,d in [(a,.004),(a+.009,.015),(b-.008,.023),(b+.006,-.032)]]
                 for x,a,b in [(0,.301,.334),(.248,.301,.334),(.428,.298,.344),
                        (.487,.282,.365),(.527,.263,.376),(.637,.251,.384),(.707,.255,.378),(.730,.273,.358)]])
    loft('dark',[[p(x,z,d) for x,d in [(a,-.037),(a+.006,.012),(a+.026,.016),
                         (b-.056,-.005),(b-.037,-.013),(b-.034,-.049),(b,-.047),(b+.012,.007),(b+.024,-.044)]]
                 for z,a,b in [(.128,.465,.759),(.146,.485,.758),(.171,.515,.753),
                    (.211,.52,.745),(.264,.507,.736),(.296,.48,.73),(.324,.475,.721)]])
    loft('gap',[[p(x,z,d) for x,d in [(a,-.013),(a+.029,-.04),(b,-.033),(b+.008,.009)]]
                for z,a,b in [(.304,.481,.723),(.322,.491,.722),(.341,.533,.714),(.356,.584,.7)]])
    tube('gap',[p(x,z,.023) for x,z in [(.483,.331),(.532,.34),(.683,.351),(.705,.345)]],.017,8)
    tube('lens',[p(x,z,.037) for x,z in [(.514,.338),(.584,.343),(.682,.349)]],.0046,6)
    loft('gap',[[p(x,z,d) for x,d in [(a,-.04),(a+.006,.01),(a+.012,.008),(a+.021,-.08)]]
          for a,z in [(.707,.345),(.721,.315),(.748,.201),(.761,.127)]])
    # Thin rolled splitter with a flat underside.
    plan=[(0,c.F-.067),(.26,c.F-.067),(.495,c.F-.061),(.66,c.F-.055),
          (.766,c.F-.039),(.82,c.F-.014),(.85,c.F+.017),(.881,c.F+.084),
          (.926,c.F+.253),(.942,c.F+.437),(.913,c.F+.622)]
    loft('dark',[[(s*(x-d),y+m,z) for d,m,z in [(.091,.223,.098),(.008,.006,.091),(0,0,.097),
            (0,0,.108),(.004,.004,.116),(.012,.019,.123),(.032,.102,.147),(.11,.18,.145)]] for x,y in plan],True)


def lighting(c,s):
    B=c.B
    # The shoulder lens flares below the narrow cross-car light bar.
    path=[(0,B+.002,.681,.617),(.19,B+.002,.681,.617),(.345,B+.002,.682,.617),
          (.407,B+.002,.683,.615),(.449,B+.002,.685,.606),(.481,B+.002,.686,.591),
          (.553,B+.002,.687,.589),(.662,B+.002,.689,.592),(.7,B+.001,.691,.595),
          (.743,B-.001,.691,.601)]
    for d,hi,lo in [(.012,.692,.605),(.023,.693,.608),(.043,.695,.613),(.065,.697,.617),
                     (.10,.701,.622),(.159,.705,.63),(.222,.71,.641),(.282,.715,.655),(.334,.719,.681),(.371,.722,.715)]:
        y=B-d
        path.append((side(y,hi)+.002,y,hi,lo))
    if c.low:path=path[::2]+[path[-1]]
    def at(i,z,d):
        x,y,h,l=path[i]
        t=ease(((i*2 if c.low else i)-8)/5)*pi/2
        return (s*(x+sin(t)*d),y+cos(t)*d,z)
    def lens(mat,section,start=0,end=0):
        loft(mat,[[at(i,z,d) for z,d in section(h,l)]
             for i,(_,_,h,l) in enumerate(path) if start<=i<len(path)-end])
    lens('gap',lambda h,l:[(l,-.035),(l,.003),(l+.007,.015),(h-.012,.016),(h,.004),(h,-.029)])
    lens('red',lambda h,l:[(h-.032,.016),(h-.028,.021),(h-.018,.021),(h-.017,.016)],0,1)
    if c.low:return
    lens('dark',lambda h,l:[(l+.007,.016),(l+.012,.02),(l+.017,.017)],4,1)
    lens('red',lambda h,l:[(l+.021,.017),(l+.027,.02)],5,3)
    if not c.low:
        lens('crystal',lambda h,l:[(l+.003,.018),((h+l)*.5,.025),(h-.004,.017)],3,1)
        for x in [.48,.507,.534,.561,.588,.615,.642,.669,.696,.723]:
            tube('dark',[(s*x,B+.023,.608),(s*(x+.018),B+.023,.645)],.003,5)

def stern(c, s):
    B = c.B

    def end(x, z, depth=.009):
        return (s*x, B+depth, z)

    lighting(c,s)
    # A sculpted ledge flows out to each outer arch above the diffuser.
    shoulders=[(0,.481,.582),(.265,.481,.582),(.475,.483,.581),
          (.636,.486,.578),(.73,.489,.577),(.757,.489,.579),(.79,.486,.581),
          (.828,.481,.586),(.86,.478,.594),(.893,.465,.61),(.895,.448,.634)]
    loft('paint',[[end(x,z,d-.283*ease((x-.71)/.19)) for z,d in
        [(lo,-.052),(lo,.004),(lo+.009,.018),(lo+.023,.024),
         (hi-.03,.023),(hi-.013,.018),(hi,-.003),(hi+.014,-.04)]] for x,lo,hi in shoulders])
    # Two recessed outlets sit either side of the plate, above a flared diffuser.
    def outlet(x0, z0, ring, depth):
        return [end(x0+x, z0+z, depth) for x,z in ring]

    opening = [(-.148,-.035),(-.174,.005),(-.167,.041),(-.123,.066),(.058,.067),
               (.132,.045),(.149,.009),(.124,-.033),(.057,-.051),(-.11,-.051)]
    center = (.548,.392)
    levels = [(1,.024),(.88,.033),(.762,.037),(.698,.025)]
    rings = [outlet(*center, [(x*t,z*t) for x,z in opening], d) for t,d in levels]
    rows = []
    for x, h in [(0,.474),(.278,.474),(.403,.479),(.595,.484),
                  (.711,.486),(.772,.466),(.798,.405),(.808,.329)]:
        rows.append([end(x,z,d) for z,d in [(.143,-.043),(.153,.021),(.198,.03),
                     (.232,.01),(h-.025,.014),(h,.024),(h+.012,-.045)]])
    loft('dark', rows)
    loft('gap', rings[1:], True)
    loft('dark', rings[:2], True)
    panel('gap', rings[-1])
    for i in range(0 if c.low else 4):
        z = .363+.019*i
        tube('dark', [end(x,z,.035) for x in [.427,.495,.575,.64]], .004, 5)
    tube('gap',[end(x,z,.023) for x,z in [(.547,.294),(.628,.294),(.711,.311),(.762,.328)]],.016,6)
    tube('red',[end(x,z,.037) for x,z in [(.595,.294),(.68,.305),(.747,.324)]],.006,6)

    # The central exhaust and diffuser meet the swept rear brake ducts.
    if not c.low:
        rows=[]
        for x,z in [(0,.248),(.117,.245),(.142,.238),(.163,.213),(.21,.18),(.41,.176),
                    (.572,.18),(.598,.195),(.65,.227),(.707,.242),(.767,.237),(.802,.225)]:
            rows.append([end(x,z+dz,d) for dz,d in [(-.033,.007),(-.024,.033),(-.007,.046),(.006,.04),(.013,.017)]])
        loft('dark',rows)
        for x in [.118,.232,.365,.464,.572]:
            tube('dark',[end(x,z,d) for z,d in [(.16,.02),(.147,.029),(.128,.031),(.117,.026)]],.006,6)
        # Thin low-profile model script.
        import trim
        if s==1:trim.badge('GT3 RS',c.B+.014,.608,.154,.018,'dark')
    for x,h in [(.178,.172),(.346,.179),(.526,.186)]:
        slice_x('gap',s*(x-.008),s*(x+.008),[(B-.419,.142),(B-.303,.086),
                 (B+.027,.075),(B+.029,h),(B-.101,h+.014)])

    # Roll the exhaust rims over a dark inner wall.
    def exhaust(rad, d):
        return [end(.063+rad*cos(t*tau),.161+rad*sin(t*tau),d) for t in seq(10 if c.low else 30)[:-1]]

    loft('dark', [exhaust(.063,-.074), exhaust(.061,.012), exhaust(.057,.026)], True)
    loft('steel', [exhaust(.057,.026), exhaust(.055,.038), exhaust(.047,.04)], True)
    loft('gap', [exhaust(.047,.04), exhaust(.043,.025), exhaust(.043,.001)], True)
    panel('gap', exhaust(.044,.008))

    # Twin banks of vents below the rear glass.
    rows=[]
    for x in [0,.175,.33,.46,.51]:
        y=1.848-.045*(x/.51)**2
        rows.append([(s*x,j,top(x,j)+.009) for j in [y,y+.044,y+.083,y+.112]])
    loft('gap',rows)
    count=5 if c.low else 11
    for i in range(count):
        x=.505*(i+.5)/count
        y=1.848-.045*(x/.51)**2
        tube('dark',[(s*x,j,top(x,j)+.018) for j in [y,y+.055,y+.114]],.009,6)
    if not c.low:
        # Black strip surrounding the third brake light.
        tube('gap',[(s*x,2.125-.06*(x/.548)**2,.935-.072*(x/.548)**2) for x in [0,.15,.29,.37,.46,.52]],.009,6)
        tube('red',[(s*x,2.134-.06*(x/.548)**2,.938-.072*(x/.548)**2) for x in [0,.12,.22,.32]],.005,6)


def roof_fins(s):
    # The fins rise off the outer roof and aim the heated front exhaust outwards.
    rows = []
    for y, x, z, h in [(.054,.429,1.258,.002),(.113,.445,1.268,.021),
                        (.219,.466,1.268,.034),(.332,.482,1.267,.032),
                        (.412,.491,1.264,.013),(.45,.494,1.261,.001)]:
        rows.append([(s*(x+dx),y,z+dz) for dx,dz in
                     [(-.015,0),(-.006,h),(.007,h*.95),(.017,0)]])
    loft('dark', rows, True)


def build(c):
    # Account for the splitter, plate holder and diffuser inside the nominal length.
    c=copy(c)
    c.F+=.050
    c.B-=.047
    paint('#1849BC')
    rims('#BA964F')
    profiles=[(c.F,.806,.452,.418),(-2.212,.851,.496,.478),
              (-2.157,.898,.524,.503),(-2.081,.942,.571,.527),
              (-1.949,.968,.654,.566),(-1.824,.977,.735,.611),
              (-1.674,.982,.802,.661),(-1.52,.985,.844,.708),
              (-1.315,.987,.871,.763),(-1.13,.982,.872,.799),
              (-.951,.958,.863,.823),(-.762,.922,.85,.845),
              (-.479,.899,.837,.847),(-.061,.895,.835,.849),
              (.334,.921,.848,.855),(.615,.959,.88,.871),
              (.864,.986,.908,.882),(1.126,1,.926,.897),
              (1.34,1,.928,.905),(1.549,.999,.915,.917),
              (1.751,.989,.886,.918),(1.953,.968,.844,.877),
              (2.09,.941,.802,.815),(2.151,.913,.78,.789),
              (2.19,.87,.758,.774),(2.22,.834,.737,.756),(c.B,.793,.703,.728)]
    shell(c,profiles,[(-.845,.716,.838),(-.086,.56,1.285),(.68,.592,1.297),(1.837,.69,.928)])
    first = len(kit.groups['Body'])
    wing()
    kit.wing_parts = kit.groups['Body'][first:]
    for s in [-1,1]:
        lamps(s)
        bonnet(s)
        flanks(s)
        nose(c,s)
        stern(c,s)
        roof_fins(s)
    # Nose crest, registration and engine cover.
    panel('rim',[(x,y,top(x,y)+.008) for x,y in [(0,-2.005),(-.023,-1.981),(-.026,-1.947),
          (0,-1.944),(.026,-1.947),(.023,-1.981)]])
    panel('red',[(x,y,top(x,y)+.01) for x,y in [(-.012,-1.974),(-.012,-1.955),(.012,-1.955),(.012,-1.974)]])
    box('gap',(0,c.B+.019,.354),(.596,.028,.194),.009)
    box('#D1DBE8',(0,c.B+.035,.356),(.505,.014,.132),.006)
    box('gap',(0,c.F-.028,.333),(.489,.025,.129),.008)
    box('#D1DBE8',(0,c.F-.044,.334),(.451,.012,.111),.004)
    import trim
    trim.badge('GT3 RS',c.F-.054,.334,-.337,.064)
    # Lettering in the rear lens beneath the full-width LED band.
    strokes=[[(0,0),(0,1),(.86,1),(1,.8),(.84,.55),(.12,.55)],
        [(.15,0),(0,.14),(0,.86),(.14,1),(.86,1),(1,.86),(1,.14),(.85,0),(.15,0)],
        [(0,0),(0,1),(.86,1),(1,.76),(.82,.52),(.3,.52),(1,0)],
        [(1,1),(.1,1),(0,.74),(.1,.54),(.9,.47),(1,.25),(.9,0),(0,0)],
        [(1,1),(.14,1),(0,.84),(0,.16),(.14,0),(1,0)],
        [(0,1),(0,0),(0,.5),(1,.5),(1,1),(1,0)],
        [(1,0),(0,0),(0,.5),(.89,.5),(0,.5),(0,1),(1,1)]]
    for i,g in enumerate(strokes):
        tube('steel',[((i-3)*.076+(u-.5)*.054,c.B+.023,.624+.024*v) for u,v in g],.0029,4)
