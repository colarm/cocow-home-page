import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const connectionString = process.env.DATABASE_URL || 'postgresql://cocow_user:cocow_pass@localhost:5432/cocow'

// Let Prisma own the pool so $disconnect() closes its connections.
const adapter = new PrismaPg({
  connectionString,
  // Ensure password is properly parsed as string
  password: String(new URL(connectionString).password)
})

const prisma = new PrismaClient({ adapter })

export default prisma
