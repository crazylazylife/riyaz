import {steady,playingFingers,adjust,assess} from './fingering.mjs'
import {dist} from './tracker.mjs'

// Longitudinal layout prior, measured from the blowing point to the far rim.
// Centres on the hidden side of a round tube are projections, not observations.
const layout=[.37,.44,.51,.615,.695,.786]
export function locate(frame,{mouth,size,hands}){
  if(!mouth||!size||size<50||hands.length===0)return null
  const {g,width:w,height:h}=frame
  const [mx,my]=mouth
  const tips=hands.flatMap(hand=>[8,12,16].map(i=>hand[i]))
  const sign=tips.reduce((a,p)=>a+p[0]-mx,0)>0?1:-1
  const along=tips.map(([x])=>(x-mx)*sign)
  if(Math.min(...along)<size*.12||Math.max(...along)<size*.67)return null
  const at=(x,y)=>g[Math.round(y)*w+Math.round(x)]
  // Search for paired edges of a cylindrical shaft. Hands may occlude most
  // of its middle, so require support in separated regions near and far.
  let best=0,pose
  const step=Math.max(2,Math.round(size*.024))
  const maxX=Math.min(size*3.15,sign>0?w-1-mx:mx)
  for(let k=-9;k<=21;k++){
    const slope=k/40
    for(let off=-.28*size;off<=.16*size;off+=step){
      const y0=my+off
      const errors=tips.map(([x,y])=>Math.abs(y-y0-slope*sign*(x-mx))/size)
      if(errors.filter(v=>v<.20).length<2||Math.min(...errors)>.115)continue
      for(const ratio of [.047,.064,.083]){
        const r=Math.max(3,Math.round(size*ratio)), gap=Math.max(2,Math.round(r*.32))
        let near=0,far=0,total=0,weighted=0,end=0
        for(let u=-.26*size;u<maxX;u+=step){
          const x=mx+sign*u,y=y0+slope*u
          if(x<1||x>=w-1||y<r+gap||y>=h-1-r-gap)continue
          const top=Math.abs(at(x,y-r-gap)-at(x,y-r+gap))
          const bottom=Math.abs(at(x,y+r+gap)-at(x,y+r-gap))
          const evidence=Math.min(65,Math.min(top,bottom))+.18*Math.min(65,Math.max(top,bottom))
          if(evidence>20){
            if(u<.65*size)near++
            if(u>1.24*size)far++
            total+=evidence
            if(u>Math.max(size*1.35,Math.max(...along)*1.08)){
              const merit=total - 5*u/step + evidence*.4
              if(merit>weighted){end=u;weighted=merit}
            }
          }
        }
        if(near<3||far<3||!end||end<1.5*size||end>Math.max(...along)*(hands.length===1?2.55:1.85))continue
        const rank=weighted-120*Math.abs(off/size)-80*errors.reduce((a,e)=>a+Math.min(.4,e),0)
        if(rank>best && rank>38*size/step){
          best=rank
          pose={pair:[[mx,y0],[mx+sign*end,y0+slope*end]],r,score:rank}
        }
      }
    }
  }
  return pose && refine(frame,pose,size)
}

export function automatic(frame,obs,positions=layout,memory={},time=performance.now()){
  let pose=locate(frame,obs)
  if(!pose)memory.last=null
  if(!pose)return {reason:'Looking for a flute near the lips. Face the camera with both hands in view.'}
  if(memory.layout!==positions)memory.last=null
  memory.layout=positions
  const raw=pose
  pose=steady(raw,memory,time)
  const fingers=playingFingers(pose,obs.hands)
  if(fingers&&positions===layout)positions=adjust(positions,fingers,memory)
  const {pair:[a,b],r}=pose
  const length=dist(a,b)
  const holes=positions.map(t=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])-r*.61])
  if(length<130){memory.last=null;return {reason:'Move closer to the camera.'}}
  // Snap to dark round apertures only if brighter bamboo surrounds them.
  const {g,width:w,height:h}=frame
  const candidates=holes.map(([x,y])=>{
    let best=0,centre
    const rad=Math.max(2,Math.round(r*.46))
    for(let j=Math.round(y-r*.4);j<=y+r*.72;j++)for(let k=Math.round(x-length*.023);k<=x+length*.023;k++){
      if(k<rad||j<rad||k>=w-rad||j>=h-rad)continue
      const q=j*w+k, v=g[q]
      if(v>=105)continue
      // Reject isolated dark pixels and edges that extend diagonally.
      const d=Math.max(1,Math.round(rad*.72))
      if(Math.min(g[q+d+w*d],g[q-d+w*d],g[q+d-w*d],g[q-d-w*d])-v<20)continue
      if(Math.max(g[q+1],g[q-1],g[q+w],g[q-w])-v>55)continue
      const contrast=Math.min(g[q+rad],g[q-rad],g[q+w*rad],g[q-w*rad])-v
      const score=contrast-Math.hypot(k-x,j-y)*2
      if(score>best){best=score;centre=[k,j]}
    }
    return best>36?centre:null
  })
  const full=candidates.every(Boolean)
  // A shadow on a finger can also look round. Abstain when the same place
  // has competing visual evidence for contact and a dark spot.
  const conflicts=candidates.map(point=>point&&!full&&fingers?.some(f=>
    f&&!f.lift&&dist(f.point,point)<Math.max(1.65*r,.058*length)))
  const visible=candidates.map((point,i)=>{
    const prior=memory.seen[i]
    memory.seen[i]=point
    if(conflicts[i]||!point||(!full&&(!prior||dist(prior,point)>r)))return false
    holes[i]=point
    return true
  })
  const evidence=assess(pose,positions,fingers??Array(6).fill(null),visible,memory)
  conflicts.forEach((conflict,i)=>{
    if(conflict){evidence.states[i]='?';evidence.raised[i]=null;memory.contacts[i]=0}
  })
  if(!fingers&&!full){
    evidence.states.fill('?')
    visible.fill(false)
  }
  // Preserve the instantaneous shaft used for posture and roll scans.
  return {...raw,holes,...evidence,visible,auto:true}
}

// Refit the shaft using paired edges at both exposed ends. The middle is
// frequently a skin/wood boundary and should not pull the line onto a hand.
function refine({g,width,height},pose,size){
  const [a,b]=pose.pair, sign=Math.sign(b[0]-a[0]), span=Math.abs(b[0]-a[0])
  const nominal=(b[1]-a[1])/span
  const step=Math.max(2,Math.round(size*.02))
  const limit=Math.min(span*1.5,size*3.15,sign>0?width-2-a[0]:a[0]-1)
  let best=0, fit=pose
  for(let di=-12;di<=12;di++){
    const slope=nominal+di*.0125
    for(let shift=-10;shift<=10;shift+=2){
      const y0=a[1]+shift*size/150
      for(const ratio of [.05,.06,.07,.08]){
        const radius=Math.max(3,Math.round(size*ratio)),gap=Math.max(1,Math.round(radius*.22))
        let near=0,far=0,count=0,last=0
        for(let u=-.16*span;u<=limit;u+=step){
          if(u>=.29*span&&u<=.75*span)continue
          const x=Math.round(a[0]+sign*u),y=Math.round(y0+slope*u)
          if(x<1||x>=width-1||y<=radius+gap||y>=height-radius-gap)continue
          const top=(y-radius)*width+x, bottom=(y+radius)*width+x
          const t=Math.abs(g[top-gap*width]-g[top+gap*width])
          const d=Math.abs(g[bottom-gap*width]-g[bottom+gap*width])
          const evidence=Math.min(80,t,d)
          if(evidence<16)continue
          if(u<.29*span)near+=evidence
          if(u>.75*span){
            if(u-last>step*4 && last>0 && last>.94*span)break
            far+=evidence;last=u;count++
          }
        }
        if(!near||count<4||last<.93*span)continue
        const score=Math.sqrt(near*far)-Math.abs(di)*5-Math.abs(shift)*2
        if(score>best){
          best=score
          const end=Math.max(span,last)
          fit={...pose,pair:[[a[0],y0],[a[0]+sign*end,y0+slope*end]],r:radius}
        }
      }
    }
  }
  return fit
}
