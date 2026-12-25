export function frame(timeMs,hz,obs,result){
  const holes=(result?.states||Array(6).fill('?')).map(s=>s==='●'?'1':s==='○'?'0':'?').join('')
  return {version:1,type:'frame',timeMs:Math.max(0,Math.round(timeMs)),
    pitchHz:hz>0?Number(hz.toFixed(2)):null,holes,
    tracking:!obs?'unavailable':!result?.states?'lost':holes.includes('?')?'partial':'tracked',
    hands:obs?.hands.length||0}
}
