'use client';
import {useMotionTrack} from '@/hooks/use-motion-track';
import {useI18n} from '@/components/language-provider';
import {calendarLabel} from '@/lib/i18n/workspace';

import type {ComponentType} from 'react';
import {Plus, History, ChevronRight, Building2, UserRound, LockKeyhole} from 'lucide-react';
import {Settings} from './animated-icons';
import {Sidebar, SidebarHeader, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuItem, SidebarMenuButton, useSidebar} from './ui/sidebar';
import {Checkbox} from './ui/checkbox';
import {DockHint, SidebarExpandButton} from './sidebar-controls';
import {WorkspaceMiniCalendar} from './workspace-context';
import type {AppState} from '@/lib/tempo-types';

type NavigationEntry={id: string; name: string; icon: ComponentType<{size?: number}>};
type Props={state: AppState; page: string; navigation: readonly NavigationEntry[]; anchor: Date; hidden: string[]; onHidden: (ids: string[])=>void; onMonth: (date: Date)=>void; onDay: (date: Date)=>void; onPage: (page: string)=>void; onCreate: ()=>void; onMio: ()=>void};

export function WorkspaceSidebar({state, page, navigation, anchor, hidden, onHidden, onMonth, onDay, onPage, onCreate, onMio}: Props) {
 const {t}=useI18n();
 const {state: sidebarState,isMobile}=useSidebar();
 const menuTrack=useMotionTrack(page,'[aria-current=page]','side');
 const footerTrack=useMotionTrack(page,'[aria-current=page]','side');
 const compact=sidebarState==='collapsed'&&!isMobile;
 const businessLabel=state.access?.business?t("Ouvrir Tymio Business"):t("Découvrir Tymio Business","Explore Tymio Business");
 const createLabel=page==='tasks'?t("Nouvelle tâche"):t("Nouvel événement");
 const taskCount=state.items.filter(item=>item.kind==='task'&&item.status!=='done').length;
 const initial=(state.settings.name==='Mon espace'?'T':state.settings.name[0]||'T').toUpperCase();
 return <Sidebar className="tempo-sidebar tymio-dock" variant="floating" collapsible="icon" aria-label={t("Navigation personnelle")} data-compact={compact}>
  <SidebarHeader>
   <div className="dock-heading"><a href="/" className="brand" aria-label={t("Tymio, mon espace")}><img className="tymio-brand-logo" src="/tymio-logo.png" alt="" width={36} height={39}/><span className="dock-label">tymio.</span></a><SidebarExpandButton/></div>
   <nav className="workspace-switcher" aria-label={t("Choisir mon espace")}><a href="/" aria-current="page" className="dock-personal-space"><UserRound size={16}/><span>{t("Personnel")}</span></a><DockHint label={businessLabel} show={compact}><a href="/business" aria-label={businessLabel}>{state.access?.business?<Building2 size={16}/>:<LockKeyhole size={15}/>}<span className="dock-label">Business</span></a></DockHint></nav>
  </SidebarHeader>
  <SidebarContent>
   <DockHint label={createLabel} show={compact}><button type="button" data-sidebar-action className="btn primary workspace-create" aria-label={createLabel} onClick={onCreate}><Plus size={19}/><span className="dock-label">{createLabel}</span></button></DockHint>
   <p className="nav-section-label"><span className="dock-label">{t("Votre quotidien")}</span></p>
   <SidebarMenu ref={menuTrack} aria-label={t("Navigation de votre espace")}>
    {navigation.map(({id,name,icon:Icon})=>{
     const locked=id==='documents'&&!state.access?.mailDocuments;
     const hint=locked?t("Documents · Tymio Pro et Business","Documents · Tymio Pro and Business"):name;
     return <SidebarMenuItem key={id}>
      <SidebarMenuButton data-sidebar-action isActive={page===id} aria-current={page===id?'page':undefined} aria-label={name} aria-description={locked?hint:undefined} className="nav-item" onClick={()=>onPage(id)}>
       <Icon size={19}/><span className="dock-label">{name}</span>
       {locked&&!compact&&<LockKeyhole className="documents-lock" aria-hidden="true"/>}
       {id==='tasks'&&taskCount>0&&<span className="nav-count" aria-hidden="true">{taskCount}</span>}
      </SidebarMenuButton>
     </SidebarMenuItem>;
    })}
   </SidebarMenu>
   <div className="dock-expanded-content">
    <details className="calendar-filters" open><summary>{t("Mes calendriers")} <ChevronRight size={14}/></summary><div>{state.calendars.map(calendar=><label className="calendar-label" key={calendar.id}><Checkbox checked={!hidden.includes(calendar.id)} onCheckedChange={visible=>onHidden(visible?hidden.filter(id=>id!==calendar.id):[...hidden,calendar.id])} style={{color:calendar.color}}/>{calendarLabel(calendar,t)}</label>)}</div></details>
    <WorkspaceMiniCalendar anchor={anchor} timezone={state.settings.timezone} onMonth={onMonth} onChoose={onDay}/>
    {!state.access?.paid&&!state.access?.pilot&&<a className="free-plan-link" href="/abonnement">{t("Tymio Gratuit")} <span>{t("Découvrir Tymio Pro")}</span></a>}
   </div>
  </SidebarContent>
  <SidebarFooter>

   <SidebarMenu ref={footerTrack}>{[{id:'history',name:t("Historique"),icon:History},{id:'settings',name:t("Réglages"),icon:Settings}].map(({id,name,icon:Icon})=><SidebarMenuItem key={id}><SidebarMenuButton data-sidebar-action className="nav-item" isActive={page===id} aria-current={page===id?'page':undefined} aria-label={name} onClick={()=>onPage(id)}><Icon size={18}/><span className="dock-label">{name}</span></SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu>
   <DockHint label={t("Mon compte")} show={compact}><a href="/compte" className="profile" aria-label={t("Mon compte")}><span className="avatar">{initial}</span><span className="dock-label">{state.settings.name==='Mon espace'?t('Mon espace'):state.settings.name}<small>{state.local?t("Version locale"):t("Espace personnel")}</small></span><ChevronRight size={15} className="dock-label dock-profile-arrow"/></a></DockHint>
  </SidebarFooter>
 </Sidebar>;
}
