import {neckTracker} from './neck.mjs'
import {dist,gray} from './tracker.mjs'

const names=['thumb','index','middle','ring','little']
function palm(points){
  if(points.length!==21||points.some(p=>!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])))return null
  const centre=[0,1].map(i=>(points[0][i]+points[5][i]+points[9][i]+points[17][i])/4)
  const size=Math.max(dist(points[0],points[9]),dist(points[5],points[17]))
  if(size<10||points.some(p=>dist(p,centre)>size*3.5))return null
  return {points,centre,size}
}

// A second look at either side can recover small or partly curled hands.
// Keep full-frame coordinates throughout, regardless of CSS mirroring.
function detect(canvas,model){
  const {width:w,height:h}=canvas
  const read=(source,x,width)=>model.hands.detect(source).landmarks.map(hand=>
    hand.map(p=>[x+p.x*width,p.y*h]))
  const hands=read(canvas,0,w).filter(palm)
  if(hands.length===2||w<h)return hands
  const width=Math.round(w*.58)
  const crop=document.createElement('canvas')
  crop.width=width;crop.height=h
  for(const x of [0,w-width]){
    if(hands.some(hand=>Math.abs(palm(hand).centre[0]-x-width/2)<width*.34))continue
    crop.getContext('2d').drawImage(canvas,x,0,width,h,0,0,width,h)
    for(const points of read(crop,x,width)){
      const candidate=palm(points)
      if(!candidate||points.some(([u])=>u<x||u>x+width))continue
      if(hands.every(hand=>dist(palm(hand).centre,candidate.centre)>Math.max(candidate.size,palm(hand).size)*1.3))
        hands.push(points)
      if(hands.length===2)return hands
    }
  }
  return hands
}

// No assumption about left/right handedness. headstock refers to the raw image.
// Roles are hypotheses only when two palms are separated along a known neck.
export function guitarTracker({headstock=null}={}){
  if(![null,'left','right'].includes(headstock))throw Error('Expected left, right or null')
  const neck=neckTracker(headstock)
  let prior=[],serial=0,last,width,height
  function reset(){neck.reset();prior=[];last=undefined}
  function update(input,w,h,time=performance.now()){
    const dt=time-last
    if(dt<0||dt>400||width!==w||height!==h)reset()
    last=time;width=w;height=h
    const observations=input.map(palm).filter(Boolean).sort((a,b)=>a.centre[0]-b.centre[0])
    if(observations.length>2){reset();return {hands:[],status:'ambiguous'}}
    const [a,b]=observations
    if(b&&dist(a.centre,b.centre)<Math.max(a.size,b.size)*.7){
      reset();return {hands:[],status:'ambiguous'}
    }
    const separated=b&&headstock&&b.centre[0]-a.centre[0]>Math.max(w*.16,a.size,b.size)
    const available=new Set(prior.filter(p=>time-p.time<=300))
    const matches=new Map()
    const pairs=observations.flatMap(o=>Array.from(available,p=>({o,p,d:dist(o.centre,p.centre)/o.size})))
    for(const {o,p,d} of pairs.sort((a,b)=>a.d-b.d)){
      if(matches.has(o)||!available.has(p)||d>1.4||Math.abs(Math.log(p.size/o.size))>.6)continue
      matches.set(o,p);available.delete(p)
    }
    const hands=observations.map((o,i)=>{
      const p=matches.get(o)
      const points=o.points.map((point,j)=>{
        if(!p||time-p.time>180)return point
        const alpha=Math.min(1,.52+dist(point,p.points[j])/o.size)
        return point.map((v,k)=>v*alpha+p.points[j][k]*(1-alpha))
      })
      const tips=Object.fromEntries(names.map((name,k)=>{
        const [x,y]=points[4+4*k]
        return [name,x>=0&&x<w&&y>=0&&y<h?[x,y]:null]
      }))
      const role=separated?((i===0)===(headstock==='left')?'fretting':'picking'):null
      return {...o,points,tips,role,id:p?.id??++serial,time}
    })
    prior=[...hands,...available].slice(0,2)
    return {hands,status:['lost','one','two'][hands.length]}
  }
  function measure(canvas,model,time=performance.now()){
    const result=update(detect(canvas,model),canvas.width,canvas.height,time)
    if(!result.hands.length){neck.reset();return {...result,neck:null}}
    const ctx=canvas.getContext('2d')
    const frame=gray(ctx.getImageData(0,0,canvas.width,canvas.height))
    return {...result,neck:neck.update(frame,result.hands,time)}
  }
  return {reset,update,detect:measure}
}
