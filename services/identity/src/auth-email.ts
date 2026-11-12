import nodemailer from 'nodemailer'
import { HttpError, writeLog } from '@cineverse/http'
import type { IdentityConfig } from './config.js'

export async function sendAuthEmail(
  config: IdentityConfig,
  email: string,
  type: 'signup' | 'email' | 'recovery',
  token: string,
): Promise<void> {
  const path = type === 'recovery' ? '/auth/recovery' : '/auth/callback'
  const link = new URL(path, config.siteUrl)
  link.searchParams.set('tokenHash', token)
  link.searchParams.set('type', type)
  if (!config.smtpUrl) {
    if (config.runtime.environment === 'production') {
      throw new HttpError(503, 'AUTH_EMAIL_UNAVAILABLE', 'Authentication email is unavailable.')
    }
    writeLog({
      level: 'info',
      event: 'auth.development_email_link',
      service: 'identity',
      type,
      url: link.toString(),
    })
    return
  }

  const transport = nodemailer.createTransport(config.smtpUrl)
  const subject =
    type === 'recovery' ? 'Reset your CineVerse password' : 'Verify your CineVerse email'
  const instruction =
    type === 'recovery'
      ? 'Use this link to set a new password.'
      : 'Use this link to verify your email address.'
  try {
    await transport.sendMail({
      from: config.authEmailFrom,
      to: email,
      subject,
      text: `${instruction}\n\n${link.toString()}\n\nThis link expires in one hour.`,
    })
  } catch {
    throw new HttpError(503, 'AUTH_EMAIL_UNAVAILABLE', 'Authentication email is unavailable.')
  } finally {
    transport.close()
  }
}
