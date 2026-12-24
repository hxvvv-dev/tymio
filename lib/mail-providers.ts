import {env} from 'cloudflare:workers';
import {ApiError} from './tempo-server';
import {MailMessageTooLarge,maxMailMessageBytes} from './mail-message-size';
export type MailProvider='gmail'|'outlook';
export type Tokens={access_token:string;refresh_token:string;expires_at:number};
export const mailVars=()=>env as unknown as Record<string,string|undefined>;
export function providerConfig(provider:MailProvider){const v=mailVars(),google=provider==='gmail';return {id:v[google?'GMAIL_CLIENT_ID':'OUTLOOK_CLIENT_ID'],secret:v[google?'GMAIL_CLIENT_SECRET':'OUTLOOK_CLIENT_SECRET'],scope:google?'https://www.googleapis.com/auth/gmail.readonly':'offline_access https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/User.Read',authorize:google?'https://accounts.google.com/o/oauth2/v2/auth':'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',token:google?'https://oauth2.googleapis.com/token':'https://login.microsoftonline.com/common/oauth2/v2.0/token'};}
export function mailReady(provider:MailProvider){const c=providerConfig(provider),v=mailVars();return !!(c.id&&c.secret&&v.MAIL_TOKEN_KEY&&(v.TYMIO_SITE_ORIGIN||v.TEMPO_SITE_ORIGIN)&&env.BUCKET);}
export function callbackUrl(provider:MailProvider){const origin=(mailVars().TYMIO_SITE_ORIGIN||mailVars().TEMPO_SITE_ORIGIN);if(!origin||!/^https:\/\//.test(origin))throw new ApiError(503,'Les connexions de messagerie doivent encore être activées par Tymio.');return new URL('/api/mail/callback/'+provider,origin).href;}
export async function providerFetch(url:string,token:string,raw=false,maxJsonBytes?:number){
 const parsed=new URL(url);if(!['gmail.googleapis.com','graph.microsoft.com'].includes(parsed.hostname)||parsed.protocol!=='https:')throw new ApiError(400,'Adresse de synchronisation invalide.');
 const r=await fetch(url,{headers:{Authorization:'Bearer '+token,...(parsed.hostname==='graph.microsoft.com'?{Prefer:'IdType="ImmutableId", outlook.body-content-type="text"'}:{})},signal:AbortSignal.timeout(25000),redirect:'error'});
 if(!r.ok)throw new ApiError(r.status===401?401:r.status===429?429:502,r.status===401?'Reconnectez cette boîte e-mail pour poursuivre.':r.status===429?'La messagerie demande de patienter avant de réessayer.':'La messagerie est momentanément indisponible. Réessayez.');
 const limit=raw?maxMailMessageBytes:maxJsonBytes;
 if(limit!==undefined){
  if(Number(r.headers.get('content-length'))>limit){void r.body?.cancel().catch(()=>{});throw new MailMessageTooLarge();}
  const bytes=await limitedBytes(r,limit);
  return raw?bytes:JSON.parse(new TextDecoder().decode(bytes));
 }
 return await r.json() as any;
}
export async function limitedBytes(r:{body:ReadableStream<Uint8Array>|null},max:number){const reader=r.body?.getReader();if(!reader)throw new ApiError(400,'Fichier vide.');const chunks:Uint8Array[]=[];let size=0;for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){void reader.cancel().catch(()=>{});throw new MailMessageTooLarge();}chunks.push(value);}const out=new Uint8Array(size);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length;}return out;}
export async function getTokens(provider:MailProvider,params:Record<string,string>){const c=providerConfig(provider);if(!c.id||!c.secret)throw new ApiError(503,'La connexion e-mail n’est pas encore activée.');const r=await fetch(c.token,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:c.id,client_secret:c.secret,...params}),signal:AbortSignal.timeout(25000)});if(!r.ok)throw new ApiError(401,'La connexion à la messagerie a expiré ou a été refusée. Reconnectez-la.');const d=await r.json() as any;if(typeof d.access_token!=='string')throw new ApiError(502,'Réponse de messagerie incomplète.');return d;}
export async function mailboxAddress(provider:MailProvider,token:string){const d=await providerFetch(provider==='gmail'?'https://gmail.googleapis.com/gmail/v1/users/me/profile':'https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName',token);const address=d.emailAddress||d.mail||d.userPrincipalName;if(typeof address!=='string'||!address.includes('@'))throw new ApiError(502,'Impossible de retrouver l’adresse de cette messagerie.');return address.toLowerCase();}
export function initialPage(provider:MailProvider,since:string,end:string){if(provider==='gmail'){const q=`after:${Math.max(0,Math.floor(new Date(since).getTime()/1000)-60)} before:${Math.ceil(new Date(end).getTime()/1000)}`;return 'https://gmail.googleapis.com/gmail/v1/users/me/messages?'+new URLSearchParams({q,maxResults:'10',includeSpamTrash:'false'});}return 'https://graph.microsoft.com/v1.0/me/messages?'+new URLSearchParams({'$filter':`receivedDateTime ge ${since} and receivedDateTime lt ${end}`,'$select':'id,receivedDateTime','$orderby':'receivedDateTime asc','$top':'10'});}
export async function listMail(provider:MailProvider,token:string,url:string){const d=await providerFetch(url,token);return {messages:(provider==='gmail'?d.messages:d.value)||[],next:provider==='gmail'?(d.nextPageToken?(()=>{const u=new URL(url);u.searchParams.set('pageToken',d.nextPageToken);return u.href;})():null):(d['@odata.nextLink']||null)};}
export async function rawMail(provider:MailProvider,token:string,id:string){if(provider==='outlook')return await providerFetch('https://graph.microsoft.com/v1.0/me/messages/'+encodeURIComponent(id)+'/$value',token,true) as Uint8Array;
 // Gmail uses base64 inside JSON. Bound the wire response before decoding or parsing it.
 const d=await providerFetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/'+encodeURIComponent(id)+'?format=raw',token,false,12*1024*1024);
 if(typeof d?.raw!=='string')throw new ApiError(502,'Le message reçu de la messagerie est incomplet. Réessayez.');
 if(d.raw.length>4*Math.ceil(maxMailMessageBytes/3))throw new MailMessageTooLarge();
 const decoded=atob(d.raw.replace(/-/g,'+').replace(/_/g,'/'));
 if(decoded.length>maxMailMessageBytes)throw new MailMessageTooLarge();
 return Uint8Array.from(decoded,c=>c.charCodeAt(0));
}
