import { NextFunction, Request, Response } from 'express'
import { auth } from 'express-oauth2-jwt-bearer'

import User from '../models/user'

declare global {
  namespace Express {
    interface Request {
      userId: string
      auth0Id: string
    }
  }
}

export const jwtCheck = auth({
  audience: process.env.AUTH0_AUDIENCE,
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL,
  tokenSigningAlg: 'RS256',
})

export const jwtParse = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const auth0Id = req.auth?.payload.sub

  if (!auth0Id) {
    return res.sendStatus(401)
  }

  try {
    const user = await User.findOne({ auth0Id })

    if (!user) {
      return res.sendStatus(401)
    }

    req.auth0Id = auth0Id
    req.userId = user._id.toString()

    next()
  } catch (error) {
    next(error)
  }
}
