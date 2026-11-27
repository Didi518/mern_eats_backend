import { Request, Response } from 'express'
import mongoose from 'mongoose'

import Restaurant from '../models/restaurant'
import Order from '../models/orderSchema'
import uploadImage from '../services/uploadImage'

type MenuItemData = {
  _id?: mongoose.Types.ObjectId
  name: string
  price: number
}

const normalizeMenuItems = (
  input: unknown,
  existingIds: Set<string> = new Set(),
): MenuItemData[] | null => {
  if (!Array.isArray(input) || input.length === 0) {
    return null
  }

  const menuItems: MenuItemData[] = []
  const seenIds = new Set<string>()

  for (const item of input) {
    if (!item || typeof item !== 'object') {
      return null
    }

    if (typeof item.name !== 'string' || !item.name.trim()) {
      return null
    }

    if (typeof item.price !== 'string' && typeof item.price !== 'number') {
      return null
    }

    if (!/^\d+$/.test(String(item.price))) {
      return null
    }

    const price = Number(item.price)

    if (!Number.isSafeInteger(price) || price < 1) {
      return null
    }

    const menuItem: MenuItemData = {
      name: item.name.trim(),
      price,
    }

    if (item._id !== undefined) {
      if (
        typeof item._id !== 'string' ||
        !mongoose.isObjectIdOrHexString(item._id)
      ) {
        return null
      }

      const id = item._id.toLowerCase()

      if (!existingIds.has(id) || seenIds.has(id)) {
        return null
      }

      seenIds.add(id)
      menuItem._id = new mongoose.Types.ObjectId(id)
    }

    menuItems.push(menuItem)
  }

  return menuItems
}

const getMyRestaurant = async (req: Request, res: Response) => {
  try {
    const restaurant = await Restaurant.findOne({ user: req.userId })

    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant introuvable' })
    }

    res.json(restaurant)
  } catch (error) {
    console.log(error)
    res
      .status(500)
      .json({ message: 'Erreur lors de la récupération du restaurant' })
  }
}

const createMyRestaurant = async (req: Request, res: Response) => {
  try {
    const existingRestaurant = await Restaurant.findOne({
      user: req.userId,
    })

    if (existingRestaurant) {
      return res.status(409).json({
        message: "Restaurant de l'utilisateur déjà enregistré",
      })
    }

    const menuItems = normalizeMenuItems(req.body.menuItems)

    if (!menuItems) {
      return res.status(400).json({
        message: 'Menu invalide',
      })
    }

    if (!req.file) {
      return res.status(400).json({
        message: "L'image du restaurant est requise",
      })
    }

    const imageUrl = await uploadImage(req.file)

    const restaurant = new Restaurant({
      user: req.userId,
      restaurantName: req.body.restaurantName,
      city: req.body.city,
      country: req.body.country,
      deliveryPrice: req.body.deliveryPrice,
      estimatedDeliveryTime: req.body.estimatedDeliveryTime,
      cuisines: req.body.cuisines,
      menuItems,
      imageUrl,
      lastUpdated: new Date(),
    })

    await restaurant.save()

    return res.status(201).send(restaurant)
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        message: "Restaurant de l'utilisateur déjà enregistré",
      })
    }

    console.error(error)

    return res.status(500).json({
      message: 'Une erreur est survenue',
    })
  }
}

const updateMyRestaurant = async (req: Request, res: Response) => {
  try {
    const restaurant = await Restaurant.findOne({
      user: req.userId,
    })

    if (!restaurant) {
      return res.status(404).json({
        message: 'Restaurant introuvable',
      })
    }

    const existingIds = new Set(
      restaurant.menuItems.map((item) => item._id.toString()),
    )

    const menuItems = normalizeMenuItems(req.body.menuItems, existingIds)

    if (!menuItems) {
      return res.status(400).json({
        message: 'Menu invalide',
      })
    }

    restaurant.restaurantName = req.body.restaurantName
    restaurant.city = req.body.city
    restaurant.country = req.body.country
    restaurant.deliveryPrice = req.body.deliveryPrice
    restaurant.estimatedDeliveryTime = req.body.estimatedDeliveryTime
    restaurant.cuisines = req.body.cuisines

    restaurant.set('menuItems', menuItems)

    restaurant.lastUpdated = new Date()

    if (req.file) {
      const imageUrl = await uploadImage(req.file)
      restaurant.imageUrl = imageUrl
    }

    await restaurant.save()

    return res.status(200).send(restaurant)
  } catch (error) {
    console.error(error)

    return res.status(500).json({
      message: 'Une erreur est survenue',
    })
  }
}

const getMyRestaurantOrders = async (req: Request, res: Response) => {
  try {
    const restaurant = await Restaurant.findOne({
      user: req.userId,
    })

    if (!restaurant) {
      return res.status(404).json({
        message: 'Restaurant introuvable',
      })
    }

    const orders = await Order.find({
      restaurant: restaurant._id,
      status: {
        $in: ['réglée', 'enCours', 'livraisonEnRoute', 'livrée'],
      },
    })
      .populate('restaurant')
      .sort({ createdAt: -1 })

    return res.json(orders)
  } catch (error) {
    console.error(error)

    return res.status(500).json({
      message: 'Une erreur est survenue',
    })
  }
}

const updateOrderStatus = async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params
    const { status } = req.body

    if (!mongoose.isObjectIdOrHexString(orderId)) {
      return res.status(400).json({
        message: 'Identifiant de commande invalide',
      })
    }

    let previousStatus: string

    switch (status) {
      case 'enCours':
        previousStatus = 'réglée'
        break

      case 'livraisonEnRoute':
        previousStatus = 'enCours'
        break

      case 'livrée':
        previousStatus = 'livraisonEnRoute'
        break

      default:
        return res.status(400).json({
          message: 'Statut non autorisé',
        })
    }

    const restaurant = await Restaurant.findOne({
      user: req.userId,
    })

    if (!restaurant) {
      return res.status(404).json({
        message: 'Restaurant introuvable',
      })
    }

    const order = await Order.findOneAndUpdate(
      {
        _id: orderId,
        restaurant: restaurant._id,
        status: previousStatus,
      },
      {
        $set: { status },
      },
      {
        new: true,
        runValidators: true,
      },
    )

    if (!order) {
      return res.status(409).json({
        message: 'Commande inaccessible ou transition invalide',
      })
    }

    return res.status(200).json(order)
  } catch (error) {
    console.error(error)

    return res.status(500).json({
      message: 'Echec lors de la mise à jour du statut',
    })
  }
}

export default {
  updateOrderStatus,
  getMyRestaurantOrders,
  getMyRestaurant,
  createMyRestaurant,
  updateMyRestaurant,
}
