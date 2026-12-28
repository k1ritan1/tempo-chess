"""Count exact SAN prefixes in a Lichess standard PGN stream. No player metadata is retained."""
import json
import re
import sys
from pathlib import Path

root = {}
for path in sorted(Path('js/courses').glob('*.js')):
    if path.name.startswith('my-'):
        continue
    source = path.read_text()
    if 'export default {' in source and '"lines":' in source:
        lines = [line['moves'] for line in json.loads(source.split('export default ')[1].strip().rstrip(';'))['lines']]
    else:
        lines = [line.split() for line in re.findall(r"^  '([de]4 [^']+)',", source, re.M)]
    if not lines:
        raise ValueError(path)
    patch=Path('js/theory')/path.name
    if patch.exists():
        for i,row in json.loads(patch.read_text().split('export default ')[1].strip().rstrip(';')).items():
            if int(i)<len(lines):lines[int(i)]=row['moves']
            else:lines.append(row['moves'])
    for moves in lines:
        node = root
        for move in moves:
            node = node.setdefault(move.rstrip('+#'), {})

comments = re.compile(rb'\{[^}]*\}|\d+\.+\s*|[+#!?]')
total = 0
for raw in sys.stdin.buffer:
    if not raw.startswith(b'1. ') or not raw.endswith(b'\n'):
        continue
    moves = comments.sub(b'',raw).decode('ascii','ignore').split()
    if not moves or moves[-1] not in ('1-0','0-1','1/2-1/2'):
        continue
    total += 1
    node = root
    for san in moves[:-1]:
        if san not in node:
            break
        node = node[san]
        node[None] = node.get(None,0)+1
    if total == int(sys.argv[1]):
        break

def collect(node, path):
    for san, child in node.items():
        if san and None in child:
            branch = path+[san]
            if len(branch)>=4:
                yield ' '.join(branch),child[None]
            yield from collect(child,branch)

counts = dict(collect(root,[]))
if total != int(sys.argv[1]):
    raise ValueError(total)
print('// Lichess rated standard 2026-11, first completed games. CC0.')
print('export const games = %d;' % total)
print('export const frequency = '+json.dumps(counts,indent=2)+';')
