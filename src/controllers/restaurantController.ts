import { Request, Response } from 'express'
import mongoose, { FilterQuery } from 'mongoose'

import Restaurant from '../models/restaurant'
import { resolveCities } from '../utils/search'
import { getPagination } from '../utils/pagination'

const escapeRegex = (value: string) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const getRestaurant = async (req: Request, res: Response) => {
  try {
    const { restaurantId } = req.params

    if (!mongoose.isObjectIdOrHexString(restaurantId)) {
      return res.status(400).json({
        message: 'Identifiant de restaurant invalide',
      })
    }

    const restaurant = await Restaurant.findById(restaurantId)

    if (!restaurant) {
      return res.status(404).json({
        message: 'Restaurant introuvable',
      })
    }

    return res.json(restaurant)
  } catch (error) {
    console.error(error)

    return res.status(500).json({
      message: 'Une erreur est survenue',
    })
  }
}

const searchRestaurants = async (req: Request, res: Response) => {
  try {
    const city = req.params.city.trim()

    const {
      searchQuery = '',
      selectedCuisines = '',
      sortOption = 'bestMatch',
    } = req.query

    if (
      !city ||
      city.length > 100 ||
      typeof searchQuery !== 'string' ||
      searchQuery.length > 100 ||
      typeof selectedCuisines !== 'string' ||
      selectedCuisines.length > 500 ||
      typeof sortOption !== 'string'
    ) {
      return res.status(400).json({
        message: 'Paramètres de recherche invalides',
      })
    }

    const availableCities = await Restaurant.distinct('city')

    const matchedCities = resolveCities(city, availableCities)

    const query: FilterQuery<InstanceType<typeof Restaurant>> = {
      city: { $in: matchedCities },
    }

    if (selectedCuisines) {
      const cuisinesArray = selectedCuisines
        .split(',')
        .map((cuisine) => cuisine.trim())
        .filter(Boolean)
        .map((cuisine) => new RegExp(`^${escapeRegex(cuisine)}$`, 'i'))

      if (cuisinesArray.length > 0) {
        query.cuisines = { $all: cuisinesArray }
      }
    }

    if (searchQuery.trim()) {
      const searchRegex = new RegExp(escapeRegex(searchQuery.trim()), 'i')

      query.$or = [
        { restaurantName: searchRegex },
        { cuisines: { $in: [searchRegex] } },
      ]
    }

    let sort: Record<string, 1 | -1>

    switch (sortOption) {
      case 'deliveryPrice':
        sort = { deliveryPrice: 1, _id: 1 }
        break

      case 'estimatedDeliveryTime':
        sort = { estimatedDeliveryTime: 1, _id: 1 }
        break

      case 'restaurantName':
        sort = { restaurantName: 1, _id: 1 }
        break

      case 'bestMatch':
      case 'lastUpdated':
        sort = { lastUpdated: -1, _id: -1 }
        break

      default:
        return res.status(400).json({
          message: 'Option de tri invalide',
        })
    }

    const totalItems = await Restaurant.countDocuments(query)

    const pagination = getPagination(req.query.page, totalItems, 10)

    const restaurants = await Restaurant.find(query)
      .sort(sort)
      .skip(pagination.offset)
      .limit(pagination.limit)
      .lean()

    return res.json({
      data: restaurants,
      pagination,
    })
  } catch (error) {
    console.error(error)

    return res.status(500).json({
      message: 'Une erreur est survenue',
    })
  }
}

export default { getRestaurant, searchRestaurants }
