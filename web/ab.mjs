import {node,read,format} from './shared.mjs';
import {depthLabel,extent,observations,probeFeet,sampleAtDepth} from './model.mjs';
import {drawColumns} from './columns.mjs';
import {findWell,intervals,region,metres,sharedDepth} from './ab-model.mjs';
import {drawMap} from './ab-map.mjs';

const $ = id => document.getElementById('ab-'+id);
const metric = feet => depthLabel(feet,'m')+' m';
const status = message => $('message').textContent = message;
const number = value => format.format(value);
const [meta,map] = await Promise.all([read('ab/edition'),read('ab-map')]);
const counts = meta.counts;
async function group(file) {
  const name = file+'.json.gz';
  const response = await fetch('./data/ab/'+name+'?edition='+meta.retrieved,
    {credentials:'omit',referrerPolicy:'no-referrer'});
  if (!response.ok) throw Error('Unavailable Alberta file');
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Some hosts apply Content-Encoding and return the decoded JSON already.
  if (bytes[0] !== 31) return new Response(bytes).json();
  if (crypto.subtle) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const hash = Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
    if (hash !== meta.sha256[name]) throw Error('Alberta edition mismatch');
  }
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
}
const points = await group('index');
if (points.length !== counts.wells*4) throw Error('Incomplete Alberta index');
const cache = new Map();
async function load(index, requested) {
  const id=points[index*4], file=Math.floor(index/meta.chunk);
  if (!cache.has(file)) {
    if (cache.size >= 3) cache.delete(cache.keys().next().value);
    const pending=group(file).catch(error=>{cache.delete(file);throw error;});
    cache.set(file,pending);
  }
  const [actual,reports]=(await cache.get(file))[index%meta.chunk];
  if (actual!==id) throw Error('Alberta ID mismatch');
  const report = requested ? reports.find(r=>String(r[0])===requested) : reports.find(r=>r[3].length) || reports[0];
  if (requested && !report) throw Error('Alberta report mismatch');
  return {id,lat:points[index*4+1]/1000,lon:points[index*4+2]/1000,reports,report};
}

let centre, overview=false, selected=[], logs=[];
function describeCentre() {
  const here = selected.find(well=>well.lat===centre[0] && well.lon===centre[1]);
  const name = $('town').value ? $('town').selectedOptions[0].text :
    here ? 'GIC '+here.id : 'the map crosshair';
  $('origin').textContent='Approximate distances from '+name;
}
function draw() {
  if (!centre) return;
  const click=drawMap($('map'),map,points,selected,centre,+$('radius').value,overview);
  $('province').setAttribute('aria-pressed',String(overview));
  $('local').setAttribute('aria-pressed',String(!overview));
  $('map').onclick=event=>locate(...click(event));
}
function locate(a,b,town='') {
  centre=[a,b].map(value=>+value.toFixed(5));
  overview=false;
  $('town').value=town;
  $('lat').value=centre[0];
  $('lon').value=centre[1];
  const radius=+$('radius').value;
  const {total,nearby,measured,median}=region(points,...centre,radius);
  const origin=node('small');
  origin.id='ab-origin';
  $('summary').replaceChildren(
    origin,
    node('strong',number(total)+' GIC records within '+radius+' km'),
    node('p',median===null ? 'No positive drilled depths here.' : metric(median)+' median drilled depth'),
    node('small',number(measured)+' records with a drilled depth. Each ID counts once, using its largest reported depth.'),
  );
  describeCentre();
  $('near').replaceChildren(...nearby.map(({id,km,depth})=>
    new Option('GIC '+id+' · ≈ '+km.toFixed(1)+' km · '+(depth===null?'No depth':metres(depth)+' m'),id)));
  $('near').disabled=!total;
  if (!total) $('near').add(new Option('Widen the radius or move the centre',''));
  const centred=selected.find(well=>well.lat===centre[0] && well.lon===centre[1]);
  if (centred && nearby.some(row=>row.id===centred.id)) $('near').value=centred.id;
  $('id').value=$('near').value;
  draw();
}

function card(well,i) {
  const {id,lat,lon,reports,report}=well;
  const article=node('article');
  article.append(node('h3','AB'[i]+' · GIC '+id),node('small','Approx. '+lat.toFixed(3)+'°, '+lon.toFixed(3)+'°'));
  const source=node('a','Alberta report for GIC '+id+' (PDF)','ab-source');
  source.href='https://environment.extranet.gov.ab.ca/apps/GIC/Report/ViewReport.aspx?wellid='+id;
  source.rel='noreferrer';
  source.referrerPolicy='no-referrer';
  source.setAttribute('aria-describedby','ab-disclosure');
  article.append(source);
  if (!report) {
    article.append(node('p','No linked drilling report in this edition.'));
    return article;
  }
  const label=node('label','Drilling report');
  const select=node('select');
  for (const [rid,day,,rows] of reports) {
    select.add(new Option(rid+' · '+(day||'Undated')+' · '+rows.length+' rows',rid));
  }
  select.value=report[0];
  select.onchange=()=>{
    well.report=reports[select.selectedIndex];
    render();
    $('cards').children[i].querySelector('select').focus({preventScroll:true});
  };
  label.append(select);
  article.append(label);
  const [,day,depth,rows]=report;
  article.append(node('p',depth===null?'Drilled depth unavailable':metres(depth)+' m drilled · '+depth+' ft'),
                 node('small',day ? 'Drilling completed '+day : 'Completion date unavailable'));
  if (!rows.length) {
    article.append(node('p','No usable material bottoms in this report.'));
    return article;
  }
  const end=rows.at(-1)[0];
  if (depth!==null && end!==depth) {
    const explanation = end>depth ? 'This exceeds the reported drilled depth. Check the provincial report.' :
      'There are no material entries for the rest of the reported depth.';
    article.append(node('p','Last recorded material bottom at '+metres(end)+' m. '+explanation,'ab-caution'));
  }
  const detail=node('details'), table=node('table'), heading=node('tr');
  detail.append(node('summary','All material bottoms ('+rows.length+')'));
  heading.append(node('th','Feet'),node('th','Metres'),node('th','Material'));
  table.append(heading);
  for (const [bottom,code] of rows) {
    const tr=node('tr');
    tr.append(node('td',bottom),node('td',metres(bottom)),node('td',meta.materials[code]));
    table.append(tr);
  }
  detail.append(table);
  article.append(detail);
  return article;
}

function moveTo(feet) {
  $('depth').value=metres(feet);
  probe();
}

function rangeText([top,end]) {
  return metres(top)+'–'+metres(end)+' m ('+top+'–'+end+' ft)';
}

// A native picker gives every thin interval a full-size control, even on phones.
function picker(log,i) {
  const label=node('label','AB'[i]+' · GIC '+log.id+' · jump to a layer');
  const select=node('select');
  select.add(new Option(log.layers.length ? 'Choose an interval' : 'No logged intervals',''));
  log.layers.forEach((layer,index)=>{
    select.add(new Option((index+1)+' · '+layer[2]+' · '+layer[0]+'–'+layer[1]+' ft',index));
  });
  select.disabled=!log.layers.length;
  select.onchange=()=>{
    const layer=log.layers[select.value];
    if (layer) moveTo((layer[0]+layer[1])/2);
    else probe();
  };
  label.append(select);
  return label;
}

function probe() {
  const feet=probeFeet($('depth').value,'m');
  const max=extent(logs);
  $('depth').setAttribute('aria-invalid',String(feet===null));
  $('slider').disabled=!(max>0);
  $('slider').max=max>0 ? Math.ceil(max*.3048) : 1;
  $('slider').value=(feet??0)*.3048;
  $('slider').setAttribute('aria-valuetext',$('slider').value+' m below ground');
  for (const button of presets) {
    button.setAttribute('aria-pressed',String(feet!==null && Number($('depth').value)===+button.dataset.abMetres));
  }
  $('probe').replaceChildren(...logs.map((log,i)=>{
    const hit=feet===null ? null : sampleAtDepth(log,feet);
    const layer=hit?.matches[0];
    const result=node('div');
    const caption='AB'[i]+' · GIC '+log.id;
    result.append(node('small',caption),
      node('strong',hit ? layer?.[2] || observations[hit.status] : 'Enter a non-negative depth.'),
      node('span',layer ? rangeText(layer) : hit?.bottom!=null ? 'Last bottom at '+metres(hit.bottom)+' m' : ''));
    $('intervals').children[i].querySelector('select').selectedIndex=log.layers.indexOf(layer)+1;
    return result;
  }));
  $('plot').replaceChildren();
  if (max>0) $('plot').append(drawColumns(logs,max,'m',feet,moveTo,rangeText));
  const params=new URLSearchParams({view:'ab',wells:selected.map(w=>w.id).join(','),
    reports:selected.map(w=>w.report?.[0]??'').join(',')});
  if (feet!==null) params.set('metres',$('depth').value);
  $('link').hidden=feet===null;
  $('link').href='?'+params+'#ab-compare';
}
function render() {
  logs=selected.map(({id,report},i)=>({
    id,province:'AB',place:'AB'[i]+' · GIC '+id,layers:intervals(report?.[3]||[],meta.materials)
  }));
  $('cards').replaceChildren(...selected.map(card));
  $('intervals').replaceChildren(...logs.map(picker));
  $('jump').textContent='Compare GIC '+selected[0].id+' and '+selected[1].id+' ↓';
  describeCentre();
  probe();
  draw();
}

const presets=document.querySelectorAll('[data-ab-metres]');
for (const button of presets) button.onclick=()=>{
  $('depth').value=button.dataset.abMetres;
  probe();
};
const params=new URLSearchParams(location.search);
const ids=(params.get('wells')??'40000,257312').split(',');
const reports=(params.get('reports')??',').split(',');
const indexes=ids.length===2 ? ids.map(id=>findWell(points,id)) : [];
const requested=sharedDepth(params.get('metres'));
const badDepth=params.has('metres') && requested===null;
if (requested!==null) $('depth').value=requested;
let linked=false;
if (indexes.length!==2 || indexes.includes(null) || reports.length!==2
    || reports.some(id=>!/^\d*$/.test(id))) {
  status('Check the GIC and report IDs in this link. Showing the example pair.');
} else {
  try {
    selected=await Promise.all(indexes.map((index,i)=>load(index,reports[i])));
    linked=params.has('wells');
    if (linked) status('Shared records loaded. Use Show well to replace one column.');
    if (badDepth) status('Invalid depth in this link. Showing 10 m below ground.');
  } catch {
    status('The requested reports are unavailable. Showing the example pair.');
  }
}
if (!selected.length) selected=await Promise.all(['40000','257312'].map(id=>load(findWell(points,id))));
$('count').textContent=number(counts.wells)+' mapped GIC IDs · '+number(counts.with_layers)+
  ' with material rows · AWWID snapshot retrieved '+meta.retrieved;
const townNames = map.towns.map(([name])=>name);
$('town').append(new Option('Map centre or coordinates',''),
  ...map.towns.map(([name,a,b],i)=>{
    const suffix=townNames.indexOf(name)===townNames.lastIndexOf(name) ? '' : ' · '+a.toFixed(2)+'°, '+b.toFixed(2)+'°';
    return new Option(name+suffix,i);
  }).sort((a,b)=>a.text.localeCompare(b.text)));
$('town').onchange=()=>{
  if ($('town').value!=='') {
    const [,lat,lon]=map.towns[+$('town').value];
    locate(lat,lon,$('town').value);
  }
};
$('radius').onchange=()=>locate(...centre,$('town').value);
$('province').onclick=()=>{overview=true;draw();};
$('local').onclick=()=>{overview=false;draw();};
$('centre').onsubmit=event=>{
  event.preventDefault();
  locate(+$('lat').value,+$('lon').value);
};
$('near').onchange=()=>{$('id').value=$('near').value;};
$('depth').oninput=probe;
$('slider').oninput=()=>{$('depth').value=$('slider').value;probe();};
$('load').onsubmit=async event=>{
  event.preventDefault();
  const index=findWell(points,$('id').value.trim()), slot=+$('slot').value;
  if (index===null) {
    status('No such GIC ID in this edition. The comparison is unchanged.');
    return;
  }
  $('go').disabled=true;
  status('Opening the local reporting group…');
  try {
    const well=await load(index);
    selected[slot]=well;
    $('slot').value=String(1-slot);
    if (![...$('near').options].some(option=>Number(option.value)===well.id)) locate(well.lat,well.lon);
    $('id').value=well.id;
    $('near').value=well.id;
    render();
    status('Column '+'AB'[slot]+' now shows GIC '+well.id+' · '+well.reports.length+
      (well.reports.length===1 ? ' linked report.' : ' linked reports.'));
  } catch {
    status('Could not load that group of records. Reload the page and try again.');
  } finally {
    $('go').disabled=false;
  }
};
$('grid').inert=false;
$('compare').hidden=$('jump').hidden=false;
locate(selected[0].lat,selected[0].lon);
render();
new ResizeObserver(draw).observe($('map'));

// Reopen the actual shared result after the async data and the layout are ready.
// A plain map link stays at the top. Keep warnings and explicit destinations visible.
if (badDepth || (!linked && (params.has('wells') || params.has('reports')))) {
  $('message').scrollIntoView({block:'center'});
} else if (location.hash==='#ab-compare' || (linked && !location.hash && window.scrollY===0)) {
  $('compare').focus({preventScroll:true});
  $('compare').scrollIntoView({block:'start'});
}
