import { z } from 'zod'

const objectId = z.string().regex(/^[a-f\d]{24}$/i)

export const checkoutSchema = z.object({
  restaurantId: objectId,

  cartItems: z
    .array(
      z.object({
        menuItemId: objectId,
        quantity: z
          .string()
          .regex(/^[1-9]\d?$/)
          .transform(Number)
          .pipe(z.number().int().min(1).max(20)),
      }),
    )
    .min(1)
    .max(50),

  deliveryDetails: z.object({
    name: z.string().trim().min(1).max(100),
    addressLine1: z.string().trim().min(1).max(200),
    zipCode: z.string().trim().min(1).max(20),
    city: z.string().trim().min(1).max(100),
    country: z.string().trim().min(1).max(100),
  }),
})

export type ValidatedCheckout = z.output<typeof checkoutSchema>
