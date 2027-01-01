import * as T from 'three'

export function tissueGrain() {
  const grain=new Uint8Array(32**3);
  let seed=91;
  for(let i=0;i<grain.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;grain[i]=seed>>>24;}
  const finish=new T.Data3DTexture(grain,32,32,32);
  finish.format=T.RedFormat;
  finish.wrapS=finish.wrapT=finish.wrapR=T.RepeatWrapping;
  finish.minFilter=T.LinearMipmapLinearFilter;finish.magFilter=T.LinearFilter;
  finish.generateMipmaps=true;finish.needsUpdate=true;
  return finish
}
