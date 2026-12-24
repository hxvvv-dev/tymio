import {ApiError} from '@/lib/tempo-server';

export async function readLimitedRequestText(request: Request, maxBytes: number){
 const tooLarge=()=>new ApiError(413,'La demande dépasse la taille autorisée.');
 if(Number(request.headers.get('content-length'))>maxBytes)throw tooLarge();
 const reader=request.body?.getReader();
 if(!reader)return '';
 const decoder=new TextDecoder();
 const parts:string[]=[];
 let bytes=0;
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   bytes+=value.byteLength;
   if(bytes>maxBytes){
    void reader.cancel().catch(()=>{});
    throw tooLarge();
   }
   parts.push(decoder.decode(value,{stream:true}));
  }
  parts.push(decoder.decode());
  return parts.join('');
 }finally{reader.releaseLock();}
}
