import {env} from 'cloudflare:workers';
import {authConfig,supabaseServer} from './server';
import {ApiError,itemSchema} from '@/lib/tempo-server';
import {conflicts,defaultSettings,occurrences,type AppState,type Item,type Settings} from '@/lib/tempo-types';

export function supabaseDataEnabled(){const vars=env as unknown as Record<string,string|undefined>;return authConfig().ready&&(vars.TYMIO_DATA_PROVIDER||vars.TEMPO_DATA_PROVIDER)==='supabase';}
function failure(error:{code?:string;message?:string}|null){if(!error)return;const code=error.code||'';const status=/^PT(400|401|402|403|404|409)$/.test(code)?Number(code.slice(2)):code==='23505'?409:503;throw new ApiError(status,status===503?'Le stockage Supabase est indisponible. Vos données sont conservées.':error.message||'Action impossible.');}
export async function supabaseCommand(action:string,body:unknown={}){const client=await supabaseServer();const {data,error}=await client.rpc('tymio_command',{action,body});failure(error);return data as any;}
export async function supabaseState():Promise<AppState>{const client=await supabaseServer();const {data,error}=await client.rpc('tymio_state');failure(error);if(!data)throw new ApiError(401,'Connectez-vous à votre compte Tymio.');return {...data,settings:{...defaultSettings,...data.settings},ai:!!env.OPENAI_API_KEY,local:false};}
export async function supabaseRole(calendarId:string,write=false){const state=await supabaseState();const calendar=state.calendars.find(c=>c.id===calendarId);if(!calendar||write&&(calendar.role==='reader'||calendar.shared&&calendar.role!=='owner'))throw new ApiError(403,'Vous n’avez pas les droits nécessaires sur ce calendrier.');return calendar.role;}
export async function supabaseItems(){return (await supabaseState()).items;}
export async function supabaseSettings():Promise<Settings>{return (await supabaseState()).settings;}
export async function supabaseSaveItem(input:unknown,allowConflict=false){const parsed=itemSchema.safeParse(input);if(!parsed.success)throw new ApiError(400,parsed.error.issues[0]?.message||'Élément invalide.');const item=parsed.data;const state=await supabaseState();const c=state.calendars.find(c=>c.id===item.calendarId);if(!c||c.role==='reader'||c.shared&&c.role!=='owner')throw new ApiError(403,'Calendrier interdit.');if(!allowConflict&&item.start){const overlap=conflicts(item,state.items);if(overlap.length)throw new ApiError(409,'Conflit avec « '+overlap[0].title+' ». Choisissez un autre horaire ou autorisez le chevauchement.');}return supabaseCommand('save',{item});}
export async function supabaseDeleteItem(id:string,version:number){if(!id||!Number.isInteger(version)||version<1)throw new ApiError(400,'Élément invalide.');return supabaseCommand('delete',{id,version});}
export async function supabaseOccurrence(body:{item:Item;allowConflict?:boolean}){
 const parsed=itemSchema.safeParse(body.item);if(!parsed.success||!body.item.occurrence)throw new ApiError(400,'Occurrence invalide.');
 const state=await supabaseState(),source=state.items.find(i=>i.id===parsed.data.id);if(!source)throw new ApiError(404,'Cette série n’existe plus.');
 if(source.version!==parsed.data.version)throw new ApiError(409,'Cette série a changé. Actualisez le calendrier.');
 const stamp=body.item.occurrence,instant=new Date(stamp);if(!Number.isFinite(instant.getTime())||source.repeat==='none'||!occurrences([source],instant,new Date(instant.getTime()+1)).some(i=>i.start===stamp))throw new ApiError(400,'Cette occurrence n’existe pas dans la série.');
 if((source.exceptions?.length||0)>=200)throw new ApiError(400,'Cette série contient trop d’exceptions. Créez une nouvelle série.');
 const series={...source,exceptions:[...(source.exceptions||[]),stamp]},detached:Item={...parsed.data,id:crypto.randomUUID(),version:1,repeat:'none',repeatUntil:null,exceptions:[]};
 const overlap=body.allowConflict?[]:conflicts(detached,state.items.map(i=>i.id===source.id?series:i));if(overlap.length)throw new ApiError(409,'Conflit avec « '+overlap[0].title+' ». Choisissez un autre horaire ou autorisez le chevauchement.');
 return supabaseCommand('occurrence',{item:series,detached});
}
async function tokenHash(token:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function supabaseCalendar(body:Record<string,any>,requestUrl:string){
 const b={...body};if(typeof b.action!=='string')throw new ApiError(400,'Action inconnue.');
 if(b.action==='create'||b.action==='rename'){b.name=String(b.name||'').trim().slice(0,80);if(!b.name)throw new ApiError(400,'Donnez un nom au calendrier.');}
 if(b.action==='create'){b.color=/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#dc9550';b.shared=b.shared!==false;}
 if(b.action==='member'){if(typeof b.userId!=='string'||!/^supabase:[a-f0-9-]{36}$/.test(b.userId)||!['remove','reader'].includes(b.role))throw new ApiError(400,'Membre invalide.');b.userId=b.userId.slice(9);}
 if(b.action==='invite'){b.role='reader';const token=crypto.randomUUID()+crypto.randomUUID();b.token=token;b.tokenHash=await tokenHash(token);await supabaseCommand('calendar_invite',b);return {url:new URL('/?invite='+token,requestUrl).toString(),code:token};}
 if(b.action==='join'){if(typeof b.token!=='string'||b.token.length>200)throw new ApiError(400,'Invitation invalide.');b.tokenHash=await tokenHash(b.token);delete b.token;}
 if(b.action==='revoke'){b.token=String(b.token||'');b.tokenHash=await tokenHash(b.token);}
 if(!['create','rename','delete','join','member','list_invites','revoke'].includes(b.action))throw new ApiError(400,'Action inconnue.');return supabaseCommand('calendar_'+b.action,b);
}

export async function supabaseIdentityReady(){const client=await supabaseServer();const {data,error}=await client.from('tymio_profiles').select('user_id').maybeSingle();failure(error);if(!data)throw new ApiError(401,'Session expirée. Connectez-vous à nouveau.');}
