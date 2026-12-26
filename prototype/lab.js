import {frame} from './frame.mjs'
let frameNumber=0, startedAt=0
function emitFrame(obs,result){
  const time=url?v.currentTime*1000:performance.now()-startedAt
  window.dispatchEvent(new CustomEvent('riyaz:frame',{detail:frame(time,hz,obs,result)}))
}
import {load,analyse,calibrate,track,read} from './vision.mjs'
// Throwaway feasibility probe. No network, recording or persistent storage.
const el = id => document.getElementById(id)
let v = el('video')
const canvas = el('frame'), ctx = canvas.getContext('2d',{willReadFrequently:true})
const say = s => el('status').textContent = s
let points=[], tracker, frozen, still, model, previous, audio, stream, url, source, analyser, samples
let generation=0, last=0, hz=0, historyHz=[]
function showHoles(states=[]) {
  el('holes').innerHTML=Array.from({length:6},(_,i)=>'<span>'+(i+1)+'<br>'+(states[i]||'?')+'</span>').join('')
}
function reset(){
  points=[];tracker=frozen=previous=null
  el('undo').disabled=true;el('freeze').textContent='Manual fallback'
  showHoles();say('Face the camera with the flute at your lips.')
}
async function initialise(){
  el('report').textContent='Loading MediaPipe…'
  try{model=await load();el('report').textContent='MediaPipe ready.'}
  catch{el('report').textContent='Vision unavailable. Run sh setup.sh and reload.'}
}
function clearPitch(){
  hz=0; historyHz=[]; el('tune').disabled=true
  el('note').textContent='—'; el('pitch').textContent='Waiting for a steady tone'
  el('relative').textContent='Sa reference: '+el('sa').value+' Hz'
}
function stop(){
  generation++;still=null;el("freeze").disabled=true;reset(); clearPitch()
  stream?.getTracks().forEach(t=>t.stop()); stream=null
  v.pause(); v.srcObject=null; v.removeAttribute('src'); v.load()
  if(url) URL.revokeObjectURL(url)
  url=null; source?.disconnect(); source=analyser=null
  audio?.close(); audio=null
  el('transport').style.display='none'; ctx.clearRect(0,0,canvas.width,canvas.height)
  el('report').textContent='No active input.';say('Stopped. Choose an input to begin.')
}
async function start(mode,file){
  stop(); startedAt=performance.now(); const token=generation
  if(mode!=="mic")initialise()
  try{
    say('Starting input…'); audio=new AudioContext(); await audio.resume()
    if(token!==generation)return
    if(file){
      // A media element can only be bound to one AudioContext. Use a fresh element per clip.
      const clip=document.createElement('video')
      clip.hidden=true; clip.playsInline=true; clip.id='video'; v.replaceWith(clip); v=clip
      source=audio.createMediaElementSource(v); source.connect(audio.destination)
      v.onloadedmetadata=()=>{el('seek').max=v.duration; el('transport').style.display='flex'}
      v.onerror=()=>say('Cannot decode this file. Try an MP4 with H.264 video and AAC audio.')
      v.onpause=clearPitch; v.onseeking=clearPitch
      v.src=url=URL.createObjectURL(file)
    }else{
      const media=await navigator.mediaDevices.getUserMedia({video:mode==='live',audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
      if(token!==generation){media.getTracks().forEach(t=>t.stop());return}
      stream=media; source=audio.createMediaStreamSource(media)
      if(mode==='live'){v.srcObject=media; v.muted=true; await v.play()}
    }
    if(token!==generation)return
    analyser=audio.createAnalyser(); analyser.fftSize=4096
    samples=new Float32Array(analyser.fftSize); source.connect(analyser)
    say(mode==='mic'?'Mic active. Play one sustained note.':'Raise the flute to your lips for automatic detection.')
  }catch(e){if(token===generation){stop(); say('Input unavailable. Check browser permissions and device. '+e.message)}}
}
// Normalised autocorrelation, first strong local peak. Reject quiet or irregular blocks.
function frequency(x,rate){
  let power=0
  for(const a of x)power+=a*a
  if(power/x.length<0.0001)return 0
  let prev=0, older=0
  for(let lag=Math.floor(rate/1600)-1;lag<=Math.ceil(rate/60)+1;lag++){
    let diff=0,sum=0
    for(let i=0;i<x.length-lag;i+=2){
      const a=x[i],b=x[i+lag]
      diff+=(a-b)**2;sum+=a*a+b*b
    }
    const r=1-diff/(sum||1)
    if(older>0 && prev>.88 && prev>older && prev>=r){
      const offset=(older-r)/(2*(older-2*prev+r))
      return rate/(lag-1+offset)
    }
    older=prev;prev=r
  }
  return 0
}
function listen(){
  analyser.getFloatTimeDomainData(samples)
  const f=frequency(samples,audio.sampleRate)
  if(!f || (historyHz.length && Math.abs(1200*Math.log2(f/historyHz.at(-1)))>45))clearPitch()
  if(!f)return
  historyHz.push(f);if(historyHz.length<3)return
  if(historyHz.length>3)historyHz.shift()
  hz=[...historyHz].sort((a,b)=>a-b)[1];el('tune').disabled=false
  const m=69+12*Math.log2(hz/440), n=Math.round(m)
  el('note').textContent='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')[n%12]+(Math.floor(n/12)-1)
  el('pitch').textContent=hz.toFixed(1)+' Hz · '+Math.round(100*(m-n))+' cents from nearest note'
  const delta=12*Math.log2(hz/Number(el('sa').value)), k=Math.round(delta)
  const swara=({0:'Sa',2:'Re',4:'Ga'})[k]
  el('relative').textContent=!Number.isFinite(delta)?'Enter a positive Sa frequency.':swara?swara+' · '+Math.round(100*(delta-k))+' cents from target':'Outside this Sa / Re / Ga exercise'
}
function raw(){
  if(frozen)return frozen
  if(still)return still
  return v.readyState>=2&&v.videoWidth?v:null
}
function paint(){
  const input=raw()
  if(!input)return false
  const h=Math.round(canvas.width*(input.videoHeight||input.height)/(input.videoWidth||input.width))
  if(canvas.height!==h)canvas.height=h
  ctx.drawImage(input,0,0,canvas.width,h)
  return true
}
function line(a,b,color){
  ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
}
function mark(p,i,color){
  const [x,y]=p
  if(i<2){line([x-9,y],[x+9,y],color);line([x,y-9],[x,y+9],color)}
  else{ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,7,0,2*Math.PI);ctx.stroke()}
  ctx.font='bold 16px system-ui';ctx.fillStyle=color;ctx.fillText(i<2?'AB'[i]:i-1,x-4,y-13)
}
function promptPoint(){
  say(['Select the band nearest your mouth.','Select the band beyond the last hole.'][points.length]||'Mark hole '+(points.length-1)+' of 6, starting at the mouth end.')
  el('undo').disabled=!points.length
}
el('freeze').onclick=()=>{
  if(frozen){reset();return}
  if(!paint())return
  if(url)v.pause()
  reset(); frozen=document.createElement('canvas')
  frozen.width=canvas.width;frozen.height=canvas.height
  frozen.getContext('2d').drawImage(canvas,0,0)
  el('freeze').textContent='Cancel';promptPoint()
}
el('undo').onclick=()=>{points.pop();promptPoint()}
canvas.onclick=e=>{
  if(!frozen)return
  const r=canvas.getBoundingClientRect()
  points.push([Math.round((e.clientX-r.left)*canvas.width/r.width),Math.round((e.clientY-r.top)*canvas.height/r.height)])
  if(points.length<8)return promptPoint()
  try{paint();tracker=calibrate(read(ctx),points)}
  catch(err){points.pop();say(err.message+' Undo or retry.');return}
  frozen=null;previous=null;el('undo').disabled=true;el('freeze').textContent='Manual fallback'
}
async function inspect(src){
  const img=new Image()
  img.src=src
  try{await img.decode()}catch{return say('Unable to open this image.')}
  if(!still){stop();initialise()}
  still=img;previous=null;el("report").textContent="Processing frame…"
}
el('image').onchange=async e=>{
  if(!e.target.files[0])return
  const src=URL.createObjectURL(e.target.files[0]);await inspect(src);URL.revokeObjectURL(src);e.target.value=''
}
el('still').onpaste=e=>{
  if(e.clipboardData.files.length){
    e.preventDefault()
    const src=URL.createObjectURL(e.clipboardData.files[0]);inspect(src).finally(()=>URL.revokeObjectURL(src))
  }
}
el('still').oninput=e=>{
  const s=e.target.value;e.target.value=''
  if(/^data:image\/(jpeg|webp|png);base64,/.test(s))inspect(s)
}
function render(){
  if(!paint())return
  el('freeze').disabled=false
  if(frozen){points.forEach((p,i)=>mark(p,i,'#ffc34d'));return}
  if(!model)return
  const token=still||v.currentTime
  const obs=analyse(canvas,model)
  const result=track(read(ctx),obs,tracker)
  previous=token
  for(const hand of obs.hands){
    for(const end of [4,8,12,16,20]){
      for(let i=end-3;i<=end;i++)line(hand[i===end-3?0:i-1],hand[i],'#60f6cb')
    }
  }
  if(result.auto)line(...result.pair,'#ffc34d')
  else result.pair?.forEach((p,i)=>mark(p,i,'#ffc34d'))
  result.holes?.forEach((p,i)=>{
    ctx.setLineDash(result.auto&&!result.visible[i]?[3,3]:[])
    mark(p,i+2,{'●':'#ff966a','○':'#69ffd9'}[result.states?.[i]]||'white')
    ctx.setLineDash([])
  })
  showHoles(result.states)
  if(!still)emitFrame(obs,result)
  el('report').textContent='Frame '+(++frameNumber)+' · '+(obs.mouth?'Face in view':'Check face')+' · '+obs.hands.length+(obs.hands.length===1?' hand':' hands')+(result.scores?' · band match '+result.scores.map(n=>n.toFixed(2)).join(' / '):'')
  const mode=result.auto?'Auto · '+result.visible.filter(Boolean).length+' visible openings':'Manual'
  say(result.reason||mode+' · '+result.states.filter(s=>s!=='?').length+' of 6 states estimated. Check alignment.')
}
function tick(t){
  requestAnimationFrame(tick)
  if(t-last<75)return
  last=t
  if(analyser && (!url||!v.paused))listen()
  if(!frozen&&previous===(still||v.currentTime))return
  if(raw()){
    render()
    if(!model||frozen)emitFrame()
  }else if(analyser)emitFrame()
  if(url){el('seek').value=v.currentTime;el('time').textContent=v.currentTime.toFixed(2)+' s'}
}
el('live').onclick=()=>start('live');el('mic').onclick=()=>start('mic')
el('file').onchange=e=>{const file=e.target.files[0];if(file)start('clip',file);e.target.value=''}
el('play').onclick=()=>{if(v.paused){audio.resume();v.play()}else v.pause()}
el('seek').oninput=e=>v.currentTime=Number(e.target.value)
el('reset').onclick=reset;el('stop').onclick=stop;el('tune').onclick=()=>el('sa').value=hz.toFixed(2)
window.addEventListener('pagehide',stop)
showHoles();requestAnimationFrame(tick)
