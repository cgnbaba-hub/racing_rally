import math
from math import sin,cos,sqrt,pi,atan2
from mathutils import Vector,Euler
from collections import defaultdict
tau=2*pi
def mix(a,b,t): return a+(b-a)*t
def unit(x): return min(1,max(0,x))
def seq(n): return [i/n for i in range(n+1)]
def start(c):
 global groups,group,low,car,colors
 car=c
 groups=defaultdict(list)
 group='Body'
 low=c.low
 colors={'dark':'#23252a','gap':'#080a0c','steel':'#b7c2cd','glass':'#243846','crystal':'#7f99a1','lens':'#edfaff','red':'#eb0b16','amber':'#ff8507','tyre':'#161719','disc':'#69737d','brake':'#dc3212','rim':'#bac0cf','paint':'#1246ce','seat':'#252630'}
def paint(h): colors['paint']=h
def rims(h): colors['rim']=h
def add(m,pts,faces,smooth=True):
 groups[group].append((m,[tuple(p) for p in pts],list(faces),smooth))
def panel(mat,points):
 add(mat,points,[tuple(range(len(points)))],False)
def loft(mat,rows,closed=False):
 n=len(rows[0])
 add(mat,[pt for row in rows for pt in row],[(i+j,i+(j+1)%n,i+(j+1)%n+n,i+n+j) for i in range(0,(len(rows)-1)*n,n) for j in range(n if closed else n-1)])
def transform(pts,center,rot):
 M=Euler(rot).to_matrix()
 C=Vector(center)
 return [M@Vector(p)+C for p in pts]
def box(mat,center,size,bevel=0,rot=(0,0,0)):
 d=[v*.5 for v in size]
 b=min(bevel,.94*min(d))
 r=tuple(rot)
 if b<=0 or low:
  p=[(x*d[0],y*d[1],z*d[2]) for z in [-1,1] for y in [-1,1] for x in [-1,1]]
  add(mat,transform(p,center,r),[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)],False)
  return
 pts=[];ids={};faces=[]
 def v(i,j,k):
  idx=(i,j,k)
  if idx not in ids:
   ids[idx]=len(pts)
   normal=Vector([s/2 if abs(s)==2 else 0 for s in idx]).normalized()
   pts.append(tuple(math.copysign(d[t]-b,s)+normal[t]*b for t,s in enumerate(idx)))
  return ids[idx]
 for axis in range(3):
  for s in [-2,2]:
   a=[-2,-1,1,2]
   for u,U in zip(a,a[1:]):
    for w,W in zip(a,a[1:]):
     q=[]
     for j,k in [(u,w),(U,w),(U,W),(u,W)]:
      P=[s,j,k]; q.append(v(*(P[-axis:]+P[:-axis])))
     faces.append(q if s>0 else q[::-1])
 add(mat,transform(pts,center,r),faces)
def ell(mat,center,radii,rot=(0,0,0),n=16):
 n=max(6,n//2) if low else n
 a,b,c=radii
 rows=[]
 for t in seq(n//2):
  z=(t-.5)*pi
  rows.append(transform([(a*cos(z)*cos(tau*i/n),b*cos(z)*sin(tau*i/n),c*sin(z)) for i in range(n)],center,rot))
 loft(mat,rows,True)
def tube(mat,points,radius,n=6,closed=False):
 points=list(map(Vector,points))
 if low:n=3 if n<=6 else max(4,n//2)
 rows=[];U=None
 for i,p in enumerate(points):
  d=(points[(i+1)%len(points) if closed else min(i+1,len(points)-1)]-points[i-1 if closed else max(i-1,0)]).normalized()
  if U is None or abs(U.dot(d))>.98: U=d.orthogonal().normalized()
  U=(U-d*U.dot(d)).normalized()
  V=d.cross(U)
  rows.append([p+radius*(U*cos(tau*j/n)+V*sin(tau*j/n)) for j in range(n)])
 if closed:rows.append(rows[0])
 else:panel(mat,rows[0][::-1]);panel(mat,rows[-1])
 loft(mat,rows,True)
def rod(mat,p1,p2,radius,n=10):tube(mat,[p1,p2],radius,n)
def spline(P,y,j):
 if y<=P[0][0]:return P[0][j]
 for i in range(len(P)-1):
  a,b=P[i:i+2]
  if y>b[0]:continue
  def slope(k):
   if k==0 or k==len(P)-1:return 0
   x,p,z=P[k-1:k+2];u=(p[j]-x[j])/(p[0]-x[0]);v=(z[j]-p[j])/(z[0]-p[0])
   return 0 if u*v<=0 else 2*u*v/(u+v)
  h=b[0]-a[0];t=(y-a[0])/h
  return mix(a[j],b[j],t*t*(3-2*t))+t*(1-t)*h*((1-t)*slope(i)-t*slope(i+1))
 return P[-1][j]
def width(y):return spline(profiles,y,1)*car.W
def ease(x):
 t=unit(x)
 return t*t*(3-2*t)

def side(y,z):
 # Flared shoulder, scooped waist and a shallow sill return.
 w=width(y)
 base=spline(profiles,y,2)-dip
 t=unit((base-z)/max(.1,base-.145))
 waist=ease((car.A-.18-abs(y))/.54)
 return w-.037*t*t+.004*sin(t*pi)**2-waist*(.047*ease((.73-z)/.33)*ease((z-.16)/.19))

def top(x,y):
 u=min(1,abs(x)/width(y))
 shoulder=spline(profiles,y,2)
 a=.758
 if u<=a:
  centre=spline(profiles,y,3)
  t=u/a
  # Mostly flat front lid, scooped out between the raised headlights.
  return mix(centre,shoulder,ease(t**2.15))-.010*sin(t*pi)**2
 return shoulder-dip*(1-sqrt(max(0,1-((u-a)/(1-a))**2)))

def shell(c,P,cabin):
 global profiles,dip
 profiles=P;dip=.098
 v=[0,.36,.56,.688,.758] if low else [0,.125,.235,.338,.427,.497,.56,.612,.659,.7,.731,.758]
 v += [.758+.242*sin(t*pi/2) for t in seq(4 if low else 10)[1:]]
 cross=[-u for u in v[:0:-1]]+v
 # Use the same strip for doors, haunches, fender crowns and bonnet.
 # No split vertex normals along the shoulder line.
 rc=c.R+.031
 Y=[p[0] for p in P if abs(abs(p[0])-c.A)>rc]
 Y+=[mix(-.81,.81,t) for t in seq(6 if low else 26)]
 if not low:
  Y += [s*(1.62+.59*t) for t in seq(20) for s in [-1,1]]
 for ax in [-c.A,c.A]:
  Y+=[ax-rc-.001,ax+rc+.001]
  Y+=[ax-rc*cos(pi*t) for t in seq(16 if low else 40)]
 Y=sorted({round(y,6) for y in Y})
 rows=[];hood=[]
 for y in Y:
  w=width(y)
  r=[(x*w,y,top(x*w,y)) for x in cross]
  for i,(x,_,z) in enumerate(r):
   f=min(ease((y+.71)*6),ease((1.73-y)*6),ease((.665-abs(x))*10))
   r[i]=(x,y,z-.365*f)
  z=spline(P,y,2)-dip
  d=abs(abs(y)-c.A)
  bottom=.145 if d>rc+.000001 else c.R+sqrt(max(0,rc**2-d*d))
  bottom=min(bottom,z-.003)
  wall=[(side(y,h),y,h) for h in [mix(bottom,z,t) for t in ([0,.32] if low else [0,.095,.21,.35,.52,.68,.82,.94])]]
  rows.append([(-x,y,h) for x,y,h in wall]+r+wall[::-1])
  hood.append(r)
 loft('paint',rows)
 # The end caps roll into the apron. Horizontal sections carry the bumper highlights.
 for idx in [0,-1]:
  r=hood[idx]
  cap=[]
  for t,d in ([(0,.115),(.33,.107),(.72,.089),(.91,.004),(.97,0),(1,0)] if idx==0 else
              [(0,.09),(.24,.047),(.525,.018),(.63,.004),(.665,0),(.71,.004),(.763,.025),(.85,.024),(.93,.015),(1,0)]):
   cap.append([(x*side(y,mix(.145,z,t))/width(y),y+d*(1 if idx==0 else -1),mix(.145,z,t)) for x,y,z in r])
  loft('paint',cap if idx==0 else cap[::-1])
  for s in [-1,1]:
   edge=[r[0 if s<0 else -1] for r in cap]
   loft('paint',[[p,(p[0],r[0][1],p[2])] for p in edge])
 for s in [-1,1]:
  for ax in [-c.A,c.A]:
   arch=[(ax-rc,.145)]+[(ax-rc*cos(t*pi),c.R+rc*sin(t*pi)) for t in seq(16 if low else 40)]+[(ax+rc,.145)]
   lip=[]
   for i,(y,z) in enumerate(arch):
    a=pi*unit((i-1)/(len(arch)-3))
    lip.append([(s*(side(y,z)+offset),y-r*cos(a),z+r*sin(a)) for offset,r in
                ([(-.31,0),(.013,0),(-.001,.039)] if low else [(-.31,0),(.008,0),(.014,.005),(.012,.021),(.008,.037),(-.004,.048)])])
   loft('dark',lip)
   panel('gap',[(s*(c.W-.31),y,z) for y,z in arch])
 box('gap',(0,0,.156),(2*(c.W-.32),c.L-.26,.045))
 box('seat',(0,.495,.55),(1.349,2.231,.136),.06)
 greenhouse(c,cabin)

def greenhouse(c,K):
 # One spine through both screens and the crown of the roof. Radius into the
 # C-pillar increases towards the back of the quarter light.
 rail=[(-1,.771,.733),(-.845,.84,.703),(-.53,1.021,.647),(-.23,1.201,.60),
       (-.086,1.265,.584),(.062,1.302,.576),(.24,1.315,.571),(.45,1.304,.566),
       (.68,1.27,.55),(.95,1.205,.538),(1.31,1.085,.523),(1.63,.974,.516),
       (1.844,.905,.512),(2,.86,.510)]
 yf,wf,hf=K[0];ys,_,hs=K[1];_,we,he=K[2];_,_,hb=K[3]
 ye=.67
 def surface(y,u):
  h=spline(rail,y,1)
  w=spline(rail,y,2)
  bow=.128*unit((.3-y)/1.05)-.07*unit((y-.35)/1.29)
  yy=y+bow*u*u
  z=h-(.043*u*u+.012*u**6)*min(ease((y+.88)/.39),ease((1.88-y)/.49))
  # Blend the ends back into the bonnet and engine cover.
  z=mix(z,top(u*w,yy)+.002,max(ease((-y-.705)/.14),ease((y-1.66)/.184)))
  return u*w,yy,z
 edges=[]
 for j,(a,b,n) in enumerate([(-.845,-.086,15),(-.086,.68,15),(.68,1.844,23)]):
  grid=[[surface(mix(a,b,t),2*u-1) for u in seq(10 if low else 26)] for t in seq(5 if low else n)]
  loft('paint' if j==1 else 'glass',grid)
  if j!=1:
   tube('gap',grid[0],.012);tube('gap',grid[-1],.012)
   if not low and j==0:
    for s in [-1,1]:
     u=.29*s
     path=[surface(-.778+.065*t,u-.3+.61*t) for t in seq(8)]
     tube('gap',[(x,y-.011,z+.008) for x,y,z in path],.008)
     rod('dark',surface(-.817,u+.175),path[4],.011)
   if not low and j==2:
    for v in seq(10)[1:-1]:
     y=mix(.76,1.81,v)
     loft('dark',[[(x,yy+.003,z+.003) for x,yy,z in [surface(y,u),surface(y+.003,u)]] for u in [i/7 for i in range(-6,7)]])
  edges.extend([r[-1] for r in grid[:-1]])
  if j==2:
   edges.extend([surface(t,1) for t in ([1.267,1.315] if low else [1.221,1.259,1.273,1.287,1.301,1.314,1.325])])
   edges.sort(key=lambda pt:pt[1])
 edges.append(grid[-1][-1])
 for sign in [-1,1]:
  windows=[];pillars=[];gutter=[];railpath=[]
  for x,y,z in edges:
   w=min(width(y)*.929,.769+.036*sin((y+.54)*1.64))
   h=top(w,y)-.003
   # Round off the rear quarter window before the engine cover.
   end=ease((y-.6)/.69)
   radius=sqrt(1-unit((y-1.075)/.174)**2)
   mid=.445-.078*end
   upper=mid+.45*radius*(1-.26*end)
   lower=mid-.445*radius*(1-.33*end)
   if y>1.249:upper=lower=mid
   if y<-.69:upper=lower=0
   def P(t):
    r=mix(w,x,t)+.027*sin(t*pi)
    return sign*r,y,mix(h,z,t)
   if y<1.256:
    windows.append([P(mix(lower,upper,t)) for t in seq(1 if low else 4)])
   pillars.append([P(mix(upper,1,t)) for t in seq(2 if low else 6)])
   gutter.append([P(0),P(lower)])
   railpath.append((sign*x,y,z))
  loft('paint',pillars)
  loft('paint',gutter)
  loft('glass',windows)
  tube('paint',railpath,.019 if low else .016,6 if low else 8)
  tube('gap',[r[0] for r in windows]+[r[-1] for r in windows[::-1]],.011,6,True)
  idx=min(range(len(windows)),key=lambda i:abs(windows[i][0][1]-.48))
  tube('dark',[(x,y+.137*t,z) for t,(x,y,z) in zip(seq(len(windows[idx])-1),windows[idx])],.026)
  y=-.445
  p=(sign*.909,y,.948)
  tube('dark',[(sign*.746,y,.846),(sign*.828,y,.913),p],.026)
  ell('paint',p,(.132,.079,.06),n=16 if low else 24)
  ell('dark',(p[0],y+.027,.931),(.131,.062,.048),n=16 if low else 22)
  ell('steel',(p[0],y+.064,.949),(.107,.022,.043),n=16 if low else 20)
  seatY=mix(ys,ye,.53)
  x=sign*.334
  z=min(hs,he)-.235
  box('seat',(x,seatY,z-.18),(.443,.139,.45),.054,(-.19,0,0))
  box('gap',(x,seatY+.063,z+.031),(.24,.123,.18),.05)
  if not low:
   for k in [-1,1]:
    box('brake',(x+k*.087,seatY-.088,z-.162),(.05,.024,.365),.009,(-.19,0,k*.08))
    box('gap',(x+k*.185,seatY-.046,z-.16),(.089,.165,.317),.043,(-.18,0,k*.2))
 box('dark',(0,yf+.256,hf-.047),(wf*1.72,.247,.132),.044)
 if not low:
  x=-.34;y=ys-.098;z=hf+.052
  tube('gap',[(x+.151*cos(i*tau/28),y+.045*sin(i*tau/28),z+.138*sin(i*tau/28)) for i in range(28)],.017,7,True)
  rod('dark',(x,y,z),(x,y-.18,z-.053),.049)
  for i in range(3):rod('dark',(x,y,z),(x+.141*cos(i*tau/3+.5),y,z+.14*sin(i*tau/3+.5)),.014)
  for k in [-1,1]:rod('steel',(k*we*.785,ye,he-.113),(-k*we*.93,ye+.08,hb-.06),.022)
def wheel(c,sign,rear):
 global group
 group='Wheel_'+('R' if rear else 'F')+('R' if sign>0 else 'L')
 r=c.R
 w=.152 if rear else .133
 rim=.266 if rear else .254
 n=24 if low else 48
 def spin(mat,P):
  loft(mat,[[(sign*x,rad*cos(tau*i/n),rad*sin(tau*i/n)) for i in range(n)] for x,rad in P[::sign]],True)
 tire=[(-w+.022,rim),(-w,rim+.028),(-w,r-.04),(-w+.013,r-.012),(-w+.032,r)]
 if not low:
  for p in [-.48,0,.48]:
   tire.extend([(p*w+dx,r-dr) for dx,dr in [(-.007,0),(-.004,.007),(.004,.007),(.007,0)]])
 if low:
  spin('tyre',[(-w,rim),(-w+.029,r),(w-.031,r),(w,r-.037),(w-.007,rim)])
  spin('tyre',[(-w,rim-.013),(w-.009,rim-.013)])
  spin('rim',[(w-.009,rim-.013),(w,rim+.004),(w-.009,rim+.004)])
 else:
  spin('tyre',tire+[(w-.032,r),(w-.013,r-.012),(w,r-.04),(w,rim+.024),(w-.009,rim),(-w+.022,rim)])
  spin('tyre',[(-w+.018,rim-.015),(w-.022,rim-.015)])
  spin('rim',[(w-.022,rim-.015),(w-.003,rim-.009),(w,rim),(w-.004,rim+.005),(w-.014,rim+.004)])
 rod('disc',(sign*(w-.083),0,0),(sign*(w-.068),0,0),rim*.777,n)
 rod('rim',(sign*(w-.081),0,0),(sign*(w-.016),0,0),.061,16)
 rod('tyre',(sign*(w-.019),0,0),(sign*(w-.009),0,0),.031,12)
 box('brake',(sign*(w-.057),-.68*rim,0),(.038,.067,.163),.018)
 count=10
 for i in range(count):
  a=i*tau/count
  def spoke_pt(rad,delta,x):return (sign*(w+x),rad*cos(a+delta),rad*sin(a+delta))
  if low:
   box('rim',spoke_pt((rim+.036)/2,0,-.024),(.022,rim-.046,.022),rot=(a,0,0))
   continue

  for j in [-1,1]:
   profiles=[(.049,.21*j,-.032,.011),(.093,.124*j,-.028,.008),(.157,.067*j,-.022,.007),(rim-.008,.224*j,-.015,.008)]
   loft('rim',[[spoke_pt(rad,da+dz/rad,x+xx) for xx,dz in [(-.016,-h),(-.016,h),(.008,h),(.012,h*.65),(.012,-h*.65),(.008,-h)]] for rad,da,x,h in profiles],True)
 if not low:
  # Ventilated brake rotors, drilled in offset pairs. Reuse the rubber shader.
  for i in range(26):
   for j in range(2):
    angle=tau*(i+j*.27)/26
    radius=rim*(.565+.119*j)
    panel('tyre',[(sign*(w-.067),radius*cos(angle)+.005*cos(tau*k/6),radius*sin(angle)+.005*sin(tau*k/6)) for k in range(6)])
  spin('disc',[(w+.0002,rim+.012),(w+.0003,rim+.014)])
  for i in range(5):
   a=i*tau/5
   rod('disc',spoke_pt(.045,0,-.015),spoke_pt(.045,0,-.008),.007,6)
  spin('tyre',[(w-.02,.04),(w-.008,.038),(w-.005,.03),(w-.008,.028)])
  spin('disc',[(w-.008,.029),(w-.005,.028),(w-.004,.023)])
  spin('tyre',[(w+.001,r-.036),(w+.003,r-.033),(w+.001,r-.032)])
  spin('disc',[(w-.067,.16),(w-.064,.159),(w-.064,.158)])
  for i in range(36):
   a=i*tau/36
   for j in [-1,1]:
    panel('gap',[(x*w,(r+.0007)*cos(a+u),(r+.0007)*sin(a+u)) for x,u in [(j*.52,0),(j*.795,.074),(j*.795,.099),(j*.52,.019)]])
 group='Body'
