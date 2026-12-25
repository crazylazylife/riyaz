import {execFileSync} from 'node:child_process'
import {appendFileSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
const git=execFileSync('git',['rev-parse','--path-format=absolute','--git-common-dir'],{encoding:'utf8'}).trim()
const board=resolve(git,'..','PROGRESS.md')
const [owner,state,...message]=process.argv.slice(2)
if(!owner){process.stdout.write(readFileSync(board,'utf8'))}
else{
  if(!['vision','teaching'].includes(owner)||!['active','blocked','review','done'].includes(state)||!message.join('').trim())throw Error('Expected owner, state and public update')
  const stamp=new Date().toLocaleString('en-GB',{timeZone:'Asia/Kolkata',hour12:false})
  appendFileSync(board,'\n- '+stamp+' IST · **'+owner+' / '+state+'** — '+message.join(' ').replace(/[\r\n]/g,' ')+'\n')
  console.log('Appended to '+board)
}
