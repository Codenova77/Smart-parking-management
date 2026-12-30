import { apply, view, hour, minute } from './parking.js'

export const profiles = [
  { id: 'd1', name: 'Aarav Shah', role: 'driver' },
  { id: 'h1', name: 'Meera Rao', role: 'host' },
  { id: 'd2', name: 'Zoya Khan', role: 'driver' }
]

function examples() {
  const locations = [
    ['Civic Centre Plaza', 'Central Avenue, Civic Centre, Bhilai', 21.1916, 81.3479, 30, 'Car', 12],
    ['Lakeview Garage', 'Maitri Bagh Road, Sector 6, Bhilai', 21.1786, 81.3462, 25, 'Car', 8],
    ['Nehru Arcade', 'Sector 10 Market, Bhilai', 21.1983, 81.3304, 40, 'Car', 10],
    ['Station Square', 'Power House, Bhilai', 21.2081, 81.3794, 15, 'Bike', 16],
    ['Junwani Corner', 'Nehru Nagar, Bhilai', 21.2147, 81.3239, 45, 'SUV', 6]
  ]
  const lots = locations.map(([name, address, lat, lng, rate, vehicle, capacity], i) => ({
    id: 'lot' + i, owner: 'h1', open: 0, close: 24, active: true,
    name, address, lat, lng, rate, vehicle, capacity
  }))
  const bookings = []
  const now = minute(Date.now())
  for (const lot of lots) {
    for (const bay of [2, 4, 5]) {
      bookings.push({
        id: crypto.randomUUID(), lot: lot.id, bay, driver: 'sample', amount: 4 * lot.rate,
        start: now - hour, end: now + 3 * hour, in: now - hour, created: now - hour
      })
    }
    for (let day = 1; day <= 6; day++) {
      const start = now - day * 24 * hour
      const duration = 1 + (day * 3 + lot.capacity) % 5
      bookings.push({
        id: crypto.randomUUID(), driver: 'sample', lot: lot.id, bay: 1,
        start, created: start, in: start, end: start + duration * hour,
        out: start + duration * hour, amount: duration * lot.rate
      })
    }
  }
  return { lots, bookings }
}

const key = 'parkzen-v1'
let demo = false

function local(command) {
  const stored = localStorage.getItem(key)
  const state = stored && command?.action !== 'reset' ? JSON.parse(stored) : examples()
  if (command?.action === 'switch') sessionStorage.setItem(key, command.id)
  const user = profiles.find(p => p.id === sessionStorage.getItem(key)) || profiles[0]
  if (command && !['switch', 'reset'].includes(command.action)) apply(state, user, command)
  if (command || !stored) localStorage.setItem(key, JSON.stringify(state))
  return { demo, ...view(state, user) }
}

export async function request(command) {
  if (!demo) {
    const response = await fetch('/api/parking', command ? {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ParkZen': '1' },
      body: JSON.stringify(command)
    } : { cache: 'no-store' })
    const result = await response.json()
    if (!response.ok) throw Error(result.error)
    if (!result.demo) return result
    if (command) throw Error('Server configuration changed. Please reload.')
    demo = true
  }
  return navigator.locks ? navigator.locks.request(key, async () => local(command)) : local(command)
}
