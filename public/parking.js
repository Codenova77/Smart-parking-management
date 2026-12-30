export const hour = 3600000
export const vehicles = ['Car', 'Bike', 'SUV']
export const indiaDate = time => new Date(time + 5.5 * hour).toISOString().slice(0, 10)
export const minute = time => Math.floor(time / 60000) * 60000

export function requireThat(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

export function field(value, length = 80) {
  requireThat(typeof value === 'string' && value.trim().length > 0 && value.length <= length,
    'Check the text fields and try again.')
  return value.trim()
}

export function status(b, now) {
  if (b.cancelled) return 'Cancelled'
  if (b.out) return 'Completed'
  if (b.end <= now) return b.in ? 'Completed' : 'Expired'
  return b.in ? 'Parked' : 'Reserved'
}

export function occupied(bookings, lot, start, end) {
  return new Set(bookings.filter(b => b.lot === lot && !b.cancelled && !b.out &&
    b.start < end && start < b.end).map(b => b.bay))
}

export function openFor(lot, start, end) {
  const midnight = Date.parse(indiaDate(start) + 'T00:00:00+05:30')
  if (lot.open === 0 && lot.close === 24) return true
  return start >= midnight + lot.open * hour && end <= midnight + lot.close * hour
}

export function price(lot, start, end) {
  return Math.ceil(lot.rate * (end - start) / hour)
}

export function distance(a, b) {
  const rad = Math.PI / 180
  const x = Math.sin((b.lat - a.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(x, 1)))
}

function listing(data, owner, id) {
  const { lat, lng, capacity, rate, vehicle, open, close } = data
  requireThat([lat, lng].every(Number.isFinite) && Math.abs(lat) <= 85 && Math.abs(lng) <= 180,
    'Choose a point on the map.')
  requireThat([capacity, rate, open, close].every(Number.isInteger) &&
    capacity >= 1 && capacity <= 24 && rate >= 1 && rate <= 2000 &&
    open >= 0 && close <= 24 && open < close, 'Check capacity, price and opening hours.')
  requireThat(vehicles.includes(vehicle), 'Choose a vehicle type.')
  return {
    id, owner, name: field(data.name, 48), address: field(data.address, 100),
    lat, lng, capacity, rate, vehicle, open, close, active: true
  }
}

// Each command runs against a private copy. The caller commits it only if the revision still matches.
export function apply(state, user, data, now = Date.now()) {
  const { lots, bookings } = state
  const { action, bay, vehicle, start, end } = data
  const isHost = user.role === 'host'
  if (action === 'list') {
    requireThat(isHost, 'Only owners can list spaces.', 403)
    lots.unshift(listing(data, user.id, crypto.randomUUID()))
    return
  }
  const booking = bookings.find(b => b.id === data.booking)
  const lot = lots.find(l => l.id === (['book', 'toggle'].includes(action) ? data.lot : booking?.lot))
  requireThat(lot, 'Listing or booking not found.', 404)

  if (action === 'book') {
    requireThat(user.role === 'driver', 'Switch to a driver account.', 403)
    requireThat(lot.active && vehicle === lot.vehicle && Number.isInteger(bay) &&
      bay > 0 && bay <= lot.capacity, 'Select an available bay for your vehicle.')
    requireThat(Number.isSafeInteger(start) && Number.isSafeInteger(end) &&
      start === minute(start) && start >= minute(now) - 60000 && start <= now + 30 * 24 * hour &&
      end > start && end - start <= 12 * hour && (end - start) % (hour / 2) === 0,
      'Choose a new arrival within 30 days and a stay of 30 minutes to 12 hours.')
    requireThat(openFor(lot, start, end), 'This stay falls outside opening hours.')
    requireThat(!occupied(bookings, lot.id, start, end).has(bay),
      'Someone reserved this bay. Select another one.', 409)
    let code
    do {
      code = crypto.randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()
    } while (bookings.some(b => b.code === code))
    bookings.unshift({
      id: crypto.randomUUID(), driver: user.id, lot: lot.id, start, end, bay, code,
      amount: price(lot, start, end), created: now
    })
    return
  }
  if (action === 'cancel') {
    requireThat(booking.driver === user.id, 'This ticket belongs to another driver.', 403)
    requireThat(status(booking, now) === 'Reserved', 'Only active reservations can be cancelled.')
    booking.cancelled = now
    return
  }
  requireThat(isHost && lot.owner === user.id, 'This space belongs to another owner.', 403)
  if (action === 'toggle') {
    requireThat(typeof data.active === 'boolean', 'Choose a listing status.')
    lot.active = data.active
  } else if (action === 'enter') {
    requireThat(status(booking, now) === 'Reserved' && now >= booking.start,
      'Check-in is available during the reserved window.')
    requireThat(field(data.code, 10).toUpperCase() === booking.code, 'Ticket code does not match.')
    booking.in = now
  } else if (action === 'exit') {
    requireThat(status(booking, now) === 'Parked', 'This vehicle is not checked in.')
    booking.out = now
  } else {
    requireThat(false, 'Unknown operation.')
  }
}

export function view(state, user, now = Date.now()) {
  const lots = state.lots.filter(l => l.active || l.owner === user?.id ||
    state.bookings.some(b => b.driver === user?.id && b.lot === l.id))
  const owned = new Set(lots.filter(l => l.owner === user?.id).map(l => l.id))
  const tickets = []
  const blocks = []
  for (const b of state.bookings) {
    if (!b.cancelled && !b.out && b.end > now) {
      blocks.push({ lot: b.lot, bay: b.bay, start: b.start, end: b.end })
    }
    if (user && b.driver === user.id) tickets.push(b)
    else if (owned.has(b.lot)) {
      const { code, driver, ...receipt } = b
      tickets.push(receipt)
    }
  }
  return { user, lots, tickets, blocks, now }
}
