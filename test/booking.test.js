import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, view, status, hour, minute, distance, occupied, openFor } from '../public/parking.js'
import api, { change } from '../api/parking.js'
import { plan, dashboard, receipt, filters } from '../public/ui.js'

const host = { id: 'h', role: 'host' }
const driver = { id: 'd', role: 'driver' }
const other = { id: 'other', role: 'driver' }
const start = Date.parse('2027-01-01T09:00:00+05:30')
const listing = {
  action: 'list', name: '<Garage>', address: 'Bhilai', capacity: 6, vehicle: 'Car',
  lat: 21, lng: 81, open: 0, close: 24, rate: 31
}
function setup() {
  const state = { lots: [], bookings: [] }
  const send = (user, command, now = start) => apply(state, user, command, now)
  send(host, listing)
  const lot = state.lots[0]
  const book = { action: 'book', vehicle: 'Car', lot: lot.id, bay: 1, start, end: start + hour }
  return { state, send, lot, book }
}

test('only owners can create valid spaces', () => {
  const { send } = setup()
  assert.throws(() => send(driver, listing), { status: 403 })
  for (const bad of [{ lat: NaN }, { rate: -1 }, { capacity: 0 }, { close: 0 }, { name: '  ' }]) {
    assert.throws(() => send(host, { ...listing, ...bad }))
  }
})

test('slot, vehicle, duration and dates are validated', () => {
  const { send, book } = setup()
  for (const bad of [{ bay: 7 }, { bay: 0 }, { vehicle: 'Bike' }, { end: start },
    { end: start + 13 * hour }, { end: start + 40 }, { start: start - hour }]) {
    assert.throws(() => send(driver, { ...book, ...bad }))
  }
  assert.throws(() => send(host, book), { status: 403 })
})

test('overlapping intervals conflict but adjacent intervals and other bays work', () => {
  const { send, book, state } = setup()
  send(driver, book)
  assert.throws(() => send(other, { ...book, start: start + hour / 2 }), { status: 409 })
  send(other, { ...book, start: book.end, end: book.end + hour })
  send(other, { ...book, bay: 2 })
  assert.equal(state.bookings.length, 3)
})

test('the server prices partial hours and redacts codes', () => {
  const { send, book, state } = setup()
  send(driver, { ...book, amount: 1, end: start + hour / 2 })
  assert.equal(state.bookings[0].amount, 16)
  assert.match(view(state, driver, start).tickets[0].code, /^[0-9A-F]{10}$/)
  assert.equal(view(state, host, start).tickets[0].code, undefined)
  assert.equal(view(state, other, start).tickets.length, 0)
  assert.equal(view(state, null, start).blocks[0].code, undefined)
})

test('owner and ticket code must match, exit frees the bay immediately', () => {
  const { send, book, state } = setup()
  send(driver, book)
  const b = state.bookings[0]
  const entry = { action: 'enter', booking: b.id, code: b.code }
  assert.throws(() => send({ ...host, id: 'wrong' }, entry), { status: 403 })
  assert.throws(() => send(host, { ...entry, code: 'wrong' }))
  assert.throws(() => send(host, entry, start - 1))
  send(host, entry)
  assert.equal(status(b, start), 'Parked')
  assert.throws(() => send(host, entry))
  assert.throws(() => send(driver, { action: 'cancel', booking: b.id }))
  send(host, { action: 'exit', booking: b.id }, start + 1000)
  assert.equal(status(b, start + 1000), 'Completed')
  send(other, book, start + 2000)
})

test('only the booking driver can cancel', () => {
  const { send, book, state } = setup()
  send(driver, book)
  const command = { action: 'cancel', booking: state.bookings[0].id }
  assert.throws(() => send(other, command))
  send(driver, command)
  send(other, book)
})

test('pausing preserves existing tickets and blocks new reservations', () => {
  const { send, book, state, lot } = setup()
  send(driver, book)
  send(host, { action: 'toggle', lot: lot.id, active: false })
  assert.equal(view(state, driver, start).lots.length, 1)
  assert.equal(view(state, other, start).lots.length, 0)
  assert.throws(() => send(other, { ...book, bay: 2 }))
})

test('no-show expires and a checked-in stay completes at its end', () => {
  const { send, book, state } = setup()
  send(driver, book)
  const b = state.bookings[0]
  assert.equal(status(b, book.end), 'Expired')
  assert.equal(view(state, driver, book.end).blocks.length, 0)
  send(host, { action: 'enter', booking: b.id, code: b.code })
  assert.equal(status(b, book.end), 'Completed')
  assert.equal(occupied([b], book.lot, book.end, book.end + hour).size, 0)
})

test('opening times use India time and a 24 hour lot permits overnight stays', () => {
  assert.ok(openFor({ open: 9, close: 10 }, start, start + hour))
  assert.ok(!openFor({ open: 9, close: 10 }, start, start + 2 * hour))
  assert.ok(openFor(listing, start + 14 * hour, start + 17 * hour))
  assert.equal(distance(listing, listing), 0)
})

test('two simultaneous writers compete for one revision and only one books', async () => {
  const { state, book } = setup()
  state.revision = 0
  const db = {
    async findOne() { return structuredClone(state) },
    async updateOne(filter, update) {
      if (filter.revision !== state.revision) return { matchedCount: 0 }
      Object.assign(state, update.$set)
      state.revision += update.$inc.revision
      return { matchedCount: 1 }
    }
  }
  book.start = minute(Date.now())
  book.end = book.start + hour
  const results = await Promise.allSettled([change(db, driver, book), change(db, other, book)])
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1)
  assert.equal(results.find(r => r.reason).reason.status, 409)
  assert.equal(state.bookings.length, 1)
})

test('UI escapes names and draws occupied bays and totals', () => {
  const { state, lot, send, book } = setup()
  send(driver, book)
  assert.match(dashboard([lot], state.bookings, start), /&lt;Garage&gt;/)
  assert.match(receipt(state.bookings[0], lot, start, false), /View ticket/)
  assert.match(plan(lot, state.bookings, book), /Occupied P01/)
  assert.match(filters({ area: '', hours: 2, vehicle: 'Car', when: '' }, start), /Park now/)
})

test('demo endpoint needs no database and partial settings fail closed', async () => {
  const response = { setHeader() {}, writeHead(code) { this.code = code; return this },
    end(body) { this.data = JSON.parse(body) } }
  const env = { ...process.env }
  try {
    delete process.env.MONGODB_URI
    delete process.env.JWT_SECRET
    await api({ method: 'GET' }, response)
    assert.deepEqual(response.data, { demo: true })
    process.env.JWT_SECRET = 'incomplete'
    await api({ method: 'GET' }, response)
    assert.equal(response.code, 503)
  } finally {
    delete process.env.JWT_SECRET
    Object.assign(process.env, env)
  }
})
