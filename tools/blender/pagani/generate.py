"""Run with Blender 4.3.2 in background mode to build both Pagani variants."""
import sys,bpy as b,json
from pathlib import Path
from types import SimpleNamespace
base=Path(__file__).parent
sys.path.insert(0,str(base))
import kit as k
import subprocess
query = "import { VEHICLES } from './src/cars/specs.js'; console.log(JSON.stringify(VEHICLES))"
specs=json.loads(subprocess.check_output(['node','--input-type=module','-e',query],cwd=base.parents[2]))
output = base.parents[2]/'dist'/'blender'
def material(m):
 if m in mats:return mats[m]
 a=b.data.materials.new(m)
 a.use_nodes=True
 shader=a.node_tree.nodes.get('Principled BSDF')
 h=k.colors.get(m,m).lstrip('#')
 rgb=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))
 a.diffuse_color=(*rgb,1)
 def put(key,val):shader.inputs[key].default_value=val
 put('Base Color',(*rgb,1))
 put('Metallic',{'paint':.46,'steel':.89,'rim':.74,'disc':.65,'glass':.3,'dark':.27,'tyre':0}.get(m,.12))
 put('Roughness',{'tyre':.68,'disc':.46,'paint':.24,'glass':.095,'dark':.34,'gap':.57,'seat':.65,'rim':.26}.get(m,.25))
 if m=='paint':put('Coat Weight',.88);put('Coat Roughness',.13)
 if m=='glass':put('Alpha',.79);a.surface_render_method='BLENDED'
 if m=="crystal":put("Alpha",.24);put("Roughness",.095);a.surface_render_method="BLENDED"
 if m in ['lens','red','amber']:
  put('Emission Color',(*rgb,1));put('Emission Strength',1.75 if m=='lens' else .82)
 mats[m]=a;return a
def build(id,low):
 global mats
 b.ops.wm.read_factory_settings(use_empty=True)
 mats={}
 v=specs[id]
 c=SimpleNamespace(id=id,L=v['length'],W=v['width']/2,H=v['height'],R=v['wheelRadius'],A=v['wheelbase']/2,B=v['length']/2,F=-v['length']/2,low=low)
 k.start(c)
 import pagani
 pagani.build(c)
 import trim;trim.details(c)
 import finish;finish.fit(k,c)
 for s in [-1,1]:
  for rear in [False,True]:k.wheel(c,s,rear)
 def counts():
  return sum(len(f)-2 for g in k.groups.values() for m,p,ff,sm in g for f in ff)
 print('RAW',id,counts(),flush=True)
 for name,items in k.groups.items():
  M=[];V=[];F=[];indices=[];smooth=[]
  for mat,pts,faces,sm in items:
   if mat not in M:M.append(mat)
   j=len(V)
   V.extend((x,-y,z) for x,y,z in pts)
   F.extend(tuple(j+i for i in reversed(face)) for face in faces)
   indices.extend([M.index(mat)]*len(faces));smooth.extend([sm]*len(faces))
  mesh=b.data.meshes.new(name)
  mesh.from_pydata(V,[],F)
  for m in M:mesh.materials.append(material(m))
  mesh.polygons.foreach_set('material_index',indices)
  mesh.polygons.foreach_set('use_smooth',smooth)
  mesh.validate()
  mesh.update()
  ob=b.data.objects.new(name,mesh)
  b.context.scene.collection.objects.link(ob)
  if name!='Body':
   ob.location=((-1 if name[-1]=="L" else 1)*v['track']*.5,(1 if name[-2]=='F' else -1)*c.A,c.R)
  if low and name=='Body' and counts()>14600:
   dec=ob.modifiers.new('Compact geometry','DECIMATE')
   wheel_count=sum(len(f)-2 for name_,g in k.groups.items() if name_!='Body' for m,p,ff,sm in g for f in ff)
   dec.ratio=(14400-wheel_count)/(counts()-wheel_count)
   dec.use_collapse_triangulate=True
   b.context.view_layer.objects.active=ob
   b.ops.object.modifier_apply(modifier=dec.name)
 # Calibrate the tip of the chin and the plate after compact topology reduction.
 body=b.data.objects['Body'].data
 for sign in [-1,1]:
  d=c.L/2-max(v.co.y*sign for v in body.vertices)
  for v in body.vertices:
   v.co.y+=sign*d*k.unit((sign*v.co.y-1.81)/(.5*c.L-d-1.81))
 d=c.H-max(v.co.z for v in body.vertices)
 for v in body.vertices:
  v.co.z+=d*k.unit((v.co.z-.9)/(.269-d))
 body.update()
 assert sum(len(ob.data.loop_triangles) for ob in b.context.scene.objects)<=(15000 if low else 80000)
 path=str(output/(id+('-low' if low else '')))
 if not low:b.ops.wm.save_as_mainfile(filepath=path+'.blend',compress=True)
 b.ops.export_scene.gltf(filepath=path+'.glb',export_format='GLB',export_yup=True,export_texcoords=False,export_animations=False,export_cameras=False,export_lights=False)
output.mkdir(parents=True, exist_ok=True)
for low in (False,True):
 build('huayra',low)
