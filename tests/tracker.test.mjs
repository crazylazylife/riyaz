import {test} from 'node:test'
import assert from 'node:assert/strict'
import {calibrate,project,classify,dist} from '../prototype/tracker.mjs'
import {track} from '../prototype/vision.mjs'
import {frame} from '../prototype/frame.mjs'
const ref=[[50,100],[350,100]]
const holes=[90,130,170,230,270,310].map(x=>[x,100])
function scene(pair){
  const g=new Uint8Array(400*220).fill(170)
  for(let i=0;i<g.length;i++){
    const [x,y]=project([i%400,Math.floor(i/400)],pair,ref)
    if(Math.abs(y-100)<12)g[i]=Math.abs(x-50)<6||Math.abs(x-350)<4?10:225
  }
  return {g,width:400,height:220}
}
test('bands keep the six positions aligned through motion and reject a cut',()=>{
  const follow=calibrate(scene(ref),ref.concat(holes))
  for(const pair of [ref,[[68,110],[368,110]],[[58,98],[337,125]],[[48,83],[321,121]]]){
    const pose=follow(scene(pair));assert.ok(pose)
    pose.holes.forEach((p,i)=>assert.ok(dist(p,project(holes[i],ref,pair))<3))
  }
  assert.equal(follow({...scene(ref),g:new Uint8Array(88000)}),null)
})
test('no face or flute lowered yields no inferred coverage',()=>{
  const f=scene(ref),follow=calibrate(f,ref.concat(holes))
  for(const mouth of [null,[10,10]])assert.equal(track(f,{mouth,hands:[],size:60},follow).states,undefined)
})
test('known contact, open aperture, unknowns and local frame format',()=>{
  const f=scene(ref),hand=Array.from({length:21},(_,i)=>[i,0])
  hand[7]=[90,85];hand[8]=[90,100]
  for(let x=-5;x<=5;x++)for(let y=-5;y<=5;y++)f.g[(100+y)*400+130+x]=0
  const states=classify(f,holes,[hand])
  assert.deepEqual(frame(15,0,{hands:[hand]},{states}),{version:1,type:'frame',timeMs:15,pitchHz:null,tracking:'partial',holes:'10????',hands:1})
})
test('a raised index over the slot indicates open, support finger alone does not',()=>{
  const hand=Array.from({length:21},(_,i)=>[i,0])
  hand[7]=[90,56];hand[8]=[90,65];hand[19]=[130,55];hand[20]=[130,66]
  assert.deepEqual(classify(scene(ref),holes,[hand]),['○','?','?','?','?','?'])
})
