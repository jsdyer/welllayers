import test from 'node:test';
import assert from 'node:assert/strict';
import {nearest,bcTag,readBC} from '../web/bc-model.mjs';

test('nearest tags preserve distance order and colocated wells',()=>{
 const sample=[[10,49100,-122500],[3,49100,-122500],[8,50000,-121111]];
 assert.deepEqual(nearest(sample,49.1,-122.5).map(r=>r.id),[3,10,8]);
 assert.equal(nearest(sample,49.1,-122.5,1)[0].km,0);
});
test('prefer valid intervals and exclude personal data',()=>{
 const raw={well_tag_number:55677,city:'Langley',street_address:'private',lithologydescription_set:[
  {start:'2.00',end:'4',lithology_raw_data:'  Clay '},{start:null,end:5},{start:0,end:0},
  {start:'0.0',end:'2.00',lithology_observation:'wet'}
 ]};
 const r=readBC(raw,'55677');
 assert.deepEqual(r.layers,[[0,2,'Material unrecorded','wet'],[2,4,'Clay','']]);
 assert.ok(!JSON.stringify(r).includes('private'));
 assert.throws(()=>readBC(raw,'5'));
 assert.throws(()=>readBC({...raw,is_published:false},55677));
 assert.throws(()=>readBC({...raw,lithologydescription_set:[]},55677));
 assert.throws(()=>bcTag('../123'));
});
