"""Regenerate questionable continuations at full search depth, keeping the old line prefix."""
from theory import *
import theory as t
t.db={}
cfg['search']=18
with chess.engine.SimpleEngine.popen_uci(os.environ['ENGINE']) as t.engine:
 for id in sys.argv[2:]:
  c=courses[id];t.side=c['color']=='white'
  f=D/(id+'.responses')
  checks=json.loads(f.read_text())
  source=json.loads(Path('js/theory/'+id+'.js').read_text().split('export default ')[1].strip().rstrip(';'))
  result={}
  for i,check in checks.items():
   if check['score']-check['actual']<=70:continue
   orig=source[i]
   path=orig['moves'][:check['ply']]
   for tier in ('rare','regular','main'):cfg[tier]=max(cfg[tier],len(path)//2+1)
   a=extend({'moves':path},int(i) if int(i)<len(c['lines']) else 0)
   if not a or a['moves'][len(path)]!=check['best']:continue
   a['checks']=[item for item in orig['checks'] if item[0]<len(path)]+a['checks']
   a['book']=[item for item in orig['book'] if item[0]<len(path)]
   if 'visits' in orig:a.update(visits=orig['visits'],branch=orig['branch'])
   result[i]=a
   print(id,i,check['best'],flush=True)
  (D/(id+'.corrections')).write_text(json.dumps(result))
