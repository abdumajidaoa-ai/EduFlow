const test = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const cookieParser = require('cookie-parser')
const bcrypt = require('bcrypt')
const { createApiRouter } = require('../src/api')

test('auth routes bootstrap a hashed admin and protect API resources', async (t) => {
  process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters'
  let createdUser
  let usersCount = 0
  const prisma = {
    user: {
      count: async () => usersCount,
      create: async ({ data }) => {
        createdUser = { id: 1, fullName: data.fullName, email: data.email, role: data.role, passwordHash: data.passwordHash }
        usersCount += 1
        return { id: 1, fullName: data.fullName, email: data.email, role: data.role }
      },
      findUnique: async ({ where }) => where.id === 1 || where.email === createdUser?.email ? createdUser : null,
    },
    $transaction: async (callback) => callback(prisma),
  }
  const app = express()
  app.use(express.json())
  app.use(cookieParser())
  app.use('/api', createApiRouter(prisma))
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`

  const setupStatus = await fetch(`${baseUrl}/auth/status`)
  assert.equal((await setupStatus.json()).setupRequired, true)

  const guestRequest = await fetch(`${baseUrl}/students`)
  assert.equal(guestRequest.status, 401)

  const setup = await fetch(`${baseUrl}/auth/setup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Test Admin', email: 'admin@example.test', password: 'secure-password-123' }),
  })
  assert.equal(setup.status, 201)
  assert.notEqual(createdUser.passwordHash, 'secure-password-123')
  assert.equal(await bcrypt.compare('secure-password-123', createdUser.passwordHash), true)
  const cookie = setup.headers.getSetCookie()[0].split(';')[0]

  const session = await fetch(`${baseUrl}/auth/me`, { headers: { cookie } })
  assert.equal(session.status, 200)
  assert.equal((await session.json()).user.role, 'ADMIN')

  const secondSetup = await fetch(`${baseUrl}/auth/setup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Second Admin', email: 'second@example.test', password: 'secure-password-456' }),
  })
  assert.equal(secondSetup.status, 409)

  const logout = await fetch(`${baseUrl}/auth/logout`, { method: 'POST' })
  assert.equal(logout.status, 204)
})
