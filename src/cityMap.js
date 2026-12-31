// North-up moving map. Draw the street network once and crop it on HUD ticks.
export function cityMap(stage, canvas, street) {
  const {bounds:[w,d], roads, rails, buildings} = stage.data;
  const atlas = document.createElement('canvas');
  atlas.width = 2*w;
  atlas.height = 2*d;
  const ctx = atlas.getContext('2d');
  ctx.translate(w,d);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const path = (points) => {
    ctx.beginPath();
    for (const [x,z] of points) ctx.lineTo(x,z);
  };
  ctx.fillStyle = '#304253';
  for(const [,,points] of buildings) {
    path(points);
    ctx.fill();
  }
  ctx.strokeStyle='#57687a';
  ctx.lineWidth=2;
  for (const points of rails) {
    path(points);
    ctx.stroke();
  }
  for(const road of roads) {
    path(road.points);
    ctx.lineWidth=road.width;
    ctx.strokeStyle=road.stripe?'#ffcf74':'#c7d9df';
    ctx.stroke();
  }
  ctx.strokeStyle='#ec4950';
  ctx.lineWidth=5;
  ctx.strokeRect(-w,-d,w*2,d*2);
  const c = canvas.getContext('2d');
  let next=0;
  return (vehicle) => {
    if(performance.now()<next) return;
    next=performance.now()+70;
    const {position,rotation}=vehicle;
    const name=stage.contact(position).street || 'Schlieren';
    if (street.textContent!==name) street.textContent=name;
    const {width,height}=canvas;
    c.clearRect(0,0,width,height);
    c.drawImage(atlas,w+position.x-width/2,d+position.z-height/2,width,height,0,0,width,height);
    c.save();
    c.translate(width/2,height/2);
    c.rotate(-Math.atan2(2*(rotation.x*rotation.z+rotation.w*rotation.y),1-2*(rotation.x**2+rotation.y**2)));
    c.beginPath();
    c.moveTo(0,-20);
    c.lineTo(13,14);
    c.lineTo(0,9);
    c.lineTo(-13,14);
    c.closePath();
    c.fillStyle='#fa2345';
    c.fill();
    c.strokeStyle='white';
    c.lineWidth=3;
    c.stroke();
    c.restore();
  };
}
