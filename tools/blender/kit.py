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
 if b<=0 or (low and b<.016):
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
 if low:n=max(4,n//2)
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
def side(y,z):return width(y)*(1-.02*unit((spline(profiles,y,2)-dip-z)/max(.05,spline(profiles,y,2)-dip-.145))**2)
def top(x,y):
 u=min(1,abs(x)/width(y))
 shoulder=spline(profiles,y,2)
 a=.88 if angular else .8
 if u<=a:return mix(spline(profiles,y,3),shoulder,unit(u/a)**2.35)
 return shoulder-dip*(1-sqrt(max(0,1-((u-a)/(1-a))**2)))
def shell(c,P,cabin,style='round'):
 global profiles,dip,angular
 profiles=P;angular=style=='box';dip=.045 if angular else .10
 a=.88 if angular else .8
 cross=[0,.25,.45,.6,.7,a]+[a+(1-a)*sin(t*pi/2) for t in seq(3 if low else 7)[1:]]
 if low:cross=[v for v in cross if v not in [.25,.6]]
 Y=[p[0] for p in P]+[mix(c.F,c.B,t) for t in seq(30 if low else 74)]
 rc=c.R+.035
 for ax in [-c.A,c.A]:
  Y+=[ax+rc*sin((t-.5)*pi) for t in seq(14 if low else 32)]
 Y=sorted({round(y,6) for y in Y})
 Y=[y for i,y in enumerate(Y) if not i or y-Y[i-1]>.0001 or i==len(Y)-1]
 roof=[];S={s:[] for s in [-1,1]}
 for y in Y:
  w=width(y)
  r=[(x*w,y,top(x*w,y)) for x in [-v for v in cross[:0:-1]]+cross]
  roof.append(r)
  z=spline(P,y,2)-dip
  d=abs(abs(y)-c.A)
  bottom=.145 if d>rc+.000001 else c.R+sqrt(max(0,rc**2-d*d))
  if bottom>z-.003:bottom=z-.003
  for s in [-1,1]:
   t=[(s*side(y,h),y,h) for h in ([bottom,mix(bottom,z,.42),z] if low else [mix(bottom,z,t) for t in [0,.11,.23,.43,.67,.83,.93,1]])]
   S[s].append(t if s<0 else t[::-1])
 # The cabin well is sunk into the body rather than painted over the dashboard.
 yf,wf,hf=cabin[0];yb,wb,hb=cabin[3]
 for row in roof:
  for i,(x,y,z) in enumerate(row):
   f=min(unit((y-yf-.098)*7),unit((yb-y-.109)*7),unit((min(wf,wb)-abs(x)-.018)*9))
   row[i]=(x,y,z-.365*f)
 loft('paint',roof)
 # Matte liner under the glass.
 rows=[]
 for v in seq(8):
  y=mix(yf+.119,yb-.12,v)
  w=min(width(y)*.85,mix(wf,wb,v))-.035
  rows.append([(u*w,y,top(u*w,y)+.005) for u in [-1,-.95,-.75,-.5,0,.5,.75,.95,1]])
 for row in rows[1:-1]:
  for i in range(1,len(row)-1):
   x,y,z=row[i];row[i]=(x,y,z-.27*min(1,(len(row)-1-i)*.53,i*.53))
 loft('seat',rows)
 for s in S:loft('paint',S[s])
 for idx in [0,-1]:
  r=roof[idx]
  row=[(x*.98,y,.145) for x,y,z in r]
  loft('paint',[row,r] if idx==0 else [r,row])
 for s in [-1,1]:
  for ax in [-c.A,c.A]:
   arch=[(ax-rc,.145)]+[(ax-rc*cos(t*pi),c.R+rc*sin(t*pi)) for t in seq(14 if low else 32)]+[(ax+rc,.145)]
   arch=[(y,min(z,spline(P,y,2)-dip-.003)) for y,z in arch]
   lip=[(s*side(y,z),y,z) for y,z in arch]
   loft('gap',[[p,(s*(c.W-.33),p[1],p[2])] for p in lip])
   tube('dark' if c.id in ['gt3rs','yaris1','stratos'] else 'paint',lip,.014 if angular else .011,6)
   panel('gap',[(s*(c.W-.33),y,z) for y,z in arch])
 box('gap',(0,0,.156),(2*(c.W-.32),c.L-.15,.045))
 greenhouse(c,cabin)
def greenhouse(c,K):
 (yf,wf,hf),(ys,ws,hs),(ye,we,he),(yb,wb,hb)=K
 bow=.035 if angular else .095
 panels=[]
 for j in range(3):
  y,w,h=K[j];Y,W,H=K[j+1]
  grid=[]
  def at(u,t):
   yy=mix(y,Y,t)
   hh=mix(h,H,t)
   if c.id not in ['puma','i20','t16','evo6','gtr'] and j!=1:
    f=t if j==0 else 1-t
    hh+=.31*abs(H-h)*f**3*(1-f)*2.75
   elif j==1:hh+=.013*sin(pi*t)
   else:hh+=sin(pi*t)*(.012 if angular else .043)
   ww=mix(w,W,t)+sin(pi*t)*(.007 if angular else .024)
   k=abs(u)
   yy+=bow*k*k*mix([1,.52,-.45,-1][j],[1,.52,-.45,-1][j+1],t)
   correction=0
   if j!=1:
    a=f=(1-t if j==0 else t)
    base=hf if j==0 else hb
    correction=(top(u*ww,yy)-base+.004)*a**5
   return (ww*u,yy,hh-(.029 if angular else .051)*k**2.7*(1-(1-t if j==0 else t if j==2 else 0)**3)+correction)
  for t in seq(4 if low else 10):grid.append([at(2*u-1,t) for u in seq(10 if low else 24)])
  if j==0 and not low:
   for side in (-1,1):
    u=.24*side
    foot=at(u,.046)
    arm=at(u+.20,.145)
    rod('dark',foot,(arm[0],arm[1]-.012,arm[2]+.011),.009)
    tube('gap',[(x,y-.009,z+.011) for x,y,z in [at(u+.61*t-.145,.105+.064*t) for t in seq(9)]],.008,6)
  if j==2 and not low and c.id not in ['stratos','huayra']:
   for v in seq(10)[1:-1]:
    loft('dark',[[(x,y+.003,z+.003) for x,y,z in [at(u*.94,v),at(u*.94,v+.003)]] for u in [i/6 for i in range(-6,7)]])
  panels.append(grid)
  loft('paint' if j==1 else 'glass',grid)
  for idx in [0,-1]:
   tube('paint',[p[idx] for p in grid],.022 if j!=2 else .03,7)
  if j!=1:
   tube('gap',grid[0],.009);tube('gap',grid[-1],.009)
 for sign in [-1,1]:
  edge=[row[-1 if sign==1 else 0] for grid in panels for row in grid[:-1]]+[panels[-1][-1][-1 if sign==1 else 0]]
  rows=[]
  for x,y,z in edge:
   t=unit((y-yf)/(yb-yf))
   w=mix(wf,wb,t)+(.05 if angular else .066)*sin(t*pi)
   w=min(width(y)*.94,w)
   z0=top(w,y)-.006
   rows.append([(sign*w,y,z0),(x,y,z)])
  cut=int(len(rows)*(.805 if c.id=='gt3rs' else .765))
  loft('glass',rows[:cut+1] if sign<0 else rows[cut::-1])
  tube('gap',[r[0] for r in rows],.011)
  idx=len(rows)//2+2
  tube('dark',rows[idx],.026)
  idx=cut
  loft('paint',rows[idx:] if sign<0 else rows[:idx-1:-1])
  for i in range(idx,len(rows)):
   if i==idx:tube('paint',rows[i],.017)
  y=yf+.18*(yb-yf)
  h=top(wf,y)+.055
  if c.id=="huayra":
   y=yf-.18;h=top(wf,y)+.145
  x=min(c.W+.055,width(y)+.122)
  x=.8895 if c.id=="gt3rs" else min(x,c.W-.02)
  p=(sign*x,y,h+.056)
  tube('dark',[(sign*(wf-.025),y,top(wf-.025,y)-.012),(sign*(x-.078),y,h+.012),p],.023)
  ell('dark' if c.id in ['yaris1','stratos','gt3rs'] else 'paint',p,(.124,.071,.061),n=14)
  ell('steel',(p[0],p[1]+.053,p[2]),(.1,.019,.042),n=12)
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
  if c.id in ['puma','i20','t16','evo6']:
   for k in [-1,1]:rod('steel',(k*we*.83,ye,he-.065),(-k*we*.93,ye+.08,hb-.06),.022)
def wheel(c,sign,rear):
 global group
 group='Wheel_'+('R' if rear else 'F')+('R' if sign>0 else 'L')
 r=c.R
 w={'gt3rs':.152 if rear else .133,'huayra':.165 if rear else .129,'stratos':.14 if rear else .11,'s1e2':.143,'deltas4':.149}.get(c.id,.116)
 rim={'gt3rs':.266 if rear else .254,'huayra':.254 if rear else .242,'s1e2':.207,'stratos':.195,'deltas4':.206}.get(c.id,.226)
 rally=c.id in ['puma','i20','t16','evo6']
 if not rally:
  w=.145 if rear else .128
  rim=.253 if rear else .246
 n=20 if low else 40
 def spin(mat,P):
  loft(mat,[[(sign*x,rad*cos(tau*i/n),rad*sin(tau*i/n)) for i in range(n)] for x,rad in P[::sign]],True)
 tire=[(-w+.022,rim),(-w,rim+.028),(-w,r-.04),(-w+.013,r-.012),(-w+.032,r)]
 if not low:
  for p in [-.48,0,.48]:
   tire.extend([(p*w+dx,r-dr) for dx,dr in [(-.007,0),(-.004,.007),(.004,.007),(.007,0)]])
 spin('tyre',tire+[(w-.032,r),(w-.013,r-.012),(w,r-.04),(w,rim+.024),(w-.009,rim),(-w+.022,rim)])
 spin('rim',[(-w+.018,rim-.015),(w-.022,rim-.015),(w-.003,rim-.009),(w,rim),(w-.004,rim+.005),(w-.014,rim+.004)])
 rod('disc',(sign*(w-.083),0,0),(sign*(w-.068),0,0),rim*.777,n)
 rod('rim',(sign*(w-.081),0,0),(sign*(w-.016),0,0),.061,16)
 rod('tyre',(sign*(w-.019),0,0),(sign*(w-.009),0,0),.031,12)
 box('brake',(sign*(w-.057),-.68*rim,0),(.038,.067,.163),.018)
 count={'chiron':5,'jesko':5,'laferrari':5,'p1':5,'spyder918':10,'gtr':6,'amgblack':10,'720s':7,'pista':5,'sto':10,'puma':14,'i20':12,'t16':5,'evo6':10}[c.id]
 for i in range(count):
  a=i*tau/count
  def spoke_pt(rad,delta,x):return (sign*(w+x),rad*cos(a+delta),rad*sin(a+delta))
  half={5:.043,6:.033,7:.021,8:.021}.get(count,.013)
  if low:
   box('rim',spoke_pt((rim+.036)/2,0,-.024),(.024,rim-.05,2*half),rot=(a,0,0))
   continue
  split=not rally and count<=8
  for j in ([-1,1] if split else [0]):
   profiles=[(.046,.018*j,-.042,.013 if split else half),(.119,.031*j,-.031,.010 if split else half*.72),(rim-.007,j*.114,-.018,.009 if split else half*.85)]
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
  for i in range(36):
   a=i*tau/36
   for j in [-1,1]:
    panel('gap',[(x*w,(r+.0007)*cos(a+u),(r+.0007)*sin(a+u)) for x,u in [(j*.52,0),(j*.795,.074),(j*.795,.099),(j*.52,.019)]])
 group='Body'
