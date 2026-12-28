"""Python 3.11, chess==1.11.2. Build append-only overlays from a local PGN collection."""
import chess,chess.engine,json,os,re,sys,statistics
from pathlib import Path
from collections import Counter,defaultdict
D=Path(sys.argv[1])
cfg=json.loads(Path('tools/theory.json').read_text())
courses={c['id']:c for c in json.loads((D/'base.json').read_text())}
def clean(s):return s.rstrip('+#')
def board(path,fen=None):
 b=chess.Board(fen or chess.STARTING_FEN)
 for m in path:b.push_san(m)
 return b

def index():
 prefixes=set()
 for c in courses.values():
  for l in c['lines']:
   p=tuple(map(clean,l['moves']))
   prefixes.update(p[:i] for i in range(3,len(p)+1))
 db=defaultdict(Counter)
 for f in sorted(D.glob('16??.pgn')):
  for raw in re.split(r'\n\s*\n',f.read_text(encoding='latin1')):
   if not raw.startswith('1.'):continue
   p=tuple(map(clean,re.sub(r'\d+\.+|\{[^}]*\}|[!?]','',raw).split()[:-1]))
   if p[:3] not in prefixes:continue
   for i in range(3,len(p)):
    if i>cfg['bookDepth'] and p[:i] not in prefixes:break
    db[' '.join(p[:i])][p[i]]+=1
 (D/'book.json').write_text(json.dumps(db))

def material(b,side):
 return sum(v*(len(b.pieces(i,side))-len(b.pieces(i,not side))) for i,v in enumerate([0,1,3,3,5,9]) if i)
def analyse(b,d,root=None):
 info=engine.analyse(b,chess.engine.Limit(depth=d),root_moves=root,game=object())
 return info['score'].pov(side).score(mate_score=10000),info.get('pv',[]),info['depth']
def extend(line,idx):
 path=line['moves'][:]; b=board(path,line.get('fen'))
 pre=list(map(clean,path)); source=[]; checks=[]
 book={} if line.get('fen') else db
 visits=sum(book.get(' '.join(pre),{}).values())
 target=2*(cfg['main'] if idx<3 or visits>=10 else cfg['regular'] if idx<15 or visits else cfg['rare'])
 if line.get('trap'):return {}
 seen=set()
 while not b.is_game_over():
  key=' '.join(b.fen().split()[:4])
  if key in seen:break
  seen.add(key)
  if not checks and len(path)>=target and not b.is_check():break
  score,pv,d=analyse(b,cfg['search'])
  if not pv:break
  mv=pv[0]
  if len(path)>=target and not b.is_check() and not b.is_capture(mv) and not b.gives_check(mv) and abs(score)<9000:break
  options=Counter(book.get(' '.join(pre),{}))
  for san,n in options.most_common():
   if n<2:break
   try:choice=b.parse_san(san)
   except ValueError:continue
   if choice!=mv:
    alt,_,_=analyse(b,cfg['search'],[choice])
    if abs(alt-score)>cfg['tolerance']:continue
   mv=choice;source.append([len(path),n]);break
  san=b.san(mv);checks.append([len(path),d,score]);path.append(san);pre.append(clean(san));b.push(mv)
 if len(path)==len(line['moves']):return {}
 end=analyse(b,cfg['verify']) if not b.is_game_over() else (None,[],0)
 return dict(moves=path,book=source,checks=checks,end=end[0],depth=end[2],forecast=b.variation_san(end[1][:4]))
def build(id):
 global side
 c=courses[id];side=c['color']=='white'
 out=D/(id+'.json')
 rows=json.loads(out.read_text()) if out.exists() else {}
 for i,l in enumerate(c['lines']):
  if str(i) in rows:continue
  rows[str(i)]=extend(l,i)
  out.write_text(json.dumps(rows))
 print(id,len(rows),flush=True)
if __name__=='__main__':
 if sys.argv[2]=='index':index();sys.exit()
 db=json.loads((D/'book.json').read_text())
 with chess.engine.SimpleEngine.popen_uci(os.environ.get('ENGINE','stockfish')) as engine:
  for id in sys.argv[2:]:build(id)
