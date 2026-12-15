"""Aggregate BAL-003.005 from fixed seed batches. No engine calls."""
import json, csv
from collections import Counter, defaultdict
from pathlib import Path
from statistics import fmean, median
from itertools import islice

root=Path('.test-build/economy')
out=Path('docs/development/BAL-003.005-')
rows=[]
records={}
paths={}
keys='sold made staffMade staffSold staffFailed staffUnsold wage heads revenue operating profit stockTimeout productionTimeout attempts visits buyers'.split()

def read(path,n):
    with open(path) as file:
        yield from map(json.loads,islice(file,n))

def metrics(days):
    sums=Counter()
    heads=Counter()
    for d in days:
        for k in keys:
            sums[k]+=d.get(k,0)
        h=d.get('heads',0)
        heads[h]+=1
        sums['occupied']+=d['utilization']*d['machines']
        sums['worker']+=h*d.get('staffUtil',0)
        sums['devices']+=d['machines']-h
    m={k:sums[k]/len(days) for k in keys}
    return dict(m,playerMade=m['made']-m['staffMade'],
        playerUtil=(sums['occupied']-sums['worker'])/sums['devices'],
        staffUtil=sums['worker']/max(1,sums['heads']),
        allRate=sums['buyers']/sums['attempts'],entryRate=sums['buyers']/sums['visits'],
        **{'head'+str(i):heads[i]/len(days) for i in range(4)})

def pair(r,b):
    for k in ('sold','revenue','operating','profit','cash'):
        if k in r:r['delta'+k.title()]=r[k]-b[k]
    if 'targetSold' in r:
        r['targetDeltaSold']=r['targetSold']-b['targetSold']
        r['targetDeltaProfit']=r['targetProfit']-b['targetProfit']
    r['deltaCost']=r['deltaRevenue']-r['deltaOperating']
    r['afterPay']=r['deltaOperating']-r['wage']

def summary(stage,c,p,l,b,g,data):
    row=dict(stage=stage,cost=c,profile=p,level=l,controls=b,grade=g,n=len(data))
    for k in data[0]:
        a=[x[k] for x in data if x[k]!=None]
        row[k]=fmean(a) if a else None
    if row['heads']:
        row['staffUtil']=sum(x['staffUtil']*x['heads'] for x in data)/sum(x['heads'] for x in data)
        row['madePerHead']=row['staffMade']/row['heads']
        row['errorRate']=row['staffFailed']/(row['staffMade']+row['staffFailed'])
    if 'cash' in row:
        cash=sorted(x['cash'] for x in data)
        row.update(median=median(cash),p10=cash[len(data)//10-1],p90=cash[9*len(data)//10-1])
    if g!='H0':
        extra=row['deltaSold']
        margin=row['deltaOperating']/extra if extra>0 else 0
        row.update(margin=margin,breakEven=row['wage']/margin if margin>0 else None,
                   lossRate=fmean(r['afterPay']<0 for r in data))
    rows.append(row)

def single():
    groups=defaultdict(list)
    for d in read(root/'staff/single',140):
        groups[d['level'],d['grade']].append(metrics([d]))
    for t in read(root/'handling/combo-normal.bench',None):
        l=t['level']
        if (l,t['machines'],t['score'],t['code']) in [(3,3,600,'P1A3L2'),(5,6,600,'P1A3L2')]:
            groups[l,'H0']=[metrics([dict(d,machines=t['machines'])]) for d in t['records'][:20]]
    for (l,g),data in sorted(groups.items()):
        assert len(data)==20
        if g!='H0':
            for r,b in zip(data,groups[l,'H0']):pair(r,b)
        records[f'single-{l}-{g}']=data
        summary('single','C2','normal',l,'B3',g,data)

def compact(r,l):
    days=r['days']
    first=r['first']
    m=metrics(days)
    target=[d for d in days if d['level']==l]
    assert len(days)==300 and target
    assert sum(d['profit'] for d in days)==r['totals']['profit']
    cash=days[0]['balance']
    series=[]
    for d in days:
        cash+=d['revenue']-d['purchases']-d['upkeep']-d.get('wage',0)-d['expansion']-d['equipment']-[5000,8000,12000,18000,25000][d['year']-1]
        series.append(cash)
        assert d.get('staffMade',0)==d.get('staffSold',0)+d.get('staffUnsold',0)
    assert cash==r['cash']
    assert all(d['balance']>=0 for d in days)
    assert all(d['low']>=0 for d in days)
    return dict(m,cash=cash,survived=int(r['reason']=='survived'),
        expansion=r['totals']['expansion'],equipment=r['totals']['equipment'],
        hired=first.get('hired'),hireRate=int('hired' in first),peak=first.get('1000'),peakRate=int('1000' in first),
        **{'lv'+str(j):first.get('lv'+str(j)) for j in range(2,6)},
        **{'target'+k[0].upper()+k[1:]:v for k,v in metrics(target).items()}),series

def load(c,p,l,b,g,n):
    name=f'{c}-{p}-{l}-{b}'
    mode={1:'hold',5:'stable'}.get(l,f'target-lv{l}')
    files=[root/'handling'/f'{c}S1{b}-{p}-{mode}.jsonl'] if g=='H0' else sorted((root/'staff').glob(name+'-*.jsonl'))
    data,series=[],[]
    for file in files:
        for r in read(file,n-len(data)):
            assert r['i']==len(data)
            m,a=compact(r,l)
            data.append(m)
            series.append(a)
    assert len(data)==n,(name,g,len(data))
    paths[name+'-'+g]=series
    records[name+'-'+g]=data
    return data

def long(c,p,b,levels,n):
    stage='search' if n==20 else 'final'
    for l in levels:
        base=load(c,p,l,b,'H0',n)
        if l>=3:summary(stage,c,p,l,b,'H0',base)
        if l>=3:
            data=load(c,p,l,b,'H1',n)
            for r,t in zip(data,base):pair(r,t)
        else:data=base
        if l>1 and p=='normal' and b=='B3':
            lower=f'{c}-{p}-{l-1}-{b}-'+('H1' if l>3 else 'H0')
            current=f'{c}-{p}-{l}-{b}-'+('H1' if l>=3 else 'H0')
            for r,a,z in zip(data,paths[current],paths[lower]):
                start=r['lv'+str(l)]-1
                last=max((j for j in range(start,300) if a[j]<z[j]),default=start-1)
                r.update(recovered=int(last<299),payback=last-start+2 if last<299 else None,
                         vsLower=a[-1]-z[-1])
        summary(stage,c,p,l,b,'H1' if l>=3 else 'H0',data)

single()
long('C1','normal','B3',range(1,6),20)
long('C2','normal','B3',range(1,6),100)
for p,b in [('expert','B3'),('traffic','B3'),('normal','B4')]:long('C2',p,b,[5],100)
for key,data in records.items():
    if key.startswith('C2') and '-B3-' in key:
        c,p,l,b,g=key.split('-')
        summary('search',c,p,int(l),b,g,data[:20])
with Path(str(out)+'simulation.json').open('w') as f:
    json.dump(dict(seed='100001 + arrayIndex + day * 104729',singleFame=600,rule='S1F2',
        newSingle=140,reusedSingle=40,newLong=660,search=160,finalReuse=100,
        summary=rows,bySeed=records),f,allow_nan=False)
with Path(str(out)+'summary.csv').open('w',encoding='utf-8-sig') as f:
    writer=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for r in rows for k in r)))
    writer.writeheader()
    for r in rows:writer.writerow({k:round(v,6) if isinstance(v,float) else v for k,v in r.items()})
