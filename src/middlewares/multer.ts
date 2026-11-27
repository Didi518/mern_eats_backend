import multer from 'multer'
import { RequestHandler } from 'express'

const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

const limits = {
  fileSize: 5 * 1024 * 1024,
  files: 1,
  fields: 350,
  parts: 352,
  fieldSize: 1024,
  fieldNameSize: 100,
  fieldNestingDepth: 2,
  fieldArrayIndexLimit: 100,
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits,

  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      return callback(
        Object.assign(new Error('Format d’image non autorisé'), {
          status: 415,
        }),
      )
    }

    callback(null, true)
  },
})

const hasValidImageSignature = (file: Express.Multer.File): boolean => {
  const { buffer, mimetype } = file

  switch (mimetype) {
    case 'image/jpeg':
      return (
        buffer.length >= 3 &&
        buffer[0] === 0xff &&
        buffer[1] === 0xd8 &&
        buffer[2] === 0xff
      )

    case 'image/png':
      return (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      )

    case 'image/webp':
      return (
        buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP'
      )

    default:
      return false
  }
}

const singleImageUpload = upload.single('imageFile')

export const uploadRestaurantImage: RequestHandler = (req, res, next) => {
  singleImageUpload(req, res, (error) => {
    if (error instanceof multer.MulterError) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400

      return next(Object.assign(error, { status }))
    }

    if (error) {
      return next(error)
    }

    if (req.file && !hasValidImageSignature(req.file)) {
      return next(
        Object.assign(new Error('Le contenu du fichier image est invalide'), {
          status: 415,
        }),
      )
    }

    next()
  })
}
