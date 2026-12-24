"use client";

import { useEffect } from "react";

// Content stays visible without JavaScript. Each mounted element enters once,
// including cards loaded later, without replaying on routine data refreshes.
const targets = [
  'main h1', 'main h2', '.workspace h1', '.workspace h2',
  '.hero-copy > p', '.hero-actions', '.hero-calendar', '.feature-grid > article',
  '.landing-chat', '.trust-section', '.landing-cta', '.info-note',
  '.voice-hero', '.mio-hero', '.team-tile', '.group-action-card', '.group-hub-header',
  '.group-tabs', '.group-panel', '.group-calendar-panel', '.group-danger-panel',
  '.settings-card', '.business-entry-card', '.account-card', '.mail-card', '.mail-empty',
  '.daily-entry', '.list-item', '.history-row', '.empty-card', '[data-reveal]',
].join(',');

export function SiteMotion() {
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
    const visibility=()=>{document.documentElement.dataset.motionPaused=String(document.hidden);};
    document.addEventListener('visibilitychange',visibility);visibility();
    const ambient=new IntersectionObserver(entries=>{for(const e of entries)(e.target as HTMLElement).dataset.motionVisible=String(e.isIntersecting);},{threshold:.1});
    const watchAmbient=(root:Element)=>{if(root.matches('.ambient-motion'))ambient.observe(root);root.querySelectorAll('.ambient-motion').forEach(e=>ambient.observe(e));};
    watchAmbient(document.body);
    const ambientNodes=new MutationObserver(records=>{for(const r of records){r.addedNodes.forEach(n=>{if(n instanceof Element)watchAmbient(n);});r.removedNodes.forEach(n=>{if(n instanceof Element){ambient.unobserve(n);n.querySelectorAll('.ambient-motion').forEach(e=>ambient.unobserve(e));}});}});
    ambientNodes.observe(document.body,{childList:true,subtree:true});
    let cleanup = () => {};
    function setup() {
      cleanup();
      if (preference.matches) return;
      const tokens = getComputedStyle(document.documentElement);
      const duration = parseFloat(tokens.getPropertyValue('--ui-enter')) || 220;
      const easing = tokens.getPropertyValue('--ui-ease').trim() || 'ease-out';
      const seen = new WeakSet<Element>();
      const waiting = new Set<Element>();
      const active = new Map<Element, Animation>();
      const observer = new IntersectionObserver(entries => {
        let index = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const element = entry.target;
          observer.unobserve(element);
          waiting.delete(element);
          // Focused controls and their parents must never fade while being used.
          if (element.contains(document.activeElement)) continue;
          const animation = element.animate([
            { opacity: 0.8, transform: 'translateY(4px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ], { duration, delay: Math.min(index++ * 12, 24), easing, fill: 'none' });
          active.set(element, animation);
          animation.onfinish = () => active.delete(element);
        }
      }, { threshold: 0, rootMargin: '0px 0px -24px 0px' });
      function add(element: Element) {
        if (seen.has(element) || element.closest('[role="dialog"], .mio-dock, .workspace-body, [data-motion="off"], .mk-color-story')) return;
        // Animate the enclosing card only, not its nested title as well.
        if (element.parentElement?.closest(targets)) return;
        seen.add(element);
        waiting.add(element);
        observer.observe(element);
      }
      function scan(root: Element) {
        if (root.matches(targets)) add(root);
        root.querySelectorAll(targets).forEach(add);
      }
      scan(document.body);
      const mutations = new MutationObserver(records => {
        for (const record of records) {
          record.addedNodes.forEach(node => { if (node instanceof Element) scan(node); });
        }
        // Release detached nodes on navigation, even if never scrolled into view.
        for (const element of waiting) if (!element.isConnected) {
          observer.unobserve(element); waiting.delete(element);
        }
        for (const [element, animation] of active) if (!element.isConnected) {
          animation.cancel(); active.delete(element);
        }
      });
      mutations.observe(document.body, { childList: true, subtree: true });
      const revealFocus = (event: FocusEvent) => {
        for (const [element, animation] of active) if (element.contains(event.target as Node)) {
          animation.cancel(); active.delete(element);
        }
      };
      document.addEventListener('focusin', revealFocus);
      cleanup = () => {
        observer.disconnect(); mutations.disconnect(); waiting.clear();
        active.forEach(animation => animation.cancel()); active.clear();
        document.removeEventListener('focusin', revealFocus);
      };
    }
    setup();
    preference.addEventListener('change', setup);
    return () => { cleanup(); ambient.disconnect(); ambientNodes.disconnect(); document.removeEventListener('visibilitychange',visibility);delete document.documentElement.dataset.motionPaused;preference.removeEventListener('change', setup); };
  }, []);
  return null;
}
