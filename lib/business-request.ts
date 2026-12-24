import {ApiError} from '@/lib/tempo-server';

/** Enforce byte limits while reading, including requests without Content-Length. */
export async function readBusinessJson(request:Request,maxBytes=512_000):Promise<unknown>{
 const tooLarge=()=>new ApiError(413,'La demande dépasse la taille autorisée. Réduisez le fichier ou le texte.');
 if(Number(request.headers.get('content-length')||0)>maxBytes)throw tooLarge();
 const reader=request.body?.getReader();
 if(!reader)throw new ApiError(400,'Demande vide.');
 const chunks:Uint8Array[]=[];let length=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   length+=value.byteLength;
   if(length>maxBytes){await reader.cancel().catch(()=>{});throw tooLarge();}
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(length);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
 catch{throw new ApiError(400,'Le fichier JSON n’est pas valide.');}
}
