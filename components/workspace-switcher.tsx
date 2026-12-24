'use client';
import {useI18n} from '@/components/language-provider';
import {Building2,UserRound} from 'lucide-react';
export function WorkspaceSwitcher(){
 const {t}=useI18n();
 return <nav className="workspace-switcher" aria-label={t("Choisir mon espace")}><a href="/" aria-current="page"><UserRound size={14}/><span>{t("Personnel")}</span></a><a href="/business"><Building2 size={14}/><span>Business</span></a></nav>;}
