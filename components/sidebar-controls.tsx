'use client';

import {type ReactElement} from 'react';
import {ChevronLeft, X} from 'lucide-react';
import {useSidebar} from './ui/sidebar';
import {useI18n} from './language-provider';

export function DockHint({children}: {label: string; show: boolean; children: ReactElement}) {
 return children;
}

export function SidebarExpandButton() {
 const {t}=useI18n();
 const {state, isMobile, openMobile, toggleSidebar, sidebarId}=useSidebar();
 const expanded=isMobile?openMobile:state==='expanded';
 const label=t(isMobile?'Fermer le menu':expanded?'Réduire le menu':'Déplier le menu');
 return <DockHint label={label} show={!isMobile}><button type="button" className="dock-toggle" aria-label={label} aria-expanded={expanded} aria-controls={sidebarId} onClick={toggleSidebar}>{isMobile?<X size={18}/>:<ChevronLeft size={18} className={expanded?'':'is-reversed'}/>}</button></DockHint>;
}
