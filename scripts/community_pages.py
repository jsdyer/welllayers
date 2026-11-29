"""Evidence pages describe the selected logs, never an area's entire aquifer."""
from html import escape as h
from pathlib import Path
from collections import Counter
from urllib.parse import urlencode
import json,re,csv,io,unicodedata

def slug(text):return re.sub('[^a-z0-9]+','-',unicodedata.normalize('NFKD',text).encode('ascii','ignore').decode().lower()).strip('-')
def generate(stage,tool):
    records=json.loads((stage/'data/logs.json').read_text());status=json.loads((stage/'data/status.json').read_text());on=json.loads((stage/'data/ontario-status.json').read_text())
    groups={}
    for r in records:groups.setdefault((r['province'],r['place']),[]).append(r)
    links=[];urls=['https://coolcode.ca'+tool['url']]
    for (province,place),rows in sorted(groups.items()):
        route=slug(province+'-'+place);folder=stage/'communities'/route;folder.mkdir(parents=True)
        title='Recorded well layers in '+place+', '+province
        extent=[max(layer[1]for layer in r['layers'])*0.3048 for r in rows];dates=sorted(r['drilled']for r in rows if r.get('drilled'))
        source={'ON':'https://data.ontario.ca/dataset/well-records','BC':'https://apps.nrs.gov.bc.ca/gwells/','NS':'https://novascotia.ca/nse/groundwater/welldatabase.asp'}[province]
        checked=on['checked_at'] if province=='ON' else status['retrieved'];edition=on['edition'] if province=='ON' else ('2020 public database'if province=='NS'else'GWELLS record capture')
        materials=Counter(layer[2]for r in rows for layer in r['layers']);top=materials.most_common(8)
        body='<h1>'+h(title)+'</h1><p>'+str(len(rows))+' sampled well logs contain '+str(sum(len(r['layers'])for r in rows))+' recorded intervals. The deepest logged boundaries in this selection range from '+f'{min(extent):.2f}'+' to '+f'{max(extent):.2f}'+' metres below each well’s ground surface.</p><p class="notice">These are selected historical drilling records, not a census or geological survey. They do not establish water quality, groundwater availability, safe drilling depth or a continuous formation between wells.</p>'
        if dates:body+='<p>Recorded drilling completion dates in this selection: '+h(dates[0])+' to '+h(dates[-1])+'.</p>'
        body+='<h2>Descriptions in these logs</h2><ul>'+''.join('<li>'+h(label)+' · '+str(count)+' intervals</li>'for label,count in top)+'</ul><p>Counts refer to source intervals, not thickness, number of aquifers or proportions of local geology. Ontario abbreviations are retained as published.</p><h2>Inspect the source intervals</h2><p><a href="layers.csv">Download all sampled layers as CSV</a></p><div class="community-records">'
        for r in rows:
            query=urlencode({'left':r['province']+'-'+r['id'],'units':'m','depth':'20'})
            body+='<article><h3>Well '+h(r['id'])+'</h3><p>'+h(r.get('drilled')or'Drilling date not included in this capture')+'</p><ul>'+''.join('<li>'+f'{a*0.3048:.2f}'+'–'+f'{b*0.3048:.2f}'+' m: '+h(text)+'</li>' for a,b,text,*_ in r['layers'][:8])+'</ul>'
            if len(r['layers'])>8:body+='<p>First eight intervals shown; open the comparison or CSV for all '+str(len(r['layers']))+'.</p>'
            body+='<a href="../../?'+h(query)+'#depth-probe">Read this well at 20 metres</a></article>'
        body+='</div><h2>Source and collection</h2><p>'+h(edition)+' · Retrieved '+h(checked)+'.</p><p><a href="'+source+'">Official source and original records</a></p><p><a href="../../">Compare sampled wells</a> · <a href="https://coolcode.ca/waternotice/">Water Notice</a> · <a href="https://coolcode.ca/field-notes/provincial-records-without-false-equivalence/">Reading provincial records</a></p>'
        url='https://coolcode.ca'+tool['url']+'communities/'+route+'/'
        page='<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+h(title)+' · Well Layers</title><meta name="description" content="'+h(str(len(rows))+' selected historical well logs in '+place+'. Recorded depths, drilling intervals, source dates and CSV data.',quote=True)+'"><link rel="canonical" href="'+url+'"><link rel="stylesheet" href="../../style.css"><script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head><body data-tool-id="'+tool['id']+'"><main class="inner"><p><a href="../../">Well Layers</a> · <a href="https://coolcode.ca/">CoolCode</a></p><p>No account · No ads · <a href="/about/#our-commitments">How CoolCode works</a></p>'+body+'</main></body></html>'
        (folder/'index.html').write_text(page);urls.append(url);links.append('<li><a href="./communities/'+route+'/">'+h(place+', '+province)+'</a> · '+str(len(rows))+' sampled logs</li>')
        output=io.StringIO();writer=csv.writer(output);writer.writerow(['province','community','well_id','drilling_date','from_ft','to_ft','from_m','to_m','source_description','source_note','retrieved','source_url'])
        for r in rows:
            for a,b,text,*note in r['layers']:
                values=[province,place,r['id'],r.get('drilled',''),a,b,a*0.3048,b*0.3048,text,'; '.join(note),checked,source]
                writer.writerow(["'"+str(v) if re.match(r'^\s*[=+@-]',str(v))else v for v in values])
        (folder/'layers.csv').write_text('\ufeff'+output.getvalue())
    main=stage/'index.html';main.write_text(main.read_text().replace('<!-- community-guides -->','<ul class="guide-list">'+''.join(links)+'</ul>').replace('<!-- source-dates -->',h('BC and NS captured '+status['retrieved']+'; NS source archive 2020. Ontario captured '+on['checked_at']+'. Ontario candidate logs excluded for invalid intervals: '+str(len(on['rejected']))+'.')))
    (stage/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join('<url><loc>'+h(u)+'</loc></url>'for u in urls)+'</urlset>')
