import { mkdirSync, copyFileSync } from 'node:fs'

mkdirSync('public/vendor', { recursive: true })
for (const file of [
  'leaflet/dist/leaflet.js', 'leaflet/dist/leaflet.css',
  'chart.js/dist/chart.umd.js', 'qrcode-generator/qrcode.js'
]) {
  copyFileSync('node_modules/' + file, 'public/vendor/' + file.split('/').pop())
}
