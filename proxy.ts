import {NextResponse,type NextRequest} from 'next/server';
import {getRequestLocale,isLocale,localeCookie} from './lib/locale';

export function proxy(request:NextRequest){
 const locale=getRequestLocale(request);
 const requestHeaders=new Headers(request.headers);
 requestHeaders.set('x-tymio-locale',locale);
 const response=NextResponse.next({request:{headers:requestHeaders}});
 response.headers.set('Content-Language',locale);
 // Language varies by the visitor's preference. Never reuse another locale's HTML.
 response.headers.set('Cache-Control','private, no-store');
 if(isLocale(request.nextUrl.searchParams.get('lang'))){
  response.cookies.set(localeCookie,locale,{path:'/',maxAge:31536000,sameSite:'lax',secure:request.nextUrl.protocol==='https:'});
 }
 return response;
}
export const config={matcher:['/','/decouvrir','/pro','/entreprise','/connexion','/compte','/abonnement','/business','/administration','/confidentialite','/installer']};
