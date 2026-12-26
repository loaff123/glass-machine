const fs=require('node:fs'),assert=require('node:assert/strict');
let seed=+process.env.SEED||337139,initial=seed;
const rand=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
const N=process.argv.includes('--full')?1000000:12000,counts=Object.fromEntries(OPS.map(op=>[op,0])),branch={BLT:[0,0],BEQ:[0,0]};
let legal=0,fullChecks=0,gameCount=0;
function batch(rom,a,n,game=false){
 let b=snap(a);
 for(let i=0;i<n;i++){
  let pc=a.pc,op=OPS[rom[2*pc]>>12];
  if(a.pc>=rom.length/2)throw Error('bad vector');
  if(!game)a.key=b.key=(rand()>>>16)&1;
  if(game)a.key=b.key=+(a.frame>=45&&a.frame<66);
  const full=i%1024===0||i===n-1||op==='FRAME';
  if(full)fullChecks++;
  try{checked(a,b,rom,false,false,full)}catch(e){
   fs.writeFileSync('experiments/divergence.json',JSON.stringify({seed:initial,rom:[...rom],pc,i,error:String(e),replay:'SEED='+initial+' python3 tools.py full'}));
   throw e;
  }
  if(game)gameCount++;else{counts[op]++;legal++}
  if(branch[op])branch[op][op==='BLT'?a.lt:a.eq]++;
 }
 assert.equal(diff(a,b),null);
}
const begin=performance.now();
const boundaries=[0,1,32767,32768,65534,65535,16,15,0x8001];
for(let x of boundaries)for(let y of boundaries){
 const a=machine();a.r[0]=x;a.r[1]=y;
 batch([...encode('CMP',0,1),...encode('BLT',0,0,2),...encode('BEQ',0,0,3),...encode('ST',0,1,0),...encode('LD',2,1,0),...encode('ST',0,1,1),...encode('SHL',0,1),...encode('SHR',2,1)],a,8);
 assert.equal(a.lt,+(signed(x)<signed(y)));assert.equal(a.eq,+(x===y));assert.equal(a.m[(y+1)&65535],x);
}
for(let rom of [[63,0],[]])for(let fn of [step,circuit])assert.throws(()=>fn(machine(),rom),/trap/);
let top=new Uint16Array(131072);top.set(encode('LI',2,0,123),131070);
let dirty=machine();dirty.pc=65535;batch(top,dirty,1);
assert.equal(dirty.pc,0);assert.equal(dirty.r[2],123);
dirty.m.fill(44);dirty.screen.fill(2);dirty.frame=dirty.cursor=9;dirty.lt=dirty.eq=1;dirty.seed=999;
const twin=snap(dirty);resetFast(dirty);resetCircuit(twin);assert.equal(diff(dirty,twin),null);assert.equal(diff(twin,machine()),null);

let mutated='';
try{checked(machine(),machine(),encode('CMP'),false,true)}catch(e){mutated=e.message}
assert.match(mutated,/lt/);
const checkpoint='experiments/current-shard.json';
let carried=0;
if(N===1000000&&process.env.RESUME==='1'&&fs.existsSync(checkpoint)){
 const saved=JSON.parse(fs.readFileSync(checkpoint));
 assert.equal(saved.build,process.env.BUILD);assert.equal(saved.initial,initial);
 ({seed,legal,fullChecks,carried}=saved);Object.assign(counts,saved.counts);Object.assign(branch,saved.branch);
}
while(legal<N){
 let code=[];
 for(let j=0;j<4095;j++){
  let o=rand()>>>16; o=o%503===0?15:o%15;
  const k=o>=11&&o<=13?Math.min(j+1+(rand()>>>28),4095):rand()>>>16;
  code.push(...encode(OPS[o],rand()>>>29,rand()>>>29,k));
 }
 code.push(...encode('JMP',0,0,0));
 batch(new Uint16Array(code),machine(),Math.min(N-legal,10000));
 if(N===1000000){
  fs.writeFileSync(checkpoint+'.new',JSON.stringify({build:process.env.BUILD,initial,seed,legal,fullChecks,counts,branch,carried:carried+performance.now()-begin}));
  fs.renameSync(checkpoint+'.new',checkpoint);
 }
}
const elapsed=carried+performance.now()-begin;
const p=compile(level()),game=new Run(p,tape());
batch(p.rom,machine(),N>12000?game.end.n:3000,true);
assert.ok(Object.values(counts).every(x=>x>0)&&Object.values(branch).flat().every(x=>x>0));
const raw=machine(),loop=[...encode('ADD',1,2),...encode('CMP',1,2),...encode('JMP')];raw.r[2]=7;
let startGate=performance.now();for(let i=0;i<10000;i++)circuit(raw,loop);
const gateInstructionsPerSec=Math.round(10000000/(performance.now()-startGate));
if(N===1000000)fs.unlinkSync(checkpoint);
console.log(JSON.stringify({gateInstructionsPerSec,seed:initial,legal,counts,branch,gameCount,fullChecks,mutated,nodes:net.nodes.length,elapsed,checkedInstructionsPerSec:Math.round(N*1000/elapsed)},null,2));
