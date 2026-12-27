import {after, test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHandler} from '../server.mjs'
import {Logs} from '../src/logs.mjs'
import {services} from '../src/setup.mjs'

const cleanup = []
after(() => cleanup.forEach(f => f()))
const folder = () => { const d = mkdtempSync(join(tmpdir(), 'riyaz-')); cleanup.push(() => rmSync(d, {recursive: true, force: true})); return d }
async function start(open) {
  const data = folder(), dir = join(data, 'logs'), s = services({open, lasting: true, data, logs: dir})
  const server = createServer(createHandler(s))
  await new Promise(r => server.listen(0, '127.0.0.1', r)); cleanup.push(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port
  return {dir, base, send: (body, type = 'application/json') => fetch(base + '/api/tutor/log', {method: 'POST', headers: {'Content-Type': type}, body: typeof body === 'string' ? body : JSON.stringify(body)})}
}
const id = '2026-12-27T21-40-00-abc123'

test('at home a session is logged line by line in its own file', async () => {
  const s = await start(false)
  assert.equal((await (await fetch(s.base + '/api/tutor/usage')).json()).logging, true)
  assert.equal((await s.send({id, lines: ['step 1', 'two\nlines']})).status, 204)
  assert.equal((await s.send({id, lines: ['step 2']})).status, 204)
  assert.equal(readFileSync(join(s.dir, id + '.log'), 'utf8'), 'step 1\ntwo lines\nstep 2\n')
  await fetch(s.base + '/api/tutor/lessons?instrument=violin&secret=1')
  const server = readFileSync(join(s.dir, readdirSync(s.dir).find(f => f.endsWith('-server.log'))), 'utf8')
  assert.match(server, /GET \/api\/tutor\/lessons 400 \d+ms/); assert.ok(!server.includes('secret'))
})
test('a log cannot be written anywhere else, or by another site', async () => {
  const s = await start(false)
  for (const bad of ['../../x', '/tmp/x', '2026-12-27', null]) assert.equal((await s.send({id: bad, lines: ['x']})).status, 400)
  assert.equal((await s.send({id, lines: 'x'})).status, 400)
  assert.equal((await s.send('null')).status, 400)
  assert.equal((await s.send('{')).status, 400)
  assert.equal((await s.send({id, lines: ['x']}, 'text/plain')).status, 415)
})
test('the public link logs nothing, even when a folder is given', async () => {
  const s = await start(true)
  assert.equal((await (await fetch(s.base + '/api/tutor/usage')).json()).logging, undefined)
  assert.equal((await s.send({id, lines: ['x']})).status, 405)
  assert.equal((await fetch(s.base + '/api/tutor/log')).status, 404)
  assert.equal(existsSync(s.dir), false)
})
test('only the latest sessions are kept, and other files are left alone', () => {
  const dir = folder()
  for (let i = 10; i < 60; i++) writeFileSync(join(dir, `2026-12-27T21-40-${i}-abc123.log`), '')
  writeFileSync(join(dir, 'notes.txt'), '')
  new Logs(dir)
  const left = readdirSync(dir)
  assert.equal(left.length, 41); assert.ok(left.includes('notes.txt') && left.includes('2026-12-27T21-40-59-abc123.log') && !left.includes('2026-12-27T21-40-19-abc123.log'))
})
