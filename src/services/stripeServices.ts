import Stripe from 'stripe'

const STRIPE_API_KEY = process.env.STRIPE_API_KEY
const FRONTEND_URL = process.env.FRONTEND_URL

if (!STRIPE_API_KEY || !FRONTEND_URL) {
  throw new Error('Configuration Stripe manquante')
}

const STRIPE = new Stripe(STRIPE_API_KEY)
type PricedCartItem = {
  menuItemId: string
  name: string
  quantity: number
  price: number
}

const createLineItems = (
  cartItems: PricedCartItem[],
): Stripe.Checkout.SessionCreateParams.LineItem[] => {
  return cartItems.map((cartItem) => ({
    price_data: {
      currency: 'eur',
      unit_amount: cartItem.price,
      product_data: {
        name: cartItem.name,
      },
    },
    quantity: cartItem.quantity,
  }))
}

const createSession = async (
  lineItems: Stripe.Checkout.SessionCreateParams.LineItem[],
  orderId: string,
  deliveryPrice: number,
  restaurantId: string,
) => {
  const sessionData = await STRIPE.checkout.sessions.create(
    {
      line_items: lineItems,
      shipping_options: [
        {
          shipping_rate_data: {
            display_name: 'livraison',
            type: 'fixed_amount',
            fixed_amount: { amount: deliveryPrice, currency: 'eur' },
          },
        },
      ],
      mode: 'payment',
      payment_method_types: ['card'],
      metadata: {
        orderId,
        restaurantId,
      },
      success_url: `${FRONTEND_URL}/commande-statut?succes=true&orderId=${orderId}`,
      cancel_url: `${FRONTEND_URL}/detail/${restaurantId}?annule=true`,
    },
    {
      idempotencyKey: `checkout-${orderId}`,
    },
  )

  return sessionData
}

export default { createLineItems, createSession }
