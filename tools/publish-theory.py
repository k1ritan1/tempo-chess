"""Merge independently checked patches without reordering the source."""
from theory import *

dest=Path('js/theory')
dest.mkdir(exist_ok=True)
report=['# Встроенные курсы','', 'Длина в ходах (полуход = 0,5). Корзины по границам 8, 10, 12 и 20. Ответы перечислены в первой позиции ветвления соперника. SF18 — число финальных позиций с поиском на глубине 18. TWIC — линии с добавленными ходами по книге.','',
'|Курс|Линии|Ловушки|Мин|Среднее|Медиана|Макс|Распределение|Ответы|SF18|TWIC|Проверки ответа|',
'|---|---|---|---|---|---|---|---|---|---|---|---|']
for id in sys.argv[2:] or courses:
 c=courses[id];base=c['lines']
 def load(ext,default=None):
  f=D/(id+'.'+ext)
  return json.loads(f.read_text()) if f.exists() else default
 patches=load('json')
 assert len(patches)==len(base),id
 patches.update(load('refine',{}))
 old=load('legacy',{})
 assert len(old)==sum(bool(l.get('trap')) for l in base),id
 patches.update(old)
 for i,details in load('defenses',{}).items():patches[i].update(details)
 rows=[dict(l,**patches[str(i)]) for i,l in enumerate(base)]
 def signature(l):return ' '.join(map(clean,l['moves']))
 known=set(map(signature,rows))
 assert len(known)==len(rows),id
 for row in load('branches',[])+[load('trap'),load('combo')]:
  if not row or signature(row) in known:continue
  known.add(signature(row));rows.append(row)
 checks=load('responses',{})
 for i,replacement in load('corrections',{}).items():
  rows[int(i)].update(replacement)
  checks[i]['replacedScore']=checks[i]['actual']
  checks[i]['actual']=checks[i]['score']
 for i,details in checks.items():rows[int(i)]['response']=details
 updates={}
 for i,r in enumerate(rows):
  b=board(r['moves'],r.get('fen'))
  if i<len(base):assert r['moves'][:len(base[i]['moves'])]==base[i]['moves']
  if b.is_checkmate() and not r.get('trap'):
   assert b.turn!=(c['color']=='white')
   r.update(trap=True,mate=True)
  if r.get('trap'):
   assert b.is_checkmate() and b.turn!=(c['color']=='white') if r['mate'] else material(b,c['color']=='white')==r['net']>=2 and not b.is_check(),(id,i)
  if i<len(base) and r==base[i]:continue
  updates[i]={k:v for k,v in r.items() if k!='name'}
 (dest/(id+'.js')).write_text('export default '+json.dumps(updates,ensure_ascii=False,indent=1)+';\n')
 n=[len(l['moves'])/2 for l in rows]
 for j in range(int(c['color']=='white'),int(max(n)*2),2):
  hits=Counter(clean(l['moves'][j]) for l in rows if len(l['moves'])>j)
  if len(hits)>1:break
 buckets=Counter(sum(x>=k for k in (8,10,12,20)) for x in n)
 stats=[id,f'{len(base)} → {len(rows)}',f"{len(old)} → {sum(bool(r.get('trap')) for r in rows)}",min(n),round(statistics.mean(n),2),statistics.median(n),max(n),'/'.join(str(buckets[k]) for k in range(5)),', '.join(hits),sum(r.get('depth')==18 for r in rows),sum(bool(r.get('book') or r.get('visits')) for r in rows),len(checks)]
 report.append('|'+ '|'.join(map(str,stats))+'|')
 print(id,len(rows))
report.extend(['','Исходные последовательности взяты из встроенных курсов Tempo и OpenReps. Использованы [TWIC 1600–1609](https://theweekinchess.com/twic) и Stockfish 19. Для частот отдельно используются [рейтинговые партии Lichess](https://database.lichess.org/). Перечень ответов описывает ветви курса, а не долю всей теории.',
 '',
 'Для обычных продолжений генератор сравнивал ходы на глубине 12. Последняя колонка показывает число первых новых решений игрока, перепроверенных с целью глубины 18. Конкретные оценки и достигнутые глубины есть в файлах js/theory. Для старых ловушек выявлялся критический выбор соперника, для новых отдельно проверялся защитный вариант. Мат проверяется по правилам шахмат, материальный результат по балансу в конце линии. Показан один разбор после ошибки, он не доказывает единственность ответов.',
 '',
 'Валидатор проверяет номера, исходные префиксы, SAN, PGN, переходы между позициями, мат и баланс материала. Браузерные тесты проверяют загрузку каждого курса, FSRS, вложенность уровней и экспорт самой длинной линии. Отдельные игровые сценарии и синхронизация проверяются на контрольных примерах.'])
Path('COURSES.md').write_text('\n'.join(report)+'\n')
