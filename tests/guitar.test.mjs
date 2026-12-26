import {test} from 'node:test'
import assert from 'node:assert/strict'
import {guitarTracker} from '../prototype/vision.mjs'

const hand=x=>Array.from({length:21},(_,i)=>[x+Math.ceil(i/4)*9,240-(i?45+((i-1)%4)*10:0)])
test('guitar tracks identities through detection reorder, brief loss and reacquisition',()=>{
  const t=guitarTracker()
  const read=(hands,time)=>t.update(hands,800,450,time).hands
  const [a,b]=read([hand(110),hand(600)],0)
  assert.equal(a.role,null)
  assert.deepEqual(a.tips.index,a.points[8])
  assert.deepEqual(a.tips.ring,a.points[16])
  assert.equal(a.points.length,21)
  assert.deepEqual(read([hand(604),hand(106)],90).map(h=>h.id),[a.id,b.id])
  assert.equal(read([hand(610)],160)[0].id,b.id)
  assert.equal(read([hand(120)],240)[0].id,a.id)
  assert.deepEqual(read([],320),[])
  assert.notEqual(read([hand(120)],800)[0].id,a.id)
})
test('headstock direction, single hands, duplicate palms and invalid inputs',()=>{
  for(const side of ['left','right']){
    const t=guitarTracker({headstock:side})
    const read=hands=>t.update(hands,800,450)
    const {hands}=read([hand(100),hand(600)])
    assert.equal(hands[side==='left'?0:1].role,'fretting')
    assert.equal(hands[side==='left'?1:0].role,'picking')
    assert.equal(read([hand(100)]).hands[0].role,null)
    assert.equal(read([hand(100),hand(101)]).status,'ambiguous')
    assert.equal(read([[],Array(21).fill([NaN,0])]).status,'lost')
    assert.equal(read([hand(765)]).hands[0].tips.little,null)
  }
})
test('seek, resize and explicit reset discard prior motion',()=>{
  const t=guitarTracker()
  const id=(w,time)=>t.update([hand(110)],w,400,time).hands[0].id
  const ids=[id(800,80),id(800,0),id(960,80)]
  t.reset();ids.push(id(960,95))
  assert.equal(new Set(ids).size,4)
})
test('second pass maps cropped fingers to the original frame without a face',t=>{
  const draws=[]
  const crop={getContext:()=>({drawImage:(_,x)=>draws.push(x)})}
  const canvas={width:800,height:450,getContext:()=>({getImageData:()=>({width:800,height:450,data:new Uint8Array(800*450*4)})})}
  const document=globalThis.document
  globalThis.document={createElement:()=>crop}
  t.after(()=>{if(document)globalThis.document=document;else delete globalThis.document})
  const model={hands:{detect:source=>{
    const x=source===canvas?100:600
    return {landmarks:[hand(x).map(([u,v])=>({x:(u-(source===canvas?0:336))/source.width,y:v/source.height}))]}
  }}}
  const result=guitarTracker({headstock:'right'}).detect(canvas,model,0)
  assert.deepEqual(draws,[336])
  assert.equal(result.hands[1].role,'fretting')
  assert.deepEqual(result.hands[1].tips.index,hand(600)[8])
})

import {neckTracker} from '../prototype/neck.mjs'
function board(x0,y0,angle,sign,gap){
  const width=960,height=540,g=new Uint8Array(width*height).fill(120)
  const c=Math.cos(angle),s=Math.sin(angle)
  const pos=(u,v)=>[x0-sign*u*c+v*s,y0+u*s+sign*v*c]
  const wires=[]
  let u=0
  for(let i=0;i<12;i++){u+=gap*2**(-i/12);wires.push(u)}
  for(let x=0;x<width;x++)for(let y=0;y<height;y++){
    const along=(x0-x)*sign*c+(y-y0)*s,across=(x-x0)*s+sign*(y-y0)*c
    if(Math.abs(across)>gap*.65)continue
    g[y*width+x]=Math.abs(along)<=3?245:along<0?85:wires.some(t=>Math.abs(t-along)<1.8)?190:40
  }
  const tip=pos(2*gap,0)
  return {frame:{width,height,g},hands:[{size:gap*1.6,tips:{index:tip},points:[tip]}],
    centres:[pos(0,0),...wires.slice(0,5).map(t=>pos(t,0))]}
}
test('nut and five ordered wires follow a moving board on either side, then drop on a cut',()=>{
  for(const sign of [1,-1]){
    const t=neckTracker()
    for(const [i,[x,y,angle,gap]] of [[780,185,.15,62],[774,190,.16,62],[690,310,-.2,51]].entries()){
      const {frame,hands,centres}=board(sign>0?x:960-x,y,angle,sign,gap)
      const pose=t.update(frame,hands,i*95)
      assert.ok(pose)
      assert.equal(pose.headstock,sign>0?'right':'left')
      assert.deepEqual(pose.frets.map(f=>f.number),[1,2,3,4,5])
      for(const [j,[a,b]] of [pose.nut,...pose.frets.map(f=>f.line)].entries()){
        const [x,y]=centres[j]
        assert.ok(Math.hypot((a[0]+b[0])/2-x,(a[1]+b[1])/2-y)<8)
      }
      if(i===2){
        frame.g.fill(120)
        assert.equal(t.update(frame,hands,300),null)
      }
    }
  }
})
