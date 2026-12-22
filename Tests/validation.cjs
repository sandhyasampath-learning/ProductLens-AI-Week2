// Offline tests with simulated model output and a fixed synthetic candidate pool.
process.chdir(require('node:path').join(__dirname,'..'));
const fs=require('fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(f,'utf8'),fn=n=>new Function('$input','$',read(n==='Select-evidence'?'App/evidence.js':'App/review.js'));
const policy=JSON.parse(read('Tests/candidates.json'))[0].candidates;
const D=JSON.parse(read('Tests/cases.json'));
const map=new Map(policy.map(s=>[s._id,s]));
for(const c of D.additional){
  if(!map.has(c.id))map.set(c.id,{...policy.find(x=>x.document_id===c.document),_id:c.id,chunk_text:c.text,start_line:c.start,end_line:c.end});
}
const one=json=>({first:()=>({json})}),selector=fn('Select-evidence'),guard=fn('Check-references');
function setup(question,rows=[...map.values()]){
 const b={question,mode:'question',focus:'',context:''};
 return selector(one({summary:{question},candidates:rows}),()=>one({body:b}))[0].json;
}
function check(p,out){
 const z=guard(one({done:true,done_reason:'stop',message:{content:JSON.stringify(out)}}),()=>one(p))[0].json;
 assert.equal(z.allow_publish,false);assert.equal(z.answer,null);return z;
}
const simulate=p=>Object.fromEntries(p.fields.map(f=>[f,p.sources.filter(s=>f==='finding'||s.kind===f||f==='proposal'&&s.role==='Proposal'||f==='policy'&&s.role==='Policy').map(s=>({source:s.key,text:s.text}))]));
for(const c of D.cases){
 const p=setup(c.question);
 const out=p.sections?Object.fromEntries(p.fields.map(f=>[f,1])):simulate(p);
 const z=check(p,out);
 console.log(c.id,p.intent?.route,z.decision,z.reasons.join(),p.sources.map(x=>x.kind).join());
 if(c.expected.length){
   assert(c.expected.every(id=>p.selected_top5.includes(id)));
   assert.equal(z.decision,'REVIEW');assert(z.analysis.finding);
   assert.equal(check(setup(c.question,[...map.values()].filter(x=>x._id!==c.expected[0])),out).decision,'INSUFFICIENT_EVIDENCE');
   const bad=structuredClone(out);if(p.sections)bad[p.fields[0]]=99;else Object.values(bad).find(v=>v.length)[0].source=99;assert.equal(check(p,bad).decision,'BLOCKED');
 }else assert.equal(z.decision,'INSUFFICIENT_EVIDENCE');
}

for(const c of D.cases){
 const p=setup(c.question);
 if(!p.sections)continue;
 const safe=Object.fromEntries(p.fields.map(f=>[f,1]));
 for(const field of p.fields){
   for(const [i,quote] of p.sections[field].options.entries()){
     const z=check(p,{...safe,[field]:i+1});
     assert.equal(z.decision,'REVIEW',JSON.stringify(z));assert(z.analysis.finding.includes(quote));
     assert(z.citations.find(x=>x.kind===field).text.includes(quote));
   }
   for(const bad of [0,null,'1',-1,1.2,999,undefined])assert.equal(check(p,{...safe,[field]:bad}).decision,'BLOCKED');
   const t=structuredClone(p);
   t.sections[field].options[0]='incorrect CAD 25.00';
   assert.equal(check(t,safe).decision,'BLOCKED');
 }
}

const comp=setup(D.cases[10].question);
assert.equal(comp.intent.route,'comparison');
const real=check(comp,{approval:1,draft:1});
assert.equal(real.citations.length,2);
assert.equal(real.analysis.finding.includes('CAD 250.00'),true);
assert.equal(check(comp,{approval:1}).decision,'BLOCKED');
assert.equal(check(comp,{approval:1,draft:'CAD 25-00.00'}).decision,'BLOCKED');
const m=structuredClone(comp);m.sources[0].status='Draft';assert.equal(check(m,{approval:1,draft:1}).decision,'BLOCKED');
const altered=structuredClone(comp);altered.sections.approval.options[0]=altered.sections.approval.options[0].replace('250.00','25-00.00');assert.equal(check(altered,{approval:1,draft:1}).decision,'BLOCKED');
const covered=setup('How does the approved rule compare with draft FR-03?');assert.equal(check(covered,{approval:1,draft:1}).decision,'REVIEW');
const unsupported=setup('How does draft FR-03 differ from approved policy and FR-99?');assert.equal(check(unsupported,{approval:1,draft:1}).decision,'BLOCKED');
const free=setup('Tell me about payments.');assert.equal(check(free,{finding:[{source:1,text:'CAD 25-00.00'}]}).decision,'BLOCKED');
console.log('PASS support, roles, malformed numbers, required labels');
