import {createHash} from 'node:crypto'
import {readFile, stat} from 'node:fs/promises'
import {promisify} from 'node:util'
import {brotliCompress, constants, gzip} from 'node:zlib'

const packs = {
  br: d => promisify(brotliCompress)(d, {params: {[constants.BROTLI_PARAM_QUALITY]: 6, [constants.BROTLI_PARAM_SIZE_HINT]: d.length}}),
  gzip: d => promisify(gzip)(d, {level: 6})
}
const DENSE = /\.(jpg|webp|woff2)$/ // packed already
const kept = new Map() // path → one promise per encoding, so a large file is packed once however many ask for it

export function encodingFor(header = '') {
  const offered = header.split(',').map(e => e.trim().split(/;\s*q=/)).filter(([, q]) => q === undefined || Number(q) > 0).map(([e]) => e)
  return ['br', 'gzip'].find(e => offered.includes(e)) || null
}
// {status, headers, data}. lasting: files that only change with a new dependency or model.
export async function fileReply(file, {accept, match, lasting = false}) {
  const {size, mtimeMs, ino} = await stat(file), version = `${size}-${mtimeMs}-${ino}`
  let entry = kept.get(file)
  if (entry?.version !== version) kept.set(file, entry = {version, etag: createHash('sha256').update(await readFile(file)).digest('hex').slice(0, 24)})
  const encoding = DENSE.test(file) || size < 1024 ? null : encodingFor(accept), etag = `"${entry.etag}${encoding ? '-' + encoding : ''}"`
  const headers = {ETag: etag, 'Cache-Control': lasting ? 'public, max-age=604800' : 'no-cache', Vary: 'Accept-Encoding'}
  if ((match || '').split(/,\s*/).some(m => m.replace(/^W\//, '') === etag)) return {status: 304, headers}
  if (!encoding) return {status: 200, headers, data: await readFile(file)}
  entry[encoding] ??= readFile(file).then(packs[encoding]).catch(e => { delete entry[encoding]; throw e })
  return {status: 200, headers: {...headers, 'Content-Encoding': encoding}, data: await entry[encoding]}
}
