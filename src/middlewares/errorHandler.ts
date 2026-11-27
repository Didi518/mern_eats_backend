import { NextFunction, Request, Response } from 'express'

import { logEvents } from '../utils/logger'

type HttpError = Error & {
  status?: number
  statusCode?: number
}

const errorHandler = (
  err: HttpError,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  logEvents(
    `${err.name}: ${err.message}\t${req.method}\t${req.path}\t${req.headers.origin}`,
    'errLog.log',
  )

  console.error(err.stack)

  if (res.headersSent) {
    return next(err)
  }

  const errorStatus = err.status ?? err.statusCode ?? res.statusCode

  const status =
    Number.isInteger(errorStatus) && errorStatus >= 400 && errorStatus <= 599
      ? errorStatus
      : 500

  return res.status(status).json({
    message: status >= 500 ? 'Une erreur interne est survenue' : err.message,
  })
}

export default errorHandler
