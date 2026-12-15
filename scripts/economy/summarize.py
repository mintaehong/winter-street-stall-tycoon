"""Aggregate BAL-003.001 without filling in days after closure."""
import csv
import json
from collections import Counter
from pathlib import Path
from statistics import mean, stdev

source = Path('.test-build/economy/baseline')
output = Path('docs/development')
prefix = 'BAL-003.001-'
profiles = ['beginner', 'normal', 'expert', 'cooking', 'traffic', 'long']
base = ['hold', 'stable', 'aggressive', 'equipment']
caps = ['hold', 'target-lv2', 'target-lv3', 'target-lv4', 'stable']
checks = [30, 60, 120, 180, 240, 300]
ingredients = ['batter', 'beans', 'cream']
levels = range(1, 6)


def div(a, b):
    return a/b if b else None


def cumulative(records):
    totals = Counter()
    for record in records:
        totals.update(record)
    n = len(records)
    days = totals['days']
    daily = {k: div(totals[k], days) for k in totals
             if k not in ['days', 'minCash', 'maxStorage', 'level', 'cash', 'fame', 'solvent']
             and not k.endswith('Ms') and 'Lv' not in k and 'Y' not in k}
    expired = sum(totals[k+'Expired'] for k in ingredients)
    return dict(runs=n, sums=dict(totals), daily=daily,
                expiredPortions=expired, meanExpiredPerDay=div(expired,days),
                minCash=min((r['minCash'] for r in records), default=None),
                maxStorage=max((r['maxStorage'] for r in records), default=None),
                firstOutMeanMs={k: div(totals[k+'Ms'], totals[k+'Out']) for k in ingredients+['all']},
                purchasePerAttempt=div(totals['buyers'], totals['attempts']),
                purchasePerAdmission=div(totals['buyers'], totals['admitted']),
                rejectionPerSubmission=div(totals['rejected'], totals['submitted']),
                annualMeanCash=[div(totals['cashY'+str(i)], totals['daysY'+str(i)]) for i in levels],
                byLevel=[dict(level=i, meanDays=div(totals[f'daysLv{i}'], n),
                              dailySold=div(totals[f'soldLv{i}'], totals[f'daysLv{i}']))
                         for i in levels])


def group(runs):
    if not runs:
        return None
    summary = cumulative([r['totals'] for r in runs])
    sums = summary['sums']
    n = len(runs)
    closed = [r['totals']['days'] for r in runs if r['reason']=='bankrupt']
    first = {}
    for key in [f'lv{i}' for i in levels]+['100','300','600','1000','short','cashLimit','afterExpansion']:
        hit = [r['first'][key] for r in runs if key in r['first']]
        first[key] = dict(count=len(hit), rate=len(hit)/n, missed=(n-len(hit))/n,
                          meanDay=mean(hit) if hit else None, earliest=min(hit, default=None))
    for i in levels:
        first[f'lv{i}']['shortRateWhileAtLevel'] = div(
            sum(f'shortLv{i}' in r['first'] for r in runs), first[f'lv{i}']['count'])
    return dict(**summary, survival=(n-len(closed))/n, meanClosureDay=mean(closed) if closed else None,
                first=first, postExpansionShortRate=div(first['afterExpansion']['count'], first['lv2']['count']),
                finalLevelCounts={i:sum(r['level']==i for r in runs) for i in levels},
                meanFinalCash=mean(r['cash'] for r in runs),
                meanRun={k:sums[k]/n for k in ['profit','expansion','equipment','deficit','minCash']},
                meanAcquisitionCost=50000+(sums['expansion']+sums['equipment'])/n)


def summarize(profile, policy, mode, runs):
    assert [r['i'] for r in runs] == list(range(100))
    assert all(r['reason'] in ('bankrupt','survived') for r in runs)
    points = {}
    for day in checks:
        data = [r['checkpoints'][str(day)] for r in runs if str(day) in r['checkpoints']]
        solvent = [r for r in data if r['solvent']]
        points[day] = dict(**cumulative(data), survival=len(solvent)/len(runs),
                           solventCount=len(solvent), solventMeanCash=mean(r['cash'] for r in solvent) if solvent else None)
    overall = group(runs)
    assert abs(points[300]['survival']-overall['survival'])<1e-10
    if policy=='new':
        assert overall['sums']['rejected']==0 and overall['maxStorage']<=1+1e-10
    return dict(profile=profile, policy=policy, mode=mode, overall=overall, checkpoints=points,
                outcomes={reason:group([r for r in runs if r['reason']==reason])
                          for reason in ['bankrupt','survived']})


def flatten(row):
    g = row['overall']
    data = {k:row[k] for k in ['profile','policy','mode']}
    data.update({f'survival{day}':row['checkpoints'][day]['survival'] for day in checks})
    for k in ['meanClosureDay','minCash','meanFinalCash','meanAcquisitionCost','maxStorage',
              'purchasePerAttempt','purchasePerAdmission','rejectionPerSubmission','postExpansionShortRate']:
        data[k] = g[k]
    for key in ['profit','expansion','equipment','deficit']:
        data['meanRun_'+key] = g['meanRun'][key]
    data.update({'daily_'+k:v for k,v in g['daily'].items()})
    for key, item in g['first'].items():
        data[key+'Rate'] = item['rate']
        data[key+'MeanDay'] = item['meanDay']
    for k, v in g['firstOutMeanMs'].items():
        data[k+'FirstOutMs'] = v
    for i in levels:
        data[f'finalLv{i}'] = g['finalLevelCounts'][i]
        data[f'cashY{i}'] = g['annualMeanCash'][i-1]
        data[f'salesLv{i}'] = g['byLevel'][i-1]['dailySold']
    return {k:round(v,8) if isinstance(v,float) else v for k,v in data.items()}


def compare(a, b):
    # Both lists are in seed order. Include zeros for cash at bankruptcy.
    diff = [x['cash'] - y['cash'] for x,y in zip(a,b)]
    return dict(meanCashDelta=mean(diff), pairedStandardError=stdev(diff)/len(diff)**0.5,
                higher=sum(d>0 for d in diff), lower=sum(d<0 for d in diff),
                gainedSurvival=sum(x['reason']=='survived' and y['reason']=='bankrupt' for x,y in zip(a,b)),
                lostSurvival=sum(x['reason']=='bankrupt' and y['reason']=='survived' for x,y in zip(a,b)))


def main():
    rows = []
    previous = output/'DEV-008-simulation.json'
    old = json.loads(previous.read_text()) if previous.exists() else None
    for profile in profiles:
        matched = {}
        for policy in ['old','new']:
            for mode in ['stable','hold','aggressive','equipment'] + (caps[1:4] if policy=='new' else []):
                path = source/f'{profile}-{policy}-{mode}.jsonl'
                runs = [json.loads(line) for line in path.read_text().splitlines()]
                row = summarize(profile,policy,mode,runs)
                matched[policy,mode] = runs
                if policy=='new':
                    row['vsNewStable'] = compare(runs, matched['new','stable'])
                    if mode in base:
                        row['vsOld'] = compare(runs, matched['old',mode])
                if old and policy=='old':
                    ref = next(r for r in old['rows'] if r['profile']==profile and r['mode']==mode)
                    assert ref['runs']==100
                    for k in ['days','attempts','admitted','buyers','overflow','timeout','sold','made',
                              'failed','rejected','revenue','operating','profit']:
                        assert ref['totals'][k]==row['overall']['sums'][k], (profile,mode,k)
                    assert ref['totals']['survived']==row['checkpoints'][300]['solventCount']
                rows.append(row)
        for row in rows:
            if row['profile']==profile and row['policy']=='new' and row['mode'] in caps:
                row['vsNewLv2'] = compare(matched['new',row['mode']], matched['new','target-lv2'])
    payload = dict(seed='100001+i+day*104729', i=[0,99], actionsXor='0xfbca8266', nextDayXor='0x81d2630a',
                   aliases={'target-lv1':'hold','target-lv5':'stable'}, dev008Verified=bool(old),
                   units='KRW, portions, elapsed ms, days, rates 0..1. See report for definitions.', rows=rows)
    (output/(prefix+'simulation.json')).write_text(json.dumps(payload,ensure_ascii=False,allow_nan=False,indent=2)+'\n')
    with (output/(prefix+'summary.csv')).open('w',encoding='utf-8-sig',newline='') as file:
        writer = csv.DictWriter(file,fieldnames=list(flatten(rows[0])))
        writer.writeheader()
        writer.writerows(map(flatten,rows))
    print('conditions',len(rows),'days',sum(r['overall']['sums']['days'] for r in rows))


if __name__=='__main__':
    main()
