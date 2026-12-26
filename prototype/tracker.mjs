// Two rigid reference bands define longitudinal and transverse instrument coordinates.
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export function project(p,[a,b],[c,d]){
  const x=b[0]-a[0], y=b[1]-a[1], k=x*x+y*y
  const u=((p[0]-a[0])*x+(p[1]-a[1])*y)/k
  const v=((p[1]-a[1])*x-(p[0]-a[0])*y)/k
  return [c[0]+u*(d[0]-c[0])-v*(d[1]-c[1]),c[1]+u*(d[1]-c[1])+v*(d[0]-c[0])]
}
export function gray({data,width,height}){
  const g=new Uint8Array(width*height)
  for(let i=0;i<g.length;i++)g[i]=(data[4*i]+2*data[4*i+1]+data[4*i+2])/4
  return {g,width,height}
}
// Zero-mean normalised cross-correlation, coarse search then pixel refinement.
function template({g,width},[x,y],radius){
  const offsets=[],values=[]
  for(let j=-radius;j<=radius;j+=3)for(let i=-radius;i<=radius;i+=3){
    offsets.push(j*width+i);values.push(g[(y+j)*width+x+i])
  }
  const mean=values.reduce((a,b)=>a+b)/values.length
  const norm=Math.hypot(...values.map(v=>v-mean))
  if(norm<8*Math.sqrt(values.length))throw Error('Pick a higher contrast band.')
  return {offsets,weights:values.map(v=>(v-mean)/norm),radius}
}
function match({g,width,height},[x,y],{offsets,weights,radius},range){
  let best=-1,rank=-Infinity,at
  function scan(cx,cy,r,step){
    for(let j=Math.max(radius,cy-r);j<=Math.min(height-radius-1,cy+r);j+=step)
      for(let i=Math.max(radius,cx-r);i<=Math.min(width-radius-1,cx+r);i+=step){
        let sum=0,sq=0,dot=0
        for(let k=0;k<offsets.length;k++){
          const val=g[j*width+i+offsets[k]]
          sum+=val;sq+=val*val;dot+=val*weights[k]
        }
        const score=dot/Math.sqrt(Math.max(1,sq-sum*sum/weights.length))
        const merit=score-.22*Math.hypot(i-x,j-y)/range
        if(merit>rank){rank=merit;best=score;at=[i,j]}
      }
  }
  scan(x,y,range,2);if(at)scan(...at,3,1)
  return {at,score:best}
}
export function calibrate(frame,points){
  const base=points.slice(0,2), holes=points.slice(2), span=dist(...base)
  const radius=Math.min(24,Math.max(12,Math.round(span*.06)))
  if(span<110 || base.some(([x,y])=>x<radius||y<radius||x>=frame.width-radius||y>=frame.height-radius))
    throw Error('Keep the bands in frame and at least 110 pixels apart.')
  const rel=holes.map(p=>project(p,base,[[0,0],[1,0]]))
  if(holes.length!==6 || rel.some(([u,v],i)=>u<=0||u>=1||Math.abs(v)>.09||(i&&u-rel[i-1][0]<.032)))
    throw Error('Mark six distinct holes in order between the bands.')
  const refs=base.map(p=>template(frame,p,radius))
  let last=base
  return current=>{
    if(frame.width!==current.width||frame.height!==current.height)return null
    const hits=last.map((p,i)=>match(current,p,refs[i],Math.min(72,Math.round(span*.22))))
    if(hits.some(h=>h.score<.66))return null
    const pair=hits.map(h=>h.at)
    const scale=dist(...pair)/span
    if(scale<.82||scale>1.18)return null
    const angle=([a,b])=>Math.atan2(b[1]-a[1],b[0]-a[0])
    if(Math.cos(angle(pair)-angle(base))<.9 || Math.cos(angle(pair)-angle(last))<.965)return null
    last=pair
    return {pair,holes:holes.map(p=>project(p,base,pair)),scores:hits.map(h=>h.score)}
  }
}
function segment(p,a,b){
  if(dist(a,b)<1)return dist(p,b)
  const [u]=project(p,[a,b],[[0,0],[1,0]])
  const t=Math.min(1,Math.max(0,u))
  return dist(p,[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
}
export function classify(frame,holes,hands){
  const {g,width}=frame
  const fingers=hands.flatMap(hand=>[8,12,16].map(i=>[hand[i-1],hand[i]]))
  const taken=new Set()
  const states=holes.map(()=>'?'), candidates=[]
  holes.forEach(([px,py],i)=>{
    const s=Math.min(...holes.map((q,j)=>i===j?Infinity:dist(q,[px,py])))
    let centre=0,n=0,ring=0,m=0
    const r=Math.max(3,Math.round(s*.28))
    for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
      const val=g[(Math.round(py)+y)*width+Math.round(px)+x]
      if(x*x+y*y<=r*r*.2){centre+=val;n++}
      else if(x*x+y*y<=r*r){ring+=val;m++}
    }
    const contrast=ring/m-centre/n
    const ds=fingers.map(([a,b])=>segment([px,py],a,b)/s)
    if(contrast>27 && centre/n<125 && Math.min(...ds)>.28)states[i]='○'
    else if(contrast<18 && centre/n>45)ds.forEach((d,f)=>{
      // Reject a hovering fingertip even if its distal joint crosses the hole.
      const [,tip]=fingers[f]
      const [x0,y0]=holes[0], [x1,y1]=holes[5]
      const above=((py-tip[1])*Math.abs(x1-x0)+(tip[0]-px)*(y1-y0)*Math.sign(x1-x0))/dist(holes[0],holes[5])
      if(d<.34 && above<.18*s && dist(tip,[px,py])<.52*s)candidates.push({d,f,i})
    })
  })
  for(const {i,f} of candidates.sort((a,b)=>a.d-b.d)){
    if(!taken.has(f)&&states[i]==='?'){states[i]='●';taken.add(f)}
  }
  // A raised fingertip above its usual slot can expose a hole turned away from the lens.
  // Only use the three playing fingers, never the supporting little finger.
  const axis=[holes[0],holes[5]], length=dist(...axis)
  const lifts=[]
  for(const [i,p] of holes.entries()){
    if(states[i]!=='?')continue
    const s=Math.min(...holes.map((q,j)=>i===j?Infinity:dist(q,p)))
    if(fingers.some(([a,b])=>segment(p,a,b)<.55*s))continue
    for(const [f,[a,b]] of fingers.entries()){
      if(taken.has(f))continue
      const [u,v]=project(b,[p,[p[0]+axis[1][0]-axis[0][0],p[1]+axis[1][1]-axis[0][1]]],[[0,0],[length,0]])
      if(Math.abs(u)<.5*s&&Math.abs(v)<1.9*s&&b[1]<p[1]-.45*s&&a[1]<p[1]-.3*s)
        lifts.push({i,f,d:Math.abs(u)/s})
    }
  }
  for(const {i,f} of lifts.sort((a,b)=>a.d-b.d)){
    if(!taken.has(f)&&states[i]==='?'){states[i]='○';taken.add(f)}
  }
  return states
}
