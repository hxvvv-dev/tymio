const tau=2*Math.PI, sin=Math.sin,cos=Math.cos,round=Math.round,clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>(x=clamp(x),x*x*(3-2*x));
function mix(a,b,u) {
  function part(x,i){return parseInt(x.slice(i,i+2),16)}
  return '#'+[1,3,5].map(i=>round(part(a,i)*(1-u)+part(b,i)*u).toString(16).padStart(2,'0')).join('');
}
function kit(c){
 function box(x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
 function glow(x,y,w,h,col,a=1){
  c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha*=a;
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col+'00');
  box(-1,-1,2,2,g);c.restore();
 }
 return {box,glow};
}
function seeded(seed){let i=seed;return ()=>((i=(Math.imul(i,1664525)+1013904223)>>>0)/4294967296)}
// The audio envelope is synthetic. No input, microphone or network is used.
function gesture(s){
 if(s<0||s>=6.8)return ['idle',0];
 if(s<.36)return ['activating',0];
 if(s<3.05){
  const u=s-.36;
  return ['listening',clamp((.55+.19*sin(8.76*u)+.12*sin(13.45*u)+.13*sin(21.3*u))*(1-.76*Math.pow(Math.max(0,cos(u*5.7)),6))*ease(u/.12)*ease((3.05-s)/.24))];
 }
 if(s<4.4)return ['thinking',0];
 const u=s-4.4;
 return ['speaking',clamp((.51+.31*sin(u*11)+.16*sin(u*19.54))*(.45+.55*Math.abs(sin(3.2*u)))*ease(u/.18)*ease((6.8-s)/.4))];
}
function drawSound(c,t,state,energy,volume){
 const {box,glow}=kit(c);
 c.save();c.clearRect(0,-64,800,640);
 const lively=state==='listening'||state==='speaking',hovered=state==='hover';
 const level=energy*.65+(hovered?.2:0);
 const motion=state==='thinking'?.42:lively?1.18:.82;
 glow(400,248,386,286,'#123b96',.46);glow(400,250,230,212,'#0e80ff',.4+.24*level);
 for(let j=0;j<3;j++){
  c.save();c.globalAlpha=.35-.08*j+level*.1;
  c.beginPath();c.arc(400,256,180+25*j+3.5*sin(t*1.9-j*.88)+level*9,0,tau);
  c.strokeStyle='#4b9aff';c.lineWidth=1.05;c.stroke();c.restore()
 }
 const rng=seeded(610);
 for(let i=0;i<60;i++){
  const x=round(59+682*rng()),y=round(44+419*rng()),p=1+round(rng()*2);
  c.save();c.globalAlpha=.22+.15*cos(t*1.33+i);box(x,y,p,p,'#8dcfff');c.restore()
 }
 for(let side of [-1,1])for(let i=0;i<19;i++){
  const x=400+side*(154+12*i);
  const a=sin(i*.67-t*2.7+side*.4),b=sin(i*.51+t*2.2+side*.33);
  const weight=.52+.48*Math.pow(sin((i+2)/20*Math.PI),2);
  const m=round(volume*(.68+.26*a+.23*b)*weight*(6.55*motion+level*5.4));
  for(let k=-m;k<=m;k++){
   const amt=1-Math.abs(k)/(m+1);
   box(x-4,252+k*11,8,8,mix('#1961eb','#2af6ff',clamp(amt+.08*b)));
  }
 }
 for(const [x,y,z,offset] of [[255,126,3,1],[564,112,2,4.2],[207,361,2,3],[551,381,3,2]]){
  c.save();c.globalAlpha=.68+.28*sin(t*1.7+offset);glow(x,y,23,23,'#13dffd',.23);
  for(let j=-3;j<=3;j++){const w=j===0?7:Math.abs(j)===1?3:1;box(x-z*w/2,y+z*j-z/2,w*z,z,j%2?'#c5f8ff':'#76eeff')}
  c.restore();
 }
 glow(400,449,95,16,'#226cff',.33+.18*level);
 c.restore()
}

export function mountVoice(root,slots,onScrollActivity){
 const page=root.closest('.marketing-page'),track=root.closest('.voice-track');
 const $=q=>root.querySelector(q),$$=q=>[...root.querySelectorAll(q)];
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const abort=new AbortController(), options={signal:abort.signal};
 let paused=false,visible=true,time=0,last=0,frame=0,volume=1;
const mio=$('.mio-avatar'),surface=$('.mio-companion'),bars=$$('.mio-wave rect'),marks=$$('.quote i');
const sound=$('.sound').getContext('2d');
sound.setTransform(2,0,0,2,0,128);
let voiceStart=2.85,hovering=false,forced=false,arrived=-1,position=0,stage='idle';
function expression(name){
 if(name!==stage){stage=name;mio.dataset.state=name}
}
function resetGaze(){
 surface.style.setProperty('--mio-look-x','0px');
 surface.style.setProperty('--mio-look-y','0px');
 surface.style.setProperty('--mio-lean','0deg');
}
function follow(e){
 if(paused||e.pointerType==='touch'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const b=surface.getBoundingClientRect();
 const x=clamp((e.clientX-b.left)/b.width)*2-1;
 const y=clamp((e.clientY-b.top)/b.height)*2-1;
 if(!hovering){arrived=time;hovering=true;forced=false;voiceStart=time+1.6}
 surface.style.setProperty('--mio-look-x',x*2.2+'px');
 surface.style.setProperty('--mio-look-y',y*1.6+'px');
 surface.style.setProperty('--mio-lean',x*2.2+'deg');
}
function depart(){
 if(hovering&&!forced){voiceStart=time+1.4}
 hovering=false;resetGaze();
}
function replayMio(e){
 if(paused)return;
 const tap=e?.pointerType==='touch';
 if(tap){hovering=true;arrived=time}
 forced=true;voiceStart=time+(tap?1.08:0);
}
surface.addEventListener('pointerenter',follow,options);
surface.addEventListener('pointermove',follow,options);
surface.addEventListener('pointerleave',depart,options);
surface.addEventListener('pointercancel',depart,options);
window.addEventListener('blur',depart,options);
surface.addEventListener('click',replayMio,options);
surface.addEventListener('focus',()=>{if(surface.matches(':focus-visible')&&!paused){arrived=time;hovering=true;forced=false}},options);
surface.addEventListener('blur',depart,options);
function paintMio(){
 let u=time-voiceStart;
 if(u>=10.8){
   voiceStart=time;u=0;forced=false;
   position=(position+1)%slots.length;
 }
 let [state,value]=gesture(u);
 value*=volume;
 if((hovering&&!forced)||(forced&&u<0)||(time-arrived<1.04&&!forced&&arrived>=0)){
   state='hover';value=0;
   if(hovering&&!forced)voiceStart=time+1.4
 }
 if(forced&&u>=6.8){hovering=false;forced=false;resetGaze()}
 expression(state);
 mio.style.setProperty('--mio-level',value.toFixed(3));
 if(state==='listening'){
   bars.forEach((rect,i)=>{
    const h=3+value*21*[.4,.72,1,.68,.36][i];
    rect.setAttribute('y',57-h/2);rect.setAttribute('height',h)
   });
 }
 const phrase=slots[position];
 if($('.quote b').textContent!==phrase)$('.quote b').textContent=phrase;
 marks.forEach((mark,i)=>{
   mark.style.height=round(13+volume*[.35,.72,1,.64,.34][i]*(52+30*value+12*sin(time*4.4+i)))+'%';
 });
 drawSound(sound,time,state,value,volume)
}

 // Measure the non-sticky wrapper so the envelope also follows reverse scroll.
 function measure(){
   const hero=track.firstElementChild;
   const pin=Math.min(0,innerHeight-hero.offsetHeight-8);
   track.style.setProperty('--pin',pin+'px');
   const start=track.getBoundingClientRect().top;
   const distance=Math.max(1,track.offsetHeight-hero.offsetHeight);
   volume=1-ease((pin-start)/distance);
 }
 let scrollTimer;
 function onScroll(){
   measure();
   if(paused)return;
   if(!scrollTimer)onScrollActivity(true);
   clearTimeout(scrollTimer);
   scrollTimer=setTimeout(stopScroll,360);
 }
 function stopScroll(){
   if(!scrollTimer)return;
   clearTimeout(scrollTimer);
   scrollTimer=undefined;
   onScrollActivity(false);
 }
 function tick(stamp){
   if(!last||stamp-last>=32){
     if(last)time+=Math.min(.1,(stamp-last)/1000);
     last=stamp;paintMio();
   }
   frame=requestAnimationFrame(tick);
 }
 function refresh(){
   const stop=reduce.matches||document.hidden||!visible||page.dataset.userMotion==='paused';
   if(stop===paused && (stop||frame))return;
   paused=stop;cancelAnimationFrame(frame);frame=0;last=0;
   if(paused)stopScroll();
   else{measure();frame=requestAnimationFrame(tick)}
 }
 const viewport=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()});
 viewport.observe(root);
 const settings=new MutationObserver(refresh);
 settings.observe(page,{attributes:true,attributeFilter:['data-user-motion']});
 const resize=new ResizeObserver(measure);resize.observe(track);
 window.addEventListener('scroll',onScroll,{...options,passive:true});
 window.addEventListener('resize',measure,options);
 document.addEventListener('visibilitychange',refresh,options);
 reduce.addEventListener('change',refresh,options);
 measure();paintMio();refresh();
 return ()=>{abort.abort();clearTimeout(scrollTimer);cancelAnimationFrame(frame);viewport.disconnect();settings.disconnect();resize.disconnect()};
}
