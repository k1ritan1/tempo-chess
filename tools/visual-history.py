"""zstdcat lichess_db_standard_rated_2013-01.pgn.zst | python3 tools/visual-history.py"""
import sys, re, json
from collections import defaultdict
rows = defaultdict(lambda: [0, 0, 0, defaultdict(lambda: [0, 0, 0])])
for line in sys.stdin:
    if not line.startswith('1. '):
        continue
    tokens = re.sub(r'\{[^}]*\}|\d+\.+', ' ', line).split()
    if not tokens or tokens[-1] not in ('1-0', '1/2-1/2', '0-1'):
        continue
    idx = ('1-0', '1/2-1/2', '0-1').index(tokens.pop())
    for ply in range(min(16,len(tokens))+1):
        row=rows[' '.join(tokens[:ply])]
        row[idx]+=1
        if ply<len(tokens):
            row[3][tokens[ply]][idx]+=1
with open('js/visual/history.json','w') as f:
    json.dump({k:v for k,v in rows.items() if sum(v[:3])>=20}, f,separators=(',',':'))
print(rows[''][:3])
