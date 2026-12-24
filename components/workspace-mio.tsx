'use client';
import {useI18n} from '@/components/language-provider';
import {MioCompanion} from '@/components/mio-companion';
import {Mic} from './animated-icons';
import {MessageSquare} from 'lucide-react';

export function WorkspaceMio({onVoice,onWrite,preview=false}:{onVoice:()=>void;onWrite:()=>void;preview?:boolean}) {
 const {t}=useI18n();
 return <section className="workspace-mio" data-reveal aria-label={t("Mio, votre assistant")}>
  <div className="workspace-mio-avatar" aria-hidden="true"><span/><MioCompanion/></div>
  <div className="workspace-mio-copy"><h2>{t("Mio, votre assistant")}</h2><p>{t("Un rendez-vous, une tâche, un créneau à trouver.")}</p></div>
  <div className="workspace-mio-actions"><button className="btn primary" onClick={onVoice} aria-haspopup={preview?undefined:'dialog'}><Mic size={18}/>{t("Parler à Mio")}</button><button className="workspace-mio-write" onClick={onWrite} aria-haspopup={preview?undefined:'dialog'}><MessageSquare size={15}/>{t("Écrire à Mio")}</button></div>
 </section>;
}
