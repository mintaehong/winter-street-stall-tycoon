"""Add unchanged manual reference using verified BAL-003.003 target campaigns."""
import json
from handling_summary import caps, output, prefix, staff


def main():
    path=output/(prefix+'simulation.json')
    data=json.loads(path.read_text())
    old=json.loads((output/'BAL-003.003-simulation.json').read_text())
    refs=[]
    for r in old['rows']:
        if r['setting']!='C2S1' or r['formula']!='F2' or r['profile']!='normal':
            continue
        level=r['target']
        assert caps[level-1]==r['mode']
        # Estimate from observed campaign order size. Normal shifts are 330 s.
        a=r['actual'][level]=r['actual'][str(level)]
        sums=r['overall']['sums']
        a['operations']={'daily':dict(duration=330000,sell=a['daily']['sold']*sums['buyers']/sums['sold'])}
        refs.extend(dict(level=level,**staff(r,t)) for t in [[90,100],[120],[155],[195],[240]][level-1])
    assert len(refs)==6
    data['manualReference']=refs
    path.write_text(json.dumps(data,allow_nan=False,ensure_ascii=False)+'\n')


if __name__=='__main__':
    main()
