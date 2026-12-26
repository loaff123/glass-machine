(async()=>{
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const verdict={ua:navigator.userAgent,width:innerWidth,language:document.documentElement.lang,checks:[],traceMs:[]};
 const ok=(pass,id)=>{if(!pass)throw Error(id);verdict.checks.push(id)};
 const until=async fn=>{for(let i=0;i<350;i++){if(fn())return;await pause(20)}throw Error('timeout '+fn)};
 const shot=async name=>{await pause(270);document.title='shot-'+name;await pause(450)};
 const send=async()=>fetch('./result',{method:'POST',body:JSON.stringify(verdict)});
 try{
 if(location.pathname.endsWith('micro.html')){
  pixel.click();ok(info.textContent.includes('LT 1'),'micro comparator');flip.click();ok(info.textContent.includes('LT 0'),'micro flipped');await send();return;
 }
 await until(()=>T);
 ok(zh===false&&$('status').textContent.includes('CRASH'),'default');
 ok(document.documentElement.scrollWidth<=innerWidth,'viewport');
 const click=async(x,y)=>{
  const b=$('screen').getBoundingClientRect(),t=performance.now();
  $('screen').dispatchEvent(new MouseEvent('click',{clientX:b.left+(x+.5)*b.width/W,clientY:b.top+(y+.5)*b.height/H,bubbles:true}));
  await until(()=>T);
  if(T.pixel===4)verdict.traceMs.push(performance.now()-t);
 };
 const i=R.end.screen.indexOf(4);
 await click(i%128,i>>7);ok(T.writer&&T.pixel===4,'click fragment');
 await shot('crash');
 $('cpu').click();ok($('details').textContent.includes('ST r')&&$('cone'),'instruction');
 $('logic').click();ok($('cone')&&$('cone').querySelectorAll('g').length>=3&&$('details').textContent.includes('ALU < 1'),'gates');
 $('logic').scrollIntoView({block:'start'});await shot('gates');
 $('clock').click();ok($('clock').textContent.includes('BLT'),'second edge');
 $('clock').click();$('cone').querySelectorAll('g')[1].dispatchEvent(new MouseEvent('click',{bubbles:true}));ok(focus!=null,'dependency cone');
 $('go').click();await until(()=>B&&R===B);
 ok($('status').textContent.includes('LANDED')&&B.keys.filter((x,j)=>x!==A.keys[j]).length===1,'one-flip landing');
 ok($('why').textContent.includes('A 49 → B 31 Q6'),'verified replay delta');
 ok($('choices').options.length===45,'search list');
 scrollTo(0,0);await shot('landed');
 $('original').click();ok(R===A&&$('status').textContent.includes('CRASH'),'restore');
 for(let j=0;j<4;j++)await click(i%128,i>>7);
 await click(25,26);ok(T.writer&&T.controls.length===0,'moon');
 $('lang').click();ok(document.documentElement.lang==='zh-CN'&&$('status').textContent.includes('坠毁'),'chinese');
 $('fork').click();ok($('status').textContent.includes('着陆'),'switch');
 $('lang').click();$('original').click();
 $('limit').value=49;$('recompile').click();ok(R.status===1&&R.speed===49&&comparison.input===null,'recompile');
 $('history').value=0;$('history').dispatchEvent(new Event('change'));ok(R.speed===31&&R.limit===48,'recover earlier fork');
 $('control').click();$('go').click();await until(()=>scan);ok(!scan.found.length&&$('search').textContent.includes('still crashes'),'no success');
 $('reset').click();await until(()=>T);$('back').click();ok(f===A.length-2,'reverse');$('next').click();ok(f===A.length-1,'advance');
 $('scrub').value=14;$('scrub').dispatchEvent(new Event('input'));$('flip').click();ok(R===B&&B.keys[14]!==A.keys[14],'manual flip');
 $('reset').click();await until(()=>T);
 $('pilot').click();
 for(let j=0;j<5;j++){await pause(135);window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp'}));await pause(40);window.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowUp'}))}
 await until(()=>!live);ok(R===B&&R.status===2&&R.keys.some(Boolean),'live pilot');
 let ix=R.end.screen.indexOf(4);await click(ix%128,ix>>7);
 ok(T.controls.some(v=>v.cmp.y===R.speed&&v.cmp.x===R.limit),'unpreset provenance');
 verdict.pilotKeys=R.keys;verdict.pilotSpeed=R.speed;
 $('reset').click();await until(()=>T);
 const content=await (await fetch($('download').href)).text();ok(content===R.p.source&&$('download').download==='cargo.gl','download contents');
 ok([...document.querySelectorAll('button,a,input,select,[role=button]')].every(el=>el.textContent.trim()||el.getAttribute('aria-label')||el.closest('label')),'named controls');
 ok([...document.querySelectorAll('a')].every(el=>el.getAttribute('href').startsWith('blob:')||el.getAttribute('href')==='micro.html'),'relative links');
 $('play').click();await pause(220);$('play').click();ok(!running&&f>0,'pause');$('reset').click();await until(()=>T);
 const start=performance.now();$('play').click();await until(()=>!running);verdict.fps=(A.length-1)*1000/(performance.now()-start);
 ok(diff(playback,A.end)===null,'sequential playback equals snapshot');
 const timings=verdict.traceMs.slice().sort((a,b)=>a-b);verdict.median=(timings[Math.floor((timings.length-1)/2)]+timings[Math.floor(timings.length/2)])/2;
 }catch(e){verdict.error=e.message+' '+e.stack}
 await send();
})()
