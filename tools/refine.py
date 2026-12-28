from theory import *
import theory as t
t.db=json.loads((D/'book.json').read_text())
with chess.engine.SimpleEngine.popen_uci(os.environ['ENGINE']) as t.engine:
 for id in sys.argv[2:]:
  c=courses[id];t.side=c['color']=='white'
  src=json.loads((D/(id+'.json')).read_text())
  out={}
  for i,r in src.items():
   if (r.get('end') or 0)>-110:continue
   line=c['lines'][int(i)]
   cfg['search']=18
   a=extend(line,int(i))
   if a and a['end']>r['end']:out[i]=a
  (D/(id+'.refine')).write_text(json.dumps(out))
