"""BAL-003.006 paired daily and career summaries. No simulation in this step."""
import csv,json
from pathlib import Path
from statistics import fmean,stdev
from itertools import accumulate,islice

root=Path('.test-build/economy')
src=root/'attributes'
out='docs/development/BAL-003.006-'
keys='looks capital location luck personality cooking diligence'.split()
plans=dict(normal=[5]*7,traffic=[10,2,10,2,3,4,4],capital35=[4,10,4,4,4,4,5],
           skill4=[5,5,5,5,5,4,5],long=[5,2,5,3,5,5,10],cooking=[5,2,5,3,5,10,5],
           growth40=[5,5,5,5,5,5,10],growth45=[5,5,10,5,5,5,10])
rows=[]
single=[]
runs={}

def averages(data):
    return {k:fmean(items) if (items:=[x[k] for x in data if x[k] is not None]) else None for k in data[0]}


def line(stage,label,level,stats,values):
    r=dict(stage=stage,label=label,level=level,points=sum(stats),**dict(zip(keys,stats)),n=len(values),**averages(values))
    rows.append(r)
    return r

for phase in ('single','original','wide'):
    groups={}
    for d in map(json.loads,open(src/(phase+'.jsonl'))):
        single.append(d)
        group=groups.setdefault((d['level'],d['name']),[])
        assert d['seed']==504730+len(group)+(0 if phase=='single' else 10)
        item={k:d[k] for k in 'attempts visits buyers sold made failed gain quality minutes profit wage staffMade busy stockTimeout productionTimeout'.split()}
        item.update(buyRate=d['buyers']/d['attempts'],entryRate=d['buyers']/d['visits'],
          failRate=d['failed']/(d['made']+d['failed']),soldQuality=d['qualitySum']/d['sold'],
          bestShare=d['best']/d['made'],soldBestShare=d['soldBest']/d['sold'],perMinute=d['profit']/d['minutes'],
          lateRate=d['late']/d['timed'],q1Credit=d['creditSum']/d['sold'] if d['sold']>=15 else 0)
        group.append(item)
    for (level,name),g in groups.items():
        assert len(g)==(10 if phase=='single' else 20)
        stats=next(d['stats'] for d in single if d['name']==name)
        line(phase,name,level,[stats[k] for k in keys],g)
assert len(single)==380
slopes=[]
for level in (1,5):
    m={r['label']:r for r in rows if r['stage']=='single' and r['level']==level}
    for k in keys:
        if k=='capital':continue
        seq=[1,4,5,6,10] if k=='cooking' else [1,5,10]
        prev=m[k+'1']
        for lo,hi in zip(seq,seq[1:]):
            cur=m['normal' if hi==5 else k+str(hi)]
            diff={field:(cur[field]-prev[field])/(hi-lo) for field in ('profit','perMinute','attempts','sold','gain')}
            slopes.append(dict(level=level,stat=k,low=lo,high=hi,**diff))
            cur.update(fromPoint=lo,**{field+'PerPoint':v for field,v in diff.items()})
            prev=cur

def threshold(days,k,count):
    return next((i for i,v in enumerate(accumulate(d[k] for d in days),1) if v>=count),None)

def career(r,stats,q):
    days=r['days']
    def avg(k):return fmean(d.get(k,0) for d in days)
    def total(k):return sum(d[k] for d in days)
    mins=(6+stats[-1])/2
    start=45200+20000*(stats[1]-1)
    assert days[0]['balance']==start and len(days)==300
    assert total('profit')==r['totals']['profit']
    assert all(d.get('wage',0)==d.get('heads',0)*round(4000*mins/5.5) for d in days)
    if q=='Q1':
        carry=0
        for d in days:
            carry+=d['creditSum']/d['sold'] if d['sold']>=15 else 0
            assert d['quality']==int(carry>=1-1e-10)
            carry=max(0,carry-d['quality'])
            assert abs(carry-d['carry'])<1e-8 and d['gain']<=6
    first=r['first']
    fields={k:avg(k) for k in 'attempts visits buyers sold made failed gain quality profit wage heads staffMade productionTimeout stockTimeout'.split()}
    return dict(fields,startCash=start,minutes=mins,perMinute=avg('profit')/mins,cash=r['cash'],
        totalProfit=total('profit'),survival=int(r['reason']=='survived'),lv2=first['lv2'],lv5=first['lv5'],
        hired=first.get('hired'),peak=first.get('1000'),peakRate=int('1000' in first),
        first30=fmean(d['profit'] for d in days[:30]),failRate=total('failed')/(total('made')+total('failed')),
        bestShare=total('best')/total('made'),soldBestShare=total('soldBest')/total('sold'),
        soldQuality=total('qualitySum')/total('sold') if 'qualitySum' in days[0] else None,
        buyRate=total('buyers')/total('attempts'),entryRate=total('buyers')/total('visits'),
        sweetPotato=threshold(days,'sold',300),creamCheese=threshold(days,'best',200),
        effectiveQuality=fmean(d['gain']-min(6,d['sales']+d['bonus']) for d in days))

for name,stats in plans.items():
    for q in (['Q0','Q1'] if name in ['normal','skill4'] else ['Q0']):
        label=name+'-'+q
        reused=q=='Q0' and name in ('normal','traffic')
        files=sorted((root/'staff').glob('C2-'+name+'-5-B3-*.jsonl')) if reused else sorted(src.glob(label+'-*.jsonl'))
        data=runs[label]=[]
        for file in files:
            for r in map(json.loads,open(file)):
                assert r['i']==len(data)
                data.append(career(r,stats,q))
        assert len(data)==(100 if name in ('normal','skill4','traffic') else 20),(label,len(data))
        for size in sorted(set([20,len(data)])):
            g=data[:size]
            row=line('search' if size==20 else 'final',label,5,stats,g)
            row.update(reused=reused,cashSD=stdev(x['cash'] for x in g),
                deltaCash=fmean(x['cash']-b['cash'] for x,b in zip(g,runs['normal-Q0'])))
for name in ('normal','long','cooking','traffic'):
    file=root/'handling'/('C2S1B3-'+name+'-stable.jsonl')
    with file.open() as f:
        g=[career(r,plans[name],'Q0') for r in map(json.loads,islice(f,20))]
    assert len(g)==20
    runs[name+'-H0']=g
    row=line('reference',name+'-H0',5,plans[name],g)
    row.update(reused=True,staffDeltaCash=fmean(x['cash']-b['cash'] for x,b in zip(runs[name+'-Q0'],g)))
# Clear weather, original prices, no returning buyers, no titles, Lv.1.
def expected(v):
    looks,capital,location,luck,persona,cook,diligence=v
    start=12-(diligence-1)//2
    end=19+diligence//2
    bands=[(8,11,.85),(11,14,1.9),(14,17,1),(17,20,2.6),(20,24,.85)]
    base=sum(max(0,min(b,end)-max(a,start))*rate for a,b,rate in bands)
    demand=min(.96,(.25+.036*looks+.04*location)*(1+.025*(luck-5)))/.63
    return dict(startCash=45200+20000*(capital-1),minutes=(end-start)/2,attempts=base*demand,
        wagePerHead=round(4000*(end-start)/11),nominalPerHead=30*(end-start)/11)
for name,v in dict(plans,balanced40=[6,6,6,5,5,6,6],balanced45=[7,6,7,6,6,6,7],
    looks35=[10,4,4,4,4,4,5],location35=[4,4,10,4,4,4,5],luck35=[4,4,4,10,4,4,5],
    personality35=[4,4,4,4,10,4,5]).items():
    if name!='skill4':
        rows.append(dict(stage='formula',label=name,level=1,points=sum(v),**dict(zip(keys,v)),n=0,**expected(v)))
paired={}
for a,b in [('skill4-Q1','skill4-Q0'),('normal-Q1','normal-Q0'),('normal-Q0','skill4-Q0'),('normal-Q1','skill4-Q1')]:
    delta=[x['cash']-y['cash'] for x,y in zip(runs[a],runs[b])]
    paired[a+' minus '+b]=dict(mean=fmean(delta),se=stdev(delta)/10,positive=sum(d>0 for d in delta))
with open(out+'simulation.json','w') as f:
    json.dump(dict(environment='C2S1F2B3H1',order=keys,plans=plans,single=single,slopes=slopes,
      longSeed='100001 + arrayIndex + day * 104729',bySeed=runs,paired=paired,summary=rows,
      counts=dict(single=300,optional=80,search=160,additional=240,reused=280)),f,allow_nan=False)
with open(out+'summary.csv','w',encoding='utf-8-sig') as f:
    w=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for r in rows for k in r)))
    w.writeheader()
    w.writerows({k:round(v,7) if isinstance(v,float) else v for k,v in r.items()} for r in rows)
