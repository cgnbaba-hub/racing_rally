"""Four original rally body studies, in metres. The shared kit supplies the cockpit and wheels."""
from math import pi,sin,cos
import kit as k
from trim import badge
from kit import box, ell, panel, tube, rod, loft, seq, top, side, mix

white = '#f8f8f2'
blue = '#173487'
orange = '#ff471d'
pink = '#ff0f78'
gold = '#ffcc15'

def end(c,m,outline,s=1,rear=True,d=.011,lip=0):
    y = (c.B+d)*(1 if rear else -1)
    row = [(s*x,y,z) for x,z in outline]
    if lip:
        loft('dark',[[(x,y-lip*(1 if rear else -1),z) for x,y,z in row],row], True)
    panel(m,row)

def line(c,m,path,s=1,r=.008,rear=True,d=.023):
    tube(m,[(s*x,(c.B+d)*(1 if rear else -1),z) for x,z in path],r,6)

def strip(m,s,rows,margin=.006):
    loft(m,[[(s*(side(y,z)+margin),y,z) for z in (lo,(lo+hi)/2,hi)] for y,lo,hi in rows])

def hood(m,s,rows,d=.009):
    loft(m,[[(x*s,y,top(x,y)+d) for x in (a,(a+b)/2,b)] for y,a,b in rows])

def grille(c,z,w,h,spread=0,back=False,s=0):
    y=(c.B+.016)*(1 if back else -1)
    end(c,'gap',[(s-w,z-h),(s+w,z-h),(s+w+spread,z+h),(s-w-spread,z+h)],1,back,.014,.02)
    for i in range(1,5):
        a=i/5
        box('dark',(s,y,z+h*(a*2-1)),((w+a*spread)*1.96,.008,.009))
    if not c.low:
        for j in range(-4,5):
            box('dark',(s+j*(w+min(0,spread))*.19,y,z),(.005,.003,h*1.96))

def aerofoil(m,w,y,z,chord,rise):
    rows=[]
    for s in [-1,1]:
        row=[(s*w,y+chord*p,z+rise*p+h) for p,h in [(0,0),(.06,.025),(.28,.032),(.7,.021),(1,.01),(1,-.004),(.34,-.014),(.09,-.012)]]
        rows.append(row)
        panel(m,row)
    loft(m,rows,True)

def fin(s,x,m,shape,t=.008):
    rows=[[(s*(x+d),y,z) for y,z in shape] for d in [-t,t]]
    loft(m,rows,True)
    for row in rows: panel(m,row)

def rally_number(c,s,digits):
    z=.523 if c.id!='t16' else .494
    strip(white,s,[(y,z-.154,z+.154) for y in (-.615,-.476,-.331,-.264)],.016)
    strip('dark',s,[(y,z+.115,z+.154) for y in (-.616,-.265)],.018)
    key={'1':'bc','2':'abged','3':'abcdg','4':'fgbc','5':'afgcd','6':'afgedc','7':'abc','8':'abcdefg','9':'abfgcd','0':'abcdef'}
    for i,digit in enumerate(digits):
        for bit,u,v,w,h in [('a',0,1,.116,.029),('b',1,.5,.026,.105),('c',1,-.5,.026,.105),
                             ('d',0,-1,.116,.029),('e',-1,-.5,.026,.105),('f',-1,.5,.026,.105),('g',0,0,.116,.029)]:
            if bit in key[digit]:
                y=-.44-s*((i-.5)*.15+u*.046)
                h0=z-.021+v*.099
                strip('gap',s,[(y+q*w,h0-h*.5,h0+h*.5) for q in [-.5,.5]],.02)

def roof_intake(c):
    y=-.165
    z=c.H-.081
    rows=[]
    for dy,w,h in [(0,.196,.072),(.114,.20,.074),(.227,.177,.053),(.395,.147,.003)]:
        rows.append([(w*x,y+dy,z+h*a) for x,a in [(-1,-.4),(-1,.64),(-.88,.94),(0,1),(.88,.94),(1,.64),(1,-.4)]])
    loft('dark',rows)
    panel('dark',rows[0])
    box('gap',(0,y-.003,z+.035),(.337,.008,.044),.004)
    for x in [-.086,.086]:
        box('paint',(x,y-.009,z+.031),(.009,.009,.054))

def base(c,cabin,code,number,exhaust,license_height):
    f,b=c.F,c.B
    modern=c.id in ('puma','i20')
    # Forward tray, shadowed rear diffuser with longitudinal vanes.
    box('dark',(0,f+.06,.146),(c.W*1.85,.22,.044),.019)
    box('dark',(0,b-.08,.183),(c.W*1.63,.237,.09),.032)
    box('gap',(0,b+.017,.241),(1.37,.045,.097),.021)
    for j in [-3,-2,-1,1,2,3]:
        box('dark',(j*.182,b-.04,.18),(.017,.206,.149),.005,(-.17,0,0))
    x,z=exhaust
    for mat,d,r in [('steel',.064,.066),('gap',.067,.053)]:
        rod(mat,(x,b-.048,z),(x,b+d,z),r,20)
    # Race registration plate.
    box('dark',(0,b+.024,license_height),(.498,.021,.129),.007)
    box(white,(0,b+.037,license_height),(.472,.01,.11))
    badge(code,b+.044,license_height,.413,.072)
    for s in [-1,1]:
        # Cut lines and flared rocker panels.
        start=-c.A+c.R+.06
        finish=-start
        tube('dark',[(s*(side(y,.17)+.003),y,.163) for y in [start,-.41,0,.42,finish]],.038,7)
        for y in (-c.A,c.A):
            box('gap',(s*(c.W-.132),y+c.R+.048,.182),(.224,.015,.22),0,(-.08,0,0))
            arc=[]
            for t in seq(10 if c.low else 23):
                a=t*pi
                u=y-(c.R+.057)*cos(a)
                h=c.R+(c.R+.057)*sin(a)
                arc.append((s*(side(u,h)+.004),u,h))
            tube('dark' if modern else 'paint',arc,.016,6)
        upper=.78 if not modern else .823
        path=[(start+.135,upper),(start+.079,.51),(start+.144,.224),(.044,.224),(.113,.342),(.139,upper)]
        tube('gap',[(s*(side(y,z)+.009),y,z) for y,z in path],.004,5)
        yh=.023
        box('dark',(s*(side(yh,upper)+.01),yh,upper-.038),(.023,.13,.023),.006)
        if c.id in ('i20','evo6'):
            tube('gap',[(s*(side(y,z)+.005),y,z) for y,z in [(.04,.224),(.51,.22),(.75,.37),(.824,.68),(.711,upper)]],.004)
            box('dark',(s*(side(.623,upper)+.01),.623,upper-.038),(.023,.13,.023),.006)
        if not c.low:
            curve=[(s*.521,y,top(.521,y)+.006) for y in [f+.04,f+.182,-1.512,-1.23,cabin[0][0]-.06]]
            tube('dark',curve,.0037,4)
            y=f+.162
            ell('steel',(s*.455,y,top(.455,y)+.008),(.023,.032,.008),n=8)
        rally_number(c,s,number)
    if modern:
        roof_intake(c)
        for s in [-1,1]:
            for i in range(5):
                y=f+.517+i*.058
                hood('gap',s,[(y,.153,.446),(y+.033,.183,.43)],.012)
            # Side-mounted brake cooling ducts.
            strip('gap',s,[(.421,.34,.635),(.48,.352,.727),(.704,.461,.812),(.754,.483,.749)],.014)
            fin(s,side(.57,.5)+.018,'dark',[(.619,.395),(.775,.46),(.81,.836),(.65,.779)],.015)
    else:
        for s in [-1,1]:
            box('amber',(s*.632,f-.013,.407),(.132,.039,.052),.009)
            for j in range(3):
                y=f+.398+.071*j
                hood('gap',s,[(y,.176,.386),(y+.036,.162,.384)])

def hatch_wing(c,upper,rear):
    b=c.B
    puma=c.id=='puma'
    w=c.W-.104 if puma else c.W-.064
    h=c.H-.14 if puma else c.H-.171
    d=b-.325
    aerofoil('dark',w,d,h,.306,.093)
    aerofoil('dark',w*.93,d-.095,h-.105,.267,.057)
    box('red',(0,b-.135,h-.08),(.364,.027,.024))
    for s in [-1,1]:
        fin(s,w,'dark',[(d-.07,h-.109),(d+.03,h+.049),(b-.005,h+.143),(b+.009,h-.07),(b-.142,h-.187)])
        fin(s,w+.011,orange if not puma else pink,[(d+.039,h-.002),(b-.023,h+.089),(b-.02,h+.039)])
        x=s*.354
        rod('dark',(x,upper+.027,c.H-.117),(x,d+.031,h),.036)
        rod('dark',(x,rear-.048,top(.354,rear)+.012),(x,d+.14,h-.01),.027)
        if not c.low:
            fin(s,.485,'dark',[(d-.021,h-.097),(d+.176,h-.076),(d+.17,h+.041),(d+.023,h+.018)])

def puma(c):
    b,f,a=c.B,c.F,c.A
    k.paint('#42268f')
    k.rims('#dddddf')
    cabin=[(-.982,.743,.869),(-.171,.605,c.H-.084),(.661,.592,c.H-.103),(b-.091,.689,.918)]
    k.shell(c,[(f,.78,.641,.677),(f+.107,.896,.742,.706),(f+.363,.974,.829,.76),(-a,1,.872,.816),
               (-.897,.958,.89,.877),(-.2,.924,.91,.866),(.458,.939,.932,.9),(a,1,.982,.942),
               (b-.361,.985,.964,.946),(b-.114,.933,.939,.91),(b,.876,.861,.809)],cabin)
    base(c,cabin,'PUMA 1','42',(-.438,.256),.475)
    hatch_wing(c,.661,b-.091)
    end(c,'gap',[(-.405,.32),(-.543,.511),(-.434,.627),(.434,.627),(.543,.511),(.405,.32)],1,False,.018,.028)
    for j in range(6):
        box('dark',(0,f-.025,.359+j*.041),(.822,.013,.009))
    grille(c,.231,.38,.046,.05)
    ell(blue,(0,f-.047,.562),(.108,.016,.041),n=16)
    badge('PUMA',b+.015,.627,.548,.063,'steel')
    for s in [-1,1]:
        # Over-fender pear-shaped headlights.
        def lamp(t,p):
            x=.583+.156*t+p*.106*sin(pi*t)**.48
            y=f+.083+t*.364
            return (s*x,y,top(x,y)+.015)
        loft('gap',[[lamp(t,p) for p in [-1,0,1]] for t in seq(13)])
        tube('lens',[lamp(t,-.77) for t in seq(11)],.014)
        x,y,z=lamp(.48,.04)
        ell('lens',(x,y,z+.012),(.057,.074,.022),(.25,0,0),12)
        grille(c,.37,.095,.15,.031,s=s*.656)
        end(c,'gap',[(.369,.788),(.719,.844),(.781,.811),(.754,.698),(.535,.681),(.452,.711)],s,lip=.033)
        line(c,'red',[(.403,.777),(.696,.816),(.744,.791),(.72,.73),(.558,.707),(.491,.721)],s,.021)
        line(c,'lens',[(.54,.759),(.691,.776)],s,.009)
        strip('red',s,[(b-.292,.791,.823),(b-.084,.712,.838),(b,.717,.797)])
        strip(pink,s,[(-.868,.175,.303),(-.55,.222,.459),(-.18,.337,.562),(.317,.606,.847),(.691,.787,.846)])
        strip(orange,s,[(-.49,.166,.23),(-.03,.196,.298),(.33,.356,.599),(.569,.612,.697)])
        strip(blue,s,[(-.185,.741,.832),(.571,.779,.839),(.835,.746,.824)])
        hood(pink,s,[(f+.186,.244,.258),(-1.586,.288,.341),(-1.09,.372,.553)])
        strip(pink,s,[(a-.167,.737,.813),(a+.169,.74,.902),(b-.344,.518,.769),(b-.034,.376,.46)])
        end(c,pink,[(.32,.286),(.692,.496),(.75,.511),(.722,.43),(.54,.285)],s)

def i20(c):
    b,f,a=c.B,c.F,c.A
    k.paint('#a7d6ec')
    k.rims('#31343d')
    cabin=[(-.944,.752,.826),(-.19,.623,c.H-.078),(.973,.617,c.H-.095),(b-.038,.693,.964)]
    k.shell(c,[(f,.842,.706,.697),(f+.111,.937,.776,.736),(f+.344,.978,.815,.775),(-a,1,.854,.809),
               (-.951,.938,.866,.831),(-.285,.931,.871,.84),(.554,.939,.93,.902),(a,1,.987,.948),
               (b-.347,.982,.994,.981),(b-.108,.939,.961,.945),(b,.877,.897,.888)],cabin,'box')
    base(c,cabin,'I20 N','11',(.455,.266),.442)
    hatch_wing(c,.974,b-.038)
    end(c,'gap',[(-.584,.604),(-.326,.244),(.326,.244),(.584,.604),(.306,.68),(-.306,.68)],1,False,.016,.027)
    for j in range(8):
        box('dark',(0,f-.023,.294+.045*j),(.657+.052*j,.009,.009))
    end(c,'dark',[(-.797,.87),(-.361,.674),(.361,.674),(.797,.87),(.414,.812),(-.414,.812)])
    line(c,'red',[(-.704,.81),(.704,.81)],1,.011)
    badge('I20 N',b+.026,.603,.361,.071,'gap')
    for s in [-1,1]:
        end(c,'gap',[(.41,.641),(.744,.707),(.78,.57),(.586,.498)],s,False,.015,.022)
        line(c,'lens',[(.45,.639),(.693,.669),(.74,.644),(.623,.562)],s,.015,False)
        end(c,'gap',[(.526,.222),(.747,.206),(.782,.529),(.655,.473)],s,False)
        end(c,orange,[(.451,.2),(.797,.173),(.8,.222),(.55,.263)],s,False,.025)
        end(c,'gap',[(.383,.811),(.779,.891),(.775,.682),(.669,.606),(.606,.727)],s,lip=.017)
        line(c,'red',[(.397,.814),(.741,.859),(.707,.799),(.572,.778),(.668,.728),(.687,.649)],s,.019)
        strip('red',s,[(b-.227,.837,.864),(b-.036,.703,.88),(b,.723,.852)])
        strip(blue,s,[(-.885,.19,.437),(-.782,.177,.499),(-.043,.21,.668),(.646,.554,.871),(.918,.728,.912)])
        strip(orange,s,[(-.852,.348,.5),(-.654,.418,.57),(.262,.711,.82),(.623,.784,.822)],.011)
        strip(orange,s,[(-.883,.196,.235),(.176,.17,.262),(.646,.307,.418),(.812,.519,.629)])
        strip(blue,s,[(a-.262,.797,.876),(a+.09,.759,.926),(b-.325,.591,.931),(b-.015,.243,.689)])
        end(c,blue,[(.539,.57),(.829,.69),(.789,.21),(.337,.243)],s)
        end(c,orange,[(.617,.415),(.775,.553),(.711,.245),(.455,.274)],s,d=.018)
        hood(blue,s,[(f+.044,.19,.501),(-1.572,.102,.336),(-.977,.04,.145)])
        hood(orange,s,[(f+.115,.43,.465),(-1.38,.238,.291),(-1.07,.154,.186)],.014)

def t16(c):
    b,f,a=c.B,c.F,c.A
    k.paint('#e9e7dd')
    k.rims('#e5e2d3')
    cabin=[(-.96,.71,.817),(-.362,.602,c.H-.049),(.836,.602,c.H-.048),(b-.074,.656,.93)]
    k.shell(c,[(f,.861,.726,.718),(f+.09,.91,.743,.728),(f+.23,.96,.774,.747),
               (-a,1,.819,.776),(-.886,.935,.852,.824),(-.555,.903,.845,.81),
               (.376,.906,.875,.857),(.803,.965,.91,.886),(a,1,.938,.927),
               (b-.212,.99,.941,.941),(b-.055,.961,.921,.936),(b,.917,.889,.9)],cabin,'box')
    base(c,cabin,'205 T16','03',(-.424,.235),.507)
    # Short, squared nose, slatted grille and outboard amber lenses.
    grille(c,.609,.326,.096,.027)
    grille(c,.311,.36,.093,-.021)
    box('dark',(0,f-.016,.457),(1.495,.052,.077),.009)
    box('dark',(0,b+.016,.396),(1.575,.042,.071),.011)
    grille(c,.696,.532,.103,0,True)
    badge('205',b+.025,.716,.203,.065,'steel',.341)
    for j in range(3):
        box('paint',(0,f-.028,.551+j*.052),(.66,.019,.011))
    # Two-stage rear aero and large air intakes over the rear arches.
    aerofoil('dark',c.W-.056,b-.397,c.H-.146,.4,.077)
    aerofoil('paint',c.W-.078,b-.22,c.H-.057,.248,.041)
    for s in [-1,1]:
        x=.596*s
        rod('gap',(x,.997,c.H-.121),(x,b-.325,c.H-.114),.039)
        rod('gap',(x,b-.112,.93),(x,b-.126,c.H-.063),.027)
        fin(s,c.W-.057,'dark',[(b-.417,c.H-.164),(b-.377,c.H-.072),(b+.03,c.H),(b+.027,c.H-.158)])
        end(c,'gap',[(.347,.523),(.66,.504),(.695,.699),(.371,.706)],s,False,.012,.025)
        end(c,'lens',[(.372,.537),(.59,.536),(.613,.683),(.387,.692)],s,False,.019)
        end(c,'amber',[(.602,.536),(.654,.521),(.682,.681),(.621,.695)],s,False,.021)
        end(c,'gap',[(.439,.238),(.713,.238),(.686,.399),(.443,.399)],s,False)
        if not c.low:
            for j in range(6):
                line(c,'steel',[(.388+j*.034,.541),(.399+j*.034,.686)],s,.004,False)
        end(c,'dark',[(.535,.571),(.792,.57),(.801,.861),(.535,.845)],s)
        for z,h,m in [(.594,.075,'red'),(.682,.051,'lens'),(.74,.096,'red')]:
            end(c,m,[(.553,z),(.775,z),(.785,z+h),(.553,z+h)],s,d=.019)
        strip('red',s,[(b-.173,.632,.721),(b,.593,.749)])
        # A flared snorkel leading into the rear pod.
        rows=[]
        for y,x1,x2,z1,z2 in [(.575,.67,.85,.701,1.007),(.647,.669,.884,.752,1.016),(.974,.656,.891,.813,1.011),(1.351,.664,.851,.894,.962)]:
            rows.append([(x*s,y,z) for x,z in [(x1,z1),(x2,z1),(x2,z2-.055),(x2-.049,z2),(x1,z2)]])
        loft('paint',rows,True)
        panel('gap',rows[0])
        for j in range(5):
            box('dark',(.755*s,.568,.764+.043*j),(.149,.015,.01))
        strip('gap',s,[(-.814,.273,.337),(.21,.292,.36),(.64,.478,.563)])
        for j,m in enumerate([blue,'brake',gold]):
            height=.064*j
            strip(m,s,[(-.85,.401+height,.461+height),(-.351,.373+height,.433+height),
                       (.283,.246+height,.31+height),(.541,.655+height,.72+height)],.01)
            hood(m,s,[(f+.03,.409+.052*j,.458+.052*j),(-1.181,.071+.052*j,.119+.052*j),(-.97,.036+.052*j,.08+.052*j)])
            end(c,m,[(.244,.456+height*.5),(.527,.479+height*.5),(.527,.507+height*.5),(.244,.483+height*.5)],s)
        for i in range(4):
            y=b-.455+i*.059
            strip('gap',s,[(y,.548,.672),(y+.024,.59,.687)],.012)
        if not c.low:
            for j in range(4):
                y=f+.105+j*.046
                box('dark',(s*.768,y,.281),(.103,.029,.164),.006,(0,0,s*.17))

def evo6(c):
    b,f,a=c.B,c.F,c.A
    k.paint('#d8101a')
    k.rims('#eeeae0')
    cabin=[(-.886,.733,.827),(-.162,.61,c.H-.039),(.827,.622,c.H-.044),(1.579,.711,.948)]
    k.shell(c,[(f,.822,.718,.687),(f+.091,.93,.732,.708),(f+.27,.971,.768,.735),
               (-a,1,.829,.793),(-.901,.951,.86,.829),(-.45,.911,.864,.836),(.35,.917,.89,.878),
               (.785,.943,.91,.893),(a,1,.951,.935),(1.623,.971,.965,.953),
               (b-.21,.936,.931,.921),(b-.091,.917,.91,.901),(b,.877,.862,.881)],cabin,'box')
    base(c,cabin,'EVO VI','01',(.49,.228),.534)
    grille(c,.618,.31,.076,.039)
    grille(c,.326,.411,.123,-.069)
    badge('EVOLUTION',b+.023,.69,.506,.045,'steel')
    # Intercooler, close-set driving lights, double-plane high boot spoiler.
    box('steel',(0,f-.026,.319),(.678,.009,.162))
    for j in range(6):
        box('dark',(0,f-.032,.257+.025*j),(.664,.006,.009))
    aerofoil('paint',.708,b-.438,1.164,.315,.026)
    aerofoil('dark',.687,b-.298,1.249,.252,.023)
    box('red',(0,b-.116,1.181),(.371,.02,.018))
    for s in [-1,1]:
        fin(s,.671,'paint',[(b-.469,.913),(b-.366,1.219),(b-.047,1.291),(b-.086,.893)],.04)
        fin(s,.715,'dark',[(b-.341,1.102),(b-.32,1.181),(b-.087,1.224),(b-.124,1.124)])
        end(c,'gap',[(.325,.678),(.687,.711),(.713,.574),(.447,.513)],s,False,.012,.017)
        end(c,'lens',[(.351,.667),(.633,.691),(.635,.567),(.455,.543)],s,False,.017)
        end(c,'amber',[(.642,.692),(.678,.696),(.694,.573),(.646,.563)],s,False,.019)
        if not c.low:
            for j in range(2):
                x=s*(.443+j*.12)
                rod('steel',(x,f-.018,.612),(x,f-.022,.612),.055,15)
                rod('lens',(x,f-.022,.612),(x,f-.028,.612),.042,15)
        x=s*.561
        for m,depth,r in [('gap',.018,.124),('steel',.024,.099),('lens',.028,.082)]:
            rod(m,(x,f,.303),(x,f-depth,.303),r,20)
        end(c,'gap',[(.306,.803),(.721,.814),(.74,.624),(.445,.595),(.32,.635)],s,lip=.018)
        end(c,'red',[(.325,.794),(.704,.797),(.722,.653),(.443,.621),(.357,.649)],s,d=.018)
        end(c,'lens',[(.408,.741),(.678,.749),(.671,.699),(.439,.685)],s,d=.023)
        strip('red',s,[(b-.216,.724,.776),(b-.067,.665,.821),(b,.635,.799)])
        # Curved, split ribbon paint over the quarter panels.
        strip(white,s,[(-.91,.256,.345),(-.74,.248,.36),(.073,.23,.476),(.481,.352,.716),
                       (.891,.61,.876),(1.18,.769,.904),(1.454,.713,.892),(b-.078,.448,.629)])
        strip('dark',s,[(-.799,.198,.235),(-.37,.188,.222),(.13,.197,.257),(.59,.343,.451),(.918,.523,.686)],.012)
        strip(white,s,[(-.882,.681,.711),(-.575,.721,.783),(.266,.81,.841)],.008)
        hood(white,s,[(f+.03,.029,.145),(-1.813,.063,.259),(-1.54,.185,.36),(-1.006,.426,.491)])
        for j in range(5):
            y=f+.581+j*.062
            hood('dark',s,[(y,.035,.283),(y+.035,.046,.246)],.017)
        end(c,white,[(.36,.257),(.774,.37),(.773,.543),(.26,.315)],s)
        if not c.low:
            tube('gap',[(s*.638,y,top(.638,y)+.005) for y in [1.523,b-.5,b-.11,b-.014]],.004)
            for j in range(4):
                box('gap',(.813*s,f+.169+.059*j,.344),(.014,.019,.168),0,(-.25,0,0))

def build(c):
    {'puma':puma,'i20':i20,'t16':t16,'evo6':evo6}[c.id](c)
