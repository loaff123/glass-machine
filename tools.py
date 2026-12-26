import hashlib,sys, pathlib, subprocess, os, zipfile
P=pathlib.Path
os.chdir(P(__file__).resolve().parent)
src=['machine','gates','micro','compiler','level','replay']
core='\n'.join(P('src/'+name+'.js').read_text() for name in src)
def test(name,mode):
 data=core+'\n'+P('tests/'+name+'.js').read_text()
 os.environ['BUILD']=hashlib.sha256(data.encode()).hexdigest()
 result=subprocess.run(['node','-', '--'+mode],input=data,text=True,capture_output=True)
 print(result.stdout,flush=True)
 if result.returncode:
  P('experiments/'+name+'-failure.txt').write_text(result.stderr)
  sys.exit(result.stderr)
 if name in ('diff','verify','review'):P('experiments/'+name+'-'+mode+'.json').write_text(result.stdout)
if __name__=='__main__':
 mode=sys.argv[1] if len(sys.argv)>1 else 'quick'
 if mode in ('full','quick'):
  for n in ('micro','compiler','diff','verify','review','replay'):test(n,mode)
 else:test(mode,'full')
