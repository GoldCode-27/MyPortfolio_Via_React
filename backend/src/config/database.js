import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import mysql from 'mysql2/promise'

export function loadConfig() {
  dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

  const env = process.env
  const port = Number(env.PORT || 4000)
  const mysqlPort = Number(env.MYSQL_PORT || 3306)
  const appOrigin = env.APP_ORIGIN || 'http://localhost:5173'
  const isProduction = env.NODE_ENV === 'production'
  const resendApiKey = env.RESEND_API_KEY || ''
  const contactEmailFrom = env.CONTACT_EMAIL_FROM || ''
  const contactEmailTo = env.CONTACT_EMAIL_TO || '1.workinehwor@gmail.com'

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.')
  }
  if (!Number.isInteger(mysqlPort) || mysqlPort < 1 || mysqlPort > 65535) {
    throw new Error('MYSQL_PORT must be an integer between 1 and 65535.')
  }
  const missingSettings = []
  if (!env.MYSQL_DATABASE) missingSettings.push('MYSQL_DATABASE is required')
  if (!env.MYSQL_USER) missingSettings.push('MYSQL_USER is required')
  if (missingSettings.length > 0) {
    throw new Error(
      `Backend configuration is incomplete in backend/.env: ${missingSettings.join('; ')}.`,
    )
  }

  let normalizedOrigin
  try {
    const parsedOrigin = new URL(appOrigin)
    if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
      throw new Error()
    }
    normalizedOrigin = parsedOrigin.origin
  } catch {
    throw new Error('APP_ORIGIN must be a valid HTTP or HTTPS URL.')
  }
  if (isProduction && (!env.APP_ORIGIN || normalizedOrigin.startsWith('http:'))) {
    throw new Error('Production requires APP_ORIGIN to be configured with HTTPS.')
  }

  const emailConfigured = Boolean(resendApiKey && contactEmailFrom)
  if ([resendApiKey, contactEmailFrom].some(Boolean) && !emailConfigured) {
    throw new Error('Configure RESEND_API_KEY and CONTACT_EMAIL_FROM together.')
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmailTo)) {
    throw new Error('CONTACT_EMAIL_TO must be a valid email address.')
  }

  return {
    port,
    mysqlHost: env.MYSQL_HOST || 'localhost',
    mysqlPort,
    mysqlDatabase: env.MYSQL_DATABASE,
    mysqlUser: env.MYSQL_USER,
    mysqlPassword: env.MYSQL_PASSWORD || '',
    bootstrapAdminPassword: env.ADMIN_PASSWORD || '',
    appOrigin: normalizedOrigin,
    isProduction,
    resendApiKey,
    emailConfigured,
    contactEmailTo,
    contactEmailFrom,
  }
}

export function createDatabase(config) {
  return mysql.createPool({
    host: config.mysqlHost,
    port: config.mysqlPort,
    database: config.mysqlDatabase,
    user: config.mysqlUser,
    password: config.mysqlPassword,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    supportBigNumbers: true,
    bigNumberStrings: true,
  })
}
