const demo=compile('i16 x = 1\nwhile x < 4 {\n put x, x\n x = x + 1\n}\nput 4, read(3)\nframe');
const state=machine();runFrame(state,demo.rom,0);
if(state.screen[4]!==3)throw Error('compiler loop');
console.log('loop',state.n);
