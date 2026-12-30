import { hour, indiaDate, status, occupied, price, vehicles } from './parking.js'

const paths = {
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1116 0 M15 10a3 3 0 11-6 0a3 3 0 116 0',
  car: 'M3 17V11l3-6h12l3 6v6H3ZM3 11h18M6 14h2m8 0h2M5 17v3m14-3v3',
  arrow: 'M3 12h17m-7-7 7 7-7 7',
  clock: 'M21 12a9 9 0 11-18 0 9 9 0 1118 0M12 7v5l3 2',
  down: 'M6 9l6 6 6-6',
  plus: 'M5 12h14M12 5v14',
  cross: 'M6 6l12 12M6 18 18 6',
  search: 'M18 10a8 8 0 11-16 0 8 8 0 1116 0M16 16l5 5',
  target: 'M20 12a8 8 0 11-16 0 8 8 0 1116 0M12 1v5m0 12v5M1 12h5m12 0h5M12 11v2',
  ticket: 'M3 5h18v5a2 2 0 000 4v5H3v-5a2 2 0 000-4zM15 6v2m0 3v2m0 3v2'
}
export const icon = name => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
export const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
export const money = n => '₹' + n.toLocaleString('en-IN')
export const pad = n => String(n).padStart(2, '0')
export const bayName = n => 'P' + pad(n)
export const date = t => indiaDate(t).split('-').reverse().join('-')
export const time = t => new Date(t + 5.5 * hour).toISOString().slice(11, 16)
export const range = b => `${date(b.start)} · ${time(b.start)} to ${indiaDate(b.start) === indiaDate(b.end) ? '' : date(b.end) + ' '}${time(b.end)}`
export const options = (list, current) => list.map(v =>
  `<option ${v === current ? 'selected' : ''}>${v}</option>`).join('')
export const button = (action, label, key = '', style = '') =>
  `<button class="${style}" type="button" data-action="${action}" data-key="${esc(key)}">${label}</button>`
export const empty = message => `<p class="empty">${message}</p>`
export const schedule = lot => lot.open === 0 && lot.close === 24 ? 'Open 24 hours' :
  `${pad(lot.open)}:00 to ${pad(lot.close)}:00`

export function filters(q, now) {
  const duration = Array.from({ length: 24 }, (_, i) => (i + 1) / 2)
  return `<form id="search" class="search">
    <label>${icon('pin')}<span>Location<input name="area" type="search" placeholder="Search a locality" value="${esc(q.area)}"></span></label>
    <label>${icon('car')}<span>Vehicle<select name="vehicle">${options(vehicles, q.vehicle)}</select></span></label>
    <label>${icon('clock')}<span>Arrival · IST<select name="when">
      <option value="" ${q.when ? '' : 'selected'}>Park now</option>
      <option value="later" ${q.when ? 'selected' : ''}>Schedule</option></select></span></label>
    <label><span>Duration<select name="hours">${duration.map(n =>
      `<option value="${n}" ${n === q.hours ? 'selected' : ''}>${n === .5 ? '30 min' : n + (n === 1 ? ' hour' : ' hours')}</option>`).join('')}</select></span></label>
    <button>${icon('search')} Find parking</button>
    <label id="later" ${q.when ? '' : 'hidden'}>Arrival date and time (IST)
      <input type="datetime-local" name="arrival" min="${indiaDate(now)}T${time(now)}"
        max="${indiaDate(now + 720 * hour)}T${time(now + 720 * hour)}" value="${esc(q.when)}" ${q.when ? 'required' : 'disabled'}>
    </label>
  </form>`
}

export function plan(lot, blocks, stay) {
  const taken = occupied(blocks, lot.id, stay.start, stay.end)
  const bays = Array.from({ length: lot.capacity }, (_, i) => i + 1)
  const columns = Math.min(6, Math.ceil(bays.length / 2))
  return `<p>${esc(lot.address)} · ${lot.vehicle}</p>
    <div class="split"><strong>Choose a bay</strong>${range(stay)}</div>
    <div class="garage" style="--cols:${columns}">${bays.map(n =>
      `${(n - 1) % (columns * 2) === columns ? '<div class="lane">ENTRY <i></i> → EXIT</div>' : ''}
      <button class="bay" data-action="bay" data-key="${n}" aria-pressed="false"
        ${taken.has(n) ? 'disabled aria-label="Occupied ' + bayName(n) + '"' : ''}>
        ${taken.has(n) ? '<i class="auto"></i>' : bayName(n)}</button>`).join('')}</div>
    <div class="legend"><span>Free</span><span>Occupied</span><span>Selected</span></div>
    <div class="split summary"><div><strong>${money(price(lot, stay.start, stay.end))}</strong>
      <small>${money(lot.rate)}/hr for ${(stay.end - stay.start) / hour} hr</small></div>
      <button data-action="review" disabled>Choose a bay</button></div>`
}

export function listingForm(center) {
  return `<form id="list" class="stack">
    <label>Space name<input name="name" required maxlength="48" placeholder="e.g. Courtyard parking"></label>
    <label>Street, locality and city<input name="address" required maxlength="100" placeholder="Enter the full address"></label>
    <div id="pick" class="map"></div>
    <small>Click the entrance on the map or enter its coordinates.</small>
    <div class="pair">${['lat', 'lng'].map((key, i) =>
      `<label>${i ? 'Longitude' : 'Latitude'}<input type="number" name="${key}" value="${center[key].toFixed(5)}" step="any" required></label>`).join('')}</div>
    <div class="trio"><label>Vehicle<select name="vehicle">${options(vehicles, 'Car')}</select></label>
      <label>Bays<input type="number" name="capacity" min="1" max="24" value="6" required></label>
      <label>₹ per hour<input type="number" name="rate" min="1" max="2000" value="30" required></label></div>
    <div class="pair"><label>Opens (IST)<select name="open">${options(Array.from({length:24}, (_, i) => pad(i) + ':00'), '00:00')}</select></label>
      <label>Closes (IST)<select name="close">${options(Array.from({length:24}, (_, i) => pad(i + 1) + ':00'), '24:00')}</select></label></div>
    <button>Publish space ${icon('arrow')}</button>
  </form>`
}

export function receipt(b, lot, now, host) {
  const state = status(b, now)
  let actions = ''
  if (!host) actions = button('ticket', 'View ticket', b.id, 'soft')
  else if (state === 'Reserved') actions = button('enter', 'Check in', b.id)
  else if (state === 'Parked') actions = button('exit', 'Check out', b.id, 'soft')
  return `<article class="line">
    <div class="plate">${bayName(b.bay)}</div>
    <div class="grow"><strong>${esc(lot.name)}</strong><small>${range(b)}</small></div>
    <span class="tag ${['Reserved','Parked'].includes(state) ? 'green' : ''}">${state}</span>
    <strong>${money(b.amount)}</strong>${actions}</article>`
}

export function dashboard(lots, tickets, now) {
  const live = tickets.filter(b => ['Parked', 'Reserved'].includes(status(b, now)))
  const completed = tickets.filter(b => status(b, now) === 'Completed')
  const parked = live.filter(b => b.in).length
  const capacity = lots.reduce((n, l) => n + l.capacity, 0)
  const total = completed.reduce((n, b) => n + b.amount, 0)
  return `<div class="split intro"><div><div class="eyebrow">Owner dashboard</div><h1>Your parking</h1></div>
      ${button('list', icon('plus') + ' List a space')}</div>
    <div class="metrics">
      <div><small>Simulated earnings</small><h2>${money(total)}</h2><small>${completed.length} completed stays</small></div>
      <div><small>Occupied now</small><h2>${parked} / ${capacity}</h2>
        <progress max="${capacity || 1}" value="${parked}"></progress></div>
      <div><small>Last 7 days · ₹</small><div id="chart"></div></div>
    </div><h2>Spaces</h2>
    ${lots.map(l => `<article class="line">
      <div class="grow"><strong>${esc(l.name)}</strong><small>${esc(l.address)} · ${schedule(l)}</small></div>
      <span>${l.capacity} bays · ${l.vehicle} · ${money(l.rate)}/hr</span>
      ${button('toggle', l.active ? 'Pause' : 'Resume', l.id, 'soft')}</article>`).join('') || empty('List your first space to receive reservations.')}
    <h2>Active reservations (${live.length})</h2>
    ${live.sort((a,b) => Number(!!a.in) - Number(!!b.in)).map(b => receipt(b, lots.find(l => l.id === b.lot), now, true)).join('') || empty('No active reservations.')}
    <details><summary>Booking history</summary>${tickets.filter(b => !live.includes(b)).map(b =>
      receipt(b, lots.find(l => l.id === b.lot), now, true)).join('') || empty('No past stays.')}</details>`
}
