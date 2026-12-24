/** Rebuild: FFMPEG_PATH=/path/to/ffmpeg node scripts/promo/render.mjs
 * Vector motion design. Local French TTS (macOS Thomas); no external API or user data.
 */
import sharp from 'sharp';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawn,execFileSync,spawnSync} from 'node:child_process';
import {once} from 'node:events';
const ffmpeg=process.env.FFMPEG_PATH;if(!ffmpeg)throw new Error('Set FFMPEG_PATH');
const W=1280,H=720,FPS=30,DURATION=42;
const scenes=[
 {start:0,end:6,title:'Tout à penser.',voice:'Un rendez-vous. Une tâche. Un papier à retrouver. Et si votre quotidien devenait plus simple ?'},
 {start:6,end:12,title:'Voici Mio.',voice:'Voici Timio, votre calendrier intelligent. Et Mio, votre agent vocal pour vous aider à organiser la journée.'},
 {start:12,end:21,title:'Dites-le. Organisez-le.',voice:'Dites : ajoute sport demain à dix-huit heures. Mio prépare une proposition. Vérifiez l’horaire, ajustez si besoin, puis confirmez.'},
 {start:21,end:28,title:'Plus qu’un agenda.',voice:'Votre calendrier, vos tâches et vos documents, réunis. Les priorités deviennent visibles. Les échéances trouvent leur place.'},
 {start:28,end:34,title:'Ensemble, simplement.',voice:'En famille ou en équipe, partagez un calendrier. Chacun retrouve le même planning. Vous choisissez les accès.'},
 {start:34,end:42,title:'Faites de la place à votre vie.',voice:'Timio. Moins dans la tête. Plus dans la vie. Découvrez votre espace. Sept jours d’essai à l’ouverture des abonnements.'},
];
await mkdir('work/promo',{recursive:true});await mkdir('public/media',{recursive:true});
const logo=(await readFile('public/tymio-logo.png')).toString('base64');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const ease=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),3);
const lerp=(a,b,t)=>a+(b-a)*ease(t);
const text=(s,x,y,size=30,color='#edf4ff',weight=500,anchor='start')=>`<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" fill="${color}" font-weight="${weight}" text-anchor="${anchor}">${esc(s)}</text>`;
const box=(x,y,w,h,fill='#162844',stroke='#304666',rx=22)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}"/>`;
const line=(x1,y1,x2,y2,c='#314563',width=2)=>`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${width}" fill="none"/>`;
const robot=(x,y,size=190,t=0)=>`<image href="data:image/png;base64,${logo}" x="${x}" y="${y+Math.sin(t*2)*5}" width="${size}" height="${size}"/>`;
const group=(content,u,delay=0)=>`<g opacity="${ease((u-delay)/.55)}" transform="translate(0 ${lerp(28,0,(u-delay)/.7)})">${content}</g>`;
const tick=(x,y,u,color='#96e5ce')=>`<path d="m${x} ${y} 10 10 22-25" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1-ease(u/.6)}"/>`;
function frame(t){
 const i=scenes.findIndex(s=>t<s.end),s=scenes[Math.max(0,i)],u=t-s.start;
 const opacity=Math.min(ease(u/.5),ease((s.end-t)/.45));let body='';
 const label=(a,b)=>text(a,86,178,14,'#91b1dc',600)+text(b,86,242,52,'#eff5ff',700);
 if(i===0){body=group(text('Une journée.',85,235,65,'#fff',700)+text('Mille choses en tête.',85,312,59,'#b3b4ff',700)+text('Et si tout trouvait sa place ?',88,371,24,'#aebfd6'),u);
 const cards=[['Dentiste','Demain · 15:00',750,164,'#333859'],['Le dossier à terminer','Projet personnel',843,322,'#25463f'],['La facture à retrouver','Administratif',694,470,'#4b3b30']];
 cards.forEach(([a,b,x,y,c],n)=>{body+=group(`<g transform="rotate(${(n-1)*6} ${x} ${y})">${box(x,y,320,117,c,'#ffffff25',18)}${text(a,x+22,y+45,23)}${text(b,x+22,y+80,17,'#b9c4da')}</g>`,u,n*.28+.3)});
 }else if(i===1){body=group(label('VOTRE CALENDRIER INTELLIGENT','Voici Tymio. Voici Mio.')+text('Votre agent vocal,',89,304,31,'#bcc3ff')+text('au cœur de votre quotidien.',89,346,31,'#bcc3ff')+text('Un point de départ pour mieux vous organiser.',89,414,20,'#adbed6'),u);body+=group(`<circle cx="958" cy="351" r="177" fill="url(#halo)"/><ellipse cx="958" cy="354" rx="221" ry="155" fill="none" stroke="#476a963e"/>${robot(780,175,360,u)}${box(851,538,222,49,'#213b59','#3c5c80',24)}${text('Mio · Agent vocal',962,570,18,'#bfeafb',600,'middle')}`,u,.3);
 }else if(i===2){body=group(text('Parlez. Vérifiez. Confirmez.',640,162,43,'#eef5ff',700,'middle'),u);body+=group(box(125,210,1030,81,'#192d4e','#4968a1',20)+robot(145,214,70,u)+text('« Ajoute sport demain à 18 h. »',248,260,30,'#dce9ff'),u,.5);
 for(let n=0;n<11;n++){const h=12+Math.abs(Math.sin(u*5+n*.65))*27;body+=`<rect x="${985+n*9}" y="${250-h/2}" width="4" height="${h}" rx="2" fill="#73d3e6"/>`;}
 body+=group(box(280,332,720,216,'#172b46','#46628a',23)+text('PROPOSITION DE MIO',315,375,13,'#9babd9',600)+text('Séance de sport',315,424,33,'#e8f5ff',700)+text('Demain · 18:00 — 19:00',315,465,24,'#afc3db')+box(315,490,105,31,'#204b46','#3b695e',10)+text('SPORT',367,511,12,'#a5e5d0',700,'middle'),u,1.9);
 const saved=u>5.6;body+=group(box(715,469,245,52,saved?'#245e53':'#485ddd',saved?'#458174':'#7484f5',13)+text(saved?'Confirmé':'Vérifier et confirmer',837,502,17,'#fff',600,'middle'),u,3.4);
 if(saved)body+=tick(926,410,u-5.6);body+=text('Démonstration illustrative · vous gardez le contrôle',640,595,15,'#8fa6c4',400,'middle');
 }else if(i===3){body=group(text('Plus qu’un agenda.',640,177,52,'#fff',700,'middle')+text('Une organisation qui se parle.',640,220,25,'#bfc4f6',500,'middle'),u);const cards=[['01','Calendrier','Vos moments, organisés.','#303657'],['02','Tâches','Vos priorités, visibles.','#21443e'],['03','Documents','Vos papiers, regroupés.','#483a2f']];cards.forEach(([num,a,b,c],n)=>{const x=117+n*360;body+=group(box(x,294,326,251,c,'#ffffff20',24)+text(num,x+25,340,17,'#b4c2d9')+text(a,x+25,394,31,'#f0f5ff',700)+text(b,x+25,433,18,'#c0ccdb')+line(x+25,467,x+290,467,'#ffffff20',2)+line(x+25,493,x+194,493,'#ffffff45',7),u,.5+n*.25);});body+=group(text('Les connexions e-mail sont en cours d’activation.',640,594,15,'#8da4c0',400,'middle'),u,1.5);
 }else if(i===4){body=group(text('Vos moments.',90,216,56,'#fff',700)+text('À plusieurs.',90,282,56,'#bbb9ff',700)+text('Famille, équipe, projets…',90,348,25,'#b8c9e0')+text('Un même planning.',90,392,25,'#b8c9e0')+text('Des accès que vous choisissez.',90,462,18,'#8eaccb'),u);body+=group(box(697,176,455,372,'#172b45','#3f5877',25)+text('Calendrier partagé',726,222,25,'#eef4ff',600),u,.3);['A','L','M'].forEach((a,n)=>{body+=group(`<circle cx="${751+n*63}" cy="286" r="25" fill="${['#b7b5df','#dec2a3','#b1d7cc'][n]}"/>${text(a,751+n*63,294,20,'#304054',700,'middle')}`,u,.7+n*.18)});body+=group(box(723,339,403,125,'#493b2f','#745c45',17)+text('DIMANCHE · 12:30',746,373,13,'#d2b798',600)+text('Déjeuner en famille',746,413,26,'#f3e0ca',600)+text('Un moment à retrouver ensemble.',746,443,16,'#cab8a8'),u,1.2);body+=group(text('Chacun retrouve le même planning.',726,507,17,'#b4c5de'),u,2);
 }else{body=group(robot(539,87,200,u)+text('tymio.',640,319,71,'#f4f7ff',700,'middle')+text('Moins dans la tête.',640,393,38,'#ccd6ee',500,'middle')+text('Plus dans la vie.',640,443,46,'#b7b9ff',700,'middle'),u);body+=group(box(429,489,422,62,'#465de1','#7688ff',15)+text('Votre espace vous attend',640,529,23,'#fff',600,'middle')+text('7 jours d’essai, puis abonnement.',640,592,20,'#b9cbe0',400,'middle')+text('Pilote privé · souscriptions et IA avancée en préparation',640,627,13,'#8b9fbd',400,'middle'),u,.7);}
 const progress=t/DURATION;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 1280 720"><defs><radialGradient id="bg"><stop stop-color="#172e50"/><stop offset="1" stop-color="#0b1529"/></radialGradient><radialGradient id="halo"><stop stop-color="#205f9250"/><stop offset="1" stop-color="#205f9200"/></radialGradient></defs><rect width="1280" height="720" fill="url(#bg)"/><circle cx="${1000+Math.sin(t/9)*90}" cy="${260+Math.cos(t/8)*80}" r="340" fill="url(#halo)"/>${text('tymio.',55,61,27,'#edf4ff',700)}${text('VOTRE QUOTIDIEN, À VOTRE RYTHME',1225,58,10,'#8ca2c3',500,'end')}<g opacity="${opacity}">${body}</g>${text(String(i+1).padStart(2,'0')+' / 06',55,681,11,'#7791b4')}${text('PRÉSENTATION DU PRODUIT',1225,681,10,'#7791b4',500,'end')}<rect x="0" y="716" width="${W*progress}" height="4" fill="#7e94e8"/></svg>`;
}
for(let i=0;i<scenes.length;i++){await writeFile(`work/promo/voice-${i}.txt`,scenes[i].voice);execFileSync('/usr/bin/say',['-v','Thomas','-r','178','-f',`work/promo/voice-${i}.txt`,'-o',`work/promo/voice-${i}.aiff`]);}
await sharp(Buffer.from(frame(8))).jpeg({quality:90}).toFile('public/media/tymio-presentation-poster.jpg');
const voiceSpeed=scenes.map((s,i)=>{const meta=spawnSync(ffmpeg,['-hide_banner','-i',`work/promo/voice-${i}.aiff`],{encoding:'utf8'}).stderr;const m=meta.match(/Duration: (\d+):(\d+):([\d.]+)/);if(!m)throw new Error('Audio duration unavailable');const duration=+m[1]*3600+ +m[2]*60+ +m[3];return Math.max(1,duration/(s.end-s.start-.6));});
const args=['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','mjpeg','-r',String(FPS),'-i','pipe:0',...scenes.flatMap((_,i)=>['-i',`work/promo/voice-${i}.aiff`]),'-filter_complex',scenes.map((s,i)=>`[${i+1}:a]atempo=${voiceSpeed[i]},atrim=duration=${s.end-s.start-.35},afade=t=out:st=${s.end-s.start-.55}:d=0.2,adelay=${Math.round((s.start+.2)*1000)}:all=1[a${i}]`).join(';')+';'+scenes.map((_,i)=>`[a${i}]`).join('')+`amix=inputs=${scenes.length}:normalize=0,apad,atrim=duration=${DURATION}[audio]`,'-map','0:v','-map','[audio]','-c:v','libx264','-preset','fast','-crf','21','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-movflags','+faststart','-t',String(DURATION),'public/media/tymio-presentation.mp4'];
const child=spawn(ffmpeg,args,{stdio:['pipe','inherit','inherit']});const finished=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',c=>c===0?resolve():reject(new Error('ffmpeg '+c)));});
for(let n=0;n<DURATION*FPS;n++){const jpg=await sharp(Buffer.from(frame(n/FPS))).jpeg({quality:91}).toBuffer();if(!child.stdin.write(jpg))await once(child.stdin,'drain');if(n%180===0)console.log(`Rendered ${Math.floor(n/FPS)} / ${DURATION} seconds`);}
child.stdin.end();await finished;
const stamp=t=>`00:${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}.000`;
await writeFile('public/media/tymio-presentation.fr.vtt','WEBVTT\n\n'+scenes.map((s,i)=>`${i+1}\n${stamp(s.start)} --> ${stamp(s.end)}\n${s.voice.replaceAll('Timio','Tymio')}\n`).join('\n'));
await writeFile('public/media/tymio-presentation-transcription.txt',scenes.map(s=>s.voice.replaceAll('Timio','Tymio')).join('\n\n')+'\n');
console.log('Created public/media/tymio-presentation.mp4 (42s, 1280×720, 30 fps, French narration)');
