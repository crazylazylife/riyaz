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

import {practice,scanRow,comparePitch,targetHz} from '../prototype/practice.mjs'
import {classify} from '../prototype/tracker.mjs'
test('a lifted fingertip wins over joint overlap and little finger contact',()=>{
  const [f,,holes]=scene()
  f.g.fill(160)
  const [x,y]=holes[0]
  const hand=Array.from({length:21},()=>[10,10])
  hand[7]=[x,y]; hand[8]=[x,y-16]; hand[20]=[x,y]
  assert.notEqual(classify(f,holes,[hand])[0],'●')
})
test('learn actual positions from an exposed row, ask only after uncertainty, clear contact on lift',()=>{
  const [f,obs]=scene(),pose=automatic(f,obs),s=practice()
  assert.equal(scanRow(f,pose)?.length,6)
  const weak={...pose,visible:Array(6).fill(false),states:Array(6).fill('?')}
  for(let i=0;i<9;i++)assert.equal(s.update(f,weak,i*90).request,false)
  assert.equal(s.update(f,weak,810).request,true)
  for(const t of [900,990,1080])s.update(f,pose,t)
  assert.equal(s.layout?.length,6)
  const down={...weak,states:Array(6).fill('●')}
  for(const t of [1200,1300])assert.equal(s.update(f,down,t).states[0],'?')
  assert.equal(s.update(f,down,1400).states[0],'●')
  assert.equal(s.update(f,pose,1500).states[0],'○')
})
test('compare to chosen target rather than nearest note, with explicit octave',()=>{
  assert.equal(targetHz(0,2),null)
  const re=targetHz(261.63,2)
  assert.equal(re.toFixed(2),'293.67')
  assert.equal(comparePitch(261.63,re).close,false)
  assert.equal(comparePitch(290,re).close,true)
  assert.equal(comparePitch(305,re).close,false)
  assert.equal(comparePitch(re*2,re).label,'One octave high')
  assert.equal(comparePitch(0,re),null)
})
test('prompt can scan with fingertips out of view without carrying contact estimates',()=>{
  const [f,obs]=scene(),s=practice(),pose=automatic(f,obs)
  const blank={...f,g:new Uint8Array(f.g.length).fill(155)}
  for(let i=0;i<10;i++)s.update(blank,{...pose,visible:Array(6).fill(false),states:Array(6).fill('?')},i*100)
  assert.equal(s.update(f,{},1000).states,undefined)
  s.update(f,{},1100)
  assert.equal(s.update(f,{},1200).saved,true)
  assert.equal(s.layout.length,6)
})

import {mergeFar} from '../prototype/vision.mjs'
test('second pass adds or replaces only the far wrist in either direction',()=>{
  for(const sign of [-1,1]){
    const point=(u,v)=>[400+sign*u,200+v]
    const pair=[point(0,0),point(300,0)]
    const hand=u=>Array.from({length:21},(_,i)=>point(u,i===0?60:0))
    const near=hand(100),far=hand(225),old=hand(234)
    assert.deepEqual(mergeFar([near],pair,[near,far]),[near,far])
    assert.deepEqual(mergeFar([old,near],pair,[far]),[near,far])
    const original=[near]
    for(const candidates of [[],[near],[old,far],[[]],[far.map(([x,y])=>[x,y+150])]]){
      assert.equal(mergeFar(original,pair,candidates),original)
    }
    assert.equal(mergeFar(original,pair,[hand(168)]),original)
  }
})
test('shaft follows the tube through occlusion with an offset mouth landmark',()=>{
  for(const sign of [-1,1]){
    const [frame,obs]=scene(sign,.32)
    obs.mouth[1]+=13
    for(let u=102;u<230;u++)for(let y=175;y<275;y++)frame.g[y*frame.width+400+sign*u]=130
    const {pair:[a,b]}=automatic(frame,obs)
    for(const u of [105,225]){
      const y=a[1]+sign*u*(b[1]-a[1])/(b[0]-a[0])
      assert.ok(Math.abs(y-(170+.32*u))<4)
    }
  }
})

import {calibration,placement} from '../prototype/placement.mjs'
test('lower lip check uses the tube edge even with a biased coarse mouth point',()=>{
  const points=[[400,140],[400,146],[400,148],[400,155]]
  for(const sign of [-1,1])for(const bias of [-20,0,20]){
    const obs={size:150,mouth:[400,150+bias]}
    const at=y=>({pair:[[400,y],[400+sign*300,y]],r:10})
    assert.equal(placement(obs,at(165),points),true)
    assert.equal(placement(obs,at(146),points),'lipsDown')
    assert.equal(placement(obs,at(182),points),'lipsUp')
    assert.equal(placement(obs,at(165),null),null)
    assert.equal(placement(obs,{...at(165),tips:Array(6).fill(null)},points),null)
  }
})
test('tutorial requests a roll only for persistent ambiguity and remembers the confirmed layout',()=>{
  const [frame,obs]=scene(),pose=automatic(frame,obs)
  const blank={...frame,g:new Uint8Array(frame.g.length).fill(140)}
  const weak={...pose,visible:Array(6).fill(false),states:Array(6).fill('?'),raised:Array(6).fill(null)}
  for(const enabled of [true,false]){
    const scan=calibration()
    for(let i=0;i<9;i++)assert.ok(!scan.update(blank,obs,weak,i*100,enabled).request)
    assert.equal(scan.update(blank,obs,weak,900,enabled).request,enabled)
    for(let t=1100;t<=1300;t+=100)scan.update(frame,obs,pose,t,enabled)
    assert.equal(!!scan.layout,enabled)
    for(let t=1400;t<4000;t+=100)assert.ok(!scan.update(blank,obs,weak,t,enabled).request)
  }
  const scan=calibration()
  for(let t=0;t<3000;t+=100)assert.ok(!scan.update(blank,obs,{...weak,raised:Array(6).fill(true)},t,true).request)
  for(let t=3000;t<=3200;t+=100)scan.update(frame,obs,pose,t,true)
  assert.equal(scan.layout.length,6)
})
