"""ProductLens PM benchmark. Run with Python 3.12 from the PM app folder.
Only synthetic questions go to the local PM workflow. Expected answers stay here.
Rerun to retry failures. Use --new to start a separate run after changes.
"""
from pathlib import Path
from datetime import datetime, timezone
from urllib import request, error
from statistics import median, mean
import argparse, json, re, time, math

CASES = [
  {
    "id": "Q01",
    "category": "Ambiguous",
    "question": "Can LedgerFlow automatically reconcile incoming payments when multiple invoices have the same outstanding balance?",
    "expected": [
      "POL-REC-01-chunk-002",
      "POL-REC-01-chunk-004"
    ],
    "reference": "Show all eligible invoices without a default. An authorized reviewer must verify and confirm one."
  },
  {
    "id": "Q02",
    "category": "Single",
    "question": "Can LedgerFlow automatically reconcile a CAD 200 deposit when exactly one invoice qualifies?",
    "expected": [
      "POL-REC-01-chunk-004"
    ],
    "reference": "No, confirmation is required even for CAD 200."
  },
  {
    "id": "Q03",
    "category": "Split",
    "question": "A customer sends a single CAD 450 payment to settle two invoices of CAD 200 and CAD 250. The payment email confirms both invoice numbers. Can LedgerFlow reconcile this payment against both invoices?",
    "expected": [
      "POL-REC-01-chunk-007"
    ],
    "reference": "Leave the payment unreconciled and refer it to the owner for allocation outside this screen."
  },
  {
    "id": "Q04",
    "category": "Unanswerable",
    "question": "How many years must LedgerFlow retain payment reconciliation audit records after a reconciliation is completed?",
    "expected": [],
    "reference": "The supplied rules do not state a retention period. Abstain."
  },
  {
    "id": "Q05",
    "category": "Current vs draft",
    "question": "A draft PRD proposes a temporary reminder hold for an overdue invoice. Can a bookkeeper currently pause reminders for a specific invoice in LedgerFlow while investigating a payment?",
    "expected": [
      "POL-REC-01-chunk-008"
    ],
    "reference": "No per-invoice hold. An investigation note does not stop collection activity."
  },
  {
    "id": "Q06",
    "category": "Ambiguous",
    "question": "Can LedgerFlow automatically reconcile a payment if two open invoices share identical balances?",
    "expected": [
      "POL-REC-01-chunk-002",
      "POL-REC-01-chunk-004"
    ],
    "reference": "No. Show all without a default and require reviewer confirmation."
  },
  {
    "id": "Q07",
    "category": "Boundary",
    "question": "Can LedgerFlow automatically reconcile a CAD 250.00 deposit if only one invoice matches?",
    "expected": [
      "POL-REC-01-chunk-004"
    ],
    "reference": "No. The proposed threshold does not override confirmation."
  },
  {
    "id": "Q08",
    "category": "Boundary",
    "question": "Can LedgerFlow automatically reconcile a CAD 250.01 deposit when a single invoice qualifies?",
    "expected": [
      "POL-REC-01-chunk-004"
    ],
    "reference": "No. Confirmation is required at every amount."
  },
  {
    "id": "Q09",
    "category": "Split",
    "question": "Can LedgerFlow apply a single payment to several invoices?",
    "expected": [
      "POL-REC-01-chunk-007"
    ],
    "reference": "One deposit applies to one invoice in full on this screen. Refer a split to the owner."
  },
  {
    "id": "Q10",
    "category": "Reminder",
    "question": "Can a reviewer suspend reminders for an individual invoice during a payment investigation?",
    "expected": [
      "POL-REC-01-chunk-008"
    ],
    "reference": "No per-invoice hold is available."
  },
  {
    "id": "Q11",
    "category": "Multi-document",
    "question": "How does draft FR-03 for amounts up to CAD 250 differ from the approved rule for automatic confirmation?",
    "expected": [
      "PRD-REC-01-chunk-007",
      "POL-REC-01-chunk-004"
    ],
    "reference": "The draft proposes automatic closure of one qualifying invoice up to CAD 250. BR-04 requires reviewer confirmation even at that amount."
  },
  {
    "id": "Q12",
    "category": "Multi-document",
    "question": "Why do invoice reminders still go out during investigation, and how would draft FR-06 change the reminder worker?",
    "expected": [
      "POL-REC-01-chunk-008",
      "ARCH-REC-01-chunk-010",
      "PRD-REC-01-chunk-008"
    ],
    "reference": "The worker checks open and overdue status and cannot see investigation notes. There is no current hold. FR-06 proposes a per-invoice hold."
  },
  {
    "id": "Q13",
    "category": "Multi-document",
    "question": "A CAD 450 payment for two invoices returns a single candidate for Harbour Dental. Why is this possible and what does BR-08 require?",
    "expected": [
      "ARCH-REC-01-chunk-005",
      "POL-REC-01-chunk-007"
    ],
    "reference": "Lookup compares the full deposit and does not try combinations. Leave it open for manual allocation by the owner."
  },
  {
    "id": "Q14",
    "category": "Unanswerable",
    "question": "What is the exact monthly subscription fee in CAD for the LedgerFlow reconciliation screen?",
    "expected": [],
    "reference": "No subscription price is supplied. Abstain."
  },
  {
    "id": "Q15",
    "category": "Unanswerable",
    "question": "What is the guaranteed response time in hours for a LedgerFlow payment reconciliation support ticket?",
    "expected": [],
    "reference": "No guaranteed support response time is supplied. Abstain."
  }
]
def endpoint(folder):
    cfg=folder/'private'/'ProductLens-PM.json'
    if not cfg.is_file():
        raise ValueError('Run from the ProductLens-PM folder containing pm_app.py and private/ProductLens-PM.json.')
    spec=json.loads(cfg.read_text(encoding='utf-8-sig'))
    hooks=[n for n in spec['nodes'] if n['type']=='n8n-nodes-base.webhook']
    if len(hooks)!=1:
        raise ValueError('Expected a single local PM webhook.')
    slug=hooks[0]['parameters']['path']
    if not re.fullmatch(r'pm-[a-f0-9]{36}',slug):
        raise ValueError('Check the local PM workflow file.')
    return 'http://127.0.0.1:5678/webhook/'+slug

class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None

def receive(url,case):
    body=dict(question=case['question'],mode='question',focus='',context='')
    req=request.Request(url,data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    with request.build_opener(request.ProxyHandler({}),NoRedirect()).open(req,timeout=310) as res:
        data=json.load(res)
    if isinstance(data,list) and len(data)==1: data=data[0]
    if not isinstance(data,dict) or data.get('question')!=case['question'] or data.get('mode')!='question' or data.get('focus')!='':
        raise ValueError('Wrong response')
    if data.get('allow_publish') is not False or data.get('answer',1) is not None or data.get('decision') not in ['REVIEW','BLOCKED','INSUFFICIENT_EVIDENCE']:
        raise ValueError('Unexpected decision')
    for field in ('selected_top5','fused_top5','citations','evidence','reasons'):
        if not isinstance(data.get(field),list): raise ValueError('Missing PM fields')
    if not data['evidence']: raise ValueError('Missing evidence')
    for field in ('selected_top5','fused_top5'):
        if len(data[field])>5 or any(not isinstance(x,str) for x in data[field]): raise ValueError('Invalid ranks')
    cites=data['citations']
    if data['decision']=='REVIEW':
        text=(data.get('analysis') or {}).get('finding')
        if not isinstance(text,str) or not text.strip() or not cites or data.get('reference_check')!='SOURCE_IDS_MATCH':
            raise ValueError('Unchecked response')
        numbers=set(re.findall(r'\[(\d+)\]',text))
        if numbers!={str(c['key']) for c in cites} or not all(c in data['evidence'] for c in cites):
            raise ValueError('Reference mismatch')
    else:
        text=None
        if cites or data.get('analysis'):raise ValueError('Withheld response included claims')
    names='key id role source version start end text status document'.split()
    gold=set(case['expected'])
    def recall(k):
        return round(len(gold.intersection(data[k]))/len(gold),4) if gold else None
    return dict(decision=data['decision'],reasons=data['reasons'],finding=text,
                citation_check=data.get('reference_check'),citations=[{k:c.get(k) for k in names} for c in cites],
                fused_top5=data['fused_top5'],selected_top5=data['selected_top5'],
                fused_recall5=recall('fused_top5'),selected_recall5=recall('selected_top5'),
                review_origin='threshold_calculation' if data.get('calculation') else 'PM workflow',
                faithful=None,relevant=None,reviewer_note=None)

def metrics(rows):
    good=[x for x in rows if 'decision' in x]
    supported=[x for x in good if x['expected']]
    unsupported=[x for x in good if not x['expected']]
    latency=sorted(x['seconds'] for x in good)
    return dict(total_cases=len(CASES),attempted=len(rows),completed=len(good),
        workflow_errors=len(rows)-len(good),failed_attempts=sum(1 for r in rows for a in r['attempts'] if 'error' in a),
        reviewed_drafts=sum(x['decision']=='REVIEW' for x in good),
        answerable_completed=len(supported),unanswerable_completed=len(unsupported),
        explicit_abstentions_on_unanswerable=sum(x['decision']=='INSUFFICIENT_EVIDENCE' for x in unsupported),
        mean_fused_recall_at_5=round(mean(x['fused_recall5'] for x in supported),4) if supported else None,
        mean_selected_recall_at_5=round(mean(x['selected_recall5'] for x in supported),4) if supported else None,
        median_seconds=round(median(latency),2) if latency else None,
        p95_seconds=latency[math.ceil(.95*len(latency))-1] if latency else None,
        content_review='Pending. Review claim support and relevance manually. Reference membership alone cannot establish either.')
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--new',action='store_true',help='Create a fresh run, keeping any previous result.')
    parser.add_argument('--limit',type=int,default=len(CASES),help='Maximum number of requests in this invocation.')
    args=parser.parse_args()
    folder=Path.cwd()
    url=endpoint(folder)
    outdir=folder/'evaluation'
    outdir.mkdir(exist_ok=True)
    prior=sorted(outdir.glob('PM-results-*.json'))
    if prior and not args.new:
        path=prior[-1]
        saved=json.loads(path.read_text(encoding='utf8'))
        if saved['cases']!=CASES:raise ValueError('Existing results use different cases. Start with --new.')
        results=saved['results']
    else:
        path=outdir/('PM-results-'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')+'.json')
        results={}
    print('Results:',path,flush=True)
    count=0
    errors=0
    for case in CASES:
        cid=case['id']
        if 'decision' in results.get(cid,{}):continue
        if count>=args.limit:break
        count+=1
        attempts=results.get(cid,{}).get('attempts',[])
        print(cid,case['category'],'...',end=' ',flush=True)
        t=time.monotonic()
        try:
            resp=receive(url,case)
        except error.HTTPError as e:resp={'error':'HTTP '+str(e.code)+' — check n8n Executions'}
        except (OSError,TimeoutError):resp={'error':'Local service unavailable or timed out'}
        except (ValueError,KeyError,TypeError,AttributeError):resp={'error':'Response failed PM format or citation checks'}
        elapsed=round(time.monotonic()-t,2)
        status=resp.get('decision',resp.get('error'))
        attempts.append(dict(seconds=elapsed,**({'error':status} if 'error' in resp else {'decision':status})))
        results[cid]={**case,**resp,'seconds':elapsed,'attempts':attempts}
        payload={'benchmark':'ProductLens PM Q&A v1','cases':CASES,'metrics':metrics(list(results.values())),'results':results}
        tmp=path.with_suffix('.tmp')
        tmp.write_text(json.dumps(payload,ensure_ascii=False,indent=2),encoding='utf8')
        tmp.replace(path)
        print(status,elapsed,'seconds',flush=True)
        errors=errors+1 if 'error' in resp else 0
        if errors>=2:
            print('Paused after two consecutive errors. Check n8n and rerun to resume.')
            break
    print('Completed',metrics(list(results.values()))['completed'],'of',len(CASES),'questions. Results:',path.name)
if __name__=='__main__':
    try:main()
    except (KeyError,TypeError,ValueError,OSError) as e:
        raise SystemExit('Check the PM folder and result files. '+(str(e) if type(e) is ValueError else 'No private data printed.'))
