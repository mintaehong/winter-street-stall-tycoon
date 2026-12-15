"""BAL-003.008. Read archived days only, verify accounting and reduce matched cohorts."""
import csv,json,hashlib
from math import ceil
from statistics import median
from survival_summary import mean,stats,milestones,root

out='docs/development/BAL-003.008-'
prior={'L0-1':'A','L0-5':'B','L1-1':'C','L1-5':'D','L1-B4':'delay','L0-R1':'rescue','normal-5':'normal'}
expanded=['LM25-1','LM25-5','normal-2','normal-4','expert','LM25-B2']
new=expanded+['LM50-1','LM50-5','normal-1','normal-3','traffic','long','cooking','normal-B2','LM25-attack']
archive=json.load(open('docs/development/BAL-003.007-simulation.json'))['bySeed']
runs={}
series={}
sources={}
rows=[]
levels=[1,2,3,4,5]
fame=[100,300,600,1000]
reach=['lv'+str(i) for i in levels]+['f'+str(i) for i in fame]+['hired']
measures='sold profit heads wage staffMade attempts buyers visits overflow productionTimeout stockTimeout departures made failed'.split()

def reduce_days(days,mins):
    d=stats(days,mins)
    for k in ('attempts','buyers','visits','overflow','departures'):
        d[k]=sum(t[k] for t in days)/len(days)
    return {k:d[k] for k in measures+['days']}

def extract(name,r):
    days=r['days']
    i=r['i']
    mins={'traffic':5,'long':8}.get(name,5.5)
    cash=65200 if name in ('traffic','long','cooking') else 125200
    carry=score=0
    balances=[]
    entries=[]
    assert 1<=len(days)<=300 and r['totals']['days']==len(days)
    closed=r['reason']=='bankrupt'
    assert closed or (r['reason']=='survived' and len(days)==300)
    for j,d in enumerate(days):
        heads=d.get('heads',0)
        wage=d.get('wage',0)
        lv=d['level']
        assert d['year']==j//60+1 and d['storage']<=1
        assert heads<=min(max(0,lv-2),d['machines']-1)
        assert d['machines']<=[1,2,3,4,6][lv-1] and d['upkeep']==[5000,7000,9000,12000,16000][lv-1]
        assert d['expansion'] in (0,[0,150000,250000,450000,700000][lv-1])
        assert wage==heads*round(4000*mins/5.5)
        assert d.get('staffMade',0)==d.get('staffSold',0)+d.get('staffUnsold',0)
        assert d['balance']==cash-d['expansion']-d['equipment']-wage
        due=[5000,8000,12000,18000,25000][j//60]+d['upkeep']
        if d['expansion'] and lv>=3:
            week=days[j-7:j]
            assert len(week)==7
            reserve=7*due+3*mean(t['purchases'] for t in week)+round(4000*mins/5.5)
            need=mean(t['staffSold']+3*t['productionTimeout'] for t in week)
            entries.append(dict(level=lv,cash=d['balance']+wage,required=reserve,
                short=d['balance']+wage<reserve,demand=need>8*mins/5.5,staffed=heads>0))
        assert d['profit']==d['operating']-due-wage
        before=d['balance']-d['purchases']+d['revenue']
        aid=d.get('aid',0)
        if aid:assert name=='L0-R1' and aid==due-before<=50000
        cash=before+aid-due
        assert (cash<0)==(closed and j+1==len(days))
        balances.append(max(0,cash))
        assert d['attempts']==d['visits']+d['overflow'] and d['visits']==d['buyers']+d['departures']
        assert 0<=d['creditSum']<=d['sold']+1e-8
        if d['sold']>=15:carry+=d['creditSum']/d['sold']
        assert d['quality']==int(carry>=1-1e-10)
        carry=max(0,carry-d['quality'])
        assert abs(carry-d['carry'])<1e-8 and carry<1
        assert d['gain']==min(6,d['sales']+d['bonus']+d['quality']) and 0<=d['loss']<=5
        score=max(0,min(1000,score+d['gain']-d['loss']))
        assert d['score']==score
    assert balances[-1]==r['cash']
    if name in prior:
        old=archive[prior[name]][i]
        assert old['seedIndex']==i and old['cash']==r['cash'] and old['reason']==r['reason']
        assert old['all']['profitTotal']==sum(d['profit'] for d in days)
    series[name].append(balances)
    first={k:r['first'].get(k[1:] if k.startswith('f') else k) for k in reach}
    def group(key,values):
        return {str(v):reduce_days(g,mins) for v in values if (g:=[d for d in days if d[key]==v])}
    return dict(i=i,minutes=mins,cash=r['cash'],survived=len(days)-int(closed),reason=r['reason'],
        entry=entries,first=first,profitTotal=sum(d['profit'] for d in days),expansion=sum(d['expansion'] for d in days),
        equipment=sum(d['equipment'] for d in days),all=reduce_days(days,mins),
        year=group('year',levels),level=group('level',levels))

for name in [*prior,*new]:
    data=runs[name]=[]
    series[name]=[]
    if name=='normal-5':folder,prefix='attributes','normal-Q1'
    elif name in prior:folder,prefix='survival',prior[name]
    else:folder,prefix='integration',name
    for path in sorted((root/folder).glob(prefix+'-*.jsonl')):
        sources[str(path)]=hashlib.sha256(path.read_bytes()).hexdigest()
        with path.open() as file:
            for r in map(json.loads,file):
                assert r['i']==len(data)
                data.append(extract(name,r))
    assert len(data)==(100 if name in expanded+['L1-1','L1-5','L1-B4','normal-5'] else 20),(name,len(data))

def summarize(name,data,cohort):
    n=len(data)
    info=dict(label=name,n=n,cohort=cohort,source='006' if name=='normal-5' else '007' if name in prior else '008')
    for survivors in [False,True]:
        sample=[r for r in data if not survivors or r['survived']==300]
        if not sample:continue
        for kind,k in [('all',0)]+[(kind,k) for kind in ('level','year') for k in levels]:
            cells=[r['all'] if kind=='all' else r[kind].get(str(k)) for r in sample]
            cells=[x for x in cells if x]
            if not cells:continue
            total=sum(x['days'] for x in cells)
            v={m:sum(x[m]*x['days'] for x in cells)/total for m in measures}
            row=dict(info,population='survivors' if survivors else 'all',scope=kind,index=k,count=len(cells),
                days=total,**v,perMinute=v['profit']/sample[0]['minutes'],
                buyRate=v['buyers']/v['attempts'],entryRate=v['buyers']/v['visits'],
                failRate=v['failed']/(v['made']+v['failed']),
                otherLoss=v['departures']-v['productionTimeout']-v['stockTimeout'])
            if kind=='level' and k>=3:
                entries=[e for r in sample for e in r['entry'] if e['level']==k]
                for field in ['cash','required','short','demand','staffed']:
                    row['entry_'+field]=mean(e[field] for e in entries)
            if kind=='all':
                cash=sorted(r['cash'] for r in sample)
                row.update(cash=mean(cash),median=median(cash),p10=cash[ceil(len(cash)*.1)-1],p90=cash[ceil(len(cash)*.9)-1],
                    **{m:mean(r[m] for r in sample) for m in ('profitTotal','expansion','equipment')})
                for day in milestones:row['s'+str(day)]=mean(r['survived']>=day for r in sample)
                for field in reach:
                    row[field+'Day']=mean(r['first'][field] for r in sample)
                    row[field+'Rate']=mean(r['first'][field]!=None for r in sample)
            rows.append(row)

for name,data in runs.items():
    for n in sorted({20,len(data)}):
        summarize(name,data[:n],'reference' if name=='L0-R1' else ('final' if n==100 else 'explore'))

# Same seed, adjacent target. Require a lasting cash lead through the end of the run.
paybacks=[]
for lv in range(2,6):
    key='normal-'+str(lv)
    lower='normal-'+str(lv-1)
    pairs=[]
    for i,(a,b) in enumerate(zip(series[key],series[lower])):
        start=runs[key][i]['first']['lv'+str(lv)]-1
        assert len(a)==len(b)==300
        last=max((j for j in range(start,300) if a[j]<b[j]),default=start-1)
        pairs.append(dict(i=i,days=last-start+2 if last<299 else None,delta=a[-1]-b[-1]))
    rec=dict(label=key,n=len(pairs),scope='payback',index=lv,source='008',population='all',cohort='paired',
        recovered=mean(p['days']!=None for p in pairs),paybackDays=mean(p['days'] for p in pairs),
        deltaCash=mean(p['delta'] for p in pairs))
    rows.append(rec)
    paybacks.append(dict(rec,pairs=pairs))
with open(out+'simulation.json','w') as f:
    json.dump(dict(rule='C2S1F2B3H1Q1 E0 R0 except labeled B2, B4, R1',seed='100001+i+day*104729',
       counts=dict(new=780,reused=440,reference=20),sourceSHA256=sources,bySeed=runs,summary=rows,paybacks=paybacks),f,allow_nan=False)
with open(out+'summary.csv','w',encoding='utf-8-sig') as f:
    w=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for r in rows for k in r)))
    w.writeheader()
    w.writerows({k:round(v,7) if isinstance(v,float) else v for k,v in r.items()} for r in rows)
