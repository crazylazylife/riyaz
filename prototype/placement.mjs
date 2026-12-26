import {practice} from './practice.mjs'
import {dist} from './tracker.mjs'

// FaceLandmarker on a square face crop keeps the lips readable at laptop distance.
export function lipPoints(canvas,model,{mouth,size}){
  if(!model||!mouth||!size)return null
  const side=size*1.9,x=mouth[0]-side/2,y=mouth[1]-side*.63
  const crop=document.createElement('canvas')
  crop.width=crop.height=320
  crop.getContext('2d').drawImage(canvas,x,y,side,side,0,0,320,320)
  const mesh=model.detect(crop).faceLandmarks[0]
  return mesh&&[0,13,14,17].map(k=>[x+mesh[k].x*side,y+mesh[k].y*side])
}

// Compare the tube's top edge to the lower lip, not the centre of the face
// detector's mouth box. Never infer lip contact from hidden landmarks.
export function placement({size,mouth},pose,points){
  if(!pose.pair||!points||!mouth||!size||!pose.r)return null
  if(pose.tips&&!pose.tips.some(Boolean))return null
  const [upper,,inner,lower]=points,[a,b]=pose.pair
  if(dist(lower,mouth)>.32*size||lower[1]-upper[1]<.035*size||
    lower[1]<inner[1]||Math.abs(b[0]-a[0])<size)return null
  const slope=(b[1]-a[1])/(b[0]-a[0])
  const gap=(a[1]+slope*(lower[0]-a[0])-lower[1])/Math.hypot(1,slope)-pose.r
  if(gap<-.055*size)return 'lipsDown'
  if(gap>.055*size)return 'lipsUp'
  return true
}

export function calibration(){
  let scan=practice(),since,last,asked=false
  return {
    get layout(){return scan.layout},
    update(frame,obs,pose,time,enabled){
      if(time<last){scan=practice();since=undefined;asked=false}
      if(time-last>450)since=undefined
      last=time
      if(!enabled){since=undefined;if(asked)scan.skip();return {request:false,saved:false}}
      const eligible=pose.auto&&obs.hands.length===2&&pose.tips?.some(Boolean)
      if(!eligible&&!asked){since=undefined;scan.update(frame,{},time,false);return {request:false,saved:false}}
      // Give the learner time to settle before requesting a roll. An exposed
      // row can be learned passively, even if coverage was already readable.
      // A visible lift already explains a hidden opening for this exercise.
      const weak=eligible&&pose.states.filter((s,i)=>s==='?'&&pose.raised?.[i]!==true).length>=3
      if(weak)since??=time
      else since=undefined
      const review=scan.update(frame,pose,time,asked||time-since>=900)
      if(review.request)asked=true
      if(asked&&!review.request)scan.skip()
      return {request:review.request,saved:!!review.saved}
    }
  }
}
