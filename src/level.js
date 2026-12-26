const palette=['#0b1226','#161f38','#2a3654','#475673','#ff514a','#ffad50','#54ecc2','#e9f4ef','#7991af','#a6bdd2','#4667a3','#618bce','#273558','#ffdca0','#ac3144','#7ddcf9'];
// Authoring helpers generate plain GL16 listings. Nothing here draws to the display.
function landscape(){
 let a=new Uint8Array(W*H);
 function rect(x,y,w,h,c){for(let j=y;j<y+h;j++)a.fill(c,j*W+x,j*W+x+w)}
 let seed=4931;
 for(let i=0;i<114;i++){
  seed=seed*16807%2147483647;let x=seed%128,y=seed%70;
  if(x>53&&x<75||x>88&&y<26)continue;
  rect(x,y,1,1,[2,3,8,9][i%4]);
  if(i%13===0&&x>1&&x<126&&y>1){rect(x-1,y,3,1,3);rect(x,y-1,1,3,3);rect(x,y,1,1,7)}
 }
 for(let j=-15;j<=15;j++)for(let i=-15;i<=15;i++){
  const radius=i*i+j*j;
  if(radius<=225){
   const shade=(i-8)**2+(j-3)**2<185;
   let c=shade?12:radius>192?9:((j+16+Math.floor(i/4))%8<2?11:10);
   if(shade&&radius>196)c=2;
   rect(i+25,j+26,1,1,c);
  }
 }
 for(let x=0;x<128;x++){
  let y=76-Math.floor(16*Math.abs(x-64)/64+3*Math.sin(x/5)+2*Math.sin(x/2));
  if(x>50&&x<78)y=80;
  if(y<82)rect(x,y,1,82-y,1);
  if(y<78)rect(x,y,1,Math.min(2,78-y),2);
 }
 rect(0,82,128,14,2);rect(0,82,128,1,8);rect(0,84,128,1,3);
 for(let i=0;i<45;i++){let x=i*43%120,y=86+i*7%10;rect(x,y,2+i%6,1,i%3?3:1)}
 rect(41,80,46,4,3);rect(41,80,46,1,6);
 for(let x=42;x<87;x+=4)rect(x,82,2,1,5);
 for(let x of [40,87]){rect(x,74,1,9,8);rect(x-1,73,3,2,5);rect(x,73,1,1,7)}
 // V and F glyphs with unfilled scales.
 for(let [y,rows] of [[7,['101','101','101','101','010']],[16,['111','100','110','100','100']]]){
  rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(+v)rect(91+i,y+j,1,1,9)}));
  rect(96,y+1,24,3,2);
 }
 let list=[];
 for(let i=0;i<a.length;i++)if(a[i])list.push('  put '+i+', '+a[i]);
 return list.join('\n');
}
function sprite(rows,erase=false){
 let a=[];
 rows.forEach((row,y)=>[...row].forEach((v,x)=>{if(v!=='.')a.push('  put base + '+(y*128+x)+', '+(erase?0:parseInt(v,16)))}));
 return a.join('\n');
}
const ship=['.....77....','....9977...','...78ff77..','...73ff87..','..5577775..','..5d55555..','.983333389.','.8..d5d..8.','77.......77'];
const debris=['....4............','...454.........4.','....4.....55..44.','..........d......','..4....44.....5..','.....5.454..4....','4......5d5..44...','...44..4d44......','....4.4d5d544.4..','..4..455d554..44.'];
function scatter(erase){
 // Three separate trajectories. The VM moves the shards outward on each tick.
 const result=[];
 debris.forEach((row,y)=>[...row].forEach((v,x)=>{
  if(v==='.')return;
  const drift=x<6?' - spread':x>10?' + spread':'';
  const lift=y<5?' - (spread << 7)':'';
  result.push('  put base + '+(y*128+x)+drift+lift+', '+(erase?0:parseInt(v,16)));
 }));
 return result.join('\n');
}
function level(limit=48){
 if(!Number.isInteger(limit)||limit<0||limit>255)throw Error('limit 0…255');
 return `// GL16 • Selene / vertical freight • Q6 pixels
i16 y = 512
i16 speed = 23
i16 fuel = 21
i16 status = 0
i16 burn = 0
i16 i = 0
i16 base = 0
i16 age = 0
i16 spread = 0
i16 alive = 1
i16 color = 0
i16 limit = ${limit}
scenery()
while alive == 1 {
  if status == 0 {
    if base > 0 {
      erase()
      if burn == 1 {
        clearFlame()
      }
    }
    burn = 0
    if key == 1 {
      if fuel > 0 {
        speed = speed - 6
        fuel = fuel - 1
        burn = 1
      }
    }
    speed = speed + 2
    y = y + speed
    if y < 384 {
      y = 384
      speed = 0
    }
    if y < 4864 {
      base = ((y >> 6) - 5) << 7
      base = base + 59
      cargo()
      if burn == 1 {
        if base < 8760 {
          flame()
        } else {
          burn = 0
        }
      }
    } else {
      y = 4864
      if limit < speed {
        status = 2
        while age < 7 {
          if age > 0 {
            clearBurst()
          }
          spread = age >> 1
          base = 9016 - (spread << 7)
          burst()
          gauges()
          age = age + 1
          frame
        }
      } else {
        status = 1
        base = 9147
        cargo()
      }
    }
    gauges()
  }
  frame
}
fn gauges() {
  i = 0
  while i < 24 {
    color = 1
    if i < fuel {
      color = 6
    }
    put 2400 + i, color
    color = 1
    if i < (speed >> 2) {
      color = 5
    }
    put 1248 + i, color
    i = i + 1
  }
}
fn cargo() {
${sprite(ship)}
}
fn flame() {
${sprite([...ship.map(()=>''),'....5d5....','.....5.....','.....4.....'])}
}
fn erase() {
${sprite(ship,true)}
}
fn clearFlame() {
${sprite([...ship.map(()=>''),'....5d5....','.....5.....','.....4.....'],true)}
}
fn burst() {
${scatter(false)}
}
fn clearBurst() {
${scatter(true)}
}
fn scenery() {
${landscape()}
}`;
}
const tape=(start=45)=>Array.from({length:160},(_,i)=>+(i>=start&&i<start+21));
