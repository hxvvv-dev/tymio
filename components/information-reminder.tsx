'use client';
import {useI18n} from '@/components/language-provider';
import {calendarLabel} from '@/lib/i18n/workspace';
import {useMemo,useState} from 'react';
import {FileText,ArrowRight,ShieldCheck} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from './ui/dialog';
import {Pick} from './tempo-controls';
import {informationDates,privateReminderDraft,selectedInformationLimit} from '@/lib/information-reminder';
import type {AppState,Item} from '@/lib/tempo-types';
import './pilot-experience.css';

export function InformationReminder({state,onDraft}:{state:AppState;onDraft:(item:Item)=>void}){
 const {t,locale}=useI18n();
 const [open,setOpen]=useState(false),[text,setText]=useState(''),[title,setTitle]=useState(''),[date,setDate]=useState(''),[time,setTime]=useState(''),[duration,setDuration]=useState(30),[calendarId,setCalendarId]=useState(''),[error,setError]=useState('');
 const dates=useMemo(()=>informationDates(text),[text]);
 const calendars=state.calendars.filter(c=>c.role==='owner'&&!c.shared&&c.kind!=='professional');
 return <><button className="text-btn information-entry" onClick={()=>{setError('');setOpen(true);}}><FileText size={16}/>{t("Un texte à transformer en rappel")}</button><Dialog open={open} onOpenChange={setOpen}><DialogContent className="information-dialog"><DialogHeader><DialogTitle>{t("Une information à retenir")}</DialogTitle><DialogDescription>{t("Collez uniquement le passage utile. Choisissez sa date, puis vérifiez la fiche avant d’enregistrer.")}</DialogDescription></DialogHeader><form className="event-form" onSubmit={event=>{event.preventDefault();try{const draft=privateReminderDraft({locale,text,title,date,time,duration,calendarId:calendarId||calendars[0]?.id||'',timezone:state.settings.timezone},state.calendars);setError('');setOpen(false);onDraft(draft);}catch(e){setError((e as Error).message);}}}>
 <label>{t("Texte choisi")}<textarea rows={4} maxLength={selectedInformationLimit} required value={text} onChange={e=>{setText(e.target.value);setDate('');}} placeholder={t("Ex. Réunion des parents le 12/11/2026 à 18 h. Merci de répondre avant le 09/11/2026.")}/></label>
 <p className="field-note">{t("Lecture locale de dates écrites en entier (JJ/MM/AAAA ou AAAA-MM-JJ). Aucun accès à votre messagerie, aucun appel IA.")}</p>
 {dates.length>0?<fieldset className="information-dates"><legend>{dates.length>1?t("Plusieurs dates repérées : laquelle voulez-vous retenir ?"):t("Date repérée dans votre texte — à vérifier")}</legend>{dates.map(value=><button key={value} type="button" className="btn" aria-pressed={date===value} onClick={()=>setDate(value)}>{value.split('-').reverse().join('/')}</button>)}</fieldset>:text&&<p className="field-note">{t("Aucune date complète reconnue. Indiquez-la vous-même ; aucune date ne sera inventée.")}</p>}
 <label>{t("Titre du rappel")}<input required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder={t("Répondre à l’école")}/></label>
 <div className="form-row"><label>{t("Date choisie")}<input required type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>{t("Heure choisie")}<input required type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div>
 <div className="form-row"><label>{t("Durée (minutes)")}<input required type="number" min={5} max={240} value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label><label>{t("Calendrier privé")}<Pick label={t("Calendrier privé du rappel")} value={calendarId||calendars[0]?.id||''} onChange={setCalendarId} options={calendars.map(c=>({value:c.id,label:calendarLabel(c,t)}))}/></label></div>
 <p className="field-note"><ShieldCheck size={14}/> {t("Fuseau :")} {state.settings.timezone}{t(". Le texte sera conservé dans les notes de ce calendrier privé. Vérifiez aussi le rappel dans la fiche suivante.")}</p>
 {!calendars.length&&<p role="alert">{t("Aucun calendrier personnel privé disponible.")}</p>}{error&&<p role="alert" className="information-error">{t(error)}</p>}<button className="btn primary" disabled={!calendars.length} type="submit">{t("Vérifier la fiche")}<ArrowRight size={16}/></button>
 </form></DialogContent></Dialog></>;
}
