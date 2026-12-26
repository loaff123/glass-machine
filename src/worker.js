onmessage=({data:d})=>{
 const p=compile(level(d.limit));
 if(d.mode==='search'){postMessage(search(p,d.keys,d.touch,d.status));return}
 const r=new Run(p,d.keys,d.f+1),t=trace(r,d.f,d.x,d.y);
 const table=new Map(t.events.map(a=>[a.e.id,a]));
 const cs=t.controls.map(c=>{
  const leaves=table.get(c.cmp.id).reads.map(id=>table.get(id).e);
  return {...c,vars:leaves.map(e=>e.op==='LD'?Object.keys(p.vars).find(n=>p.vars[n]===e.addr):null),clocks:signals(r,c.cmp)};
 });
 const samples=t.events.filter(a=>a.e.op==='IN').map(a=>a.e.sample);
 const data=t.writer?table.get(t.writer.id).reads.map(id=>table.get(id).e):[];
 postMessage({...t,storeProbe:t.writer?signals(r,t.writer)[0]:null,controls:cs,events:undefined,samples,data});
};
