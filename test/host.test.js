import assert from 'node:assert/strict'
import test from 'node:test'
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol'
import { WorkspaceImproveService } from '../index.js'
import { TYPERT } from '../typert.js'

test('Host prototype carries exactly two direct Remote markers after import', () => {
  const markers = remoteMethods(Object.create(WorkspaceImproveService.prototype))
  assert.deepEqual(markers.map(marker => marker.method), ['getState', 'setSessionDeferred'])
  for (const marker of markers) assert.deepEqual(marker.invocation, { kind: 'direct' })
})

test('Typert artifact has loader metadata and executable strict codecs', () => {
  assert.equal(TYPERT.package, 'dsh-workspace-improve')
  assert.equal(TYPERT.face, 'host')
  assert.deepEqual(TYPERT.schemas, [])
  assert.ok(Array.isArray(TYPERT.model.services[0].types))
  const descriptors = TYPERT.invocations
  assert.equal(descriptors.length, 2)
  const setDeferred = descriptors.find(descriptor => descriptor.method === 'setSessionDeferred')
  assert.ok(setDeferred)
  for (const parameter of setDeferred.parameters) {
    assert.equal(parameter.codec.mode, 'strict')
    assert.equal(parameter.strictCodec.mode, 'strict')
    assert.equal(typeof parameter.strictCodec.create, 'function')
  }
  assert.deepEqual(setDeferred.input({ strict: true }).create().parse({ sessionId: 's1', deferred: true }), {
    sessionId: 's1', deferred: true,
  })
  assert.throws(() => setDeferred.input({ strict: true }).create().parse({ sessionId: 's1', deferred: 'yes' }))
  assert.deepEqual(setDeferred.result.create().parse({ version: 2, deferredSessionIds: ['s1'] }), {
    version: 2, deferredSessionIds: ['s1'],
  })
  assert.throws(() => setDeferred.result.create().parse({ version: 1, deferredSessionIds: [] }))
})
