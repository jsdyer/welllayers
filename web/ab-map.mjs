const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function drawMap(canvas, map, points, selected, centre, radius, overview) {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width*dpr;
  canvas.height = height*dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const [lat, lon] = overview ? [54.5,-115] : centre;
  const scale = Math.min(width, height) / (overview ? 1300 : radius*2.3);
  const dy = 111.2*scale, dx = dy*Math.cos(lat*Math.PI/180);
  const x = b => width/2 + dx*(b-lon);
  const y = a => height/2 - dy*(a-lat);
  ctx.fillStyle='#d3e8e7';
  ctx.fillRect(0, 0, width, height);
  for (const ring of map.rings) {
    ctx.beginPath();
    for (const [b,a] of ring) ctx.lineTo(x(b),y(a));
    ctx.closePath();
    ctx.fillStyle='#fffaf0';
    ctx.fill();
    ctx.strokeStyle='#b7b097';
    ctx.stroke();
  }
  ctx.fillStyle=overview ? '#26675b90' : '#236658bc';
  const side = overview ? 1 : radius < 25 ? 4 : 2;
  for (let i=0; i<points.length; i+=4) {
    const u=x(points[i+2]/1000), v=y(points[i+1]/1000);
    if (u>=0 && u<=width && v>=0 && v<=height) ctx.fillRect(u-side/2,v-side/2,side,side);
  }
  ctx.strokeStyle='#973613';
  ctx.lineWidth=2;
  ctx.beginPath();
  ctx.arc(x(centre[1]),y(centre[0]),Math.max(4,radius*scale),0,2*Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x(centre[1])-8,y(centre[0]));
  ctx.lineTo(x(centre[1])+8,y(centre[0]));
  ctx.moveTo(x(centre[1]),y(centre[0])-8);
  ctx.lineTo(x(centre[1]),y(centre[0])+8);
  ctx.stroke();
  ctx.font='bold 12px system-ui';
  ctx.lineWidth=3;
  ctx.strokeStyle='#fffcf1';
  ctx.fillStyle='#26322b';
  const labels=[];
  for (const [name,a,b] of map.towns) {
    const u=x(b), v=y(a);
    if (u<0 || u>=width || v<16 || v>=height-25 ||
        labels.some(([p,q])=>Math.abs(p-u)<120 && Math.abs(q-v)<26)) continue;
    const left=clamp(u,4,width-ctx.measureText(name).width-4);
    ctx.strokeText(name,left,v);
    ctx.fillText(name,left,v);
    labels.push([u,v]);
  }
  for (const [i,well] of selected.entries()) {
    const u=x(well.lon), v=y(well.lat);
    if (u<0 || u>width || v<0 || v>height) continue;
    // Offset the labels, keeping the leader endpoints at the actual plotted dots.
    const labelX=clamp(u+(i ? 16 : -16),12,width-12);
    const labelY=clamp(v+(i ? 16 : -16),12,height-12);
    ctx.strokeStyle=ctx.fillStyle=i ? '#433683' : '#8b3215';
    ctx.beginPath();
    ctx.moveTo(u,v);
    ctx.lineTo(labelX,labelY);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(labelX,labelY,10,0,2*Math.PI);
    ctx.fill();
    ctx.strokeStyle='#fffcf1';
    ctx.stroke();
    ctx.fillStyle='white';
    ctx.fillText('AB'[i],labelX-4,labelY+4);
  }
  const length=overview ? 200 : radius/2;
  ctx.fillStyle='#fffaf0';
  ctx.fillRect(5,height-29,Math.max(70,length*scale+14),26);
  ctx.fillStyle='#26322b';
  ctx.fillText(length+' km',11,height-15);
  ctx.fillRect(11,height-11,length*scale,2);
  return event => {
    const box=canvas.getBoundingClientRect();
    return [clamp(lat-(event.clientY-box.top-height/2)/dy,48.9,60.1),
            clamp(lon+(event.clientX-box.left-width/2)/dx,-120.1,-109.9)];
  };
}
