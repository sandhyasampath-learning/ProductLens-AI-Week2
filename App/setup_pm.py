"""Generate a NEW, inactive, local analysis workflow. Never update the working pilot."""
import json, re, sys, uuid, secrets
from pathlib import Path

ROOT=Path(__file__).resolve().parent
def require(ok, message):
    if not ok: raise ValueError(message)

def build(w):
    # Accept only the exported local pilot copy, not the original with test branches.
    def find(k):
        matches=[n for n in w['nodes'] if re.match('^'+k+r'\s*[-–]',n['name'])]
        require(len(matches)==1,'Check Node '+k+' in the 18-node local workflow.')
        return matches[0]
    original={i:find(i) for i in ['01','02','03','04','05','06','08','13','15','16']}
    require(original['01']['type']=='n8n-nodes-base.webhook' and
            'reminder_hold' in original['15']['parameters'].get('jsCode','') and
            original['16']['type']=='n8n-nodes-base.code','Use private/ProductLens-local.json from the working kit.')
    def uid(): return str(uuid.uuid4())
    def node(name,t,v,params,x,y):
        return dict(id=uid(),name=name,type='n8n-nodes-base.'+t,typeVersion=v,parameters=params,position=[x,y])
    def link(n,i=0): return {'node':n['name'],'index':i,'type':'main'}
    def code(title,file,x,y):
        script=(ROOT/file).read_text(encoding='utf-8').replace('__QUERY__',json.dumps(original['02']['name']))
        return node(title,'code',2,dict(mode='runOnceForAllItems',language='javaScript',jsCode=script),x,y)
    path='pm-'+secrets.token_hex(18)
    hook=node('PM - Local questions','webhook',2,dict(httpMethod='POST',path=path,responseMode='lastNode',responseData='firstEntryJson',options={}),-240,100)
    hook['webhookId']=uid()
    query=code(original['02']['name'],'query.js',0,100)
    kept=[query]
    for k,pos in zip(['03','04','05','06','08'],[[470,240],[240,0],[470,0],[700,100],[930,100]]):
        n=original[k]
        require(not n.get('disabled') and n['type']=='n8n-nodes-base.'+{'06':'merge','08':'code'}.get(k,'httpRequest'),'Check retrieval node '+k)
        p=n['parameters']
        if k in ['03','04','05']:
            require(p.get('method','GET') in ('GET','POST') and
                not re.search(r'/(upsert|update|delete|import)(?:\b|$)',p.get('url',''),re.I),'Check search URL at node '+k)
        copy={key:n[key] for key in ('type','name','typeVersion','parameters','credentials','retryOnFail','maxTries','waitBetweenTries') if key in n}
        copy.update(id=uid(),position=pos)
        kept.append(copy)
    names={n['name'] for n in kept}
    links={}
    for title in names-{original['08']['name']}:
        outgoing=w['connections'][title]['main']
        links[title]={'main':[[edge for edge in (group or []) if edge['node'] in names] for group in outgoing]}
    for k,expected in [('02',['03','04']),('03',['06']),('04',['05']),('05',['06']),('06',['08'])]:
        actual=[e['node'] for group in links[original[k]['name']]['main'] for e in group]
        require(sorted(actual)==sorted(original[x]['name'] for x in expected),'Unexpected routing at Node '+k+'. Original untouched.')
    select=code('PM - Select evidence','evidence.js',1150,100)
    # Same local endpoint as the policy pilot. No cloud inference or new credentials.
    ollama=node('PM - Analyze with Qwen','httpRequest',4.2,{
        'method':'POST','url':'http://productlens-ollama:11434/api/chat','authentication':'none',
        'sendBody':True,'contentType':'json','specifyBody':'json','jsonBody':'={{ JSON.stringify($json.request) }}',
        'options':{'timeout':280000}},1390,100)
    check=code('PM - Check references','review.js',1630,100)
    for a,b in [(hook,query),(original['08'],select),(select,ollama),(ollama,check)]:
        links[a['name']]={'main':[[link(b)]]}
    return dict(name='ProductLens AI - PM analysis',nodes=[hook,*kept,select,ollama,check],connections=links,
                settings={'executionOrder':'v1'},active=False,pinData={})

def main():
    options=[ROOT.parent/'ProductLens-Week2-Kit'/'private'/'ProductLens-local.json',
             ROOT.parent/'private'/'ProductLens-local.json',ROOT.parent.parent/'ProductLens-Week2-Kit'/'private'/'ProductLens-local.json']
    source=Path(sys.argv[1]) if len(sys.argv)>1 else next((x for x in options if x.is_file()),None)
    require(source and source.is_file(),'Could not find the existing ProductLens-local.json. See START.txt for the explicit path command.')
    base=json.loads(source.read_text(encoding='utf-8-sig'))
    result=build(base)
    dest=ROOT/'private'/'ProductLens-PM.json'
    dest.parent.mkdir(exist_ok=True)
    require(not dest.exists(),'Your analysis copy already exists. No file replaced.')
    with dest.open('x',encoding='utf-8') as f: json.dump(result,f,indent=2,ensure_ascii=False)
    print('READY | private/ProductLens-PM.json |',len(result['nodes']),'nodes | inactive')
    print('Original workflow unchanged. Keep both private folders local.')
if __name__=='__main__':
    try: main()
    except (KeyError,TypeError,IndexError,AttributeError,OSError,json.JSONDecodeError): sys.exit('STOP | Check the local export and extracted kit files.')
    except ValueError as exc: sys.exit('STOP | '+str(exc))
