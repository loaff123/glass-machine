const p=compile(level());
console.log('ROM',p.rom.length/2);
for(const f of [-1,44,60]){
 const s=machine(),t=tape();if(f>=0)t[f]^=1;
 for(let j=0;j<150;j++){
  let prev=s.n;runFrame(s,p.rom,t[j]);
  if(j<2)console.log('frame',s.frame,s.n-prev);
  if(s.m[p.vars.status]){console.log('result',f,s.frame,s.n,s.m[p.vars.status],s.m[p.vars.speed]);break}
 }
}
