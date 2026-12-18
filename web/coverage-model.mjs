import {sampleAtDepth} from './model.mjs';

export function community(log) {
  // A township loaded from Ontario can share a display name with a BC or NS place.
  return log.province === 'ON' ? 'ON-' + log.place : log.place;
}

export function coverageAt(logs, feet) {
  const tally = {described: 0, uncertain: 0, missing: 0, ended: 0};
  for (const log of logs) {
    switch (sampleAtDepth(log, feet).status) {
      case 'described': tally.described++; break;
      case 'absent':
      case 'gap': tally.missing++; break;
      case 'bottom':
      case 'beyond': tally.ended++; break;
      default: tally.uncertain++;
    }
  }
  return tally;
}

// Every interval is half-open. Between two consecutive boundaries the tally
// is constant, so sampling the left boundary captures even very short intervals.
export function coverageSeries(logs) {
  const edges = new Set([0]);
  for (const log of logs) for (const [top, end] of log.layers) {
    edges.add(top);
    edges.add(end);
  }
  return [...edges].sort((a, b) => a - b).map(feet => ({feet, ...coverageAt(logs, feet)}));
}
