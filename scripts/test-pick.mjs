/**
 * Unit tests for choosing among the many catalog entries for one model.
 *
 * Run with `node --experimental-strip-types --test scripts/test-pick.mjs`.
 *
 * Every provider that carries a model publishes its own limits, and they
 * disagree. Two failures came out of this: an entry whose output cap equals its
 * context window (impossible — no room left for input) could win on a tie, and
 * among equally-detailed entries the choice fell to whichever provider sorted
 * first rather than to the value most providers agree on.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { matchModel } from '../src/match.ts'

/** Build a catalog from [provider, id, context, output] rows. */
function catalogOf(rows) {
  const byId = new Map()
  const byFolded = new Map()
  for (const [provider, id, context, output] of rows) {
    const model = { id }
    if (context !== undefined || output !== undefined) {
      model.limit = {}
      if (context !== undefined) model.limit.context = context
      if (output !== undefined) model.limit.output = output
    }
    const entry = { provider, id, model }
    for (const [map, key] of [[byId, id], [byFolded, id.toLowerCase()]]) {
      const list = map.get(key)
      if (list === undefined) map.set(key, [entry])
      else list.push(entry)
    }
  }
  return { fetchedAt: 0, modelCount: rows.length, byId, byFolded }
}

/** The chosen provider and its limits for one id. */
function pick(catalog, id) {
  const hit = matchModel(catalog, id)
  assert.notEqual(hit, undefined, `${id} should match`)
  const entry = catalog.byId.get(hit.modelId).find(x => x.provider === hit.provider)
  return { provider: hit.provider, ...entry.model.limit }
}

test('an output cap equal to the context window is never chosen', () => {
  // abliteratedllm published 1048576/1048576 for deepseek-v4.1-flash-1017 and
  // sorted first among equal entries, so it won and wrote a nonsense cap.
  const catalog = catalogOf([
    ['abliteratedllm', 'm-1017', 1048576, 1048576],
    ['cortecs', 'm-1017', 1048576, 384000],
    ['wally', 'm-1017', 1048576, 65536],
  ])
  const got = pick(catalog, 'm-1017')
  assert.ok(got.output < got.context, `output ${got.output} must leave room in ${got.context}`)
})

test('the most common output cap wins over an alphabetical accident', () => {
  const catalog = catalogOf([
    ['aaa-first', 'm', 1000000, 65536],
    ['bbb-second', 'm', 1000000, 384000],
    ['ccc-third', 'm', 1000000, 384000],
    ['ddd-fourth', 'm', 1000000, 384000],
  ])
  assert.equal(pick(catalog, 'm').output, 384000)
})

test('the most common context wins too', () => {
  const catalog = catalogOf([
    ['aaa', 'm', 256000, 32768],
    ['bbb', 'm', 1000000, 384000],
    ['ccc', 'm', 1000000, 384000],
  ])
  assert.equal(pick(catalog, 'm').context, 1000000)
})

test('a first-party entry still beats the group consensus', () => {
  // The vendor's own numbers are authoritative even when resellers disagree:
  // consensus is +3 at most, first-party is +5.
  const catalog = catalogOf([
    ['aaa-reseller', 'gpt-x', 128000, 16384],
    ['bbb-reseller', 'gpt-x', 128000, 16384],
    ['ccc-reseller', 'gpt-x', 128000, 16384],
    ['openai', 'gpt-x', 200000, 100000],
  ])
  const got = pick(catalog, 'gpt-x')
  assert.equal(got.provider, 'openai')
  assert.equal(got.output, 100000)
})

test('when every entry is implausible, one is still returned', () => {
  // Returning nothing would leave the model unmatched; a doubtful number the
  // user can correct in the table is better.
  const catalog = catalogOf([
    ['aaa', 'm', 1048576, 1048576],
    ['bbb', 'm', 1048576, 1048576],
  ])
  const got = pick(catalog, 'm')
  assert.equal(got.context, 1048576)
})

test('an entry with no limits is not dropped by the plausibility filter', () => {
  const catalog = catalogOf([
    ['aaa', 'm', undefined, undefined],
    ['bbb', 'm', 1000000, 384000],
  ])
  const got = pick(catalog, 'm')
  assert.equal(got.output, 384000)
})

test('a first-party entry under a size-tagged name is rescued', () => {
  // The gateway says nemotron-3.5-super-vl; only resellers use that exact
  // name. NVIDIA's own entry carries -120b-a12b, so an exact-only match never
  // sees it and would settle for a reseller's guess.
  const catalog = catalogOf([
    ['concentrate', 'nemotron-3.5-super-vl', 262144, 8192],
    ['cortecs', 'nemotron-3.5-super-vl', 1000000, 500000],
    ['nvidia', 'nvidia/nemotron-3.5-super-vl-120b-a12b', 1048576, 8192],
  ])
  const got = pick(catalog, 'free/cline/cline-free/nemotron-3.5-super-vl')
  assert.equal(got.provider, 'nvidia')
  assert.equal(got.context, 1048576)
  assert.equal(got.output, 8192)
})

test('the rescue does not fire for a short key', () => {
  // `gpt-4` must not be rescued into `gpt-4o`; the length guard stops it.
  const catalog = catalogOf([
    ['aaa', 'gpt-4', 8192, 4096],
    ['openai', 'gpt-4o', 128000, 16384],
  ])
  const got = pick(catalog, 'gpt-4')
  assert.equal(got.context, 8192)
})

test('a tie between two values takes the smaller one', () => {
  // Two plausible values, no majority: choose the conservative (smaller) so a
  // limit is never overstated.
  const catalog = catalogOf([
    ['aaa', 'm', 262144, 8192],
    ['bbb', 'm', 1000000, 500000],
  ])
  const got = pick(catalog, 'm')
  assert.equal(got.context, 262144)
  assert.equal(got.output, 8192)
})
