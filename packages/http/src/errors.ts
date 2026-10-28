import type { NextFunction, Request, Response } from 'express'

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export function errorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (response.headersSent) {
    next(error)
    return
  }

  const requestId = String(response.locals.requestId ?? '')
  let status = 500
  let code = 'INTERNAL_ERROR'
  let message = 'An unexpected error occurred.'

  if (error instanceof HttpError) {
    status = error.status
    code = error.code
    message = error.message
  } else if (isBodyParserError(error)) {
    status = error.status
    code = status === 413 ? 'REQUEST_TOO_LARGE' : 'INVALID_JSON'
    message = status === 413 ? 'The request body is too large.' : 'The request body is invalid.'
  } else {
    writeLog({
      level: 'error',
      event: 'request.unhandled_error',
      requestId,
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
  }

  response.status(status).json({ error: { code, message, requestId } })
}

function isBodyParserError(error: unknown): error is Error & { status: number; type: string } {
  if (!(error instanceof Error)) return false
  const candidate = error as Error & { status?: unknown; type?: unknown }
  return (
    typeof candidate.status === 'number' &&
    (candidate.type === 'entity.parse.failed' || candidate.type === 'entity.too.large')
  )
}

export function writeLog(record: Record<string, string | number | undefined>): void {
  process.stdout.write(JSON.stringify({ timestamp: new Date().toISOString(), ...record }) + '\n')
}
