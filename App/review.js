// Reference membership is verifiable. Whether a source supports a claim still needs review.
const pack=$('PM - Select evidence').first().json;
const raw=$input.first().json, response=raw.body??raw;
const base={question:pack.question,mode:pack.mode,focus:pack.focus,answer:null,allow_publish:false,
  fused_top5:pack.fused_top5,selected_top5:pack.selected_top5,evidence:pack.sources};
function hold(reason,decision='BLOCKED'){
  return [{json:{...base,decision,reasons:[reason],analysis:null,citations:[],reference_check:'NOT_VERIFIED'}}];
}
if(response?.done!==true || response.done_reason!=='stop')return hold('INCOMPLETE_GENERATION');
let out;
try{out=JSON.parse(response.message.content);}catch{return hold('MALFORMED_RESPONSE');}
// Readiness is an evidence-based checklist on the LedgerFlow v2 corpus.
// Qwen's separate opinion is preserved. Never cite excerpts as model prose.
if(pack.contract==='readiness-v4'){
  if(pack.mode!=='readiness')return hold('WRONG_MODE');
  const states=['Ready for refinement','Needs clarification','Blocked','Unknown'];
  const priorities=['policy','engineering','owner','evidence'];
  if(!out||!states.includes(out.readiness)||!priorities.includes(out.priority)||Object.keys(out).length!==2)
    return hold('INVALID_ASSESSMENT');
  let sent;
  try{sent=JSON.parse(pack.request.messages[1].content);}catch{return hold('INVALID_SOURCE_CATALOG');}
  if(!Array.isArray(pack.sources)||!pack.sources.length||sent.focus!==pack.focus||
    sent.stakeholder_request!==pack.question||!Array.isArray(sent.evidence)||sent.evidence.length!==pack.sources.length)
    return hold('INVALID_SOURCE_CATALOG');
  const roles={policy:'Policy',confirmation:'Policy',eligibility:'Policy',proposal:'Proposal',decision:'Proposal',
    review:'Proposal',search:'Proposal',dependency:'Engineering',retry:'Engineering',current:'Engineering',
    customer:'Feedback Interview',impact:'Interview'};
  const slots=new Map();
  for(const [i,s] of pack.sources.entries()){
    if(!s?.text||!s.id||!s.document||s.key!==i+1||slots.has(s.slot)||
      !sent.evidence[i]||Object.keys(s).some(k=>s[k]!==sent.evidence[i][k]))return hold('INVALID_SOURCE_CATALOG');
    if(s.slot==='unmatched')return hold('NO_FOCUSED_EVIDENCE','INSUFFICIENT_EVIDENCE');
    if(!roles[s.slot]?.split(' ').includes(s.role)||(s.role==='Policy'&&s.status!=='Approved')||
      (s.role==='Proposal'&&s.status!=='Draft'))return hold('WRONG_SOURCE_ROLE');
    slots.set(s.slot,s);
  }
  const get=k=>slots.get(k)?.text||'';
  const cite=k=>slots.has(k)?'['+slots.get(k).key+']':'';
  const excerpt=(k,label='')=>slots.has(k)?label+get(k)+' '+cite(k):'';
  const join=(...xs)=>xs.filter(Boolean).join('\n\n');
  const p=get('policy'),d=get('proposal'),tech=get('dependency'),open=get('decision');
  const refs=cite('policy')+' '+cite('proposal')+' '+cite('dependency');
  const reasons=[...pack.issues],gaps=[];
  const missing=['policy','proposal','dependency'].filter(k=>!get(k));
  if(missing.length)reasons.push(...missing.map(k=>'MISSING_'+k.toUpperCase()));
  if((p&&!p.startsWith(pack.br+' '))||(d&&!d.startsWith(pack.fr+' '))||
    (tech&&!tech.split('|')[1]?.includes(pack.fr)))return hold('WRONG_FEATURE');
  // These are evidence predicates, never a lookup of readiness by area or chunk.
  const confirms=t=>/authorized reviewer must confirm every reconciliation/i.test(t)&&
    /explicitly confirm\./i.test(t)&&/every amount/i.test(t)&&/never authorizes automatic confirmation/i.test(t);
  const conflict=confirms(p)&&/exactly one invoice qualifies/i.test(d)&&
    /paid without user confirmation/i.test(d)&&/obtain a policy decision/i.test(tech);
  const single=/one deposit against one invoice in full/i.test(p)&&/manual allocation outside this screen/i.test(p);
  const multi=/select multiple open invoices/i.test(d)&&/balances sum to the deposit/i.test(d);
  const structural=single&&multi&&/allocation records.*all-or-nothing writes.*reversals/i.test(tech);
  const unresolved=/no per-invoice reminder hold/i.test(p)&&/request a temporary hold/i.test(d)&&
    /expiry.*permission/i.test(tech)&&/who may pause.*how long.*already queued/i.test(open);
  const compatible=/suggestion.*show all without a default.*unknown count/i.test(p)&&
    /suggestion.*every candidate with no default.*no search action changes a balance/i.test(d)&&
    confirms(get('confirmation'))&&/authorized reviewer confirms the pair/i.test(get('review'))&&
    /load all pages.*unknown from zero/i.test(tech)&&/keeps the current lookup behaviour/i.test(open);
  let readiness='Unknown',gap='';
  if(!missing.length&&!pack.issues.length){
    if(conflict){
      readiness='Blocked';
      gap='The proposal would bypass mandatory reviewer confirmation. A policy decision is needed before unattended posting can proceed. '+refs;
    }else if(structural){
      readiness='Blocked';
      gap='The proposal needs several allocations where the approved workflow permits one invoice. Resolve the allocation design and failure handling before scheduling. '+refs;
    }else if(unresolved){
      readiness='Needs clarification';
      gap='The workflow has no invoice hold. The proposal leaves authority, expiry and queued reminders open. '+refs+' '+cite('decision');
    }else if(compatible){
      readiness='Ready for refinement';
      gap='Keep explicit human confirmation and preserve the current search behaviour while the age question remains open. Distinguish incomplete searches from zero matches. '+
        refs+' '+cite('confirmation')+' '+cite('review')+' '+cite('decision');
    }else reasons.push('REVIEW_EVIDENCE_ALIGNMENT');
  }
  if(!open){gaps.push('next_action');reasons.push('MISSING_OPEN_DECISION');}
  if(!get('customer')&&!get('impact')){gaps.push('customer');reasons.push('MISSING_CUSTOMER_EVIDENCE');}
  if(!tech)gaps.push('dependency');
  if(gaps.length&&readiness==='Ready for refinement')readiness='Needs clarification';
  if(readiness!==out.readiness)reasons.push('MODEL_AND_CHECKLIST_DIFFER');
  const row=k=>{
    if(!get(k))return '';
    const a=get(k).split('|').map(x=>x.trim());
    return a[1]+' — '+a[3].replace(/\.$/,'')+'. Team — '+a[4]+'. '+cite(k);
  };
  const analysis={
    finding:join('The heading shows the LedgerFlow checklist result. Qwen suggested “'+out.readiness+'” and prioritized '+out.priority+'.',
      excerpt('proposal','Draft — '),excerpt('search'),excerpt('review'),
      excerpt('policy','Approved — '),excerpt('confirmation'),excerpt('eligibility')),
    gap:gap||'The checklist could not establish a supported comparison. Inspect the evidence and missing sections.',
    dependency:join(excerpt('current','Current design — '),row('dependency'),row('retry')),
    customer:join(excerpt('customer'),excerpt('impact','Reported customer impact only — ')),
    next_action:excerpt('decision')
  };
  for(const k of Object.keys(analysis))if(!analysis[k])delete analysis[k];
  const used=new Set([...Object.values(analysis).join(' ').matchAll(/\[(\d+)\]/g)].map(m=>Number(m[1])));
  const citations=pack.sources.filter(s=>used.has(s.key));
  if(citations.length!==used.size||!citations.length)return hold('INVALID_REFERENCE');
  return [{json:{...base,decision:'REVIEW',analysis,readiness,gaps,citations,reasons,
    assessment_origin:'ledgerflow_evidence_checklist_v4',model_assessment:out,reference_check:'SOURCE_IDS_MATCH'}}];
}
if(pack.mode==='readiness')return hold('UPDATE_BOTH_PM_CODE_NODES');

// Validate claims against the exact sources supplied to this call.
const intent=pack.intent;
if(intent&&pack.contract==='focused-v6'&&intent.missing?.length){
  return hold('MISSING_DIRECT_EVIDENCE','INSUFFICIENT_EVIDENCE');
}
// Validated extractive responses. The model returns section-local option
// indices only. Never take prose from the model for this contract.
const extract=pack.contract==='extract-v63';
if(extract){
  if(pack.mode!=='question'||!['current','change','comparison'].includes(intent?.route)||intent?.missing?.length||
    !Array.isArray(intent?.required)||!intent.required.length||!Array.isArray(pack.fields)||
    !pack.sections||!Array.isArray(pack.sources)||pack.fields.length!==pack.sources.length||
    !out||typeof out!=='object'||Array.isArray(out)||Object.keys(out).length!==pack.fields.length)
    return hold('INVALID_EXTRACTIVE_RESPONSE');
  let data;
  try{data=JSON.parse(pack.request.messages[1].content);}catch{return hold('INVALID_SOURCE_CATALOG');}
  const rules={approval:'Policy',matching:'Policy',holds:'Policy',allocation:'Policy',
    current_design:'Engineering',draft:'Proposal',planned_work:'Engineering'};
  if(data.question!==pack.question||!data.sections||intent.required.some(k=>!pack.fields.includes(k)))
    return hold('MISSING_REQUIRED_SUPPORT');
  if(intent.route==='comparison'){
    if(pack.fields.length!==2||!['approval','draft'].every(f=>pack.fields.includes(f)&&intent.required.includes(f)))
      return hold('INCOMPLETE_COMPARISON');
    if(!pack.sources.some(s=>s.kind==='approval'&&s.role==='Policy'&&s.status==='Approved')||
       !pack.sources.some(s=>s.kind==='draft'&&s.role==='Proposal'&&s.status==='Draft'))
      return hold('WRONG_SOURCE_ROLE');
  }
  const resolved={};
  for(const f of pack.fields){
    const x=pack.sections[f],n=out[f],s=pack.sources.find(a=>a.key===x?.source);
    if(!s||s.kind!==f||!Object.hasOwn(rules,f)||s.role!==rules[f]||resolved[f]||
      (intent.route==='current'&&s.role!=='Policy')||
      data.sections[f]?.source!==x.source||!Array.isArray(x.options)||
      !Number.isInteger(n)||n<1||n>x.options.length)return hold('INVALID_EXCERPT_SELECTION');
    const quote=x.options[n-1];
    if(!quote||typeof quote!=='string'||quote!==data.sections[f]?.options?.[n-1]||
       typeof s.text!=='string'||!s.text.includes(quote))return hold('EXCERPT_MISMATCH');
    resolved[f]=[{source:s.key,text:quote}];
  }
  out=resolved;
}
if(!extract&&pack.contract!==(intent?'focused-v6':'claim-v3'))return hold('UPDATE_BOTH_PM_CODE_NODES');
if(!out||typeof out!=='object'||Array.isArray(out)) return hold('INVALID_FIELDS');
const allowed=pack.fields;
if(Object.keys(out).some(k=>!allowed.includes(k))||!pack.fields.every(f=>Array.isArray(out[f])))return hold('INVALID_FIELDS');
let sent;
try{sent=JSON.parse(pack.request.messages[1].content).evidence;}catch{return hold('INVALID_SOURCE_CATALOG');}
if(!Array.isArray(sent)||sent.length!==pack.sources.length)return hold('INVALID_SOURCE_CATALOG');
const byKey=new Map();
for(const s of pack.sources){
  const copy=sent.filter(e=>e.key===s.key);
  if(!s.id||!s.text||!Number.isInteger(s.key)||s.key<1||byKey.has(s.key)||copy.length!==1||
    copy[0].kind!==s.kind||copy[0].text!==s.text||copy[0].role!==s.role||copy[0].status!==s.status||
    (s.role==='Policy'&&s.status!=='Approved')||(s.role==='Proposal'&&s.status!=='Draft'))return hold('INVALID_SOURCE_CATALOG');
  byKey.set(s.key,s);
}
const used=new Set(), lines={},gaps=[],rolesFor={proposal:['Proposal'],policy:['Policy'],dependency:['Engineering'],customer:['Feedback','Interview']};
for(const field of pack.fields){
  if(!out[field].length)continue;
  if(out[field].length>(field==='finding'?4:2))return hold('TOO_MANY_CLAIMS');
  const render=[];
  for(const claim of out[field]){
    if(!claim||typeof claim.text!=='string'||!claim.text.trim()||Object.keys(claim).some(k=>!['source','text'].includes(k)))return hold('INVALID_CLAIM');
    const s=byKey.get(claim.source);
    if(!s)return hold('INVALID_REFERENCE');
    if(intent&&['current','explain','change','comparison'].includes(intent.route)&&!pack.compare&&(field!==s.kind||out[field].length>1))return hold('WRONG_EVIDENCE_SECTION');
    if(intent?.route==='current'&&s.role!=='Policy')return hold('WRONG_SOURCE_ROLE');
    if(rolesFor[field]&&!rolesFor[field].includes(s.role))return hold('WRONG_SOURCE_ROLE');
    const text=claim.text.trim().replace(/\s+/gu,' ');
    if(/[\[\]]/.test(text))return hold('UNEXPECTED_INLINE_REFERENCE');
    // Numeric guard for currency amounts in other standalone questions too.
    // Never accept a changed amount on the strength of a valid source ID.
    if(pack.mode==='question'){
      const money=v=>[...v.matchAll(/(?:\b(?:CAD|USD|EUR|GBP)\s*|[$€£]\s*)\d[\d,]*(?:\.\d+)?/gi)].map(m=>{
        const raw=m[0].toUpperCase().replace(/[\s,]/g,'');
        const units=raw.match(/^\D+/)[0];
        return units+raw.slice(units.length).replace(/\.0+$/,'').replace(/(\.\d*?[1-9])0+$/,'$1');
      });
      const values=new Set(money(s.text));
      if(money(text).some(v=>!values.has(v)))return hold('UNSUPPORTED_CURRENCY_AMOUNT');
    }
    const ids=text.match(/\b(?:FR|BR|ARCH|AC|TKT)-\d+\b/gi)||[];
    const labels=(s.text.match(/\b(?:FR|BR|ARCH|AC|TKT)-\d+\b/gi)||[]).map(x=>x.toUpperCase());
    if(ids.some(id=>!labels.includes(id.toUpperCase())))return hold('UNSUPPORTED_RULE_LABEL');
    if(field==='policy'&&/\b(?:proposal|draft|FR-\d+)\b/i.test(text))return hold('CHECK_MIXED_CLAIM');
    if(field==='proposal'&&/\b(?:approved policy|approved rule|BR-\d+)\b/i.test(text))return hold('CHECK_MIXED_CLAIM');
    used.add(s.key);
    render.push(text+' ['+s.key+']');
  }
  lines[field]=render.join(' ');
}
if(!used.size)return hold('MISSING_SUPPORT','INSUFFICIENT_EVIDENCE');
if(intent){
  const cited=[...used].map(k=>byKey.get(k));
  if(!pack.compare&&intent.required.some(kind=>!cited.some(x=>x.kind===kind)))return hold('MISSING_REQUIRED_SUPPORT');
  if(extract&&intent.route==='comparison'){
    for(const label of pack.question.match(/\b(?:BR|FR)-\d+\b/gi)||[]){
      const slot=/^FR-/i.test(label)?'draft':'approval';
      if(!(lines[slot]||'').toUpperCase().split(/[^A-Z0-9-]+/).includes(label.toUpperCase()))return hold('REQUESTED_RULE_NOT_CITED');
    }
    if(!lines.approval||!lines.draft)return hold('INCOMPLETE_COMPARISON');
    lines.finding='Source excerpts selected for review\n\nDraft proposal — '+lines.draft+'\n\nApproved policy — '+lines.approval;
    delete lines.draft;
    delete lines.approval;
  }
  if(['current','explain','change'].includes(intent.route)){
    const heading={approval:'Confirmation',matching:'Candidate display',allocation:'Approved rule',lookup:'Current lookup',holds:'Approved rule',current_design:'Current worker',draft:'Draft proposal',planned_work:'Engineering work still to define'};
    const parts=pack.fields.filter(k=>lines[k]).map(k=>heading[k]+' — '+lines[k]);
    for(const k of pack.fields)delete lines[k];
    lines.finding=(extract?'Source excerpts selected for review\n\n':'')+parts.join('\n\n');
  }
  if(intent.route==='quantity'){
    // Require an explicit numerical value and unit to match its own excerpt.
    for(const claim of out.finding){
      const s=byKey.get(claim.source);
      if(s.text.toLowerCase()!==claim.text.toLowerCase().trim())return hold('CHECK_MEASUREMENT_SOURCE');
    }
  }
  if(intent.route==='current'&&/\b(?:draft|propos(?:ed|al)|FR-\d+)\b/i.test(lines.finding))return hold('CHECK_MIXED_CLAIM');
}
if(pack.compare){
  if(!lines.proposal||!lines.policy)return hold('INCOMPLETE_COMPARISON');
  const requested=pack.question.match(/\b(?:BR|FR)-\d+\b/gi)||[];
  for(const tag of requested){
    const f=/^FR-/i.test(tag)?'proposal':'policy';
    if(!out[f].some(c=>(byKey.get(c.source).text.match(/\b(?:BR|FR)-\d+\b/gi)||[]).some(id=>id.toUpperCase()===tag.toUpperCase())))return hold('REQUESTED_RULE_NOT_CITED');
  }
  lines.finding=['Draft — '+lines.proposal,'Approved policy — '+lines.policy,lines.additional].filter(Boolean).join('\n\n');
  delete lines.proposal;delete lines.policy;delete lines.additional;
}
if(!lines.finding)return hold('MISSING_FINDING');
// Derive a confirmation comparison from the cited clauses. Do not replace
// missing evidence, assign another citation or treat a prior answer as a rule.
let calculation=null;
if(pack.comparisonAmount!=null) {
  if(!pack.compare||pack.mode!=='follow_up')return hold('CHECK_COMPARISON_MODE');
  function cents(x) {
    if(typeof x!=='string'||!/^\d{1,12}(?:\.\d{1,2})?$/.test(x.replace(/,/g,'')))return null;
    const [units,fraction='']=x.replace(/,/g,'').split('.');
    return Number(units)*100+Number(fraction.padEnd(2,'0'));
  }
  const money=n=>'CAD '+Math.floor(n/100)+'.'+String(n%100).padStart(2,'0');
  const amount=cents(pack.comparisonAmount);
  if(amount===null||amount<=0)return hold('CHECK_PAYMENT_AMOUNT');
  const offers=[],approvals=[];
  // Require a complete inclusive threshold and explicit treatment of larger amounts.
  for(const s of byKey.values()){
    if(s.role==='Proposal' && s.status==='Draft'){
      const re=/\b(FR-\d+) Automatically close a single match up to CAD ([\d,]+(?:\.\d{1,2})?) When exactly one invoice qualifies and the deposit is CAD ([\d,]+(?:\.\d{1,2})?) or less, the proposal would mark the invoice paid without user confirmation(?:, even if the payer reference is missing)?\. Larger amounts would still require confirmation\./gi;
      for(const m of s.text.matchAll(re)){
        const limit=cents(m[3]);
        if(limit===null||limit<=0||limit!==cents(m[2]))return hold('CHECK_DRAFT_LIMIT');
        offers.push({s,tag:m[1].toUpperCase(),limit});
      }
    }
    if(s.role==='Policy' && s.status==='Approved'){
      const m=s.text.match(/\b(BR-\d+) An authorized reviewer must confirm every reconciliation The reviewer must verify the payment evidence, select one qualifying invoice and explicitly confirm\. This applies at every amount, including CAD [\d,.]+ or less\. One exact result never authorizes automatic confirmation\./i);
      if(m)approvals.push({s,tag:m[1].toUpperCase()});
    }
  }
  if(!offers.length||!approvals.length)return hold('CHECK_CONFIRMATION_EVIDENCE');
  if(new Set(offers.map(o=>[o.s.document,o.s.version,o.tag,o.limit].join('|'))).size!==1||
     new Set(approvals.map(o=>[o.s.document,o.s.version,o.tag].join('|'))).size!==1)return hold('CHECK_CONFLICTING_EVIDENCE');
  const prop=offers.find(o=>out.proposal.some(c=>c.source===o.s.key));
  const pol=approvals.find(o=>out.policy.some(c=>c.source===o.s.key));
  if(!prop||!pol)return hold('CHECK_THRESHOLD_REFERENCES');
  const above=amount>prop.limit;
  const lead=above?'Both approaches require confirmation at '+money(amount)+'.':
    'At '+money(amount)+', the approaches differ if exactly one invoice qualifies.';
  const draft=above?'The payment exceeds the '+money(prop.limit)+' limit, so confirmation is still required.':
    'The payment is within the inclusive '+money(prop.limit)+' limit. With one qualifying invoice, the proposal would mark it paid automatically.';
  const pRef='['+prop.s.key+']',aRef='['+pol.s.key+']';
  lines.finding=lead+' '+pRef+' '+aRef+'\n\nDraft '+prop.tag+' — '+draft+' '+pRef+
    '\n\nApproved '+pol.tag+' — An authorized reviewer must explicitly confirm every reconciliation, regardless of amount. '+aRef+
    '\n\nBasis: payment amount compared with the cited draft limit in cents.';
  used.clear();used.add(prop.s.key);used.add(pol.s.key);
  calculation={amount_cents:amount,limit_cents:prop.limit,above_limit:above,origin:'verified_policy_comparison'};
}
const citations=pack.sources.filter(s=>used.has(s.key));
const roles=new Set(citations.map(c=>c.role)), reasons=[];
let readiness=null;
if(/\b(current|today|allowed|approved|currently|permitted|can ledgerflow)\b/i.test(pack.question)&&!roles.has('Policy'))reasons.push('REVIEW_CURRENT_AUTHORITY');
if(intent?.route!=='current'&&/\b(draft|prd|proposed)\b/i.test(pack.question)&&!roles.has('Proposal'))reasons.push('REVIEW_MISSING_PROPOSAL');
return [{json:{...base,decision:'REVIEW',reasons,analysis:lines,calculation,readiness,gaps,citations,reference_check:'SOURCE_IDS_MATCH'}}];
