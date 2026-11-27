import { Request, Response } from 'express'

import User from '../models/user'

const getCurrentUser = async (req: Request, res: Response) => {
  try {
    const currentUser = await User.findOne({ _id: req.userId })

    if (!currentUser) {
      return res.status(404).json({ message: 'Utilisateur introuvable' })
    }

    res.json(currentUser)
  } catch (error) {
    console.log(error)
    return res.status(500).json({ message: 'Une erreur est survenue' })
  }
}

const createCurrentUser = async (req: Request, res: Response) => {
  try {
    const auth0Id = req.auth?.payload.sub

    if (!auth0Id) {
      return res.sendStatus(401)
    }

    const existingUser = await User.findOne({ auth0Id })

    if (existingUser) {
      return res.status(200).send()
    }

    const email =
      req.auth?.payload[`${process.env.AUTH0_CLAIM_NAMESPACE}/email`]

    if (typeof email !== 'string' || !email) {
      return res.status(403).json({
        message: 'Une adresse email vérifiée est requise',
      })
    }

    const newUser = new User({
      auth0Id,
      email,
    })

    await newUser.save()

    return res.status(201).json(newUser.toObject())
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    ) {
      return res.status(200).send()
    }

    console.error(error)

    return res.status(500).json({
      message: 'Echec lors de la création du compte',
    })
  }
}

const updateCurrentUser = async (req: Request, res: Response) => {
  try {
    const { name, addressLine1, country, city, zipCode } = req.body
    const user = await User.findById(req.userId)

    if (!user) {
      return res.status(404).json({ message: 'Utilisateur introuvable' })
    }

    user.name = name
    user.addressLine1 = addressLine1
    user.zipCode = zipCode
    user.city = city
    user.country = country

    await user.save()
    res.send(user)
  } catch (error) {
    console.log(error)
    res
      .status(500)
      .json({ message: "Erreur lors de la mise à jour de l'utilisateur" })
  }
}

export default { getCurrentUser, createCurrentUser, updateCurrentUser }
