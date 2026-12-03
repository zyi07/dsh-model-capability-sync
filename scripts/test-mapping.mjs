/**
 * Unit tests for turning a catalog entry into writable capability fields.
 *
 * Run with `node --experimental-strip-types --test scripts/test-mapping.mjs`.
 *
 * The guard under test: a provider sometimes reports total tokens in the
 * output field, so `output === context`. That cannot be a real output cap, and
 * writing it would let a single reply consume the whole window.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { capabilitiesOf } from '../src/mapping.ts'

/** One catalog entry with the given limits and modalities. */
function entry(context, output, input = ['text']) {
  const limit = {}
  if (context !== undefined) limit.context = context
  if (output !== undefined) limit.output = output
  return { provider: 'p', id: 'm', model: { id: 'm', limit, modalities: { input } } }
}

test('ordinary limits are written through', () => {
  const f = capabilitiesOf(entry(1000000, 384000))
  assert.equal(f.contextWindow, 1000000)
  assert.equal(f.maxTokens, 384000)
})

test('an output cap equal to the window is not written', () => {
  const f = capabilitiesOf(entry(262144, 262144))
  assert.equal(f.contextWindow, 262144)
  assert.equal(f.maxTokens, undefined)
})

test('an output cap larger than the window is not written', () => {
  const f = capabilitiesOf(entry(100000, 200000))
  assert.equal(f.contextWindow, 100000)
  assert.equal(f.maxTokens, undefined)
})

test('an output cap survives when no context is given', () => {
  // Without a context there is nothing to contradict, so the value stands.
  const f = capabilitiesOf(entry(undefined, 384000))
  assert.equal(f.maxTokens, 384000)
  assert.equal(f.contextWindow, undefined)
})

test('image support is read from the modality list', () => {
  assert.deepEqual(capabilitiesOf(entry(1000, 100, ['text', 'image'])).input, ['text', 'image'])
  assert.deepEqual(capabilitiesOf(entry(1000, 100, ['text'])).input, ['text'])
})
