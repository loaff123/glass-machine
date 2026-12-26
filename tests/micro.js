for(let k of [0,1]){
 const m=micro(k);
 if(!m.match||m.pixel!==(k?6:4)||m.probe.after[0]!==1-k||micro(k,0,0).probe!==null)throw Error('micro');
 console.log('micro',k,m.pixel,m.writer.id,m.probe.after);
}
