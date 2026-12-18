import {el, node} from './shared.mjs';
import {coverageAt, coverageSeries} from './coverage-model.mjs';
import {depth, depthLabel} from './model.mjs';

const bands = [
  ['described', 'Reported material', '#206b60'],
  ['uncertain', 'Unknown, blank or overlapping', '#e4a63e'],
  ['missing', 'Gap or no intervals', '#987661'],
  ['ended', 'Log ended', '#e0dacd'],
];
const graph = el('coverage-plot');
const slider = el('coverage-slider');
let previous = [];
let series = [];

function svg(tag, attributes) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

function move(input) {
  const field = el('probe-depth');
  field.value = String(Number(input.toPrecision(14)));
  field.dispatchEvent(new Event('input'));
}
slider.oninput = () => move(slider.valueAsNumber);
graph.onclick = event => {
  const bounds = graph.getBoundingClientRect();
  const fraction = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
  move(fraction * Number(slider.max));
};

export function renderCoverage(logs, feet, unit) {
  el('coverage').hidden = feet === null;
  if (feet === null) return;
  if (previous.length !== logs.length || logs.some((log, index) => previous[index] !== log)) {
    series = coverageSeries(logs);
    previous = [...logs];
  }
  const total = logs.length;
  const maximum = series.at(-1)?.feet || 0;
  const tally = coverageAt(logs, feet);
  const point = depthLabel(feet, unit) + ' ' + unit;
  el('coverage-score').textContent = tally.described + ' of ' + total + ' logs report material at ' + point;
  el('coverage-counts').replaceChildren(...bands.map(([field, label, color]) => {
    const item = node('li', label + ' · ' + tally[field]);
    item.style.borderColor = color;
    return item;
  }));
  el('coverage-body').hidden = !maximum;
  if (!maximum) return;
  const x = value => 1000 * value / maximum;
  const y = count => 200 * (1 - count / total);
  const cumulative = series.map(() => 0);
  const shapes = [];
  // Paint larger cumulative areas first, then the smaller ones on top.
  for (const [field, , fill] of bands) {
    let d = 'M0 200';
    series.forEach((row, index) => {
      cumulative[index] += row[field];
      d += 'H' + x(row.feet) + 'V' + y(cumulative[index]);
    });
    shapes.unshift(svg('path', {d: d + 'V200Z', fill}));
  }
  if (feet <= maximum) {
    const marker = x(feet);
    for (const [stroke, width] of [['white', 5], ['#352012', 2]]) {
      shapes.push(svg('line', {x1: marker, x2: marker, y1: 0, y2: 200, stroke,
        'stroke-width': width, 'vector-effect': 'non-scaling-stroke'}));
    }
  }
  graph.replaceChildren(...shapes);
  graph.setAttribute('aria-label', 'Number of logs by depth from 0 to ' + depthLabel(maximum, unit) + ' ' + unit +
    '. ' + el('coverage-score').textContent);
  el('coverage-top').textContent = total;
  el('coverage-ticks').replaceChildren(...[0, 0.25, 0.5, 0.75, 1].map(fraction =>
    node('span', depthLabel(maximum * fraction, unit))));
  slider.max = String(depth(maximum, unit));
  slider.value = String(depth(feet, unit));
  slider.setAttribute('aria-valuetext', depthLabel(Math.min(feet, maximum), unit) + ' ' + unit);
  el('coverage-caption').textContent = 'Depth below local ground (' + unit + ')' +
    (feet > maximum ? ' · Selected depth is beyond this chart' : '');
}
