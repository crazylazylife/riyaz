import test from 'node:test'
import assert from 'node:assert/strict'
import {automatic} from '../prototype/auto.mjs'
function scene(direction=1,tilt=.15){
  const width=800,height=400,g=new Uint8Array(width*height).fill(45)
  const mouth=[400,170],size=140
  for(let u=-40;u<=315;u++)for(let d=-9;d<=9;d++)
    g[(170+Math.round(u*tilt)+d)*width+400+u*direction]=195
  const truth=[115,138,159,192,218,247].map(u=>[400+u*direction,Math.round(170+u*tilt)-4])
  for(const [px,py] of truth)for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++)
    if(x*x+y*y<=9)g[(py+y)*width+px+x]=20
  const hands=[0,3].map(start=>Array.from({length:21},(_,i)=>{
    const [x,y]=truth[start+Math.max(0,Math.min(2,Math.floor((i-5)/4)))]
    return [x,y-8]
  }))
  return [{width,height,g},{mouth,size,hands},truth]
}
test('finds six exposed apertures from scratch on a controlled moving shaft',()=>{
  for(const [direction,angle] of [[1,.15],[-1,.25],[1,.05]]){
    const [frame,obs,truth]=scene(direction,angle)
    const result=automatic(frame,obs)
    assert.ok(result.auto)
    assert.equal(result.visible.filter(Boolean).length,6)
    result.holes.forEach(([x,y],i)=>assert.ok(Math.hypot(x-truth[i][0],y-truth[i][1])<5))
  }
})
test('no pose on blank images, absent face or absent hands',()=>{
  const [frame,obs]=scene()
  for(const o of [{...obs,mouth:null},{...obs,hands:[]}] )assert.ok(!automatic(frame,o).holes)
  frame.g.fill(140)
  assert.ok(!automatic(frame,obs).holes)
})
