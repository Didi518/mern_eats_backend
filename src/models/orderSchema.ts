import mongoose from 'mongoose'

const orderSchema = new mongoose.Schema({
  restaurant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant',
    required: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  deliveryDetails: {
    email: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    addressLine1: {
      type: String,
      required: true,
    },
    zipCode: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      required: true,
    },
    country: {
      type: String,
      required: true,
    },
  },
  cartItems: [
    {
      menuItemId: {
        type: String,
        required: true,
      },
      quantity: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isSafeInteger,
      },
      name: {
        type: String,
        required: true,
      },
      price: {
        type: Number,
        required: true,
        min: 1,
        validate: Number.isSafeInteger,
      },
    },
  ],
  totalAmount: {
    type: Number,
    required: true,
    min: 0,
    validate: Number.isSafeInteger,
  },
  deliveryPrice: {
    type: Number,
    required: true,
    min: 0,
  },
  estimatedDeliveryTime: {
    type: Number,
    required: true,
    min: 1,
  },
  currency: {
    type: String,
    enum: ['eur'],
    default: 'eur',
  },
  stripeSessionId: {
    type: String,
    unique: true,
    sparse: true,
  },
  paidAt: Date,
  status: {
    type: String,
    enum: ['commandée', 'réglée', 'enCours', 'livraisonEnRoute', 'livrée'],
    required: true,
  },
  createdAt: { type: Date, default: Date.now },
})

const Order = mongoose.model('Order', orderSchema)

orderSchema.index({ user: 1, createdAt: -1 })
orderSchema.index({ restaurant: 1, createdAt: -1 })
export default Order
