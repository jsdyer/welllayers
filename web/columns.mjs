import {depthLabel} from './model.mjs';
import {node} from './shared.mjs';

const palette = ['#cfac76', '#9db2a4', '#b28e85', '#92a7bb', '#c6be8e', '#a797ac'];
export function drawColumns(logs, limit, unit, probe, selectDepth, intervalLabel) {
  const plot = node('div', undefined, 'columns');
  plot.append(node('span',unit,'axis-title'));
  for (const well of logs) {
    const heading = node('div', undefined, 'well-heading');
    heading.append(node('strong',well.place));
    if (well.province!=='AB') heading.append(node('small',well.province+' · '+well.id));
    plot.append(heading);
  }
  const ruler = node('div',undefined,'ruler');
  for (let i = 0; i <= 5; i++) {
    const tick = node('span',depthLabel(i*limit/5,unit));
    tick.style.top=(20*i)+'%'; ruler.append(tick);
  }
  plot.append(ruler);
  for (const [column,well] of logs.entries()) {
    const track = node('div',undefined,'well-track');
    if (!well.layers.length) {
      track.append(node('small','No logged intervals','empty-track'));
      plot.append(track);
      continue;
    }
    const bottom = Math.max(...well.layers.map(row=>row[1]));
    // Alberta logs use contiguous intervals. Give each column a single tab stop
    // and let the arrow keys reach even a layer thinner than one screen pixel.
    const byLayer = well.province==='AB';
    if (byLayer) {
      const layers=well.layers, last=layers.length-1;
      const index=probe==null ? -1 : layers.findIndex(([a,b])=>a<=probe && probe<b);
      const current=index>=0 ? index : probe==null ? 0 : last;
      track.id='ab-track-'+column;
      track.tabIndex=0;
      track.setAttribute('role','slider');
      track.setAttribute('aria-label',well.place+' · layer below ground');
      track.setAttribute('aria-orientation','vertical');
      track.setAttribute('aria-valuemin','1');
      track.setAttribute('aria-valuemax',String(layers.length));
      track.setAttribute('aria-valuenow',String(current+1));
      track.setAttribute('aria-valuetext',index>=0
        ? (index+1)+' · '+layers[index][2]+' · '+intervalLabel(layers[index])
        : probe==null ? 'No depth selected' : 'At or beyond the end of this log');
      track.onkeydown=event=>{
        const next={ArrowUp:current-1,ArrowLeft:current-1,ArrowDown:current+1,
          ArrowRight:current+1,Home:0,End:last}[event.key];
        if (!Number.isInteger(next) || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        const [start,end]=layers[Math.max(0,Math.min(last,next))];
        selectDepth((start+end)/2);
        document.getElementById(track.id)?.focus({preventScroll:true});
      };
    }
    if (bottom < limit) {
      const beyond=node('div',undefined,'beyond');
      beyond.style.top=100*bottom/limit+'%';
      if (bottom/limit<.86) beyond.append(node('small','End of log · '+depthLabel(bottom,unit)+' '+unit));
      track.append(beyond);
    }
    // Preserve overlapping source records in separate lanes inside the same track.
    const ends = [];
    const lanes = well.layers.map(([start,end])=>{
      let index=ends.findIndex(last=>last<=start);
      if(index<0) index=ends.length;
      ends[index]=end;
      return index;
    });
    well.layers.forEach(([start,end,material],i)=>{
      if (start>=limit) return;
      const band=node(byLayer?'span':'button',undefined,'slice');
      const hi=Math.min(end,limit);
      const span=(hi-start)/limit;
      if (!byLayer) band.type='button';
      band.style.cssText=['top:'+100*start/limit+'%','height:'+100*span+'%',
        'left:'+100*lanes[i]/ends.length+'%','width:'+100/ends.length+'%',
        'background-color:'+(material==='Material unrecorded'?'#d3d4ce':palette[i%palette.length])].join(';');
      const bounds=intervalLabel ? intervalLabel([start,end]) : depthLabel(start,unit)+'–'+depthLabel(end,unit)+' '+unit;
      const label=bounds+' · '+material;
      band.title=label;
      if (!byLayer) band.setAttribute('aria-label',well.place+' · '+label);
      band.id='band-'+column+'-'+i;
      if(span>=.045) band.append(node('span',(i+1)+' · '+material));
      band.addEventListener('click',()=>{
        selectDepth((start+hi)/2);
        document.getElementById(byLayer?track.id:band.id)?.focus({preventScroll:true});
      });
      track.append(band);
    });
    if(probe!=null && probe<=limit){
      const marker=node('div',undefined,'probe-marker');marker.style.top=100*probe/limit+'%';track.append(marker);
    }
    plot.append(track);
  }
  return plot;
}
