from tools import core,P,zipfile
import json
def build():
 root=P('dist/glass-machine');root.mkdir(exist_ok=True,parents=True)
 ui=P('src/ui.js').read_text().replace('/*WORKER*/',json.dumps(P('src/worker.js').read_text()))
 page=P('src/page.html').read_text().replace('/*CORE*/',core).replace('/*UI*/',ui)
 (root/'index.html').write_text(page)
 micro=P('src/micro.html').read_text()
 for name in ('machine','gates','micro'):
  micro=micro.replace(f'<script src="{name}.js"></script>','<script>'+P('src/'+name+'.js').read_text()+'</script>')
 (root/'micro.html').write_text(micro)
 (root/'NOTICE.txt').write_text('Glass Machine • Original code and pixel designs. No third-party code, fonts or media bundled. All rights reserved.\n')
 (root/'.nojekyll').write_text('')
 with zipfile.ZipFile('dist/GlassMachine-Preview.zip','w',compression=zipfile.ZIP_DEFLATED) as z:
  for name in ('index.html','micro.html','NOTICE.txt','.nojekyll'):z.writestr(zipfile.ZipInfo(name,(2026,12,26,0,0,0)),(root/name).read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
if __name__=='__main__':build()
