import { NextFunction, Request, Response } from 'express'
import { body, param, validationResult } from 'express-validator'

const handleValidationError = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const errors = validationResult(req)

  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Données invalides',
      errors: errors.array().map((error) => ({
        message: error.msg,
        field: error.type === 'field' ? error.path : undefined,
      })),
    })
  }

  next()
}

const isValidInteger = (value: unknown, min: number): boolean => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return false
  }

  if (!/^\d+$/.test(String(value))) {
    return false
  }

  const number = Number(value)

  return Number.isSafeInteger(number) && number >= min
}

const requiredText = (field: string, label: string, maxLength = 100) =>
  body(field)
    .isString()
    .withMessage(`${label} doit être une chaîne de caractères`)
    .bail()
    .trim()
    .notEmpty()
    .withMessage(`${label} est obligatoire`)
    .bail()
    .isLength({ max: maxLength })
    .withMessage(`${label} : ${maxLength} caractères maximum`)

export const validateMyUserRequest = [
  requiredText('name', 'Le nom'),
  requiredText('addressLine1', "L'adresse", 200),
  requiredText('city', 'La ville'),
  requiredText('country', 'Le pays'),
  requiredText('zipCode', 'Le code postal', 20),

  handleValidationError,
]

export const validateMyRestaurantRequest = [
  requiredText('restaurantName', 'Le nom du restaurant'),
  requiredText('city', 'La ville'),
  requiredText('country', 'Le pays'),

  body('deliveryPrice')
    .custom((value) => isValidInteger(value, 0))
    .withMessage('Le prix de livraison doit être un entier positif ou nul')
    .bail()
    .toInt(),

  body('estimatedDeliveryTime')
    .custom((value) => isValidInteger(value, 1))
    .withMessage(
      'Le délai de livraison doit être un entier strictement positif',
    )
    .bail()
    .toInt(),

  body('cuisines')
    .isArray({ min: 1, max: 30 })
    .withMessage('Sélectionnez entre 1 et 30 types de cuisine'),

  requiredText('cuisines.*', 'Le type de cuisine'),

  body('menuItems')
    .isArray({ min: 1, max: 100 })
    .withMessage('Le restaurant doit proposer entre 1 et 100 plats'),

  body('menuItems.*')
    .isObject({ strict: true })
    .withMessage('Le format du plat est invalide'),

  requiredText('menuItems.*.name', 'Le nom du plat'),

  body('menuItems.*.price')
    .custom((value) => isValidInteger(value, 1))
    .withMessage('Le prix du plat doit être un entier strictement positif')
    .bail()
    .toInt(),

  body('menuItems.*._id')
    .optional()
    .isString()
    .bail()
    .matches(/^[a-f\d]{24}$/i)
    .withMessage('Identifiant du plat invalide'),

  handleValidationError,
]

export const validateSearchRestaurantRequest = [
  param('city')
    .isString()
    .bail()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Le paramètre de la ville est invalide'),

  handleValidationError,
]

export const validateGetRestaurantRequest = [
  param('restaurantId')
    .isString()
    .bail()
    .matches(/^[a-f\d]{24}$/i)
    .withMessage('Identifiant du restaurant invalide'),

  handleValidationError,
]
