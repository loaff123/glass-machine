'use strict';
const $=id=>document.getElementById(id),text=(id,s)=>$(id).textContent=s;
const workerURL=URL.createObjectURL(new Blob([$('engine').textContent,'\n',/*WORKER*/],{type:'application/javascript'}));
const tr=(en,cn)=>zh?cn:en;
let branches=[];
let zh=false,A,B,R,f=0,tab=0,T=null,control=0,clock=0,focus=null,mode=45,scan=null,lookup=null,job=null,comparison=null,running=0,live=null,held=false,selected=null,downloadURL,seq=0;
const rgb=palette.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
const ctx=$('screen').getContext('2d'),image=ctx.createImageData(W,H);
function labels(){
 document.documentElement.lang=zh?'zh-CN':'en';
 const phrases={
 lang:['简中','English'],title:['SELENE 01  /  LUNAR CARGO','塞勒涅 01  /  月面货运'],heading:['Pixel inspector','像素检查器'],
 src:['Source','源码'],cpu:['Instruction','写入指令'],logic:['Comparator','比较器'],reset:['Reset','重置'],pilot:['Fly','驾驶'],
 hint:['Click debris or terrain · Space play · ← → step · Fly then hold ↑ to burn','点碎片或地形 · 空格播放 · ← → 逐帧 · 驾驶后按住 ↑ 推进'],
 timeline:['Flight recorder','飞行记录'],legend:['Bars = thrust   /   ◆ contact   /   ⚑ first change','色条为推进  /  ◆ 触地  /  ⚑ 首次改变'],
 original:['A  Original','A  原始'],fork:['B  Modified','B  修改'],flip:['Flip selected input','翻转当前帧输入'],control:mode===45?['No-win control','无解对照']:['Default run','默认案例'],
 threshold:['Safe limit','安全阈值'],recompile:['Compile & compare','编译并比较'],romtitle:['ROM · source and disassembly','ROM · 源码与反汇编'],seek:['Go to line','定位行'],
 note:['Live GM16.1 · seed 1 · Q6 speed = 1/64 px per tick · digital logic','实时 GM16.1 · 种子 1 · 速度单位 1/64 像素每帧 · 数字逻辑'],
 tiny:['Single pixel','单像素'],download:['Save source','保存源码']};
 for(let [id,p] of Object.entries(phrases))text(id,tr(...p));
 $('screen').setAttribute('aria-label',tr('Inspect pixel. Use WASD and Enter','检查像素。WASD 移动，回车确认'));
 $('scrub').setAttribute('aria-label',tr('Frame','帧'));
 $('line').setAttribute('aria-label',tr('Source line','源码行'));
}
function game(p,keys,cap=160){const r=new Run(p,keys,cap);r.limit=r.end.m[p.vars.limit];return r}
function stop(){clearInterval(running);running=0}
function cancelTrace(){if(lookup)lookup.terminate();lookup=null;seq++;T=null;selected=null;text('latency','');$('mark').hidden=true}
function draw(s){
 for(let i=0;i<s.screen.length;i++){
  let c=rgb[s.screen[i]&15];image.data[4*i]=c[0];image.data[4*i+1]=c[1];image.data[4*i+2]=c[2];image.data[4*i+3]=255;
 }
 ctx.putImageData(image,0,0);
 const v=R.p.vars,k=s.m[v.status];
 text('status',k===2?tr('✕  CRASH','✕  坠毁'):k===1?tr('✓  LANDED','✓  着陆'):tr('IN FLIGHT','飞行中'));
 $('status').className=k===2?'hot':'mint';
 $('history').setAttribute('aria-label',tr('Previous forks','历史分叉'));
 text('counter',(live?'B':R===A?'A':'B')+'  /  F'+String(f).padStart(3,'0'));
 text('speed',tr('Speed ','速度 ')+signed(s.m[v.speed])+' Q6');
 text('fuel',tr('Fuel ','燃料 ')+s.m[v.fuel]+'/21');
 text('play',running?tr('Pause','暂停'):tr('Play','播放'));text('pilot',live?tr('Burn ↑','推进 ↑'):tr('Fly','驾驶'));
 $('scrub').max=live?159:R.length-1;$('scrub').value=f;
}
function track(id,r,color){
 let c=$(id).getContext('2d'),count=Math.max(A.length,B?.length||0),unit=1024/count;
 c.fillStyle='#222d3e';c.fillRect(0,0,1024,26);
 if(!r)return;
 for(let i=0;i<r.length;i++){
  c.fillStyle=r.keys[i]?color:'#3f4f66';c.fillRect(i*unit,r.keys[i]?4:12,unit-1,r.keys[i]?18:3);
 }
 if(comparison?.input!=null){c.fillStyle='#fff';c.fillRect(comparison.input*unit,0,3,26);c.fillRect(comparison.input*unit,0,13,5)}
 if(r.touch!=null){c.fillStyle='#fff';let x=(r.touch+.5)*unit;c.beginPath();c.moveTo(x-8,13);c.lineTo(x,3);c.lineTo(x+8,13);c.lineTo(x,23);c.closePath();c.fill();c.strokeStyle='#0b1325';c.lineWidth=2;c.stroke()}
 if(R===r){c.strokeStyle='white';c.lineWidth=2;c.strokeRect(f*unit+1,1,unit-2,24)}
}
function timeline(){
 track('aTrack',A,'#ffb56a');track('bTrack',B,'#63ecc4');
 $('fork').disabled=!B;
 for(let [i,r] of [['original',A],['fork',B]])$(i).setAttribute('aria-pressed',String(R===r));
 let z=comparison,no=tr('none','无'),fmt=v=>v==null?no:'F'+v;
 text('diffs',z?[tr('Input ','输入 ')+fmt(z.input),tr('CPU ','状态 ')+(z.state?'#'+z.state.id+' · F'+z.state.frame:no),tr('Flow ','分支 ')+(z.flow?'#'+z.flow.id+' · F'+z.flow.frame:no),tr('Screen ','画面 ')+fmt(z.display)].join('   /   '):tr('Flip one thrust sample to create track B.','翻转一次推进输入，生成轨道 B。'));
}
function listing(line=1){
 const p=R.p,start=Math.max(1,Math.min(line||1,p.lines.length)-2);
 $('line').max=p.lines.length;$('line').value=line;
 const out=[];
 for(let l=start;l<Math.min(start+32,p.lines.length+1);l++){
  out.push((l===line?'▶ ':'  ')+l+'  '+p.lines[l-1]);
  for(let pc of p.byLine[l]||[])out.push('    '+pc+'   '+dis(p.rom,pc));
 }
 text('listing',out.join('\n'));$('listing').scrollTop=0;
}
function present(){
 draw(live?live.s:R.at(f));timeline();inspector();showSearch();
}
function switchRun(r,i=r.length-1){
 stop();live=null;cancelTrace();R=r;f=Math.min(r.length-1,Math.max(0,i));
 $('limit').value=r.limit;
 if(downloadURL)URL.revokeObjectURL(downloadURL);
 $('download').href=downloadURL=URL.createObjectURL(new Blob([r.p.source],{type:'text/plain'}));listing();
 present();
}
function change(keys,limit=A.limit,cap=160){
 const p=A.limit===limit?A.p:compile(level(limit));B=game(p,keys,cap);comparison=compare(A,B);
 branches.push({keys:keys.slice(),limit,cap});
 $('history').add(new Option('B'+branches.length+' · '+(comparison.input==null?'ROM':'F'+comparison.input)+' · '+B.speed+' Q6',branches.length-1));
 $('history').value=branches.length-1;$('history').hidden=branches.length<2;switchRun(B);
}
$('history').onchange=()=>{
 const {keys,limit,cap}=branches[+$('history').value];
 B=game(compile(level(limit)),keys,cap);comparison=compare(A,B);switchRun(B);
};
function reset(){
 branches=[];$('history').textContent='';$('history').hidden=true;
 if(job)job.terminate();job=null;scan=null;comparison=null;B=null;tab=0;
 A=game(compile(level()),tape(mode));labels();switchRun(A);
 const i=A.end.screen.indexOf(4);if(i>=0)inspect(i%W,i>>7);
}
function mark(x,y){
 selected=[x,y];$('mark').hidden=false;$('mark').style.left=(x+.5)*100/W+'%';$('mark').style.top=(y+.5)*100/H+'%';
}
function inspect(x,y){
 if(live)finishLive();
 stop();cancelTrace();mark(x,y);tab=0;clock=0;focus=null;draw(R.at(f));
 const n=seq,start=performance.now();
 lookup=new Worker(workerURL);inspector();
 lookup.onmessage=e=>{
  if(n!==seq)return;
  lookup.terminate();lookup=null;T=e.data;
  const j=T.controls.findIndex(c=>c.vars.includes('limit')&&c.vars.includes('speed'));control=j<0?Math.max(0,T.controls.length-1):j;
  text('latency',Math.round(performance.now()-start)+' ms');listing(T.line||1);inspector();
 };
 lookup.onerror=e=>{text('details',e.message);lookup.terminate();lookup=null};
 lookup.postMessage({mode:'trace',x,y,f,limit:R.limit,keys:R.keys});
}
function cone(probe){
 net.v.set(probe.raw);const root=focus??(tab===1?net.outputs.store[0]:net.outputs.stages[15]),svg=$('cone');
 let edges='',nodes='';
 function visit(w,d,k){
  let n=net.cone(w,1),x=42+(2-d)*132,y=84/(2**d)*(2*k+1);
  nodes+='<g role="button" tabindex="0" aria-label="wire '+w+'" data-w="'+w+'"><rect x="'+(x-40)+'" y="'+(y-15)+'" width="80" height="30" rx="5" fill="'+(n.v?'#166653':'#29364b')+'"/><text x="'+x+'" y="'+(y+4)+'" text-anchor="middle">'+n.gate+' '+n.v+'</text></g>';
  if(d<2)n.children.forEach((child,j)=>{
   let yy=visit(child.wire,d+1,2*k+j);
   edges+='<path d="M'+(x-92)+' '+yy+' H'+(x-64)+' V'+y+' H'+(x-40)+'" fill="none" stroke="'+(child.v?'#63ecc4':'#8191ad')+'" stroke-width="2"/>';
  });
  return y;
 }
 visit(root,0,0);svg.innerHTML=edges+nodes;
 svg.querySelectorAll('g').forEach(g=>{g.onclick=()=>{focus=+g.dataset.w;inspector()};g.onkeydown=e=>{if(e.key==='Enter')g.onclick()}});
}
function inspector(){
 $('details').textContent='';$('why').textContent='';
 ['src','cpu','logic'].forEach((s,i)=>{$(s).setAttribute('aria-pressed',String(i===tab));$(s).disabled=!T||!T.writer||i===2&&!T.controls.length});
 if(!T){
  text('pixelrow',lookup?tr('Replaying…','正在重放…'):tr('Select any pixel','任选一个像素'));
  if(R===B&&R.status&&f>=R.touch&&!lookup){
    const flips=R.keys.reduce((a,k,i)=>a+Number(k!==A.keys[i]),0);
    const msg=document.createElement('strong');
    msg.textContent=tr('Verified by replay · ','重放核实 · ')+'A '+A.speed+' → B '+R.speed+' Q6';
    $('why').append(msg);
    const description=document.createElement('p');
    description.textContent=flips+tr(' changed sample(s) · limit ',' 个输入改动 · 阈值 ')+A.limit+' → '+R.limit;
    $('why').append(description);
    const which=comparison.input==null?tr('Same inputs · new ROM','输入不变 · 新 ROM'):tr('First changed input · F','首次输入变动 · F')+comparison.input;
    text('details',which+' · '+tr('Impact ','触地 ')+R.speed+' Q6 · '+tr('Limit ','阈值 ')+R.limit+' Q6. '+tr('Select the cargo or switch to A.','可点货舱或切回 A。'));return;
  }
  text('details',tr('Select a red fragment to inspect the crash. Try the moon for a different origin.','点红色碎片查看坠毁原因，点月球查看另一种来源。'));return;
 }
 text('pixelrow','('+T.x+', '+T.y+')   VRAM 0x'+T.addr.toString(16).toUpperCase()+' → '+T.pixel+'   / F'+T.f);
 if(!T.writer){text('details',tr('Reset value · no store before this frame.','复位值 · 在本帧提交前从未写入。'));return}
 let w=T.writer,c=T.controls[control],p=R.p;
 function el(tag,str,parent='details'){let n=document.createElement(tag);n.textContent=str;$(parent).append(n);return n}
 el('p',tr('Last write ','最后写入 ')+'#'+w.id+'  ·  PC '+w.pc+'  ·  F'+w.frame).className='mono amber';
 if(tab===0){
  el('pre','L'+T.line+'  '+p.lines[T.line-1].trim()+'\n'+dis(p.rom,w.pc));
  el('p',tr('Stored value from ','数值来自 ')+T.data.filter(e=>e.a===w.a).map(e=>'#'+e.id+' '+e.op+' → '+e.value).join(' '));
  el('small',tr('Input samples in dependency graph · ','依赖图中的输入数 · ')+new Set(T.samples).size);
 }else if(tab===1){
  el('pre','L'+T.line+'  '+p.lines[T.line-1].trim()+'\n'+[w.pc-2,w.pc-1,w.pc,w.pc+1].filter(i=>i>=0&&i<p.map.length).map(i=>(i===w.pc?'▶ ':'  ')+i+' '+dis(p.rom,i)).join('\n')+'\nR'+w.a+' = '+w.x+'    R'+w.b+' = '+w.y+'    K = '+w.k);
  el('small',tr('STORE ENABLE · line ','存储写使能 · 行 ')+T.line);
  let g=document.createElementNS('http://www.w3.org/2000/svg','svg');g.id='cone';g.setAttribute('viewBox','0 0 348 168');$('details').append(g);cone(T.storeProbe);
 }else if(c){
  let q=c.clocks[clock];
  const btn=el('button','#'+q.id+'  '+dis(p.rom,q.pc)+'  ⇄');btn.id='clock';btn.onclick=()=>{clock^=1;focus=null;inspector()};
  el('pre','A '+bits(q.x)+'  '+signed(q.x)+'\nB '+bits(q.y)+'  '+signed(q.y)+'\nLT '+q.before[0]+' → '+q.after[0]+'   EQ '+q.before[1]+' → '+q.after[1]+'   ALU < '+q.comb[0]);
  let svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.id='cone';svg.setAttribute('viewBox','0 0 348 168');$('details').append(svg);cone(q);
  const regs=el('details','');const summary=document.createElement('summary');summary.textContent=tr('Register bits after commit','写回后的寄存器位');regs.append(summary);
  const code=document.createElement('pre');code.textContent=q.r.map((v,i)=>'R'+i+' '+v).join('\n');regs.append(code);
  let b=el('button',tr('LT root · select a gate to expand','LT 根节点 · 点门展开'));b.onclick=()=>{focus=null;inspector()};listing(c.line);
 }
 if(!c){el('p',tr('Unconditional store. No controlling branch.','无条件写入，没有控制分支。'),'why');return}
 el('small',tr('CONTROL DEPENDENCY','控制依赖'),'why');
 let select=el('select','','why');select.style.width='100%';select.setAttribute('aria-label',tr('Branch','分支'));
 T.controls.forEach((v,i)=>select.add(new Option('L'+v.line+'  '+v.code.trim(),i)));select.value=control;
 select.onchange=()=>{control=+select.value;focus=null;clock=0;inspector()};
 const symbol=c.branch.op==='BEQ'?'=':'<';
 el('p',signed(c.cmp.x)+' '+symbol+' '+signed(c.cmp.y)+'  →  '+(c.branch.taken?tr('true','真'):tr('false','假')),'why').id='result';
 if(c.vars.includes('limit')&&c.vars.includes('speed'))el('p',tr('Impact speed '+signed(c.cmp.y)+' Q6 · safe at '+signed(c.cmp.x)+' Q6 or below','触地速度 '+signed(c.cmp.y)+' Q6 · 不超过 '+signed(c.cmp.x)+' Q6 可着陆'),'why');
 el('p','#'+c.cmp.id+' CMP  →  #'+c.branch.id+' '+c.branch.op,'why').className='mono';
}
function showSearch(){
 $('search').textContent='';text('go',job?tr('Cancel search','取消搜索'):tr('What if I fired earlier?  ↗','如果早一点点火呢？  ↗'));
 if(!scan)return;
 const line=document.createElement('p');$('search').append(line);
 line.textContent='A  ·  F'+scan.first+'–'+scan.last+'  ·  '+scan.found.length+'/'+scan.tested.length+tr(' changed',' 改变结局');
 if(!scan.found.length){line.textContent+=tr('. Every single flip still crashes. Lowest impact ', '。每次单独翻转依然坠毁，最低触地速度 ')+Math.min(...scan.tested.map(a=>a.speed))+' Q6';return}
 let sel=document.createElement('select');sel.id='choices';sel.setAttribute('aria-label',tr('Changed outcomes','改变结局的候选'));
 for(let v of scan.found)sel.add(new Option('F'+v.index+'  '+A.keys[v.index]+' → '+(A.keys[v.index]^1)+'   ·   '+v.speed+' Q6',v.index));
 if(comparison?.input!=null&&scan.found.some(v=>v.index===comparison.input))sel.value=comparison.input;
 let apply=document.createElement('button');apply.id='apply';apply.textContent=tr('Replay B','重放 B');apply.onclick=()=>{let k=A.keys.slice();k[+sel.value]^=1;change(k)};
 $('search').append(sel,apply);
}
$('go').onclick=()=>{
 if(job){job.terminate();job=null;showSearch();return}
 if(live)finishLive();stop();job=new Worker(workerURL);showSearch();
 job.onmessage=e=>{scan=e.data;job.terminate();job=null;showSearch();if(scan.found.length)$('apply').click()};
 job.onerror=e=>{job.terminate();job=null;showSearch();text('search',e.message)};
 job.postMessage({mode:'search',limit:A.limit,keys:A.keys,touch:A.touch,status:A.status});
};
$('screen').onclick=e=>{
 let b=$('screen').getBoundingClientRect();inspect(Math.max(0,Math.min(127,Math.floor((e.clientX-b.left)*128/b.width))),Math.max(0,Math.min(95,Math.floor((e.clientY-b.top)*96/b.height))));
};
$('lang').onclick=()=>{zh=!zh;labels();present()};
$('reset').onclick=()=>{mode=45;reset()};
$('control').onclick=()=>{mode=mode===45?110:45;reset()};
$('original').onclick=()=>switchRun(A);$('fork').onclick=()=>{if(B)switchRun(B)};
$('flip').onclick=()=>{if(live)finishLive();let k=R.keys.slice();k[f]^=1;change(k,R.limit)};
$('recompile').onclick=()=>{if($('limit').reportValidity())change(A.keys.slice(),+$('limit').value)};
$('seek').onclick=()=>listing(Math.max(1,Math.floor(+$('line').value)));
for(let [i,id] of ['src','cpu','logic'].entries())$(id).onclick=()=>{tab=i;focus=null;inspector();listing(tab===2?T.controls[control].line:T.line)};
for(let [id,fn] of [['aTrack',()=>A],['bTrack',()=>B]])$(id).onclick=e=>{
 const r=fn();if(!r)return;const b=$(id).getBoundingClientRect();switchRun(r,Math.floor((e.clientX-b.left)/b.width*Math.max(A.length,B?.length||0)));
};
function move(to){if(live)finishLive();stop();cancelTrace();f=Math.min(R.length-1,Math.max(0,to));present()}
$('scrub').oninput=()=>move(+$('scrub').value);$('back').onclick=()=>move(f-1);$('next').onclick=()=>move(f+1);
function finishLive(){
 if(!live)return;stop();let {keys,s}=live;live=null;change(keys,A.limit,Math.max(1,s.frame));
}
let playback=null;
function tick(){
 if(!running)return;
 if(live){
  let {s,keys}=live;f=s.frame;keys[f]=+held;runFrame(s,R.p.rom,keys[f]);draw(s);
  if(s.m[R.p.vars.status]||s.frame>=160)finishLive();
 }else{
  if(f<R.length-1){f++;runFrame(playback,R.p.rom,R.keys[f]||0)}
  if(f>=R.length-1)stop();
  draw(playback);timeline();
 }
}
$('play').onclick=()=>{
 if(live){finishLive();return}
 if(running){stop();draw(R.at(f));return}
 cancelTrace();if(f===R.length-1)f=0;playback=R.at(f);running=setInterval(tick,1000/30);present();
};
$('pilot').onpointerdown=e=>{if(live){held=true;e.target.setPointerCapture(e.pointerId)}};
$('pilot').onpointerup=$('pilot').onpointercancel=()=>{held=false};
$('pilot').onclick=()=>{if(live)return;switchRun(A,0);live={s:machine(),keys:Array(160).fill(0)};running=setInterval(tick,1000/30);tick()};
window.addEventListener('keydown',e=>{
 if(/INPUT|SELECT/.test(e.target.tagName))return;
 if(e.key==='ArrowUp'){held=true;e.preventDefault()}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(f+(e.key==='ArrowRight'?1:-1))}
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();$('play').click()}
 if(e.target===$('screen')){
  let [x,y]=selected||[64,48];
  if('wasd'.includes(e.key))mark(Math.min(127,Math.max(0,x+(e.key==='d')-(e.key==='a'))),Math.min(95,Math.max(0,y+(e.key==='s')-(e.key==='w'))));
  if(e.key==='Enter')inspect(x,y);
 }
});
window.addEventListener('keyup',e=>{if(e.key==='ArrowUp')held=false});window.addEventListener('blur',()=>held=false);
reset();
