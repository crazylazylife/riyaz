import {dist} from './tracker.mjs'

// State belongs to one input stream. Never smooth individual holes independently:
// that can change spacing or swap neighbours when the flute moves.
export function steady(pose,memory,time){
  const [a,b]=pose.pair, length=dist(a,b)
  const prior=memory.last
  const dt=time-memory.time
  const motion=prior?Math.max(dist(a,prior.pair[0]),dist(b,prior.pair[1]))/length:Infinity
  if(!prior||dt<0||dt>450||motion>.24){
    memory.contacts=[]
    memory.lifts=[]
    memory.nearOffset=0
    memory.seen=[]
  }else{
    // Follow deliberate movements faster than small landmark noise.
    const alpha=Math.max(.22,Math.min(.88,dt/270+Math.max(0,motion-.035)*4))
    const pair=pose.pair.map((p,i)=>p.map((v,j)=>alpha*v+(1-alpha)*prior.pair[i][j]))
    pose={...pose,pair,r:prior.r*.7+pose.r*.3}
  }
  memory.time=time
  memory.last=pose
  return pose
}

// Sort along the shaft. Handedness and even MediaPipe's finger ordering can
// flip in a mirrored or foreshortened view. Never use the thumb or pinky.
export function playingFingers({pair:[a,b],r},hands){
  const L=dist(a,b), dx=(b[0]-a[0])/L, dy=(b[1]-a[1])/L
  const local=([x,y])=>({
    u:((x-a[0])*dx+(y-a[1])*dy)/L,
    above:((x-a[0])*dy-(y-a[1])*dx)*Math.sign(dx)
  })
  const groups=hands.map(hand=>[8,12,16].map(k=>({
    tip:local(hand[k]),joint:local(hand[k-1]),point:hand[k]
  })).sort((x,y)=>x.tip.u-y.tip.u)).sort((x,y)=>x[1].tip.u-y[1].tip.u)
  // A grip next to the mouth usually means a demonstration away from the
  // blowing point. The shaft may still be visible but its origin is invalid.
  if(groups.length===2&&groups[0][1].tip.u<.33)return null
  const slots=Array(6).fill(null)
  for(const group of groups){
    const mid=group[1].tip.u
    const start=mid<.56?0:3
    if(mid<.33||mid>.86||slots[start]||group[2].tip.u-group[0].tip.u<.055)continue
    for(const [j,f] of group.entries()){
      const {tip,joint}=f
      if(Math.abs(tip.u-joint.u)>.12||Math.abs(tip.above)>L*.25)continue
      const lift=tip.above>r+.034*L&&joint.above>r+.009*L
      slots[start+j]={...f,lift}
    }
  }
  return slots
}

// Near fingertips wrap around the tube. Estimate their common offset from
// the pads. Far landmarks often reverse or drift during a lift, so preserve
// the far layout unless the player has shown the row to the camera.
export function adjust(positions,fingers,memory){
  const delta=fingers.slice(0,3)
    .map((f,j)=>f&&!f.lift?(f.tip.u+f.joint.u)/2-positions[j]:null)
    .filter(x=>x!==null&&Math.abs(x)<.085).sort((a,b)=>a-b)
  if(delta.length>=2&&delta.at(-1)-delta[0]<=.065){
    const shift=Math.max(-.04,Math.min(.04,(delta[0]+delta.at(-1))/2))
    memory.nearOffset+=(shift-memory.nearOffset)*.12
  }
  return positions.map((p,i)=>i<3?p+memory.nearOffset:p)
}

export function assess(pose,positions,fingers,visible,memory){
  const L=dist(...pose.pair),r=pose.r
  const raised=Array(6).fill(null)
  const states=positions.map((p,i)=>{
    const f=fingers[i], spacing=Math.min(positions[i+1]-p||Infinity,p-positions[i-1]||Infinity)
    const aligned=f&&Math.abs(f.tip.u-p)<Math.min(.105,1.3*spacing)
    // A whole hand lifting can shift lengthwise. Preserve slot order for
    // this gesture without moving the estimated hole centres with the hand.
    const start=i<3?0:3
    const groupLift=fingers.slice(start,start+3).every(q=>q?.lift)
    const lift=f?.lift&&(aligned||(groupLift&&Math.abs(f.tip.u-p)<.14))
    memory.lifts[i]=lift?(memory.lifts[i]||0)+1:0
    if(memory.lifts[i]>=2)raised[i]=true
    // Exposed aperture overrides apparent overlap. A lifted finger alone
    // cannot tell us whether a hidden aperture is open.
    let contact=false
    if(aligned&&!lift&&!visible[i]){
      const {tip,joint}=f
      const pad=(tip.u+joint.u)/2
      const gap=Math.min(Math.abs(tip.u-p),Math.abs(pad-p))
      contact=gap<.59*spacing&&tip.above<r+.023*L&&tip.above> -1.25*r&&
        joint.above<r+.033*L&&joint.above> -1.8*r
    }
    memory.contacts[i]=contact?(memory.contacts[i]||0)+1:0
    if(visible[i])return '○'
    if(memory.contacts[i]<3)return '?'
    raised[i]=false
    return '●'
  })
  return {states,raised,tips:fingers.map(f=>f?.point??null)}
}
