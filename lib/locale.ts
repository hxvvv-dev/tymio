export type Locale='fr'|'en';
export const localeCookie='tymio-language';
export function isLocale(value:unknown):value is Locale{return value==='fr'||value==='en';}
export function normalizeLocale(value:unknown):Locale{return value==='en'?'en':'fr';}
export const intlLocaleFor=(locale:Locale)=>locale==='en'?'en-GB':'fr-FR';
export function getRequestLocale(request:Request):Locale{
 const requested=new URL(request.url).searchParams.get('lang');
 if(isLocale(requested))return requested;
 const cookie=request.headers.get('cookie')?.split(';').map(part=>part.trim()).find(part=>part.startsWith(localeCookie+'='))?.split('=')[1];
 return normalizeLocale(cookie);
}
