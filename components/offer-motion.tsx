'use client';
import {useEffect} from 'react';

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function OfferMotion() {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>('.offer-page');
    if (!page || !('IntersectionObserver' in window)) return;

    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const desktop = matchMedia('(min-width: 901px) and (min-height: 601px)');
    const reveals = [...page.querySelectorAll<HTMLElement>('[data-offer-reveal]')];
    const hero = page.querySelector<HTMLElement>('.offer-hero-art');
    const tour = page.querySelector<HTMLElement>('.offer-tour-layout');
    const steps = [...page.querySelectorAll<HTMLElement>('[data-offer-step]')];
    const scenes = [...page.querySelectorAll<HTMLElement>('[data-offer-scene]')];
    const links = [...page.querySelectorAll<HTMLAnchorElement>('[data-offer-jump]')];
    let frame = 0;
    let range = 1;
    let dirty = true;
    let selected = -1;
    let tourNear = false;

    const paint = () => {
      frame = 0;
      const height = window.innerHeight;
      const moving = !preference.matches;
      const trackTour = desktop.matches && !preference.matches && tourNear && tour;
      if (dirty) {
        range = Math.max(1, document.documentElement.scrollHeight - height);
        dirty = false;
      }
      // Collect positions before updating CSS.
      const heroRect = moving ? hero?.getBoundingClientRect() : undefined;
      const tourRect = trackTour ? tour.getBoundingClientRect() : undefined;
      const stepPositions = trackTour ? steps.map(step => step.getBoundingClientRect()) : [];
      const scroll = window.scrollY;

      if (moving) {
        page.style.setProperty('--offer-page-progress', String(clamp(scroll / range)));
        if (heroRect && hero) {
          const start = height * .45;
          const progress = clamp((start - heroRect.top) / (start + heroRect.height));
          hero.style.setProperty('--journey', String(progress));
        }
      }
      if (tourRect && tour && stepPositions.length > 0) {
        const pivot = height * .49;
        const current = stepPositions.reduce((active, step, index) => step.top <= pivot ? index : active, 0);
        if (current !== selected) {
          selected = current;
          steps.forEach((step, index) => step.dataset.offerActive = String(index === current));
          scenes.forEach((scene, index) => scene.dataset.offerActive = String(index === current));
          links.forEach((link, index) => index === current ? link.setAttribute('aria-current', 'step') : link.removeAttribute('aria-current'));
        }
        if (moving) {
          const distance = Math.max(1, tourRect.height - stepPositions[stepPositions.length - 1].height);
          tour.style.setProperty('--offer-tour-progress', String(clamp((pivot - tourRect.top) / distance)));
        }
      } else if ((!desktop.matches || preference.matches) && selected !== -1) {
        selected = -1;
        links.forEach(link => link.removeAttribute('aria-current'));
      }
    };

    const schedule = () => {
      if (!frame && !document.hidden && (!preference.matches || dirty)) frame = requestAnimationFrame(paint);
    };
    const measure = () => { dirty = true; schedule(); };
    const enters = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.offerEntered = 'true';
        enters.unobserve(entry.target);
      }
    }, {threshold: .12});
    const near = new IntersectionObserver(entries => {
      tourNear = entries.some(entry => entry.isIntersecting);
      if (tourNear) schedule();
    }, {rootMargin: '120px 0px'});
    if (tour) near.observe(tour);
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    resize?.observe(page);

    const sync = () => {
      const still = preference.matches;
      page.dataset.offerMotion = still ? 'paused' : 'running';
      enters.disconnect();
      if (!still) reveals.forEach(element => {
        if (!element.dataset.offerEntered) enters.observe(element);
      });
      measure();
    };

    sync();
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', measure);
    document.addEventListener('visibilitychange', measure);
    preference.addEventListener('change', sync);
    desktop.addEventListener('change', measure);
    return () => {
      cancelAnimationFrame(frame);
      enters.disconnect();
      near.disconnect();
      resize?.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
      document.removeEventListener('visibilitychange', measure);
      preference.removeEventListener('change', sync);
      desktop.removeEventListener('change', measure);
    };
  }, []);

  return null;
}
