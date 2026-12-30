import assert from 'node:assert/strict'
import { minute, hour } from '../public/parking.js'

const endpoint = 'http://127.0.0.1:4174/api/parking'
async function send(command, cookie = '', expected = 200) {
  const result = await fetch(endpoint, {
    method: 'POST',
    headers: { cookie, 'X-ParkZen': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify(command)
  })
  const data = await result.json()
  assert.equal(result.status, expected, JSON.stringify(data))
  return { ...data, cookie: result.headers.get('set-cookie')?.split(';')[0] }
}

const create = role => ({
  action: 'signup', email: crypto.randomUUID() + '@example.test',
  role, name: role, password: crypto.randomUUID()
})
const host = await send(create('host'))
const account = create('driver')
await send(account)
await send(account, '', 409)
const driver = await send({ ...account, action: 'login' })
const lot = (await send({
  action: 'list', name: 'Test garage', address: 'Bhilai', vehicle: 'Car',
  lat: 21, lng: 81, open: 0, close: 24, rate: 50, capacity: 4
}, host.cookie)).lots[0]
const start = minute(Date.now())
const book = { action: 'book', lot: lot.id, bay: 1, vehicle: 'Car', start, end: start + hour }
await send(book, '', 401)
const b = (await send(book, driver.cookie)).tickets[0]
await send(book, driver.cookie, 409)
const check = await send({ action: 'enter', booking: b.id, code: b.code }, host.cookie)
assert.equal(check.tickets[0].code, undefined)
assert.ok(check.tickets[0].in)
await send({ action: 'exit', booking: b.id }, host.cookie)
await send(book, driver.cookie)
console.log('MongoDB lifecycle passed')
