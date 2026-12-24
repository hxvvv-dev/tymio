'use client';
import {useI18n} from '@/components/language-provider';

import {useEffect,useRef} from 'react';
import {ArrowDown,CalendarDays,Check,FileText,Mic,ShieldCheck,Sparkles} from 'lucide-react';
import {MioCompanion} from './mio-companion';

function StoryIllustration({step}:{step:number}) {
  const {t} = useI18n();
  if (step === 0) return <div className="mk-story-voice">
    <div className="mk-story-mio"><MioCompanion/></div>
    <div className="mk-story-request"><Mic size={18}/><span>{t('« Trouve-moi 45 minutes pour courir jeudi. »', '“Find me 45 minutes for a run on Thursday.”')}</span></div>
    <div className="mk-story-wave">{[0,1,2,3,4,5,6,7,8,9,10].map(bar=><i key={bar} style={{'--bar-height':`${[18,30,44,28,56,68,46,60,34,46,22][bar]}px` } as React.CSSProperties}/>)}</div>
    <span className="mk-story-voice-note"><Sparkles size={14}/> {t('À la voix ou au clavier', 'Speak or type')}</span>
  </div>;
  if (step === 1) return <div className="mk-story-agenda">
    <div className="mk-story-agenda-head"><CalendarDays size={17}/><span>{t('Jeudi')}</span><b>{t('Votre calendrier')}</b></div>
    <div className="mk-story-hours"><span>17:00</span><span>18:00</span><span>19:00</span></div>
    <div className="mk-story-appointment"><span>{t('PROPOSITION')}</span><strong>{t('Entraînement 10 km', '10K training run')}</strong><p>18:00 – 18:45</p><small>{t('Personnel · Sport')}</small></div>
    <div className="mk-story-confirm"><ShieldCheck size={16}/><span>{t('À vérifier avant confirmation.')}</span><Check size={16}/></div>
  </div>;
  return <div className="mk-story-documents">
    <div className="mk-story-document-title"><FileText size={20}/><span>{t('Mes documents')}</span><b>PRO</b></div>
    <div className="mk-story-document">
      <span className="mk-story-document-icon"><FileText size={27}/></span>
      <div><small>{t('ACHATS', 'PURCHASES')}</small><strong>{t('Inscription au 10 km', '10K registration')}</strong><span>Confirmation.pdf</span></div>
      <span className="mk-story-selected"><Check size={14}/></span>
    </div>
    <div className="mk-story-document secondary">
      <span className="mk-story-document-icon"><FileText size={24}/></span>
      <div><small>{t('ÉNERGIE', 'ENERGY')}</small><strong>{t('Facture d’énergie')}</strong><span>{t('Facture.pdf', 'Invoice.pdf')}</span></div>
      <span className="mk-story-selected"><Check size={14}/></span>
    </div>
  </div>;
}

export function MarketingScrollStory() {
  const {t} = useI18n();
  const steps = [
    {
      number:'01', label:t('La demande', 'Your request'),
      title:t('« Mio, je peux courir jeudi ? »', '“Mio, can I go for a run on Thursday?”'),
      description:t('Votre premier 10 km approche. Quand vous entraîner cette semaine ? À la voix ou par écrit, demandez à Mio de vous trouver 45 minutes jeudi.', 'You’re training for your first 10K. Rather than checking every appointment on Thursday, ask Mio to find 45 minutes for a run. Speak or type your request.'),
    },
    {
      number:'02', label:t('La proposition', 'The suggestion'),
      title:t('18 h, ça vous va ?', 'Does 6 pm work?'),
      description:t('Mio vous propose de courir entre 18 h et 18 h 45. Besoin de temps pour rentrer du bureau ? Décalez le départ avant de confirmer. Le rendez-vous apparaît alors dans votre agenda.', 'Mio suggests a run from 6 to 6:45 pm. Need time to get home from work? Adjust the start time before you confirm. Only then does the run appear on your calendar.'),
    },
    {
      number:'03', label:t('Les documents', 'Documents'),
      title:t('Où est le mail d’inscription ?', 'Where’s my registration email?'),
      description:t('Le jour de la course, cherchez le nom de l’organisateur dans les e-mails importés. Ouvrez la confirmation d’inscription pour retrouver le PDF à présenter au retrait des dossards.', 'On race day, search your imported emails for the organiser’s name. Open the registration email to find the PDF you need to collect your number.'),
    },
  ];
  const section = useRef<HTMLElement>(null);

  useEffect(()=>{
    const root = section.current;
    const page = root?.closest<HTMLElement>('.marketing-page');
    if (!root || !page) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = window.matchMedia('(max-width: 900px), (max-height: 600px)');
    const articles = [...root.querySelectorAll<HTMLElement>('.mk-story-step')];
    let frame = 0;
    let visible = false;
    const clamp = (value:number)=>Math.max(0,Math.min(1,value));

    const paint = ()=>{
      frame = 0;
      const still = reduced.matches || mobile.matches;
      const paused = page.dataset.userMotion === 'paused';
      root.dataset.storyMotion = still ? 'static' : paused ? 'paused' : 'running';
      if (still || !visible || document.hidden) return;
      const height = window.innerHeight;
      const bounds = root.getBoundingClientRect();
      const positions = articles.map(article=>article.getBoundingClientRect());
      const selected = positions.reduce((current,position,index)=>position.top < height*.55 ? index : current,0);
      root.dataset.storyStep = String(selected);
      if (!paused) root.style.setProperty('--story-progress',String(clamp((height*.25-bounds.top)/Math.max(1,bounds.height-height*.5))));
      articles.forEach((article,index)=>{
        const progress = clamp((height*.85-positions[index].top)/Math.max(1,height*.65));
        article.style.setProperty('--story-step-progress',String(paused ? 1 : progress));
        article.dataset.storyActive = String(index === selected);
      });
    };
    const schedule = ()=>{
      if (!frame && !document.hidden) frame = requestAnimationFrame(paint);
    };
    const scroll = ()=>{if (visible) schedule();};
    const viewport = new IntersectionObserver(entries=>{
      visible = entries.some(entry=>entry.isIntersecting);
      if (visible) schedule();
    },{rootMargin:'150px 0px'});
    const resize = new ResizeObserver(schedule);
    const motion = new MutationObserver(schedule);
    viewport.observe(root);
    resize.observe(root);
    motion.observe(page,{attributes:true,attributeFilter:['data-user-motion']});
    window.addEventListener('scroll',scroll,{passive:true});
    window.addEventListener('resize',schedule);
    document.addEventListener('visibilitychange',schedule);
    reduced.addEventListener('change',schedule);
    mobile.addEventListener('change',schedule);
    paint();
    return ()=>{
      cancelAnimationFrame(frame);
      viewport.disconnect();
      resize.disconnect();
      motion.disconnect();
      window.removeEventListener('scroll',scroll);
      window.removeEventListener('resize',schedule);
      document.removeEventListener('visibilitychange',schedule);
      reduced.removeEventListener('change',schedule);
      mobile.removeEventListener('change',schedule);
    };
  },[]);

  return <section ref={section} id="mio" className="mk-scroll-story" data-story-step="0" aria-labelledby="mk-story-title">
    <div className="mk-story-heading">
      <p className="mk-eyebrow mk-chapter-label"><span className="mk-chapter-number" aria-hidden="true">03</span> {t('Avec Tymio Pro', 'With Tymio Pro')}</p>
      <h2 id="mk-story-title">{t('Du premier footing', 'From your first run')}<br/><em>{t('au jour de la course', 'to race day')}</em></h2>
    </div>
    <div className="mk-story-layout">
      <div className="mk-story-steps">{steps.map((step,index)=><article key={step.number} className="mk-story-step" data-story-active={index===0?'true':'false'}>
        <p className="mk-story-step-label"><span>{step.number}</span>{step.label}</p>
        <h3>{step.title}</h3><p className="mk-story-step-description">{step.description}</p>
        {index===0&&<small className="mk-story-pilot-note">{t('Conversation IA avancée en cours d’activation.')}</small>}
        <div className="mk-story-mobile-visual" aria-hidden="true"><StoryIllustration step={index}/></div>
      </article>)}</div>
      <div className="mk-story-stage" aria-hidden="true">
        <div className="mk-story-stage-orbit"/>
        <div className="mk-story-stage-top"><span>TYMIO PRO</span><ArrowDown size={17}/></div>
        {steps.map((step,index)=><div className="mk-story-panel" key={step.number} data-story-panel={index}><StoryIllustration step={index}/></div>)}
        <div className="mk-story-stage-foot"><span>{t('PARCOURS ILLUSTRATIF')}</span><div>{steps.map((step,index)=><i key={step.number} data-story-dot={index}/>)}</div></div>
      </div>
    </div>
    <p className="mk-story-disclosure">{t('Dans le pilote, vous pouvez importer un e-mail au format .eml. La connexion directe à Gmail et Outlook est en cours d’activation.', 'During the pilot, you can import an email as an .eml file. Direct connections to Gmail and Outlook are being rolled out.')}</p>
  </section>;
}
