import { NextFunction, Request, Response } from 'express'
import { format } from 'date-fns'
import { randomUUID } from 'node:crypto'
import path from 'path'
import fs from 'fs'
import fsPromises from 'fs/promises'

const logEvents = async (message: string, logFileName: string) => {
  const dateTime = format(new Date(), 'yyyyMMdd\tHH:mm:ss')
  const logItem = `${dateTime}\t${randomUUID()}\t${message}\n`

  try {
    if (!fs.existsSync(path.join(__dirname, '..', 'logs'))) {
      await fsPromises.mkdir(path.join(__dirname, '..', 'logs'))
    }
    await fsPromises.appendFile(
      path.join(__dirname, '..', 'logs', logFileName),
      logItem,
    )
  } catch (err) {
    console.log(err)
  }
}

const logger = (req: Request, res: Response, next: NextFunction) => {
  logEvents(
    `${req.method}\t${req.url}\t${req.headers.origin ?? 'no-origin'}`,
    'reqLog.log',
  )
  console.log(`${req.method} ${req.path}`)
  next()
}

export { logEvents, logger }
