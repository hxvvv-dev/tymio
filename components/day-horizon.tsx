import {memo} from 'react';

// The same landscape follows both palettes. Keep the shoreline and reflection
// aligned as the text grows, without stretching the sun on narrower screens.
export const DayHorizon = memo(function DayHorizon(){
  return <svg className="day-horizon" aria-hidden="true" viewBox="0 0 760 220" preserveAspectRatio="xMaxYMid slice">
    <defs>
      <linearGradient id="day-sky" x2="0" y2="1">
        <stop stopColor="var(--zenith)"/><stop offset=".7" stopColor="var(--horizon)"/>
      </linearGradient>
      <linearGradient id="day-water" x2="0" y2="1">
        <stop stopColor="var(--water)"/><stop offset="1" stopColor="var(--ridge)"/>
      </linearGradient>
      <radialGradient id="day-halo">
        <stop stopColor="var(--sun)" stopOpacity=".56"/><stop offset="1" stopColor="var(--sun)" stopOpacity="0"/>
      </radialGradient>
      <path id="day-pine" d="M0 0l-3 13 1-1-3 10 2-1-4 9 3-1-5 10 8-1v5h2v-5l8 1-5-10 3 1-4-9 2 1-3-10 1 1z"/>
      <g id="day-grove">
        <use href="#day-pine" x="0" y="12"/><use href="#day-pine" transform="translate(10 4) scale(1.3)"/>
        <use href="#day-pine" x="20" y="14"/><use href="#day-pine" x="29" y="9"/>
        <use href="#day-pine" transform="translate(40 19) scale(.8)"/>
      </g>
    </defs>
    <path fill="url(#day-sky)" d="M0 0h760v220H0z"/>
    <circle cx="551" cy="73" r="127" fill="url(#day-halo)"/>
    <circle cx="551" cy="73" r="28" fill="var(--sun)"/>
    <g className="day-stars" fill="var(--sun)">
      {[[210,45],[310,25],[337,64],[365,39],[395,54],[432,23],[435,70],[462,56],[505,28],[602,48],[646,16],[672,38],[720,25],[729,72],[695,61],[569,14],[244,63]].map(([x,y],i)=>
        <circle key={x} cx={x} cy={y} r={i%3===0?1.25:.75}/>)}
      <path d="M395 20l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM625 55l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>
    </g>
    <path fill="var(--far)" d="M0 115L219 41l32 16 26 3 16 13 38 6 46 25 36-8 43-21 27 9 32 19 29 5 37-13 18-14 16-3 45-27 21 9 16 14 18 2 45 30v57H0z"/>
    <path fill="var(--horizon)" opacity=".55" d="M609 82l51-31 21 9 16 14-30-13 5 10-17-12-10 12 1-6zM422 92l34-17 27 9-16-2 2 5-15-9z"/>
    <path fill="var(--mid)" d="M0 38l186 14 47 28 54 7 28-8 28 8 34 21 47 11 33-4 24-9 25 3 30 10 40 4 54-22 44-12 27-16 59-15v110H0z"/>
    <path fill="var(--ridge)" d="M0 90l185-25 43 20 57 9 39 15 33 2 45 14 32 1 52 16 71-4 36-8 38-17 44-8 85-30v91H0z"/>
    <path fill="url(#day-water)" d="M0 144h760v76H0z"/>
    <path fill="none" stroke="var(--sun)" opacity=".62" strokeLinecap="round" d="M522 145h59m-48 3h34m-51 3h33m5 1h26m-48 3h25m-13 4h26m-52 3h22m4 3h15m-4 5h28m-51 4h15m-37 11h30m18 4h14m-32 6h9m-85-39h32m82 4h35m-186 14h41m121 9h57m-196 10h36"/>
    <g fill="var(--shore)">
      <path d="M0 96l244 12 64 13 68 23 71 8-93 5L0 180zM760 105l-47 8-45 20-30 6-38 7 160 4z"/>
      <use href="#day-grove" transform="translate(662 121) scale(.32)"/>
      <use href="#day-grove" transform="translate(682 108) scale(.5)"/>
      <use href="#day-grove" transform="translate(706 83) scale(.9)"/>
      <use href="#day-grove" transform="translate(349 123) scale(.45)"/>
      <path d="M490 176h40l-6 5h-28zM509 139h1v37h-1z"/>
    </g>
    <path fill="var(--sun)" d="M507 142v31h-15zM512 150l12 23h-12z"/>
    <path fill="var(--shore)" opacity=".32" d="M495 183h30l-4 2h-19zm5 5h16l-2 2h-13zm6 6h6l-3 9z"/>
    <g fill="var(--near)">
      <path d="M760 138l-38 27-34 7-35 17-64 17-45 14h216zM0 105l235 20 57 29 45 9 29 17 42 13 45 27H0z"/>
      {[0,1,2,3,4,5].map(i=><use key={i} href="#day-grove" transform={`translate(${628+i*24} ${180-i*26}) scale(${.5+i*.35})`}/>)}
      <use href="#day-grove" transform="translate(290 76) scale(2)"/>
      <use href="#day-grove" transform="translate(340 118) scale(1.25)"/>
      <use href="#day-grove" transform="translate(386 162) scale(.8)"/>
    </g>
  </svg>;
});
