import {community} from './coverage-model.mjs';
import {ontarioQuery,ontarioLog} from './ontario.mjs';
import {drawColumns} from './columns.mjs';
import {el,node,read,option,format} from "./shared.mjs";
import {depth,depthLabel,extent,tableRows,alignedLayers,observations,probeFeet} from "./model.mjs";
import {sourceLink, renderProbe} from './probe.mjs';
let records=[];
let feet = 20 / 0.3048;
const key=log=>log.province+"-"+log.id;

function panel(log,max,unit){
 const box=node("article");box.append(node("h2",log.place),node("p",log.province+" · Well "+log.id));
 const table=node("table"),head=node("thead"),headers=node("tr");headers.append(node("th","Depth ("+unit+")"),node("th","Driller’s description"));head.append(headers);table.append(head);
 const body=node("tbody");for(const [a,b,text,note] of tableRows(log.layers)){const row=node("tr");row.append(node("td",depthLabel(a,unit)+"–"+depthLabel(b,unit)),node("td",text));if(note)row.lastChild.append(node("small",note,"source-note"));body.append(row);}table.append(body);box.append(table);
 if(log.drilled)box.append(node('p','Recorded drilling completion: '+log.drilled));if(log.fetched_at)box.append(node('p','Live Ontario record retrieved '+log.fetched_at));box.append(sourceLink(log));return box;
}
function render(loadOntario){
 const columns = ["left","right"];
 const logs = columns.map(id=>records.find(r=>key(r)===el(id).value));
 el('swap').disabled = el('left').disabled;
 const pending = el('shared-ontario');
 pending.replaceChildren();
 el('well-comparison').hidden = logs.some(log => !log);
 if (el('well-comparison').hidden) {
   pending.append(node('p', 'This link includes an Ontario well outside the saved sample. Load it from the province or choose another well above.'));
   for (const id of columns.filter((id,i) => !logs[i])) {
     const number = el(id).value.slice(3);
     const button = node('button', 'Load well ' + number + ' from Ontario');
     button.type = 'button';
     button.onclick = () => loadOntario(number, id);
     pending.append(button);
   }
   return;
 }
 const max=extent(logs);
 const limit=el("scale").value==="shallow" ? Math.min(...logs.map(log=>extent([log]))) : max;
 // Use the same displayed depth axis as the plotted logs. Never clip an
 // entered depth to this axis: it still drives the sample and both readings.
 const slider = el('pair-slider');
 const axisUnit = el('units').value;
 const maxDepth = Number(depth(limit, axisUnit).toPrecision(14));
 slider.max = String(maxDepth);
 slider.value = feet == null ? '0' : el('probe-depth').value;
 slider.setAttribute('aria-valuetext', slider.value + ' ' + axisUnit);
 el('depth-note').textContent = feet != null && feet > limit
   ? 'Marker outside the displayed axis. The readings still use your entered depth.'
   : '';
 el("well-plot").replaceChildren(drawColumns(logs,limit,el("units").value,feet,value=>{
   el('probe-depth').value=String(Number(depth(value,el("units").value).toPrecision(12)));
   el('probe-depth').dispatchEvent(new Event('input'));
 }));
 el("result").replaceChildren(...logs.map(r=>panel(r,max,el("units").value)));
 const unit=el("units").value;
 el("aligned-head").replaceChildren(...["Depth ("+unit+")",...logs.map(log=>log.place+" · "+log.id)].map(label=>node("th",label)));
 renderProbe(records,logs,feet,unit);
 const rows=alignedLayers(logs[0].layers,logs[1].layers);
 el("aligned").replaceChildren(...rows.map(([a,b,left,right])=>{
   const tr=node("tr");
   tr.append(node("td",depthLabel(a,unit)+"–"+depthLabel(b,unit)),node("td",left),node("td",right));
   return tr;
 }));
 el("notice").textContent="Each band is a driller’s interval. Select one to inspect its midpoint in both wells. Colours distinguish successive intervals, diagonal lines show unlogged depths, and the dashed line marks the selected depth.";

}
const view=new URLSearchParams(location.search).get('view');
const mapView=['ab','bc'].includes(view);
el(mapView?view+'-tab':'pair-tab').setAttribute('aria-current','page');
if(view==='ab'){
 el('pair-view').hidden=true;el('ab-view').hidden=false;
 document.querySelector('.metric').hidden=true;
 document.querySelector('.caption p').textContent='How deep did nearby drillers go? Explore Alberta well records and compare the materials recorded at two sites.';
 import('./ab.mjs').catch(()=>el('ab-count').textContent='The Alberta map could not load. Reload the page or open the provincial source.');
}else if(mapView){
 el('pair-view').hidden=true;el('bc-view').hidden=false;
 document.querySelector('.metric').hidden=true;
 document.querySelector('.caption p').textContent='Explore the provincial well index, select three logs and see what drillers recorded at the same depth.';
 import('./bc.mjs').catch(()=>el('bc-count').textContent='The map module failed to load. Reload the page or choose Two well logs.');
}else try{
 const [status,logs]=await Promise.all([read("status"),read("logs")]);records=logs;
 el("count").textContent=format.format(status.count);el("stamp").textContent=status.intervals+" intervals · BC/NS retrieved "+status.retrieved+(status.ontario_checked_at?" · Ontario retrieved "+status.ontario_checked_at.slice(0,10):"");
 for(const id of ["left","right"]){for(const log of records)option(id,log.province+" · "+log.place+" · "+log.id,key(log));}
 el("left").value="BC-48";el("right").value=key(records.find(r=>r.province==="NS"&&r.place==="Fall River"));
 const controlIds = ["left", "right", "units", "scale"];
 const url = new URL(window.location.href);
 for (const id of controlIds) {
   const value = url.searchParams.get(id);
   const select = el(id);
   if (Array.from(select.options).some(option => option.value === value)) select.value = value;
   else if (["left","right"].includes(id) && /^ON-[0-9]{5,9}$/.test(value)) {
     option(id, "Ontario " + value.slice(3) + " · Load needed", value);
     select.value = value;
   }
 }
 option('sample-area', 'All communities', '');
 function addArea(log) {
   if (![...el('sample-area').options].some(o => o.value === community(log))) {
     option('sample-area', log.place + ' · ' + log.province, community(log));
   }
 }
 for (const log of [...records].sort((a, b) => a.place.localeCompare(b.place))) addArea(log);
 const area = url.searchParams.get('area');
 if (records.some(log => community(log) === area)) el('sample-area').value = area;
 option('sample-status', 'All evidence', '');
 for (const [status, label] of Object.entries(observations)) option('sample-status', label, status);
 const start = url.searchParams.get('depth');
 if (start !== null && probeFeet(start, el('units').value) !== null) el('probe-depth').value = start;
 else el('probe-depth').value = el('units').value === 'ft' ? '65.616797900262' : '20';
 feet = probeFeet(el('probe-depth').value, el('units').value);
 function update() {
   const selection = new URL(window.location.href);
   for (const id of controlIds) selection.searchParams.set(id, el(id).value);
   if (el('sample-area').value) selection.searchParams.set('area', el('sample-area').value);
   else selection.searchParams.delete('area');
   if (feet == null) selection.searchParams.delete('depth');
   else selection.searchParams.set('depth', el('probe-depth').value);
   window.history.replaceState(window.history.state, '', selection);
   render(loadOntario);
 }
 document.querySelector('form[aria-label="Comparison filters"]').addEventListener("change", event => {
   if (event.target.id === 'units' && feet != null) {
     el('probe-depth').value = String(Number(depth(feet, el('units').value).toPrecision(14)));
   }
   update();
 });
 el('probe-depth').addEventListener('input', () => {
   feet = probeFeet(el('probe-depth').value, el('units').value);
   update();
 });
 el('swap').onclick = () => {
   const first = el('left').value;
   el('left').value = el('right').value;
   el('right').value = first;
   update();
 };
 el('pair-slider').oninput = event => {
   const slider = event.currentTarget;
   const metresOrFeet = Number(slider.valueAsNumber.toFixed(3));
   el('probe-depth').value = slider.value === slider.max ? slider.max : String(Math.min(metresOrFeet, Number(slider.max)));
   el('probe-depth').dispatchEvent(new Event('input'));
 };
 el('example').onclick = () => {
   el('sample-area').value = ''; el('sample-status').value = '';
   el('left').value = 'BC-30145'; el('right').value = 'NS-000119';
   el('units').value = 'm'; el('probe-depth').value = '20';
   feet = probeFeet('20', 'm');
   update();
 };
 el('sample-area').onchange = update;
 el('sample-status').onchange = () => render(loadOntario);
 for (const button of document.querySelectorAll('#coverage-examples button')) {
   button.onclick = () => {
     el('sample-area').value = 'Langley';
     el('sample-status').value = '';
     el('units').value = 'm';
     el('probe-depth').value = button.dataset.metres;
     el('probe-depth').dispatchEvent(new Event('input'));
   };
 }
 async function loadOntario(number, target) {
   const message = el('ontario-message');
   if (el('ontario-load').disabled) return;
   const controls = [el('swap'), el('ontario-load'), el('example'), el('left'), el('right'), el('units'), el('scale'),
                     ...el('shared-ontario').querySelectorAll('button')];
   controls.forEach(control => control.disabled = true);
   message.textContent = 'Requesting the Ontario well record…';
   try {
     const response = await fetch(ontarioQuery(number), {
       signal: AbortSignal.timeout(30000), credentials: 'omit', referrerPolicy: 'no-referrer'
     });
     if (!response.ok) throw Error('Ontario returned HTTP ' + response.status);
     const data = await response.json();
     if (data.error) throw Error(data.error.message || 'The source reported an error.');
     if (data.features?.length !== 1) throw Error('No single well record matched this ID. Use the official Ontario map.');
     const log = ontarioLog(data.features[0].attributes);
     if (log.id !== number) throw Error('Ontario returned a different well ID.');
     log.fetched_at = new Date().toISOString();
     const previous = records.findIndex(r => key(r) === key(log));
     if (previous < 0) records.push(log);
     else records[previous] = log;
     for (const id of ['left', 'right']) {
       const label = log.province + ' · ' + log.place + ' · ' + log.id;
       const existing = [...el(id).options].find(o => o.value === key(log));
       if (existing) existing.textContent = label;
       else option(id, label, key(log));
     }
     addArea(log);
     el(target).value = key(log);
     el('count').textContent = format.format(records.length);
     message.textContent = 'Loaded Ontario ' + log.id + ' · ' + log.layers.length +
       ' recorded intervals · Retrieved ' + log.fetched_at +
       '. Live additions last only in this tab. Shared links to uncaptured IDs must be loaded again.';
     update();
   } catch (error) {
     message.textContent = error.message + ' The existing comparison is unchanged.';
   } finally {
     controls.forEach(control => control.disabled = false);
   }
 }
 el('ontario-lookup').addEventListener('submit', event => {
   event.preventDefault();
   loadOntario(el('ontario-id').value.trim(), 'left');
 });
 render(loadOntario);
 if (location.hash === "#coverage") el("coverage").scrollIntoView();
}catch{el("notice").textContent="The well logs could not be loaded. See Sources & method for the original records.";}
