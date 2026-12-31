"""Clip Swiss rasters to the OSM corridor and export the static game package."""
from sources import OUT, RAW, read_osm, route
from osgeo import gdal
import json
import numpy as np

ORIGIN = np.array([2664000,1195000])
SIZE = 192
STEP = 3


def smooth(values, sigma):
    width = int(3*sigma)
    weights = np.exp(-0.5*(np.arange(-width,width+1)/sigma)**2)
    padded = np.pad(values,width,mode='reflect',reflect_type='odd')
    return np.convolve(padded,weights/weights.sum(),mode='valid')


def mosaic(files):
    ds = gdal.BuildVRT('',[str(RAW/file['file']) for file in files])
    x,dx,_,y,_,dy = ds.GetGeoTransform()
    assert (dx,dy)==(2,-2)
    data = ds.ReadAsArray()
    def sample(u,v):
        i,j = (u+ORIGIN[0]-x)/dx-0.5, (ORIGIN[1]-v-y)/dy-0.5
        a,b = np.floor(i).astype(int),np.floor(j).astype(int)
        if data.ndim == 3:
            return data[:,b,a]
        fx,fy = i-a,j-b
        return ((data[b,a]*(1-fx)+data[b,a+1]*fx)*(1-fy)
                +(data[b+1,a]*(1-fx)+data[b+1,a+1]*fx)*fy)
    return sample


def alignment(xy, ways, alti):
    ids,edges,p = route(xy,ways)
    length = np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
    samples = np.arange(0,length[-1],1)
    x,z = [smooth(np.interp(samples,length,axis),1.9) for axis in ((p-ORIGIN)*[1,-1]).T]
    h = alti(x,z)
    assert np.all((h>450)&(h<2400))
    # DTM omits bridge decks. Interpolate their approaches before smoothing the grade.
    for k,w in enumerate(edges):
        if ways[w][1].get('bridge') == 'yes':
            left,right = int(length[k])-3,int(length[k+1])+3
            h[left:right+1] = np.linspace(h[left],h[right],right-left+1)
    # Damp short relief artefacts where the OSM chord intersects an embankment.
    y = smooth(h,9)
    for _ in range(4):
        excess = np.clip((abs(np.gradient(y))-0.15)*30,0,1)
        y += np.clip(smooth(excess,8)*4,0,1)*(smooth(y,11)-y)
    for i in np.argsort(abs(np.gradient(y)))[-5:]:
        print('grade',i,round(y[i],2),round(np.gradient(y)[i],3))

    distance = np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.stack([x,y,z]),axis=1),axis=0))]
    stations = np.arange(0,distance[-1],STEP)
    marks = []
    for name,node in [('Kerns',ids[0]),('Melchtal',ways[904735851][0][0]),('Stöckalp',3428582425),
                      ('Melchsee-Frutt',666273778),('Distelboden',942948586),('Tannensee',ids[-1])]:
        index = np.argmin(abs(stations-np.interp(length[ids.index(node)],samples,distance)))
        marks.append(dict(name=name,distance=int(stations[index])))
        print(name,stations[index],round(float(np.interp(stations[index],distance,y)),2))
    coords = np.array([np.interp(stations,distance,a) for a in (x,y,z)]).T
    print('minimum segment',np.linalg.norm(np.diff(coords,axis=0),axis=1).min())
    way = [edges[min(len(edges)-1,k)] for k in np.searchsorted(length[1:],np.interp(stations,distance,samples))]
    def width(tags):
        if 'width' in tags:
            return float(tags['width'].removesuffix(' m'))
        return 6.2 if tags.get('lanes')=='2' or tags.get('highway')=='secondary' else 4.5
    widths = smooth(np.array([width(ways[w][1]) for w in way]),4)
    return np.column_stack([coords,widths]),marks,edges


def tile_pack(coords, xy, ways, alti, photo):
    # All grids share the same NW-oriented axes as the road (x east, z south).
    tiles = []
    low,high = np.floor(coords[:,[0,2]].min(axis=0)/SIZE),np.ceil(coords[:,[0,2]].max(axis=0)/SIZE)
    for i in range(int(low[0])-2,int(high[0])+2):
        for j in range(int(low[1])-2,int(high[1])+2):
            u,v = i*SIZE,j*SIZE
            dist = np.hypot(coords[:,0]-u-SIZE/2,coords[:,2]-v-SIZE/2)
            if dist.min() <= 308:
                tiles.append((u,v,coords[dist<200]))
    atlas_columns = int(np.ceil(np.sqrt(len(tiles))))
    side = SIZE//2
    atlas_size = atlas_columns*side
    atlas = np.zeros((3,atlas_size,atlas_size),dtype='uint8')
    # Produce an independent fine/coarse grid for each tile, retaining shared border heights.
    meta = []
    with (OUT/'height.bin').open('wb') as output:
        for k,(u,v,near) in enumerate(tiles):
            col,row = k%atlas_columns*side,k//atlas_columns*side
            a,b = np.meshgrid(np.arange(1,SIZE,2)+u,np.arange(1,SIZE,2)+v)
            rgb = photo(a+1,b+1)
            atlas[:,row:row+side,col:col+side] = rgb
            x,z = np.meshgrid(np.arange(0,SIZE+1,4)+u,np.arange(0,SIZE+1,4)+v)
            h = alti(x,z)
            if np.min(h)<350 or np.max(h)>3500:
                raise ValueError(f'Missing elevation at {u},{v}')
            # Cut a narrow channel so the visible engineered road cannot disappear inside the DTM.
            closest = np.full_like(h,100.)
            target = h.copy()
            for px,py,pz in near:
                d = np.hypot(x-px,z-pz)
                mask = d < closest
                target[mask] = py
                closest[mask] = d[mask]
            weight = np.clip((13-closest)/6,0,1)
            h += weight*(target-0.75-h)
            grid = np.rint(h*10).astype('<i2')
            output.write(grid.tobytes())
            output.write(grid[::3,::3].tobytes())
            meta.append([u,v,col,row])
    image = gdal.GetDriverByName('MEM').Create('',atlas_size,atlas_size,3,gdal.GDT_Byte)
    image.WriteArray(atlas)
    gdal.GetDriverByName('JPEG').CreateCopy(str(OUT/'ortho.jpg'),image,options=['QUALITY=87'])
    # Approximate building footprints with oriented boxes, excluding objects near the widened road.
    houses = []
    for ids,tags in ways.values():
        if not tags.get('building') or len(ids)<4 or ids[0]!=ids[-1]:
            continue
        shape = (np.array([xy[i] for i in ids])-ORIGIN)*[1,-1]
        x,z = shape[:-1].mean(axis=0)
        d = np.min(np.hypot(coords[:,0]-x,coords[:,2]-z))
        if not 8<d<150: continue
        sides = np.diff(shape,axis=0)
        dx,dz = sides[np.argmax(np.linalg.norm(sides,axis=1))]
        angle = np.arctan2(dz,dx)
        c,s = np.cos(angle),np.sin(angle)
        w,l = np.ptp(shape @ np.array([[c,-s],[s,c]]),axis=0)
        if min(w,l)<3 or max(w,l)>60 or d < np.hypot(w,l)/2 + 5: continue
        houses.append([round(float(v),2) for v in [x,alti(x,z),z,w,l,-angle]])
    return dict(size=SIZE,atlasSize=atlas_size,tiles=meta,houses=houses)


if __name__ == '__main__':
    manifest = json.loads((OUT/'sources.json').read_text())
    osm,xy,ways = read_osm()
    assert osm == manifest['osm']
    alti = mosaic(manifest['alti'])
    coords,marks,edges = alignment(xy,ways,alti)

    terrain = tile_pack(coords[:,:3],xy,ways,alti,mosaic(manifest['photo']))
    print('tiles',len(terrain['tiles']),'buildings',len(terrain['houses']))
    # OSM does not supply width tags here. Width estimates follow lanes and road class.
    road = dict(step=STEP,origin=ORIGIN.tolist(),checkpoints=marks,points=coords.round(2).tolist(),
                ways=list(dict.fromkeys(edges)),widthsEstimated=True)
    (OUT/'road.json').write_text(json.dumps(road,separators=(',',':'))+'\n')
    (OUT/'terrain.json').write_text(json.dumps(terrain,separators=(',',':'))+'\n')
