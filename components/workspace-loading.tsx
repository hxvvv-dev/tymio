'use client';
import {useI18n} from '@/components/language-provider';
export function WorkspaceLoading(){
 const {t}=useI18n();
 return <div className="workspace-loading" aria-busy="true">
  <aside aria-hidden="true"><a className="brand" tabIndex={-1} href="/decouvrir"><img src="/tymio-logo.png" alt="" width={36} height={44}/>tymio.</a><i className="loading-line loading-action"/><div className="loading-navigation">{[0,1,2,3].map(n=><i className="loading-line" key={n}/>)}</div></aside>
  <main><div className="loading-topbar" aria-hidden="true"><i className="loading-line"/><i className="loading-dot"/></div><div className="loading-canvas"><div className="loading-heading"><img src="/tymio-logo.png" alt="" width={34} height={42}/><div role="status"><strong>{t("Votre espace se prépare")}</strong><span>{t("Vos rendez-vous arrivent…")}</span></div></div><div className="loading-toolbar" aria-hidden="true"><i className="loading-line"/><i className="loading-line"/></div><div className="loading-calendar" aria-hidden="true"><div className="loading-days">{[0,1,2,3,4].map(n=><span key={n}><i className="loading-line"/></span>)}</div><div className="loading-grid"><i className="loading-event"/><i className="loading-event"/><i className="loading-event"/></div></div></div></main>
 </div>;
}
