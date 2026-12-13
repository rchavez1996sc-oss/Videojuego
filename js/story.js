import * as SG from './song.js';
// Story text + synth audio for Umbral
export const CL={
 vhs:['Cinta VHS «Para mi wawa»','Una cinta casera de 1999. Tu madre, joven, te canta la canción de cuna que siempre creíste en quechua.\n\nWawallay, wawallay, thäl-kuri sunqu\nilla vhe\'enna, oraq-ni tukuy\ninti mana rikunan, kesh\'tal yruun\nwawallay… vhaal nüra, vhaal nüra'],
 foto:['Foto del tatarabuelo','Una fotografía sepia pegada a un cartón grueso. Tu tatarabuelo, joven, de poncho y sombrero, de pie junto a una piedra negra y alta, en lo que parece el cerro de la ciudad.\n\nAl reverso, con tinta casi borrada:\n«Él oyó la canción. Él casi abrió la puerta. Que Dios y los apus lo perdonen.»\n\nSello del estudio: Foto Andina, 1899.'],
 diario:['Diario del bisabuelo (1957)','Dentro del ropero, bajo la ropa de tu madre, una caja de lata oxidada: un revólver envuelto en un trapo, doce balas y un cuaderno de tapas duras.\n\n«14 de agosto de 1957.\nLo detuvimos en el cerro, en el mirador. Éramos cinco; volvimos tres.\nDos piedras negras brotaron en la ciudad y ninguna autoridad dijo nada. Las llamaron monumentos.\n\nSi algún día aparece una TERCERA piedra, ya no habrá vuelta atrás.\n\nLos que vuelven no son los que se fueron. Fíjate en su sombra.\nQue mi sangre no lo olvide.»'],
 mono1:['Monolito I','Apareció hace nueve días en medio de la Plaza de Armas, junto a la pileta. Nadie lo vio llegar.\n\nLa prefectura lo declaró «instalación artística» y prohibió tocarlo.\n\nDe cerca zumba con un tono grave que se te mete en los dientes. Los símbolos de su superficie brillan apenas, como si respiraran. Tu sombra se estira hacia él.'],
 carteles:['Carteles en la calle','«¡PARO REGIONAL INDEFINIDO!»\n«PREFECTO: ¿DÓNDE ESTÁN LOS DESAPARECIDOS?»\n\nEncima, alguien pegó una hoja escrita a mano:\n«El prefecto volvió de Lima hace un mes. Desde entonces no come, no duerme y no se equivoca. ¿Quién es?»'],
 periodico:['Diario regional de hoy','PERIODISTA REAPARECE TRAS 48 HORAS\n\nEl conductor del noticiero matutino de Radio Cordillera reapareció ayer y negó haber estado desaparecido. «Siempre estuve aquí», declaró.\n\nEn la foto de portada, sus ojos devuelven el flash con un brillo verdoso.\n\nPágina 4: «Gobierno regional anuncia obras en el mirador del cerro. Acceso restringido.»'],
 abuela:['Mama Justina','La abuela de Killa reconoce «wawallay» y «sunqu», pero dice que lo demás no es runasimi.\n\nSu madre le contaba que en el cerro, antes, se cantaba así: «para llamar a algo… y para cerrarlo también».'],
 tablero:['Tablero de la facultad','COMUNICADO: Se suspenden las clases presenciales mientras dure el paro regional.\n\nDebajo, en lapicero rojo, con letra temblorosa:\n«El doctor Salas no es el doctor Salas. Revisen su sombra.»\n\nAlguien intentó arrancar el papel.'],
 orden:['Orden policial','Papel membretado, firmado y sellado por el prefecto regional:\n\n«Despejar el acceso al mirador del cerro. Nadie sube esta noche. Proceder con firmeza ante cualquier civil.»\n\nLa firma se repite tres veces, idéntica, como impresa.']};
export const CL_ORDER=['vhs','diario','foto','mono1','carteles','periodico','abuela','tablero','orden'];
export const LYR=SG.LYR;
export const WHO={Yo:'#d39b34',Mamá:'#c99aa4',Killa:'#8fd3a0','Aranda':'#d0bc8e','Mama Justina':'#e07a5a',Prefecto:'#46f0d2','Mensaje de Killa':'#8fd3a0'};

/* ================= AUDIO ================= */
let AC=null,MG,NB,humG,songOut=null;export const getHum=()=>humG;export const actx=()=>AC;
export function initAudio(){if(AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();MG=AC.createGain();MG.gain.value=.55;MG.connect(AC.destination);
  fetch('assets/sfx/shot.mp3').then(r=>r.arrayBuffer()).then(b=>AC.decodeAudioData(b)).then(x=>{SHOTB=x}).catch(()=>{});
  fetch('assets/sfx/bark.mp3').then(r=>r.arrayBuffer()).then(b=>AC.decodeAudioData(b)).then(x=>{BARKB=x}).catch(()=>{});
  NB=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const n=AC.createBufferSource();n.buffer=NB;n.loop=true;const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=380;const gg=AC.createGain();gg.gain.value=.045;n.connect(f).connect(gg).connect(MG);n.start();
  for(const fr of[55,82.4,55.6]){const o=AC.createOscillator();o.frequency.value=fr;const og=AC.createGain();og.gain.value=.02;o.connect(og).connect(MG);o.start()}
  const h=AC.createOscillator();h.type='sawtooth';h.frequency.value=73;const hf=AC.createBiquadFilter();hf.type='lowpass';hf.frequency.value=200;humG=AC.createGain();humG.gain.value=0;h.connect(hf).connect(humG).connect(MG);h.start();
 }catch(e){AC=null}}
function env(gn,t,a,pk,dec){gn.gain.setValueAtTime(.0001,t);gn.gain.exponentialRampToValueAtTime(pk,t+a);gn.gain.exponentialRampToValueAtTime(.0001,t+a+dec)}
function osc(type,f1,f2,dur,vol,wh=0){const t=AC.currentTime+wh,o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(f1,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);const gn=AC.createGain();env(gn,t,.005,vol,dur);o.connect(gn).connect(MG);o.start(t);o.stop(t+dur+.05)}
function nz(dur,vol,ft,f1,f2,wh=0,dest){const t=AC.currentTime+wh,s=AC.createBufferSource();s.buffer=NB;s.loop=true;const f=AC.createBiquadFilter();f.type=ft;f.frequency.setValueAtTime(f1,t);if(f2)f.frequency.exponentialRampToValueAtTime(f2,t+dur);const gn=AC.createGain();env(gn,t,.004,vol,dur);s.connect(f).connect(gn).connect(dest||MG);s.start(t,Math.random());s.stop(t+dur+.05)}
// dog bark: throaty voice with a quick pitch arc, two mouth resonances that open then close ("w-uf"), a breathy burst at the start and a little growl
// real recording: 'Barking of a dog' by Amada44, CC BY-SA 3.0, Wikimedia Commons
// real gunshot: '9 mm gunshot' by Dantedun, CC BY-SA 4.0, Wikimedia Commons. Pitched per weapon, with a street slap-back echo; enemy shots are muffled by distance
let SHOTB=null;
function gunS(n){const t=AC.currentTime,s=AC.createBufferSource();s.buffer=SHOTB;const rev=n==='shot',far=n==='eshot';s.playbackRate.value=(rev?.8:far?.93:1.02)+Math.random()*.06;
 const g=AC.createGain();g.gain.value=far?.55:rev?1.15:.95;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=far?2200:rev?9000:12000;
 const comp=AC.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=6;comp.attack.value=.001;comp.release.value=.12;
 s.connect(lp).connect(g).connect(comp).connect(MG);
 const d=AC.createDelay(1);d.delayTime.value=.16+Math.random()*.08;const dg=AC.createGain();dg.gain.value=far?.12:.2;const dl=AC.createBiquadFilter();dl.type='lowpass';dl.frequency.value=1300;g.connect(d).connect(dl).connect(dg).connect(MG);
 const d2=AC.createDelay(1);d2.delayTime.value=.42+Math.random()*.1;const dg2=AC.createGain();dg2.gain.value=far?.06:.1;dl.connect(d2).connect(dg2).connect(MG);
 if(!far){const o=AC.createOscillator(),og=AC.createGain();o.frequency.setValueAtTime(rev?95:120,t);o.frequency.exponentialRampToValueAtTime(38,t+.16);og.gain.setValueAtTime(rev?.7:.5,t);og.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(og).connect(comp);o.start(t);o.stop(t+.22)}
 s.start(t)}
let BARKB=null;const BSEG=[[.05,.3],[1.03,.28],[1.74,.26]];
function barkS(wh=0){const[o,d]=BSEG[Math.random()*3|0],s=AC.createBufferSource();s.buffer=BARKB;s.playbackRate.value=.86+Math.random()*.26;const g=AC.createGain();g.gain.value=.95;s.connect(g).connect(MG);s.start(AC.currentTime+wh,o,d)}
function bark(wh=0,k=1){const t=AC.currentTime+wh,d=.16+Math.random()*.06,p=k*(.9+Math.random()*.2);
 const out=AC.createGain();out.gain.setValueAtTime(.0001,t);out.gain.exponentialRampToValueAtTime(.42,t+.012);out.gain.exponentialRampToValueAtTime(.16,t+.075);out.gain.exponentialRampToValueAtTime(.0001,t+d);
 const sh=AC.createWaveShaper(),cu=new Float32Array(256);for(let i=0;i<256;i++)cu[i]=Math.tanh(2.2*(i/127.5-1));sh.curve=cu;
 const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=3800;
 const f1=AC.createBiquadFilter();f1.type='bandpass';f1.Q.value=2.2;f1.frequency.setValueAtTime(450,t);f1.frequency.exponentialRampToValueAtTime(880,t+.04);f1.frequency.exponentialRampToValueAtTime(500,t+d);
 const f2=AC.createBiquadFilter();f2.type='bandpass';f2.Q.value=3;f2.frequency.setValueAtTime(1250,t);f2.frequency.exponentialRampToValueAtTime(1900,t+.04);f2.frequency.exponentialRampToValueAtTime(1350,t+d);
 const g2=AC.createGain();g2.gain.value=.55;
 const am=AC.createGain();am.gain.value=.75;const lfo=AC.createOscillator();lfo.frequency.value=46+Math.random()*16;const lg=AC.createGain();lg.gain.value=.25;lfo.connect(lg).connect(am.gain);lfo.start(t);lfo.stop(t+d+.05);
 for(const det of[0,16]){const o=AC.createOscillator();o.type='sawtooth';o.detune.value=det;o.frequency.setValueAtTime(240*p,t);o.frequency.linearRampToValueAtTime(470*p,t+.035);o.frequency.exponentialRampToValueAtTime(330*p,t+.1);o.frequency.exponentialRampToValueAtTime(210*p,t+d);o.connect(am);o.start(t);o.stop(t+d+.05)}
 am.connect(sh);sh.connect(f1).connect(lp);sh.connect(f2).connect(g2).connect(lp);lp.connect(out).connect(MG);
 const n=AC.createBufferSource();n.buffer=NB;const bf=AC.createBiquadFilter();bf.type='bandpass';bf.Q.value=.9;bf.frequency.value=1500;const ng=AC.createGain();env(ng,t,.003,.3,.07);n.connect(bf).connect(ng).connect(out);n.start(t,Math.random());n.stop(t+d+.05)}
export function sfx(n,vol=1,pan=0){if(!AC)return;const _MG=MG;if(vol!==1||pan){const g=AC.createGain();g.gain.value=vol;const pn=AC.createStereoPanner?AC.createStereoPanner():null;if(pn){pn.pan.value=Math.max(-1,Math.min(1,pan));g.connect(pn).connect(_MG)}else g.connect(_MG);MG=g;setTimeout(()=>{},0)}try{switch(n){
 case'shot':case'shot9':case'eshot':if(SHOTB){gunS(n);break}if(n==='shot9'){nz(.18,.6,'lowpass',4200,400);osc('sine',220,60,.14,.45);break}if(n==='eshot'){nz(.22,.55,'lowpass',2600,300);osc('sine',170,50,.18,.35);break}nz(.28,.75,'lowpass',3200,250);osc('sine',150,38,.22,.6);break;
 case'slash':nz(.16,.35,'bandpass',2600,500);break;
 case'hit':osc('square',220,70,.09,.16);nz(.08,.25,'lowpass',1400);break;
 case'orb':osc('sine',520,980,.18,.1);break;
 case'hurt':osc('sawtooth',190,70,.22,.22);break;
 case'pick':osc('triangle',660,0,.1,.2);osc('triangle',990,0,.15,.2,.08);break;
 case'clue':[523,784,1046].forEach((f,i)=>osc('sine',f,0,.7,.14,i*.09));break;
 case'reveal':osc('sine',260,1300,.5,.13);osc('sine',272,1250,.5,.1);nz(.4,.12,'highpass',3000);break;
 case'obs':osc('sine',180,90,.8,.12);osc('sine',360,180,.8,.06);break;
 case'die':osc('sine',900,60,.8,.18);nz(.5,.2,'bandpass',1600,200);break;
 case'tremor':nz(3.2,.9,'lowpass',90,40);osc('sine',42,26,3,.5);break;
 case'click':osc('square',1200,0,.03,.08);break;
 case'reload':osc('square',900,0,.03,.1);osc('square',650,0,.03,.1,.3);osc('square',1100,0,.03,.1,.9);break;
 case'blip':osc('triangle',880,0,.06,.06);break;
 case'block':osc('square',1500,900,.06,.12);nz(.12,.35,'bandpass',3500,1800);osc('triangle',2400,0,.25,.05);break;
 case'parry':osc('triangle',1800,600,.35,.18);osc('sine',3200,1500,.5,.08);nz(.2,.3,'highpass',5000);break;
 case'honk':osc('square',415,0,.38,.07);osc('square',523,0,.38,.06);break;
 case'crash':nz(.5,.9,'lowpass',900,120);osc('sine',90,32,.35,.7);nz(.35,.25,'highpass',4500);[0,.05,.11,.17].forEach(w=>osc('triangle',2600+Math.random()*2400,0,.05,.05,.06+w));break;
 case'whoosh':nz(.22,.3,'bandpass',600,2200);break;
 case'heavy':nz(.3,.4,'bandpass',300,1400);break;
 case'punch':osc('sine',120,50,.12,.4);nz(.06,.3,'lowpass',900);break;
 case'step':{const v=.8+Math.random()*.4;nz(.07,.3*v,'lowpass',950*v,240);osc('sine',105*v,55,.07,.16*v);nz(.035,.09,'bandpass',2300*v,1500,.028);break}
 case'stepin':{const v=.85+Math.random()*.3;nz(.06,.28*v,'lowpass',650*v,200);osc('sine',140*v,80,.06,.14);break}
 case'hitflesh':nz(.09,.5,'lowpass',2000,260);osc('sine',150,55,.11,.45);nz(.04,.2,'highpass',3000,0,.01);break;
 case'hitalien':osc('sine',780,190,.22,.22);osc('triangle',1560,600,.12,.08);nz(.12,.3,'highpass',2600,900);break;
 case'thud':nz(.12,.45,'lowpass',1100,180);nz(.05,.22,'highpass',3500,1200);osc('sine',90,45,.08,.2);break;
 case'ricochet':nz(.03,.35,'bandpass',3500,2400);osc('sine',2600+Math.random()*1200,700+Math.random()*400,.28,.07,.02);break;
 case'roll':nz(.3,.18,'lowpass',500,200);break;
 case'tele':osc('sine',900,1400,.12,.07);break;
 case'telered':osc('sawtooth',300,180,.3,.1);break;
 case'bark':if(BARKB){barkS(0);if(Math.random()<.45)barkS(.3+Math.random()*.15);if(Math.random()<.15)barkS(.7+Math.random()*.2)}else{bark(0);if(Math.random()<.4)bark(.19+Math.random()*.05,.95)}break;
 case'scream':osc('sawtooth',700,1100,.45,.06);osc('sine',900,1300,.45,.05);break;
 case'orbshot':osc('sine',300,1200,.25,.15);nz(.25,.15,'bandpass',2000,600);break;
 case'empty':osc('square',1800,0,.02,.08);break;
 case'door':osc('sawtooth',140,95,.35,.025);nz(.3,.05,'bandpass',700,350);break;
 case'kill':osc('sine',600,1200,.08,.1);break;
}}finally{MG=_MG}}
const nf=n=>{const m={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11},q=n.match(/^([A-G]#?)(\d)$/);return 440*Math.pow(2,((+q[2]+1)*12+m[q[1]]-69)/12)};
export function playSong(){return SG.playSong(AC,MG,NB)}
export function stopSong(){SG.stopSong(AC)}
export const songLine=SG.songLine;


export const CHAT=[
 ['Ya van seis días de paro, y ni un ministro ha venido.','Dicen que el prefecto no duerme. Que se queda parado en su oficina toda la noche.','¿Viste la piedra de la plaza? Mi hijo dice que zumba.','Cuidado por la avenida, que la policía está cerrando calles.','A mi vecino se lo llevaron el lunes. Volvió el miércoles… pero raro.','Señito, ¿un emoliente calientito?','La radio ya no dice nada del paro. Como si no pasara nada.','En el cerro han puesto rejas. Obras, dicen.'],
];
export const BUMP=['¡Oye, cuidado!','¡Mira por dónde vas!','Disculpa, joven…','¡Ay, oe!'];
export const FLEE=['¡Están disparando!','¡Corran!','¡Socorro!','¡Al suelo!'];
export const HANDS=['¡No dispares!','¡Tranquilo, tranquilo!','¡Baja eso, por favor!'];
export const PROTEST=['¡Que se vayan todos!','¡El pueblo unido jamás será vencido!','¡Paro, paro, paro regional!','¿¡Dónde están!?'];
export const DOGHINT='El perro le gruñe a alguien… y nadie más se da cuenta.';

/* ---------- motorcycle engine: 2-stroke-ish single cylinder, pitch follows rpm ---------- */
let ENG=null;
export function engine(on,rpm=0,thr=0){if(!AC)return;
 if(!ENG){if(!on)return;const o=AC.createOscillator();o.type='sawtooth';const o2=AC.createOscillator();o2.type='square';
  const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=600;lp.Q.value=4;
  const am=AC.createGain();am.gain.value=.5;const lfo=AC.createOscillator();lfo.type='square';const lg=AC.createGain();lg.gain.value=.5;lfo.connect(lg);lg.connect(am.gain);
  const n=AC.createBufferSource();const b=AC.createBuffer(1,AC.sampleRate,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;n.buffer=b;n.loop=true;const nb=AC.createBiquadFilter();nb.type='bandpass';nb.frequency.value=900;nb.Q.value=1.2;const ng=AC.createGain();ng.gain.value=.12;
  const out=AC.createGain();out.gain.value=0;
  o.connect(lp);o2.connect(lp);lp.connect(am);am.connect(out);n.connect(nb);nb.connect(ng);ng.connect(out);out.connect(MG);
  o.start();o2.start();lfo.start();n.start();ENG={o,o2,lp,lfo,ng,out};}
 const t=AC.currentTime,f=28+rpm*90;
 ENG.o.frequency.setTargetAtTime(f,t,.06);ENG.o2.frequency.setTargetAtTime(f*.5,t,.06);ENG.lfo.frequency.setTargetAtTime(f*.5,t,.06);
 ENG.lp.frequency.setTargetAtTime(350+rpm*900+thr*500,t,.08);ENG.ng.gain.setTargetAtTime(.05+thr*.1,t,.1);
 ENG.out.gain.setTargetAtTime(on?(.07+thr*.08+rpm*.04):0,t,on?.08:.25);}
// pause: freeze every sound (engine, ambience, song) and pick up where it was on resume
export function suspendAll(on){if(!AC)return;try{on?AC.suspend():AC.resume()}catch(e){}}
