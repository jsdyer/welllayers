import test from 'node:test';import assert from 'node:assert/strict';
import {ontarioLog,inFeet,ontarioQuery} from '../web/ontario.mjs';
test('Ontario mixed units retain source codes and align at the same physical depth',()=>{const r=ontarioLog({WELL_ID:'9999999',GEO:'BRWN ;SAND ;;;0 m;3.048 m|GREY ;CLAY ;;;10 ft;20 ft|',GEOGRAPHIC_TOWNSHIP_NAME:'New Township',WELL_COMPLETED_DATE:'2020/01/01'});assert.deepEqual(r.layers.map(x=>x.slice(0,3)),[[0,10,'BRWN / SAND'],[10,20,'GREY / CLAY']]);assert.match(r.layers[0][3],/0 m–3.048 m/);assert.equal(r.drilled,'2020/01/01');});
test('missing, reversed or unfamiliar intervals are rejected instead of assigned a unit',()=>{for(const x of ['12','12 yards','-1 ft','Infinity m'])assert.throws(()=>inFeet(x));assert.throws(()=>ontarioLog({WELL_ID:'9999999',GEO:';;;;20 ft;10 ft|'}));assert.throws(()=>ontarioLog({WELL_ID:'9999999',GEO:''}));});
test('arbitrary valid IDs are supported and SQL fragments are rejected',()=>{assert.equal(new URL(ontarioQuery('9876543')).searchParams.get('where'),"WELL_ID='9876543'");assert.throws(()=>ontarioQuery("12345' OR 1=1"));});

test('a leading decimal in metres or feet keeps its original value and layer boundaries', () => {
  const log = ontarioLog({
    WELL_ID: '6509742',
    GEOGRAPHIC_TOWNSHIP_NAME: 'GUELPH',
    GEO: 'BLCK ;LOAM ;;;0 m;.6 m|GREY ;CLAY ;STNS ;;.6 m;29.87 m|;GRVL ;;;29.87 m;30.48 m|',
  });
  assert.equal(log.layers.length, 3);
  assert.equal(log.layers[0][1], inFeet('0.6 m'));
  assert.equal(log.layers[0][1], log.layers[1][0]);
  assert.match(log.layers[0][3], /0 m–\.6 m/);
  assert.equal(log.layers[2][1], 100);
  assert.equal(inFeet('.25 ft'), 0.25);
  for (const text of ['. m', '-.6 m', '.6', '.6.2 m', '.6 yards', '9'.repeat(350)+' m']) {
    assert.throws(() => inFeet(text));
  }
});
