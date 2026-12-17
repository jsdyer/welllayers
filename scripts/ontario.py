"""Bounded, configurable Ontario township samples from the official well map."""
import json,urllib.request,urllib.parse,subprocess
from pathlib import Path
from datetime import datetime,timezone
ROOT=Path(__file__).resolve().parents[1]
SOURCE='https://ws.lioservices.lrc.gov.on.ca/arcgis2/rest/services/MOE/Wells/MapServer/0/query'

def normalize(attributes):
    script="import {ontarioLog} from './web/ontario.mjs';let raw='';for await(const s of process.stdin)raw+=s;const out=JSON.parse(raw).map(a=>{try{return{log:ontarioLog(a)}}catch(e){return{rejected:String(a.WELL_ID),reason:e.message}}});process.stdout.write(JSON.stringify(out));"
    result=subprocess.run(['node','--input-type=module','-e',script],cwd=ROOT,input=json.dumps(attributes),text=True,capture_output=True,check=True)
    return json.loads(result.stdout)

def collect(config,cache=None):
    logs=[];coverage=[];rejected=[]
    seen=set()
    for name in config['ontario_townships']:
        params={'f':'json','where':"GEOGRAPHIC_TOWNSHIP_NAME='"+name.replace("'","''")+"' AND GEO IS NOT NULL AND DEPTH_M > 0",'outFields':'WELL_ID,GEO,WELL_COMPLETED_DATE,GEOGRAPHIC_TOWNSHIP_NAME,DEPTH_M,PATH','returnGeometry':'false','orderByFields':'WELL_ID','resultRecordCount':config['ontario_candidate_limit']}
        url=SOURCE+'?'+urllib.parse.urlencode(params)
        data=json.loads((cache/('on-wells-'+name+'.json')).read_bytes()) if cache else json.load(urllib.request.urlopen(url,timeout=60))
        if 'error' in data or not isinstance(data.get('features'),list):raise ValueError('Ontario source did not return features: '+name)
        records = [r['attributes'] for r in data['features']]
        ids = [str(r['WELL_ID']) for r in records]
        if (len(records) > config['ontario_candidate_limit']
                or any(r['GEOGRAPHIC_TOWNSHIP_NAME'].strip() != name for r in records)
                or ids != sorted(set(ids)) or seen.intersection(ids)):
            raise ValueError('Unexpected township, duplicate or unordered Ontario well IDs: ' + name)
        seen.update(ids)
        normalized = normalize(records)
        if [r['log']['id'] if 'log' in r else r['rejected'] for r in normalized] != ids:
            raise ValueError('Ontario normalization changed the candidate IDs: ' + name)
        valid = [r['log'] for r in normalized if 'log' in r]
        rejected.extend({'township':name,**r}for r in normalized if 'rejected'in r)
        if len(valid)<2:raise ValueError('Too few comparable intervals for '+name)
        selected=valid[:config['ontario_logs_per_township']];logs.extend(selected)
        coverage.append({'township':name,'query_url':url,'candidates':len(normalized),'selected':len(selected),'selected_ids':[r['id'] for r in selected],'more_candidates':bool(data.get('exceededTransferLimit'))})
    status={'checked_at':datetime.now(timezone.utc).isoformat(),'count':len(logs),'coverage':coverage,'rejected':rejected,'source':'https://data.ontario.ca/dataset/well-records','licence':'Open Government Licence – Ontario','edition':'Live map-service capture; individual drilling dates are historical. A map-service edition date is not supplied.'}
    verify(logs, status)
    return logs,status


def verify(logs, status):
    # The main refresh sorts all provinces together. Reconcile the actual
    # Ontario subset by identity and township rather than collection order.
    wells = [(r['place'], r['id']) for r in logs if r['province'] == 'ON']
    selected = [(c['township'], key) for c in status['coverage'] for key in c['selected_ids']]
    rejected = {r['rejected'] for r in status['rejected']}
    if (not wells or len(wells) != status['count'] or sorted(wells) != sorted(selected)
            or len({key for _, key in wells}) != len(wells)
            or any(key in rejected for _, key in wells)
            or any(c['selected'] != len(c['selected_ids']) for c in status['coverage'])):
        raise ValueError('Ontario well IDs differ from the selected township records')


if __name__=='__main__':
    import argparse
    p=argparse.ArgumentParser();p.add_argument('--source-cache',type=Path);args=p.parse_args()
    logs,status=collect(json.loads((ROOT/'web/config.json').read_text()),args.source_cache)
    previous=json.loads((ROOT/'web/data/logs.json').read_text());previous=[r for r in previous if r['province']!='ON'];previous.extend(logs)
    previous.sort(key=lambda r:(r['province'],r['place'],r['id']))
    dest = ROOT/'web/data'
    for name, payload in [('logs', previous), ('ontario-status', status)]:
        (dest / (name + '.json')).write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n')
    old=json.loads((dest/'status.json').read_text());old.update(count=len(previous),intervals=sum(len(r['layers'])for r in previous),ontario_checked_at=status['checked_at']);(dest/'status.json').write_text(json.dumps(old,separators=(',',':'))+'\n')
    print('Added',len(logs),'Ontario logs;',len(status['rejected']),'invalid candidate logs excluded with reasons')
