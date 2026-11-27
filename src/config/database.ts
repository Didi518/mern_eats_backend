import mongoose from 'mongoose'

const connectDatabase = async () => {
  const connectionString = process.env.MONGODB_CONNECTION_STRING
  const password = process.env.MONGODB_PASSWORD

  if (!connectionString || !password) {
    throw new Error('Configuration MongoDB manquante')
  }

  const uri = connectionString.replace(
    '<password>',
    encodeURIComponent(password),
  )

  await mongoose.connect(uri)
}

export default connectDatabase
