import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import api from '../api/parking.js'

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }
const root = resolve('public')
const port = Number(process.env.PORT || 4173)
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname
    if (path === '/api/parking') {
      let body = ''
      for await (const chunk of req) {
        body += chunk
        if (body.length > 8192) return res.writeHead(413).end()
      }
      if (body) req.body = JSON.parse(body)
      return await api(req, res)
    }
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(root + sep)) throw Error()
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': types[extname(file)] }).end(data)
  } catch {
    res.writeHead(404).end('Not found')
  }
}).listen(port, '127.0.0.1', () => console.log('ParkZen at http://127.0.0.1:' + port))
