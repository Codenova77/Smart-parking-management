import { indiaDate, hour } from './parking.js'
import { money, esc } from './ui.js'

let map, picker, chart
const point = p => [p.lat, p.lng]
function mount(id, center) {
  const box = document.querySelector('#' + id)
  if (!window.L) {
    box.innerHTML = '<p class="empty">Map unavailable. Use the address or coordinates.</p>'
    return
  }
  const instance = L.map(id, { scrollWheelZoom: false }).setView(point(center), 15)
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(instance)
  tiles.once('tileerror', () => {
    if (!box.querySelector('.mapNote')) {
      box.insertAdjacentHTML('beforeend', '<small class="mapNote">Some map tiles are unavailable</small>')
    }
  })
  return instance
}

export function mapResults(lots, center, choose) {
  map?.remove()
  map = mount('map', center)
  if (!map) return
  if (lots.length > 1) map.fitBounds(lots.map(point), { padding: [48, 48], maxZoom: 16 })
  else if (lots.length) map.setView(point(lots[0]), 16)
  for (const lot of lots) {
    const icon = L.divIcon({ className: 'marker', html: money(lot.rate), iconSize: [56, 34] })
    L.marker(point(lot), { icon, title: lot.name }).addTo(map)
      .bindTooltip(esc(lot.name)).on('click', () => choose(lot.id))
  }
}

export function pickEntrance(center) {
  picker?.remove()
  picker = mount('pick', center)
  if (!picker) return
  const marker = L.circleMarker(point(center), { color: '#6539ed', fillOpacity: .75 }).addTo(picker)
  const { lat, lng } = document.querySelector('#list').elements
  picker.on('click', ({ latlng }) => {
    marker.setLatLng(latlng)
    lat.value = latlng.lat.toFixed(5)
    lng.value = latlng.lng.toFixed(5)
  })
  lat.onchange = lng.onchange = () => {
    const p = [+lat.value, +lng.value]
    if (Math.abs(p[0]) <= 85 && Math.abs(p[1]) <= 180) {
      marker.setLatLng(p)
      picker.panTo(p)
    }
  }
}

export function revenue(tickets, now) {
  chart?.destroy()
  const days = Array.from({ length: 7 }, (_, i) => indiaDate(now - (6 - i) * hour * 24))
  const values = days.map(day => tickets.reduce((sum, b) =>
    b.in && (b.out || b.end) <= now && indiaDate(b.out || b.end) === day ? sum + b.amount : sum, 0))
  const box = document.querySelector('#chart')
  const summary = days.map((d, i) => d.slice(8) + ' ' + money(values[i])).join(', ')
  if (!window.Chart) {
    box.textContent = summary
    return
  }
  box.innerHTML = `<canvas role="img" aria-label="${summary}"></canvas>`
  chart = new Chart(box.firstChild, {
    type: 'bar',
    data: { labels: days.map(d => d.slice(8)), datasets: [{
      label: '₹', data: values, backgroundColor: '#7042e9', borderRadius: 4
    }] },
    options: { responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { legend: { display: false } },
      scales: { x: { grid: { display: false } }, y: { display: false, beginAtZero: true } } }
  })
}
