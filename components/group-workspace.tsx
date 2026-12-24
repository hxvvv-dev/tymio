'use client';
import {useMotionTrack} from '@/hooks/use-motion-track';
import {useI18n} from '@/components/language-provider';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Plus,KeyRound,ArrowUpRight,ShieldCheck,ArrowRight,Copy,Trash2} from 'lucide-react';
import {Users,CalendarDays,Settings2} from '@/components/animated-icons';
import {toast} from 'sonner';
import {api} from './tempo-controls';
import {CalendarView} from './calendar-view';
import type {AppState,Item} from '@/lib/tempo-types';
export function GroupWorkspace({state,reload,onCreateEvent,onEdit,onCalendar}:{state:AppState;reload:()=>Promise<void>;onCreateEvent:(id:string,day?:string,hour?:number)=>void;onEdit:(i:Item)=>void;onCalendar:(id?:string)=>void}){
 const {t,intlLocale,locale}=useI18n();
 const [selected,setSelected]=useState(''),[tab,setTab]=useState('calendar'),[personal,setPersonal]=useState(false),[anchor,setAnchor]=useState(new Date()),[view,setView]=useState('three-day'),[name,setName]=useState(''),[code,setCode]=useState(''),[email,setEmail]=useState(''),[issued,setIssued]=useState(''),[invitations,setInvitations]=useState<any[]>([]),[busy,setBusy]=useState(false);
 const group=state.calendars.find(c=>c.id===selected&&c.shared),owner=group?.role==='owner';
 const tabTrack=useMotionTrack(tab,'[aria-current=page]','under');
 const heading=useRef<HTMLHeadingElement>(null);
 const focusHeading=useRef(false);

 useLayoutEffect(()=>{
  if(!focusHeading.current)return;
  focusHeading.current=false;
  heading.current?.focus();
 },[group?.id,selected]);

 useEffect(()=>{
  onCalendar(group?.id);
  return ()=>onCalendar();
 },[group?.id,onCalendar]);

 function openGroup(id:string){
  focusHeading.current=true;
  setSelected(id);
  setTab('calendar');
  setPersonal(false);
  setIssued('');
  setInvitations([]);
 }

 function closeGroup(){
  focusHeading.current=true;
  setSelected('');
  setName('');
 }

 async function act(body:unknown){setBusy(true);try{const result=await api('calendars',body);await reload();return result;}catch(e){toast.error(t((e as Error).message));return null;}finally{setBusy(false);}}
 async function loadInvites(){if(!group||!owner)return;const result=await act({action:'list_invites',calendarId:group.id});if(result)setInvitations(result.invitations);}
 const groups=state.calendars.filter(c=>c.shared);
 if(!group)return <section className="groups-home" aria-label={t("Mes groupes")}>
  <div className="groups-section-heading"><div><span className="groups-kicker">{t("VOS ESPACES PARTAGÉS")}</span><h1 ref={heading} tabIndex={-1}>{t("Une équipe. Un même agenda.")}</h1><p>{t("Retrouvez vos plannings et organisez les moments qui vous rassemblent.")}</p></div><span className="groups-count">{groups.length} {t("groupe")}{(groups.length>1||(locale==='en'&&groups.length===0))?'s':''}</span></div>
  <div className="groups-collection">{groups.map(c=><button className="team-tile" key={c.id} onClick={()=>openGroup(c.id)}><div className="team-tile-top"><span className="team-symbol"><Users size={23}/></span><span className="team-role">{c.role==='owner'?<ShieldCheck size={13}/>:<Users size={13}/>} {c.role==='owner'?t("Leader"):t("Membre")}</span></div><h3>{c.name}</h3><p>{t("Votre calendrier partagé")}</p><div className="team-tile-footer"><span><CalendarDays size={16}/>{t("Ouvrir le calendrier")}</span><ArrowUpRight size={20}/></div></button>)}{!groups.length&&<div className="groups-empty"><Users size={28}/><h3>{t("Votre prochain projet commence ensemble.")}</h3><p>{t("Créez un groupe ou rejoignez votre équipe avec un code d’invitation.")}</p></div>}</div>
  <div className="groups-section-heading groups-action-heading"><h2>{t("Faites équipe.")}</h2><p>{t("Un nouvel espace, ou une invitation à rejoindre.")}</p></div>
  <div className="groups-actions-grid">
   <section className="group-action-card"><div className="group-action-intro"><span className="group-action-icon"><Plus size={23}/></span><div><h3>{t("Créer un groupe")}</h3><p>{t("Un agenda commun pour votre équipe, votre famille ou votre prochain projet.")}</p></div></div><form className="group-action-form" onSubmit={async e=>{e.preventDefault();const result=await act({action:'create',name});if(result){openGroup(result.id);setName('');}}}><label htmlFor="new-group-name">{t("Nom du groupe")}</label><div className="group-input-row"><input id="new-group-name" aria-label={t("Nom du nouveau groupe")} placeholder={t("Ex. Équipe studio")} required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/><button className="btn primary" disabled={busy||!name.trim()}>{t("Créer")} <Plus size={16}/></button></div><small>{t("Vous pourrez ensuite inviter vos membres.")}</small></form></section>
   <section className="group-action-card group-join-card"><div className="group-action-intro"><span className="group-action-icon"><KeyRound size={22}/></span><div><h3>{t("Rejoindre un groupe")}</h3><p>{t("Vous avez une invitation ? Votre calendrier d’équipe vous attend.")}</p></div></div><form className="group-action-form" onSubmit={async e=>{e.preventDefault();let token=code.trim();try{token=new URL(token).searchParams.get('invite')||token;}catch{}const result=await act({action:'join',token});if(result){openGroup(result.calendarId);setCode('');toast.success(t("Groupe rejoint"));}}}><label htmlFor="join-group-code">{t("Code d’invitation")}</label><div className="group-input-row"><input id="join-group-code" aria-label={t("Entrer un code d’invitation")} placeholder={t("Collez votre code ou votre lien")} required value={code} onChange={e=>setCode(e.target.value)}/><button className="btn" disabled={busy||!code.trim()}>{t("Rejoindre")} <ArrowRight size={16}/></button></div><small>{t("Le code vous est transmis par le leader du groupe.")}</small></form></section>
  </div>
 </section>;
 const items=state.items.filter(i=>i.calendarId===group.id&&(!personal||!i.assigneeIds?.length||i.assigneeIds.includes(state.user.id)));
 return <section className="group-hub" aria-label={t("Groupe ")+group.name}>
  <button className="group-back" onClick={closeGroup}>{t("← Tous les groupes")}</button>
  <header className="group-hub-header"><div className="group-identity"><span className="team-symbol"><Users size={24}/></span><div><span className="groups-kicker">{t("ESPACE PARTAGÉ")}</span><h1 ref={heading} tabIndex={-1}>{group.name}</h1><p>{owner?`${group.members.length} ${t('membre')}${group.members.length>1||(locale==='en'&&group.members.length===0)?'s':''} · ${t('Vous gérez ce groupe')}`:t("Votre planning et les événements de votre équipe")}</p></div></div><span className="team-role"><ShieldCheck size={14}/>{owner?t("Leader du groupe"):t("Accès en lecture")}</span></header>
  <nav ref={tabTrack} className="group-tabs" aria-label={t("Espace groupe")}>{[{id:'calendar',name:t("Calendrier"),icon:CalendarDays},...(owner?[{id:'members',name:t("Membres"),icon:Users},{id:'invites',name:t("Invitations"),icon:KeyRound},{id:'settings',name:t("Paramètres"),icon:Settings2}]:[])].map(({id,name:label,icon:Icon})=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);if(id==='invites')void loadInvites();if(id==='settings')setName(group.name);}}><Icon size={17}/>{label}{id==='members'&&<span>{group.members.length}</span>}</button>)}</nav>
  {(tab==='calendar'||!owner)&&<div className="group-calendar-panel"><div className="group-calendar-actions"><div className="group-scope" aria-label={t("Afficher le planning")}><button aria-pressed={!personal} onClick={()=>setPersonal(false)}><Users size={15}/>{t("Tout le groupe")}</button><button aria-pressed={personal} onClick={()=>setPersonal(true)}>{t("Mon planning")}</button></div>{owner&&<button className="btn primary" onClick={()=>onCreateEvent(group.id)}><Plus size={17}/>{t("Ajouter un événement")}</button>}</div><CalendarView state={state} items={items} anchor={anchor} setAnchor={setAnchor} view={view} setView={setView} onEdit={onEdit} onCreate={owner?(day,hour)=>onCreateEvent(group.id,day,hour):undefined}/></div>}
  {owner&&tab==='members'&&<section className="group-panel"><header className="group-panel-heading"><div><h2>{t("Les membres")}</h2><p>{t("Le leader organise les événements. Les membres consultent leur planning.")}</p></div><button className="btn primary" onClick={()=>{setTab('invites');void loadInvites();}}><Plus size={16}/>{t("Inviter un membre")}</button></header><div className="group-member-list">{group.members.map(m=><div className="group-member-row" key={m.user_id}><span className="group-member-avatar">{(m.name||'M').slice(0,1).toUpperCase()}</span><div><strong>{m.name||t("Membre")}</strong><small>{m.user_id===state.user.id?t("Vous"):m.role==='owner'?t("Administrateur du groupe"):t("Accès au calendrier partagé")}</small></div><span className="team-role">{m.role==='owner'?t("Leader"):t("Lecture seule")}</span>{m.role!=='owner'&&<button disabled={busy} className="group-remove" onClick={()=>{if(confirm(t("Retirer ce membre du groupe ?")))void act({action:'member',calendarId:group.id,userId:m.user_id,role:'remove'});}}>{t("Retirer")}</button>}</div>)}</div></section>}
  {owner&&tab==='invites'&&<div className="group-settings-grid"><section className="group-panel"><header className="group-panel-heading"><div><h2>{t("Inviter dans le groupe")}</h2><p>{t("Créez un code à partager, ou adressez une invitation à un compte déjà inscrit.")}</p></div></header><form className="group-action-form" onSubmit={async e=>{e.preventDefault();const result=await act({action:'invite',calendarId:group.id,email:email||undefined});if(result){setIssued(result.code||result.url);await loadInvites();}}}><label htmlFor="group-invite-email">{t("Adresse e-mail")} <span className="group-optional">{t("· facultatif")}</span></label><div className="group-input-row"><input id="group-invite-email" type="email" aria-label={t("Adresse du membre (facultatif)")} placeholder={t("prenom@exemple.fr")} value={email} onChange={e=>setEmail(e.target.value)}/></div><button className="btn primary group-form-submit" disabled={busy}><Plus size={16}/>{t("Générer une invitation")}</button><small>{t("Valable 7 jours, pour une seule personne.")}</small></form>{issued&&<div className="group-issued"><label htmlFor="group-issued-code">{t("Votre code à partager")}</label><input id="group-issued-code" aria-label={t("Code généré")} readOnly value={issued} onFocus={e=>e.target.select()}/><button className="btn" onClick={async()=>{try{await navigator.clipboard.writeText(issued);toast.success(t("Code copié"));}catch{toast.error(t("Sélectionnez le code pour le copier."));}}}><Copy size={15}/>{t("Copier le code")}</button></div>}</section><section className="group-panel"><header className="group-panel-heading"><div><h2>{t("Invitations récentes")}</h2><p>{t("Consultez leur état et gardez le contrôle des accès.")}</p></div></header>{!invitations.length?<div className="group-panel-empty"><KeyRound size={25}/><p>{busy?t("Chargement…"):t("Aucune invitation pour le moment.")}</p></div>:<div className="group-invite-list">{invitations.map(inv=>{const expired=new Date(inv.expires_at).getTime()<Date.now();return <div className="group-invite-row" key={inv.token}><span className="group-invite-icon"><KeyRound size={17}/></span><div><strong>{inv.used_by?t("Invitation acceptée"):inv.revoked?t("Invitation révoquée"):expired?t("Invitation expirée"):t("Invitation disponible")}</strong><small>{t("Expiration le")} {new Date(inv.expires_at).toLocaleDateString(intlLocale)}</small></div>{!inv.used_by&&!inv.revoked&&!expired&&<button className="text-btn" disabled={busy} onClick={async()=>{if(await act({action:'revoke',calendarId:group.id,token:inv.token}))await loadInvites();}}>{t("Révoquer")}</button>}</div>;})}</div>}</section></div>}
  {owner&&tab==='settings'&&<div className="group-settings-stack"><section className="group-panel"><header className="group-panel-heading"><div><h2>{t("Informations du groupe")}</h2><p>{t("Un nom clair pour retrouver votre espace facilement.")}</p></div></header><form className="group-action-form" onSubmit={async e=>{e.preventDefault();if(await act({action:'rename',calendarId:group.id,name}))toast.success(t("Nom du groupe mis à jour"));}}><label htmlFor="group-rename">{t("Nom du groupe")}</label><div className="group-input-row"><input id="group-rename" aria-label={t("Nouveau nom du groupe")} value={name} required maxLength={80} onChange={e=>setName(e.target.value)}/><button className="btn primary" disabled={busy||!name.trim()||name===group.name}>{t("Enregistrer")}</button></div></form></section><section className="group-panel group-danger-panel"><div><h2>{t("Supprimer ce groupe")}</h2><p>{t("Le calendrier partagé et ses événements seront supprimés pour tous les membres.")}</p></div><button className="btn group-danger-button" disabled={busy} onClick={async()=>{if(confirm(t("Supprimer le groupe et tous ses événements ?"))&&await act({action:'delete',calendarId:group.id})){closeGroup();}}}><Trash2 size={16}/>{t("Supprimer le groupe")}</button></section></div>}
 </section>;
}
