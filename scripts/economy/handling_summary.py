"""Aggregate BAL-003.004. No game or RNG calls in this step."""
import json, csv, math
from collections import Counter
from statistics import mean
from growth_summary import growth, flatten, analyze, matched, source, output, caps, compare, profiles, distribution, div
from expansion_summary import recovery

root=source.parent/'handling'
prefix='BAL-003.004-'
controls=dict(B0='P0',B1='P1',B2='A3L2',B3='P1A3L2',B4='P1A3L2D1')
tasks='empty batter filled cook flipped sell'.split()
types=['office','resident','student']


def combine(records):
    total=Counter()
    for r in records:
        total.update(r)
    total['maxWait']=max(r['maxWait'] for r in records)
    return total


def operations(a,n,sold,profit,failed,made,visits,tap):
    daily={k:v/n for k,v in a.items() if k!='maxWait' and '_' not in k}
    customers={}
    for t in types:
        group={k:a.get(t+'_'+k,0) for k in ['visits','buyers','closing','production','stock','service']}
        assert group['visits']==sum(group.values())-group['visits']
        group['completion']=div(group['buyers'],group['visits'])
        customers[t]=group
    assert sum(g['visits'] for g in customers.values())==visits
    assert sum(a[k] for k in tasks)==a['inputs']
    assert abs(a['duration']-a['busy']-a['timer']-a['idle'])<.01
    assert 0<=a['earlyFail']<=failed
    return dict(days=n,daily=daily,totalInputs=a['inputs'],types=customers,maxWait=a['maxWait'],
                taskMs={k:daily[k]*tap for k in tasks},waitMs=div(a['wait'],visits),
                occupancy=a['busy']/a['duration'],fullShare=a['fullMs']/a['duration'],
                inputPerMade=div(a['inputs']-a['sell'],made),inputPerSold=div(a['inputs'],sold),
                profitPerMinute=profit*60000/a['duration'],soldPer100=div(sold*100,a['inputs']),
                profitPer100=div(profit*100,a['inputs']),success=div(made,made+failed),
                earlyRate=div(a['early'],a['timed']),lateRate=div(a['late'],a['timed']),
                earlyFailure=div(a['earlyFail'],made+failed),lateFailure=div(failed-a['earlyFail'],made+failed))


def quantiles(records):
    return {k:distribution([r[k] for r in records]) for k in records[0]}


def single():
    items={}
    for file in sorted(root.glob('*.bench')):
        for line in file.open():
            r=json.loads(line)
            records=r.pop('records')
            assert len(records)==100
            code=r['code']
            tap=[900,600,450,350,300,200][int(code[1])] if code.startswith('T') else tap_for(r['name'])
            a=combine(records)
            r['operations']=operations(a,100,a['sold'],a['profit'],a['failed'],a['made'],a['visits'],tap)
            r['admissionConversion']=div(a['buyers'],a['visits'])
            r['attemptConversion']=div(a['buyers'],a['attempts'])
            r['distribution']=quantiles([{**{k:x[k] for k in ['sold','profit','inputs','productionTimeout','buyers','switches','utilization']},
                                           'waitMs':x['wait']/x['visits'],'occupancy':x['busy']/x['duration']} for x in records])
            key=(code,r['name'],r['score'],r['level'],r['machines'])
            assert key not in items
            items[key]=r
    assert len(items)==1116,len(items)
    for (*keys,m),r in items.items():
        prev=items.get((*keys,m-1))
        if prev:
            d=r['operations']['daily']
            b=prev['operations']['daily']
            delta={k:d[k]-b[k] for k in ['sold','profit','utilization','switches','deviceMs','inputs','buyers']}
            r['machineDelta']=dict(**delta,payback=recovery(50000,delta['profit']))
    return list(items.values())


def tap_for(p):
    return {'expert':200,'beginner':900}.get(p,450)


def summarize_case(key,p,m):
    runs=[json.loads(line) for line in (root/f'{key}-{p}-{m}.jsonl').open()]
    info=growth(runs,'F2')
    tap=tap_for(p)
    totals=[]
    for run in runs:
        a=combine(list(run['activity'].values()))
        t=run['totals']
        assert a['sell']==t['buyers']
        for suffix,total in [('production','productionTimeout'),('stock','stockTimeout'),('service','serviceTimeout')]:
            assert sum(a[k+'_'+suffix] for k in types)==t[total]
        totals.append(a)
    row,runs=analyze(key[:4],p,m,runs)
    row.update(formula='F2',case=key[4:],controls=controls[key[4:]],growth=info,effects={})
    sums=row['overall']['sums']
    row['operations']=operations(combine(totals),sums['days'],sums['sold'],sums['profit'],sums['failed'],sums['made'],sums['admitted'],tap)
    samples=[]
    for a,r in zip(totals,runs):
        t=r['totals']
        samples.append(dict(sold=t['sold']/t['days'],profit=t['profit']/t['days'],inputs=a['inputs']/t['days'],
                            switches=a['switches']/t['days'],waitMs=a['wait']/t['admitted'],occupancy=a['busy']/a['duration'],
                            buyers=t['buyers']/t['days'],productionTimeout=t['productionTimeout']/t['days'],utilization=t['utilization']/t['days']))
    row['distribution']=quantiles(samples)
    for l,a in row['actual'].items():
        if l>1:
            step=matched(row['actual'][l-1],a)
            if step:
                a['withinStep']=step
        n=a['days']
        d=a['daily']
        stats=combine([r['activity'][str(l)] for r in runs if str(l) in r['activity']])
        visits=sum(stats[t+'_visits'] for t in types)
        a['operations']=operations(stats,n,round(n*d['sold']),round(n*d['profit']),round(n*d['failed']),round(n*d['made']),visits,tap)
        a['completion']=div(stats['sell'],visits)
    return row,runs


def staff(row,target):
    l=row['target']
    a=row['actual'][l]
    d=a['daily']
    op=a['operations']['daily']
    s=row['overall']['sums']
    step=row.get('step')
    unit=d['operating']/d['sold']
    gap=max(0,target-d['sold'])
    buyers=op['sell']
    customers=gap*buyers/d['sold']
    lost=d['departures']+d['overflow']
    cost=step['investment']/step['remaining'] if step else 0
    deficit=max(0,cost-step['profitDelta']) if step else 0
    wage=[0,0,4000,8000,13000][l-1]
    # Slots from observed occupied home-ms per sale. Does not model simultaneous input.
    busy=d['utilization']*6*d['machines']
    extra=busy*gap/d['sold']
    raw={k:gap*s[k+'Used']/s['sold'] for k in ['batter','beans','cream']}
    return dict(target=target,manual=d['sold'],gap=gap,extraCustomers=customers,
                minimumNewDemand=max(0,customers-lost),existingLost=lost,materials=raw,
                kg=(raw['batter']*5+raw['beans']*3+raw['cream'])/50,
                morePerMinute=gap*60000/op['duration'],extraSlotEquivalent=extra,
                totalSlots=math.ceil(busy+extra),additionalSlots=max(0,math.ceil(busy+extra)-6*[1,2,3,4,6][l-1]),
                unitContribution=unit,wageCeiling=unit*gap,afterRecoveryCeiling=max(0,unit*gap-deficit),
                referenceWage=wage,investmentDaily=cost,requiredExtraNet=deficit,
                extraSalesWithWage=(deficit+wage)/unit,netAfterWageAndRecovery=unit*gap-deficit-wage)


def flat(r):
    a=r['operations']
    data={'case':r['case'],'controls':r['controls'],**flatten(r)}
    data.update({'ops_'+k:v for k,v in a.items() if not isinstance(v,dict)})
    data.update({'opDay_'+k:v for k,v in a['daily'].items()})
    data.update({'taskMs_'+k:v for k,v in a['taskMs'].items()})
    for t,v in a['types'].items():
        data.update({t+'_'+k:x for k,x in v.items()})
    for k,v in r['distribution'].items():
        data.update({k+'_'+q:x for q,x in v.items()})
    for l,v in r['actual'].items():
        data[f'lv{l}_completion']=v['completion']
    return data


def main():
    old=json.loads((output/'BAL-003.003-simulation.json').read_text())
    ref={(r['profile'],r['mode']):r for r in old['rows'] if r['formula']=='F2' and r['setting']=='C2S1'}
    rows=[]
    for p in profiles:
        base={}
        for key in ['C2S1'+k for k in controls]+['C1S1B3']:
            modes=caps.copy() if key.endswith('B3') and p in ['normal','expert','traffic'] else [caps[i] for i in (0,1,4)]
            if key=='C2S1B3':
                modes+=['one','needed']
            seen={}
            for m in modes:
                row,runs=summarize_case(key,p,m)
                if key=='C2S1B0':
                    base[m]=runs
                    for field in ['overall','outcomes','growth','checkpoints','reach']:
                        assert json.loads(json.dumps(row[field]))==ref[p,m][field],(p,m,field)
                if m in base:
                    row['vsB0']=compare(runs,base[m])
                l=row['target']
                if m in caps and l>1 and caps[l-2] in seen and l in row['actual']:
                    prior,prev=seen[caps[l-2]]
                    row['step']=matched(prior['actual'][l-1],row['actual'][l])
                    row['vsPrevious']=compare(runs,prev)
                if key.endswith('B3') and p in ['normal','expert','traffic'] and m in caps:
                    row['staff']=[staff(row,t) for t in [[90,100],[120],[155],[195],[240]][l-1]]
                seen[m]=row,runs
                rows.append(row)
            print(p,key,flush=True)
    assert len(rows)==132
    data=dict(verifiedB0=18,aliases={'P0':'T2 D0 A0 M0','M3':'A1','M4':'A2'},controls=controls,
              seed=old['seed'],i=old['i'],actionsXor=old['actionsXor'],nextDayXor=old['nextDayXor'],
              rows=rows,single=single())
    (output/(prefix+'simulation.json')).write_text(json.dumps(data,allow_nan=False,ensure_ascii=False)+'\n')
    lines=list(map(flat,rows))
    with (output/(prefix+'summary.csv')).open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=dict.fromkeys(k for r in lines for k in r))
        writer.writeheader()
        writer.writerows(lines)
    print(len(rows),sum(r['overall']['sums']['days'] for r in rows))


if __name__=='__main__':
    main()
