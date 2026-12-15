"""BAL-003.007. All survival denominators include runs closing on the boundary."""
import csv,json
from pathlib import Path
from statistics import fmean,median
from math import ceil
from collections import Counter

root=Path('.test-build/economy')
out='docs/development/BAL-003.007-'
rows=[]
runs={}
labels=dict(oldHold='004 L0 Q0 H0 hold',oldStable='004 L0 Q0 H0 stable',
    A='L0 hold',B='L0 stable',C='L1 hold',D='L1 stable',rescue='L0 stable R1',
    careful='L0 demand',growth='L0 stable 40pt',delay='L1 B4 stable',normal='006 normal stable')
milestones=[30,60,120,180,240,300]

def mean(values):
    a=[x for x in values if x is not None]
    return fmean(a) if a else None

def first(days,predicate):
    return next((i for i,d in enumerate(days,1) if predicate(d)),None)

def stats(days,minutes):
    n=len(days)
    t=Counter()
    for d in days:
        for k in 'sold made failed revenue operating profit wage heads staffMade upkeep purchases expansion equipment stockTimeout productionTimeout expired failureCost stockLostUnits'.split():
            t[k]+=d.get(k,0)
        t['deficit']+=d['profit']<0
        t['variableCost']+=d['revenue']-d['operating']
        t['living']+=d['operating']-d['profit']-d['upkeep']-d.get('wage',0)
        if 'failureCost' in d:assert 0<=d['failureCost']<=d['revenue']-d['operating']
    assert t['living']==sum([5000,8000,12000,18000,25000][d['year']-1] for d in days)
    m={k:v/n for k,v in t.items()}
    if 'failureCost' not in days[0]:
        m.update(failureCost=None,stockLostUnits=None)
    return dict(m,days=n,failRate=t['failed']/max(1,t['made']+t['failed']),perMinute=t['profit']/n/minutes,
        profitTotal=t['profit'],expansionTotal=t['expansion'],equipmentTotal=t['equipment'])

def compact(r,minutes):
    d=r['days']
    closed=r['reason']=='bankrupt'
    last=len(d)
    survived=last-int(closed)
    aid=first(d,lambda x:x.get('aid',0)>0)
    assert sum(x.get('aid',0)>0 for x in d)<=1
    if aid:assert d[aid-1]['aid']<=50000 and d[aid-1]['unpaid']==0
    if 'unpaid' in d[0]:
        assert first(d,lambda x:x['unpaid']>0)==(last if closed else None)
    # Three consecutive non-overlapping loss-making weeks.
    onset=next((i+1 for i in range(last-20) if all(sum(v['profit'] for v in d[j:j+7])<0 for j in (i,i+7,i+14))),None)
    years={str(y):stats([x for x in d if x['year']==y],minutes) for y in range(1,d[-1]['year']+1)}
    history=stats(d,minutes)
    assert history['profitTotal']==sum(x['profitTotal'] for x in years.values())
    due=d[-1]['upkeep']+[5000,8000,12000,18000,25000][d[-1]['year']-1]
    unpaid=max(0,due-d[-1]['balance']+d[-1]['purchases']-d[-1]['revenue']-d[-1].get('aid',0))
    assert bool(unpaid)==closed
    if 'unpaid' in d[-1]:assert unpaid==d[-1]['unpaid']
    return dict(seedIndex=r['i'],reason=r['reason'],level=r['level'],cash=r['cash'],survivedDays=survived,
        closure=last if closed else None,unpaid=unpaid,unpaidDay=last if closed else None,
        firstShort=r['first'].get('short'),firstOrderLimit=r['first'].get('cashLimit'),
        firstLoss=first(d,lambda x:x['profit']<0),persistent=onset,
        lv2=r['first'].get('lv2'),lv3=r['first'].get('lv3'),lv5=r['first'].get('lv5'),
        grillReady=first(d,lambda x:x['level']>=3 and x['machines']>=2),hire=r['first'].get('hired'),
        nextSales=d[aid]['sold'] if aid and aid<last else None,aidDay=aid,amount=d[aid-1]['aid'] if aid else 0,
        priorWeek=sum(v['profit'] for v in d[-8:-1]) if closed else None,
        year=years,all=history)

def group(name,data):
    n=len(data)
    header=dict(code=name,condition=labels[name],n=n)
    def avg(k):return mean(x[k] for x in data)
    cash=sorted(x['cash'] for x in data)
    aid=[x for x in data if x['aidDay']]
    close=[x for x in data if x['closure']]
    results=dict(cash=avg('cash'),median=median(cash),p10=cash[ceil(.1*n)-1],p90=cash[ceil(.9*n)-1],
        closures=len(close),reason='mandatoryUnpaid' if close else '',meanUnpaid=mean(x['unpaid'] for x in close),
        priorLossRate=mean(x['priorWeek']<0 for x in close),
        aidRate=len(aid)/n,aidAmount=mean(x['amount'] for x in aid),
        aidedSurvival=mean(x['survivedDays']==300 for x in aid),
        unaidedFinish=sum(not x['aidDay'] and x['survivedDays']==300 for x in data)/n,
        noAidSurvival=mean(x['survivedDays']==300 for x in data if not x['aidDay']))
    for k in 'closure unpaidDay firstShort firstOrderLimit firstLoss persistent lv2 lv3 lv5 grillReady hire aidDay'.split():
        results[k]=avg(k)
        results[k+'N']=sum(x[k]!=None for x in data)
    for t in milestones:results['s'+str(t)]=mean(x['survivedDays']>=t for x in data)
    for t in [7,30]:
        observed=[x for x in aid if x['closure'] or x['aidDay']+t<=300]
        results['aidN'+str(t)]=len(observed)
        results['aidS'+str(t)]=mean(x['survivedDays']>=x['aidDay']+t for x in observed)
    if name=='rescue':
        results['nextSales']=avg('nextSales')
        pairs=list(zip(data,runs['B']))
        for x,b in pairs:
            assert x['seedIndex']==b['seedIndex'] and x['aidDay']==b['closure'] and x['amount']==b['unpaid']
        results['additional']=sum(x['survivedDays']==300 and b['survivedDays']<300 for x,b in pairs)
        results['extraDays']=mean(x['survivedDays']-b['survivedDays'] for x,b in pairs)
    for y in range(6):
        a=[x['year'][str(y)] for x in data if str(y) in x['year']] if y else [x['all'] for x in data]
        if not a:continue
        values={}
        for k in a[0]:
            if k in ('profitTotal','expansionTotal','equipmentTotal','days'):
                values[k]=mean(x[k] for x in a)
            elif k=='failRate':
                values[k]=sum(x['failed']*x['days'] for x in a)/sum((x['made']+x['failed'])*x['days'] for x in a)
            elif a[0][k]!=None:
                values[k]=sum(x[k]*x['days'] for x in a)/sum(x['days'] for x in a)
        rows.append(dict(header,year=y,reached=len(a),**values,**({} if y else results)))

if __name__=='__main__':
    for name in labels:
        if name.startswith('old'):
            paths=[root/'handling'/('C2S1B3-beginner-'+name[3:].lower()+'.jsonl')]
        elif name=='normal':
            paths=sorted((root/'attributes').glob('normal-Q1-*.jsonl'))
        else:paths=sorted((root/'survival').glob(name+'-*.jsonl'))
        data=runs[name]=[]
        for path in paths:
            with path.open() as f:
                for r in map(json.loads,f):
                    assert r['i']==len(data)
                    data.append(compact(r,6 if name=='growth' else 5.5))
        assert len(data)==(100 if name in ('oldHold','oldStable','normal','C','D','delay') else 20),(name,len(data))
        group(name,data)
        if name in ('C','D','delay'):group(name,data[:20])
    with open(out+'simulation.json','w') as f:
        json.dump(dict(rule='C2S1F2B3H1Q1 E0 R0 unless noted',seed='100001 + seedIndex + day * 104729',
            conditions=labels,counts=dict(primary=80,secondary=40,sensitivity=40,additional=240,reused=300),
            summary=rows,bySeed=runs),f,allow_nan=False)
    with open(out+'summary.csv','w',encoding='utf-8-sig') as f:
        w=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for r in rows for k in r)))
        w.writeheader()
        w.writerows({k:round(v,6) if isinstance(v,float) else v for k,v in r.items()} for r in rows)
