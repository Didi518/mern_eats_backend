import express from 'express'

import { jwtCheck, jwtParse } from '../middlewares/auth'
import orderController from '../controllers/orderController'

const router = express.Router()

router.get('/', jwtCheck, jwtParse, orderController.getMyOrders)

router.get('/:orderId', jwtCheck, jwtParse, orderController.getMyOrderById)

router.post(
  '/checkout/create-checkout-session',
  jwtCheck,
  jwtParse,
  orderController.createCheckoutSession,
)

router.post('/checkout/webhook', orderController.stripeWebhookHandler)

export default router
