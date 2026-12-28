"""Locate a costly opponent decision, then recheck it independently."""
import theory as t
from theory import *
with chess.engine.SimpleEngine.popen_uci(os.environ['ENGINE']) as t.engine:
 for id in sys.argv[2:]:
  t.side=courses[id]['color']=='white'
  rows=json.loads((D/(id+'.legacy')).read_text())
  initial=json.loads((D/(id+'.json')).read_text())
  extra={str(i):initial[str(i)] or r for i,r in enumerate(courses[id]['lines']) if not r.get('trap') and (initial[str(i)] or r)['moves'][-1].endswith('#')}
  rows=extra if os.getenv('ONLY_MATES') else {**rows,**extra}
  output={}
  for i,line in rows.items():
   path=line['moves'];b=board([])
   candidates=[]
   for j,san in enumerate(path):
    mv=b.parse_san(san)
    if j>=4 and j+1<len(path) and b.turn!=t.side and b.legal_moves.count()>1:
     prev,pv,_=analyse(b,9)
     if pv[0]!=mv:
      b.push(mv);after,_,_=analyse(b,9);b.pop()
      candidates.append((min(600,after)-max(-150,prev),j))
    b.push(mv)
   for _,j in sorted(candidates,reverse=True):
    b=board(path[:j])
    prev,pv,d=analyse(b,18)
    if pv[0]==b.parse_san(path[j]):continue
    defense=b.variation_san(pv[:5])
    b.push_san(path[j])
    after,best,d2=analyse(b,18)
    if after-prev<75:continue
    output[i]=dict(error=j,key=path[j+1],defense=defense,verification=min(d,d2),alternative=b.variation_san(best[:5]))
    break
  target=D/(id+'.defenses')
  if os.getenv('ONLY_MATES'):output={**json.loads(target.read_text()),**output}
  target.write_text(json.dumps(output))
  print(id,len(output),flush=True)
