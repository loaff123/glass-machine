const assert=require('node:assert/strict');
// A visible pixel changes one frame before control flow differs.
function delayed(value){
 const p=compile('i16 a = '+value+'\nput 0, a\nframe\nif a == 1 {\n put 1, 7\n}\nframe');
 return new Run(p,[0,0],2,false);
}
const d=compare(delayed(0),delayed(1));
assert.equal(d.display,0);assert.equal(d.flow?.frame,1);
assert.equal(d.input,null);assert.equal(d.state.frame,0);
const p=compile(level()),A=new Run(p,tape());
function benchmark(fast){
 const t=performance.now();
 const out=[];
 for(const r of [A,new Run(p,tape(110))]){
  if(fast)out.push(...search(p,r.keys,r.touch,r.status).tested);
  else for(let j=r.touch;j>=0;j--){
   const s=machine();
   for(let f=0;f<160&&!s.m[p.vars.status];f++)runFrame(s,p.rom,r.keys[f]^+(j===f));
   out.push({index:j,status:s.m[p.vars.status],speed:signed(s.m[p.vars.speed]),touch:s.frame-1});
  }
 }
 return {ms:performance.now()-t,out};
}
const times=[[],[]];let count=0;
for(let k=0;k<6;k++){
 const first=k%2,second=1-first;
 let a=benchmark(first),b=benchmark(second);
 assert.deepEqual(a.out,b.out);count=a.out.length;
 if(k){times[first].push(a.ms);times[second].push(b.ms)}
}
const median=x=>x.slice().sort((a,b)=>a-b)[2];
console.log(JSON.stringify({cases:count,delayed:d,resetMs:times[0],checkpointMs:times[1],medians:times.map(median)},null,2));
