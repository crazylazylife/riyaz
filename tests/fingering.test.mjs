import test from 'node:test'
import assert from 'node:assert/strict'
import {steady,playingFingers,assess,adjust} from '../prototype/fingering.mjs'

const positions=[.37,.44,.51,.615,.695,.786]
const shaft=(x=0,sign=1)=>({pair:[[400+x,160],[400+x+sign*300,160]],r:9})
function hand(start,sign=1){
  const h=Array.from({length:21},()=>[100,100])
  for(const [j,k] of [8,12,16].entries()){
    h[k]=[400+sign*300*positions[start+j],151]
    h[k-1]=[h[k][0],149]
  }
  return h
}
test('filter damps noise, follows large movement and resets across a gap, reversal or seek',()=>{
  const m={}
  steady(shaft(),m,0)
  const p=steady(shaft(6),m,80)
  assert.ok(p.pair[0][0]>400&&p.pair[0][0]<403)
  for(const [time,next] of [[160,shaft(100)],[700,shaft(110)],[20,shaft(120)],[80,shaft(120,-1)]]){
    m.contacts=[4]
    assert.deepEqual(steady(next,m,time),next)
    assert.deepEqual(m.contacts,[])
  }
})
test('three samples for contact, immediate release and independent two-sample lift',()=>{
  for(const sign of [-1,1]){
    const m={},near=hand(0,sign),far=hand(3,sign)
    function sample(t,hands,open=[]){
      const pose=steady(shaft(0,sign),m,t)
      return assess(pose,positions,playingFingers(pose,hands),open,m)
    }
    for(const t of [0,80])assert.equal(sample(t,[far,near]).states.join(''),'??????')
    assert.equal(sample(160,[near,far]).states.join(''),'●●●●●●')
    far[12][1]=115;far[11][1]=126
    assert.equal(sample(240,[near,far]).states.join(''),'●●●●?●')
    const r=sample(320,[far,near])
    assert.equal(r.raised[4],true)
    assert.equal(r.states[4],'?')
    assert.equal(sample(400,[far,near],[false,false,false,false,true]).states[4],'○')
    assert.equal(sample(480,[near]).states.join(''),'●●●???')
    assert.equal(sample(560,[near]).raised[4],null)
  }
})
test('incompatible grip is rejected and raised fingers do not pull the row',()=>{
  const pose=shaft(),near=hand(0),far=hand(3),m={}
  steady(pose,m,0)
  for(const k of [7,8,11,12,15,16])far[k][1]=110
  assert.deepEqual(adjust(positions,playingFingers(pose,[near,far]),m),positions)
  for(const k of [7,8,11,12,15,16])near[k][0]-=60
  assert.equal(playingFingers(pose,[near,far]),null)
})
