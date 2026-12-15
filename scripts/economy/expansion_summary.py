"""Paired BAL-003.002 campaign and single-shift measurements."""
from collections import Counter, defaultdict
import csv
import json
from statistics import mean
from summarize import caps, compare, div, flatten, output, source, summarize

root = source.parent / 'expansion'
prefix = 'BAL-003.002-'
candidate = 'C2S1'
profiles = ['beginner','normal','expert','cooking','traffic','long']
metrics = 'sold revenue operating upkeep profit machines utilization overflow productionTimeout stockTimeout departures failed made purchases expired storage adjusted batter beans cream all openingStock closingStock'.split()


def distribution(values):
    x = sorted(values)
    def quantile(p):
        n = p*(len(x)-1)
        i = int(n)
        return x[i] + (n-i)*(x[min(i+1,len(x)-1)]-x[i])
    return dict(mean=mean(x),median=quantile(.5),p10=quantile(.1),p90=quantile(.9))


def recovery(cost, gain):
    return cost/gain if gain>0 else None


def daily(rows, keys):
    result = {k:sum(r[k] for r in rows)/len(rows) for k in keys}
    result['failureRate'] = div(result['failed'],result['made']+result['failed'])
    return result


def analyze(key,profile,mode,runs=None):
    if runs is None:
        runs = [json.loads(line) for line in (root/f'{key}-{profile}-{mode}.jsonl').open()]
    row = summarize(profile,'new',mode,runs)
    target = caps.index(mode)+1 if mode in caps else 5
    row.update(setting=key,target=target,reach=row['overall']['first'][f'lv{target}']['rate'])
    for reason,group in [('overall',row['overall']),*row['outcomes'].items()]:
        sample = [r for r in runs if reason=='overall' or r['reason']==reason]
        if group:
            group['finalCash'] = distribution([r['cash'] for r in sample])
            group['netProfit'] = distribution([r['totals']['profit'] for r in sample])
    buckets = defaultdict(list)
    events = defaultdict(list)
    for r in runs:
        stock = 24*200
        days = r.pop('days')
        assert len(days)==r['totals']['days']
        for j,d in enumerate(days):
            level = d['level']
            d['openingStock'] = stock + d['purchases'] - d['expired']
            stock = d['closingStock'] = d['openingStock'] - d['revenue'] + d['operating'] + d['expired']
            assert stock>=0
            buckets[level].append(d)
            if j==0 or d['expansion']:
                events[level].append(dict(day=j+1,budget=d['budget'],balance=d['balance'],
                    below=int(d['balance']<d['budget']),low=min(x['low'] for x in days[j:])))
    row['actual'] = {}
    for level,days in buckets.items():
        entries = events[level]
        n = len(entries)
        cells = defaultdict(list)
        for d in days:
            cells[f"{d['year']}-{d['stage']}"].append(d)
        row['actual'][level] = dict(days=len(days),runs=n,daysPerReached=len(days)/n,
            daysPerRun=len(days)/100,daily=daily(days,metrics),
            maxStorage=max(d['storage'] for d in days),minCash=min(d['low'] for d in days),
            expansion=sum(d['expansion'] for d in days)/n,equipment=sum(d['equipment'] for d in days)/n,
            entry={k:distribution([e[k] for e in entries]) for k in entries[0]},
            strata={k:dict(days=len(v),**daily(v,['profit','sold','operating','machines','made','failed']))
                    for k,v in cells.items()})
    assert sum(a['days'] for a in row['actual'].values())==row['overall']['sums']['days']
    return row, runs


def matched(a,b):
    # Weight each common year/fame cell by the smaller exposure.
    cells = {}
    for key,x in a['strata'].items():
        y = b['strata'].get(key)
        if y:
            cells[key] = dict(before=x['days'],after=y['days'],weight=min(x['days'],y['days']),
                              **{m:y[m]-x[m] for m in ('profit','sold','operating','machines')})
    if not cells:
        return None
    weight = sum(c['weight'] for c in cells.values())
    def weighted(f):
        return sum(f(k,c)*c['weight'] for k,c in cells.items())/weight
    gain = weighted(lambda k,c:c['profit'])
    extra = weighted(lambda k,c:c['sold'])
    unit = weighted(lambda k,c:b['strata'][k]['operating'])/weighted(lambda k,c:b['strata'][k]['sold'])
    cost = b['expansion']+b['equipment']
    horizon = 301-b['entry']['day']['mean']
    return dict(cells=cells,weight=weight,investment=cost,remaining=horizon,profitDelta=gain,
                salesDelta=extra,unitContribution=unit,payback=recovery(cost,gain),
                morePerDay=max(0,-gain)/unit,moreForRecovery=max(0,cost/horizon-gain)/unit)


def effects(row,base):
    g,h = row['overall'],base['overall']
    a,b = g['sums'],h['sums']
    def diff(k):
        return (a[k]-b[k])/100
    revenue = diff('revenue')
    variable = diff('operating')-revenue
    fixed = diff('profit')-diff('operating')
    investment = -diff('expansion')-diff('equipment')
    cash = g['meanFinalCash']-h['meanFinalCash']
    return dict(cash=cash,revenue=revenue,variableSaving=variable,fixedSaving=fixed,
                investmentSaving=investment,stockAndUnpaid=cash-diff('profit')-investment)


def controlled():
    buckets = defaultdict(list)
    for line in (root/'controlled.jsonl').open():
        r=json.loads(line)
        buckets[tuple(r[k] for k in ['profile','score','kind','level','machines'])].append(r)
    keys='sold profit operating made failed utilization lost overflow productionTimeout stockTimeout'.split()
    assert len(buckets)==180
    means={}
    for k,v in buckets.items():
        assert [r['i'] for r in v]==list(range(100))
        means[k]=daily(v,keys)
    result=[]
    for (p,s,t,l,m),data in means.items():
        item=dict(profile=p,score=s,kind=t,level=l,machines=m,daily=data)
        for label,prev in [('machine',(l,m-1)),('level',(l-1,m))]:
            old=means.get((p,s,t,*prev))
            if old:
                delta={k:data[k]-old[k] for k in data}
                if label=='machine':
                    delta['payback']=recovery(50000,delta['profit'])
                item[label+'Delta']=delta
        result.append(item)
    return result


def csv_row(r):
    data=dict(setting=r['setting'],target=r['target'],reach=r['reach'],**flatten(r))
    for label,g in [('all',r['overall']),('survived',r['outcomes']['survived'])]:
        if g:
            for k in ['finalCash','netProfit']:
                data.update({label+'_'+k+'_'+stat:x for stat,x in g[k].items()})
    for level,a in r['actual'].items():
        prefix=f'lv{level}_'
        data.update({prefix+k:v for k,v in a['daily'].items()})
        for k in ['daysPerRun','expansion','equipment','minCash','maxStorage']:
            data[prefix+k]=a[k]
        for k in ['balance','budget','low','below']:
            data[prefix+k]=a['entry'][k]['mean']
    if r.get('step'):
        data.update({'step_'+k:v for k,v in r['step'].items() if k!='cells'})
    for label,values in r['effects'].items():
        data.update({label+'_'+k:v for k,v in values.items()})
    return data


def main():
    rows={}
    prior=output/'BAL-003.001-simulation.json'
    reference={(r['profile'],r['mode']):r['overall'] for r in json.loads(prior.read_text())['rows']
               if r['policy']=='new'} if prior.exists() else {}
    for profile in profiles:
        keys=['C0S0','C1S0','C2S0','C0S1','C0S2'] if profile in ['normal','expert','traffic'] else []
        keys+=['C1S1','C1S2','C2S1','C2S2'] if profile=='normal' else [candidate]
        for key in keys:
            modes=caps.copy()
            if key==candidate:
                modes+=['aggressive','equipment','demand']
                if profile in ['normal','expert']:
                    modes+=['one','needed']
            seen={}
            for mode in modes:
                row,runs=analyze(key,profile,mode)
                if reference and key=='C0S0':
                    actual=json.loads(json.dumps(row['overall']))
                    for field,value in reference[profile,mode].items():
                        assert actual[field]==value,(profile,mode,field)
                rows[key,profile,mode]=row
                seen[mode]=runs
                row['effects']={}
                for label,ref in [('vsBase','C0S0'),('costOnly','C0'+key[2:]),('storageOnly',key[:2]+'S0')]:
                    if (ref,profile,mode) in rows:
                        row['effects'][label]=effects(row,rows[ref,profile,mode])
                if mode in caps[1:]:
                    level=row['target']
                    prev=caps[level-2]
                    old=rows[key,profile,prev]
                    row['vsPrevious']=compare(runs,seen[prev])
                    if level in row['actual']:
                        row['step']=matched(old['actual'][level-1],row['actual'][level])
            for mode in modes:
                for label,other in [('vsNewStable','stable'),('vsNewLv2','target-lv2')]:
                    rows[key,profile,mode][label]=compare(seen[mode],seen[other])
            print(profile,key,flush=True)
    assert len(rows)==142
    data=dict(candidate=candidate,seed='100001+i+day*104729',i=[0,99],actionsXor='0xfbca8266',
              nextDayXor='0x81d2630a',baselineVerified=bool(reference),rows=list(rows.values()),controlled=controlled())
    (output/(prefix+'simulation.json')).write_text(json.dumps(data,allow_nan=False,ensure_ascii=False)+'\n')
    flat=[csv_row(r) for r in rows.values()]
    fields=dict.fromkeys(k for r in flat for k in r)
    with (output/(prefix+'summary.csv')).open('w',encoding='utf-8-sig',newline='') as file:
        writer=csv.DictWriter(file,fieldnames=list(fields))
        writer.writeheader()
        writer.writerows(flat)
    print(len(rows),sum(r['overall']['sums']['days'] for r in rows.values()))


if __name__=='__main__':
    main()
