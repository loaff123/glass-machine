// GL16. One statement per line. R7 is reserved as a zero base by the compiler.
function assemble(text){
 const labels=new Map(),rows=[];
 const fail=(l,msg)=>{throw Error(l+':1 '+msg)};
 text.split('\n').forEach((line,i)=>{
  let s=line.split(';')[0].trim();if(!s)return;
  if(s.endsWith(':')){const label=s.slice(0,-1);if(!/^\w+$/.test(label)||labels.has(label))fail(i+1,'bad label');labels.set(label,rows.length)}
  else rows.push([i+1,...s.split(/[\s,]+/)]);
 });
 if(rows.length>65536)fail(rows.at(-1)[0],'ROM overflow');
 return new Uint16Array(rows.flatMap(([l,op,a,b,k,...extra])=>{
  if(extra.length||k===undefined)fail(l,'expected OP rA rB K');
  try{return encode(op,Number(a.replace(/^r/,'')),Number(b.replace(/^r/,'')),labels.get(k)??Number(k))}
  catch(e){fail(l,e.message)}
 }));
}
function dis(rom,p){
 const i=rom[p*2];return OPS[i>>12]+' r'+(i>>9&7)+' r'+(i>>6&7)+' '+rom[p*2+1];
}
function compile(source){
 const lines=source.split('\n'),vars=Object.create(null),functions=new Map(),items=[],map=[],byLine={},scope=[],active=[];
 let symbols=0,uid=0,count=0,l=0,col=0;
 function fail(msg,c=col){throw Error(l+':'+c+' '+msg)}
 function emit(op,a=0,b=0,k=0){
  items.push([op,'r'+a,'r'+b,k].join(' '));(byLine[l]||(byLine[l]=[])).push(count++);
  map.push({line:l,col,end:lines[l-1].length+1,control:scope.slice(),calls:active.map(f=>f.line)});
 }
 function label(n){items.push(n+':')}
 function slot(n){if(!Object.prototype.hasOwnProperty.call(vars,n))fail('unknown i16 '+n,lines[l-1].indexOf(n)+1);return vars[n]}
 const operands={'+':'ADD','-':'SUB','&':'AND','|':'OR','^':'XOR','<<':'SHL','>>':'SHR'};
 function expr(str,r=0){
  const tokens=str.match(/<<|>>|\w+|[^\s]/g)||[];
  let j=0;
  function atom(t){
   if(t>6)fail('expression needs too many registers');
   let a=tokens[j++];
   if(a==='('){sum(t);if(tokens[j++]!==')')fail('missing )')}
   else if(a==='key')emit('IN',t);
   else if(a==='read'&&tokens[j]==='('){j++;sum(t);if(tokens[j++]!==')')fail('missing )');emit('LD',t,t,V)}
   else if(/^\d+$/.test(a)){if(+a>65535)fail('literal out of range',lines[l-1].indexOf(a)+1);emit('LI',t,0,+a)}
   else if(a)emit('LD',t,7,slot(a));else fail('missing expression');
  }
  function sum(t){atom(t);while(Object.prototype.hasOwnProperty.call(operands,tokens[j])){let op=tokens[j++];atom(t+1);emit(operands[op],t,t+1)}}
  sum(r);if(j!==tokens.length)fail('unexpected '+tokens[j],lines[l-1].indexOf(tokens[j])+1);
 }
 let pos=0;
 function parse(nested){
  let block=[];
  while(pos<lines.length){
   let s=lines[pos++].split('//')[0].trim();l=pos;col=lines[l-1].indexOf(s)+1;
   if(!s)continue;
   if(s==='}'||s==='} else {'){if(!nested)fail('unexpected }');return [block,s]}
   let node={s,l,col},m;
   if(s.endsWith('{')){
    let [body,end]=parse(true);node.body=body;
    if(end==='} else {'){
     if(!s.startsWith('if '))fail('unexpected else');
     let [alt,e]=parse(true);if(e!=='}')fail('bad else');node.alt=alt;
    }
    if((m=s.match(/^fn (\w+)\(\) \{$/))){
     if(nested||functions.has(m[1]))fail('invalid function');functions.set(m[1],body);continue;
    }
   }
   block.push(node);
  }
  if(nested)fail('missing }');return [block];
 }
 function lower(block){
  for(const n of block){
   l=n.l;col=n.col;const s=n.s;let m;
   if(count>65535)fail('ROM overflow');
   if((m=s.match(/^(if|while) (.+?) (==|<|>) (.+) \{$/))){
    const id=uid++,start='test'+id,yes='yes'+id,no='no'+id,end='end'+id;
    label(start);expr(m[2],0);expr(m[4],1);
    emit('CMP',m[3]==='>'?1:0,m[3]==='>'?0:1);
    let branch=count;emit(m[3]==='=='?'BEQ':'BLT',0,0,yes);emit('JMP',0,0,no);
    label(yes);scope.push(branch);lower(n.body);scope.pop();l=n.l;col=n.col;
    if(m[1]==='while')emit('JMP',0,0,start);else if(n.alt)emit('JMP',0,0,end);
    label(no);if(n.alt){scope.push(branch);lower(n.alt);scope.pop()}label(end);
   }else if((m=s.match(/^(i16 )?([a-zA-Z_]\w*) = (.+)$/))){
    if(m[1]){
     if(active.length||scope.length||Object.prototype.hasOwnProperty.call(vars,m[2])||['read','key'].includes(m[2])||symbols>=V)fail('invalid global');
     vars[m[2]]=symbols++;
    }
    expr(m[3]);emit('ST',0,7,slot(m[2]));
   }else if((m=s.match(/^put (.+), (.+)$/))){expr(m[1]);expr(m[2],1);emit('ST',1,0,V)}
   else if(s==='frame')emit('FRAME');
   else if((m=s.match(/^(\w+)\(\)$/))&&functions.has(m[1])){
    if(active.some(f=>f.name===m[1])||active.length>=16)fail('recursive call');
    active.push({name:m[1],line:l});lower(functions.get(m[1]));active.pop();
   }else fail('invalid statement '+s);
  }
 }
 lower(parse(false)[0]);
 const asm=items.join('\n');return {source,lines,vars,map,byLine,asm,rom:assemble(asm)};
}
