// Ontario's GEO field retains provincial material codes and explicit depth units.
export const ON_SOURCE='https://ws.lioservices.lrc.gov.on.ca/arcgis2/rest/services/MOE/Wells/MapServer/0/query';
export function ontarioQuery(id){const value=String(id).trim();if(!/^\d{5,9}$/.test(value))throw Error('Enter the Ontario well record ID (5–9 digits), not a tag or address.');return ON_SOURCE+'?'+new URLSearchParams({f:'json',where:"WELL_ID='"+value+"'",outFields:'WELL_ID,GEO,WELL_COMPLETED_DATE,GEOGRAPHIC_TOWNSHIP_NAME,DEPTH_M,PATH',returnGeometry:'false'});}
export function inFeet(raw) {
  // Ontario sometimes omits the zero in a fractional depth such as ".6 m".
  const match = String(raw).trim().match(/^(\d*\.\d+|\d+)\s*(ft|m)$/i);
  if (!match) throw Error('Unrecognized Ontario depth or unit: ' + raw);
  const value = Number(match[1]);
  const feet = match[2].toLowerCase() === 'm' ? value / 0.3048 : value;
  if (!Number.isFinite(feet)) throw Error('Invalid Ontario depth.');
  return Number(feet.toPrecision(14));
}
export function ontarioLog(a){if(!/^\d{5,9}$/.test(String(a.WELL_ID)))throw Error('Invalid Ontario well ID');const layers=[];for(const part of String(a.GEO||'').split('|').filter(x=>x.trim())){const fields=part.split(';').map(x=>x.trim());if(fields.length!==6)throw Error('Ontario geological interval layout changed.');const from=inFeet(fields[4]),to=inFeet(fields[5]);if(to<=from)throw Error('Ontario reported a non-positive interval. Open the original record.');layers.push([from,to,fields.slice(0,4).filter(Boolean).join(' / ')||'Material unrecorded','Ontario source interval: '+fields[4]+'–'+fields[5]+'; material codes retained as published.']);}
if(!layers.length)throw Error('This record has no geological intervals to compare.');return{id:String(a.WELL_ID),province:'ON',place:String(a.GEOGRAPHIC_TOWNSHIP_NAME||'Unspecified township').trim(),layers:layers.sort((a,b)=>a[0]-b[0]),drilled:String(a.WELL_COMPLETED_DATE||'').trim(),reported_depth_m:a.DEPTH_M??null};}
