import theory as t
from theory import board,material,courses,D,chess,json,os,clean,Counter
def solve(b,side,minimum):
 start=b.copy()
 for _ in range(50): # reject uncertain candidates, never publish a cut-off
  if b.is_checkmate():return b.turn!=side
  if b.is_game_over() or b.is_repetition(2):return False
  score,pv,d=t.analyse(b,15)
  if score<200:return False
  if material(b,side)>=minimum and not b.is_check() and not b.is_capture(pv[0]) and not b.gives_check(pv[0]) and score<9000:
   return t.analyse(b,22)[0]>=200
  b.push(pv[0])
 return False
def find(c,combo=False):
 side=t.side
 seen=set()
 for i in range(6,18):
  for line in c['lines']:
   if len(line['moves'])<=i or line.get('trap'):continue
   b=board(line['moves'][:i])
   if b.turn==side or b.is_check() or b.fen() in seen:continue
   seen.add(b.fen())
   if abs(material(b,side))>1:continue
   hits=db.get(' '.join(map(clean,line['moves'][:i])),{})
   for mv in sorted(b.legal_moves,key=lambda m:-hits.get(clean(b.san(m)),0)):
    san=b.san(mv)
    if not (hits.get(clean(san)) or b.is_capture(mv) or san in ('O-O','Nf6','Nc6','Bc5','Bc4','d4','d5','e5','e4')):continue
    if b.gives_check(mv):continue
    a=b.copy();a.push(mv)
    score,pv,_=t.analyse(a,8)
    if score<240 or not pv:continue
    if combo and (pv[0].to_square==mv.to_square or (a.is_capture(pv[0]) and len(pv)<3)):continue
    score,pv,_=t.analyse(a,22)
    if score<230 or len(pv)<1:continue
    prior,defense,_=t.analyse(b,22)
    if abs(prior)>(105 if combo else 90):continue
    key=a.san(pv[0]);a.push(pv[0])
    if not solve(a,side,2 if combo else 3):continue
    path=board([]).variation_san(a.move_stack)
    g=board([]);moves=[]
    for m in a.move_stack:moves.append(g.san(m));g.push(m)
    if any(list(map(clean,l['moves']))==list(map(clean,moves)) for l in c['lines']):continue
    return dict(moves=moves,trap=True,error=i,key=key,defense=b.variation_san(defense[:4]),net=material(a,side),mate=a.is_checkmate(),hits=hits.get(clean(san),0),depth=22)
db=json.loads((D/'book.json').read_text())
with chess.engine.SimpleEngine.popen_uci(os.environ['ENGINE']) as t.engine:
 for id in t.sys.argv[2:]:
  c=courses[id];t.side=c['color']=='white'
  for combo in (False,True) if id in t.cfg['extra'] else (False,):
   row=find(c,combo)
   (D/(id+('.combo' if combo else '.trap'))).write_text(json.dumps(row))
