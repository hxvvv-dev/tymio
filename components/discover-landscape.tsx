import {memo} from 'react';

// Group the stars and pines into paths so each layer moves as one surface.
// Deterministic coordinates keep the server and client illustrations identical.
function stars(count:number,seed:number){
  return Array.from({length:count},(_,i)=>{
    const x=(i*173+seed*79)%997;
    const y=(i*i*31+seed*53+i*7)%211;
    return 'M'+x+' '+y+'h.2';
  }).join('');
}
function forest(start:number,base:number,n:number,spacing:number,slope:number,scale:number){
  return Array.from({length:n},(_,i)=>{
    const x=start+i*spacing, y=base-i*slope;
    const h=(8+(i*23)%37)*scale, w=h*.17;
    return 'M'+x+' '+y+'l'+[-w,0,w*.5,-h*.32,-w*.31,0,w*.48,-h*.33,-w*.22,0,w*.55,-h*.35,
      w*.55,h*.35,-w*.22,0,w*.48,h*.33,-w*.31,0,w*.5,h*.32].map(v=>Math.round(v*10)/10).join(' ')+'Z';
  }).join('');
}
const banks=[forest(0,263,44,9,-.7,1.35),forest(752,286,34,8,2,1.1),
  forest(0,444,28,12,-2,3.1),forest(826,483,15,13,9,2.7)].join('');
const dust=stars(90,5),glints=stars(38,1);

export const DiscoverLandscape=memo(function DiscoverLandscape(){
  return <div aria-hidden="true" className="journey-lake">
    <div className="journey-sky"/>
    <div className="journey-moon"/>
    <svg viewBox="0 0 1000 700" preserveAspectRatio="none">
      <defs>
        <linearGradient id="tour-water" x2="0" y2="1">
          <stop stopColor="var(--lake-water)"/><stop offset="1" stopColor="var(--lake-bank)"/>
        </linearGradient>
        <linearGradient id="tour-wake">
          <stop stopColor="white" stopOpacity="0"/><stop offset=".5" stopColor="white"/><stop offset="1" stopColor="white" stopOpacity="0"/>
        </linearGradient>
      </defs>
      <g className="journey-stars" fill="white" stroke="white" strokeLinecap="round">
        <path d={dust} strokeWidth="1.5" opacity=".66"/>
        <path className="journey-glints" d={glints} strokeWidth="2.6"/>
        <path stroke="none" d="M398 86l1 5 5 1-5 1-1 5-1-5-5-1 5-1zM841 91l2 7 6 1-6 1-2 7-1-7-6-1 6-1zM561 42l1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/>
        <path className="journey-comet" d="M0 0h105" stroke="url(#tour-wake)" strokeWidth="2"/>
      </g>
      <g fill="var(--lake-far)">
        <path d="M0 213L117 98l58 46 22-4 41 37 61-28 37-30 20 9 12-4 56 34 31 9 51 35 44-10 38-17 68 36 42-19 35-5 56-46 17-5 20-29 15 13 24 6 36 39 40 14 29 28v91H0Z"/>
        <path fill="white" opacity=".31" d="M258 175l41-26 37-30 20 9 12-4 56 34-56-24 6 12-37-23-21 25 3-10zM753 177l36-36 17-5 20-29 15 13 24 6 36 39-41-32 6 13-27-18 2 11-16-22-12 22-18 9 3-9Z"/>
        <path opacity=".24" fill="var(--lake-bank)" d="M336 119l-15 35 8-7-34 60-49-25 46-24zM826 107l-19 50 4-6-12 23-98 45 47-37 49-36 11-10z"/>
      </g>
      <path fill="var(--lake-mid)" d="M0 128l185 28 93 47 83-42 45 18 32 22 68 2 57 30 55-5 80-21 45 4 69-49 61 24 69-41 58-19v168H0z"/>
      <path fill="var(--lake-ridge)" d="M0 134l180 10 101 40 53 24 43-6 83 36 80 7 44 14 96-12 72-21 79-19 52-28 49 2 68-45v140H0z"/>
      <path fill="url(#tour-water)" d="M0 270H1000V700H0z"/>
      <path fill="var(--lake-bank)" d="M0 155l203 68 74 9 108 32 120 15-181 6-196 33L0 337zM1000 167l-47 20-42 39-86 12-56 22-93 17 166 4 158 24z"/>
      <g stroke="var(--lake-shine)" strokeLinecap="round" fill="none">
        <path opacity=".35" d="M300 298h127m-50 9h70m61-22h50m34 15h-38m120 3h83m-33 10h87m32 25h-93m-20 1h-35m-230-11h-35m12 35h-82m223-5h85m5 22h71"/>
        <g className="journey-reflection">
          <path opacity=".74" strokeWidth="2" d="M-46 271h92m-79 4h48m-36 3h59m-80 5h32m9 0h22m-43 5h51m-68 5h44m5 4h30m-50 6h37m-71 7h57m-25 6h33m-49 8h32m-3 7h35m-61 8h18m8 10h26m-27 17h17"/>
          <path className="journey-ripples" d="M-63 287h40m35 3h53m-79 5h55m-56 3h-55m58 9h39m-49 11h34m17 6h35m-76 9h38m-3 9h-66m31 13h26m-5 23h21"/>
        </g>
      </g>
      <g className="journey-boat"><g transform="translate(570 321)"><g className="journey-sail">
        <path fill="var(--lake-bank)" d="M-30 0h60l-10 8h-39zm28-62h2V0h-2z"/>
        <path fill="#f3fbff" d="M-5-57V-4h-23Q-10-25-5-57Z"/>
        <path fill="#afdfff" d="M3-45L24-4H3Z"/>
        <path fill="var(--lake-bank)" opacity=".42" d="M-19 11h38l-8 3h-23zm6 7h24l-5 2H-9zm7 6H5l-7 12z"/>
      </g></g>
      </g>
      <g fill="var(--lake-bank)">
        <path d="M0 245l270 22 165 27-286 23zM1000 201L752 272l-33 15 281 15zM0 318l263 93 135 89L0 700zM1000 333L826 466l-104 82 278 152z"/>
        <path d={banks}/>
      </g>
    </svg>
  </div>;
});
