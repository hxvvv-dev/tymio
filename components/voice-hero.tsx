'use client';
import {MioBeam} from './mio-beam';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useI18n} from './language-provider';
import {mountVoice} from './voice-motion';

export function VoiceHero(){
 const {t}=useI18n();
 const root=useRef<HTMLDivElement>(null);
 const [scrolling,setScrolling]=useState(false);
 const phrases=useMemo(()=>[
   t('« Mio, qu’est-ce que j’ai demain ? »','“Mio, what’s on my calendar tomorrow?”'),
   t('« Mio, quand suis-je libre demain ? »','“Mio, when am I free tomorrow?”'),
   t('« Rappelle-moi de répondre à Léa. »','“Remind me to reply to Léa.”')
 ],[t]);
 useEffect(()=>{if(root.current)return mountVoice(root.current,phrases,setScrolling)},[phrases]);
 return <div className="voice-stage" ref={root} data-entry="scene">
  <div className="portrait">
    <canvas className="sound" width="1600" height="1280" aria-hidden="true"></canvas>
    <button type="button" className="mio-companion" data-awake="true" aria-label={t("Rejouer les animations de Mio, sans activer le microphone","Replay Mio’s animations without using the microphone")}>
      <svg className="mio-avatar" data-state="idle" data-confirmed="false" viewBox="0 0 96 116" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <image href="/tymio-logo.png" id="brand-sprite" x="-14.62" y="-6.23" width="123.26" height="123.26"/>
          <clipPath id="mio-base"><rect x="7" y="84.45" width="80" height="24"/></clipPath>
          <clipPath id="mio-top"><rect x="7" y="8" width="80" height="76.55"/></clipPath>
          <clipPath id="mio-left"><rect x="30.3" y="53.9" width="14.6" height="9.7"/></clipPath>
          <clipPath id="mio-right"><rect x="49.4" y="53.9" width="14.8" height="9.7"/></clipPath>
          <radialGradient id="visor" cx="48%" cy="58%" r="52%">
            <stop offset="0" stop-color="#041434"/><stop offset=".76" stop-color="#041434"/>
            <stop offset="1" stop-color="#041434" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <g className="mio-listen-rings" fill="none" stroke="#27e5f7" strokeWidth=".7"><ellipse cx="47" cy="106" rx="26" ry="5"/><ellipse cx="47" cy="106" rx="26" ry="5"/></g>
        <g className="mio-character">
          <use href="#brand-sprite" clipPath="url(#mio-base)"/>
          <g className="mio-head">
            <use href="#brand-sprite" clipPath="url(#mio-top)"/>
            <rect x="29" y="53.5" width="36" height="11" fill="#041434"/>
            <g className="mio-face-look">
              <g className="mio-face" fill="#00e8f6">
                <g className="mio-eyes">
                  <use className="mio-eye-left" href="#brand-sprite" clipPath="url(#mio-left)"/>
                  <use className="mio-eye-right" href="#brand-sprite" clipPath="url(#mio-right)"/>
                  <path className="mio-mouth" d="M40 65h3v2h8v-2h3v4h-4v2h-6v-2h-4Z"/>
                </g>
                <path className="mio-open-eyes" d="M35 51h5v11h-5zM54 51h5v11h-5zM43 66h9v2h-9z"/>
                <g className="mio-wave">
                  <rect x="31.5" width="3" rx=".8"/><rect x="38.5" width="3" rx=".8"/><rect x="45.5" width="3" rx=".8"/><rect x="52.5" width="3" rx=".8"/><rect x="59.5" width="3" rx=".8"/>
                </g>
                <g className="mio-dots">
                  <rect x="34" y="55" width="5" height="5" rx=".8"/><rect x="45" y="55" width="5" height="5" rx=".8" style={{animationDelay:'.18s'}}/><rect x="56" y="55" width="5" height="5" rx=".8" style={{animationDelay:'.36s'}}/>
                </g>
              </g>
            </g>
            <g className="mio-rays" fill="#3ba5ff"><path d="M83 28H86V25H89V22H92V26H89V29H86V32H83Z M85 40H94V44H85Z M84 53H87V56H91V60H87V57H84Z" transform="translate(-2 -4)"/></g>
          </g>
        </g>
      </svg>
    </button>
  </div>
  <div className="quote"><span aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><b>{phrases[0]}</b><MioBeam active={scrolling} radius={16} darkSurface/></div>
</div>;
}
