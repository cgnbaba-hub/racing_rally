def fit(k,c):
 body=k.groups['Body']
 # Preserve axle clearance, round off the lower corners and set bumper-to-bumper dimensions.
 def smooth(t):
  t=min(1,max(0,t));return t*t*(3-2*t)
 h=max(z for _,p,_,_ in body for x,y,z in p)
 shift=c.H-h
 def fair(x,y,z):
  f=smooth((abs(y)-c.A-c.R-.042)/max(.1,c.L*.5-c.A-c.R-.042))
  lower=smooth((.42-z)/.325)
  corner=min(1,abs(x)/c.W)**3
  roll=(.157 if y<0 else .120)*corner+lower*(.052 if y<0 else .063)*(.33+.67*corner)
  if y>0 and z>.9:roll*=.13
  x*=1-.035*lower*f
  return (x,y+(-1 if y>0 else 1)*roll*f,z+shift*smooth((z-.88)/(h-.88)))
 for _,pts,_,_ in body:pts[:]=[fair(*pt) for pt in pts]
 for s in [-1,1]:
  maxY=max(s*y for _,p,_,_ in body for x,y,z in p)
  d=c.L/2-maxY
  init=c.A+c.R+.05
  for _,p,_,_ in body:p[:]=[(x,y+s*d*smooth((s*y-init)/(maxY-init)),z) for x,y,z in p]

 # Roof height is specified separately from the swan-neck wing envelope.
 for _,pts,_,_ in k.wing_parts:
  pts[:]=[(x,y,z+.188*smooth((z-.985)/.14)) for x,y,z in pts]
