import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {findWell,intervals,region} from '../web/ab-model.mjs';
import {sampleAtDepth} from '../web/model.mjs';

test('GIC lookup uses the full ID and preserves index zero',()=>{
  const points=[40,52000,-112000,100, 99,52000,-112000,90];
  assert.equal(findWell(points,'40'),0);
  assert.equal(findWell(points,'99'),1);
  for (const id of ['4','42','99x','-40','40e0','100']) assert.equal(findWell(points,id),null);
});

test('radius includes co-located entries and counts undrilled records separately',()=>{
  const points=[40,52000,-112000,100, 99,52000,-112000,null,
    103,52000,-112010,60, 121,52000,-113000,200];
  const result=region(points,52,-112,2);
  assert.equal(result.total,3);
  assert.equal(result.measured,2);
  assert.equal(result.median,80);
  assert.deepEqual(result.nearby.map(row=>row.id),[40,99,103]);
  assert.equal(region(points,52,-113,5).median,200);
  assert.equal(region(points,56,-115,2).median,null);
});

test('AWWID material bottoms share bands at ties and preserve boundary semantics',()=>{
  const materials=['Clay','Shale','Sand'];
  const layers=intervals([[2,0],[2,1],[7,2]],materials);
  assert.deepEqual(layers,[[0,2,'Clay / Shale'],[2,7,'Sand']]);
  assert.equal(sampleAtDepth({layers},2).matches[0][2],'Sand');
  assert.equal(sampleAtDepth({layers},7).status,'bottom');
  assert.throws(()=>intervals([[2,0],[1,1]],materials));
  assert.throws(()=>intervals([[2,5]],materials));
});

test('published Alberta example is reproducible from the bundled index and reports',()=>{
  const read=name=>readFileSync(new URL('../web/data/ab/'+name,import.meta.url));
  const meta=JSON.parse(read('edition.json'));
  const points=JSON.parse(gunzipSync(read('index.json.gz')));
  assert.equal(points.length,4*meta.counts.wells);
  for (let i=4; i<points.length; i+=4) assert.ok(points[i]>points[i-4]);
  const {total,measured,median}=region(points,52.201,-112.364,10);
  assert.deepEqual([total,measured,median],[343,326,100]);
  for (const [id,depth] of [[40000,195],[257312,220]]) {
    const i=findWell(points,String(id));
    const chunk=JSON.parse(gunzipSync(read(Math.floor(i/meta.chunk)+'.json.gz')));
    const [actual,[report]]=chunk[i%meta.chunk];
    assert.equal(actual,id);
    assert.equal(report[2],depth);
    const layers=intervals(report[3],meta.materials);
    assert.equal(sampleAtDepth({layers},10/.3048).matches[0][2],'Shale');
  }
});

test('all Alberta groups match the index, typed fields and published counts',()=>{
  const read=name=>readFileSync(new URL('../web/data/ab/'+name,import.meta.url));
  const meta=JSON.parse(read('edition.json'));
  const points=JSON.parse(gunzipSync(read('index.json.gz')));
  const counts={wells:0,reports:0,with_layers:0,with_depth:0,published_rows:0};
  const seen=new Set();
  for (let file=0;file<Math.ceil(meta.counts.wells/meta.chunk);file++) {
    const group=JSON.parse(gunzipSync(read(file+'.json.gz')));
    for (const row of group) {
      const [gic,reports]=row, i=4*counts.wells++;
      assert.equal(row.length,2);
      assert.equal(gic,points[i]);
      assert.ok(Number.isSafeInteger(gic) && Number.isSafeInteger(points[i+1]) && Number.isSafeInteger(points[i+2]));
      let max=null, hasLayers=false;
      for (const report of reports) {
        const [id,day,depth,layers]=report;
        assert.equal(report.length,4);
        assert.ok(Number.isSafeInteger(id) && !seen.has(id));
        seen.add(id);
        counts.reports++;
        assert.ok(day===null || /^\d{4}-\d{2}-\d{2}$/.test(day));
        if (depth!==null) {
          assert.ok(Number.isFinite(depth) && depth>0);
          max=Math.max(depth,max||0);
        }
        let last=0;
        for (const item of layers) {
          const [bottom,material]=item;
          if (item.length!==2 || !Number.isFinite(bottom) || bottom<=0 || bottom<last ||
              !Number.isInteger(material) || !meta.materials[material]) assert.fail('Bad material row');
          last=bottom;
          counts.published_rows++;
          hasLayers=true;
        }
      }
      assert.equal(points[i+3],max);
      if (hasLayers) counts.with_layers++;
      if (max!==null) counts.with_depth++;
    }
  }
  for (const [k,n] of Object.entries(counts)) assert.equal(n,meta.counts[k],k);
});
