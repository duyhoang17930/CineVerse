import { createHmac, timingSafeEqual } from 'node:crypto'
import type { VnpayConfig } from './config.js'

/**
 * VNPay payment gateway (API version 2.1.0) helpers.
 *
 * Signing follows VNPay's reference implementation: every `vnp_*` parameter except the hash
 * fields is URL-encoded (spaces as `+`), sorted by key, joined as `key=value&...` and signed
 * with HMAC-SHA512 using the merchant hash secret.
 */

export const VNPAY_PROVIDER = 'vnpay'

export interface VnpayPaymentRequest {
  txnRef: string
  amount: number
  orderInfo: string
  ipAddress: string
  createdAt: Date
  expiresAt: Date
}

export interface VnpayResult {
  txnRef: string
  /** Amount in the order currency (VNPay sends it multiplied by 100). */
  amount: number
  responseCode: string
  transactionStatus: string
  transactionNo: string
  bankCode: string
  payDate: string
  /** True only when VNPay reports the charge as completed. */
  succeeded: boolean
  /** True when the customer cancelled on the VNPay page (response code 24). */
  cancelledByCustomer: boolean
}

export function buildVnpayPaymentUrl(config: VnpayConfig, input: VnpayPaymentRequest): string {
  const params: Record<string, string> = {
    vnp_Version: config.version,
    vnp_Command: 'pay',
    vnp_TmnCode: config.tmnCode,
    vnp_Locale: config.locale,
    vnp_CurrCode: 'VND',
    vnp_TxnRef: input.txnRef,
    vnp_OrderInfo: input.orderInfo,
    vnp_OrderType: 'other',
    vnp_Amount: String(input.amount * 100),
    vnp_ReturnUrl: config.returnUrl,
    vnp_IpAddr: input.ipAddress,
    vnp_CreateDate: formatVnpayDate(input.createdAt),
    vnp_ExpireDate: formatVnpayDate(input.expiresAt),
  }
  const signData = canonicalQuery(params)
  return `${config.paymentUrl}?${signData}&vnp_SecureHash=${sign(config.hashSecret, signData)}`
}

/**
 * Verifies the signature of a VNPay return/IPN query and extracts the result.
 * Returns null when the signature or the required fields are invalid.
 */
export function verifyVnpayResult(
  config: VnpayConfig,
  query: Record<string, string>,
): VnpayResult | null {
  const received = query.vnp_SecureHash
  if (!received || !/^[a-fA-F0-9]{128}$/.test(received)) return null
  const params: Record<string, string> = {}
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith('vnp_') && key !== 'vnp_SecureHash' && key !== 'vnp_SecureHashType') {
      params[key] = value
    }
  }
  const expected = Buffer.from(sign(config.hashSecret, canonicalQuery(params)), 'hex')
  const actual = Buffer.from(received.toLowerCase(), 'hex')
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null
  if (params.vnp_TmnCode !== config.tmnCode) return null

  const rawAmount = params.vnp_Amount ?? ''
  if (!/^\d{3,18}$/.test(rawAmount) || !rawAmount.endsWith('00')) return null
  const txnRef = params.vnp_TxnRef ?? ''
  if (!/^[a-f0-9]{32}$/.test(txnRef)) return null
  const responseCode = params.vnp_ResponseCode ?? ''
  const transactionStatus = params.vnp_TransactionStatus ?? ''
  return {
    txnRef,
    amount: Number(rawAmount.slice(0, -2)),
    responseCode,
    transactionStatus,
    transactionNo: params.vnp_TransactionNo ?? '',
    bankCode: params.vnp_BankCode ?? '',
    payDate: params.vnp_PayDate ?? '',
    succeeded: responseCode === '00' && transactionStatus === '00',
    cancelledByCustomer: responseCode === '24',
  }
}

/** A VNPay transaction reference is the payment attempt id without dashes. */
export function attemptTxnRef(attemptId: string): string {
  return attemptId.replace(/-/g, '').toLowerCase()
}

export function txnRefAttemptId(txnRef: string): string {
  return [
    txnRef.slice(0, 8),
    txnRef.slice(8, 12),
    txnRef.slice(12, 16),
    txnRef.slice(16, 20),
    txnRef.slice(20),
  ].join('-')
}

/** VNPay expects local Vietnam time (GMT+7) as yyyyMMddHHmmss. */
export function formatVnpayDate(date: Date): string {
  const local = new Date(date.getTime() + 7 * 60 * 60 * 1000)
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    String(local.getUTCFullYear()) +
    pad(local.getUTCMonth() + 1) +
    pad(local.getUTCDate()) +
    pad(local.getUTCHours()) +
    pad(local.getUTCMinutes()) +
    pad(local.getUTCSeconds())
  )
}

function canonicalQuery(params: Record<string, string>): string {
  return Object.keys(params)
    .map((key) => encodeURIComponent(key))
    .sort()
    .map((key) => {
      const value = params[decodeURIComponent(key)] ?? ''
      return `${key}=${encodeURIComponent(value).replace(/%20/g, '+')}`
    })
    .join('&')
}

function sign(secret: string, data: string): string {
  return createHmac('sha512', secret).update(Buffer.from(data, 'utf8')).digest('hex')
}
