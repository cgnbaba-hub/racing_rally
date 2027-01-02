"""Five independent GT studies. Metres, lateral / longitudinal / up."""
from copy import copy
from math import sin, cos, pi
import kit as k
from kit import mix, seq, top, side, width, panel, box, ell, loft, tube, rod
from trim import badge

# Front and rear sections are tied to the physical axles. Each profile defines
# stations along the longitudinal axis, half breadth, shoulder and spine.
def body(c):
    F, B, A, H = c.F, c.B, c.A, c.H
    if c.id == 'pista':
        k.paint('#d41814')
        k.rims('#38393b')
        P = [(F,.76,.414,.405),(F+.056,.856,.497,.446),(F+.166,.921,.562,.493),
             (-A-.46,.97,.695,.568),(-A-.22,.99,.802,.64),(-A,1,.844,.689),
             (-A+.2,.991,.837,.74),(-.875,.944,.793,.775),(-.56,.912,.776,.792),
             (-.04,.894,.79,.82),(.32,.903,.811,.826),(.709,.952,.87,.839),
             (A-.2,.996,.927,.862),(A,1,.941,.875),(A+.25,.998,.929,.883),
             (B-.28,.979,.884,.879),(B-.12,.957,.849,.87),(B-.041,.92,.843,.875),(B,.868,.811,.841)]
        K=[(-1.057,.741,.754),(-.184,.562,H-.037),(.384,.546,H-.032),(1.502,.635,.884)]
    elif c.id == '720s':
        k.paint('#ffb00c')
        k.rims('#36353a')
        P=[(F,.654,.366,.411),(F+.04,.736,.42,.438),(F+.123,.84,.51,.495),
           (F+.224,.919,.565,.527),(-A-.38,.962,.695,.593),(-A-.17,.992,.801,.672),
           (-A,1,.85,.71),(-1.12,.98,.843,.754),(-.82,.927,.788,.792),(-.4,.874,.771,.826),
           (.082,.871,.801,.821),(.483,.904,.852,.83),(.84,.973,.919,.851),(A,1,.956,.883),
           (A+.266,.985,.935,.877),(B-.37,.954,.896,.863),(B-.138,.932,.836,.841),
           (B-.044,.886,.801,.822),(B,.825,.763,.802)]
        K=[(-1.127,.718,.764),(-.219,.515,H-.051),(.372,.491,H-.015),(1.566,.565,.906)]
    elif c.id == 'sto':
        k.paint('#056ba1')
        k.rims('#282932')
        P=[(F,.833,.387,.382),(F+.09,.926,.463,.435),(-A-.41,.991,.712,.597),
           (-A-.135,.999,.823,.697),(-A,1,.84,.732),(-1.009,.97,.815,.802),
           (-.61,.939,.794,.831),(.043,.914,.818,.825),(.46,.941,.853,.844),
           (.964,.99,.912,.865),(A,1,.927,.864),(A+.388,.994,.896,.85),
           (B-.165,.977,.852,.841),(B-.043,.949,.802,.82),(B,.908,.776,.801)]
        K=[(-1.227,.743,.761),(-.097,.598,H-.057),(.474,.612,H-.054),(1.577,.703,.87)]
    elif c.id == 'amgblack':
        k.paint('#abb1b5')
        k.rims('#2e3031')
        P=[(F,.76,.543,.61),(F+.046,.877,.631,.682),(F+.158,.936,.689,.713),
           (-A-.461,.965,.801,.77),(-A-.206,.976,.866,.817),(-A,.992,.911,.85),
           (-A+.184,.984,.909,.876),(-.843,.944,.886,.902),(-.522,.913,.871,.906),
           (.0,.894,.881,.896),(.442,.907,.886,.902),(.958,.975,.94,.899),
           (A,1,.977,.905),(A+.239,.994,.969,.912),(B-.478,.963,.927,.907),
           (B-.208,.938,.871,.91),(B-.076,.908,.845,.896),(B,.846,.818,.859)]
        K=[(-.533,.744,.916),(.132,.557,H-.04),(.717,.564,H-.03),(1.765,.658,.944)]
    else:
        k.paint('#f5f4ee')
        k.rims('#29292e')
        P=[(F,.838,.598,.665),(F+.061,.898,.653,.711),(F+.23,.975,.75,.758),
           (-A-.342,.995,.87,.803),(-A,.998,.903,.837),(-1.094,.989,.911,.872),
           (-.745,.972,.912,.914),(-.421,.969,.931,.943),(.221,.953,.953,.969),
           (.666,.963,.967,.989),(A-.213,.996,1.002,1.021),(A,1,1.014,1.023),
           (B-.277,.979,.985,1.013),(B-.106,.949,.971,1.005),(B,.889,.92,.971)]
        K=[(-.88,.765,.925),(-.11,.622,H-.025),(.545,.618,H-.039),(1.578,.738,1.03)]
    k.shell(c,P,K,'box' if c.id in ('sto','gtr') else 'round')
    return K

def deck(x,y,d=.009):
    return x,y,top(x,y)+d

def stripe(a,b,x,w,mat,steps=12):
    loft(mat,[[deck(v,mix(a,b,t),.012) for v in (x-w/2,x,x+w/2)]
              for t in seq(steps)])

def face(c,s,front=False):
    orient=-1 if front else 1
    def pos(x,z,d=.017):
        return s*x,(c.F if front else c.B)+orient*d,z
    return pos

def scoop(p,points,lip='dark',depth=.025):
    # Stepped duct surround and deep, shaded inner face.
    cx=sum(x for x,z in points)/len(points)
    cz=sum(z for x,z in points)/len(points)
    rings=[[p(mix(cx,x,scale),mix(cz,z,scale),d) for x,z in points]
           for scale,d in [(1,.003),(.958,depth),(.84,depth),(.78,.011)]]
    loft(lip,rings,True)
    panel('gap',rings[-1])

def circle(c,s,x,z,r,light=False):
    p=face(c,s)
    def ring(scale,d):
        return [p(x+r*scale*cos(i*2*pi),z+r*scale*sin(i*2*pi),d) for i in seq(12 if c.low else 26)[:-1]]
    loft('dark',[ring(1.14,.008),ring(1.09,.037),ring(.998,.044)],True)
    loft('red' if light else 'steel',[ring(1,.043),ring(.933,.051),ring(.75 if light else .872,.053)],True)
    loft('gap',[ring(.75 if light else .876,.054),ring(.727,.02)],True)
    panel('gap',ring(.73,.02))
    if light:
        loft('red',[ring(.69,.025),ring(.547,.032),ring(.36,.029)],True)
        panel('red',ring(.325,.034))
        if not c.low:
            tube('steel',[p(x+i*.46*r,z,.036) for i in (-1,1)],.005,5)

def wing(c,mat,z,w,chord,posts):
    y=c.B-.235
    for s in (-1,1):
        mount=top(posts,y-.154)
        panel('dark',[(s*posts,Y,Z) for Y,Z in
                        [(y-.24,mount-.026),(y-.087,mount-.033),(y+.075,z-.008),
                         (y+.044,z+.012),(y-.052,z-.017),(y-.139,z-.07)]])
        rod('dark',(s*posts,y-.15,mount-.03),(s*posts,y,z),.019)
        box('dark',(s*posts,y-.164,mount+.01),(.11,.162,.023),.012)
    for i in range(2 if c.id=='amgblack' else 1):
        rows=[]
        for t in seq(10 if c.low else 25):
            u=2*t-1
            depth=chord*(1-.17*abs(u))
            Y=y+.078*u*u-i*.062
            Z=z+.037*u*u-i*.069
            rows.append([(u*w,Y+depth*v,Z+h) for v,h in
                         [(-.58,-.022),(-.45,-.03),(.26,-.012),(.498,.021),
                          (.497,.031),(.32,.015),(-.34,.006),(-.577,-.006)]])
        loft(mat,rows,True)
    for s in [-1,1]:
        outline=[(-.155,-.06),(-.14,.002),(.037,.06),(.213,.069),(.215,-.074),(.14,-.096)]
        edge=[(s*(w+.002),y+v,z+h) for v,h in outline]
        panel(mat,edge)
        if c.id in ['gtr','sto']:
            tube('red' if c.id=='gtr' else '#ff6708',edge[2:4],.007,5)

def front(c,s):
    p=face(c,s,True)
    F=c.F
    model=c.id
    trim={'sto':'#ff6708','gtr':'#cf0d23'}.get(model,'dark')
    # Carbon splitter extends around the whole lower corner.
    path=[(0,F-.054),(.41,F-.054),(.69,F-.049),(.817,F+.006),(.903,F+.12),
          (.947,F+.264),(.957,F+.455)]
    loft('dark',[[(s*(x-d),y+v,z) for d,v,z in
                   [(0,0,.109),(0,0,.14),(.024,.02,.159),(.11,.146,.155),(.124,.139,.105)]] for x,y in path],True)
    if trim!='dark':tube(trim,[(s*x,y-.002,.125) for x,y in path],.008,5)
    if model == 'amgblack':
        scoop(p,[(0,.152),(.378,.161),(.538,.209),(.524,.469),(.442,.542),(.255,.568),(0,.572)])
        for j in range(1,8):
            x=.062*j
            rod('steel',p(x,.214,.037),p(x+.005,.527-.048*(j/7)**3,.037),.009,6)
        scoop(p,[(.523,.169),(.787,.171),(.788,.38),(.659,.432),(.576,.392)])
        for z in [.232,.304]:rod('dark',p(.583,z,.033),p(.755,z,.033),.014)
    elif model=='gtr':
        scoop(p,[(0,.151),(.48,.151),(.535,.216),(.469,.397),(.541,.56),(.413,.619),(0,.619)])
        tube('steel',[p(*v,.031) for v in [(.545,.568),(.343,.394),(.293,.378),(0,.376)]],.016,6)
        scoop(p,[(.543,.164),(.76,.18),(.788,.413),(.628,.485),(.571,.428)])
        tube('lens',[p(*v,.034) for v in [(.736,.246),(.72,.341),(.676,.377)]],.011)
    elif model=='sto':
        scoop(p,[(0,.15),(.475,.155),(.746,.177),(.802,.311),(.731,.342),(.524,.339),(.317,.209),(0,.206)])
        tube(trim,[p(*v,.033) for v in [(0,.234),(.316,.234),(.538,.364),(.76,.364)]],.018)
    elif model=='pista':
        scoop(p,[(0,.135),(.701,.155),(.755,.21),(.705,.335),(.535,.331),(.364,.276),(0,.28)])
        tube('paint',[p(*v,.034) for v in [(.17,.303),(.25,.242),(.31,.205),(.57,.18),(.715,.186)]],.02)
        if s==1:
            scoop(p,[(-.179,.291),(.179,.291),(.14,.376),(-.14,.376)])
    else:
        scoop(p,[(0,.128),(.567,.149),(.632,.196),(.584,.28),(.385,.247),(0,.231)])
        tube('paint',[p(*v,.027) for v in [(0,.273),(.193,.28),(.34,.306),(.446,.333)]],.024)
    if not c.low and model in ['pista','720s','gtr']:
        for j in range(4):
            z=.172+j*.016
            rod('dark',p(.011,z,.019),p(.28,z,.019),.003,4)
    # Variable-width lamp wells follow each fender crown.
    sections={
        'pista':[(.115,.526,.556),(.154,.524,.68),(.21,.565,.754),(.34,.709,.793),(.69,.802,.862),(.755,.837,.841)],
        '720s':[(.054,.45,.48),(.114,.412,.667),(.234,.435,.768),(.366,.579,.807),(.441,.733,.795),(.466,.76,.772)],
        'sto':[(.141,.459,.552),(.241,.535,.76),(.338,.64,.797),(.521,.818,.836)],
        'amgblack':[(.051,.446,.553),(.104,.45,.711),(.169,.503,.788),(.278,.676,.832),(.351,.789,.799)],
        'gtr':[(.106,.492,.521),(.124,.477,.71),(.251,.571,.804),(.44,.706,.84),(.568,.812,.826)]
    }[model]
    def light(t,q,h):
        v=t*(len(sections)-1)
        j=min(len(sections)-2,int(v))
        y,a,b=[mix(x,X,v-j) for x,X in zip(sections[j],sections[j+1])]
        return deck(s*mix(a,b,q),F+y,h)
    steps=9 if c.low else 23
    loft('gap',[[light(t,q,.012) for q in seq(4)] for t in seq(steps)])
    for q in [0,1]:
        tube('dark',[light(t,q,.018) for t in seq(steps)],.01,5)
    if model=='sto':
        for path in [[(.088,.06),(.332,.52),(.824,.49)],[(.332,.52),(.32,.921)]]:
            tube('lens',[light(t,q,.028) for t,q in path],.011)
    elif model=='720s':
        tube('lens',[light(t,.146,.029) for t in seq(steps)],.011)
        tube('lens',[light(t,.862,.029) for t in seq(steps)[2:-2]],.005)
        ell('steel',light(.48,.347,.026),(.047,.058,.021),(.41,0,0),12)
        ell('lens',light(.48,.347,.041),(.033,.045,.016),(.41,0,0),10)
    else:
        tube('lens',[light(t,.86,.026) for t in seq(steps)[1:-1]],.009,6)
        for t in [.319,.48]:
            ell('steel',light(t,.395,.021),(.044,.037,.017),(.48,0,0),10)
            ell('lens',light(t,.395,.032),(.03,.029,.013),(.48,0,0),10)
        if model=='pista':
            for i in range(6):
                ell('lens',light(.62+i*.05,.565,.024),(.012,.013,.008),n=7)

def sidework(c,s,K):
    def p(y,z,d=.008):
        return s*(side(y,z)+d),y,z
    def skin(mat,path,d=.008):
        loft(mat,[[p(y,a,d),p(y,b,d)] for y,a,b in path])
    # Creased rocker, wheel wake and door contours.
    stop=c.A-c.R-.04
    sill=[(-stop,.275),(-stop+.181,.198),(-.21,.182),(.23,.175),(stop-.199,.224),(stop,.332)]
    loft('dark',[[p(y,z,h) for z,h in [(.103,-.064),(.107,.017),(.139,.024),(a,.019),(a+.008,-.034)]] for y,a in sill],True)
    if c.id in ['gtr','sto']:
        tube('red' if c.id=='gtr' else '#ff6708',[p(y,.144,.026) for y,a in sill],.014,6)
    a,b={
        'gtr':(-.83,.618),'amgblack':(-.44,.735),'720s':(-.883,.365),
        'pista':(-.813,.414),'sto':(-.844,.491)}[c.id]
    shoulder=top(width(a)*.842,a)
    tube('gap',[p(y,z,.006) for y,z in [(a,shoulder-.068),(a-.021,.576),(a,.348),(a+.071,.227),
                                        (a+.228,.203),(b-.244,.201),(b-.089,.297),(b,.578),(b,top(width(b)*.82,b)-.084)]],.0033,5)
    h=top(width(b)*.814,b)-.136
    ell('dark',p(b-.113,h,.008),(.013,.081,.015),n=10)
    if c.id=='720s':
        profile=[(-.906,.35,.359),(-.481,.254,.297),(.029,.26,.332),(.502,.29,.535),(.796,.467,.729),(.93,.639,.765)]
        skin('gap',profile)
        loft('paint',[[p(y,b-.08,.012),p(y,b-.014,.036),p(y,b+.018,.025),p(y,b+.099,-.019)] for y,a,b in profile])
        tube('dark',[p(y,b,.02) for y,a,b in profile],.012)
    elif c.id=='sto':
        profile=[(-.09,.245,.256),(.336,.221,.295),(.574,.264,.503),(.928,.402,.712),(.921,.541,.584)]
        skin('gap',profile[:-1])
        tube('#ff6708',[p(y,a,.027) for y,a,b in profile[:-1]],.016)
        tube('dark',[p(y,b,.037) for y,a,b in profile[:-1]],.034)
        # Race-number panel.
        skin('#ff6708',[(-.81,.234,.327),(-.731,.2,.331),(-.307,.194,.269),(-.018,.182,.185)],.013)
        for path in [[(-.476,.568),(-.338,.564),(-.381,.414)],[(-.299,.564),(-.156,.56),(-.208,.413)]]:
            tube('#edf2f0',[p(y,z,.016) for y,z in path],.013,5)
    elif c.id=='pista':
        profile=[(-.183,.437,.444),(.243,.506,.581),(.526,.528,.663),(.646,.509,.706),(.782,.473,.719),(.912,.401,.695)]
        skin('gap',profile)
        tube('paint',[p(y,z,.028) for y,z in [(.21,.412),(.415,.488),(.668,.543),(.853,.543),(.931,.538)]],.028)
        tube('dark',[p(y,b,.022) for y,a,b in profile],.013)
        for i in range(4):
            y=.764+i*.041
            rod('dark',p(y,.472,.018),p(y+.042,.66,.018),.006)
    elif c.id=='amgblack':
        skin('gap',[(-.903,.368,.738),(-.781,.419,.726),(-.667,.594,.706),(-.491,.693,.697)])
        for y in [-.81,-.751,-.692]:
            rod('dark',p(y-.035,.514,.014),p(y,.728,.014),.013)
        tube('steel',[p(y,z,.023) for y,z in [(-.89,.702),(-.628,.688),(-.482,.694)]],.009)
    else:
        skin('dark',[(-.989,.203,.686),(-.91,.219,.67),(-.802,.673,.687)])
        tube('steel',[p(y,z,.015) for y,z in [(-.975,.32),(-.911,.644),(-.777,.669)]],.009)
    if c.low:return
    path=[(-c.A-.33,.49),(-c.A,.503),(-c.A+.403,.465),(K[0][0],.494)]
    tube('gap',[deck(s*x,y,.011) for y,x in path],.004,5)
    if c.id in ['sto','amgblack']:
        for j in range(5):
            y=-c.A-.248+j*.072
            loft('gap',[[deck(s*x,y+v,.014) for x in [.683,.737,.791,.847]] for v in [-.016,.022]])
            tube('dark',[deck(s*x,y+.019,.019) for x in [.683,.739,.794,.847]],.009,5)

def back(c,s):
    p=face(c,s)
    B=c.B
    sto=c.id=='sto'
    gtr=c.id=='gtr'
    if c.id=='pista':
        scoop(p,[(.079,.509),(.391,.526),(.603,.519),(.799,.55),(.822,.677),(.721,.77),(.492,.737),(.214,.65)])
        circle(c,s,.656,.657,.105,True)
        circle(c,s,.445,.419,.061)
        tube('red',[p(.639,.436,.022),p(.76,.454,.02)],.009,5)
        tube('gap',[p(.387,.67,.027),p(.524,.722,.029)],.009,6)
    elif c.id=='720s':
        scoop(p,[(0,.42),(.283,.394),(.635,.338),(.782,.424),(.809,.601),(.693,.705),(.338,.685),(0,.694)])
        circular=[(.317,.64),(.437,.656),(.611,.656),(.721,.65),(.766,.613),(.781,.554),(.706,.541),(.581,.546)]
        tube('red',[p(x,z,.043) for x,z in circular],.014,6)
        circle(c,s,.219,.582,.078)
        tube('paint',[p(x,z,.033) for x,z in [(.102,.686),(.351,.734),(.703,.752),(.792,.718)]],.019)
        tube('red',[p(.64,.282,.029),p(.74,.288,.029)],.007)
    elif sto:
        scoop(p,[(.036,.365),(.732,.362),(.892,.535),(.855,.691),(.362,.674),(.234,.626),(.022,.612)])
        for x in [.391,.524,.657]:
            tube('red',[p(x-.036,.628,.046),p(x+.037,.597,.046),p(x+.119,.597,.046)],.011,6)
            tube('red',[p(x-.033,.558,.046),p(x+.037,.597,.046)],.009,6)
        circle(c,s,.275,.48,.078)
        tube('#ff6708',[p(x,z,.039) for x,z in [(.31,.302),(.621,.302),(.765,.246),(.851,.287)]],.013)
        tube('red',[p(.646,.398,.031),p(.759,.397,.031)],.007,6)
    elif gtr:
        scoop(p,[(.484,.494),(.629,.427),(.82,.445),(.843,.669),(.788,.687),(.519,.586)])
        circle(c,s,.478,.766,.083,True)
        circle(c,s,.703,.782,.111,True)
        for x in [.573,.728]:circle(c,s,x,.286,.072)
        tube('red',[p(.456,.176,.034),p(.694,.15,.032),p(.822,.182,.03)],.009)
        tube('dark',[p(x,z,.028) for x,z in [(0,.587),(.244,.587),(.313,.635),(.799,.635)]],.011)
    else:
        pts=[(.208,.675),(.316,.694),(.601,.729),(.796,.724)]
        tube('gap',[p(x,z,.025) for x,z in pts],.043,8)
        for dz in [-.016,.014]:
            tube('red',[p(x,z+dz,.059) for x,z in pts],.009)
        scoop(p,[(.283,.332),(.651,.321),(.797,.384),(.813,.604),(.63,.57),(.39,.482)])
        for j in range(4):
            z=.382+j*.041
            tube('dark',[p(max(.482,.33+j*.087),z,.029),p(.731,z+.017,.027)],.005,5)
        for x in [.563,.716]:
            box('steel',p(x,.241,.039),(.142,.062,.106),.021)
            box('gap',p(x,.241,.061),(.12,.027,.084),.019)
    hi=.354 if not (gtr or c.id=='amgblack') else .319
    # Rear carbon tray, diffuser strakes and the paint lip over its upper edge.
    loft('dark',[[p(x,z,d) for z,d in [(.127,-.152),(.11,.042),(.129,.055),(.219,.038),
                                        (h,.017),(h+.011,-.026)]]
                 for x,h in [(0,hi),(.253,hi-.034),(.515,hi),(.702,hi+.008),(.828,hi-.094)]],True)
    for x in [.149,.313,.47,.772]:
        box('gap',(s*x,B-.076,.163),(.018,.297,.159),.007,(.131,0,0))
    if c.id in ['720s','pista','sto']:
        # Cooling louvres on the rear buttresses.
        for j in range(6):
            y=1.632+j*.059
            loft('gap',[[deck(s*x,y+v,.012) for x in [.352,.427,.495,.569]] for v in [-.019,.021]])
            if not c.low:
                tube('dark',[deck(s*x,y+.02,.021) for x in [.352,.427,.495,.569]],.008,5)

def build(c):
    c=copy(c)
    if c.id=='ms720': c.id='720s'
    c.B-=.076
    c.F+=.054
    K=body(c)
    for s in [-1,1]:
        front(c,s)
        sidework(c,s,K)
        back(c,s)
        if c.id=='pista':
            for a,b in [(c.F,K[0][0]),(K[-1][0],c.B)]:
                stripe(a,b,s*.082,.034,'#f9f3e2')
                stripe(a,b,s*.028,.054,'#132947')
        elif c.id=='amgblack':
            stripe(-1.805,-.765,s*.285,.254,'gap')
            for j in range(7):
                y=-1.634+j*.112
                tube('dark',[deck(s*x,y,.033) for x in [.153,.26,.397]],.019,6)
        elif c.id=='gtr':
            loft('gap',[[deck(s*x,y,.01) for x in [a,b]] for y,a,b in
                        [(-1.923,.291,.412),(-1.799,.319,.404),(-1.567,.359,.367)]])
        elif c.id=='sto':
            for y in [-1.826,-1.695]:
                loft('gap',[[deck(s*x,y+v,.013) for x in [.191,.242,.301,.352]] for v in [0,.089]])
    if c.id=='sto':
        wing(c,'dark',c.H-.104,.89,.281,.397)
        ell('dark',(0,.544,c.H-.091),(.135,.509,.116),n=16)
        panel('dark',[(0,.544,c.H-.013),(0,1.872,.973),(0,1.85,.841),(0,.448,.852)])
    elif c.id=='amgblack':
        wing(c,'dark',c.H-.117,.876,.295,.365)
        ell('dark',(0,c.F-.058,.383),(.133,.029,.133),n=16)
        tube('steel',[(.107*cos(i*pi*2),c.F-.089,.383+.107*sin(i*pi*2)) for i in seq(17)[:-1]],.01,5,True)
    elif c.id=='gtr':
        wing(c,'dark',1.218,.819,.227,.493)
    else:
        for s in [-1,1]:
            tube('dark',[deck(s*x,c.B-.028,.009) for x in [0,.155,.295,.419,.59,.68,.753]],.013)
    z,title={'pista':(.436,'488 PISTA'),'720s':(.351,'720S'),'sto':(.455,'STO'),'gtr':(.496,'GT R'),'amgblack':(.458,'AMG GT')}[c.id]
    box('dark',(0,c.B+.028,z),(.429,.041,.134),.015)
    box('#e4e8e2',(0,c.B+.052,z),(.386,.008,.096),.003)
    badge(title,c.B+.058,z,.298,.066)
