import {nearest,bcTag,readBC} from './bc-model.mjs';
import {node,read,format} from './shared.mjs';
import {drawColumns} from './columns.mjs';
import {sampleAtDepth,observations,extent,probeFeet,depthLabel} from './model.mjs';
import {sourceLink} from './probe.mjs';
const $=id=>document.getElementById('bc-'+id);
const canvas=$('map');
const colours=['#983709','#40438e','#74155b'];
let points,towns,rings,logs,cache=new Map(),rows,zoom=25,lat=49.101,lng=-122.659,projection;
const report=msg=>$('message').textContent=msg;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

function draw(){
 if(!points)return;
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=window.devicePixelRatio||1;
 if(!w||!h)return;
 canvas.width=w*dpr;canvas.height=h*dpr;
 const c=canvas.getContext('2d'); c.scale(dpr,dpr);
 const scale=Math.min(w,h)/zoom,dy=111.2*scale,dx=dy*Math.cos(lat*Math.PI/180);
 const x=v=>w/2+dx*(v-lng),y=v=>h/2-dy*(v-lat);
 projection={w,h,dx,dy};
 c.fillStyle='#d3e8e7';c.fillRect(0,0,w,h);
 c.fillStyle='#fff9eb';c.strokeStyle='#b4b39b';c.lineWidth=1;
 for(const ring of rings){
  c.beginPath();ring.forEach(([lon,latitude],i)=>i?c.lineTo(x(lon),y(latitude)):c.moveTo(x(lon),y(latitude)));c.closePath();c.fill();c.stroke();
 }
 c.fillStyle=zoom>300?'#255c5670':'#25665d';
 const radius=zoom>300?1.4:zoom>50?2.5:4;
 for(const [,a,b] of points){
  const X=x(b/1000),Y=y(a/1000);
  if(X>=0&&X<w&&Y>=0&&Y<h)c.fillRect(X-radius/2,Y-radius/2,radius,radius);
 }
 c.font='bold 12px system-ui';c.lineWidth=3;c.strokeStyle='#fffdf1';c.fillStyle='#283b35';
 const placed=[];
 for(const [name,a,b] of towns){
  const X=x(b),Y=y(a);
  if(X<0||X>=w||Y<18||Y>=h-15||placed.some(([u,v])=>Math.abs(X-u)<115&&Math.abs(Y-v)<24))continue;
  const left=clamp(X,4,w-c.measureText(name).width-5);
  c.strokeText(name,left,Y);c.fillText(name,left,Y);placed.push([X,Y]);
 }
 for(const [i,log] of logs.entries()){
  const p=points.find(([id])=>String(id)===log.id);
  if(!p)continue;
  const X=x(p[2]/1000),Y=y(p[1]/1000);
  c.beginPath();c.arc(X,Y,9,0,2*Math.PI);c.fillStyle=colours[i];c.fill();c.stroke();c.fillStyle='white';c.fillText('ABC'[i],X-4,Y+4);
 }
 c.strokeStyle='#171c19';c.lineWidth=1.5;c.beginPath();
 for(const off of [-1,1]){c.moveTo(w/2+off*5,h/2);c.lineTo(w/2+off*14,h/2);c.moveTo(w/2,h/2+off*5);c.lineTo(w/2,h/2+off*14);}
 c.stroke();
 const bar=Math.pow(10,Math.floor(Math.log10(w/scale/3)));
 c.fillStyle='#fffdf5';c.fillRect(5,h-30,Math.max(72,bar*scale+15),25);
 c.fillStyle='#273934';c.fillText(bar+' km',12,h-15);c.fillRect(12,h-11,bar*scale,2);
}
function locate(a,b,z){
 lat=clamp(a,48,60.1);lng=clamp(b,-139.99,-113.01);zoom=clamp(z,.6,1600);
 $('lat').value=lat.toFixed(4);$('lon').value=lng.toFixed(4);
 $('out').disabled=zoom===1600;$('in').disabled=zoom===.6;
 if(!points)return;
 rows=nearest(points,lat,lng);
 $('near').replaceChildren(...rows.map(p=>new Option('Tag '+p.id+' · ≈ '+p.km.toFixed(1)+' km',p.id)));
 if(rows.length){$('near').selectedIndex=0;$('tag').value=rows[0].id;}
 $('near-note').textContent='Closest '+rows.length+' mapped tags to the crosshair. Locations are approximate. Some tags have no geological intervals.';
 draw();
}
function render(){
 const input=$('depth'),feet=probeFeet(input.value,'m'),max=extent(logs);
 const url=new URL(location.href);
 url.search=new URLSearchParams({view:'bc',tags:logs.map(log=>log.id).join(','),metres:feet===null?'20':input.value});
 url.hash='';$('link').href=url;
 $('slider').max=String(Math.ceil(max*.3048));$('slider').value=String((feet??0)*.3048);
 const chart=drawColumns(logs,max,'m',feet,value=>{input.value=String(+(value*.3048).toFixed(6));render();});
 $('plot').replaceChildren(chart);
 $('cards').replaceChildren(...logs.map((log,index)=>{
  const card=node('article'),match=feet===null?null:sampleAtDepth(log,feet);
  card.style.borderTopColor=colours[index];
  card.append(node('strong','ABC'[index]+' · '+log.place+' '+log.id));
  if(match){
   card.append(node('p',depthLabel(feet,'m')+' m · '+observations[match.status]));
   for(const [a,b,name,notes] of match.matches){
    card.append(node('b',name),node('small',depthLabel(a,'m')+'–'+depthLabel(b,'m')+' m'));
    if(notes)card.append(node('small',notes));
   }
  }else card.append(node('p','Enter a non-negative depth.'));
  const details=node('details');details.append(node('summary','All intervals'));
  for(const [a,b,label,note] of log.layers)details.append(node('p',a+'–'+b+' ft · '+label+(note?' · '+note:'')));
  card.append(details,sourceLink(log));
  if(log.retrieved)card.append(node('small','Retrieved '+log.retrieved));
  return card;
 }));
 draw();
}
async function loadTag(id){
   let log=cache.get(id);
   if(!log){
    report('Requesting geological intervals for tag '+id+'…');
    const response=await fetch('https://apps.nrs.gov.bc.ca/gwells/api/v2/wells/'+id,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});
    if(!response.ok)throw Error(response.status===404?'Tag unavailable.':'GWELLS returned HTTP '+response.status+'.');
    log=readBC(await response.json(),id);log.retrieved=new Date().toISOString().slice(0,10);cache.set(id,log);
   }
   return log;
}
function setCentre(id){
 const p=points?.find(([tag])=>String(tag)===id);
 if(!p)return;
 $('town').selectedIndex=-1;
 locate(p[1]/1000,p[2]/1000,12);
}
async function start(){
 const [fixed,status]=await Promise.all([read('logs'),read('status')]);
 for(const r of fixed.filter(r=>r.province==='BC'))cache.set(r.id,{...r,retrieved:status.retrieved});
 const first=['30145','123889','123890'].map(id=>cache.get(id)).filter(Boolean);
 logs=[...new Set([...first,...cache.values()])].slice(0,3);
 const params=new URLSearchParams(location.search);
 const shared=(params.get('tags')||'').split(',');
 if(shared.length===3&&shared.every(s=>/^[1-9]\d{0,8}$/.test(s))){
  const show=list=>{
   logs=list;
   const m=params.get('metres');
   $('depth').value=probeFeet(m,'m')===null?'20':m;
   $('replay').hidden=true;
  };
  if(shared.every(id=>cache.has(id)))show(shared.map(id=>cache.get(id)));
  else {
   $('replay').hidden=false;
   $('note').textContent='Shared comparison · '+shared.join(', ')+'. To replace the example below, request the missing tags from B.C. GWELLS.';
   $('open').onclick=async()=>{
    $('go').disabled=$('open').disabled=true;
    try{
     const list=[];
     for(const id of shared)list.push(await loadTag(id));
     show(list);render();setCentre(shared[0]);report('Shared comparison loaded.');
    }catch(error){$('note').textContent=error.message+' Could not open all three shared wells.';report('The previous logs remain in view.');}
    finally{$('go').disabled=$('open').disabled=false;}
   };
  }
 }
 $('depth').oninput=render;
 $('slider').oninput=()=>{$('depth').value=$('slider').value;render();};
 $('reset').onclick=()=>{logs=first.length===3?[...first]:[...cache.values()].slice(0,3);$('depth').value=20;report('Restored the three saved Langley well logs.');render();$('town').value=String(towns?.findIndex(t=>t[0]==='Langley'));locate(49.101,-122.659,25);};
 $('load').onsubmit=async e=>{
  e.preventDefault();
  const slot=+$('slot').value;
  $('go').disabled=true;
  try{
   const id=bcTag($('tag').value);
   const log=await loadTag(id);
   logs[slot]=log;$('slot').value=String((slot+1)%3);
   report('Loaded '+log.layers.length+' intervals for '+id+' in column '+'ABC'[slot]+'. Select a band or move the depth marker below.');
   render();
   const p=points?.find(([tag])=>String(tag)===id);
   if(p&&rows.every(r=>String(r.id)!==id))setCentre(id);
  }catch(err){report(err.message+' The previous logs remain in view.');}
  finally{$('go').disabled=false;}
 };
 render();
 const [map,res]=await Promise.all([read('bc-map'),fetch('./data/bc-index.json.gz')]);
 if(!res.ok)throw Error();
 const bytes=new Uint8Array(await res.arrayBuffer());
 const data=await new Response(bytes[0]===31?new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')):bytes).json();
 ({towns,rings}=map);points=data.points;
 $('count').textContent=format.format(points.length)+' mapped B.C. tags · '+data.retrieved;
 $('town').append(...towns.map(([name],i)=>new Option(name,i)).sort((a,b)=>a.text.localeCompare(b.text)));
 $('town').value=String(towns.findIndex(t=>t[0]==='Langley'));
 $('town').onchange=()=>{const t=towns[Number($('town').value)];if(t)locate(t[1],t[2],25);};
 $('centre').onsubmit=e=>{e.preventDefault();$('town').selectedIndex=-1;locate(+$('lat').value,+$('lon').value,Math.min(25,zoom));};
 $('in').onclick=()=>locate(lat,lng,zoom/2);
 $('out').onclick=()=>locate(lat,lng,zoom*2);
 $('province').onclick=()=>{$('town').selectedIndex=-1;locate(54.2,-126.3,1600);};
 $('near').onchange=()=>{$('tag').value=$('near').value;};
 canvas.onclick=e=>{
  const {dx,dy,w,h}=projection,r=canvas.getBoundingClientRect();
  $('town').selectedIndex=-1;
  locate(lat-(e.clientY-r.top-h/2)/dy,lng+(e.clientX-r.left-w/2)/dx,zoom>60?zoom/4:zoom);
 };
 locate(lat,lng,zoom);
 if(params.has('tags')&&$('replay').hidden)setCentre(logs[0].id);
 new ResizeObserver(draw).observe(canvas);
}
start().catch(()=>{$('count').textContent='The locator could not load. Try the numeric tag lookup or reload the page.';});
