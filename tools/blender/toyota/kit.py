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
def wheel(c,sign,rear):
 global group
 group='Wheel_'+('R' if rear else 'F')+('R' if sign>0 else 'L')
 r=c.R
 w={'gt3rs':.152 if rear else .133,'huayra':.165 if rear else .129,'stratos':.14 if rear else .11,'s1e2':.143,'deltas4':.149}.get(c.id,.116)
 rim={'gt3rs':.266 if rear else .254,'huayra':.254 if rear else .242,'s1e2':.207,'stratos':.195,'deltas4':.206}.get(c.id,.226)
 n=24 if low else 48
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
 count={'gt3rs':10,'huayra':7,'yaris':12,'yaris1':14,'stratos':5,'s1e2':6,'deltas4':8,'impreza':6}[c.id]
 for i in range(count):
  a=i*tau/count
  def spoke_pt(rad,delta,x):return (sign*(w+x),rad*cos(a+delta),rad*sin(a+delta))
  half={5:.043,6:.033,7:.021,8:.021}.get(count,.013)
  if low:
   box('rim',spoke_pt((rim+.036)/2,0,-.024),(.024,rim-.05,2*half),rot=(a,0,0))
   continue
  split=c.id in ('gt3rs','huayra')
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
