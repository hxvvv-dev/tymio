'use client';
import {useI18n} from '@/components/language-provider';

import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ArrowDown,ArrowRight,CalendarDays,CheckCheck,Users} from 'lucide-react';
import {MarketingProductPreview,type MarketingPreviewView} from './marketing-product-preview';

export function MarketingGuidedDemo(){
  const {t} = useI18n();
 const steps=useMemo(()=>[
  {
   id:'calendar', label:'Calendrier', icon:CalendarDays,
   title:t('Combien de temps avant le déjeuner ?', 'How long until lunch?'),
   description:t('La réunion finit à 10 h. Le déjeuner est à 12 h 30. Vous avez deux heures et demie devant vous.', 'The meeting ends at 10 am. Lunch is at 12:30 pm. You have two and a half hours to spare.'),
   try:t('Essayez la vue Semaine, puis revenez au mercredi avec la vue Jour.', 'Try Week view, then switch back to Wednesday with Day view.'),
  },
  {
   id:'tasks', label:'Tâches', icon:CheckCheck,
   title:t('Le dossier est envoyé ?', 'Sent the file?'),
   description:t('Vous pouvez le rayer de la liste. La présentation de cet après-midi reste marquée comme prioritaire.', 'Cross it off the list. This afternoon’s presentation is still flagged as a priority.'),
   try:t('Cochez « Envoyer le dossier » et regardez le compteur de tâches terminées.', 'Tick “Send the file” and watch the completed task count change.'),
  },
  {
   id:'groups', label:'Groupes', icon:Users,
   title:t('Et Camille, que voit-elle ?', 'What can Camille see?'),
   description:t('Vous avez partagé le calendrier Famille avec Camille. Elle y voit le déjeuner de mercredi, mais la réunion du matin reste dans votre agenda personnel.', 'You shared your family calendar with Camille. She sees Wednesday’s lunch, while the morning meeting stays on your personal calendar.'),
   try:t('Ouvrez « Déjeuner en famille » dans le calendrier du groupe.', 'Open “Family lunch” in the group calendar.'),
  },
 ] as const,[t]);
 const [active,setActive]=useState<MarketingPreviewView>('calendar');
 const root=useRef<HTMLElement>(null);
 const cards=useRef<(HTMLElement|null)[]>([]);
 const scrollStep=useRef<number|null>(null);
 const closestStep=useCallback(()=>{
  const point=window.innerHeight*.47;
  let closest=0,distance=Infinity;
  cards.current.forEach((card,index)=>{
   if(!card)return;
   const rect=card.getBoundingClientRect();
   const next=Math.abs(rect.top+rect.height/2-point);
   if(next<distance){distance=next;closest=index;}
  });
  return closest;
 },[]);
 const select=useCallback((view:MarketingPreviewView)=>{
  // A manual choice stays active until the reader reaches a different story step.
  scrollStep.current=closestStep();
  setActive(view);
 },[closestStep]);

 useEffect(()=>{
  const section=root.current;
  if(!section)return;
  const desktop=window.matchMedia('(min-width: 1100px) and (min-height: 820px)');
  let frame=0;
  const update=()=>{
   frame=0;
   if(!desktop.matches)return;
   const rect=section.getBoundingClientRect();
   if(rect.bottom<0||rect.top>window.innerHeight)return;
   // Keep task controls and keyboard focus stable while someone explores the preview.
   if(section.querySelector('.mk-app-content')?.contains(document.activeElement))return;
   const next=closestStep();
   if(next===scrollStep.current)return;
   scrollStep.current=next;
   setActive(steps[next].id);
  };
  const schedule=()=>{if(!frame)frame=window.requestAnimationFrame(update);};
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  desktop.addEventListener('change',schedule);
  schedule();
  return()=>{
   window.removeEventListener('scroll',schedule);
   window.removeEventListener('resize',schedule);
   desktop.removeEventListener('change',schedule);
   window.cancelAnimationFrame(frame);
  };
 },[closestStep,steps]);

 const index=steps.findIndex(step=>step.id===active);
 return <section ref={root} id="demo" className="mk-section mk-guided-demo" aria-labelledby="mk-guided-heading">
  <header className="mk-guided-heading">
   <h2 id="mk-guided-heading" data-scroll-title>{t('Essayez', 'Try the')} <em>{t('l’agenda', 'calendar')}</em></h2>
  </header>
  <nav className="mk-guided-mobile-nav" aria-label={t("Étapes de la démonstration")}>{steps.map(({id,label,icon:Icon},i)=><button type="button" key={id} aria-pressed={active===id} aria-controls="mk-guided-preview" onClick={()=>select(id)}><span>0{i+1}</span><Icon size={16}/>{t(label)}</button>)}</nav>
  <div className="mk-guided-layout">
   <div className="mk-guided-steps">{steps.map(({id,label,icon:Icon,title,description,try:hint},i)=><article key={id} ref={element=>{cards.current[i]=element;}} className="mk-guided-step" data-active={active===id}>
    <button type="button" className="mk-guided-step-button" aria-pressed={active===id} aria-controls="mk-guided-preview" onClick={()=>select(id)}><span className="mk-guided-number">0{i+1}</span><Icon size={17}/>{t(label)}<ArrowRight size={16}/></button>
    <h3>{title}</h3><p>{description}</p><div className="mk-guided-try"><p>{hint}</p></div>
    {i===0&&<span className="mk-guided-scroll-hint"><ArrowDown size={14}/>{t('Faites défiler pour la suite')}</span>}
   </article>)}</div>
   <div className="mk-guided-stage" id="mk-guided-preview">
    <div className="mk-guided-stage-label"><span><i/>{t('Démo interactive', 'Interactive demo')}</span><span>0{index+1} / 03 · {t(steps[index].label)}</span></div>
    <MarketingProductPreview activeView={active} onViewChange={select}/>
    <div className="mk-guided-progress" aria-hidden="true">{steps.map(step=><i key={step.id} data-active={active===step.id}/>)}</div>
   </div>
  </div>
 </section>;
}
