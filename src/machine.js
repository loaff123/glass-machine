"use strict";
const OPS="LI LD ST ADD SUB AND OR XOR SHL SHR CMP BLT BEQ JMP IN FRAME".split(" ");
const V=0x8000,W=128,H=96,END=V+W*H,WORD=65535;
const signed=x=>x<<16>>16, bits=x=>(x&WORD).toString(2).padStart(16,'0');
function encode(op,a=0,b=0,k=0){
 const n=OPS.indexOf(op);
 if(n<0||![a,b].every(x=>Number.isInteger(x)&&x>=0&&x<=7)||!Number.isInteger(k)||k < -32768||k>65535)throw Error('bad instruction '+[op,a,b,k]);
 return [n<<12|a<<9|b<<6,k&WORD];
}
function machine(){
 return {pc:0,r:new Uint16Array(8),m:new Uint16Array(65536),screen:new Uint16Array(W*H),lt:0,eq:0,n:0,frame:0,key:0,seed:1,cursor:0};
}
function snap(s){return {...s,r:s.r.slice(),m:s.m.slice(),screen:s.screen.slice()}}
function step(s,rom,log){
 const pc=s.pc,i=rom[pc*2],k=rom[pc*2+1];
 if(k===undefined||i&63)throw Error('trap '+pc);
 const o=i>>>12,a=i>>9&7,b=i>>6&7,r=s.r,x=r[a],y=r[b],addr=(y+k)&WORD;
 const e=log?{id:s.n+1,pc,frame:s.frame,op:OPS[o],a,b,x,y,k}:null;
 let next=pc+1&WORD,store=-1;
 switch(o){
 case 0:r[a]=k;break;
 case 1:r[a]=s.m[addr];break;
 case 2:s.m[addr]=x;store=addr;break;
 case 3:r[a]=x+y;break;
 case 4:r[a]=x-y;break;
 case 5:r[a]=x&y;break;
 case 6:r[a]=x|y;break;
 case 7:r[a]=x^y;break;
 case 8:r[a]=x<<(y&15);break;
 case 9:r[a]=x>>>(y&15);break;
 case 10:s.lt=+(signed(x)<signed(y));s.eq=+(x===y);break;
 case 11:if(s.lt)next=k;break;
 case 12:if(s.eq)next=k;break;
 case 13:next=k;break;
 case 14:r[a]=s.key;break;
 case 15:s.screen.set(s.m.subarray(V,END));s.frame++;s.cursor++;break;
 }
 s.pc=next;s.n++;
 if(log){
  if(o<=9&&o!==2||o===14)e.value=r[a];
  if(o===1||o===2)e.addr=addr;
  if(o===2)e.write=x;
  if(o===14)e.sample=s.cursor;
  if(o===11||o===12)e.taken=!!(o===11?s.lt:s.eq);
  e.next=next;e.lt=s.lt;e.eq=s.eq;log(e);
 }
 return store;
}
function runFrame(s,rom,key,log){
 let f=s.frame;s.key=key&1;
 for(let j=0;j<50000;j++){step(s,rom,log);if(s.frame!==f)return}
 throw Error('50,000 instruction budget exceeded');
}
if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{value:function(i){return this[i<0?this.length+i:i]}});
if(!Array.prototype.findLast)Object.defineProperty(Array.prototype,'findLast',{value:function(fn){for(let i=this.length-1;i>=0;i--)if(fn(this[i]))return this[i]}});
function resetFast(s){Object.assign(s,machine())}
