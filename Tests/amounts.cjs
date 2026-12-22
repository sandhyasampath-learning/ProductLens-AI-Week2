// Offline tests with simulated model output and a fixed synthetic candidate pool.
process.chdir(require('node:path').join(__dirname,'..'));
const fs=require('fs'), assert=require('node:assert/strict');
const r=JSON.parse(fs.readFileSync('Tests/candidates.json'))[0];
const one=json=>({first:()=>({json})});
const f=file=>new Function('$input','$',fs.readFileSync(file,'utf8'));
const select=f('App/evidence.js'), guard=f('App/review.js');
function make(question='How does draft FR-03 differ from the approved confirmation rule for payments up to CAD 250?',mode='question',focus='',context=''){
 const body={question,mode,focus,context};
 const conf=f('App/query.js')(one({body}))[0].json;
 const data=structuredClone(r);
 data.summary.question=conf.question;
 const p=select(one(data),name=>{assert.equal(name,'PM - Local questions');return one({body})})[0].json;
 return p;
}
function run(p, obj,fn=guard) {
 const v=fn(one({done:true,done_reason:'stop',message:{content:JSON.stringify(obj)}}),name=>{assert.equal(name,'PM - Select evidence');return one(p)})[0].json;
 assert(!v.allow_publish && v.answer===null);
 return v;
}
const p=make();
console.log(p.sources.map(x=>[x.key,x.role,x.id]));
const context=p.question+' Draft — When exactly one invoice qualifies and the deposit is CAD 250.00 or less, the proposal would mark the invoice paid without user confirmation, even if the payer reference is missing.';
const follow=x=>make('What if the payment amount is CAD '+x+' instead? Would the two approaches still differ?','follow_up','',context);
function reply(arr){
 const key=role=>arr.sources.find(s=>s.role===role).key;
 return {proposal:[{source:key('Proposal'),text:'Larger amounts need confirmation.'}],policy:[{source:key('Policy'),text:'All payments require confirmation.'}],additional:[]};
}
for(const x of ['249.99','250.00','250.01','275','1,000.00']){
 const packet=follow(x),actual=run(packet,reply(packet));
 assert.equal(packet.compare,true);
 assert.equal(actual.decision,'REVIEW',JSON.stringify(actual.reasons));
 assert.equal(actual.calculation.above_limit,Number(x.replace(',',''))>250);
 assert.equal(actual.citations.length,2);
 console.log(actual.analysis.finding.split('\n')[0]);
}
const f1=follow('250.01');
function change(p,term,replacement){const x=structuredClone(p);for(const s of x.sources)s.text=s.text.replaceAll(term,replacement);x.request.messages[1].content=x.request.messages[1].content.replaceAll(term,replacement);return x;}
assert.equal(run(change(f1,'CAD 250.00','CAD 300.00'),reply(f1)).calculation.above_limit,false);
assert.equal(run(change(f1,'Larger amounts would still require confirmation.',''),reply(f1)).decision,'BLOCKED');
assert.equal(run(change(f1,'every reconciliation','some reconciliations'),reply(f1)).decision,'BLOCKED');
assert.equal(run(f1,{...reply(f1),proposal:[]}).decision,'BLOCKED');
assert.equal(run(f1,{...reply(f1),policy:[{source:99,text:'Testing.'}]}).decision,'BLOCKED');
assert.equal(follow('250.005').comparisonAmount,null);
assert.equal(make('What about CAD 250 and CAD 450?','follow_up','',context).comparisonAmount,null);
assert.equal(make('What if two invoices have identical balances?','follow_up','',context).comparisonAmount,null);
assert.equal(make('What if the amount is CAD 225 instead?','follow_up','','A payment is complete').compare,false);
console.log('Threshold tests passed');
