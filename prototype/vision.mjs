import {automatic} from './auto.mjs'
import {calibrate,gray,classify,dist} from './tracker.mjs'
let models
export function load(){
  return models??=import('./vendor/vision_bundle.mjs').then(async({FilesetResolver,HandLandmarker,FaceDetector})=>{
    const wasm=await FilesetResolver.forVisionTasks('./vendor/wasm')
    const hands=await HandLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:'./vendor/hands.task'},numHands:2,minHandDetectionConfidence:.35,minHandPresenceConfidence:.35})
    const face=await FaceDetector.createFromOptions(wasm,{baseOptions:{modelAssetPath:'./vendor/face.tflite'},minDetectionConfidence:.35})
    return {hands,face}
  })
}
export function analyse(canvas,model){
  const w=canvas.width,h=canvas.height
  const xy=p=>[p.x*w,p.y*h]
  const faces=model.face.detect(canvas).detections
  const hands=model.hands.detect(canvas).landmarks.map(hand=>hand.map(xy))
  const face=faces.length===1?faces[0]:null
  return {hands,mouth:face&&xy(face.keypoints[3]),size:face?.boundingBox.width}
}
export function read(ctx){return gray(ctx.getImageData(0,0,ctx.canvas.width,ctx.canvas.height))}
export function track(frame,{mouth,size,hands},tracker,positions){
  if(!mouth)return {reason:'Show one face from the front. Overhead views are excluded.'}
  if(!tracker)return automatic(frame,{mouth,size,hands},positions)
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
