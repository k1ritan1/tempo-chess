"""Offline build. Supply TWIC archives as 1600.pgn through 1609.pgn in a fresh working directory."""
import json,os,subprocess,sys
from pathlib import Path

work=Path(sys.argv[1]).resolve()
if not all((work/f'{n}.pgn').is_file() for n in range(1600,1610)):
 raise SystemExit('Missing TWIC input')
os.environ.setdefault('ENGINE','stockfish')
def run(*args):subprocess.run(args,check=True)
def stage(script,*ids):run(sys.executable,'tools/'+script+'.py',work,*ids)
if not (work/'base.json').exists():
 run('node','tools/audit.mjs','--json',work/'base.json')
if not (work/'book.json').exists():stage('theory','index')
courses=json.loads((work/'base.json').read_text())
ids=['ponziani']+[c['id'] for c in courses if c['id']!='ponziani']
legacy=[c['id'] for c in courses if any(row.get('trap') for row in c['lines'])]
stage('theory',*ids)
stage('branches',*ids)
stage('refine',*ids)
stage('legacy',*legacy)
stage('defenses',*legacy)
stage('tactics',*ids)
stage('publish-theory')
stage('check-replies',*ids)
stage('correct',*ids)
stage('publish-theory')
run('node','tools/validate.mjs')
run('npm','test')
