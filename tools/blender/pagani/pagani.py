"""Hand-drawn Huayra sections. Coordinates in metres, positive Y towards the tail."""
from kit import *
from math import exp
from functools import lru_cache

# Stations list the outer width, wing crest, central spine and width of the shoulder roll.
sections = [
    (-2.31,.883,.402,.404,.125),(-2.25,.896,.444,.436,.129),
    (-2.13,.926,.524,.467,.139),(-1.94,.956,.656,.51,.16),
    (-1.73,.977,.766,.583,.18),(-1.44,.987,.826,.65,.187),
    (-1.25,.978,.809,.681,.19),(-1.06,.952,.761,.701,.192),
    (-.82,.907,.706,.691,.185),(-.45,.881,.672,.658,.172),
    (-.13,.873,.661,.654,.16),(.22,.879,.678,.672,.166),
    (.52,.911,.721,.711,.172),(.86,.971,.802,.765,.175),
    (1.17,1.01,.864,.818,.186),(1.43,1.018,.88,.833,.197),
    (1.65,1.011,.876,.818,.202),(1.92,.991,.856,.787,.19),
    (2.125,.963,.821,.778,.164),(2.24,.936,.78,.77,.141),
    (2.29,.92,.74,.745,.13)
]
F,B=-2.27,2.235

def smooth(t):
    v=unit(t)
    return v*v*(3-2*v)

@lru_cache(None)
def section(y):
    w,h,z,r=(spline(sections,y,i) for i in range(1,5))
    return w,h,z,r,.075+.058*smooth((y+2.23)/.53)+.029*smooth(y)

def top(x,y):
    w,h,z,r,d=section(y)
    t=abs(x)/(w-r)
    if t>1:
        return h-d*(1-sqrt(max(0,1-((abs(x)-w+r)/r)**2)))
    # The centre falls away rapidly into deep channels under the front air brakes.
    valley=.066*exp(-((y+1.69)/.48)**2)
    return z+(h-z)*smooth(t**2)-valley*sin(pi*t)**2

def deck(x,y,lift=.004):
    return x,y,top(x,y)+lift

def side(y,z):
    w,h,_,_,d=section(y)
    u=unit((h-d-z)/(h-d-.123))
    f=smooth((1.19-abs(y))/.42)
    # Hollow under the waist and draw the doors under the lip of the scoop.
    crease=.045*f*exp(-((z-.446-.083*y*y)/.131)**2)
    return w-(.023+.048*f)*u*u-crease*smooth(u*3.2)-.077*exp(-((y-.72)/.23)**2)*sin(pi*u)**2

def skin(c):
    rc=c.R+.024
    stations=[p[0] for p in sections[1:-1]]+[F,B]
    stations += [mix(F,B,t) for t in seq(34 if c.low else 63)]
    for a in [-c.A,c.A]:
        stations.extend(a-rc*cos(t*pi) for t in seq(18 if c.low else 36))
        stations.extend([a-rc-.0003,a+rc+.0003])
    stations=sorted(set(round(y,7) for y in stations))
    stations=[y for i,y in enumerate(stations) if not i or y-stations[i-1]>.00004]
    # One uninterrupted strip across both wings. Sink the inner skin to make the
    # cockpit tub, preserving its outer weather seal under the edge of the glass.
    rows=[]
    for y in stations:
        w,h,z,r,d=section(y)
        xvals=[(w-r)*t for t in seq(6 if c.low else 11)]
        xvals+=[w-r+r*sin(t*pi/2) for t in seq(4 if c.low else 7)[1:]]
        crown=[]
        for x in xvals:
            drop=.37*smooth((y+1.012)/.27)*smooth((1.45-y)/.28)*smooth((.654-x)/.23)
            crown.append((x,y,top(x,y)-drop))
        dist=abs(abs(y)-c.A)
        bottom=c.R+sqrt(max(0,rc*rc-dist*dist)) if dist<=rc+.000001 else .123
        for t in seq(5 if c.low else 10)[1:]:
            v=mix(h-d,bottom,t)
            crown.append((side(y,v),y,v))
        row=[(-x,y,v) for x,y,v in crown[:0:-1]]+crown
        rows.append(row)
    loft('paint',rows)
    # Return flanges and dark wheel wells include the matching boundary samples.
    for s in [-1,1]:
        for a in [-c.A,c.A]:
            lip=[(s*side(y,.123),y,.123) for y in [a-rc]]
            for row in rows:
                x,y,z=row[-1]
                if abs(y-a)<=rc+.000001:
                    lip.append((s*x,y,z))
            lip.append((s*side(a+rc,.123),a+rc,.123))
            arc=[[(x-s*.015,y,z),(x,y,z),(x+s*.003,y+(y-a)*.024,z+max(0,z-c.R)*.024),
                  (x-s*.002,y+(y-a)*.055,z+max(0,z-c.R)*.055)] for x,y,z in lip]
            loft('paint',arc)
            liner=[(s*.617,y,z) for x,y,z in lip]
            loft('gap',[liner,[(x-s*.014,y,z) for x,y,z in lip]])
            panel('gap',liner)
    box('gap',(0,0,.138),(1.25,3.85,.048))
    box('seat',(0,.1,.381),(1.38,1.99,.18),.048)

def path(m,pts,r=.004,n=5):
    tube(m,pts,r,n)

def canopy(c):
    # Panoramic windscreen flows into a narrow vaulted roof and fastback engine cover.
    # y, half-width at roof edge, centre height, sweep, half-width at belt
    knots=[(-1.11,.688,.707,.226,.688),(-.94,.643,.797,.205,.712),
           (-.66,.58,.954,.177,.734),(-.374,.529,1.089,.118,.748),
           (-.16,.506,1.145,.062,.751),(.132,.503,1.1676,.005,.742),
           (.36,.502,1.157,-.027,.733),(.57,.512,1.113,-.056,.722),
           (.87,.535,1.047,-.088,.708),(1.2,.576,.958,-.119,.691),
           (1.53,.637,.862,-.152,.657),(1.65,.648,.824,-.159,.648)]
    def p(y,u,v=0):
        w,h,sweep,belt=[spline(knots,y,i) for i in range(1,5)]
        k=abs(u)
        yy=y+sweep*k*k
        f=smooth((y+1.11)/.53)*smooth((1.65-y)/.5)
        x=u*w
        z=h-.075*k**2.25*f
        a=smooth((y+1.11)/.34)*smooth((1.65-y)/.34)
        z+=(top(x,yy)+.002-h)*(1-a)
        if not v:return x,yy,z
        z0=top(belt,yy)-.009
        return math.copysign(mix(w,belt,v)+.021*sin(pi*v)*f,u),yy,mix(z,z0,v)+.017*sin(pi*v)*f
    times=[]
    for y,Y,n,m in [(-1.11,-.167,15,'glass'),(-.167,.497,10,'paint'),(.497,1.65,15,'glass')]:
        ts=[mix(y,Y,t) for t in seq(n//2 if c.low else n)]
        times+=ts[:-1]
        grid=[[p(t,2*u-1) for u in seq(12 if c.low else 20)] for t in ts]
        loft(m,grid)
        for i in [0,-1]:path('gap',grid[i],.009,7)
    times+=[1.65]
    for s in [-1,1]:
        vs=seq(3 if c.low else 7)
        for ts,m in [([y for y in times if y<.585]+[.585],'glass'),
                     ([.585]+[y for y in times if y>.585],'paint')]:
            loft(m,[[p(y,s,v) for v in vs] for y in ts])
        path('gap',[p(y,s,1) for y in times],.012)
        path('paint',[p(y,s) for y in times],.021,7)
        path('gap',[p(y,s,.055) for y in times if y<.59],.009)
        path('dark',[p(.23+.055*v,s,v) for v in vs],.019)
        path('paint',[p(.585,s,v) for v in vs],.024,8)
        if not c.low:
            path('gap',[p(y,s*.164) for y in times if -.17<y<.51],.003)
            path('gap',[p(y,s,v) for y,v in [(.267,.63),(.1,.639),(-.03,.65),(-.27,.687),(-.49,.73),(-.65,.81),(-.74,.88),(-.81,.99)]],.005)
            path('gap',[(x,y-.007,z+.008) for x,y,z in [p(-1.037+.088*t,s*.35-.345+.69*t) for t in seq(12)]],.008)
            # Machined inlet runners and the shadowed power unit beneath the glass.
            for j in range(6):
                y=.786+j*.083
                z=.924-j*.021
                path('steel',[(s*.11,y,z),(s*.193,y,z+.012),(s*.25,y,z),(s*.31,y,z-.095)],.021,8)
            for j in [-1,1]:
                path('steel',[(s*(.332+.036*j),y,.858-.247*(y-1.095)) for y in [.79,1.39]],.009)
            path('dark',[(s*.451,.688,.978),(s*.298,1.001,.932),(s*.137,1.326,.865)],.013,8)
            path('steel',[(s*.087,.7,.946),(s*.087,1.36,.799)],.007)
            box('dark',(s*.351,1.095,.79),(.158,.71,.121),.035,(-.234,0,0))
        x=s*.327
        box('seat',(x,.181,.735),(.442,.116,.496),.064,(-.249,0,0))
        box('gap',(x,.258,.964),(.228,.131,.151),.066)
        for j in [-1,1]:
            box('brake',(x+j*.09,.106,.734),(.047,.02,.359),.009,(-.25,0,0))
            box('gap',(x+j*.182,.067,.725),(.096,.173,.359),.043,(-.25,0,.21*j))
    box('dark',(0,-.764,.624),(1.33,.31,.171),.075)
    box('dark',(0,1.045,.665),(1.06,.896,.29),.058,(-.139,0,0))
    box('dark',(0,1.047,.85),(.225,.775,.103),.038,(-.245,0,0))
    if not c.low:
        tube('gap',[(-.332+.151*cos(t*tau),-.485+.043*sin(t*tau),.742+.14*sin(t*tau)) for t in seq(30)[:-1]],.016,8,True)
        rod('dark',(-.332,-.485,.742),(-.332,-.675,.664),.048)
        for i in range(3):
            rod('steel',(-.332,-.485,.742),(-.332+.146*cos(i*tau/3+.5),-.485,.742+.135*sin(i*tau/3+.5)),.015)

def mirror(c,s):
    # Bent metal stalk carries a tapered petal shell, the glass sits inside a dark bead.
    stalk=[]
    for t in seq(6 if c.low else 12):
        a=t*pi*.478
        stalk.append((s*(.759+.202*(1-cos(a))),-1.121+.159*t,.73+.219*sin(a)))
    path('dark',stalk,.0145,8)
    ell('dark',stalk[0],(.052,.086,.031),n=12)
    rows=[]
    for t in seq(10 if c.low else 17):
        x=.863+.253*t
        y=-.982+.044*t
        z=.957+.049*t**3
        scallop=sin(pi*t**.79)**.61*(1-.27*t)
        rows.append([(s*x,y+.094*scallop*cos(a*tau),z+.067*scallop*sin(a*tau)) for a in seq(8 if c.low else 12)[:-1]])
    loft('paint',rows,True)
    ell('dark',(s*.983,-.896,.966),(.115,.015,.049),(.03,-.099*s,.14*s),16)
    ell('steel',(s*.983,-.887,.966),(.105,.014,.044),(.03,-.099*s,.14*s),16)

def headlamps(c,s):
    # A paired nacelle for each bank, with separate high- and low-beam projectors.
    for lane in [0,1]:
        def base(t):
            return .563+.123*t+.139*lane,-2.143+.442*t-.048*lane
        def pod(t,u,lift=.006):
            x,y=base(t)
            swell=max(0,sin(pi*t))**.49
            return deck(s*(x+.074*u*swell),y,lift+.011*swell)
        ts=[.5-.49995*cos(t*pi) for t in seq(9 if c.low else 16)]
        loft('gap',[[pod(t,2*v-1) for v in seq(4)] for t in ts])
        for u in [-1,1]:
            path('paint',[pod(t,u,.011) for t in ts],.008,6)
            if not c.low:path('steel',[pod(t,u*.887,.012) for t in ts],.0027)
        for t,r in [(.284,.032),(.604,.043)]:
            x,y=base(t)
            z=top(x,y)+.024
            center=Vector((s*x,y,z))
            aim=Vector((.114*s,-.879,.464)).normalized()
            ex=Vector((1,0,0))
            up=aim.cross(ex).normalized()
            ex=up.cross(aim)
            def ring(scale,d):
                return [center+aim*d*r+(ex*cos(a*tau)+up*sin(a*tau))*scale*r for a in seq(10 if c.low else 16)[:-1]]
            loft('steel',[ring(1.04,-.61),ring(1,.23),ring(.88,.34),ring(.76,.27)],True)
            loft('gap',[ring(.76,.27),ring(.65,.18),ring(.01,.12)],True)
            loft('lens' if t>.3 else 'crystal',[ring(.59,.21),ring(.46,.38),ring(.001,.46)],True)
            if not c.low:
                loft('dark',[ring(.99,-.66),ring(1.07,-.62),ring(1.07,.19),ring(1,.23)],True)
                loft('steel',[ring(.63,.25),ring(.58,.26)],True)
        if not c.low:
            loft('crystal',[[pod(t,u,.015+.049*(1-u**2)**.58*sin(pi*t)**.48)
                             for u in [v*2-1 for v in seq(8)]] for t in ts])

def nose(c,s):
    w=section(F)[0]
    # The front clamshell turns below the crease into the mouth of the radiator.
    # Keep the recess open along the leading edge for a physical shadow line.
    def p(x,z,d=0):
        return s*x,F-d,z
    cross=[]
    for t in seq(16 if c.low else 35):
        x=w*sin(t*pi/2)
        z=top(x,F)
        lower=.322+.012*t-.045*t**5
        cross.append([p(x,z),p(x,.76*z+.24*lower,.018),p(x,.35*z+.65*lower,.023),
                      p(x,lower,.019),p(x,lower-.013,.004),p(x,lower-.018,-.069)])
    loft('paint',cross)
    mouth=[(0,.129,.305),(.25,.124,.308),(.496,.127,.308),(.614,.135,.309),
           (.696,.148,.31),(.751,.17,.307),(.789,.206,.3),(.812,.243,.281),(.815,.258,.262)]
    rows=[[p(x,z,d) for z,d in [(lo,-.079),(lo,.004),(lo-.013,.023),(.115,.033),
                               (.101,.029),(.104,-.127)]] for x,lo,hi in mouth]
    loft('dark',rows)
    loft('gap',[[p(x,lo-.004,-.082),p(x,hi+.023,-.082)] for x,lo,hi in mouth])
    for i in range(1,7 if not c.low else 4):
        path('dark',[p(x,mix(lo,hi,i/(7 if not c.low else 4)),-.072) for x,lo,hi in mouth],.003)
    for x in [.098,.472,.641]:
        path('dark',[p(x-.036,.127,-.012),p(x,.309,-.009)],.012)
    # Bumper fingers connect the high fender tips and chin below the LED ribbons.
    blade=[(.594,.124),(.698,.147),(.75,.171),(.791,.212),(.815,.249),(.822,.286),(.83,.302)]
    loft('paint',[[p(x,z,.002),p(mix(x,w,.55),z,.002),p(w,z,-.004),
                   p(w,z,-.073)] for x,z in blade])
    path('dark',[p(x,z,.007) for x,z in blade],.012)
    path('dark',[p(x,z,.016) for x,z in [(.585,.121),(.753,.115),(.854,.115),(.896,.12)]],.016)
    path('dark',[p(x,z,.004) for x,z in [(.002,.18),(.32,.179),(.561,.18),(.692,.194),(.779,.225)]],.007)
    for t in seq(6 if not c.low else 3):
        x=mix(.558,.756,t)
        ell('lens',p(x,.189+.029*t*t,.012),(.009,.007,.007),n=8)
    headlamps(c,s)
    # Painted aero flap, recessed bypass and reinforcement shoulders.
    def flap(u,t,z=.008):
        return deck(s*(.146+.307*u+.038*t),-2.238+.303*t+.018*u,z)
    for edge in [0,1]:
        path('gap',[flap(edge,t) for t in seq(9)],.004)
        path('gap',[flap(t,edge) for t in seq(9)],.004)
    loft('paint',[[flap(u,t,.008+.025*t*(1-u**4)) for u in seq(7)] for t in seq(9)])
    loft('gap',[[flap(u,1,.006),flap(u,1,.008+.025*(1-u**4))] for u in seq(10)])
    path('gap',[deck(s*(.484+.118*t),-2.256+1.31*t) for t in seq(29)],.003)
    if not c.low:
        path('gap',[deck(s*x,F,.002) for x in [w*sin(t*pi/2) for t in seq(32)]],.003)
        path('gap',[deck(s*.136,y) for y in [mix(-2.24,-1.084,t) for t in seq(20)]],.003)
        # Under the trailing edge of the flap a short return masks the hinge.
        loft('gap',[[flap(0,t,.003),flap(0,t,.008+.025*t)] for t in seq(10)])

def flank(c,s):
    def p(y,z,d=.006):
        return (s*(side(y,z)+d),y,z)
    sill=[(-1.025,.227),(-.937,.199),(-.713,.178),(-.379,.171),(-.009,.183),
          (.27,.214),(.54,.275),(.72,.352),(.882,.394),(.964,.438),(1.022,.519)]
    loft('dark',[[p(y,z,d) for z,d in [(.123,-.038),(.1,.029),(.107,.047),
                 (.13,.049),(.169,.011),(.187,-.018)]] for y,hi in sill])
    # A sculptural rocker blade rises into the rear arch, wrapping the intake.
    loft('paint',[[p(y,.153,-.016),p(y,.158,.016),p(y,mix(.16,hi,.48),.037),
                   p(y,hi,.053),p(y,hi+.012,.039),p(y,hi+.017,-.01)] for y,hi in sill])
    path('steel',[p(y,z,.053) for y,z in sill],.003)
    seam=[(-.864,.573),(-.824,.561),(-.754,.421),(-.678,.318),(-.584,.261),
          (-.436,.232),(-.18,.23),(.09,.246),(.331,.284),(.457,.327),
          (.49,.367),(.507,.489),(.52,.566),(.526,.592)]
    path('gap',[p(y,z) for y,z in seam],.003)
    for Y,x0 in [(-.864,.69),(.526,.72)]:
        w,h,z,r,d=section(Y)
        path('gap',[deck(s*x0,Y)]+[deck(s*(w-r+r*sin(t*pi/2)),Y) for t in seq(9)]
             +[p(Y,.573 if Y<0 else .592)],.003)
    path('steel',[p(y,.557+.125*(y-.23),.012) for y in [.191,.231,.288,.338]],.008)
    # Two separate channels: upper ram-air scoop and lower radiator.
    for main in [True,False]:
        stations=([(.533,.524,.525),(.584,.481,.549),(.71,.418,.609),(.828,.399,.653),
                   (.921,.406,.672),(.978,.46,.664),(.994,.559,.631),(.996,.594,.61)] if main else
                  [(-1.024,.236,.479),(-.958,.232,.454),(-.886,.226,.416),(-.823,.226,.372),
                   (-.756,.227,.317),(-.701,.23,.259),(-.692,.232,.238)])
        loft('gap',[[p(y,mix(lo,hi,t),.013) for t in seq(6)] for y,lo,hi in stations])
        for i in [1,2]:
            rows=[]
            for pt in stations:
                y,z=pt[0],pt[i]
                d=(.054 if main else .014)*sin(pi*unit((y-stations[0][0])/(stations[-1][0]-stations[0][0])))**.59
                k=1 if i==2 else -1
                rows.append([p(y,z,.009),p(y,z,.016+d),p(y,z+.014*k,.021+d),
                             p(y,z+.036*k,.016+.59*d),p(y,z+.049*k,-.019)])
            loft('paint',rows)
        for y,lo,hi in stations[1:-1:2 if c.low else 1]:
            path('dark',[p(y,mix(lo,hi,t),.023) for t in seq(6)],.006)
    # Clamshell joint over the rear wing.
    if not c.low:
        path('gap',[p(y,z) for y,z in [(1.647,.62),(1.719,.599),(1.802,.565),(1.915,.537),
                                      (2.036,.516),(2.169,.504),(2.23,.498)]],.003)

def airbrake(c,s):
    def p(t,u,d):
        y=1.839+.368*t+.024*u
        x=.24+.523*u+.032*t-.025*u**4
        return deck(s*x,y,d)
    rows=[[p(t,u,.008+.022*t**2) for u in seq(6 if c.low else 11)] for t in seq(7 if c.low else 11)]
    loft('paint',rows)
    for edge in [0,1]:
        loft('dark',[[p(t,edge,.003),p(t,edge,.008+.022*t**2)] for t in seq(12)])
        path('gap',[p(t,edge,.006+.022*t**2) for t in seq(12)],.004)
    loft('dark',[[p(1,u,.002),p(1,u,.03)] for u in seq(14)])
    path('gap',rows[0],.004)
    for i in range(6 if not c.low else 3):
        y=1.113+.102*i
        def g(t,d):
            return deck(s*(.68+.136*t),y+.016*t*t,d)
        pts=seq(8)
        loft('gap',[[g(t,.006),deck(s*(.68+.136*t),y+.016*t*t+.056,.006)] for t in pts])
        path('dark',[g(t,.012) for t in pts],.008)

def tail(c):
    b=B
    w=section(b)[0]
    def end(x,z,depth=.013):
        return (x,b+depth-.018*(abs(x)/.9)**3,z)
    for s in [-1,1]:
        airbrake(c,s)
        # Downturned trailing edge, deep black screen and floating valance.
        crown=[]
        for t in seq(13 if c.low else 32):
            x=w*sin(t*pi/2)
            h=top(x,b)
            z=.683-.128*(x/w)**6
            crown.append([(s*x,b,h),end(s*x,mix(h,z,.36),.018),end(s*x,z,.021),
                          end(s*x,z-.011,.014),end(s*x,z-.014,-.043)])
        loft('paint',crown)
        loft('gap',[[end(s*x,z,-.047) for z in [.128,.416,.704-.11*(x/w)**7]] for x in [w*t for t in seq(20)]])
        curves=[(0,.406,.29),(.212,.408,.286),(.364,.418,.301),(.508,.423,.328),
                (.645,.432,.349),(.751,.451,.364),(.816,.477,.36),(.87,.52,.341),
                (.902,.568,.295),(w,.595,.254)]
        loft('paint',[[end(s*x,z,d) for z,d in [(hi,-.055),(hi,.004),(hi-.011,.027),
                        (mix(hi,lo,.68),.037),(lo,.028),(lo,-.045)]] for x,hi,lo in curves])
        loft('paint',[[end(s*x,z,d) for x,d in [(.839,.008),(.873,.025),(.893,.018),(w-.018,.001),(w-.018,-.085)]] for z in [.129,.213,.384,.512,.594]])
        loft('dark',[[end(s*x,z,d) for z,d in [(.128,-.294),(.112,.005),(.124,.041),
                     (.139,.039),(hi,-.039)]] for x,hi in [(0,.291),(.185,.29),(.439,.348),(.71,.381),(.884,.352)]])
    def outline(ring, scale, center, lift, s):
        x0, z0 = center
        return [end(s * mix(x0, x, scale), mix(z0, z, scale), lift) for x, z in ring]

    for s in [-1, 1]:

        mesh = [(.174, .459), (.396, .445), (.677, .444), (.802, .471), (.861, .515),
                (.848, .575), (.79, .607), (.647, .634), (.406, .637), (.192, .609)]
        rows = [outline(mesh, t, (.53, .539), d, s) for t, d in
                [(1.021, .006), (1, .021), (.953, .026), (.903, .02)]]
        loft('dark', rows, True)
        panel('gap', rows[-1])
        for i in range(3 if c.low else 7):
            z = .466 + (.046 if c.low else .022) * i
            tube('dark', [end(s * x, z, .022) for x in [.229, .315, .424, .541, .662, .768]], .004, 5)

        for x, z in [(.476, .538), (.62, .548), (.762, .554)]:
            def circle(radius, lift):
                return [end(s * (x + radius * cos(t * tau)), z + radius * sin(t * tau), lift)
                        for t in seq(10 if c.low else 20)[:-1]]

            loft('dark', [circle(.063, .021), circle(.059, .037), circle(.052, .046)], True)
            loft('steel', [circle(.053, .046), circle(.05, .047), circle(.047, .045)], True)
            loft('red', [circle(.047, .045), circle(.038, .044), circle(.031, .043)], True)
            loft('steel', [circle(.026, .037), circle(.022, .04)], True)
            loft('red', [circle(.021, .04), circle(.015, .044), circle(.001, .046)], True)
            panel('gap', circle(.033, .035))

        # Curved sill channel in the diffuser, with strakes continuing beneath the body.
        contour = [(.175, .134, .317), (.301, .127, .322), (.432, .124, .335),
                   (.591, .124, .353), (.734, .137, .362), (.841, .164, .347),
                   (.875, .19, .296)]
        loft('dark', [[end(s * x, z, d) for z, d in
                       [(lo - .018, -.098), (lo, .025), (lo + .021, -.05),
                        (hi - .016, -.045), (hi, .022), (hi + .014, -.018)]]
                      for x, lo, hi in contour])
        if not c.low:
            path('disc',[end(s*x,lo,.04) for x,lo,hi in contour],.004)
            path('gap',[end(s*x,hi+.002,.039) for x,lo,hi in contour],.006)
        for x, h in [(.231, .267), (.402, .281), (.574, .287), (.738, .29)]:
            edge = [(b - .323, .137), (b - .269, .101), (b + .02, .11),
                    (b + .057, h), (b - .235, .201)]
            faces = [[(s * (x + d), y - .046 * (x / .9)**3, z) for y, z in edge]
                     for d in [-.008, .008]]
            loft('gap', faces, True)
            for face in faces:
                panel('dark', face)
            if not c.low:
                path('disc',[end(s*x,.118,.026),end(s*x,h,.06)],.003)
        tube('red', [end(s * x, z, .046) for x, z in [(.689, .347), (.755, .347), (.81, .338)]], .007, 5)

    exhaust = [(-.184, .455), (-.214, .535), (-.188, .622), (-.121, .672),
               (0, .689), (.121, .672), (.188, .622), (.214, .535), (.184, .455),
               (.108, .42), (0, .413), (-.108, .42)]
    rows = [outline(exhaust, t, (0, .55), d, 1) for t, d in
            [(1.035, .005), (1, .027), (.883, .041), (.804, .037)]]
    if not c.low:
        # Subdivide the exhaust surround to blend its polished ellipse into the mesh.
        def soften(row):
            pts=[Vector(p) for p in row]
            return [a.lerp(b,t) for a,b in zip(pts,pts[1:]+pts[:1]) for t in [.23,.77]]
        rows=[soften(soften(row)) for row in rows]
    loft('dark', rows[:2], True)
    loft('steel', rows[1:3], True)
    loft('gap', rows[2:], True)
    panel('gap', rows[-1])
    for x in [-.057, .057]:
        for z in [.494, .604]:
            def rim(radius, depth):
                return [end(x + radius * cos(t * tau), z + radius * sin(t * tau), depth)
                        for t in seq(10 if c.low else 20)[:-1]]

            loft('steel', [rim(.055, .039), rim(.054, .062), rim(.047, .066), rim(.045, .064)], True)
            loft('dark', [rim(.045, .064), rim(.042, .047), rim(.041, .027)], True)
            panel('gap', rim(.042, .029))
    box('dark', (0, b + .026, .303), (.426, .06, .145), .016)
    box('gap', (0, b + .059, .303), (.381, .012, .103), .008)
    box('steel', (0, b + .065, .303), (.341, .01, .077), .004)


def build(c):
    paint('#0f6082')
    rims('#c6cad1')
    skin(c)
    canopy(c)
    for s in [-1,1]:
        mirror(c,s)
        nose(c,s)
        flank(c,s)
    tail(c)
    for start,stop,w,v in [(F,-1.11,.128,.098),(1.656,B,.164,.219)]:
        loft('dark',[[deck(u*mix(w,v,t),mix(start,stop,t),.005)
                     for u in [-1,-.5,0,.5,1]] for t in seq(16 if c.low else 31)])
    ell('steel',deck(0,-2.208,.013),(.047,.024,.007),(.296,0,0),16)
    ell('dark',deck(0,-2.208,.018),(.039,.018,.005),(.296,0,0),16)
