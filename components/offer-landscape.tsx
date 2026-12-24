import {useId} from 'react';
import './offer-landscape.css';

export function OfferLandscape({business}: {business: boolean}) {
  const id = useId().replaceAll(':', '');
  const paint = (key: string) => `url(#${id}-${key})`;
  return <svg className="offer-landscape" viewBox="0 0 640 386" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id={id+'-sky'} x2="0" y2="1">
        <stop stopColor={business?'#09233c':'#081e4e'}/>
        <stop offset=".43" stopColor={business?'#278798':'#357ad0'}/>
        <stop offset=".69" stopColor={business?'#9de9d6':'#b2dcfa'}/>
      </linearGradient>
      <radialGradient id={id+'-sun'}>
        <stop stopColor="#fff8d8" stopOpacity=".84"/><stop offset="1" stopColor="#fff8d8" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={id+'-water'} x2="0" y2="1">
        <stop stopColor="#79caff"/><stop offset="1" stopColor="#15467f"/>
      </linearGradient>
      <linearGradient id={id+'-lit'} x2=".2" y2="1">
        <stop stopColor="#fff9cd"/><stop offset="1" stopColor="#ffba72"/>
      </linearGradient>
      <path id={id+'-pine'} d="M0 0l-10 34h4l-10 26h6l-12 26h19v14h6V86h19L10 60h6L6 34h4Z"/>
    </defs>
    <rect width="640" height="386" fill={paint('sky')}/>
    {Array.from({length:42},(_,i)=><circle key={i} cx={(i*137)%640} cy={8+(i*i*31)%122} r={i%4===0?1.4:.8} fill="#d2f7ff" opacity={.32+i%5*.12}/>)}
    <g className="offer-sun">
      <circle cx="437" cy="135" r="151" fill={paint('sun')}/>
      <circle cx="437" cy="135" r="49" fill="#fff6d5"/>
    </g>
    <g fill="#e1f8ff" opacity=".3" className="offer-clouds">
      <path d="M58 103h174l-64-5-26-8-27 4-9 5zM342 157h172l-56-5-20-5-42 6zM475 74h143l-50-6-21-5-23 6z"/>
    </g>
    <path d="M266 71q9-2 14 5q3-9 14-10M299 86q6-2 10 3q3-6 10-7M239 88q5 0 9 4q2-6 8-7" stroke="#092749" strokeWidth="2.6" fill="none" strokeLinecap="round"/>
    {business ? <>
      <g fill="#28677a">{[106,74,90,54,118,97,54,81,69,55,80,105,66,119,84,124].map((h,i)=>
        <g key={i} transform={`translate(${i*42} ${259-h})`}><rect width="40" height={h}/><rect x="7" y="-8" width="17" height="10"/>
          <path d="M6 9h28M6 19h28M6 29h28" stroke="#93d4d7" opacity=".48" strokeDasharray="5 6" strokeWidth="4"/></g>)}</g>
      <path fill="#11354e" d="M0 193l94-24 67 34 85-22 96 24 146-24 60 17 92-26v184H0z"/>
      <path fill="#225978" d="M0 289h640v97H0z"/>
      <path fill="#0c253f" d="M0 324l640-21v83H0z"/>
      <path d="M0 350l640-31" stroke="#547b98" strokeWidth="3" strokeDasharray="64 32"/>
      <g transform="translate(128 0)">
        <path fill="#183f5c" d="M-39 303V157L72 98l103 45v150z"/>
        <path fill="#26647a" d="M-39 157L72 98l103 45z"/>
        <path fill="#102b46" d="M-54 165L71 91l106 45 4 14L72 106-54 176Z"/>
        <path fill="#0c223d" d="M72 106l208-17 120 49-223 12z"/>
        {Array.from({length:9},(_,i)=><path key={i} d={`M${96+22*i} ${104-i*1.8}l107 44`} stroke="#295575" strokeWidth="2"/>)}
        <path d="M173 147l215-12v148l-215 10z" fill="#347f8a"/>
        <path d="M173 157l215-12" stroke="#72c7c5" strokeWidth="3"/>
        <path d="M-13 298V187l155-8v112" fill="#091e35"/>
        {Array.from({length:7},(_,i)=><path key={i} d={`M-8 ${193+i*7}l146-7`} stroke="#4c829a" strokeWidth="5"/>)}
        <path d="M189 177l179-9v98l-179 9z" fill="#102842"/>
        {Array.from({length:5},(_,i)=><rect key={i} x={195+i*35} y={183-i*1.8} width="27" height="81" fill={paint('lit')}/>)}
        <path d="M189 207l179-9M189 250l179-9" stroke="#112f49" strokeWidth="5"/>
        <path d="M181 175l196-10 11 19-216 11z" fill="#65d5cb"/>
        <path d="M172 195l216-11v8l-216 11z" fill="#14465a"/>
        <circle cx="66" cy="145" r="21" fill="#102e4b"/>
        <path d="M55 139l11-6 11 6v12l-11 6-11-6zM55 139l11 6 11-6M66 145v12" fill="none" stroke="#80fff1" strokeWidth="2"/>
      </g>
      {[0,1,2].map(i=><g key={i} transform={`translate(${240+i%2*34} ${270-Math.floor(i/2)*31})`}><rect width="32" height="30" fill="#d99354"/><path d="M0 0l10-6h32L32 0z" fill="#ffdd9c"/><path d="M32 0l10-6v30l-10 6z" fill="#855038"/><rect x="13" width="6" height="11" fill="#ffe5aa"/></g>)}
      <g className="offer-van">
        <path d="M334 300v-55q0-9 9-9h111l21 8 25 31 16 6v22H334Z" fill="#c6f4f4"/>
        <path d="M448 249h24l21 27h-45z" fill="#164263"/>
        <path d="M334 281h182v20H334Z" fill="#1bb6b3"/>
        <path d="M437 238v65" stroke="#287589" strokeWidth="2"/>
        <path d="M361 258h18m-24 7h17m9-13l13 7v14l-13-7zM394 259l13-7v14l-13 7" fill="#0b6584" stroke="#0b6584" strokeWidth="3"/>
        {[368,482].map(x=><circle key={x} cx={x} cy="301" r="12" fill="#79b8c5" stroke="#071c33" strokeWidth="8"/>)}
        <path d="M505 285h13" stroke="#fff4c4" strokeWidth="6"/>
      </g>
    </> : <>
      <path fill="#568eca" d="M0 144l145-24 71 59 72-33 43 20 57-30 70 42 100-53 82 59v84H0Z"/>
      <path fill="#275b99" d="M0 160l136-59 32 20 26-6 81 67 79 32 68-15 119-80 32 13 67-28v137H0Z"/>
      <path fill="#a5daff" d="M94 119l42-18 32 20 26-6 57 47-56-31 6 14-34-17-36-14-23 18 5-12zM490 153l51-34 32 13-27-4 5 10-16-6z"/>
      <path fill="#16427b" d="M0 138l111 24 80 37 63 8 92 22 147-40 147-45v102H0Z"/>
      <path fill={paint('water')} d="M0 225h640v117H0z"/>
      {Array.from({length:13},(_,i)=><path key={i} d={`M${395+Math.sin(i*4)*20} ${227+i*5}h${86-i*5}`} stroke="#fff6cf" strokeWidth="2" opacity=".74"/>)}
      <path d="M0 175l163 40 77 19-54 4 102 13L0 270zm640-17-100 52-56 17 66 8-38 7 128 11z" fill="#0b2f58"/>
      <path d="M0 294Q168 242 318 276T640 251v135H0Z" fill="#0a2346"/>
      <path d="M0 319Q168 264 318 298T640 269" stroke="#468abe" strokeWidth="10" fill="none"/>
      <g className="offer-rider" fill="none" stroke="#061a34" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
        <circle cx="295" cy="278" r="20"/><circle cx="358" cy="291" r="20"/>
        <path d="M295 278l32 7 20-23-33-4-19 20m32 7-16-35m-6-2 11 2m42 41-13-36 9 2" stroke="#75eaff" strokeWidth="3.5"/>
        <path d="M315 245l14 16-6 21m-9-36-9 17 16 9" strokeWidth="8"/>
        <path d="M314 245l20-20" stroke="#ffb965" strokeWidth="15"/>
        <path d="M334 225l4 19 14 11" strokeWidth="6"/>
        <circle cx="345" cy="215" r="9" fill="#071d3b"/><path d="M335 215q5-17 21-1z" fill="#c9faff" strokeWidth="2"/>
      </g>
    </>}
    {[0,1].map(side=><g key={side} fill="#061932" transform={side?'translate(640 0) scale(-1 1)':undefined}>
      {[232,142,188,121,90,112,65].map((h,i)=><use key={i} href={'#'+id+'-pine'} transform={`translate(${i*16} ${340-h}) scale(${h/100})`}/>)}
    </g>)}
    <path d="M0 284q100 60 321 52T640 290v96H0z" fill="#061932"/>
  </svg>;
}
