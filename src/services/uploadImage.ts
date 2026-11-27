import cloudinary from 'cloudinary'

export type UploadedImage = {
  imageUrl: string
  imagePublicId: string
}

const uploadImage = (file: Express.Multer.File): Promise<UploadedImage> => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.v2.uploader.upload_stream(
      {
        resource_type: 'image',
        allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        use_filename: false,
        overwrite: false,
      },
      (error, result) => {
        if (error) {
          return reject(error)
        }

        if (!result?.secure_url || !result.public_id) {
          return reject(new Error('Réponse Cloudinary invalide'))
        }

        resolve({
          imageUrl: result.secure_url,
          imagePublicId: result.public_id,
        })
      },
    )

    uploadStream.on('error', reject)
    uploadStream.end(file.buffer)
  })
}

export const deleteImage = async (publicId: string): Promise<void> => {
  const response = await cloudinary.v2.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  })

  if (response.result !== 'ok' && response.result !== 'not found') {
    throw new Error('Suppression Cloudinary impossible')
  }
}

export default uploadImage
