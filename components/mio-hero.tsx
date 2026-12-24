'use client';
import {useI18n} from '@/components/language-provider';
import {MioCompanion} from '@/components/mio-companion';
import {Mic,CalendarDays,CheckCheck,FileText} from './animated-icons';
import {ArrowUpRight,MessageSquare} from 'lucide-react';
export function MioHero({onVoice,onWrite,onPage}:{onVoice:()=>void;onWrite:()=>void;onPage:(page:string)=>void}){
  const {t} = useI18n();
 return <section className="mio-hero ambient-motion" aria-labelledby="voice-title">
  <div className="mio-hero-light" aria-hidden="true"/><div className="mio-hero-grid" aria-hidden="true"/>
  <div className="mio-hero-copy"><p className="voice-eyebrow"><span/> {t('VOTRE ASSISTANT, UN PEU PLUS PROCHE')}</p><h2 id="voice-title">{t('Moins à penser.')}<br/><span>{t('Plus à vivre.')}</span></h2><p>{t('Un rendez-vous, une idée, une journée à organiser.')}<br className="desktop-break"/> {t('Dites-le à Mio, il vous aide à faire de la place.')}</p><div className="mio-hero-actions"><button className="voice-start" onClick={onVoice} aria-haspopup="dialog"><Mic size={21}/>{t('Parler à Mio')}<ArrowUpRight size={17}/></button><button className="voice-write" onClick={onWrite}><MessageSquare size={16}/>{t('Écrire plutôt')}</button></div></div>
  <div className="mio-hero-portrait" aria-hidden="true"><div className="mio-orbit orbit-one"/><div className="mio-orbit orbit-two"/><div className="mio-orbit orbit-three"/><MioCompanion/><span className="mio-orbit-spark spark-one"/><span className="mio-orbit-spark spark-two"/><div className="mio-caption"><span className="tiny-wave">{[0,1,2,3,4].map(i=><i key={i} style={{animationDelay:`${i*110}ms`}}/>)}</span>{t('Une conversation suffit.')}</div></div>
  <div className="mio-hero-links"><span>{t('À votre rythme')}</span><button onClick={()=>onPage('calendar')}><CalendarDays size={16}/>{t('Planifier')}</button><button onClick={()=>onPage('today')}><CheckCheck size={16}/>{t('Prioriser')}</button><button onClick={()=>onPage('documents')}><FileText size={16}/>{t('Retrouver')}</button></div>
 </section>;
}
