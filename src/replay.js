function same(a,b){return a.length===b.length&&a.every((x,i)=>x===b[i])}
function diff(a,b,full=true){
 for(let n of ['pc','eq','lt','key','frame','seed','cursor','n'])if(a[n]!==b[n])return n;
 if(!same(a.r,b.r))return 'registers';
 if(full){if(!same(a.m,b.m))return 'RAM';if(!same(a.screen,b.screen))return 'display'}
 return null;
}
function checked(a,b,rom,probe=false,mutate=false,full=false){
 const pc=a.pc,w=step(a,rom),result=circuit(b,rom,probe,mutate),u=probe?result.store:result;
 const fault=w!==u||w>=0&&a.m[w]!==b.m[w]?'store':diff(a,b,full||rom[pc*2]>>>12===15);
 if(fault)throw Error('retirement '+a.n+' PC '+pc+' '+fault);
 return result;
}
class Run {
 constructor(p,keys,cap=160,game=true){
  this.p=p;this.keys=keys.slice();this.checkpoints=[];this.writes=new Map();this.touch=null;this.status=0;
  const s=machine();
  for(let f=0;f<cap;f++){
   if(f%8===0)this.checkpoints.push(snap(s));
   runFrame(s,p.rom,keys[f]||0,e=>{
    if(e.op==='ST'&&e.addr>=V&&e.addr<END){
     let ar=this.writes.get(e.addr);if(!ar)this.writes.set(e.addr,ar=[]);
     if(ar.at(-1)?.frame===f)ar.pop();ar.push({frame:f,id:e.id});
    }
   });
   if(game&&this.touch===null&&s.m[p.vars.status]){
    this.touch=f;this.status=s.m[p.vars.status];this.speed=signed(s.m[p.vars.speed]);
   }
   if(this.touch!==null&&(this.status===1||f>=this.touch+6))break;
  }
  this.length=s.frame;this.end=s;
 }
 before(f){
  if(f<0||f>this.length||!Number.isInteger(f))throw RangeError('frame');
  if(f===this.length)return snap(this.end);
  let s=snap(this.checkpoints[Math.floor(f/8)]);
  while(s.frame<f)runFrame(s,this.p.rom,this.keys[s.frame]||0);
  return s;
 }
 at(f){return this.before(f+1)}
 writer(f,addr){return this.writes.get(addr)?.findLast(e=>e.frame<=f)}
 bytes(){return this.checkpoints.reduce((a,s)=>a+s.r.byteLength+s.m.byteLength+s.screen.byteLength,0)}
}
// Rebuild the dynamic slice only on demand. Store IDs, not cyclic references.
function trace(run,f,x,y){
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=W||y<0||y>=H)throw RangeError('pixel');
 let addr=V+y*W+x,point=run.writer(f,addr),pixel=run.at(f).screen[addr-V];
 if(!point)return {x,y,f,addr,pixel,origin:'reset',controls:[],events:[]};
 const p=run.p,regs=new Uint32Array(8),mem=new Uint32Array(65536),branch=new Uint32Array(p.map.length);
 // Two data edges and nearest enclosing dynamic branch. Its parents recover the full stack.
 const def0=new Uint32Array(point.id+1),def1=new Uint32Array(point.id+1),parent=new Uint32Array(point.id+1);
 let flags=0,s=machine();
 while(s.n<point.id){
  s.key=run.keys[s.frame]||0;
  const pc=s.pc,i=p.rom[2*pc],ir=i>>>12,a=i>>9&7,b=i>>6&7,id=s.n+1;
  const ctl=p.map[pc].control;
  if(ctl.length)parent[id]=branch[ctl[ctl.length-1]];
  if(ir===1){def0[id]=regs[b];def1[id]=mem[(s.r[b]+p.rom[2*pc+1])&WORD]}
  if(ir>=2&&ir<=10){def0[id]=regs[a];def1[id]=regs[b]}
  if(ir===11||ir===12){def0[id]=flags;branch[pc]=id}
  if(ir===10)flags=id;
  if(ir<=9&&ir!==2||ir===14)regs[a]=id;
  const store=step(s,p.rom);if(store!==-1)mem[store]=id;
 }
 const needed=new Uint8Array(point.id+1),events=new Map(),slice=[];needed[point.id]=1;
 for(let i=point.id;i>0;i--)if(needed[i])needed[def0[i]]=needed[def1[i]]=needed[parent[i]]=1;
 s=machine();
 function expand(e){
  let control=[];
  for(let i=parent[e.id];i;i=parent[i])control.unshift(i);
  let entry={e,reads:[def0[e.id],def1[e.id]].filter(Boolean),control,line:p.map[e.pc].line};
  events.set(e.id,entry);slice.push(entry);
 }
 while(s.n<point.id){s.key=run.keys[s.frame]||0;step(s,p.rom,needed[s.n+1]?expand:null)}
 const record=events.get(point.id);
 const controls=record.control.map(id=>{let b=events.get(id),c=events.get(b.reads[0]);return {branch:b.e,cmp:c.e,line:b.line,code:p.lines[b.line-1]}});
 return {x,y,f,addr,pixel,origin:'store',writer:record.e,line:record.line,controls,events:slice};
}
function signals(run,target){
 const p=run.p;
 let a=run.before(target.frame);a.key=run.keys[target.frame]||0;
 while(a.n<target.id-13)step(a,p.rom);
 let b=snap(a),clocks=[];
 while(a.n<target.id+1){
  let capture=a.n>=target.id-1;
  let probe=checked(a,b,p.rom,capture,false,capture);
  if(capture)clocks.push({...probe,id:a.n,r:[...b.r].map(bits)});
 }
 if(clocks[0].pc!==target.pc)throw Error('wrong probe');
 return clocks;
}
function search(p,keys,touch,original){
 const found=[],tested=[],first=Math.max(0,touch-119);
 // Include the sample consumed by the impact update.
 const starts=[],s=machine();
 for(let i=0;i<=touch;i++){
  if(i>=first)starts.push(snap(s));
  if(i<touch)runFrame(s,p.rom,keys[i]||0);
 }
 for(let j=touch;j>=first;j--){
  let a=starts[j-first];
  for(let f=j;f<160&&!a.m[p.vars.status];f++)runFrame(a,p.rom,(keys[f]||0)^+(f===j));
  let status=a.m[p.vars.status],sample={index:j,status,speed:signed(a.m[p.vars.speed]),touch:status?a.frame-1:null};
  tested.push(sample);if(status&&status!==original)found.push(sample);
 }
 return {first,last:touch,tested,found};
}
function compare(A,B){
 const res={input:null,state:null,flow:null,display:null};
 const a=machine(),b=machine();
 for(let i=0;i<Math.min(A.length,B.length);i++){
  a.key=A.keys[i]||0;b.key=B.keys[i]||0;
  if(a.key!==b.key&&res.input===null)res.input=i;
  // Pair retirements until control diverges. Exclude input latch and code from datapath.
  while(a.frame===i&&b.frame===i&&res.flow===null){
   const p=a.pc,q=b.pc,wa=step(a,A.p.rom),wb=step(b,B.p.rom);
   if(res.state===null&&(!same(a.r,b.r)||a.lt!==b.lt||a.eq!==b.eq||a.pc!==b.pc||wa!==wb||wa>=0&&a.m[wa]!==b.m[wb]))
    res.state={frame:i,id:a.n,pc:p,other:q};
   if(a.pc!==b.pc)res.flow={frame:i,id:a.n,pc:p,nextA:a.pc,nextB:b.pc};
  }
  if(a.frame===i)runFrame(a,A.p.rom,a.key);
  if(b.frame===i)runFrame(b,B.p.rom,b.key);
  if(res.display===null&&!same(a.screen,b.screen))res.display=i;
  if(res.display!==null&&res.flow!==null&&res.input!==null)break;
 }
 if(res.input===null){const k=A.keys.findIndex((x,i)=>x!==B.keys[i]);if(k>=0)res.input=k}
 return res;
}
