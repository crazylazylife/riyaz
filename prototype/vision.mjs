import {automatic,locate} from './auto.mjs'
import {calibrate,gray,classify,dist} from './tracker.mjs'
let models
const streams=new WeakMap(), observations=new WeakMap()
export function resetTracking(canvas){streams.delete(canvas)}
export {lipPoints,placement,calibration} from './placement.mjs'
export function load(){
  return models??=import('./vendor/vision_bundle.mjs').then(async({FilesetResolver,HandLandmarker,FaceDetector,FaceLandmarker})=>{
    const wasm=await FilesetResolver.forVisionTasks('./vendor/wasm')
    const hands=await HandLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:'./vendor/hands.task'},numHands:2,minHandDetectionConfidence:.35,minHandPresenceConfidence:.35})
    const face=await FaceDetector.createFromOptions(wasm,{baseOptions:{modelAssetPath:'./vendor/face.tflite'},minDetectionConfidence:.35})
    const lips=await FaceLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:'./vendor/lips.task'}})
      .catch(()=>null)
    return {hands,face,lips}
  })
}
export function analyse(canvas,model){
  const w=canvas.width,h=canvas.height
  const xy=p=>[p.x*w,p.y*h]
  const faces=model.face.detect(canvas).detections
  const hands=model.hands.detect(canvas).landmarks.map(hand=>hand.map(xy))
  const face=faces.length===1?faces[0]:null
  const obs={hands,mouth:face&&xy(face.keypoints[3]),size:face?.boundingBox.width}
  if(face&&hands.length)obs.hands=zoom(canvas,model,obs)
  if(!streams.has(canvas))streams.set(canvas,{})
  observations.set(obs,streams.get(canvas))
  return obs
}
export function read(ctx){return gray(ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height))}
export function track(frame,obs,tracker,positions,memory=observations.get(obs)??{},time){
  const {mouth,size,hands}=obs
  if(!mouth||tracker)memory.last=null
  if(!mouth)return {reason:'Show one face from the front. Overhead views are excluded.'}
  if(!tracker)return automatic(frame,obs,positions,memory,time)
  const pose=tracker(frame)
  if(!pose)return {reason:'Bands lost or camera changed. Return to position or reset.'}
  const {pair:[a,b]}=pose
  const lineError=Math.abs((mouth[0]-a[0])*(b[1]-a[1])-(mouth[1]-a[1])*(b[0]-a[0]))/dist(a,b)
  if(lineError>size*.35||dist(mouth,a)>size*1.3||dist(mouth,a)>dist(mouth,b)||Math.abs(a[1]-b[1])>.67*dist(a,b))
    return {reason:'Raise the flute to your lips and face the camera.'}
  if(!hands.length)return {...pose,reason:'No hands detected. Bring both hands into view.'}
  return {...pose,states:classify(frame,pose.holes,hands)}
}
export {calibrate}

// Run a second pass at hand scale and map its landmarks back to camera pixels.
// Match by wrist position, not handedness (mirrored webcams swap left/right).
export function mergeFar(hands,pair,candidates){
  const [a,b]=pair,L=dist(a,b)
  const along=([x,y])=>((x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]))/(L*L)
  const valid=candidates.filter(h=>{
    if(h.length!==21)return false
    // A distant background hand can project onto the same span.
    const offset=([x,y])=>Math.abs((x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]))/(L*L)
    if(Math.min(offset(h[8]),offset(h[12]),offset(h[16]))>.20)return false
    const wrist=along(h[0]), reach=(along(h[8])+along(h[12])+along(h[16]))/3
    return wrist>.55&&wrist<1.3&&reach>.48&&reach<1.05&&dist(h[0],h[9])>.07*L&&dist(h[0],h[9])<.63*L
  })
  if(valid.length!==1)return hands
  const far=valid[0]
  const near=hands.filter(h=>along(h[0])<.55)
  if(near.length>1||near.some(h=>dist(h[0],far[0])<.25*L))return hands
  return [...near,far]
}
let region
function zoom(canvas,model,obs){
  const pose=locate(read(canvas.getContext('2d')),obs)
  if(!pose)return obs.hands
  const hands=cropHands(canvas,model,obs.hands,pose.pair)
  const [a,b]=pose.pair
  if(hands!==obs.hands||hands.length!==1||dist(a,b)>=1.95*obs.size)return hands
  // A raised finger can look like the rim. Retry beyond that short segment.
  const ratio=2.1*obs.size/dist(a,b)
  const end=b.map((v,i)=>a[i]+ratio*(v-a[i]))
  return cropHands(canvas,model,hands,[a,end])
}
function cropHands(canvas,model,hands,pair){
  const [a,b]=pair,L=dist(a,b)
  const side=1.1*L,x=a[0]+.72*(b[0]-a[0])-side/2,y=a[1]+.72*(b[1]-a[1])+.08*L-side/2
  if(!region){
    region=document.createElement('canvas')
    region.width=region.height=320
  }
  const context=region.getContext('2d')
  context.clearRect(0,0,320,320)
  context.drawImage(canvas,x,y,side,side,0,0,320,320)
  const candidates=model.hands.detect(region).landmarks.map(h=>h.map(p=>[x+p.x*side,y+p.y*side]))
  return mergeFar(hands,pair,candidates)
}
export {guitarTracker} from './guitar.mjs'
