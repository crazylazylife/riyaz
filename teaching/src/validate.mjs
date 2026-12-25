import {readFileSync} from 'node:fs'
import Ajv from 'ajv'
import {VOICES} from './voices.mjs'

const schema = JSON.parse(readFileSync(new URL('../../contracts/v1/schema.json', import.meta.url)))
// Same contract with more languages, for this module's own page. v1 stays exactly as published.
const wide = structuredClone(schema)
wide.definitions.attempt.properties.locale.enum = Object.keys(VOICES)

const compile = (s, name) => new Ajv({strict: false}).addSchema(s, name).compile({$ref: name + '#/definitions/attempt'})
export const validAttempt = compile(schema, 'v1')
export const validTutorAttempt = compile(wide, 'tutor')
export const validCue = new Ajv({strict: false}).addSchema(schema, 'v1').compile({$ref: 'v1#/definitions/cue'})
