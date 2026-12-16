import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHubSessionMonitor } from '../app/utils/hub-session-monitor.ts'

const unauthorized = { response: { status: 401 } }

test('login, failed login and explicit logout do not enter session recovery', async () => {
  let calls = 0
  const monitor = createHubSessionMonitor(async () => { calls++; throw unauthorized })
  assert.equal(await monitor.check(), false)
  assert.equal(await monitor.confirmExpiry(unauthorized), false)
  monitor.setAccount('qa@example.test')
  monitor.setAccount('')
  assert.equal(await monitor.check(), false)
  assert.equal(calls, 0)
})

test('an upstream 401 requires an authoritative session 401; outages are not expiry', async () => {
  let calls = 0
  let failure: unknown
  const monitor = createHubSessionMonitor(async () => { calls++; if (failure) throw failure })
  monitor.setAccount('qa@example.test')
  assert.equal(await monitor.confirmExpiry({ status: 503 }), false)
  assert.equal(calls, 0)
  assert.equal(await monitor.confirmExpiry({ statusCode: 401 }), false)
  assert.equal(calls, 1)
  for (failure of [new Error('offline'), { name: 'TimeoutError' }, { statusCode: 403 }, { status: 503 }]) {
    assert.equal(await monitor.confirmExpiry(unauthorized), false)
    assert.equal(monitor.expired.value, false)
  }
  failure = { statusCode: 401 }
  assert.equal(await monitor.check(), true)
  assert.equal(monitor.expired.value, true)
})

test('focus, reminders and downloads share one probe and stop polling once expired', async () => {
  let calls = 0
  const monitor = createHubSessionMonitor(async () => { calls++; throw unauthorized })
  monitor.setAccount('qa@example.test')
  assert.deepEqual(await Promise.all([monitor.check(), monitor.confirmExpiry(unauthorized), monitor.confirmExpiry({ status: 401 })]), [true, true, true])
  assert.equal(await monitor.check(), true)
  assert.equal(calls, 1)
  monitor.setAccount('')
  assert.equal(monitor.expired.value, false)
})

test('a late rejection cannot expire a later login, even for the same account', async () => {
  const old = Promise.withResolvers<void>()
  const current = Promise.withResolvers<void>()
  let calls = 0
  const monitor = createHubSessionMonitor(() => ++calls === 1 ? old.promise : current.promise)
  monitor.setAccount('qa@example.test')
  const stale = monitor.check()
  monitor.setAccount('')
  monitor.setAccount('qa@example.test')
  const active = monitor.check()
  old.reject(unauthorized)
  assert.equal(await stale, false)
  assert.equal(monitor.expired.value, false)
  assert.equal(monitor.check(), active)
  current.resolve()
  assert.equal(await active, false)
  assert.equal(calls, 2)
})
