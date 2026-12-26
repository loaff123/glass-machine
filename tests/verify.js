const assert=require('node:assert/strict'),fs=require('node:fs');
const p=compile(level()),keys=tape(),A=new Run(p,keys),other=compile(level(49)),edge=new Run(other,keys);
assert.equal(A.status,2);assert.equal(edge.status,1);assert.equal(A.speed,edge.speed);
assert.equal(A.speed,49);assert.equal(p.rom.filter((v,i)=>v!==other.rom[i]).length,1);
assert.ok(p.map.every((m,pc)=>p.byLine[m.line].includes(pc)));
assert.ok(same(assemble(p.map.map((_,i)=>dis(p.rom,i)).join('\n')),p.rom));
assert.throws(()=>compile('i16 a = 1\n  a = wrong'),/2:7 /);
assert.throws(()=>compile('i16 a = 65536'),/1:9 /);
assert.throws(()=>assemble('JMP r0 r0 nowhere'),/1:1/);
assert.throws(()=>runFrame(machine(),encode('JMP'),0),/budget/);
let seed=4639;function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed}
let time=performance.now(),scan=search(p,keys,A.touch,A.status),searchMs=performance.now()-time;
const hard=new Run(p,tape(110)),failure=search(p,hard.keys,hard.touch,hard.status);
assert.equal(failure.found.length,0);assert.equal(scan.tested.length,61);
for(let v of scan.tested){
 let t=keys.slice();t[v.index]^=1;
 let r=machine();while(!r.m[p.vars.status]&&r.frame<160)runFrame(r,p.rom,t[r.frame]);
 assert.deepEqual([r.m[p.vars.status],r.frame-1,r.m[p.vars.speed]],[v.status,v.touch,v.speed]);
}
const flipped=keys.slice();flipped[scan.found[0].index]^=1;
const B=new Run(p,flipped);assert.equal(B.status,1);
let cmp=compare(A,B);assert.equal(cmp.input,44);assert.notEqual(cmp.state.id,cmp.flow.id);
assert.deepEqual(compare(A,A),{input:null,state:null,flow:null,display:null});
assert.equal(compare(A,edge).input,null);
const rolls=128;
for(let i=0;i<rolls;i++){
 const R=i%2?A:B, f=random()%R.length,until=f+(random()%(R.length-f)),s=R.before(f),ref=machine();
 while(ref.frame<=until)runFrame(ref,p.rom,R.keys[ref.frame]);
 while(s.frame<=until)runFrame(s,p.rom,R.keys[s.frame]);
 assert.equal(diff(s,ref),null);s.m.fill(9);s.screen.fill(0);assert.equal(diff(R.at(until),ref),null);
 while(ref.frame<R.length)runFrame(ref,p.rom,R.keys[ref.frame]);
 assert.equal(diff(ref,R.end),null);
}
// Full log produced by a separate gate-driven observer (no compiler map or Run writer cache).
let test=compile(`i16 i = 0
while i < 32 {
 put i, 2
 put i, 2
 i = i + 1
}
frame
put 1, 6
put 1, 3
frame
put 4, 2
frame
put 7, 0
frame`),r=new Run(test,[0,1,0,1],4,false),g=machine(),log=[],samples=0;
for(let f=0;f<4;f++){
 g.key=r.keys[f];
 while(g.frame===f){
  let pc=g.pc,addr=circuit(g,test.rom);
  log.push({id:g.n,pc,addr,value:g.m[addr]});
 }
 for(let i=0;i<40;i++){
  const oracle=log.slice().reverse().find(e=>e.addr===V+i),t=trace(r,f,i,0);
  assert.equal(t.writer?.id,oracle?.id);assert.equal(t.writer?.pc,oracle?.pc);
  assert.equal(t.pixel,oracle?.value??0);assert.equal(t.origin,oracle?'store':'reset');samples++;
 }
}
let idx=A.end.screen.indexOf(4),times=[],t,c,clocks;
for(let i=0;i<7;i++){
 time=performance.now();t=trace(A,A.length-1,idx%128,idx>>7);
 c=t.controls.find(v=>v.cmp.x===48&&v.cmp.y===49);
 clocks=signals(A,c.cmp);times.push(performance.now()-time);
}
assert.equal(clocks[0].after[0],1);assert.ok(t.events.some(a=>a.e.op==='IN'));
assert.equal(trace(A,A.length-1,25,26).controls.length,0);
const alt=tape(52);alt[9]^=1;alt[25]^=1;
const C=new Run(p,alt),pos=C.end.screen.indexOf(4);
assert.ok(pos>=0);const custom=trace(C,C.length-1,pos%128,pos>>7);
assert.ok(custom.controls.some(v=>v.cmp.y===C.speed&&v.cmp.x===48));
let rounds=8;time=performance.now();
for(let j=0;j<rounds;j++){let s=machine();for(let i=0;i<A.length;i++)runFrame(s,p.rom,keys[i])}
const cpuFps=rounds*A.length*1000/(performance.now()-time);
const json=(path,o)=>fs.writeFileSync('experiments/'+path,JSON.stringify(o));
fs.mkdirSync('experiments/case',{recursive:true});
fs.writeFileSync('experiments/case/cargo.gl',p.source);
fs.writeFileSync('experiments/case/rom.bin',Buffer.from(p.rom.buffer));
json('case/map.json',{map:p.map,byLine:p.byLine,vars:p.vars});
json('case/evidence.json',{isa:'GM16.1',reset:'all zero except seed=1',keys,flipped,selected:[t.x,t.y,t.f],writer:t.writer,control:c,clocks,events:t.events,cmp,scan,failure});
console.log(JSON.stringify({romWords:p.rom.length,threshold:[A.status,edge.status],rolls,samples,case:[t.x,t.y],branch:c,customSpeed:C.speed,cmp,checkedCandidates:scan.tested.length,changed:scan.found.length,failedControl:failure.tested.length,snapshotArrayBytes:A.bytes(),searchMs,traceMs:times,medianMs:times.slice().sort((a,b)=>a-b)[3],cpuFps},null,2));
