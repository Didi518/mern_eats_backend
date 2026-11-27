import mongoose from 'mongoose'

export const menuItemsSchema = new mongoose.Schema({
  _id: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    default: () => new mongoose.Types.ObjectId(),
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
})

const restaurantSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    restaurantName: {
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
    deliveryPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
    estimatedDeliveryTime: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },
    cuisines: [
      {
        type: String,
        required: true,
      },
    ],
    menuItems: [menuItemsSchema],
    imageUrl: {
      type: String,
      required: true,
    },
    imagePublicId: {
      type: String,
    },
    lastUpdated: {
      type: Date,
      required: true,
    },
  },
  {
    optimisticConcurrency: true,
  },
)

const Restaurant = mongoose.model('Restaurant', restaurantSchema)

export default Restaurant
