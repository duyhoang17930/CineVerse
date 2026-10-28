import { timingSafeEqual } from 'node:crypto'
import type { Pool } from '@cineverse/database'
import { HttpError } from '@cineverse/http'
import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import type { SupportConfig } from './config.js'
import {
  addSupportCaseNote,
  changeSupportCaseStatus,
  listSupportCases,
  readSupportCase,
  submitSupportCase,
} from './repository.js'
import { requireSupportStaff } from './staff-auth.js'

export function registerSupportRoutes(app: Express, pool: Pool, config: SupportConfig): void {
  app.use('/internal/v1/support', requireToken(config.serviceToken))
  app.use('/internal/v1/support/staff', requireStaffToken(config.staffServiceToken))
  app.use('/internal/v1/support/staff', (_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store')
    next()
  })

  app.post('/internal/v1/support/cases', async (request, response) => {
    const parsed = z
      .object({
        name: z.string().trim().min(1).max(100),
        email: z.string().trim().email().max(254),
        phone: z
          .string()
          .trim()
          .regex(/^\+?[0-9 ()-]{7,19}$/)
          .optional(),
        message: z.string().trim().min(10).max(3000),
        consentAccepted: z.literal(true),
        website: z.string().max(200).optional(),
      })
      .strict()
      .safeParse(request.body)
    if (!parsed.success) {
      throw new HttpError(
        400,
        'SUPPORT_CASE_INVALID',
        'Check the contact information, message and consent selection.',
      )
    }
    response.setHeader('Cache-Control', 'no-store')
    if (parsed.data.website?.trim()) {
      response.status(202).json({ data: { status: 'received' } })
      return
    }
    const result = await submitSupportCase(
      pool,
      config,
      {
        name: parsed.data.name,
        email: parsed.data.email,
        ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
        message: parsed.data.message,
      },
      idempotencyKey(request),
    )
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.status(202).json({ data: { status: 'received', reference: result.reference } })
  })

  app.get('/internal/v1/support/staff/cases', async (request, response) => {
    const query = z
      .object({
        status: z.enum(['new', 'in_progress', 'resolved', 'spam']).optional(),
        cursor: z.string().uuid().optional(),
        reference: z.string().uuid().optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      })
      .strict()
      .safeParse(request.query)
    if (!query.success) throw new HttpError(400, 'QUERY_INVALID', 'Check the case filters.')
    const staffId = await requireSupportStaff(request, response, config, 'support.cases.read')
    response.setHeader('Cache-Control', 'no-store')
    const rows = await listSupportCases(
      pool,
      {
        status: query.data.status,
        cursor: query.data.cursor,
        reference: query.data.reference,
        limit: query.data.limit + 1,
      },
      staffId,
    )
    const cases = rows.slice(0, query.data.limit)
    response.json({
      data: cases,
      page: {
        limit: query.data.limit,
        nextCursor: rows.length > query.data.limit ? (cases.at(-1)?.id ?? null) : null,
      },
    })
  })

  app.get('/internal/v1/support/staff/cases/:id', async (request, response) => {
    const staffId = await requireSupportStaff(request, response, config, 'support.cases.read')
    response.setHeader('Cache-Control', 'no-store')
    const supportCase = await readSupportCase(pool, parseUuid(request.params.id), staffId)
    if (!supportCase) throw new HttpError(404, 'CASE_NOT_FOUND', 'The support case was not found.')
    response.json({ data: supportCase })
  })

  app.patch('/internal/v1/support/staff/cases/:id/status', async (request, response) => {
    const parsed = z
      .object({ status: z.enum(['new', 'in_progress', 'resolved', 'spam']) })
      .strict()
      .safeParse(request.body)
    if (!parsed.success)
      throw new HttpError(400, 'CASE_STATUS_INVALID', 'Choose a valid case status.')
    const actorId = await requireSupportStaff(request, response, config, 'support.cases.manage')
    const supportCase = await changeSupportCaseStatus(
      pool,
      parseUuid(request.params.id),
      actorId,
      parsed.data.status,
    )
    if (!supportCase) throw new HttpError(404, 'CASE_NOT_FOUND', 'The support case was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: supportCase })
  })

  app.post('/internal/v1/support/staff/cases/:id/notes', async (request, response) => {
    const parsed = z
      .object({ note: z.string().trim().min(1).max(2000) })
      .strict()
      .safeParse(request.body)
    if (!parsed.success)
      throw new HttpError(400, 'CASE_NOTE_INVALID', 'Enter a note up to 2000 characters.')
    const caseId = parseUuid(request.params.id)
    const staff = await requireSupportStaff(request, response, config, 'support.cases.notes')
    const result = await addSupportCaseNote(
      pool,
      caseId,
      staff,
      parsed.data.note,
      idempotencyKey(request),
      config.dataHashSecret,
    )
    if (!result) {
      throw new HttpError(404, 'CASE_NOT_FOUND', 'The support case was not found.')
    }
    if (result === 'replayed') response.setHeader('Idempotent-Replay', 'true')
    response.setHeader('Cache-Control', 'no-store')
    response.status(201).json({ data: { status: 'added' } })
  })
}

function requireToken(expectedToken: string) {
  const expected = Buffer.from(expectedToken)
  return (request: Request, _response: Response, next: NextFunction) => {
    const supplied = request.header('x-cineverse-service-token')
    const actual = supplied ? Buffer.from(supplied) : Buffer.alloc(0)
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      next(new HttpError(401, 'SERVICE_AUTH_REQUIRED', 'Service authentication is required.'))
      return
    }
    next()
  }
}

function requireStaffToken(expectedToken: string) {
  const expected = Buffer.from(expectedToken)
  return (request: Request, _response: Response, next: NextFunction) => {
    const supplied = request.header('x-cineverse-staff-token')
    const actual = supplied ? Buffer.from(supplied) : Buffer.alloc(0)
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      next(new HttpError(401, 'STAFF_AUTH_REQUIRED', 'Staff authentication is required.'))
      return
    }
    next()
  }
}

function idempotencyKey(request: Request): string {
  const parsed = z
    .string()
    .min(16)
    .max(128)
    .regex(/^[-A-Za-z0-9_.:]+$/)
    .safeParse(request.header('idempotency-key'))
  if (!parsed.success) {
    throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
  }
  return parsed.data
}

function parseUuid(value: string): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'INVALID_ID', 'A valid case ID is required.')
  return parsed.data
}
