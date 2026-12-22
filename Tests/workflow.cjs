// Exercises this repository's trusted, network-free n8n example with a minimal local runner.
// No n8n server required. Never run workflow files obtained from untrusted sources.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const w = require('../workflows/ProductLens-Offline-Demo.json');
const nodes = new Map(w.nodes.map(n => [n.name,n]));
assert.equal(w.active,false);
assert.equal(nodes.size,8);
assert.deepEqual(w.pinData,{});
for (const n of w.nodes) {
  assert(!('credentials' in n || 'webhookId' in n));
  assert(['n8n-nodes-base.manualTrigger','n8n-nodes-base.code'].includes(n.type));
}
for (const [name,file] of [['Prepare query','query'],['PM - Select evidence','evidence'],['PM - Check references','review']]) {
  const src = fs.readFileSync(path.join(__dirname,'..','App',file+'.js'),'utf8').replaceAll('\r\n','\n');
  assert.equal(nodes.get(name).parameters.jsCode,src);
}
function run(invalid) {
  const outputs = new Map();
  let name='Start offline demo', last;
  while(name) {
    assert(!outputs.has(name));
    const n=nodes.get(name);
    let value={};
    if(n.type==='n8n-nodes-base.code') {
      let code=n.parameters.jsCode;
      if(invalid && name==='Simulate Qwen selection') code=code.replace('draft:1','draft:99');
      const fn=new Function('$input','$',code);
      value=fn(last, key=>outputs.get(key))[0].json;
    }
    last={first:()=>({json:value})};
    outputs.set(name,last);
    name=w.connections[name]?.main[0][0].node;
  }
  assert.equal(outputs.size,nodes.size);
  const result=last.first().json;
  assert.equal(result.allow_publish,false);
  return result;
}
const result=run(false);
assert.equal(result.decision,'REVIEW');
assert.equal(result.citations.length,2);
assert.match(result.finding,/CAD 250\.00/);
assert.deepEqual(result.citations.map(c=>c.role).sort(),['Policy','Proposal']);
assert.equal(run(true).decision,'BLOCKED');
console.log('PASS offline demo graph, Q11 citations and invalid selection rejection');
