"""Check the first new repertoire decision, independently of the generation search."""
from theory import *
import theory as t
with chess.engine.SimpleEngine.popen_uci(os.environ['ENGINE']) as t.engine:
 for id in sys.argv[2:]:
  c=courses[id];t.side=c['color']=='white'
  rows=json.loads(Path('js/theory/'+id+'.js').read_text().split('export default ')[1].strip().rstrip(';'))
  output={}
  for i,row in rows.items():
   if not row.get('checks'):continue
   for j,_,_ in row['checks']:
    b=board(row['moves'][:j])
    if b.turn!=t.side:continue
    m=b.parse_san(row['moves'][j])
    score,pv,d=analyse(b,18)
    actual=score if pv[0]==m else analyse(b,18,[m])[0]
    output[i]=dict(ply=j,best=b.san(pv[0]),score=score,actual=actual,depth=d)
    if score-actual>70:print(id,i,j,score,actual,flush=True)
    break
  (D/(id+'.responses')).write_text(json.dumps(output))
  print('checked',id,len(output),flush=True)
