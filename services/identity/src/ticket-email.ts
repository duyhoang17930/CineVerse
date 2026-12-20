import type { TicketEmail } from '@cineverse/contracts'
import type { Pool } from '@cineverse/database'
import { HttpError, writeLog } from '@cineverse/http'
import nodemailer from 'nodemailer'
import type { IdentityConfig } from './config.js'

export function renderTicketEmail(ticket: TicketEmail, siteUrl: string) {
  const ticketsUrl = new URL('/membership/tickets', siteUrl).toString()
  const total = new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: ticket.currency,
    maximumFractionDigits: 0,
  }).format(ticket.totalAmount)
  const rows: Array<[string, string]> = [
    ['Rạp', ticket.cinemaName],
    ['Phòng chiếu', `${ticket.auditorium} · ${ticket.format.toUpperCase()}`],
    ['Suất chiếu', `${ticket.time} - ${ticket.date.split('-').reverse().join('/')}`],
    ['Ghế', ticket.seats.join(', ')],
    ['Vé và bắp nước', ticket.items.map((item) => `${item.quantity}x ${item.label}`).join(', ')],
    ['Tổng tiền', total],
    ...(ticket.starsEarned > 0
      ? [['Stars được cộng', String(ticket.starsEarned)] as [string, string]]
      : []),
    ['Mã đơn', ticket.orderId],
  ]
  const closing = 'Vui lòng xuất trình mã đơn tại quầy vé trước giờ chiếu.'
  const cells = rows
    .map(
      ([name, value]) =>
        `<tr><td style="padding:8px 16px 8px 0;color:#666;white-space:nowrap;vertical-align:top">${escapeHtml(name)}</td>` +
        `<td style="padding:8px 0;font-weight:bold;word-break:break-word">${escapeHtml(value)}</td></tr>`,
    )
    .join('')
  return {
    subject: `Vé xem phim ${ticket.movieTitle} - CineVerse`,
    text: [
      'Đặt vé thành công',
      '',
      ticket.movieTitle,
      ...rows.map(([name, value]) => `${name}: ${value}`),
      '',
      closing,
      `Xem vé: ${ticketsUrl}`,
    ].join('\n'),
    html:
      '<!doctype html><html lang="vi"><body style="margin:0;background:#f4f4f4;padding:24px 12px;font-family:Arial,sans-serif;color:#222">' +
      '<table role="presentation" align="center" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px"><tr><td style="padding:28px">' +
      '<p style="margin:0 0 20px;font-size:20px;font-weight:bold;color:#f58020">CineVerse Cinema</p>' +
      '<p style="margin:0 0 4px;color:#187a3c;font-weight:bold">Đặt vé thành công</p>' +
      `<h1 style="margin:0 0 16px;font-size:22px;color:#034ea2">${escapeHtml(ticket.movieTitle)}</h1>` +
      `<table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px">${cells}</table>` +
      `<p style="margin:20px 0;font-size:14px">${closing}</p>` +
      `<a href="${escapeHtml(ticketsUrl)}" style="display:inline-block;background:#f58020;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:6px">Xem vé đã đặt</a>` +
      '</td></tr></table></body></html>',
  }
}

/**
 * Sends a confirmed order to its owner's account address. Booking may retry after an uncertain
 * result, so the Message-ID is fixed per order to let mail clients recognise a repeat.
 */
export async function sendTicketEmail(
  pool: Pool,
  config: IdentityConfig,
  ticket: TicketEmail,
): Promise<boolean> {
  const result = await pool.query<{ email: string }>(
    'select email from identity.users where id = $1',
    [ticket.userId],
  )
  const email = result.rows[0]?.email
  if (!email) throw new HttpError(404, 'USER_NOT_FOUND', 'The account was not found.')
  if (!config.smtpUrl) {
    writeLog({ level: 'info', event: 'ticket.email_skipped_without_smtp', orderId: ticket.orderId })
    return false
  }
  const transport = nodemailer.createTransport({
    url: config.smtpUrl,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 15_000,
  })
  try {
    await transport.sendMail({
      from: config.authEmailFrom,
      to: email,
      messageId: `<ticket-${ticket.orderId}@${new URL(config.siteUrl).hostname}>`,
      ...renderTicketEmail(ticket, config.siteUrl),
    })
    writeLog({ level: 'info', event: 'ticket.email_sent', orderId: ticket.orderId })
    return true
  } catch {
    throw new HttpError(503, 'TICKET_EMAIL_UNAVAILABLE', 'The ticket email could not be sent.')
  } finally {
    transport.close()
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
