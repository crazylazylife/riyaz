// Local replay results only. Pass the five JSON paths in the order below.
// For each zero-based sample use {i,r:[baselineResult,currentResult]}.
// Baseline lifted is the array of indices emitted by the old lift loop.
import {readFileSync} from 'node:fs'
import {dist} from '../prototype/tracker.mjs'

// Visual checks on holes 4,5,6 from the mouth. D = down, U = up, ? = skip.
// These are development observations of fingertips, not labels of sealed holes.
const checks=[
  ['LwA0CWgVzjY',150,{53:'UUU',60:'UUU',87:'DDD',100:'DDD',122:'DUU',130:'DUU'}],
  ['P2MBTF3LPmM',90,{9:'DDD',22:'DDD',38:'DUU',48:'UUU',63:'UU?',70:'UUU'}],
  ['w1M587oARx0',90,{12:'DUU',24:'UUU',46:'DUU',60:'DDD',69:'D??',80:'UUU'}],
  ['ma2yfC9vXfk',90,{5:'??D',12:'DD?',30:'DDD',40:'UU?',55:'DDU',72:'DDD'}],
  ['mQ9ch7ptMHM',90,{}]
]
const files=process.argv.slice(2)
if(files.length!==checks.length)throw Error('Supply seated, divine, sargam, alankar and demonstration JSON paths')
for(const version of [0,1]){
  let movement=0,steps=0
  const hits={U:0,D:0},totals={U:0,D:0}
  for(const [index,[id,count,labels]] of checks.entries()){
    const data=JSON.parse(readFileSync(files[index],'utf8'))
    if(data.length!==count||data.some((row,i)=>row.i!==i))throw Error('Incomplete replay '+id)
    let prior,travel=0,n=0,known=0
    for(const {i,r} of data){
      const result=r[version]
      const {holes,states}=result
      if(holes&&prior)holes.forEach((p,j)=>{travel+=dist(p,prior[j]);n++})
      prior=holes
      known+=states?.filter(s=>s!=='?').length??0
      if(!labels[i])continue
      for(const [j,label] of [...labels[i]].entries()){
        if(label==='?')continue
        totals[label]++
        const slot=j+3
        const up=version?result.raised?.[slot]:result.lifted?.includes(slot)&&!result.visible[slot]
        if(label==='U'?up:states?.[slot]==='●')hits[label]++
      }
    }
    if(Object.keys(labels).length){movement+=travel;steps+=n}
    console.log(id,{meanStepPx:travel/n,known})
  }
  console.log(version?'After':'Before',{hits,totals,meanPlayingStepPx:movement/steps})
}
