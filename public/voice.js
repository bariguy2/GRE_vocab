// Minimal WASI host for Flite's command-line text input and WAV stdout.
export function speak(module,text){
 const args=new TextEncoder().encode(['flite','-voice','slt','-t',text,'-o','out.wav',''].join('\0'));
 let instance,output=[],error='',exit=0;
 const bytes=()=>new Uint8Array(instance.exports.memory.buffer);
 const view=()=>new DataView(bytes().buffer);
 const put=(p,v)=>view().setUint32(p,v,true);
 const unavailable=()=>8;
 const wasi={
  args_sizes_get(n,size){put(n,7);put(size,args.length);return 0},
  args_get(p,start){bytes().set(args,start);for(let i=0;i<args.length;i++)if(!i||!args[i-1]){put(p,start+i);p+=4}return 0},
  fd_write(fd,p,n,total){
   let count=0;
   for(let i=0;i<n;i++,p+=8){
    const a=view().getUint32(p,true),size=view().getUint32(p+4,true);
    const chunk=bytes().slice(a,a+size);
    if(fd===4)output.push(chunk);else error+=new TextDecoder().decode(chunk);
    count+=size;
   }
   put(total,count);return 0;
  },
  fd_fdstat_get(fd,p){if(fd>4)return 8;bytes().fill(0,p,p+24);bytes()[p]=2;return 0},
  fd_close:()=>0,fd_prestat_get(fd,p){if(fd!==3)return 8;put(p,0);put(p+4,1);return 0},fd_prestat_dir_name(fd,p){bytes()[p]=46;return 0},
  fd_read:unavailable,fd_seek:()=>70,path_open(fd,f,path,len,o,b,i,flags,p){put(p,4);return 0},fd_fdstat_set_flags:unavailable,
  clock_time_get(id,precision,p){view().setBigUint64(p,BigInt(Date.now())*1000000n,true);return 0},
  proc_exit(code){exit=code;throw wasi}
 };
 instance=new WebAssembly.Instance(module,{wasi_snapshot_preview1:wasi});
 try{instance.exports._start()}catch(e){if(e!==wasi)throw e}
 const result=new Uint8Array(output.reduce((n,b)=>n+b.length,0));
 let offset=0;for(const b of output){result.set(b,offset);offset+=b.length}
 if(exit||result.length<45||new TextDecoder().decode(result.subarray(0,4))!=='RIFF')throw Error(error||'Speech unavailable');
 return result;
}

