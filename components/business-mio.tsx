'use client';
import {DictationIcon} from './ui-transitions';
import {MioBeam, MioVoiceGlow} from './mio-beam';

import {useI18n} from '@/components/language-provider';

import {useEffect, useRef, useState} from 'react';
import {AlertCircle, ChartNoAxesCombined, CircleHelp, PackageSearch, PanelTopOpen, Send, ShieldCheck, Sparkles, Truck, Volume2, VolumeX} from 'lucide-react';
import {MioAvatar} from '@/components/mio-avatar';
import {MioVoiceSession, type MioState} from '@/lib/mio-voice';
import type {BusinessState} from '@/lib/business-domain';
import type {BusinessMioReply, BusinessSection} from '@/lib/business-mio';
import './business-mio.css';

type Message = {question: string; reply: BusinessMioReply};
const suggestions = [
  {title: 'Faire le point', detail: 'Un résumé de votre activité', question: 'Résume la situation de mon entreprise', icon: ChartNoAxesCombined},
  {title: 'Voir les stocks bas', detail: 'Les références à surveiller', question: 'Quels produits risquent une rupture ?', icon: PackageSearch},
  {title: 'Préparer les achats', detail: 'Les besoins de réapprovisionnement', question: 'Quels besoins de réapprovisionnement ?', icon: Truck},
];

export function BusinessMio({state, onNavigate}: {state: BusinessState; onNavigate: (section: BusinessSection) => void; onChanged?: () => void}) {
 const {t,intlLocale,locale}=useI18n();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<MioState>('idle');
  const [level, setLevel] = useState(0);
  const [spoken, setSpoken] = useState(false);
  const session = useRef<MioVoiceSession | null>(null);
  const controller = useRef<AbortController | null>(null);
  const epoch = useRef(0);
  const locked = useRef(false);
  const latestAnswer = useRef<HTMLElement | null>(null);
  const companyId = state.company?.id;

  useEffect(() => {
    if (!messages.length) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    latestAnswer.current?.scrollIntoView({block: 'nearest', behavior: reducedMotion ? 'instant' : 'smooth'});
  }, [messages.length]);

  useEffect(() => {
    setMessages([]);
    setInput('');
    setError('');
    setBusy(false);
    locked.current = false;
    session.current = new MioVoiceSession({
      state: setPhase,
      level: setLevel,
      error: setError,
      transcript: (text, final) => {
        setInput(text);
        if (final) setPhase('idle');
      },
    });
    return () => {
      epoch.current++;
      controller.current?.abort();
      session.current?.cancel();
    };
  }, [companyId]);

  async function send(question = input) {
    const text = question.trim();
    if (locked.current || !companyId || !text) return;
    locked.current = true;
    session.current?.cancel();
    const current = ++epoch.current;
    setBusy(true);
    setError('');
    setPhase('thinking');
    controller.current = new AbortController();
    try {
      const response = await fetch('/api/business/mio?lang='+locale, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({companyId, message: text}),
        signal: controller.current.signal,
      });
      const answer = await response.json() as BusinessMioReply & {error?: string};
      if (current !== epoch.current) return;
      if (!response.ok) throw new Error(answer.error || t('L’analyse est indisponible. Réessayez.'));
      setMessages(previous => [...previous.slice(-9), {question: text, reply: answer}]);
      setInput('');
      setPhase('idle');
      if (spoken) session.current?.speak(answer.message);
    } catch (failure) {
      if (current === epoch.current) {
        setError((failure as Error).message);
        setInput(text);
        setPhase('idle');
      }
    } finally {
      if (current === epoch.current) {
        locked.current = false;
        setBusy(false);
        controller.current = null;
      }
    }
  }

  const listening = phase === 'listening' || phase === 'activating';

  return <section className="business-mio" aria-labelledby="business-mio-title">
    <div className="business-mio-intro">
      <div className="business-mio-intro-copy">
        <span className="business-mio-kicker"><Sparkles size={17} aria-hidden="true"/>Mio Business</span>
        <h1 id="business-mio-title">{t('Du recul sur vos stocks.')}<br/><span>{t('De l’avance sur vos décisions.')}</span></h1>
        <p>{t('Faites le point, retrouvez une référence et préparez vos réapprovisionnements. Mio s’appuie sur les données de')} <strong>{state.company?.name}</strong>.</p>
        <span className="business-mio-company"><ShieldCheck size={16} aria-hidden="true"/>{t('Un espace de conseil, adapté à vos accès')}</span>
      </div>
      <div className="business-mio-portrait" aria-hidden="true">
        <span className="business-mio-orbit"/>
        <div className="business-mio-avatar"><MioAvatar state={phase} voiceLevel={level}/></div>
        <span className="business-mio-portrait-caption">{t('À vos côtés, avec Mio')}</span>
      </div>
    </div>

    <div className="business-mio-suggestions" aria-label={t('Suggestions de questions')}>
      {suggestions.map(({title, detail, question, icon: Icon}) => <button type="button" key={title} disabled={busy || listening} onClick={() => void send(t(question))}>
        <span className="business-mio-suggestion-icon"><Icon size={21} aria-hidden="true"/></span>
        <span><strong>{t(title)}</strong><small>{t(detail)}</small></span>
      </button>)}
    </div>

    <div className="business-mio-messages" role="log" aria-label={t('Votre conversation avec Mio')} aria-live="polite" aria-relevant="additions">
      {messages.map((message, index) => <article key={index} ref={index === messages.length - 1 ? latestAnswer : undefined}>
        <div className="business-mio-question"><span>{t('Vous')}</span><p>{message.question}</p></div>
        <div className="business-mio-answer">
          <div className="business-mio-answer-heading"><Sparkles size={18} aria-hidden="true"/><strong>Mio Business</strong><span>{new Date(message.reply.asOf).toLocaleTimeString(intlLocale, {timeZone: state.company?.timezone, hour: '2-digit', minute: '2-digit'})}</span></div>
          <p>{message.reply.message}</p>
          {!!message.reply.facts.length && <dl>{message.reply.facts.map((fact, factIndex) => <div key={factIndex}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>}
          <details className="business-mio-method"><summary><CircleHelp size={16} aria-hidden="true"/>{t('Comprendre ce résultat')}</summary><p>{message.reply.method}</p></details>
          <div className="business-mio-answer-footer"><small>{t('Données de')} {message.reply.source}</small>{message.reply.section && <button type="button" className="biz-btn" onClick={() => onNavigate(message.reply.section!)}><PanelTopOpen size={17} aria-hidden="true"/>{message.reply.linkLabel}</button>}</div>
        </div>
      </article>)}
      {busy && <p className="business-mio-progress" role="status"><Sparkles size={18} aria-hidden="true"/>{t('Mio fait le point sur vos données…')}</p>}
    </div>

    <form className={'business-mio-composer' + (listening ? ' is-listening' : '')} onSubmit={event => {event.preventDefault(); void send();}}>
      <MioBeam variant="field" radius={16}/>
      {(phase === 'listening' || phase === 'speaking' || busy) &&
        <MioVoiceGlow level={level} processing={busy} radius={16}/>}
      <label htmlFor="business-mio-input">{t('Votre question, tout simplement.')}</label>
      <textarea id="business-mio-input" rows={3} maxLength={2000} value={input} disabled={busy} onChange={event => setInput(event.target.value)} placeholder={t('Par exemple, quels produits sont sous le stock minimum ?')}/>
      <div className="business-mio-composer-actions">
        <div className="business-mio-voice-actions">
          <button className="biz-btn business-mio-dictate" type="button" aria-pressed={listening} disabled={busy || phase === 'activating'} onClick={() => {setError(''); if (listening) session.current?.stopListening(); else void session.current?.listen(false);}}><DictationIcon active={listening}/><span>{listening ? t('Terminer la dictée') : t('Dicter ma question')}</span></button>
          <button type="button" className="biz-icon-btn business-mio-speech" aria-pressed={spoken} aria-label={spoken ? t('Désactiver la lecture des réponses') : t('Lire les réponses à voix haute')} title={spoken ? t('Lecture vocale activée') : t('Activer la lecture vocale')} onClick={() => {setSpoken(!spoken); session.current?.cancel();}}>{spoken ? <Volume2 size={19}/> : <VolumeX size={19}/>}</button>
        </div>
        <button className="biz-btn is-primary business-mio-send" type="submit" disabled={busy || listening || !input.trim()}><span>{busy ? t('Analyse en cours…') : t('Demander à Mio')}</span><Send size={18} aria-hidden="true"/></button>
      </div>
      {listening && <p className="business-mio-listening" role="status">{phase === 'activating' ? t('Ouverture du microphone…') : t('Je vous écoute. Relisez votre question avant de l’envoyer.')}</p>}
    </form>
    {error && <p role="alert" className="business-mio-error"><AlertCircle size={18} aria-hidden="true"/>{error}</p>}
    <p className="business-mio-footnote"><ShieldCheck size={16} aria-hidden="true"/>{t('Vous gardez la main. Mio vous conseille à partir de vos données et vous accompagne vers le bon module.')}</p>
  </section>;
}
