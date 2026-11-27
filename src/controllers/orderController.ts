import Stripe from 'stripe'
import mongoose from 'mongoose'
import { Request, Response } from 'express'

import Restaurant from '../models/restaurant'
import User from '../models/user'
import Order from '../models/orderSchema'
import { getPagination } from '../utils/pagination'
import stripeServices from '../services/stripeServices'
import { checkoutSchema } from '../validators/checkoutSchema'

const STRIPE_API_KEY = process.env.STRIPE_API_KEY
const STRIPE_ENDPOINT_SECRET = process.env.STRIPE_WEBHOOK_SECRET

if (!STRIPE_API_KEY || !STRIPE_ENDPOINT_SECRET) {
  throw new Error('Configuration Stripe manquante')
}

const STRIPE = new Stripe(STRIPE_API_KEY)

const getMyOrderById = async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params

    if (!mongoose.isObjectIdOrHexString(orderId)) {
      return res.status(400).json({
        message: 'Identifiant de commande invalide',
      })
    }

    const order = await Order.findOne({
      _id: orderId,
      user: req.userId,
    }).populate('restaurant')

    if (!order) {
      return res.status(404).json({
        message: 'Commande introuvable',
      })
    }

    return res.json(order)
  } catch (error) {
    console.error(error)

    return res.status(500).json({
      message: 'Erreur lors de la récupération de la commande',
    })
  }
}

const getMyOrders = async (req: Request, res: Response) => {
  try {
    const filter = { user: req.userId }
    const totalItems = await Order.countDocuments(filter)
    const pagination = getPagination(req.query.page, totalItems, 5)

    const orders = await Order.find(filter)
      .populate('restaurant')
      .sort({ createdAt: -1, _id: -1 })
      .skip(pagination.offset)
      .limit(pagination.limit)

    return res.json({
      data: orders,
      pagination,
    })
  } catch (error) {
    console.error(error)

    return res.status(500).json({
      message: 'Une erreur est survenue',
    })
  }
}

const stripeWebhookHandler = async (req: Request, res: Response) => {
  const signature = req.headers['stripe-signature']

  if (typeof signature !== 'string') {
    return res.status(400).json({
      message: 'Signature Stripe manquante',
    })
  }

  if (!STRIPE_ENDPOINT_SECRET) {
    return res.sendStatus(500)
  }

  let event: Stripe.Event

  try {
    event = STRIPE.webhooks.constructEvent(
      req.body,
      signature,
      STRIPE_ENDPOINT_SECRET,
    )
  } catch (error) {
    console.error('Signature Stripe invalide', error)

    return res.status(400).json({
      message: 'Webhook Stripe invalide',
    })
  }

  if (event.type !== 'checkout.session.completed') {
    return res.sendStatus(200)
  }

  const session = event.data.object

  if (session.mode !== 'payment' || session.payment_status !== 'paid') {
    return res.sendStatus(200)
  }

  const orderId = session.metadata?.orderId

  if (!orderId || !/^[a-f\d]{24}$/i.test(orderId)) {
    return res.status(400).json({
      message: 'Identifiant de commande invalide',
    })
  }

  try {
    const order = await Order.findById(orderId)

    if (!order) {
      return res.status(404).json({
        message: 'Commande introuvable',
      })
    }

    if (
      session.amount_total === null ||
      order.stripeSessionId !== session.id ||
      order.totalAmount !== session.amount_total ||
      order.currency !== session.currency ||
      order.restaurant.toString() !== session.metadata?.restaurantId
    ) {
      console.error(
        'Incohérence entre la commande et la session Stripe',
        orderId,
      )

      return res.status(409).json({
        message: 'Paiement incohérent',
      })
    }

    await Order.updateOne(
      {
        _id: orderId,
        stripeSessionId: session.id,
        totalAmount: session.amount_total,
        currency: session.currency,
        status: 'commandée',
      },
      {
        $set: {
          status: 'réglée',
          paidAt: new Date(event.created * 1000),
        },
      },
      {
        runValidators: true,
      },
    )

    return res.sendStatus(200)
  } catch (error) {
    console.error('Erreur de traitement du webhook', error)

    return res.status(500).json({
      message: 'Erreur de traitement du paiement',
    })
  }
}

const createCheckoutSession = async (req: Request, res: Response) => {
  try {
    const result = checkoutSchema.safeParse(req.body)

    if (!result.success) {
      return res.status(400).json({
        message: 'Données de commande invalides',
      })
    }

    const checkout = result.data

    const restaurant = await Restaurant.findById(checkout.restaurantId)

    if (!restaurant) {
      return res.status(404).json({
        message: 'Restaurant introuvable',
      })
    }

    const user = await User.findById(req.userId)

    if (!user) {
      return res.sendStatus(401)
    }

    const cartItems = []
    const seenItems = new Set<string>()

    for (const cartItem of checkout.cartItems) {
      const menuItem = restaurant.menuItems.find(
        (item) => item._id.toString() === cartItem.menuItemId.toLowerCase(),
      )

      if (!menuItem) {
        return res.status(400).json({
          message: 'Un plat du panier est indisponible',
        })
      }

      const menuItemId = menuItem._id.toString()

      if (seenItems.has(menuItemId)) {
        return res.status(400).json({
          message: 'Le panier contient des doublons',
        })
      }

      seenItems.add(menuItemId)

      if (!Number.isSafeInteger(menuItem.price) || menuItem.price <= 0) {
        return res.status(409).json({
          message: 'Prix du menu invalide',
        })
      }

      cartItems.push({
        menuItemId,
        name: menuItem.name,
        price: menuItem.price,
        quantity: cartItem.quantity,
      })
    }

    const deliveryPrice = restaurant.deliveryPrice

    if (!Number.isSafeInteger(deliveryPrice) || deliveryPrice < 0) {
      return res.status(409).json({
        message: 'Frais de livraison invalides',
      })
    }

    const totalAmount =
      cartItems.reduce((total, item) => total + item.price * item.quantity, 0) +
      deliveryPrice

    if (
      !Number.isSafeInteger(totalAmount) ||
      totalAmount < 50 ||
      totalAmount > 100_000
    ) {
      return res.status(400).json({
        message: 'Montant de commande invalide',
      })
    }

    const newOrder = await Order.create({
      restaurant: restaurant._id,
      user: req.userId,
      status: 'commandée',

      deliveryDetails: {
        ...checkout.deliveryDetails,
        email: user.email,
      },

      cartItems,
      totalAmount,
      deliveryPrice,
      estimatedDeliveryTime: restaurant.estimatedDeliveryTime,
      currency: 'eur',
    })

    const lineItems = stripeServices.createLineItems(cartItems)

    const session = await stripeServices.createSession(
      lineItems,
      newOrder._id.toString(),
      deliveryPrice,
      restaurant._id.toString(),
    )

    if (!session.url) {
      throw new Error('URL de session Stripe manquante')
    }

    newOrder.stripeSessionId = session.id

    await newOrder.save()

    return res.json({
      url: session.url,
      orderId: newOrder._id.toString(),
    })
  } catch (error) {
    console.error(error)

    return res.status(500).json({
      message: 'Erreur lors de la création de session Stripe',
    })
  }
}

export default {
  getMyOrderById,
  getMyOrders,
  stripeWebhookHandler,
  createCheckoutSession,
}
