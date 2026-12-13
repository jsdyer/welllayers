const rad=Math.PI/180;
export function nearest(points,lat,lng,limit=16){
 // Compare squared half-chords before converting to spherical distances.
 const cos=Math.cos(lat*rad),candidates=[];
 let worst=Infinity;
 for(const [id,y,x] of points){
  const approx=Math.sin((lat-y/1000)*rad/2)**2+cos*Math.cos(y*rad/1000)*Math.sin((lng-x/1000)*rad/2)**2;
  if(approx>worst)continue;
  candidates.push({id,lat:y/1000,lng:x/1000,approx});
  if(candidates.length>=limit*3){
   candidates.sort((a,b)=>a.approx-b.approx);
   candidates.length=limit*2;worst=candidates.at(-1).approx;
  }
 }
 for(const p of candidates){
  const d=p.approx;
  p.km=12742*Math.asin(Math.sqrt(d));
 }
 return candidates.sort((a,b)=>a.km-b.km||a.id-b.id).slice(0,limit);
}
export function bcTag(tag){
 const s=String(tag).trim();
 if(!/^[1-9]\d{0,8}$/.test(s))throw Error('Use the numeric well tag, without the BC prefix.');
 return s;
}
export function readBC(raw,id){
 if(String(raw?.well_tag_number)!==bcTag(id)||raw.is_published===false||!Array.isArray(raw.lithologydescription_set))
  throw Error('No public log matched this well tag.');
 const layers=[];
 for(const r of raw.lithologydescription_set){
  const a=Number(r.start),b=Number(r.end);
  if(!String(r.start??'').trim()||!String(r.end??'').trim()||!Number.isFinite(a)||!Number.isFinite(b)||a<0||b<=a)continue;
  const name=String(r.lithology_raw_data??'').trim()||'Material unrecorded';
  const note=[r.lithology_colour,r.lithology_description,r.lithology_hardness,r.lithology_observation].filter(Boolean).join(' · ');
  layers.push([a,b,name,note]);
 }
 if(!layers.length)throw Error('This tag has no reported geological intervals with usable depths. Try a neighbouring tag.');
 return {id:String(id),place:raw.city||'B.C.',province:'BC',layers:layers.sort((a,b)=>a[0]-b[0]||a[1]-b[1])};
}
