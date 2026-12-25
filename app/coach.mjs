// One network request per completed attempt. Only a matching response can affect the lesson.
export async function coach(attempt, signal, send=fetch) {
  const response=await send('/api/v1/coach',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(attempt),signal
  })
  if(!response.ok)throw Error('Coach unavailable: '+response.status)
  const cue=await response.json()
  if(cue.version!==1 || cue.type!=='cue'||cue.attemptId!==attempt.attemptId||
    !attempt.allowedActions.includes(cue.action)||typeof cue.text!=='string'||!cue.text.trim()||cue.text.length>320||
    !['mock','sarvam','fallback'].includes(cue.source)||
    !(cue.speechUrl===null||/^\/api\/v1\/speech\/[a-zA-Z0-9_-]+$/.test(cue.speechUrl)))throw Error('Unexpected coach response')
  return cue
}
