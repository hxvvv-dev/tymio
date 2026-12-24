// Appearance only, for the standalone public pages. No network or private data.
(()=>{
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  let choice='system';
  try{choice=localStorage.getItem('tempo-theme')||'system';}catch{}
  function apply(){
    const dark=choice==='dark'||(choice!=='light'&&media.matches);
    document.documentElement.classList.toggle('dark',dark);
    document.documentElement.classList.toggle('light',!dark);
    document.documentElement.style.colorScheme=dark?'dark':'light';
    document.querySelectorAll('[data-theme-toggle]').forEach(button=>{
      const label=dark?'Activer le thème clair':'Activer le thème sombre';
      button.setAttribute('aria-label',label);button.setAttribute('title',label);button.setAttribute('aria-pressed',String(dark));
    });
  }
  apply();
  document.addEventListener('DOMContentLoaded',apply);
  document.addEventListener('click',event=>{
    if(!(event.target instanceof Element)||!event.target.closest('[data-theme-toggle]'))return;
    choice=document.documentElement.classList.contains('dark')?'light':'dark';
    try{localStorage.setItem('tempo-theme',choice);}catch{}
    apply();
  });
  media.addEventListener('change',apply);
  window.addEventListener('storage',event=>{if(event.key==='tempo-theme'){choice=event.newValue||'system';apply();}});
})();
