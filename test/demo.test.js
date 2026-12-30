import test from 'node:test'
import assert from 'node:assert/strict'
import { request } from '../public/client.js'
import { hour, minute, status } from '../public/parking.js'

function storage() {
  const data = new Map()
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  }
}

test('presentation profiles share listings and retain bookings between page loads', async () => {
  globalThis.localStorage = storage()
  globalThis.sessionStorage = storage()
  globalThis.fetch = async () => Response.json({ demo: true })
  const initial = await request()
  assert.equal(initial.user.role, 'driver')
  assert.equal(initial.lots.length, 5)
  await request({ action: 'switch', id: 'h1' })
  const { lots } = await request({
    action: 'list', name: 'Campus Garage', address: 'Bhilai', lat: 21, lng: 81,
    capacity: 6, vehicle: 'Car', open: 0, close: 24, rate: 30
  })
  const lot = lots[0].id
  const start = minute(Date.now())
  const book = { action: 'book', lot, bay: 1, start, end: start + hour * 2, vehicle: 'Car' }
  await request({ action: 'switch', id: 'd1' })
  const { tickets } = await request(book)
  const { request: reload } = await import('../public/client.js?reload')
  assert.deepEqual((await reload()).tickets, tickets)
  const { code, id, amount } = tickets[0]
  assert.equal(amount, 60)
  const other = await request({ action: 'switch', id: 'd2' })
  assert.equal(other.tickets.length, 0)
  assert.ok(other.blocks.some(b => b.lot === lot && b.bay === 1))
  await assert.rejects(request(book), { status: 409 })
  await request({ action: 'switch', id: 'h1' })
  await request({ action: 'enter', booking: id, code })
  const after = await request({ action: 'exit', booking: id })
  assert.equal(status(after.tickets[0], Date.now()), 'Completed')
  assert.equal(after.blocks.some(b => b.lot === lot), false)
  assert.equal((await request({ action: 'reset' })).lots.length, 5)
})
