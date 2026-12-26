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
  const canvas={width:800,height:450}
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
