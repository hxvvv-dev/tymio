'use client';

import {Square} from 'lucide-react';
import {Mic} from './animated-icons';

// A new amount can be offscreen on mobile. Start its animation only when visible.
function revealPrice(element: HTMLElement | null) {
  if (!element || !('IntersectionObserver' in window)) return;
  const {top, bottom} = element.getBoundingClientRect();
  if (bottom > 0 && top < window.innerHeight) {
    element.dataset.priceVisible = 'true';
    return;
  }
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      element.dataset.priceVisible = 'true';
      observer.disconnect();
    }
  });
  observer.observe(element);
  return () => observer.disconnect();
}

/** Adapted from the free Transitions.dev number-pop-in, checkbox-check and success-check examples. */
export function MotionNumber({value, className, price = false}: {value: string | number; className?: string; price?: boolean}) {
  const text = String(value);
  // Keep the full localized amount available to screen readers as a single value.
  const digits = [...text].filter(char => /[0-9]/.test(char)).length;
  let index = 0;
  return <strong className={className} aria-label={text}>
    <bdi key={text} ref={price ? revealPrice : undefined} aria-hidden="true" className={price ? "ui-number ui-price" : "ui-number"}>
      {[...text].map((char, position) => {
        if (price && /[.,]/.test(char)) return <i key={position}>{char}</i>;
        if (!/[0-9]/.test(char)) return char;
        const stagger = Math.max(0, ++index - Math.max(1, digits - 2));
        return <i key={position} data-stagger={stagger}>{char}</i>;
      })}
    </bdi>
  </strong>;
}

export function Tick({size = 16, success = false}: {size?: number; success?: boolean}) {
  return <svg className={success ? 'ui-tick ui-success' : 'ui-tick'} width={size} height={size}
    viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path pathLength="1" d="M2.5 8.5 6 12 13.5 4"/>
  </svg>;
}

export function DictationIcon({active}: {active: boolean}) {
  return <span className="ui-dictation" data-active={active} aria-hidden="true">
    <Mic size={18}/><Square size={18}/>
  </span>;
}

export function MoreArrow({size = 18}: {size?: number}) {
  return <svg className="ui-more" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 8H11" className="ui-shaft"/>
    <path d="M7 4L11 8" className="ui-top"/>
    <path d="M11 8L7 12" className="ui-bottom"/>
  </svg>;
}
