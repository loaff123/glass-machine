// DAG of bit wires. Each gate has at most two Boolean inputs. Bit zero first.
function network(){
 const nodes=[],names={},inputs={};
 const wire=(op,l=0,r=0)=>nodes.push([op,l,r])-1;
 const input=(name,size=16)=>inputs[name]=Array.from({length:size},(_,i)=>{let a=wire(0);names[a]=name+'.'+i;return a});
 const zero=wire(0),one=wire(0);names[zero]='0';names[one]='1';
 const not=a=>wire(1,a),and=(a,b)=>wire(2,a,b),or=(a,b)=>wire(3,a,b),xor=(a,b)=>wire(4,a,b);
 const choose=(c,t,f)=>or(and(c,t),and(not(c),f)),mux=(c,t,f)=>t.map((x,i)=>choose(c,x,f[i]));
 const word=n=>Array.from({length:16},(_,i)=>n>>i&1?one:zero);
 function add(a,b,c=zero){return a.map((x,i)=>{let v=xor(x,b[i]),d=xor(v,c);c=or(and(x,b[i]),and(v,c));return d})}
 function decode(arr,n){return arr.map((x,i)=>n>>i&1?x:not(x)).reduce(and)}
 function shift(a,b,d){let t=a;for(let j=0;j<4;j++)t=mux(b[j],a.map((_,i)=>t[i+d*(1<<j)]??zero),t);return t}
 const ir=input('IR'),imm=input('K'),pc=input('PC'),lt=input('LT',1)[0],eq=input('EQ',1)[0],key=input('IN'),mem=input('RAM');
 const regs=Array.from({length:8},(_,i)=>input('R'+i)),phase=input('EXEC',1)[0],fault=input('FAULT',1)[0];
 const bus0=input('ROM0'),bus1=input('ROM1');
 const fetch=not(phase),irD=mux(fetch,bus0,ir),kD=mux(fetch,bus1,imm),fetchEnd=nodes.length;
 const sel=OPS.map((_,i)=>decode(ir.slice(12),i)),ra=ir.slice(9,12),rb=ir.slice(6,9);
 function readPort(index){
  let level=regs;
  for(let j=0;j<3;j++)level=Array.from({length:level.length/2},(_,i)=>mux(index[j],level[2*i+1],level[2*i]));
  return level[0];
 }
 const x=readPort(ra),y=readPort(rb);
 let less=zero,equal=one;
 const stages=[];
 for(let i=0;i<16;i++){
  let a=x[i],b=y[i];if(i===15){a=not(a);b=not(b)}
  let same=not(xor(a,b));
  less=or(and(not(a),b),and(same,less));equal=and(equal,same);stages.push(less);
 }
 less=or(less,and(fault,equal));
 const addr=add(y,imm),take=or(sel[13],or(and(sel[11],lt),and(sel[12],eq)));
 const next=mux(take,imm,add(pc,word(1)));
 let out=x;
 let opts=[imm,mem,null,add(x,y),add(x,y.map(not),one),...[and,or,xor].map(fn=>x.map((z,i)=>fn(z,y[i]))),shift(x,y,-1),shift(x,y,1),null,null,null,null,key];
 opts.forEach((v,i)=>{if(v)out=mux(sel[i],v,out)});
 const we=and(phase,sel.filter((_,i)=>opts[i]).reduce(or));
 const outputs={fetch:[fetch],irD,kD,x,y,addr,next,out,ra,rb,less:[less],equal:[equal],stages,lt:[choose(sel[10],less,lt)],eq:[choose(sel[10],equal,eq)],store:[and(phase,sel[2])],frame:[and(phase,sel[15])],take:[take],write:Array.from({length:8},(_,i)=>and(we,decode(ra,i))),bad:[ir.slice(0,6).reduce(or)]};
 const v=new Uint8Array(nodes.length);v[one]=1;
 const ops=Uint8Array.from(nodes,t=>t[0]),l=Uint16Array.from(nodes,t=>t[1]),r=Uint16Array.from(nodes,t=>t[2]);
 function set(n,x){let p=inputs[n];for(let j=0;j<p.length;j++)v[p[j]]=x>>j&1}
 function get(p){let a=0;for(let j=p.length-1;j>=0;j--)a=a*2+v[p[j]];return a}
 function evalRange(start,end){for(let j=start;j<end;j++){
  let a=v[l[j]],b=v[r[j]],op=ops[j];v[j]=op===1?1-a:op===2?a&b:op===3?a|b:a^b;
 }}
 const first=bus1.at(-1)+1,split=addr.at(-1)+1;
 function cone(w,depth=3){return {wire:w,gate:names[w]||['PIN','NOT','AND','OR','XOR'][ops[w]],v:v[w],children:depth&&ops[w]?(ops[w]===1?[l[w]]:[l[w],r[w]]).map(p=>cone(p,depth-1)):[]}}
 return {nodes,v,set,get,outputs,inputs,cone,fetch:()=>evalRange(first,fetchEnd),head:()=>evalRange(fetchEnd,split),tail:()=>evalRange(split,nodes.length)};
}
const net=network();
function circuit(s,rom,probe=false,mutate=false){
 const {set,get,outputs:d}=net,pc=s.pc;
 if(rom[pc*2+1]===undefined)throw Error('trap '+pc);
 // All externally visible checkpoints are at FETCH (EXEC=0). IR/K are dead at this boundary.
 set('EXEC',0);set('IR',0);set('K',0);set('PC',pc);
 set('ROM0',rom[pc*2]);set('ROM1',rom[pc*2+1]);net.fetch();
 const ir=get(d.irD),k=get(d.kD),phase=get(d.fetch);
 if(phase!==1)throw Error('expected execute');
 set('EXEC',phase);set('IR',ir);set('K',k);set('FAULT',+mutate);
 set('LT',s.lt);set('EQ',s.eq);set('IN',s.key);
 for(let i=0;i<8;i++)set('R'+i,s.r[i]);
 net.fetch();net.head();
 if(get(d.fetch)!==0)throw Error('expected fetch');
 const addr=get(d.addr);set('RAM',s.m[addr]);net.tail();
 if(get(d.bad))throw Error('trap '+pc);
 const trace=probe?{pc,ir,k,x:get(d.x),y:get(d.y),phase,fetchIR:bits(ir),fetchK:bits(k),before:[s.lt,s.eq],comb:[get(d.less),get(d.equal)],raw:[...net.v]}:null;
 // Rising commit edge, including RAM enable and one-hot register enables.
 let store=-1;
 if(get(d.store)){store=addr;s.m[addr]=get(d.x)}
 for(let j=0;j<8;j++)if(net.v[d.write[j]])s.r[j]=get(d.out);
 s.pc=get(d.next);s.lt=get(d.lt);s.eq=get(d.eq);

 if(get(d.frame)){s.screen.set(s.m.subarray(V,END));s.frame++;s.cursor++}
 s.n++;
 if(probe)return {...trace,after:[s.lt,s.eq],store};
 return store;
}
// Reset is a dedicated synchronous clear line, sampled between instructions.
function resetCircuit(s){
 s.r.fill(0);s.m.fill(0);s.screen.fill(0);
 s.pc=s.lt=s.eq=s.key=s.n=s.cursor=s.frame=0;s.seed=1;
}
