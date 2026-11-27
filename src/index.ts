import 'dotenv/config'
import express, { Request, Response } from 'express'
import cors from 'cors'
import mongoose from 'mongoose'

import connectDatabase from './config/database'
import corsOptions from './config/corsOptions'
import cloudinaryConfig from './config/cloudinary'
import errorHandler from './middlewares/errorHandler'
import { logEvents, logger } from './utils/logger'

import myUserRoute from './routes/myUserRoute'
import myRestaurantRoute from './routes/myRestaurantRoute'
import restaurantRoute from './routes/restaurantRoute'
import orderRoute from './routes/orderRoute'

const app = express()

const PORT = process.env.PORT || 5000

console.log(`Environnement : ${process.env.NODE_ENV || 'development'}`)

cloudinaryConfig

app.use(logger)

app.use(cors(corsOptions))

app.use(
  '/api/v1/order/checkout/webhook',
  express.raw({ type: 'application/json' }),
)

app.use(express.json())

app.get('/health', (_req: Request, res: Response) => {
  const isConnected = mongoose.connection.readyState === 1

  return res.status(isConnected ? 200 : 503).json({
    status: isConnected ? 'ok' : 'unavailable',
    database: isConnected ? 'connected' : 'disconnected',
  })
})

app.use('/api/v1/my/user', myUserRoute)
app.use('/api/v1/my/restaurant', myRestaurantRoute)
app.use('/api/v1/restaurant', restaurantRoute)
app.use('/api/v1/order', orderRoute)

app.use((_req, res) => {
  res.status(404).json({
    message: 'Route introuvable',
  })
})
app.use(errorHandler)

const startServer = async () => {
  try {
    await connectDatabase()

    console.log(`MongoDB connecté : ${mongoose.connection.host}`)

    app.listen(PORT, () => {
      console.log(`Serveur connecté sur le port ${PORT}`)
    })
  } catch (error) {
    console.error('Impossible de démarrer le serveur', error)
    process.exit(1)
  }
}

mongoose.connection.on('error', (err) => {
  console.error('Erreur MongoDB :', err)

  logEvents(`${err.name}: ${err.message}`, 'mongoErrLog.log')
})

startServer()
