import {dist,project} from './tracker.mjs'

// During a requested roll, search the full width of the tube around each
// nominal slot. Require six distinct dark centres in a consistent row.
export function scanRow({g,width:w,height:h},{pair:[a,b],r}){
  const length=dist(a,b)
  const point=(u,v)=>project([u,v],[[0,0],[length,0]],[a,b])
  const sample=(x,y)=>g[Math.round(y)*w+Math.round(x)]
  const candidates=[]
  const radius=Math.max(2,Math.round(.54*r))
  for(let u=Math.floor(.24*length);u<.91*length;u++){
    for(let v=-Math.floor(.65*r);v<=.65*r;v++){
      const [x,y]=point(u,v)
      if(x<radius||x>=w-radius-1||y<radius||y>=h-radius-1)continue
      const dark=sample(x,y)
      if(dark>105)continue
      const score=Math.min(sample(x+radius,y),sample(x-radius,y),sample(x,y+radius),sample(x,y-radius))-dark
      if(score>38)candidates.push({u,v,score})
    }
  }
  const row=[]
  for(const p of candidates.sort((a,b)=>b.score-a.score)){
    if(row.every(q=>Math.abs(p.u-q.u)>.036*length))row.push(p)
  }
  if(row.length!==6)return null
  row.sort((a,b)=>a.u-b.u)
  if(row[5].u-row[0].u<.31*length||row.some((p,i)=>i&&p.u-row[i-1].u>.16*length))return null
  const offsets=row.map(p=>p.v)
  if(Math.max(...offsets)-Math.min(...offsets)>.72*r)return null
  return row.map(p=>p.u/length)
}

export function practice(){
  let layout,lastRow,stable=0,weak=0,request=false,side,lastTime
  let previous=[],counts=[],prior,priorTime,askedAt,skip=false
  return {
    get layout(){return layout},
    skip(){skip=true;request=false},
    update(frame,result,time,allowRequest=true){
      if(request && time-askedAt>12000){request=false;skip=true}
      // The hand model may lose the tips when the player uncovers the holes.
      // Only borrow the recent geometry for the scan, never for contact scoring.
      const scanOnly=request&&!result.auto&&prior&&time-priorTime<2800
      if(scanOnly)result={...prior,states:Array(6).fill('?')}
      if(!result.auto||time-lastTime>450||time<lastTime){
        previous=[];counts=[];stable=0;weak=0
      }
      lastTime=time
      if(!result.auto)return {states:result.states,request}
      if(!scanOnly){prior=result;priorTime=time}
      const direction=Math.sign(result.pair[1][0]-result.pair[0][0])
      if(side&&side!==direction){layout=undefined;stable=0;previous=[];counts=[];weak=0}
      side=direction
      // Do not show a covered state until the same contact persists.
      // A lift or loss of alignment removes it immediately.
      const states=result.states.map((s,i)=>{
        counts[i]=s===previous[i]?counts[i]+1:1
        // Automatic finger evidence already requires three samples.
        const confirmed=result.raised?.[i]===false
        return s==='●'&&!confirmed&&counts[i]<3?'?':s
      })
      previous=result.states
      const uncertain=states.filter(s=>s==='?').length>=2
      weak=uncertain?weak+1:Math.max(0,weak-2)
      if(allowRequest&&!skip&&!layout&&weak>=10&&!request){request=true;askedAt=time}
      if(request&&!uncertain&&weak===0&&!stable)request=false
      if(!layout&&(request||stable>0||result.visible.filter(Boolean).length>=4)){
        const row=scanRow(frame,result)
        stable=row?(lastRow&&row.every((x,i)=>Math.abs(x-lastRow[i])<.012)?stable+1:1):0
        lastRow=row
        if(stable>=3){
          layout=row;request=false;weak=0;stable=0;previous=[];counts=[]
          return {states:scanOnly?undefined:Array(6).fill('○'),request,saved:true}
        }
      }
      return {states:scanOnly?undefined:states,request}
    }
  }
}

export function targetHz(sa,steps){
  const value=sa*2**(steps/12)
  return sa>=60&&sa<=1600&&value<=1600&&Number.isFinite(value)?value:null
}
export function comparePitch(measured,target){
  if(!target||!measured)return null
  const cents=1200*Math.log2(measured/target)
  const direction=cents<0?'low':'high'
  const close=Math.abs(cents)<=35
  const label=close?'In range':Math.abs(Math.abs(cents)-1200)<=35?'One octave '+direction:Math.abs(cents)>=90?'Check note · too '+direction:'Too '+direction
  return {cents,close,label}
}
