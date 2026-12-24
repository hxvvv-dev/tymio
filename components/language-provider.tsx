'use client';
import {createContext,useCallback,useContext,useEffect,useMemo,useState,type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {createTranslator,intlLocaleFor,localeCookie,type Locale,type Translator} from '@/lib/i18n';

type LanguageContextValue={locale:Locale;intlLocale:string;t:Translator;setLocale:(locale:Locale)=>void};
const LanguageContext=createContext<LanguageContextValue|null>(null);
export function LanguageProvider({initialLocale,children}:{initialLocale:Locale;children:ReactNode}){
 const [locale,setCurrentLocale]=useState(initialLocale);
 const router=useRouter();
 useEffect(()=>setCurrentLocale(initialLocale),[initialLocale]);
 useEffect(()=>{document.documentElement.lang=locale;},[locale]);
 const setLocale=useCallback((next:Locale)=>{
  if(next===locale)return;
  document.cookie=`${localeCookie}=${next}; path=/; max-age=31536000; SameSite=Lax${location.protocol==='https:'?'; Secure':''}`;
  const url=new URL(location.href);url.searchParams.set('lang',next);
  window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  document.documentElement.lang=next;
  setCurrentLocale(next);
  router.refresh();
 },[locale,router]);
 const value=useMemo(()=>({locale,intlLocale:intlLocaleFor(locale),t:createTranslator(locale),setLocale}),[locale,setLocale]);
 return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
export function useI18n(){
 const value=useContext(LanguageContext);
 if(!value)throw new Error('useI18n requires LanguageProvider');
 return value;
}
export function LanguageSwitch(){
 const {locale,setLocale}=useI18n();
 return <label className="language-switch"><span className="sr-only">Langue / Language</span><select aria-label="Langue / Language" value={locale} onChange={event=>setLocale(event.target.value==='en'?'en':'fr')}><option value="fr" lang="fr">FR</option><option value="en" lang="en">EN</option></select><svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></label>;
}
