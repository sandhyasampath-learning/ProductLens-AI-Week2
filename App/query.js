const b=$input.first().json.body;
const clean=x=>typeof x==='string'?x.trim().replace(/\s+/gu,' '):'';
const ask=clean(b?.question), scope=clean(b?.focus), prior=clean(b?.context);
const modes=['question','readiness','follow_up'];
if (!ask || ask.length>800 || !modes.includes(b.mode) || prior.length>900 || scope.length>200)
  throw new Error('Invalid analysis input');
if (b.mode==='follow_up' && !prior) throw new Error('Missing prior question');
const question=[scope,ask,prior.slice(0,300)].filter(Boolean).join(' | ');
// ProductLens PM analysis · Node 02 · Run Once for All Items.
// Only assisted readiness gets targeted lexical terms and a broader candidate pool.
// Keep question unchanged for semantic search and Node 08 context validation.
// These are retrieval hints only. The checker still requires retrieved evidence.
const assisted=b.mode==='readiness' && /^Assisted invoice lookup(?:,|$)/i.test(scope);
const hints='BR-03 count complete result set eligible invoice suggestion several qualify default failed search unknown count BR-04 FR-01 FR-02 FR-04 Q-01';
const bm25_query=assisted ? [question,hints].join(' ') : question;
const candidate_k=assisted ? 50 : 30;
return [{json:{question,ask,scope,prior,mode:b.mode,namespace:'ledgerflow',
   top_k:5,candidate_k,bm25_query,question_type:'product_analysis'}}];
