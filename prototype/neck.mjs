// Coordinates are raw camera pixels. Lines store height at the image centre.
// Vote for long edges by slope and intercept. Pair nearly parallel rails.
function rails({g,width:w,height:h}){
  const edges=[], bins=new Float32Array(h+w*2), lines=[]
  for(let x=2;x<w-2;x+=5){
    for(let y=3;y<h-3;y++){
      const q=y*w+x,v=Math.abs(g[q+w]-g[q-w])
      if(v<17||v<Math.abs(g[q]-g[q-2*w])||v<=Math.abs(g[q+2*w]-g[q]))continue
      edges.push({x:x-w/2,y,v:Math.min(v,70)})
    }
  }
  for(let k=-48;k<=48;k++){
    const m=k/80
    bins.fill(0)
    for(const p of edges)bins[Math.round(p.y-m*p.x)+w]+=p.v
    for(let j=3;j<bins.length-3;j++){
      const score=bins[j-1]+bins[j]+bins[j+1]
      if(score>1000&&bins[j]>=bins[j-1]&&bins[j]>bins[j+1])lines.push({m,y:j-w,score})
    }
  }
  const best=[]
  for(const l of lines.sort((a,b)=>b.score-a.score)){
    if(best.some(t=>Math.abs(t.y-l.y)<6&&Math.abs(t.m-l.m)<.045))continue
    best.push(l)
    if(best.length>=32)break
  }
  return best
}
function candidates(frame){
  const lines=rails(frame),out=[]
  for(const a of lines)for(const b of lines){
    const d=b.y-a.y
    if(d<frame.width*.021||d>frame.width*.21||Math.abs(a.m-b.m)>.065)continue
    out.push({a,b,score:Math.sqrt(a.score*b.score)})
  }
  return out.sort((a,b)=>b.score-a.score)
}
function band({a,b},x,w){
  const t=x-w/2,top=a.y+a.m*t,bottom=b.y+b.m*t
  return {y:(top+bottom)/2,h:bottom-top,m:(a.m+b.m)/2}
}
// Average across the neck along each prospective fret and measure ridge contrast.
function profile(frame,p){
  const {g,width:w,height:h}=frame
  const signal=new Float32Array(w),light=new Float32Array(w)
  for(let x=0;x<w;x++){
    const line=band(p,x,w)
    if(line.h<14||line.y-line.h/2<1||line.y+line.h/2>=h-1)continue
    const step=line.h/16
    for(let j=-6;j<=6;j++){
      const xx=Math.round(x-line.m*j*step),yy=Math.round(line.y+j*step)
      if(xx>=0&&xx<w)light[x]+=g[yy*w+xx]/13
    }
  }
  for(let x=2;x<w-2;x++){
    const r=Math.max(2,Math.round(band(p,x,w).h*.075))
    if(x<r||x>=w-r)continue
    const u=light[x]-light[x-r],v=light[x]-light[x+r]
    signal[x]=Math.max(0,Math.min(u,v))
  }
  return {signal,light}
}

// Score both boundaries along the neck, allowing gaps under the hand.
function support({g,width:w,height:h},line,x,dir,gap){
  let total=0,n=0
  for(let i=0;i<50;i++){
    const u=Math.round(x-dir*gap*(.25+i*.14))
    const v=Math.round(line.y+line.m*(u-w/2))
    if(u<0||u>=w||v<5||v>=h-5)continue
    const q=v*w+u
    let contrast=0
    for(let j=-2;j<=2;j++)contrast=Math.max(contrast,Math.abs(g[q+(j-2)*w]-g[q+(j+2)*w]))
    total+=Math.min(contrast/50,1);n++
  }
  return n>=26?total/n:0
}
function segment(p,x,w){
  const {m,y}=band(p,x,w)
  return [p.a,p.b].map(line=>{
    const dy=(line.y+line.m*(x-w/2)-y)/(1+m*line.m)
    return [x-m*dy,y+dy]
  })
}
function fit(p,frame,dir,prior,best,hand){
  const w=frame.width,{signal,light}=profile(frame,p)
  const peaks=[]
  for(let x=10;x<w-10;x++){
    const {h}=band(p,x,w)
    const r=Math.max(2,Math.round(.075*h))
    const dark=Math.min(light[x-r],light[x+r])-light[x]
    if(dark>0)signal[x]=-dark
    if(light[x]<150||h<18||dir*(x-w/2)<-w*.06)continue
    if(hand){
      const along=(x-hand.tips.index[0])*dir/h
      if(along<-.32||along>3.25||h<hand.size*.39||h>hand.size*1.28)continue
    }
    const rise=light[x]-light[x-dir*r]
    if(rise<34||light[x]<light[x-1]||light[x]<light[x+1])continue
    peaks.push({x,h,rise})
  }
  for(const {x,h,rise} of peaks.sort((a,b)=>b.rise-a.rise).slice(0,5)){
    // A step into a flat background is the end of the headstock, not the nut.
    let low=255,high=0
    for(let t=1;t<.65*h;t++){
      const v=light[x+dir*t]
      if(v>0){low=Math.min(low,v);high=Math.max(high,v)}
    }
    if(high-low<14)continue
    const edge=Math.min(support(frame,p.a,x,dir,h*.78),support(frame,p.b,x,dir,h*.78))
    if(edge<.37)continue
    const out=Math.min(support(frame,p.a,x,-dir,h*.32),support(frame,p.b,x,-dir,h*.32))
    // Only favour a previous fit when the scale and location still agree.
    const y=band(p,x,w).y
    const displacement=prior&&dir===prior.dir
      ? Math.hypot(x-prior.x,y-prior.y,h-prior.h)/h : Infinity
    const bonus=Math.max(0,4-12*displacement)
    // Equal temperament shrinks intervals by 2^(-1/12). Allow modest perspective.
    for(const polarity of [1,-1])for(const ratio of [.925,.945,.965]){
      for(let gap=Math.max(12,h*.56);gap<h*.99;gap+=Math.max(.5,h*.01)){
        let u=x-dir*h*.028,step=gap,hits=0,score=0,early=0
        const frets=[]
        for(let i=1;i<=12;i++){
          u-=dir*step
          if(u<2||u>w-3)break
          let value=0,at=u
          const tol=Math.max(2,step*.105)
          for(let j=Math.round(u-tol);j<=u+tol;j++){
            const v=signal[j]*polarity
            if(v>value){value=v;at=j}
          }
          const seen=value>=14
          if(seen){
            hits++
            if(i<=5)early++
            score+=.6+Math.min(1,value/55)-.36*Math.abs(at-u)/tol
          }
          if(i<=5)frets.push(seen?at:-u)
          step*=ratio
        }
        if(frets.length<5||early<2||hits<5)continue
        score-=Math.abs(gap/h-.79)*14
        if(bonus)score-=Math.min(3,Math.abs(prior.gap-gap)*.45)
        score+=Math.min(2,light[x]/125)
        score-=Math.abs(ratio-.945)*28
        score+=edge*7-out*4+Math.min(5,(light[x]-145)/15)+Math.min(2,rise/48)+Math.min(2,p.score/2400)+bonus
        if(!best||score>best.score)best={x,y:band(p,x,w).y,h,dir,score,edge,hits,gap,ratio,polarity,nut:segment(p,x,w),frets:frets.map(f=>({line:segment(p,Math.abs(f),w),seen:f>0}))}
      }
    }
  }
  return best
}
function locate(frame,prior,side,hands){
  let best
  const w=frame.width
  if(hands&&!hands.length)return null
  const list=candidates(frame).filter(p=>p.b.y<frame.height&&p.a.y>0)
  for(const dir of [1,-1]){
    if(side&&side!==(dir>0?'right':'left'))continue
    const hand=hands?.[dir>0?hands.length-1:0]
    if(hands&&!hand?.tips.index)continue
    let count=0
    for(const p of list){
      if(hand){
        const [x,y]=hand.tips.index,b=band(p,x,w)
        if(b.h<hand.size*.39||b.h>hand.size*1.3||Math.abs(y-b.y)>b.h*1.35)continue
      }
      if(count++>=24)break
      best=fit(p,frame,dir,prior,best,hand)
    }
  }
  return best?.score>=18?best:null
}

function obscured(line,hands){
  const [[x0,y0],[x1,y1]]=line
  const dx=x1-x0,dy=y1-y0
  return hands.some(hand=>hand.points.slice(1).some(([x,y])=>{
    const t=Math.min(1,Math.max(0,((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy)))
    return Math.hypot(x-x0-t*dx,y-y0-t*dy)<.15*hand.size
  }))
}

export function neckTracker(side=null){
  let prior,time,width,height
  function reset(){prior=null}
  return {reset,update(frame,hands,now){
    if(now<time||now-time>400||width!==frame.width||height!==frame.height)reset()
    time=now;width=frame.width;height=frame.height
    const fit=locate(frame,prior,side,hands)
    if(!fit){reset();return null}
    const motion=prior?Math.hypot(fit.x-prior.x,fit.y-prior.y)/fit.h:Infinity
    if(motion<.4&&prior.dir===fit.dir&&Math.abs(fit.gap/prior.gap-1)<.15){
      const alpha=Math.min(1,.35+Math.max(0,motion-.09)*2)
      const blend=(line,old)=>line.map((p,i)=>p.map((v,j)=>alpha*v+(1-alpha)*old[i][j]))
      fit.nut=blend(fit.nut,prior.nut)
      fit.frets.forEach((f,i)=>{f.line=blend(f.line,prior.frets[i].line)})
    }
    prior=fit
    const frets=fit.frets.map(({line,seen},i)=>({
      number:i+1,line,source:seen&&!obscured(line,hands)?'ridge':'projected'
    }))
    return {headstock:fit.dir>0?'right':'left',nut:fit.nut,frets,
      edges:fit.nut.map((p,j)=>[p,frets[4].line[j]])}
  }}
}
