import type {CSSProperties} from 'react';
import type {MioState} from '@/lib/mio-voice';

/** Original, code-native pixel drawing following the supplied microphone reference. */
export function MioAvatar({state='idle',voiceLevel=0,confirmed=false}:{state?:MioState;voiceLevel?:number;confirmed?:boolean}) {
  const level = Number.isFinite(voiceLevel) ? Math.max(0, Math.min(1, voiceLevel)) : 0;
  return <svg viewBox="0 0 96 116" className="mio-avatar" data-state={state} data-confirmed={confirmed} aria-hidden="true" style={{'--mio-level':level} as CSSProperties}>
    <g className="mio-listen-rings" opacity="0" fill="none" stroke="#25dce9" strokeWidth="1"><ellipse cx="46" cy="106" rx="30" ry="7"/><ellipse cx="46" cy="106" rx="30" ry="7"/></g>
    <ellipse className="mio-shadow" cx="45" cy="108" rx="27" ry="4" fill="#73a1f4" opacity=".2"/>
    <g className="mio-celebration" opacity="0" aria-hidden="true">{[[16,22],[80,16],[9,42],[88,70]].map(([x,y],i)=><path key={i} d={`M${x} ${y-3}v6m-3-3h6`} fill="none" stroke={i%2?'#55b6ff':'#57e7d9'} strokeWidth="2" style={{'--spark-index':i} as CSSProperties}/>)}</g><g className="mio-character" shapeRendering="crispEdges">
      <path d="M34 83H58V95H61V102H58V106H34V102H30V95H34Z" fill="#0c173c"/>
      <path d="M37 85H55V93H37Z" fill="#286cee"/><path d="M39 86H53V89H39Z" fill="#48adff"/>
      <path d="M34 96H58V101H34Z" fill="#2460dc"/><path d="M37 95H55V98H37Z" fill="#4099ff"/>
      <g className="mio-head-tilt"><g className="mio-head">
      <path d="M12 45H19V70H12V67H8V49H12Z M74 45H81V49H85V67H81V70H74Z" fill="#0b183d"/>
      <path d="M12 51H17V65H12Z M76 51H81V65H76Z" fill="#1677ec"/>
      <path d="M13 52H16V61H13Z M77 52H80V61H77Z" fill="#31e3f7"/>
      <path d="M35 10H58V13H66V17H71V22H75V30H78V70H75V78H70V83H64V86H30V83H24V79H20V73H17V31H20V23H24V18H29V14H35Z" fill="#0b173d"/>
      <path d="M36 13H57V16H64V20H69V25H72V32H75V68H72V76H67V81H61V83H32V80H26V76H23V70H20V33H23V26H27V21H32V17H36Z" fill="#2862d9"/>
      <path d="M36 15H57V18H64V22H68V27H71V37H23V30H26V24H31V20H36Z" fill="#70b3ff"/>
      <path d="M38 16H56V19H62V22H33V20H38Z" fill="#b0daff"/>
      <path d="M25 32H69V43H25Z" fill="#438bfa"/>
      <path d="M26 29H30V34H26Z M23 37H27V63H23Z" fill="#94d5ff"/>
      <path className="mio-forehead" d="M37 23H41V27H37Z M45 22H49V26H45Z M53 23H57V27H53Z M34 30H39V34H34Z M43 29H48V33H43Z M52 30H57V34H52Z" fill="#3475df"/>
      <path d="M29 39H64V42H69V48H72V69H68V75H63V78H31V75H26V70H23V49H26V43H29Z" fill="#1644aa"/>
      <path d="M31 40H62V43H67V49H69V68H66V73H61V75H33V73H28V68H26V49H29V44H31Z" fill="#0c1c49"/>
      <path d="M32 78H62V80H32Z M69 47H72V67H69Z" fill="#367fe8"/>
      <path className="mio-glass" d="M32 45H49L29 65V50Z" fill="#87caff" opacity=".12"/>
      <g className="mio-face-look"><g fill="#25e3ee" className="mio-face">
        <g className="mio-eyes" style={{opacity:state==='listening'||state==='thinking'||state==='activating'?0:1}}>
          <path className="mio-eye-left" d="M32 61V57H35V54H40V57H43V61H39V58H36V61Z"/><path className="mio-eye-right" d="M52 61V57H55V54H60V57H63V61H59V58H56V61Z"/>
          <path className="mio-mouth" d="M41 65H44V67H52V65H55V69H51V71H45V69H41Z" style={{opacity:state==='speaking'||state==='hover'||confirmed?1:0}}/>
        </g>
        <g className="mio-open-eyes" style={{opacity:state==='activating'?1:0}}><path d="M35 51H40V62H35Z M53 51H58V62H53Z M43 66H51V68H43Z"/></g>
        <g className="mio-wave" style={{opacity:state==='listening'?1:0}}>
          {[.4,.72,1,.68,.36].map((weight,i)=><rect key={i} x={31+i*7} y={57-(3+level*21*weight)/2} width="3" height={3+level*21*weight} rx="1"/>)}</g>
        <g className="mio-dots" style={{opacity:state==='thinking'?1:0}}>{[34,46,58].map((x,i)=><rect key={x} x={x} y="55" width="5" height="5" rx="1" style={{animationDelay:`${i*180}ms`}}/>)}</g>
      </g></g>
      <g className="mio-rays" fill="#3388ff" style={{opacity:state==='hover'||state==='speaking'?1:0}}><path d="M83 28H86V25H89V22H92V26H89V29H86V32H83Z M85 40H94V44H85Z M84 53H87V56H91V60H87V57H84Z"/></g>
    </g></g></g>
    <g className="mio-confirmation" opacity={confirmed?1:0}><circle cx="77" cy="23" r="13" fill="#31dec0"/><path className="mio-check-stroke" pathLength="1" d="m70 23 5 5 9-10" fill="none" stroke="#062836" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></g>
  </svg>;
}
