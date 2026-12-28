from theory import *
import theory as t
with chess.engine.SimpleEngine.popen_uci(os.environ['ENGINE']) as t.engine:
 for id,c in courses.items():
  if sys.argv[2:] and id not in sys.argv[2:]:continue
  t.side=c['color']=='white'
  output={}
  for i,line in enumerate(c['lines']):
   if not line.get('trap'):continue
   moves=line['moves'][:];b=board(moves)
   while not b.is_game_over():
    score,pv,depth=analyse(b,16)
    if score<155:break
    if material(b,t.side)>=2 and not b.is_check() and not b.is_capture(pv[0]) and not b.gives_check(pv[0]) and score<9000:break
    if b.is_repetition(2):break
    moves.append(b.san(pv[0]));b.push(pv[0])
   mate=b.is_checkmate() and b.turn!=t.side
   net=material(b,t.side)
   valid=mate or (not b.is_game_over() and net>=2 and not b.is_check() and analyse(b,22)[0]>=175)
   output[i]=dict(moves=moves if valid else line['moves'],trap=valid,net=net,mate=mate)
  if output:
   print(id,sum(x['trap'] for x in output.values()),len(output),flush=True)
   (D/(id+'.legacy')).write_text(json.dumps(output))
