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
  sporty=c.id not in ('t16','evo6','puma','i20')
  if c.id in ('s1e2','deltas4','stratos'):lower*=.15
  corner=min(1,abs(x)/c.W)**3
  roll=(.084 if sporty else .047)*corner+lower*(.115 if sporty else .054)*(.33+.67*corner)
  if c.id=='chiron':
   roll=(.286 if y<0 else .163)*corner+lower*.042
  if sporty and y>0 and z>.9:roll*=.04
  # Draw the doors in below the shoulder, then blend out along the flared arches.
  waist=smooth((abs(x)/c.W-.66)/.265)*smooth((c.A-.18-abs(y))/.425)
  band=smooth((.79-z)/.32)*smooth((z-.16)/.16)
  x*=1-waist*band*(.052 if sporty else .024 if c.id.startswith('yaris') else .012)
  if c.id.startswith('yaris') or c.id=='impreza':
   roll+=.067*corner+.031*smooth((.68-z)/.23)*(.64+.36*corner)
  x*=1-(.035 if sporty else .023)*lower*f
  return (x,y+(-1 if y>0 else 1)*roll*f,z+shift*smooth((z-.88)/(h-.88)))
 for _,pts,_,_ in body:pts[:]=[fair(*pt) for pt in pts]
 for s in [-1,1]:
  maxY=max(s*y for _,p,_,_ in body for x,y,z in p)
  d=c.L/2-maxY
  init=c.A+c.R+.05
  for _,p,_,_ in body:p[:]=[(x,y+s*d*smooth((s*y-init)/(maxY-init)),z) for x,y,z in p]

 if c.id=='gt3rs':
  # Roof height is specified separately from the swan-neck wing envelope.
  for _,pts,_,_ in k.wing_parts:
   pts[:]=[(x,y,z+.188*smooth((z-.985)/.14)) for x,y,z in pts]
