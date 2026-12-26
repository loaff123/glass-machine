const mini=[['IN',0],['LI',1,0,1],['CMP',0,1],['BLT',0,0,6],['LI',2,0,6],['JMP',0,0,7],['LI',2,0,4],['ST',2,7,V+48*W+64],['FRAME']];
function micro(key,x=64,y=48){
 const rom=mini.flatMap(t=>encode(...t)),s=machine(),g=machine(),log=[];g.key=key;
 runFrame(s,rom,key,e=>log.push(e));
 let probe;
 for(let e of log){let t=circuit(g,rom,true);if(e.op==='CMP')probe=t;if(t.pc!==e.pc||g.pc!==e.next||g.lt!==e.lt||g.eq!==e.eq)throw Error('divergence')}
 const writer=log.findLast(e=>e.addr===V+x+y*W);
 return {pixel:s.screen[y*W+x],writer,probe:writer?probe:null,origin:writer?'store':'reset',match:g.screen.every((p,i)=>p===s.screen[i])};
}
