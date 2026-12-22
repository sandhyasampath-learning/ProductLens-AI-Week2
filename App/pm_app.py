"""Local analyst workbench. Independent of the original policy validator."""
from pathlib import Path
from urllib import request,error
import json,re,time
import streamlit as st

ROOT=Path(__file__).resolve().parent
st.set_page_config(page_title='ProductLens AI | Analysis',page_icon='📚',layout='centered')
st.caption('PRODUCTLENS AI     /     LEDGERFLOW     /     PRODUCT DISCOVERY')
st.title('Requirements review')
st.write('Compare the proposal with approved rules, implementation details and customer evidence.')
st.caption('Local review only · Synthetic data · Model findings need human verification')
class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self,*a,**kw): return None

def analyze(q,mode='question',focus='',context=''):
    path=ROOT/'private'/'ProductLens-PM.json'
    try:
        spec=json.loads(path.read_text(encoding='utf-8'))
        slug=next(n for n in spec['nodes'] if n['type']=='n8n-nodes-base.webhook')['parameters']['path']
        if not re.fullmatch('pm-[a-f0-9]{36}',slug): raise ValueError()
        q=' '.join(q.split())
        payload=dict(question=q,mode=mode,focus=focus,context=context[:900])
        req=request.Request('http://127.0.0.1:5678/webhook/'+slug,data=json.dumps(payload).encode(),headers={'Content-Type':'application/json'})
        start=time.monotonic()
        client=request.build_opener(request.ProxyHandler({}),NoRedirect())
        with client.open(req,timeout=310) as res: d=json.load(res)
        if isinstance(d,list) and len(d)==1:d=d[0]
        if (not isinstance(d,dict) or d.get('allow_publish') is not False or d.get('question')!=q or
            d.get('mode')!=mode or d.get('focus')!=focus or d.get('decision') not in ['REVIEW','BLOCKED','INSUFFICIENT_EVIDENCE'] or
            d.get('answer') is not None or not d.get('evidence')):raise ValueError()
        if d['decision']=='REVIEW' and (d.get('reference_check')!='SOURCE_IDS_MATCH' or not d.get('analysis',{}).get('finding') or
            not d.get('citations') or not all(c in d['evidence'] for c in d['citations'])):raise ValueError()
        d['seconds']=round(time.monotonic()-start,1)
        return d
    except FileNotFoundError: msg='Run setup_pm.py first.'
    except error.HTTPError as e: msg='Check that the new PM workflow is published.' if e.code==404 else 'Check the failed node in n8n Executions.'
    except (ValueError,KeyError,AttributeError,OSError,StopIteration,TypeError):msg='Check the PM workflow and its latest n8n execution. No response was accepted.'
    return {'question':q,'error':msg,'focus':focus}

fields={'finding':'Finding','gap':'Conflict or open question','dependency':'Engineering dependency','customer':'Customer evidence','next_action':'Suggested next decision'}
def show(d):
    if d.get('error'):st.error(d['error']);return
    if d['decision']=='REVIEW':
        if d.get('readiness'):st.subheader(d['readiness'])
        for k,t in fields.items():
            if k in d['analysis']:
                st.markdown('**'+t+'**')
                st.text(d['analysis'][k])
            elif k in d.get('gaps',[]):st.caption(t+' · No supported finding returned')
        st.caption('References matched retrieved passages. Check each claim against the original text.')
    elif d['decision']=='INSUFFICIENT_EVIDENCE':st.info('The retrieved passages did not establish an answer.')
    else:st.warning('Model output withheld. Inspect the retrieved evidence below.')
    if d.get('reasons'): st.caption(' · '.join(d['reasons']))
    st.caption(f"{d['decision']}    ·    {d['seconds']} s    ·    Automatic publishing off")
    for s in d['citations']:
        with st.expander(f"[{s['key']}] {s['role']} · {s['source']} · lines {s['start']}–{s['end']}"):
            st.caption(f"{s['status']} · v{s['version']} · {s['id']}")
            st.text(s['text'])
    with st.expander('All retrieved evidence supplied to Qwen'):
        for s in d['evidence']:
            st.caption(f"[{s['key']}] {s['role']} · {s['status']} · {s['id']}")
            st.text(s['text'])

def make_report(report):
    lines=['# ProductLens AI | Requirements review','Draft recommendations for human verification. Publication disabled.']
    for title,r in report.items():
        lines.extend(['## '+title,r['question']])
        if r.get('error'):lines.append('Execution failed.');continue
        lines.append(r.get('readiness') or r['decision'])
        lines.extend(r.get('reasons',[]))
        for k,v in (r.get('analysis') or {}).items():lines.append(fields[k]+' — '+v)
        for s in r['citations']:
            lines.append(f"[{s['key']}] {s['source']} · {s['status']} · v{s['version']} · lines {s['start']}–{s['end']} · {s['id']}\n\n> {s['text']}")
    return '\n\n'.join(lines)
ss=st.session_state
ss.setdefault('history',[])
ss.setdefault('report',{})
qa,assessment=st.tabs(['Ask & follow up','Readiness report'])
with qa:
    if st.button('Clear discussion'):ss.history=[]
    if ss.history:
        with st.expander('Earlier questions'):
            for old in ss.history[:-1]:
                st.text(old['question'])
                show(old)
    options=['New question']
    if ss.history:options.append('Previous discussion')
    options+=list(ss.report)
    topic=st.selectbox('Use context from',options,index=1 if ss.history else 0)
    with st.form('ask',clear_on_submit=True):
        q=st.text_area('Question',placeholder='How does draft FR-03 differ from the approved confirmation rule for payments under CAD 250?',max_chars=800)
        send=st.form_submit_button('Analyze evidence',type='primary')
    if send and q.strip():
        prior=''
        if topic=='Previous discussion':
            prior=' | '.join(x['question'][:190]+' '+((x.get('analysis') or {}).get('finding',''))[:180] for x in ss.history[-2:])
        elif topic in ss.report:
            x=ss.report[topic];prior=topic+' | '+x['question'][:300]+' | '+((x.get('analysis') or {}).get('finding',''))[:330]
        else:ss.history=[]
        with st.spinner('Retrieving and comparing evidence…'):
            d=analyze(q,'follow_up' if prior else 'question',context=prior)
        ss.history=(ss.history+[d])[-5:]
        st.rerun()
    if ss.history:
        st.subheader('Latest question')
        st.text(ss.history[-1]['question'])
        show(ss.history[-1])
with assessment:
    st.write('Assess each decision separately. Each area makes one local workflow request and uses its own citation numbers.')
    brief=st.text_area('Stakeholder request','Can we automatically match customer payments and stop chasing customers who have already paid?',max_chars=800)
    scopes={'Assisted search':'Assisted invoice lookup, multiple eligible matches, human review, payer identity and candidate search',
            'Automatic settlement':'Unattended automatic confirmation, amount threshold, reviewer permission and audit',
            'Split payments':'One transfer covering several invoices, allocation records and manual allocation',
            'Reminder holds':'Pause per-invoice reminders during payment investigation, expiry, reminder worker and permission'}
    chosen=st.multiselect('Areas to assess',list(scopes),default=list(scopes))
    if st.button('Build review report',type='primary',disabled=not chosen or not brief.strip()):
        ss.report={}
        for title in chosen:
            with st.spinner('Checking '+title.lower()+'…'):
                ss.report[title]=analyze(brief,'readiness',scopes[title])
                if ss.report[title].get('error'):break
        st.rerun()
    if ss.report:
        st.caption('Request assessed')
        st.text(next(iter(ss.report.values()))['question'])
        for title,r in ss.report.items():
            st.divider();st.subheader(title);show(r)
        st.download_button('Download review notes',make_report(ss.report).encode(),'ProductLens-Readiness.md','text/markdown')
