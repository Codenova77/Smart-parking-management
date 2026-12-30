import { apply, view, requireThat, field } from '../public/parking.js'

let connection
async function connect(uri) {
  const { MongoClient } = await import('mongodb')
  const client = new MongoClient(uri, { maxPoolSize: 4, serverSelectionTimeoutMS: 6000 })
  await client.connect()
  const db = client.db('parkzen_v1')
  await db.collection('users').createIndex({ email: 1 }, { unique: true })
  const market = db.collection('markets')
  await market.updateOne({ _id: 'campus' }, {
    $setOnInsert: { revision: 0, lots: [], bookings: [] }
  }, { upsert: true })
  return db
}

export async function change(market, user, command) {
  // Another function may have changed the same bay since this request read it.
  for (let attempt = 0; attempt < 6; attempt++) {
    const state = await market.findOne({ _id: 'campus' })
    apply(state, user, command)
    const result = await market.updateOne({ _id: 'campus', revision: state.revision }, {
      $set: { lots: state.lots, bookings: state.bookings }, $inc: { revision: 1 }
    })
    if (result.matchedCount) return state
  }
  requireThat(false, 'Availability changed. Please retry.', 409)
}

async function authenticate(db, body, res, secret, jwt) {
  const bcrypt = (await import('bcryptjs')).default
  const email = field(body.email, 150).toLowerCase()
  requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email.')
  const password = body.password
  requireThat(typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password) <= 72,
    'Use at least 8 characters and at most 72 bytes.')
  const users = db.collection('users')
  let account
  if (body.action === 'signup') {
    requireThat(['driver', 'host'].includes(body.role), 'Choose an account type.')
    account = {
      id: crypto.randomUUID(), role: body.role, name: field(body.name, 40),
      email, hash: await bcrypt.hash(password, 12)
    }
    await users.insertOne(account)
  } else {
    account = await users.findOne({ email })
    requireThat(account && await bcrypt.compare(password, account.hash), 'Email or password incorrect.', 401)
  }
  const token = jwt.sign({ sub: account.id }, secret, { expiresIn: '7d' })
  cookie(res, token, 604800)
  return account
}

function cookie(res, value, ttl) {
  const secure = process.env.VERCEL || process.env.NODE_ENV === 'production' ? '; Secure' : ''
  res.setHeader('Set-Cookie', `pz=${value}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${ttl}${secure}`)
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Content-Type', 'application/json')
  const send = (code, value) => res.writeHead(code).end(JSON.stringify(value))
  try {
    const { MONGODB_URI: uri, JWT_SECRET: secret } = process.env
    const post = req.method === 'POST'
    requireThat(req.method === 'GET' || post, 'Method not allowed.', 405)
    if (!uri && !secret) return send(200, { demo: true })
    requireThat(uri && secret?.length >= 32, 'Set MONGODB_URI and a JWT_SECRET of 32+ characters.', 503)
    if (post) {
      requireThat(req.headers['content-type']?.split(';')[0] === 'application/json' &&
        req.headers['x-parkzen'] === '1', 'Invalid request.', 403)
      requireThat(req.body && JSON.stringify(req.body).length < 4096, 'Invalid request size.')
    }
    const command = post ? req.body : {}
    const jwt = (await import('jsonwebtoken')).default
    connection ??= connect(uri).catch(err => { connection = null; throw err })
    const db = await connection
    let account
    if (command.action === 'logout') {
      cookie(res, '', 0)
    } else if (['signup', 'login'].includes(command.action)) {
      account = await authenticate(db, command, res, secret, jwt)
    } else {
      const token = req.headers.cookie?.match(/(?:^|;\s*)pz=([^;]+)/)?.[1]
      let id
      if (token) {
        try { id = jwt.verify(token, secret, { algorithms: ['HS256'] }).sub }
        catch { cookie(res, '', 0) }
      }
      if (id) account = await db.collection('users').findOne({ id })
    }
    const user = account ? { id: account.id, role: account.role, name: account.name } : null
    const market = db.collection('markets')
    let state
    if (post && !['login', 'logout', 'signup'].includes(command.action)) {
      requireThat(user, 'Please sign in again.', 401)
      state = await change(market, user, command)
    } else {
      state = await market.findOne({ _id: 'campus' })
    }
    send(200, view(state, user))
  } catch (err) {
    if (err.code === 11000) return send(409, { error: 'That email is registered. Sign in instead.' })
    const known = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    send(known ? err.status : 503, { error: known ? err.message : 'Database unavailable. Check the Atlas connection.' })
  }
}
