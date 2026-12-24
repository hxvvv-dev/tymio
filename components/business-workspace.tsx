'use client';

import {BusinessUpgrade} from './business-upgrade';
import {useMotionTrack} from '@/hooks/use-motion-track';
import {useI18n} from '@/components/language-provider';
import {translateBrowser,type Translator} from '@/lib/i18n';
import {auditDetail,movementReason} from '@/lib/i18n/business';

import {useCallback,useEffect,useMemo,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {AlertCircle,ArrowDownLeft,ArrowLeft,ArrowRight,ArrowUpDown,ArrowUpRight,Archive,Building2,Check,ChevronDown,ChevronLeft,ChevronRight,ClipboardList,Copy,Download,Edit3,History,LayoutDashboard,Loader2,Package,Plus,RefreshCw,Search,Settings2,ShieldCheck,Sparkles,Truck,Upload,UserPlus,Users,Warehouse,X} from 'lucide-react';
import {ThemeToggle} from '@/components/appearance';
import {DockHint} from '@/components/sidebar-controls';
import {Pick} from '@/components/tempo-controls';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuLabel,DropdownMenuSeparator,DropdownMenuTrigger} from '@/components/ui/dropdown-menu';
import {BusinessMio} from '@/components/business-mio';
import {BusinessRecoveryPanel,BusinessTransferNotice,BusinessTransferPanel} from '@/components/business-continuity';
import {businessMetrics,businessMoney,businessRoleLabels,businessLimits,productFieldsSchema,contactFieldsSchema,type BusinessState,type BusinessCommand,type BusinessResult,type BusinessCompany,type BusinessProduct,type BusinessContact,type BusinessRole,type BusinessProductFields,type BusinessContactFields} from '@/lib/business-domain';
import type {BusinessSection} from '@/lib/business-mio';

const navigation=[
 {id:'dashboard',name:'Tableau de bord',icon:LayoutDashboard},
 {id:'mio',name:'Mio Business',icon:Sparkles},
 {id:'products',name:'Produits et stocks',icon:Package},
 {id:'customers',name:'Clients',icon:Users},
 {id:'suppliers',name:'Fournisseurs',icon:Truck},
 {id:'team',name:'Collaborateurs',icon:UserPlus},
 {id:'audit',name:'Journal d’activité',icon:History},
 {id:'settings',name:'Paramètres',icon:Settings2},
] as const;
const sections=navigation.map(n=>n.id);
const dateTime=(intlLocale:string,value:string,timezone='Europe/Paris')=>new Date(value).toLocaleString(intlLocale,{timeZone:timezone,dateStyle:'short',timeStyle:'short'});
const roleOptions=(t:Translator)=>(['manager','sales','accountant','employee'] as const).map(role=>({value:role,label:t(businessRoleLabels[role])}));
type InviteRole=Exclude<BusinessRole,'owner'>;
type Mutation=(command:BusinessCommand)=>Promise<BusinessResult>;
type Modal={kind:'deleteCompany';company:BusinessCompany}|{kind:'company';company?:BusinessCompany}|{kind:'join'}|{kind:'product';product?:BusinessProduct}|{kind:'contact';contactKind:'customer'|'supplier';contact?:BusinessContact}|{kind:'stock';product:BusinessProduct}|{kind:'invite'}|{kind:'import';target:'products'|'contacts'}|{kind:'confirm';title:string;description:string;command:BusinessCommand};

function fromLocation(){
 const params=new URLSearchParams(window.location.search),view=params.get('view');
 return {companyId:params.get('company')||'',section:sections.includes(view as BusinessSection)?view as BusinessSection:'dashboard' as BusinessSection};
}
function updateLocation(companyId:string,section:BusinessSection,replace=false){
 const url=new URL(window.location.href);url.searchParams.delete('company');url.searchParams.delete('view');
 if(companyId)url.searchParams.set('company',companyId);if(section!=='dashboard')url.searchParams.set('view',section);
 window.history[replace?'replaceState':'pushState'](null,'',url.pathname+url.search);
}
function Field({label,hint,children}:{label:string;hint?:string;children:ReactNode}){return <label className="biz-field"><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>;}
function FormError({message}:{message:string}){return message?<div className="biz-form-error" role="alert"><AlertCircle size={15}/><span>{message}</span></div>:null;}
function Empty({title,description,icon:Icon=Package,children,compact=false}:{title:string;description:string;icon?:typeof Package;children?:ReactNode;compact?:boolean}){return <div className={'biz-empty'+(compact?' is-compact':'')}><Icon aria-hidden="true"/><h3>{title}</h3><p>{description}</p>{children}</div>;}
function StockTag({product}:{product:BusinessProduct}){const {t}=useI18n();return <span className={'biz-tag '+(product.archived?'':product.quantity===0?'is-out':product.quantity<=product.minStock?'is-low':'is-good')}>{product.archived?t('Archivé'):product.quantity===0?t('En rupture'):product.quantity<=product.minStock?t('Stock bas'):t('Disponible')}</span>;}
function downloadJson(value:unknown,name:string){const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);}
function decimal(value:string,label:string){const normalized=value.trim().replace(',','.');if(!/^\d+(\.\d{1,2})?$/.test(normalized))throw new Error(translateBrowser(`${label} : saisissez un montant positif avec deux décimales au maximum.`,`${label} must be a positive number with up to two decimal places.`));const [whole,fraction='']=normalized.split('.');return Number(whole)*100+Number(fraction.padEnd(2,'0'));}
const errorMessage=(error:unknown)=>error instanceof Error?error.message:translateBrowser('Impossible de terminer cette action. Réessayez.');

export function BusinessWorkspace(){
 const {t,intlLocale}=useI18n();
 const [state,setState]=useState<BusinessState|null>(null),[companyId,setCompanyId]=useState(''),[section,setSection]=useState<BusinessSection>('dashboard'),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[signedOut,setSignedOut]=useState(false),[modal,setModal]=useState<Modal|null>(null),[busy,setBusy]=useState(false);
 const [upgradeRequired,setUpgradeRequired]=useState(false);
 const [sidebarCollapsed,setSidebarCollapsed]=useState(false),[compactViewport,setCompactViewport]=useState(false);
 useEffect(()=>{
  try{setSidebarCollapsed(window.localStorage.getItem('tymio-business-sidebar')==='collapsed');}catch{/* Keep navigation available without storage. */}
  const query=window.matchMedia('(max-width: 780px)'),sync=()=>setCompactViewport(query.matches);
  sync();query.addEventListener('change',sync);return()=>query.removeEventListener('change',sync);
 },[]);
 function toggleSidebar(){
  const next=!sidebarCollapsed;setSidebarCollapsed(next);
  try{window.localStorage.setItem('tymio-business-sidebar',next?'collapsed':'expanded');}catch{/* The current choice still works. */}
 }
 const showDockHints=sidebarCollapsed&&!compactViewport;
 const epoch=useRef(0),controller=useRef<AbortController|null>(null),mutationLock=useRef(false),companyRef=useRef(''),mainRef=useRef<HTMLElement|null>(null);
 const companySwitchRef=useRef<HTMLButtonElement>(null),dialogOpener=useRef<HTMLElement|null>(null);
 const load=useCallback(async(selected:string,autoSelect=false)=>{
  const turn=++epoch.current;controller.current?.abort();controller.current=new AbortController();setLoading(true);setError('');setSignedOut(false);
  try{
   const response=await fetch('/api/business'+(selected?'?companyId='+encodeURIComponent(selected):''),{cache:'no-store',signal:controller.current.signal});
   const data=await response.json() as BusinessState&{error?:string};if(turn!==epoch.current)return;
   setUpgradeRequired(response.status===402);
   if(response.status===402){
    setModal(null);
    setState(null);
    setNotice('');
    return;
   }
   if(!response.ok){if(response.status===401)setSignedOut(true);throw new Error(data.error||translateBrowser('Impossible de charger votre espace.'));}
   if(autoSelect&&!data.company&&data.companies.length){const first=data.companies[0].id;companyRef.current=first;setCompanyId(first);updateLocation(first,fromLocation().section,true);return;}
   setState(data);
  }catch(err){if(turn===epoch.current&&(err as Error).name!=='AbortError'){setError(errorMessage(err));setState(null);}}
  finally{if(turn===epoch.current)setLoading(false);}
 },[]);
 useEffect(()=>{const initial=fromLocation();companyRef.current=initial.companyId;setCompanyId(initial.companyId);setSection(initial.section);if(!initial.companyId)void load('',true);const pop=()=>{const next=fromLocation(),sameCompany=next.companyId===companyRef.current;companyRef.current=next.companyId;setCompanyId(next.companyId);setSection(next.section);setModal(null);setNotice('');if(!next.companyId){setState(null);void load('',true);}else if(sameCompany)void load(next.companyId);};window.addEventListener('popstate',pop);return()=>{epoch.current++;controller.current?.abort();window.removeEventListener('popstate',pop);};},[load]);
 useEffect(()=>{if(!companyId)return;setState(null);setModal(null);void load(companyId);},[companyId,load]);
 function selectCompany(id:string){if(busy||id===companyRef.current)return;companyRef.current=id;setCompanyId(id);setSection('dashboard');setNotice('');setState(null);updateLocation(id,'dashboard');}
 function navigate(next:BusinessSection){
  if(next===section)return;
  setSection(next);setNotice('');updateLocation(companyRef.current,next);
  mainRef.current?.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:'instant'});
 }
 function openModal(next:Modal,opener=document.activeElement){
  dialogOpener.current=opener instanceof HTMLElement?opener:null;
  setModal(next);
 }
 function restoreDialogFocus(){
  const opener=dialogOpener.current;
  dialogOpener.current=null;
  if(opener?.isConnected&&opener!==document.body&&!opener.matches(':disabled'))opener.focus({preventScroll:true});
  else mainRef.current?.focus({preventScroll:true});
 }
 const run:Mutation=async command=>{
  if(mutationLock.current)throw new Error(t('Une action est déjà en cours.'));mutationLock.current=true;setBusy(true);setNotice('');
  try{const response=await fetch('/api/business',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}),data=await response.json() as BusinessResult&{error?:string};if(!response.ok)throw new Error(data.error||t('Enregistrement impossible.'));return data;}
  finally{mutationLock.current=false;setBusy(false);}
 };
 async function afterDeletion(){
  setModal(null);
  setState(null);
  companyRef.current='';
  setCompanyId('');
  setSection('dashboard');
  updateLocation('','dashboard',true);
  await load('',true);
  setNotice(t('Entreprise supprimée.','Company deleted.'));
 }
 async function changed(result?:BusinessResult){
  const id=result?.companyId||companyRef.current;
  if(id&&id!==companyRef.current){companyRef.current=id;setState(null);setCompanyId(id);setSection('dashboard');updateLocation(id,'dashboard');}
  else await load(id,!id);
  setNotice(t('Vos modifications sont enregistrées.'));
 }
 const allowed=state?.permissions||[],can=(permission:BusinessState['permissions'][number])=>allowed.includes(permission);
 const visibleNavigation=navigation.filter(({id})=>{

  if(id==='customers')return can('contacts.customers');
  if(id==='suppliers')return can('contacts.suppliers');
  if(id==='audit')return can('audit.read');
  if(id==='team')return can('team.manage');
  return true;
 }).map(item=>({...item,name:t(item.name)}));
 const navTrack=useMotionTrack(section,'[aria-current=page]','side');
 const activeSection=visibleNavigation.some(n=>n.id===section)?section:'dashboard';
 const activeName=visibleNavigation.find(n=>n.id===activeSection)!.name;
 async function exportData(){if(!state?.company)return;setError('');try{const response=await fetch('/api/business?companyId='+encodeURIComponent(state.company.id)+'&export=1',{cache:'no-store'}),data=await response.json() as Record<string,unknown>&{error?:string};if(!response.ok)throw new Error(data.error||t('Export indisponible.'));downloadJson(data,'tymio-business-'+state.company.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.json');setNotice(t('Export téléchargé. Il contient les données accessibles à votre rôle.'));}catch(err){setError(errorMessage(err));}}
 function requestArchive(entity:BusinessProduct|BusinessContact,kind:'product'|'contact'){
  if(!state?.company)return;openModal({kind:'confirm',title:entity.archived?t('Réactiver cette fiche ?'):t('Archiver cette fiche ?'),description:kind==='product'?t('L’historique des mouvements reste conservé. Un produit en stock doit être ramené à zéro avant archivage.'):t('La fiche et son historique sont conservés. Elle disparaît des listes actives.'),command:kind==='product'?{action:'archive_product',companyId:state.company.id,id:entity.id,version:entity.version,archived:!entity.archived}:{action:'archive_contact',companyId:state.company.id,id:entity.id,version:entity.version,archived:!entity.archived}});
 }
 if(upgradeRequired)return <BusinessUpgrade/>;
 return <div className="biz-app biz-dock-layout" data-sidebar-state={sidebarCollapsed?'collapsed':'expanded'}>
  <a className="biz-skip" href="#business-main">{t('Aller au contenu')}</a>
  <aside id="business-sidebar" className="biz-sidebar biz-dock" aria-label={t('Navigation Tymio Business')}>
   <div className="biz-dock-header">
    <a href="/business" className="biz-brand" aria-label="Tymio Business"><img src="/tymio-logo.png" alt=""/><div><strong>tymio.</strong><span>Business</span></div></a>
    <DockHint label={sidebarCollapsed?t('Déplier le menu'):t('Replier le menu')} show={showDockHints}>
     <button type="button" className="biz-dock-toggle" onClick={toggleSidebar} aria-label={sidebarCollapsed?t('Déplier le menu'):t('Replier le menu')} aria-expanded={!sidebarCollapsed} aria-controls="business-sidebar"><ChevronLeft size={17} aria-hidden="true"/></button>
    </DockHint>
   </div>
   <DockHint label={t('Demander à Mio Business')} show={showDockHints}>
    <button className="biz-dock-mio" type="button" disabled={!state?.company||busy} onClick={()=>navigate('mio')} aria-label={t('Demander à Mio Business')} aria-current={activeSection==='mio'?'page':undefined}>
     <span className="biz-dock-mio-orb" aria-hidden="true"><img src="/tymio-logo.png" alt="" width={26} height={32}/></span><span className="biz-dock-copy"><strong>{t('Demander à Mio')}</strong><small>{t('Votre assistant Business')}</small></span><Sparkles className="biz-dock-mio-spark" size={15} aria-hidden="true"/>
    </button>
   </DockHint>
   {state&&<DropdownMenu>
    <DockHint label={state?.company?.name?state.company.name+' '+t('· Changer d’entreprise'):t('Créer ou rejoindre une entreprise')} show={showDockHints}>
     <DropdownMenuTrigger asChild><button ref={companySwitchRef} className="biz-company-switch" disabled={busy} aria-label={t('Changer d’entreprise')}><i className="biz-company-icon"><Building2 size={17}/></i><span className="biz-dock-copy"><strong>{state?.company?.name||t('Mon entreprise')}</strong><small>{state?.company?t(businessRoleLabels[state.company.role]):t('Créer ou rejoindre')}</small></span><ChevronDown size={14}/></button></DropdownMenuTrigger>
    </DockHint>
    <DropdownMenuContent align="start" side={showDockHints?'right':'bottom'} className="biz-company-menu"><DropdownMenuLabel>{t('Vos entreprises')}</DropdownMenuLabel>{state?.companies.map(company=><DropdownMenuItem key={company.id} onSelect={()=>selectCompany(company.id)}><Building2 size={15}/><span>{company.name}</span>{company.id===companyId&&<Check size={14}/>}</DropdownMenuItem>)}<DropdownMenuSeparator/>
     {state.company&&can('team.manage')&&<DropdownMenuItem onSelect={()=>openModal({kind:'invite'},companySwitchRef.current)}><UserPlus size={15}/>{t('Créer un code d’invitation','Create an invitation code')}</DropdownMenuItem>}
     <DropdownMenuItem onSelect={()=>openModal({kind:'company'},companySwitchRef.current)}><Plus size={15}/>{t('Créer une entreprise')}</DropdownMenuItem><DropdownMenuItem onSelect={()=>openModal({kind:'join'},companySwitchRef.current)}><UserPlus size={15}/>{t('Rejoindre une entreprise')}</DropdownMenuItem><DropdownMenuSeparator/><DropdownMenuItem asChild><a href="/"><ArrowLeft size={15}/>{t('Espace personnel')}</a></DropdownMenuItem></DropdownMenuContent>
   </DropdownMenu>}
   <p className="biz-nav-label">{t('Votre entreprise')}</p>
   <nav ref={navTrack} className="biz-nav" aria-label={t('Outils de l’entreprise')}>{visibleNavigation.map(({id,name,icon:Icon})=><DockHint key={id} label={name} show={showDockHints}><button className={id==='mio'?'biz-nav-mobile-mio':id==='audit'||id==='settings'?'biz-nav-management':undefined} type="button" disabled={!state?.company||busy} aria-label={name} aria-current={activeSection===id?'page':undefined} onClick={()=>navigate(id)}><Icon size={19} aria-hidden="true"/><span className="biz-dock-copy">{name}</span>{id==='products'&&state?.products.some(p=>!p.archived&&p.quantity<=p.minStock)&&<span className="biz-nav-count" aria-label={t('Produits à réapprovisionner')}>{state.products.filter(p=>!p.archived&&p.quantity<=p.minStock).length}</span>}</button></DockHint>)}</nav>
   <footer className="biz-side-footer">
    <div className="biz-sidebar-note"><ShieldCheck size={17} aria-hidden="true"/><p>{t('Un espace, les bons accès.')}</p></div>
    <DockHint label={t('Mon espace personnel')} show={showDockHints}><a className="biz-personal-link" href="/" aria-label={t('Mon espace personnel')}><ArrowLeft size={19} aria-hidden="true"/><span className="biz-dock-copy">{t('Mon espace personnel')}</span></a></DockHint>
   </footer>
  </aside>
  <div className="biz-main">
   <header className="biz-topbar"><div className="biz-breadcrumb"><span>Business</span><ChevronRight size={12}/><strong>{state?.company?activeName:t('Bienvenue')}</strong></div><div className="biz-top-actions">{state?.company&&<span className="biz-role">{t(businessRoleLabels[state.company.role])}</span>}<button type="button" className="biz-icon-btn" aria-label={t('Actualiser les données')} disabled={loading||busy} onClick={()=>void load(companyRef.current,!companyRef.current)}><RefreshCw size={16} className={loading?'biz-spin':''}/></button><ThemeToggle/></div></header>
   <main ref={mainRef} id="business-main" tabIndex={-1} className="biz-content">
    {error&&<div className="biz-banner is-error" role="alert"><AlertCircle size={17}/><span>{error}</span>{signedOut?<a className="biz-btn" href="/connexion?next=%2Fbusiness">{t('Se connecter')}</a>:<button className="biz-btn is-small" onClick={()=>void load(companyRef.current,!companyRef.current)}>{t('Réessayer')}</button>}</div>}
    {notice&&<div className="biz-banner is-success" role="status"><Check size={17}/><span>{notice}</span><button className="biz-icon-btn" aria-label={t('Fermer le message')} onClick={()=>setNotice('')}><X size={14}/></button></div>}
    {loading&&!state?<><div className="biz-loading" role="status"><Loader2 size={18} className="biz-spin"/>{t('Ouverture de votre espace…')}</div></>:state&&!state.company?<Welcome state={state} onCreate={()=>openModal({kind:'company'})} onJoin={()=>openModal({kind:'join'})} onRestored={id=>changed({ok:true,companyId:id})}/>:state?.company?<div className="biz-page" key={activeSection+':'+state.company.id}>
     {activeSection!=='settings'&&<BusinessTransferNotice state={state} onOpenSettings={()=>navigate('settings')}/>}
     {activeSection!=='mio'&&<div className="biz-heading" key={activeSection}><div><p className="biz-kicker">{activeSection==='dashboard'?new Date().toLocaleDateString(intlLocale,{timeZone:state.company.timezone,weekday:'long',day:'numeric',month:'long'}):state.company.name}</p><h1>{activeSection==='dashboard'?t('Votre activité, d’un coup d’œil.'):activeName}</h1><p>{({dashboard:t('Les bons repères pour commencer la journée.'),mio:t('Votre assistant connecté aux données de cette entreprise.'),products:t('Un catalogue fiable. Des mouvements de stock traçables.'),customers:t('Vos relations clients, au même endroit.'),suppliers:t('Les partenaires qui font avancer votre activité.'),team:t('Les bonnes personnes, avec les bons accès.'),audit:t('Retrouvez les changements et leurs auteurs.'),settings:t('Un espace à votre image, des données sous votre contrôle.')} as Record<BusinessSection,string>)[activeSection]}</p></div><div className="biz-heading-actions">
      {activeSection==='dashboard'&&can('team.manage')&&<button className="biz-btn" onClick={()=>openModal({kind:'invite'})}><UserPlus size={15}/>{t('Créer un code d’invitation','Create an invitation code')}</button>}
      {activeSection==='dashboard'&&<button className="biz-btn is-primary" onClick={()=>navigate('mio')}><Sparkles size={15}/>{t('Demander à Mio')}</button>}
      {activeSection==='products'&&<>{can('data.import')&&<button className="biz-btn" onClick={()=>openModal({kind:'import',target:'products'})}><Upload size={15}/>{t('Importer')}</button>}{can('products.write')&&<button className="biz-btn is-primary" onClick={()=>openModal({kind:'product'})}><Plus size={16}/>{t('Nouveau produit')}</button>}</>}
      {(activeSection==='customers'||activeSection==='suppliers')&&<>{can('data.import')&&<button className="biz-btn" onClick={()=>openModal({kind:'import',target:'contacts'})}><Upload size={15}/>{t('Importer')}</button>}{can('contacts.write')&&<button className="biz-btn is-primary" onClick={()=>openModal({kind:'contact',contactKind:activeSection==='customers'?'customer':'supplier'})}><Plus size={16}/>{activeSection==='customers'?t('Nouveau client'):t('Nouveau fournisseur')}</button>}</>}
      {activeSection==='team'&&can('team.manage')&&<button className="biz-btn is-primary" onClick={()=>openModal({kind:'invite'})}><UserPlus size={15}/>{t('Créer un code d’invitation','Create an invitation code')}</button>}
     </div></div>}
     {activeSection==='dashboard'&&<Dashboard state={state} onNavigate={navigate} onCreateProduct={()=>openModal({kind:'product'})} onInvite={()=>openModal({kind:'invite'})}/>}
     {activeSection==='products'&&<Products state={state} onEdit={product=>openModal({kind:'product',product})} onStock={product=>openModal({kind:'stock',product})} onArchive={product=>requestArchive(product,'product')} onCreate={()=>openModal({kind:'product'})}/>}
     {(activeSection==='customers'||activeSection==='suppliers')&&<Contacts state={state} kind={activeSection==='customers'?'customer':'supplier'} onEdit={contact=>openModal({kind:'contact',contactKind:contact.kind,contact})} onArchive={contact=>requestArchive(contact,'contact')} onCreate={()=>openModal({kind:'contact',contactKind:activeSection==='customers'?'customer':'supplier'})}/>}
     {activeSection==='team'&&<Team state={state} busy={busy} run={run} onChanged={changed} onConfirm={openModal} onInvite={()=>openModal({kind:'invite'})}/>}
     {activeSection==='audit'&&<Audit state={state}/>}
     {activeSection==='settings'&&<Settings state={state} onDelete={()=>openModal({kind:'deleteCompany',company:state.company!})} onEdit={()=>openModal({kind:'company',company:state.company!})} onExport={()=>void exportData()} onCreate={()=>openModal({kind:'company'})} onRestored={id=>changed({ok:true,companyId:id})} onChanged={()=>changed()}/>}
     {activeSection==='mio'&&<BusinessMio state={state} onNavigate={navigate} onChanged={()=>void changed()}/>}
    </div>:null}
   </main>
  </div>
  {modal&&<BusinessDialog onDeleted={afterDeletion} key={modal.kind+('product'in modal?modal.product?.id||'new':'contact'in modal?modal.contact?.id||'new':'')} modal={modal} state={state} busy={busy} run={run} onChanged={changed} onClose={()=>setModal(null)} onCloseFocus={restoreDialogFocus}/>}
 </div>;
}

function BusinessPreviewArt(){
 const {t}=useI18n();
 return (
   <div className="biz-welcome-art" aria-hidden="true">
    <div className="biz-welcome-art-core"><img src="/tymio-logo.png" alt=""/><strong>{t('Votre entreprise')}</strong><span>{t('Tout se retrouve ici.')}</span></div>
    <span className="biz-welcome-art-item is-catalogue"><Package size={21}/>{t('Catalogue')}</span>
    <span className="biz-welcome-art-item is-stock"><Warehouse size={21}/>{t('Stocks')}</span>
    <span className="biz-welcome-art-item is-team"><Users size={21}/>{t('Équipe')}</span>
   </div>
 );
}

function Welcome({state, onCreate, onJoin, onRestored}: {state: BusinessState; onCreate: () => void; onJoin: () => void; onRestored: (companyId: string) => Promise<void>}) {
 const {t}=useI18n();
 return <section className="biz-welcome biz-page">
  <div className="biz-welcome-hero">
   <div className="biz-welcome-intro">
    <p className="biz-kicker">{t('Bienvenue dans Tymio Business')}</p>
    <h1>{t('Votre activité,')}<br/><span>{t('bien entourée.')}</span></h1>
    <p>{t('Vos produits, vos stocks et vos contacts réunis. Un espace partagé pour avancer ensemble, avec Mio à vos côtés.')}</p>
    <div className="biz-welcome-benefits"><span><Package size={18}/>{t('Un catalogue organisé')}</span><span><Users size={18}/>{t('Une équipe connectée')}</span><span><Sparkles size={18}/>{t('Une vision plus claire')}</span></div>
   </div>
   <BusinessPreviewArt/>
  </div>
  <div className="biz-welcome-cards">
   <article className="biz-card biz-welcome-card"><span className="biz-welcome-card-icon"><Building2 size={24}/></span><h2>{t('Un espace à votre nom.')}</h2><p>{t('Créez votre entreprise, ajoutez vos premières références et invitez les personnes qui travaillent avec vous.')}</p><button className="biz-btn is-primary" onClick={onCreate}><Plus size={18}/>{t('Créer mon entreprise')}</button></article>
   <article className="biz-card biz-welcome-card"><span className="biz-welcome-card-icon"><UserPlus size={24}/></span><h2>{t('Votre équipe vous attend.')}</h2><p>{t('Munissez-vous du code envoyé par votre dirigeant pour rejoindre l’entreprise et retrouver vos outils.')}</p><button className="biz-btn" onClick={onJoin}><Users size={18}/>{t('Rejoindre mon équipe')}</button></article>
  </div>
  <BusinessRecoveryPanel state={state} onRestored={onRestored}/>
  <p className="biz-welcome-note"><ShieldCheck size={17}/>{t('La création de votre espace est gratuite pendant le pilote Business.')}</p>
 </section>;
}

function Dashboard({state, onNavigate, onCreateProduct, onInvite}: {state: BusinessState; onNavigate: (section: BusinessSection) => void; onCreateProduct: () => void; onInvite: () => void}) {
 const {t,intlLocale,locale}=useI18n();
 const metrics = businessMetrics(state.products, state.contacts);
 const can = (permission: BusinessState['permissions'][number]) => state.permissions.includes(permission);
 const low = metrics.lowStock.slice(0, 5);
 const hasProducts = metrics.products > 0;
 const cards = [
  {label: t('Références actives'), value: String(metrics.products), note: t('Dans votre catalogue'), icon: Package},
  {label: t('Stocks à surveiller'), value: String(metrics.lowStock.length), note: t('Au minimum ou en dessous'), icon: AlertCircle, warning: metrics.lowStock.length > 0},
  ...(can('costs.read') ? [{label: t('Valeur du stock'), value: metrics.stockValueCents === null ? t('Indisponible') : businessMoney(metrics.stockValueCents,intlLocale), note: metrics.stockValueUnavailable === 'overflow' ? t('Consultez le détail des produits') : t('HT · au coût d’achat renseigné'), icon: Warehouse}] : [{label: t('Mouvements récents'), value: String(state.movements.length), note: t('Dans votre historique disponible'), icon: ArrowUpDown}]),
  ...(can('contacts.customers') ? [{label: t('Clients actifs'), value: String(metrics.customers), note: can('contacts.suppliers') ? t(`${metrics.suppliers} fournisseur${metrics.suppliers !== 1 ? 's' : ''} dans le répertoire`, `${metrics.suppliers} supplier${metrics.suppliers !== 1 ? 's' : ''} in your directory`) : t('Dans votre répertoire'), icon: Users}] : [{label: t('Catégories'), value: String(new Set(state.products.filter(product => !product.archived && product.category).map(product => product.category)).size), note: t('Dans votre catalogue actif'), icon: ClipboardList}]),
 ];
 return <>
  <div className="biz-metrics">{cards.map(card => <article className={'biz-metric' + ('warning' in card && card.warning ? ' is-warning' : '')} key={card.label}>
   <div className="biz-metric-top"><span>{card.label}</span><span className="biz-metric-icon"><card.icon size={20} aria-hidden="true"/></span></div><strong>{card.value}</strong><p>{card.note}</p>
  </article>)}</div>
  <div className="biz-dashboard-grid">
   <div className="biz-stack biz-dashboard-primary">
    <section className="biz-card">
     <div className="biz-card-head"><div><h2>{t('Les stocks qui comptent aujourd’hui.')}</h2><p>{t('Gardez une longueur d’avance sur les réapprovisionnements.')}</p></div><button className="biz-text-action" onClick={() => onNavigate('products')}>{t('Voir le catalogue')}<ChevronRight size={16}/></button></div>
     {low.length ? <div className="biz-low-list">{low.map(product => <div className="biz-low-row" key={product.id}>
      <span className="biz-product-icon"><Package size={20} aria-hidden="true"/></span>
      <div><strong>{product.name}</strong><small>{product.sku} · minimum {product.minStock} {product.unit}</small><div className="biz-stock-meter" aria-hidden="true"><span style={{width: Math.min(100, product.minStock ? 100 * product.quantity / product.minStock : 0) + '%'}}/></div></div>
      <div className="biz-low-quantity"><strong>{product.quantity} <span>{product.unit}</span></strong><StockTag product={product}/></div>
     </div>)}</div> : <Empty compact icon={hasProducts ? ShieldCheck : Package} title={hasProducts ? t('Vos stocks sont au bon niveau.') : t('Votre premier produit, votre premier repère.')} description={hasProducts ? t('Toutes les références actives sont au-dessus de leur seuil minimum.') : can('products.write') ? t('Ajoutez une référence et ses seuils pour commencer le suivi.') : t('Les produits de votre équipe apparaîtront ici.')}>{!hasProducts && can('products.write') && <button className="biz-btn" onClick={onCreateProduct}><Plus size={17}/>{t('Ajouter un produit')}</button>}</Empty>}
     {low.length > 0 && <div className="biz-card-foot">{metrics.lowStock.length > low.length ? t(`${low.length} références affichées sur ${metrics.lowStock.length} à surveiller.`, `Showing ${low.length} of ${metrics.lowStock.length} products with low stock.`) : t('Seuils définis dans les fiches de vos produits.')}</div>}
    </section>
    <section className="biz-card">
     <div className="biz-card-head"><div><h2>{t('Le fil de vos stocks.')}</h2><p>{t('Les dernières entrées et sorties enregistrées.')}</p></div><ArrowUpDown size={20} aria-hidden="true"/></div>
     {state.movements.length ? <div className="biz-table-wrap" role="region" tabIndex={0} aria-label={t('Derniers mouvements de stock')}><table className="biz-table"><thead><tr><th>{t('Produit')}</th><th>{t('Quantité')}</th><th>{t('Motif')}</th></tr></thead><tbody>{state.movements.slice(0, 4).map(movement => <tr key={movement.id}><td><strong>{movement.productName}</strong><small>{dateTime(intlLocale,movement.createdAt, state.company!.timezone)}</small></td><td><span className={'biz-tag ' + (movement.delta > 0 ? 'is-good' : 'is-low')}>{movement.delta > 0 ? '+' : ''}{movement.delta}</span></td><td className="biz-cell-message">{movementReason(movement,locale)}</td></tr>)}</tbody></table></div> : <Empty compact icon={ArrowUpDown} title={t('Le début d’un suivi précis.')} description={t('Chaque entrée ou sortie de stock apparaîtra ici, avec sa date et son motif.')}/>}
    </section>
   </div>
   <div className="biz-stack biz-dashboard-secondary">
    <section className="biz-card biz-mio-summary">
     <div className="biz-mio-summary-head"><span><Sparkles size={23} aria-hidden="true"/></span><div><h2>{t('Le point avec Mio.')}</h2><small>{t('Votre entreprise, en perspective')}</small></div></div>
     <p>{hasProducts ? metrics.lowStock.length ? t(`${metrics.lowStock.length} référence${metrics.lowStock.length > 1 ? 's ont' : ' a'} atteint le seuil minimum. Regardons ensemble les quantités à prévoir.`, `${metrics.lowStock.length} product${metrics.lowStock.length > 1 ? 's have' : ' has'} reached the minimum stock level. Let’s check how much to reorder.`) : t('Vos stocks sont au-dessus des seuils minimums. Demandez à Mio un résumé de votre catalogue et de vos contacts.') : t('Votre espace est prêt. Ajoutez vos produits pour demander à Mio de vous aider à suivre vos stocks.')}</p>
     <button className="biz-btn" onClick={() => onNavigate('mio')}><Sparkles size={18}/>{t('Parler à Mio')}</button>
     <span className="biz-mio-note">{t('Des conseils basés sur vos données.')}</span>
    </section>
    <section className="biz-card">
     <div className="biz-card-head"><div><h2>{t('Votre espace prend forme.')}</h2><p>{t('Les repères d’une équipe bien organisée.')}</p></div></div>
     <div className="biz-setup">
      <SetupStep done label={t('Votre entreprise')} detail={state.company!.name}/>
      <SetupStep done={hasProducts} label={t('Votre catalogue')} detail={hasProducts ? t(`${metrics.products} référence${metrics.products > 1 ? 's' : ''} active${metrics.products > 1 ? 's' : ''}`, `${metrics.products} active product${metrics.products > 1 ? 's' : ''}`) : t('Ajoutez produits, prix et seuils.')} action={can('products.write') && !hasProducts ? onCreateProduct : undefined}/>
      {can('contacts.customers') && <SetupStep done={metrics.customers > 0} label={t('Vos clients')} detail={metrics.customers ? t(`${metrics.customers} contact${metrics.customers > 1 ? 's' : ''} à portée de main`, `${metrics.customers} contact${metrics.customers > 1 ? 's' : ''} on file`) : t('Rassemblez les coordonnées utiles.')} action={metrics.customers === 0 ? () => onNavigate('customers') : undefined}/>}
      {can('team.manage') && <SetupStep done={state.members.length > 1} label={t('Votre équipe')} detail={state.members.length > 1 ? t(`${state.members.length} personnes réunies`, `${state.members.length} team members`) : t('Invitez vos collaborateurs.')} action={state.members.length === 1 ? onInvite : undefined}/>}
     </div>
    </section>
   </div>
  </div>
  {can('costs.read') && <p className="biz-export-note biz-dashboard-note"><ShieldCheck size={16} aria-hidden="true"/>{t('La valeur du stock correspond aux quantités multipliées par les coûts d’achat actuels. Elle est indicative et hors taxes.')}</p>}
 </>;
}

function SetupStep({done,label,detail,action}:{done:boolean;label:string;detail:string;action?:()=>void}){const {t}=useI18n();return <div className="biz-setup-step"><span className={'biz-step-icon'+(done?' is-done':'')}>{done?<Check size={13}/>:<span>•</span>}</span><div><strong>{label}</strong><small>{detail}</small></div>{action&&<button className="biz-text-action" onClick={action}>{t('Commencer')}<ArrowRight size={12}/></button>}</div>;}

function Products({state,onEdit,onStock,onArchive,onCreate}:{state:BusinessState;onEdit:(p:BusinessProduct)=>void;onStock:(p:BusinessProduct)=>void;onArchive:(p:BusinessProduct)=>void;onCreate:()=>void}){
 const {t,intlLocale}=useI18n();
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('active'),[sort,setSort]=useState<'name'|'sku'|'quantity'>('name'),[ascending,setAscending]=useState(true),canWrite=state.permissions.includes('products.write'),canStock=state.permissions.includes('stock.write'),showCosts=state.permissions.includes('costs.read');
 const searchRef=useRef<HTMLInputElement>(null);
 const query=search.trim().toLocaleLowerCase(intlLocale),filtering=!!query||filter!=='active';
 const rows=useMemo(()=>state.products.filter(p=>(filter==='archived'?p.archived:!p.archived)&&(filter!=='low'||p.quantity<=p.minStock)&&`${p.name} ${p.sku} ${p.category} ${p.barcode}`.toLocaleLowerCase(intlLocale).includes(query)).sort((a,b)=>(sort==='quantity'?a.quantity-b.quantity:a[sort].localeCompare(b[sort],intlLocale,{numeric:true}))*(ascending?1:-1)),[state.products,filter,sort,ascending,query,intlLocale]);
 function changeSort(value:typeof sort){if(sort===value)setAscending(!ascending);else{setSort(value);setAscending(true);}}
 return <section className="biz-card"><div className="biz-toolbar"><div className="biz-search"><Search size={15}/><input ref={searchRef} type="search" aria-label={t('Rechercher un produit')} placeholder={t('Nom, référence, catégorie…')} value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="biz-toolbar-group"><span className="biz-result-count" role="status">{rows.length} {t('référence')}{rows.length!==1?'s':''}</span><Pick value={filter} onChange={setFilter} label={t('État des produits')} options={[{value:'active',label:t('Produits actifs')},{value:'low',label:t('Stock à surveiller')},{value:'archived',label:t('Produits archivés')}]}/></div></div>{rows.length?<div className="biz-table-wrap" role="region" tabIndex={0} aria-label={t('Catalogue produits, défilement horizontal possible')}><table className="biz-table"><thead><tr><th aria-sort={sort==='name'?(ascending?'ascending':'descending'):'none'}><button onClick={()=>changeSort('name')}>{t('Produit')}<ArrowUpDown size={12}/></button></th><th aria-sort={sort==='sku'?(ascending?'ascending':'descending'):'none'}><button onClick={()=>changeSort('sku')}>{t('Référence')}<ArrowUpDown size={12}/></button></th><th aria-sort={sort==='quantity'?(ascending?'ascending':'descending'):'none'}><button onClick={()=>changeSort('quantity')}>Stock<ArrowUpDown size={12}/></button></th><th>{t('État')}</th>{showCosts&&<th className="is-number">{t('Achat HT')}</th>}<th className="is-number">{t('Vente HT')}</th>{(canWrite||canStock)&&<th className="is-number">Actions</th>}</tr></thead><tbody>{rows.map(p=><tr key={p.id}><td className="biz-cell-name"><strong title={p.name}>{p.name}</strong><small>{p.category||t('Sans catégorie')}</small></td><td className="biz-code">{p.sku}</td><td><strong>{p.quantity} <span style={{fontWeight:400}}>{p.unit}</span></strong><small>Min. {p.minStock} · Max. {p.maxStock}</small></td><td><StockTag product={p}/></td>{showCosts&&<td className="is-number">{p.purchaseCents===null?'—':businessMoney(p.purchaseCents,intlLocale)}</td>}<td className="is-number">{businessMoney(p.saleCents,intlLocale)}</td>{(canWrite||canStock)&&<td><div className="biz-row-actions">{canStock&&!p.archived&&<button className="biz-btn is-small" aria-label={t('Mouvement de stock pour')+' '+p.name} onClick={()=>onStock(p)}><ArrowUpDown size={13}/>{t('Mouvement')}</button>}{canWrite&&<><button className="biz-icon-btn" aria-label={t('Modifier')+' '+p.name} onClick={()=>onEdit(p)}><Edit3 size={14}/></button><button className="biz-icon-btn" aria-label={(p.archived?t('Réactiver')+' ':t('Archiver')+' ')+p.name} onClick={()=>onArchive(p)}>{p.archived?<RefreshCw size={14}/>:<Archive size={14}/>}</button></>}</div></td>}</tr>)}</tbody></table></div>:<Empty title={filtering?t('Aucun produit dans cette vue.'):t('Aucun produit actif.')} description={filtering?t('Modifiez la recherche ou le filtre pour retrouver vos références.'):canWrite?t('Ajoutez votre première référence et définissez ses seuils de stock.'):t('Les produits ajoutés par votre équipe apparaîtront ici.')}>{filtering?<button className="biz-btn" onClick={()=>{setSearch('');setFilter('active');searchRef.current?.focus();}}>{t('Effacer les filtres')}</button>:canWrite&&<button className="biz-btn is-primary" onClick={onCreate}><Plus size={15}/>{t('Ajouter un produit')}</button>}</Empty>}<div className="biz-card-foot">{t('Stock principal · quantités entières ·')} {state.products.length} / {state.limits.products} {t('références enregistrées.')}</div></section>;
}

function Contacts({state,kind,onEdit,onArchive,onCreate}:{state:BusinessState;kind:'customer'|'supplier';onEdit:(c:BusinessContact)=>void;onArchive:(c:BusinessContact)=>void;onCreate:()=>void}){
 const {t,intlLocale}=useI18n();
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('active'),[ascending,setAscending]=useState(true),canWrite=state.permissions.includes('contacts.write');
 const searchRef=useRef<HTMLInputElement>(null);
 const query=search.trim().toLocaleLowerCase(intlLocale),filtering=!!query||filter==='archived';
 const rows=state.contacts.filter(c=>c.kind===kind&&(filter==='archived'?c.archived:!c.archived)&&`${c.name} ${c.email} ${c.phone}`.toLocaleLowerCase(intlLocale).includes(query)).sort((a,b)=>a.name.localeCompare(b.name,intlLocale)*(ascending?1:-1));
 return <section className="biz-card"><div className="biz-toolbar"><div className="biz-search"><Search size={15}/><input ref={searchRef} type="search" aria-label={kind==='customer'?t('Rechercher un client'):t('Rechercher un fournisseur')} placeholder={t('Nom, e-mail ou téléphone…')} value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="biz-toolbar-group"><span className="biz-result-count" role="status">{rows.length} contact{rows.length!==1?'s':''}</span><Pick label={t('État des contacts')} value={filter} onChange={setFilter} options={[{value:'active',label:t('Contacts actifs')},{value:'archived',label:t('Contacts archivés')}]}/></div></div>{rows.length?<div className="biz-table-wrap" role="region" tabIndex={0} aria-label={t('Répertoire de contacts')}><table className="biz-table"><thead><tr><th aria-sort={ascending?'ascending':'descending'}><button onClick={()=>setAscending(!ascending)}>{t('Nom')}<ArrowUpDown size={12}/></button></th><th>Contact</th><th>{t('Adresse')}</th>{canWrite&&<th className="is-number">Actions</th>}</tr></thead><tbody>{rows.map(c=><tr key={c.id}><td><strong>{c.name}</strong><small>{c.archived?t('Archivé'):kind==='customer'?t('Client'):t('Fournisseur')}</small></td><td><span>{c.email||t('E-mail non renseigné')}</span><small>{c.phone||t('Téléphone non renseigné')}</small></td><td className="biz-cell-message">{c.address||'—'}</td>{canWrite&&<td><div className="biz-row-actions"><button className="biz-btn is-small" aria-label={t('Modifier')+' '+c.name} onClick={()=>onEdit(c)}><Edit3 size={13}/>{t('Modifier')}</button><button className="biz-icon-btn" aria-label={(c.archived?t('Réactiver')+' ':t('Archiver')+' ')+c.name} onClick={()=>onArchive(c)}>{c.archived?<RefreshCw size={14}/>:<Archive size={14}/>}</button></div></td>}</tr>)}</tbody></table></div>:<Empty icon={kind==='customer'?Users:Truck} title={filtering?t('Aucun contact dans cette vue.'):kind==='customer'?t('Aucun client actif.'):t('Aucun fournisseur actif.')} description={filtering?t('Essayez un autre filtre ou une autre recherche.'):canWrite?t('Ajoutez une fiche pour partager les coordonnées utiles avec votre équipe.'):t('Les fiches ajoutées par votre équipe apparaîtront ici.')}>{filtering?<button className="biz-btn" onClick={()=>{setSearch('');setFilter('active');searchRef.current?.focus();}}>{t('Effacer les filtres')}</button>:canWrite&&<button className="biz-btn is-primary" onClick={onCreate}><Plus size={15}/>{kind==='customer'?t('Ajouter un client'):t('Ajouter un fournisseur')}</button>}</Empty>}<div className="biz-card-foot">{t('Les fiches sont partagées avec les membres autorisés de')} {state.company!.name}.</div></section>;
}

function Team({state,busy,run,onChanged,onConfirm,onInvite}:{state:BusinessState;busy:boolean;run:Mutation;onChanged:(result?:BusinessResult)=>Promise<void>;onConfirm:(modal:Modal)=>void;onInvite:()=>void}){
 const {t,intlLocale}=useI18n();
 const [error,setError]=useState(''),canManage=state.permissions.includes('team.manage');
 async function updateRole(userId:string,role:InviteRole,expectedRole:InviteRole){setError('');try{await run({action:'member_role',companyId:state.company!.id,userId,role,expectedRole});await onChanged();}catch(err){setError(errorMessage(err));}}
 return <><FormError message={error}/><div className="biz-dashboard-grid"><div className="biz-stack" style={{gridTemplateColumns:'1fr'}}><section className="biz-card"><div className="biz-card-head"><div><h2>{t('L’équipe de')} {state.company!.name}</h2><p>{state.members.length} {t('personne')}{state.members.length>1?'s':''} {t('· accès propres à cette entreprise.')}</p></div><Users size={18}/></div><div className="biz-members">{state.members.map(member=><div className="biz-member" key={member.userId}><span className="biz-member-avatar">{member.name.slice(0,2).toLocaleUpperCase(intlLocale)}</span><div className="biz-member-info"><strong>{member.name}{member.userId===state.user.id?t(' (vous)'):''}</strong><small>{t('Depuis le')} {new Date(member.joinedAt).toLocaleDateString(intlLocale,{timeZone:state.company!.timezone})}</small></div>{canManage&&member.role!=='owner'?<><Pick label={t('Rôle de')+' '+member.name} value={member.role} disabled={busy} onChange={value=>void updateRole(member.userId,value as InviteRole,member.role as InviteRole)} options={roleOptions(t)}/><button className="biz-icon-btn" disabled={busy} aria-label={t('Retirer')+' '+member.name} onClick={()=>onConfirm({kind:'confirm',title:t('Retirer ce collaborateur ?'),description:member.name+' '+t('perdra son accès à cette entreprise. Les mouvements et historiques existants seront conservés.'),command:{action:'remove_member',companyId:state.company!.id,userId:member.userId,expectedRole:member.role as InviteRole}})}><X size={15}/></button></>:<span className="biz-tag is-blue">{t(businessRoleLabels[member.role])}</span>}</div>)}</div></section>{canManage&&<section className="biz-card"><div className="biz-card-head"><div><h2>{t('Invitations en attente')}</h2><p>{t('Un code personnel, valable une seule fois.')}</p></div><button className="biz-text-action" onClick={onInvite}><Plus size={14}/>{t('Inviter')}</button></div>{state.invitations.length?state.invitations.map(invite=><div className="biz-invite-row" key={invite.id}><UserPlus size={17}/><div><strong>{t(businessRoleLabels[invite.role])}</strong><small>{t('Expire le')} {dateTime(intlLocale,invite.expiresAt,state.company!.timezone)}</small></div><button className="biz-btn is-small" disabled={busy} onClick={()=>onConfirm({kind:'confirm',title:t('Révoquer cette invitation ?'),description:t('Le code ne permettra plus de rejoindre votre entreprise.'),command:{action:'revoke_invitation',companyId:state.company!.id,id:invite.id}})}>{t('Révoquer')}</button></div>):<Empty compact icon={UserPlus} title={t('Aucune invitation en attente.')} description={t('Créez un code et partagez-le vous-même avec la personne choisie.')}/>}</section>}</div><section className="biz-card"><div className="biz-card-head"><h2>{t('À chacun le bon rôle')}</h2><ShieldCheck size={17}/></div><div className="biz-card-body biz-role-guide">{[[t('Dirigeant'),t('Tous les modules, gestion de l’entreprise et des accès.')],[t('Responsable'),t('Catalogue, stocks, contacts, journal et import/export.')],[t('Commercial'),t('Catalogue sans coûts d’achat et gestion des clients.')],[t('Comptable'),t('Lecture du catalogue, des coûts et des contacts. Export autorisé.')],[t('Collaborateur'),t('Lecture des produits et quantités, sans coûts d’achat ni contacts.')]].map(([role,detail])=><div key={role}><strong>{role}</strong><p>{detail}</p></div>)}</div></section></div></>;
}

function Audit({state}:{state:BusinessState}){
 const {t,intlLocale,locale}=useI18n();
 const [search,setSearch]=useState('');
 const searchRef=useRef<HTMLInputElement>(null);
 const query=search.trim().toLocaleLowerCase(intlLocale);
 const rows=state.audit.map(entry=>({...entry,detail:auditDetail(entry,locale)})).filter(a=>`${a.detail} ${a.actorName} ${a.action}`.toLocaleLowerCase(intlLocale).includes(query));return <section className="biz-card"><div className="biz-toolbar"><div className="biz-search"><Search size={15}/><input ref={searchRef} type="search" aria-label={t('Rechercher dans le journal')} placeholder={t('Une action, une personne…')} value={search} onChange={e=>setSearch(e.target.value)}/></div><span className="biz-result-count" role="status">{rows.length} action{rows.length!==1?'s':''} {rows.length===1?t('affichée'):t('affichées','shown')}</span></div>{rows.length?<div className="biz-table-wrap" role="region" tabIndex={0} aria-label={t('Journal des modifications')}><table className="biz-table"><thead><tr><th>Date</th><th>Action</th><th>{t('Auteur')}</th></tr></thead><tbody>{rows.map(entry=><tr key={entry.id}><td>{dateTime(intlLocale,entry.createdAt,state.company!.timezone)}</td><td className="biz-cell-message"><strong>{entry.detail}</strong><small>{({product:t('Produit'),contact:'Contact',company:t('Entreprise'),invitation:'Invitation',member:t('Collaborateur'),ownership:t('Transmission')} as Record<string,string>)[entry.entityType]||t('Activité')}</small></td><td>{entry.actorName}</td></tr>)}</tbody></table></div>:<Empty compact icon={History} title={query?t('Aucun résultat pour cette recherche.'):t('Aucune action enregistrée.')} description={query?t('Recherchez une autre action ou une autre personne.'):t('Les modifications enregistrées dans l’entreprise apparaîtront ici.')}>{query&&<button className="biz-btn" onClick={()=>{setSearch('');searchRef.current?.focus();}}>{t('Effacer la recherche')}</button>}</Empty>}<div className="biz-card-foot">{t('Historique récent, conservé côté serveur. Les actions ne sont pas modifiables depuis cette vue.')}</div></section>;}

function Settings({state,onEdit,onExport,onCreate,onRestored,onChanged,onDelete}:{
 onDelete:()=>void;
 state:BusinessState;
 onEdit:()=>void;
 onExport:()=>void;
 onCreate:()=>void;
 onRestored:(companyId:string)=>Promise<void>;
 onChanged:()=>Promise<void>;
}){
 const {t}=useI18n();
 return <div className="biz-settings-grid">
  <div className="biz-stack" style={{gridTemplateColumns:'1fr'}}>
   <section className="biz-card">
    <div className="biz-card-head"><h2>{t('Votre entreprise')}</h2>{state.permissions.includes('company.manage')&&<button className="biz-text-action" onClick={onEdit}><Edit3 size={14}/>{t('Modifier')}</button>}</div>
    <div className="biz-card-body">
     <div className="biz-setting-row"><span>{t('Nom')}</span><strong>{state.company!.name}</strong></div>
     <div className="biz-setting-row"><span>{t('Fuseau horaire')}</span><strong>{state.company!.timezone}</strong></div>
     <div className="biz-setting-row"><span>{t('Devise')}</span><strong>{t('EUR · montants hors taxes')}</strong></div>
     <div className="biz-setting-row"><span>Stock</span><strong>{t('Emplacement principal')}</strong></div>
     <div className="biz-setting-row"><span>{t('Votre rôle')}</span><strong>{t(businessRoleLabels[state.company!.role])}</strong></div>
    </div>
   </section>
   <BusinessRecoveryPanel state={state} onRestored={onRestored}/>
   <section className="biz-card">
    <div className="biz-card-head"><h2>{t('Exporter vos données et votre historique')}</h2><Download size={17}/></div>
    <div className="biz-card-body">
     <p className="biz-export-note" style={{marginTop:0}}>{t('Cet export conserve les fiches, les mouvements et le journal accessibles à votre rôle. Il reste distinct de la sauvegarde de reprise.')}</p>
     {state.permissions.includes('data.export')?<button className="biz-btn" onClick={onExport}><Download size={15}/>{t('Exporter les données JSON')}</button>:<p className="biz-form-hint">{t('Votre rôle ne permet pas l’export des données.')}</p>}
     <p className="biz-export-note">{t('Pour ajouter des fiches à une entreprise existante, utilisez l’import de catalogue ou de contacts dans le module concerné.')}</p>
    </div>
   </section>
  </div>
  <div className="biz-stack" style={{gridTemplateColumns:'1fr'}}>
   <BusinessTransferPanel state={state} onChanged={onChanged}/>
   <section className="biz-card">
    <div className="biz-card-head"><h2>{t('Votre espace, bien organisé.')}</h2><ShieldCheck size={20}/></div>
    <div className="biz-card-body biz-roadmap">
     <div className="biz-roadmap-step"><span><Package size={19}/></span><div><strong>{t('Un catalogue à jour')}</strong><p>{t('Retrouvez vos produits, leurs prix et les seuils qui déclenchent vos alertes de stock.')}</p></div></div>
     <div className="biz-roadmap-step"><span><Users size={19}/></span><div><strong>{t('Des accès pour chaque rôle')}</strong><p>{t('Le dirigeant choisit les modules accessibles à chaque membre de l’équipe.')}</p></div></div>
     <div className="biz-roadmap-step"><span><History size={19}/></span><div><strong>{t('Des changements traçables')}</strong><p>{t('Les mouvements et le journal vous permettent de retrouver les actions enregistrées.')}</p></div></div>
     <div className="biz-roadmap-step"><span><Sparkles size={19}/></span><div><strong>{t('Mio à vos côtés')}</strong><p>{t('Faites le point sur votre activité et préparez les réapprovisionnements à partir de vos données.')}</p></div></div>
    </div>
    <div className="biz-card-foot">{t('L’accès est actuellement proposé en pilote. La création de cet espace Business est gratuite.')}</div>
   </section>
   <section className="biz-card"><div className="biz-card-body"><h2 className="biz-settings-extra-title">{t('Plusieurs activités ?')}</h2><p className="biz-export-note" style={{marginTop:0}}>{t('Créez un autre espace, puis basculez d’une entreprise à l’autre depuis le menu en haut à gauche.')}</p><button className="biz-btn" onClick={onCreate}><Plus size={15}/>{t('Créer une autre entreprise')}</button></div></section>
   {state.company?.role==='owner'&&<section className="biz-card"><div className="biz-card-body">
    <h2 className="biz-settings-extra-title">{t('Supprimer l’entreprise','Delete company')}</h2>
    <p className="biz-export-note">{t('La suppression est définitive pour toute l’équipe. Pensez à télécharger une sauvegarde avant de continuer.','Deletion is permanent for the entire team. Download a backup before continuing.')}</p>
    <button className="biz-btn is-danger" onClick={onDelete}>{t('Supprimer l’entreprise','Delete company')}</button>
   </div></section>}
  </div>
 </div>;
}

function BusinessDialog({modal,state,busy,run,onChanged,onClose,onCloseFocus,onDeleted}:{onDeleted:()=>Promise<void>;modal:Modal;state:BusinessState|null;busy:boolean;run:Mutation;onChanged:(result?:BusinessResult)=>Promise<void>;onClose:()=>void;onCloseFocus:()=>void}){
 const {t}=useI18n();
 const titles={deleteCompany:t('Supprimer définitivement cette entreprise ?','Permanently delete this company?'),company:modal.kind==='company'&&modal.company?t('Modifier l’entreprise'):t('Créer une entreprise'),join:t('Rejoindre une entreprise'),product:modal.kind==='product'&&modal.product?t('Modifier le produit'):t('Nouveau produit'),contact:modal.kind==='contact'?(modal.contact?t('Modifier la fiche'):modal.contactKind==='customer'?t('Nouveau client'):t('Nouveau fournisseur')):'Contact',stock:t('Enregistrer un mouvement'),invite:t('Créer un code d’invitation','Create an invitation code'),import:t('Importer des données'),confirm:modal.kind==='confirm'?modal.title:t('Confirmer')};
 const descriptions={deleteCompany:t('Tous les membres perdront leur accès. Produits, stocks, contacts, historique et invitations seront supprimés. Votre espace personnel restera intact.','All members will lose access. Products, stock, contacts, history and invitations will be deleted. Your personal workspace will remain intact.'),company:t('Cet espace dispose de ses propres données et droits d’accès.'),join:t('Demandez un code au dirigeant. Il peut le créer depuis le menu de son entreprise ou dans Collaborateurs.','Ask the owner for a code. They can create one in the company menu or under Team.'),product:t('Les quantités se gèrent séparément, dans les mouvements de stock.'),contact:t('Une fiche partagée avec les membres autorisés de votre entreprise.'),stock:t('Chaque entrée ou sortie conserve un motif et son auteur.'),invite:t('Ce code est valable 7 jours pour une seule personne disposant d’un accès Business.','This code is valid for 7 days for one person with Business access.'),import:t('Import JSON, limité à 100 lignes par fichier. Aucun stock n’est modifié.'),confirm:modal.kind==='confirm'?modal.description:''};
 const finish=async(result?:BusinessResult)=>{await onChanged(result);onClose();};
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent className="biz-dialog" showCloseButton={!busy} onCloseAutoFocus={event=>{event.preventDefault();onCloseFocus();}} onPointerDownOutside={e=>{if(busy)e.preventDefault();}} onEscapeKeyDown={e=>{if(busy)e.preventDefault();}}><DialogHeader><DialogTitle>{titles[modal.kind]}</DialogTitle><DialogDescription>{descriptions[modal.kind]}</DialogDescription></DialogHeader>
  {modal.kind==='deleteCompany'&&<DeleteCompanyForm company={modal.company} busy={busy} run={run} finish={onDeleted} cancel={onClose}/>}
  {modal.kind==='company'&&<CompanyForm company={modal.company} busy={busy} run={run} finish={finish} cancel={onClose}/>}
  {modal.kind==='join'&&<JoinForm busy={busy} run={run} finish={finish} cancel={onClose}/>}
  {modal.kind==='product'&&state?.company&&<ProductForm companyId={state.company.id} product={modal.product} busy={busy} run={run} finish={finish} cancel={onClose}/>}
  {modal.kind==='contact'&&state?.company&&<ContactForm companyId={state.company.id} contactKind={modal.contactKind} contact={modal.contact} busy={busy} run={run} finish={finish} cancel={onClose}/>}
  {modal.kind==='stock'&&state?.company&&<StockForm state={state} product={modal.product} busy={busy} run={run} finish={finish} cancel={onClose}/>}
  {modal.kind==='invite'&&state?.company&&<InviteForm companyId={state.company.id} busy={busy} run={run} onChanged={onChanged} cancel={onClose}/>}
  {modal.kind==='import'&&state?.company&&<ImportForm companyId={state.company.id} target={modal.target} busy={busy} run={run} finish={finish} cancel={onClose}/>}
  {modal.kind==='confirm'&&<ConfirmForm command={modal.command} busy={busy} run={run} finish={finish} cancel={onClose}/>}
 </DialogContent></Dialog>;
}
type FormProps={busy:boolean;run:Mutation;finish:(result?:BusinessResult)=>Promise<void>;cancel:()=>void};
function FormFooter({busy,cancel,label}:{busy:boolean;cancel:()=>void;label?:string}){const {t}=useI18n();return <div className="biz-form-footer"><button type="button" className="biz-btn" onClick={cancel} disabled={busy}>{t('Annuler')}</button><button type="submit" className="biz-btn is-primary" disabled={busy}>{busy&&<Loader2 size={14} className="biz-spin"/>}{busy?t('Enregistrement…'):(label??t('Enregistrer'))}</button></div>;}
function CompanyForm({company,busy,run,finish,cancel}:FormProps&{company?:BusinessCompany}){
 const {t}=useI18n();
 const [name,setName]=useState(company?.name||''),[timezone,setTimezone]=useState(company?.timezone||'Europe/Paris'),[error,setError]=useState('');
 async function submit(event:FormEvent){event.preventDefault();setError('');try{await finish(await run(company?{action:'save_company',companyId:company.id,version:company.version,name,timezone}:{action:'create_company',name,timezone}));}catch(err){setError(errorMessage(err));}}
 return <form className="biz-form" onSubmit={submit}><Field label={t('Nom de l’entreprise')}><input autoFocus required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)} placeholder={t('Ex. Atelier Horizon')}/></Field><Field label={t('Fuseau horaire')} hint={t('Utilisé pour afficher les dates et heures de votre activité.')}><Pick value={timezone} onChange={setTimezone} label={t('Fuseau horaire de l’entreprise')} options={[...new Set([timezone,'Europe/Paris','Europe/Brussels','Europe/Zurich','Europe/London','America/Montreal','Africa/Casablanca','Indian/Reunion'])].map(value=>({value,label:value}))}/></Field><p className="biz-form-hint">{t('Devise : euro (EUR). Un stock principal sera disponible. Aucun abonnement ni paiement n’est déclenché.')}</p><FormError message={error}/><FormFooter busy={busy} cancel={cancel} label={company?t('Enregistrer'):t('Créer mon entreprise')}/></form>;
}
function DeleteCompanyForm({company,busy,run,finish,cancel}:FormProps&{company:BusinessCompany}){
 const {t}=useI18n();
 const [name,setName]=useState(''),[error,setError]=useState('');
 const matches=name.trim()===company.name;
 async function submit(event:FormEvent){
  event.preventDefault();
  if(!matches||busy)return;
  setError('');
  try{
   await run({action:'delete_company',companyId:company.id,version:company.version,confirmation:name.trim()});
   await finish();
  }catch(err){setError(errorMessage(err));}
 }
 return <form className="biz-form" onSubmit={submit}>
  <Field label={t('Saisissez le nom exact pour confirmer','Enter the exact name to confirm')+' · '+company.name}>
   <input autoFocus required autoComplete="off" spellCheck={false} value={name} onChange={e=>setName(e.target.value)}/>
  </Field>
  <FormError message={error}/>
  <div className="biz-form-footer">
   <button type="button" className="biz-btn" disabled={busy} onClick={cancel}>{t('Annuler')}</button>
   <button type="submit" className="biz-btn is-danger" disabled={!matches||busy}>{t('Supprimer définitivement','Delete permanently')}</button>
  </div>
 </form>;
}

function JoinForm({busy,run,finish,cancel}:FormProps){const {t}=useI18n();const [code,setCode]=useState(''),[error,setError]=useState('');async function submit(event:FormEvent){event.preventDefault();setError('');try{await finish(await run({action:'join',code}));}catch(err){setError(errorMessage(err));}}return <form className="biz-form" onSubmit={submit}><Field label={t('Code d’invitation')}><input autoFocus required minLength={16} maxLength={160} autoComplete="off" spellCheck={false} value={code} onChange={e=>setCode(e.target.value)} placeholder={t('Collez votre code ici')}/></Field><p className="biz-form-hint">{t('Ce code vous donne accès à l’entreprise et au rôle choisis par le dirigeant. Vos données personnelles restent séparées.')}</p><FormError message={error}/><FormFooter busy={busy} cancel={cancel} label={t('Rejoindre l’entreprise')}/></form>;}
function ProductForm({companyId,product,busy,run,finish,cancel}:FormProps&{companyId:string;product?:BusinessProduct}){
 const {t}=useI18n();
 const [fields,setFields]=useState({sku:product?.sku||'',name:product?.name||'',description:product?.description||'',category:product?.category||'',barcode:product?.barcode||'',unit:product?.unit||t('unité'),purchase:((product?.purchaseCents||0)/100).toFixed(2),sale:((product?.saleCents||0)/100).toFixed(2),vat:((product?.vatBps??2000)/100).toFixed(2),minimum:String(product?.minStock||0),maximum:String(product?.maxStock||0)}),[error,setError]=useState('');
 const change=(key:keyof typeof fields,value:string)=>setFields(old=>({...old,[key]:value}));
 async function submit(event:FormEvent){event.preventDefault();setError('');try{const data:BusinessProductFields={sku:fields.sku,name:fields.name,description:fields.description,category:fields.category,barcode:fields.barcode,unit:fields.unit,purchaseCents:decimal(fields.purchase,t('Coût d’achat')),saleCents:decimal(fields.sale,t('Prix de vente')),vatBps:decimal(fields.vat,t('TVA')),minStock:Number(fields.minimum),maxStock:Number(fields.maximum)};if(data.maxStock<data.minStock)throw new Error(t('Le stock maximum doit être supérieur ou égal au minimum.'));await finish(await run({action:'save_product',companyId,id:product?.id||null,version:product?.version||0,product:data}));}catch(err){setError(errorMessage(err));}}
 return <form className="biz-form" onSubmit={submit}><Field label={t('Nom du produit')}><input autoFocus required maxLength={180} value={fields.name} onChange={e=>change('name',e.target.value)} placeholder={t('Ex. Carnet A5 bleu')}/></Field><div className="biz-form-grid"><Field label={t('Référence SKU')} hint={t('Une référence unique par entreprise.')}><input required maxLength={80} value={fields.sku} onChange={e=>change('sku',e.target.value)} placeholder={t('CAR-A5-BLEU')}/></Field><Field label={t('Code-barres · facultatif')}><input maxLength={80} value={fields.barcode} onChange={e=>change('barcode',e.target.value)}/></Field></div><div className="biz-form-grid"><Field label={t('Catégorie · facultatif')}><input maxLength={100} value={fields.category} onChange={e=>change('category',e.target.value)} placeholder={t('Papeterie')}/></Field><Field label={t('Unité de gestion')}><input required maxLength={30} value={fields.unit} onChange={e=>change('unit',e.target.value)} placeholder={t('unité, boîte, lot…')}/></Field></div><p className="biz-form-section">{t('Prix et taxe')}</p><div className="biz-form-grid"><Field label={t('Coût d’achat HT (€)')}><input required inputMode="decimal" value={fields.purchase} onChange={e=>change('purchase',e.target.value)}/></Field><Field label={t('Prix de vente HT (€)')}><input required inputMode="decimal" value={fields.sale} onChange={e=>change('sale',e.target.value)}/></Field></div><Field label={t('TVA (%)')} hint={t('Taux informatif pour la fiche produit ; aucune facture n’est émise.')}><input required inputMode="decimal" value={fields.vat} onChange={e=>change('vat',e.target.value)}/></Field><p className="biz-form-section">{t('Alertes de stock')}</p><div className="biz-form-grid"><Field label={t('Stock minimum')}><input required type="number" min={0} max={1000000} step={1} value={fields.minimum} onChange={e=>change('minimum',e.target.value)}/></Field><Field label={t('Stock maximum cible')}><input required type="number" min={0} max={1000000} step={1} value={fields.maximum} onChange={e=>change('maximum',e.target.value)}/></Field></div><Field label={t('Description · facultatif')}><textarea maxLength={2000} value={fields.description} onChange={e=>change('description',e.target.value)}/></Field><p className="biz-form-hint">{product?t(`Quantité actuelle : ${product.quantity} ${product.unit}. `, `Current quantity is ${product.quantity} ${product.unit}. `):t('Le produit commencera avec un stock à zéro.')+' '}{t('Utilisez « Mouvement » pour enregistrer une entrée ou une sortie avec son motif.')}</p><FormError message={error}/><FormFooter busy={busy} cancel={cancel} label={product?t('Enregistrer'):t('Créer le produit')}/></form>;
}
function ContactForm({companyId,contactKind,contact,busy,run,finish,cancel}:FormProps&{companyId:string;contactKind:'customer'|'supplier';contact?:BusinessContact}){
 const {t}=useI18n();
 const [fields,setFields]=useState<BusinessContactFields>({kind:contactKind,name:contact?.name||'',email:contact?.email||'',phone:contact?.phone||'',address:contact?.address||'',notes:contact?.notes||''}),[error,setError]=useState('');
 const change=(key:keyof BusinessContactFields,value:string)=>setFields(old=>({...old,[key]:value}));
 async function submit(event:FormEvent){event.preventDefault();setError('');try{await finish(await run({action:'save_contact',companyId,id:contact?.id||null,version:contact?.version||0,contact:fields}));}catch(err){setError(errorMessage(err));}}
 return <form className="biz-form" onSubmit={submit}><Field label={contactKind==='customer'?t('Nom du client'):t('Nom du fournisseur')}><input autoFocus required maxLength={180} value={fields.name} onChange={e=>change('name',e.target.value)}/></Field><div className="biz-form-grid"><Field label={t('E-mail · facultatif')}><input type="email" maxLength={250} value={fields.email} onChange={e=>change('email',e.target.value)}/></Field><Field label={t('Téléphone · facultatif')}><input type="tel" maxLength={60} value={fields.phone} onChange={e=>change('phone',e.target.value)}/></Field></div><Field label={t('Adresse · facultatif')}><textarea maxLength={1000} value={fields.address} onChange={e=>change('address',e.target.value)}/></Field><Field label={t('Notes partagées · facultatif')} hint={t('Visibles par les membres autorisés à consulter cette fiche.')}><textarea maxLength={2000} value={fields.notes} onChange={e=>change('notes',e.target.value)}/></Field><FormError message={error}/><FormFooter busy={busy} cancel={cancel}/></form>;
}
function StockForm({state,product,busy,run,finish,cancel}:FormProps&{state:BusinessState;product:BusinessProduct}){
 const {t,intlLocale,locale}=useI18n();
 const [direction,setDirection]=useState('in'),[quantity,setQuantity]=useState('1'),[reason,setReason]=useState(''),[error,setError]=useState('');const requestId=useRef(crypto.randomUUID()),lastPayload=useRef('');const amount=Number(quantity),delta=direction==='in'?amount:-amount,after=product.quantity+delta;
 async function submit(event:FormEvent){event.preventDefault();setError('');try{if(!Number.isInteger(amount)||amount<1||amount>1000000)throw new Error(t('Saisissez une quantité entière de 1 à 1 000 000.'));if(after<0)throw new Error(t('Cette sortie dépasse la quantité disponible.'));const payload=JSON.stringify({delta,reason});if(lastPayload.current&&payload!==lastPayload.current)requestId.current=crypto.randomUUID();lastPayload.current=payload;await finish(await run({action:'stock',companyId:state.company!.id,productId:product.id,version:product.version,delta,reason,requestId:requestId.current}));}catch(err){setError(errorMessage(err));}}
 const recent=state.movements.filter(m=>m.productId===product.id).slice(0,3);
 return <form className="biz-form" onSubmit={submit}><div><strong>{product.name}</strong><p className="biz-code">{product.sku} {t('· stock principal')}</p></div><div className="biz-form-grid"><Field label={t('Type de mouvement')}><Pick value={direction} onChange={setDirection} label={t('Type de mouvement')} options={[{value:'in',label:t('Entrée de stock')},{value:'out',label:t('Sortie de stock')}]}/></Field><Field label={t('Quantité (')+product.unit+')'}><input autoFocus required type="number" min={1} max={1000000} step={1} value={quantity} onChange={e=>setQuantity(e.target.value)}/></Field></div><div className="biz-stock-preview" aria-live="polite"><div><span>{t('Stock actuel')}</span><strong>{product.quantity}</strong></div><ArrowRight size={20}/><div><span>{t('Après mouvement')}</span><strong style={{color:after<0?'var(--destructive)':undefined}}>{Number.isFinite(after)?after:'—'}</strong></div></div><Field label={t('Motif du mouvement')} hint={t('Réception, vente, inventaire, produit abîmé… Décrivez ce qui a réellement eu lieu.')}><textarea required minLength={3} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder={t('Ex. Réception de 20 unités du fournisseur…')}/></Field><p className="biz-form-hint">{t('Une fois enregistré, ce mouvement reste dans l’historique. Pour le corriger, enregistrez un mouvement inverse avec un motif explicite.')}</p>{recent.length>0&&<details><summary className="biz-text-action">{t('Derniers mouvements de ce produit')}</summary><div className="biz-import-preview">{recent.map(m=><p key={m.id}>{m.delta>0?'+':''}{m.delta} · {movementReason(m,locale)}<small style={{display:'block',color:'var(--muted-foreground)'}}>{dateTime(intlLocale,m.createdAt,state.company!.timezone)} · {m.actorName}</small></p>)}</div></details>}<FormError message={error}/><FormFooter busy={busy} cancel={cancel} label={t('Valider le mouvement')}/></form>;
}
function InviteForm({companyId,busy,run,onChanged,cancel}:{companyId:string;busy:boolean;run:Mutation;onChanged:(result?:BusinessResult)=>Promise<void>;cancel:()=>void}){
 const {t,intlLocale}=useI18n();
 const [role,setRole]=useState<InviteRole>('employee'),[code,setCode]=useState(''),[error,setError]=useState(''),[copied,setCopied]=useState(false);
 async function submit(event:FormEvent){event.preventDefault();setError('');try{const result=await run({action:'invite',companyId,role});if(!result.invitationCode)throw new Error(t('Le code n’a pas été reçu. Vérifiez les invitations avant de réessayer.'));setCode(result.invitationCode);await onChanged();}catch(err){setError(errorMessage(err));}}
 async function copy(){try{await navigator.clipboard.writeText(code);setCopied(true);}catch{setError(t('La copie automatique est indisponible. Sélectionnez le code pour le copier.'));}}
 return code?<div className="biz-form"><div className="biz-issued-code"><p>{t('Inviter en tant que')} {t(businessRoleLabels[role]).toLocaleLowerCase(intlLocale)}</p><code style={{userSelect:"all",overflowWrap:"anywhere"}}>{code}</code><button className="biz-btn" type="button" onClick={()=>void copy()}>{copied?<Check size={15}/>:<Copy size={15}/>} {copied?t('Code copié'):t('Copier le code')}</button></div><p className="biz-form-hint">{t('Copiez ce code avant de fermer. Il ne sera plus visible ensuite. Transmettez-le en privé à la personne invitée, qui le collera dans « Rejoindre une entreprise ».','Copy this code before closing. It won’t be shown again. Share it privately with the person joining your company.') }</p><FormError message={error}/><div className="biz-form-footer"><button type="button" className="biz-btn is-primary" onClick={cancel}>{t('Terminer')}</button></div></div>:<form className="biz-form" onSubmit={submit}><Field label={t('Rôle du collaborateur')}><Pick value={role} onChange={value=>setRole(value as InviteRole)} label={t('Rôle du collaborateur')} options={roleOptions(t)}/></Field><p className="biz-form-hint">{t('Le code donne les droits du rôle choisi à la personne qui l’utilise en premier. Vous pouvez le révoquer depuis la liste des invitations.')}</p><FormError message={error}/><FormFooter busy={busy} cancel={cancel} label={t('Créer un code d’invitation')}/></form>;
}
function ImportForm({companyId,target,busy,run,finish,cancel}:FormProps&{companyId:string;target:'products'|'contacts'}){
 const {t}=useI18n();
 const productExample:BusinessProductFields={sku:t('EXEMPLE-001'),name:t('Nom de votre produit'),description:'',category:'',barcode:'',unit:t('unité'),purchaseCents:500,saleCents:1200,vatBps:2000,minStock:5,maxStock:20};
 const contactExample:BusinessContactFields={kind:'customer',name:t('Nom de votre client'),email:'',phone:'',address:'',notes:''};
 const [rows,setRows]=useState<BusinessProductFields[]|BusinessContactFields[]>([]),[filename,setFilename]=useState(''),[error,setError]=useState(''),[reading,setReading]=useState(false);
 async function read(file?:File){setRows([]);setFilename('');setError('');if(!file)return;setReading(true);try{if(file.size>480_000)throw new Error(t('Le fichier dépasse 480 Ko. Réduisez-le à 100 lignes maximum.'));const parsed:unknown=JSON.parse(await file.text());if(!Array.isArray(parsed)||!parsed.length||parsed.length>businessLimits.importRows)throw new Error(t('Le fichier doit contenir un tableau JSON de 1 à 100 fiches.'));const validated=parsed.map((row,index)=>{const result=(target==='products'?productFieldsSchema:contactFieldsSchema).safeParse(row);if(!result.success)throw new Error(t(`Ligne ${index+1} : ${result.error.issues[0]?.message||t('fiche invalide')}. Consultez le modèle.`, `Row ${index+1} — ${result.error.issues[0]?.message||t('fiche invalide')}. Check the template.`));return result.data;});setRows(validated as BusinessProductFields[]|BusinessContactFields[]);setFilename(file.name);}catch(err){setError(errorMessage(err));}finally{setReading(false);}}
 async function submit(event:FormEvent){event.preventDefault();setError('');try{if(!rows.length)throw new Error(t('Choisissez un fichier valide avant de continuer.'));await finish(await run(target==='products'?{action:'import_products',companyId,rows:rows as BusinessProductFields[]}:{action:'import_contacts',companyId,rows:rows as BusinessContactFields[]}));}catch(err){setError(errorMessage(err));}}
 return <form className="biz-form" onSubmit={submit}><p className="biz-form-hint">{target==='products'?t('Les montants sont exprimés en centimes HT et la TVA en centièmes de pourcent (2 000 = 20 %). Le stock initial est toujours zéro.'):t('Chaque fiche contient kind: "customer" pour un client ou "supplier" pour un fournisseur.')} {t('L’import ajoute de nouvelles fiches ; il ne remplace pas les fiches existantes.')}</p><button type="button" className="biz-btn" onClick={()=>downloadJson([target==='products'?productExample:contactExample],t('modele-')+target+'-tymio.json')}><Download size={15}/>{t('Télécharger le modèle JSON')}</button><Field label={t('Fichier à importer')} hint={t('Tableau JSON · 100 fiches maximum · 480 Ko maximum')}><input className="biz-file-input" type="file" accept=".json,application/json" disabled={busy||reading} onChange={e=>void read(e.target.files?.[0])}/></Field>{reading&&<p role="status">{t('Vérification du fichier…')}</p>}{rows.length>0&&<div className="biz-import-preview"><strong>{rows.length} {rows.length===1?t('fiche prête à importer','record ready to import'):t('fiches prêtes à importer','records ready to import')}</strong><p>{filename}</p><small>{rows.slice(0,4).map(row=>row.name).join(' · ')}{rows.length>4?'…':''}</small></div>}<p className="biz-export-note">{t('Les doublons et erreurs bloquent tout le fichier : aucune fiche n’est ajoutée partiellement. Retirez les lignes déjà présentes avant d’importer.')}</p><FormError message={error}/><FormFooter busy={busy||reading} cancel={cancel} label={t('Importer les fiches')}/></form>;
}
function ConfirmForm({command,busy,run,finish,cancel}:FormProps&{command:BusinessCommand}){const {t}=useI18n();const [error,setError]=useState('');async function submit(event:FormEvent){event.preventDefault();setError('');try{await finish(await run(command));}catch(err){setError(errorMessage(err));}}return <form className="biz-form" onSubmit={submit}><FormError message={error}/><FormFooter busy={busy} cancel={cancel} label={t('Confirmer')}/></form>;}
