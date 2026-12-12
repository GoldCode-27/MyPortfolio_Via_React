
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import helmet from 'helmet'
import { errorHandler } from './middleware/errorHandler.js'
import { apiNotFoundHandler } from './middleware/notFound.js'
import { createApiRouter } from './routes/apiRoutes.js'
import { createChatService } from './services/chatService.js'
import { chatEvents } from './services/chatEvents.js'
import { createEmailService } from './services/emailService.js'
import { initializeDatabase } from './services/databaseService.js'
import {
  createAdminAuth,
  initializeAdminCredentials,
} from './services/adminAuthService.js'
import { createDatabase, loadConfig } from './config/database.js'

const FRONTEND_DIST = fileURLToPath(new URL('../../frontend/dist/', import.meta.url))

function createApp({ pool, events, auth, config }) {
  const app = express();

  app.use('/health',(req, res)=>{
    res.status(200).send('OK', { timestamp: new Date().toISOString() });
  })
  app.disable('x-powered-by')
  if (config.isProduction) app.set('trust proxy', 1)

  app.use('/api', (request, response, next) => {
    const origin = request.get('origin')
    if (origin === config.appOrigin) {
      response.setHeader('Access-Control-Allow-Origin', origin)
      response.setHeader('Access-Control-Allow-Credentials', 'true')
      response.setHeader('Vary', 'Origin')
    }

    if (request.method === 'OPTIONS') {
      if (origin !== config.appOrigin) return response.sendStatus(403)
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS')
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
      return response.sendStatus(204)
    }
    return next()
  })

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com'],
          fontSrc: ["'self'", 'https://cdnjs.cloudflare.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", config.appOrigin],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
        },
      },
    }),
  )
  app.use(express.json({ limit: '16kb' }))

  app.use(
    '/api',
    createApiRouter({
      pool,
      events,
      auth,
      config,
      chatService: createChatService(pool),
      emailService: createEmailService(config),
    }),
  )
  app.use('/api', apiNotFoundHandler)

  if (existsSync(FRONTEND_DIST)) {
    app.use(express.static(FRONTEND_DIST))
    app.use((request, response, next) => {
      if (request.method !== 'GET' || request.path.startsWith('/api/')) return next()
      return response.sendFile(path.join(FRONTEND_DIST, 'index.html'))
    })
  }

  app.use(errorHandler)
  return app
}

async function startServer() {
  const config = loadConfig()
  const pool = createDatabase(config)
  let server

  try {
    await pool.query('SELECT 1')
    console.log('Connected to MySQL.')

    await initializeDatabase(pool)
    await initializeAdminCredentials(pool, config.bootstrapAdminPassword)

    const auth = createAdminAuth({ pool, secureCookie: config.isProduction })
    const app = createApp({ pool, events: chatEvents, auth, config })

    server = app.listen(config.port)
    await new Promise((resolve, reject) => {
      server.once('listening', resolve)
      server.once('error', reject)
    })
    console.log(`Portfolio API listening on port ${config.port}.`)

    let shuttingDown = false
    async function shutdown() {
      if (shuttingDown) return
      shuttingDown = true
      server.close(async (error) => {
        if (error) {
          console.error('Error while closing the HTTP server:', error)
          process.exitCode = 1
        }
        await pool.end()
      })
      setTimeout(() => server.closeAllConnections(), 5000).unref()
    }

    process.once('SIGINT', shutdown)
    process.once('SIGTERM', shutdown)
  } catch (error) {
    console.error('Backend startup failed:', error)
    if (server) server.close()
    await pool.end()
    process.exitCode = 1
  }
}

await startServer()
