import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import Ajv from 'ajv'
import {coach} from '../app/coach.mjs'
const read=name=>JSON.parse(readFileSync(new URL('../contracts/v1/'+name+'.json',import.meta.url)))
const valid=new Ajv({strict:false}).compile(read('schema'))
const examples=read('examples')
test('v1 accepts all examples and rejects unsafe or inconsistent payloads',()=>{
  for(const message of Object.values(examples))assert.ok(valid(message),JSON.stringify(valid.errors))
  const {flute,guitar}=examples
  for(const bad of [{...flute,version:2},{...flute,video:'secret'},{...guitar,target:flute.target},
    {...flute,observation:{...flute.observation,visionVerified:true}}])assert.equal(valid(bad),false)
})
test('coach rejects stale, unsupported and external responses',async()=>{
  const {flute,cue}=examples
  const mock=changes=>coach(flute,undefined,async(path,opts)=>{
    assert.equal(path,'/api/v1/coach');assert.deepEqual(JSON.parse(opts.body),flute)
    return {ok:true,json:async()=>({...cue,...changes})}
  })
  assert.deepEqual(await mock({}),cue)
  for(const changes of [{attemptId:'old'},{action:'advance'},{speechUrl:'https://example.com'}])await assert.rejects(mock(changes))
})
