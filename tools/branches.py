from theory import *
import theory as t
t.db=db=json.loads((D/'book.json').read_text())
with chess.engine.SimpleEngine.popen_uci(os.environ['ENGINE']) as t.engine:
 for id in sys.argv[2:] or courses:
  c=courses[id];t.side=c['color']=='white'
  known=defaultdict(set)
  for line in c['lines']:
   if line.get('trap'):continue
   p=list(map(clean,line['moves']))
   for i in range(5,len(p)):
    if i%2==int(t.side):known[' '.join(p[:i])].add(p[i])
  # Keep the original move orders, but avoid adding the same position twice.
  def position(b):return ' '.join(b.fen().split()[:4])
  positions=set()
  for line in c['lines']:
   b=chess.Board(line.get('fen',chess.STARTING_FEN))
   for move in line['moves']:
    b.push_san(move)
    positions.add(position(b))
  candidates=[]
  for prefix,replies in known.items():
   moves=db.get(prefix,{})
   for m,n in moves.items():
    if m not in replies and n>=cfg['branchGames'] and n>=sum(moves.values())*cfg['branchShare']:
     candidates.append((n,prefix,m))
  rows=[]
  for n,prefix,m in sorted(candidates,reverse=True):
   b=board(prefix.split())
   path=prefix.split()+[b.san(b.parse_san(m))]
   b.push_san(m)
   if position(b) in positions:continue
   result=extend({'moves':path},0)
   if result and result['end'] is not None and result['end']>=-90:
    positions.add(position(b))
    rows.append(dict(result,visits=n,branch=len(path)))
  (D/(id+'.branches')).write_text(json.dumps(rows))
  print(id,len(rows),flush=True)
