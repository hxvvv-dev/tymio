"use client";

import {useSyncExternalStore} from 'react';
import {ThemeProvider,useTheme} from 'next-themes';
import {Moon} from 'lucide-react';
import {Sun} from '@/components/animated-icons';
import {LanguageSwitch,useI18n} from './language-provider';

export function AppearanceProvider({children}:{children:React.ReactNode}){
  return <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="tempo-theme">{children}</ThemeProvider>;
}

// The resolved theme is only available after hydration.
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function ThemeToggle(){
  const {t}=useI18n();
  const {resolvedTheme,setTheme}=useTheme();
  const mounted=useSyncExternalStore(subscribe,clientSnapshot,serverSnapshot);
  const dark=mounted&&resolvedTheme==='dark';
  const label=t(dark?'Activer le thème clair':'Activer le thème sombre');
  return <span className="appearance-controls"><LanguageSwitch/><button type="button" className="theme-toggle" data-theme-toggle aria-label={label} title={label} aria-pressed={dark} onClick={()=>setTheme(dark?'light':'dark')}><Moon className="theme-moon" size={18}/><Sun className="theme-sun" size={18}/><span className="sr-only">{t("Changer de thème")}</span></button></span>;
}
