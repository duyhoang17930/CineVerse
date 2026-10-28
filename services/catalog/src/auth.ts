import { timingSafeEqual } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { HttpError } from '@cineverse/http'

export function requireInternalServiceToken(expectedToken: string) {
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
