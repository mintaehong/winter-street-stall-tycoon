"""BAL-003.003. Reuse the same economic aggregation and matched exposures."""
import csv
import json
import sys
from statistics import mean
from expansion_summary import analyze, caps, compare, csv_row, distribution, div, matched, output, profiles, source

root=source.parent/'growth'
prefix='BAL-003.003-'
points=[0,100,300,600,1000]
fields=('best soldBest unsoldBest sold made failed gain loss delta capped sales bonus quality '
        'oldQuality soldQuality5 servicePenalty failurePenalty decline drop returnUp attempts '
        'visits buyers overflow productionTimeout stockTimeout').split()


def summary(days):
    sums={k:sum(d[k] for d in days) for k in fields}
    n=len(days)
    return dict(days=n,daysPerRun=n/100,sums=sums,daily={k:div(v,n) for k,v in sums.items()},
                completion=div(sums['buyers'],sums['visits']),conversion=div(sums['buyers'],sums['attempts']),
                failureRate=div(sums['failed'],sums['made']+sums['failed']),
                madeBestRate=div(sums['best'],sums['made']),soldBestRate=div(sums['soldBest'],sums['sold']))


def growth(runs,rule):
    all_days=[]
    groups=[[] for _ in points]
    stalled=[]
    for r in runs:
        longest=span=0
        for i,d in enumerate(r['days']):
            start=d['score']-d['delta']
            assert start==(r['days'][i-1]['score'] if i else 0)
            assert 0<=d['score']<=1000
            assert 0<=d['soldBest']<=d['sold'] and d['best']==d['soldBest']+d['unsoldBest']
            assert d['quality']==(d['oldQuality'] if rule=='F0' else d['soldQuality5'] if rule=='F0Q'
                                  else int(d['sold']>=15 and d['soldBest']/d['sold']>=.8 and d['buyers']>0))
            assert 0<=d['gain']<=(10 if rule.startswith('F0') else 6) and 0<=d['loss']<=5
            groups[d['stage']].append(d)
            span=span+1 if start<1000 and d['delta']<=0 else 0
            longest=max(longest,span)
        stalled.append(longest)
        all_days.extend(r['days'])
    first={}
    for p in points:
        dates=[r['first'][str(p)] for r in runs if str(p) in r['first']]
        if p==1000 and dates and rule in ['F1','F2']:
            assert min(dates)>=167
        first[p]=dict(rate=len(dates)/100,days=distribution(dates) if dates else None,
                      earliest=min(dates,default=None))
    out=summary(all_days)
    cap=10 if rule.startswith('F0') else 6
    # Same-day mechanical contribution after daily clipping, before the 1000 limit.
    out['effectiveQuality']=mean(d['gain']-min(cap,d['sales']+d['bonus']) for d in all_days)
    def attempt_bonus(d):
        old=rule.startswith('F0')
        if d['attempts']<(5 if old else 10):
            return 0
        rate=d['buyers']/d['attempts']
        if rate>=(.90 if old else .95):
            return 2
        return int(not old and rate>=(.8 if rule=='F2' else .85))
    out['attemptBonus']=mean(attempt_bonus(d) for d in all_days)
    out['preCapDeclineDays']=sum(d['decline'] for d in all_days if d['stage']<4)/100
    out.update(first=first,stages={p:summary(g) for p,g in zip(points,groups)},
               peak=distribution([r['days'][-1]['peak'] for r in runs]),
               final=distribution([r['days'][-1]['score'] for r in runs]),
               longestNonGrowth=distribution(stalled),stalled14=sum(t>=14 for t in stalled)/100,
               qualityOnlyLost=sum(d['oldQuality']>d['soldQuality5'] for d in all_days),
               qualityOnlyAdded=sum(d['oldQuality']<d['soldQuality5'] for d in all_days),
               boundary={})
    for day in range(60,301,60):
        reached=[r['days'][day-1]['score'] for r in runs if len(r['days'])>=day]
        out['boundary'][day]=dict(count=len(reached),mean=mean(reached) if reached else None)
    return out


def flatten(row):
    g=row['growth']
    data=dict(formula=row['formula'],**csv_row(row))
    for name in ['effectiveQuality','attemptBonus','preCapDeclineDays','completion','conversion','failureRate','madeBestRate','soldBestRate','stalled14',
                 'qualityOnlyLost','qualityOnlyAdded']:
        data[name]=g[name]
    for name in ['daily','sums','peak','final','longestNonGrowth']:
        data.update({'fame_'+name+'_'+k:v for k,v in g[name].items()})
    for p,v in g['stages'].items():
        data['stageDays'+str(p)]=v['daysPerRun']
    for day,v in g['boundary'].items():
        data['score'+str(day)]=v['mean']
        data['reachedDay'+str(day)]=v['count']
    for l,v in row['actual'].items():
        data[f'lv{l}_payback']=v.get('withinStep',{}).get('payback')
    return data


def main(candidate):
    assert candidate in ['F1','F2']
    old=json.loads((output/'BAL-003.002-simulation.json').read_text())
    reference={(r['profile'],r['mode']):r for r in old['rows'] if r['setting']=='C2S1'}
    rows=[]
    for profile in profiles:
        baseline={}
        for key in ['C2S1F0','C2S1F1','C2S1F2','C2S1F0Q','C1S1'+candidate]:
            rule=key[4:]
            modes=caps if profile in ['normal','expert','traffic'] else [caps[i] for i in (0,1,4)]
            if rule=='F0Q':
                modes=['hold','stable'] if profile in ['normal','cooking'] else []
            seen={}
            for mode in modes:
                runs=[json.loads(line) for line in (root/f'{key}-{profile}-{mode}.jsonl').open()]
                info=growth(runs,rule)
                row,runs=analyze(key[:4],profile,mode,runs)
                row.update(growth=info,formula=rule,effects={})
                if rule=='F0':
                    baseline[mode]=runs
                    ref=reference[profile,mode]
                    for field in ['overall','outcomes','actual','checkpoints','reach']:
                        assert json.loads(json.dumps(row[field]))==ref[field],(field,profile,mode)
                row['vsF0']=compare(runs,baseline[mode])
                for level,a in row['actual'].items():
                    if level>1:
                        step=matched(row['actual'][level-1],a)
                        if step:
                            a['withinStep']=step
                l=row['target']
                if l>1 and caps[l-2] in seen and l in row['actual']:
                    prior,previous=seen[caps[l-2]]
                    row['step']=matched(prior['actual'][l-1],row['actual'][l])
                    row['vsPrevious']=compare(runs,previous)
                seen[mode]=row,runs
                rows.append(row)
        print(profile,flush=True)
    assert len(rows)==100
    data=dict(candidate=candidate,seed=old['seed'],i=old['i'],actionsXor=old['actionsXor'],
              nextDayXor=old['nextDayXor'],verifiedF0=24,rows=rows)
    (output/(prefix+'simulation.json')).write_text(json.dumps(data,allow_nan=False,ensure_ascii=False)+'\n')
    flat=list(map(flatten,rows))
    with (output/(prefix+'summary.csv')).open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=dict.fromkeys(k for r in flat for k in r))
        writer.writeheader()
        writer.writerows(flat)
    print(len(rows),sum(r['overall']['sums']['days'] for r in rows))


if __name__=='__main__':
    main(sys.argv[1])
