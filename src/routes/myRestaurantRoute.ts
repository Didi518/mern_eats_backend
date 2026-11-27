import express from 'express'

import myRestaurantController from '../controllers/myRestaurantController'
import { uploadRestaurantImage } from '../middlewares/multer'
import { jwtCheck, jwtParse } from '../middlewares/auth'
import { validateMyRestaurantRequest } from '../middlewares/validation'

const router = express.Router()

router.get(
  '/order',
  jwtCheck,
  jwtParse,
  myRestaurantController.getMyRestaurantOrders,
)

router.patch(
  '/order/:orderId/status',
  jwtCheck,
  jwtParse,
  myRestaurantController.updateOrderStatus,
)

router
  .route('/')
  .get(jwtCheck, jwtParse, myRestaurantController.getMyRestaurant)
  .post(
    jwtCheck,
    jwtParse,
    uploadRestaurantImage,
    validateMyRestaurantRequest,
    myRestaurantController.createMyRestaurant,
  )
  .put(
    jwtCheck,
    jwtParse,
    uploadRestaurantImage,
    validateMyRestaurantRequest,
    myRestaurantController.updateMyRestaurant,
  )

export default router
