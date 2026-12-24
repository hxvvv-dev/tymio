import type {SVGProps} from 'react';
type Props=SVGProps<SVGSVGElement>&{size?:number|string};
type Kind='calendar'|'check'|'groups'|'documents'|'mail'|'bell'|'settings'|'search'|'sun'|'mic'|'sparkles';
/** Shared 24px geometry. Motion follows intent and never changes the control's hit area. */
function Icon({kind,size=24,className='',...props}:Props&{kind:Kind}){
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={`motion-icon motion-icon--${kind} ${className}`} {...props}>
 {kind==='calendar'&&<><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/><g className="icon-page"><path d="M7 14h3m4 0h3m-10 3h3"/><path d="m14 17 1.3 1.3L18 16"/></g></>}
 {kind==='check'&&<><rect x="3" y="3" width="18" height="18" rx="5"/><path className="icon-draw" pathLength="1" d="m7 12 3.2 3.2L17 8.5"/></>}
 {kind==='groups'&&<><g className="icon-person-left"><circle cx="8" cy="7" r="3"/><path d="M2 20v-2a6 6 0 0 1 12 0v2"/></g><g className="icon-person-right"><path d="M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 4 4v2"/></g></>}
 {kind==='documents'&&<><path className="icon-document" d="M8 13V3h7l3 3v7M14 3v4h4M11 10h4"/><path d="M3 8h3l2 4h13l-2 9H4L2 9Z"/></>}
 {kind==='mail'&&<><rect x="3" y="6" width="18" height="14" rx="3"/><path className="icon-flap" d="m3 7 9 7 9-7"/><path d="m3 19 5-5m13 5-5-5"/></>}
 {kind==='bell'&&<g className="icon-bell"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/><path d="M12 2V1"/></g>}
 {kind==='settings'&&<g className="icon-gear"><path d="m10 3 .5-1h3l.5 2 2 .9 2-.7 2 2-.8 2 1 2 1.8.4v3l-2 .5-.9 2 .7 2-2 2-2-.8-2 1-.4 1.7h-3l-.5-2-2-.9-2 .7-2-2 .8-2-1-2L2 13.5v-3l2-.5.9-2-.7-2 2-2 2 .8 2-1Z"/><circle cx="12" cy="12" r="3"/></g>}
 {kind==='search'&&<g className="icon-search"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></g>}
 {kind==='sun'&&<><circle cx="12" cy="12" r="4"/><g className="icon-rays"><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></g></>}
 {kind==='mic'&&<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M6 10v2a6 6 0 0 0 12 0v-2M12 18v4m-3 0h6"/><path className="icon-signal" d="M3 9v4m18-4v4"/></>}
 {kind==='sparkles'&&<><path className="icon-star" d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4Z"/><path d="M20 2v4m-2-2h4"/></>}
 </svg>;
}
export const CalendarDays=(p:Props)=><Icon kind="calendar" {...p}/>;
export const CheckCheck=(p:Props)=><Icon kind="check" {...p}/>;
export const Users=(p:Props)=><Icon kind="groups" {...p}/>;
export const FileText=(p:Props)=><Icon kind="documents" {...p}/>;
export const Mail=(p:Props)=><Icon kind="mail" {...p}/>;
export const Bell=(p:Props)=><Icon kind="bell" {...p}/>;
export const Settings=(p:Props)=><Icon kind="settings" {...p}/>;
export const Settings2=Settings;
export const Search=(p:Props)=><Icon kind="search" {...p}/>;
export const Sun=(p:Props)=><Icon kind="sun" {...p}/>;
export const Mic=(p:Props)=><Icon kind="mic" {...p}/>;
export const Sparkles=(p:Props)=><Icon kind="sparkles" {...p}/>;
