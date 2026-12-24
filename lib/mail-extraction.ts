import {extractText,getDocumentProxy} from 'unpdf';
export type ExtractionStatus='text'|'ocr_required'|'ocr'|'unsupported'|'error'|'limit';
export type FileExtraction={hash:string;status:ExtractionStatus;text:string};
export function hasUsefulText(text:string){return (text.match(/[\p{L}\p{N}]/gu)||[]).length>=30;}
export function documentMime(bytes:Uint8Array,declared:string){
 const magic=new TextDecoder().decode(bytes.slice(0,8));
 if(magic.startsWith('%PDF-'))return 'application/pdf';
 if(bytes[0]===0x89&&magic.slice(1,4)==='PNG')return 'image/png';
 if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return 'image/jpeg';
 if(magic.startsWith('RIFF')&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP')return 'image/webp';
 return declared==='text/plain'?'text/plain':'application/octet-stream';
}
/** No remote request: PDF text is always attempted before OCR. */
export async function extractDocumentText(bytes:Uint8Array,declared:string):Promise<Omit<FileExtraction,'hash'>>{
 const mime=documentMime(bytes,declared);if(bytes.length>8*1024*1024)return {status:'limit',text:''};
 if(mime==='text/plain')return {status:'text',text:new TextDecoder().decode(bytes).slice(0,50000)};
 if(mime.startsWith('image/'))return {status:'ocr_required',text:''};
 if(mime!=='application/pdf')return {status:'unsupported',text:''};
 let pdf:Awaited<ReturnType<typeof getDocumentProxy>>|undefined;let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  const parse=async()=>{pdf=await getDocumentProxy(bytes.slice(),{maxImageSize:4_194_304,stopAtErrors:true,disableFontFace:true});if(pdf.numPages>40)return {status:'limit' as const,text:''};const result=await extractText(pdf,{mergePages:true});const text=result.text.trim().slice(0,50000);return {status:hasUsefulText(text)?'text' as const:'ocr_required' as const,text};};
  return await Promise.race([parse(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('PDF processing timeout')),10000);})]);
 }catch{return {status:'error',text:''};}finally{if(timer)clearTimeout(timer);await pdf?.loadingTask.destroy().catch(()=>{});}
}
