import process from 'node:process'
import { Volume } from '../modules/catalog/entities/volume.entity.js'
import { AppDataSource } from './data-source.js'

async function main(): Promise<void> {
  await AppDataSource.initialize()

  try {
    const repository = AppDataSource.getRepository(Volume)

    const volumes = await repository.find({
      order: {
        position: 'ASC',
      },
    })

    console.log('Connected to PostgreSQL')
    console.log('Volumes:', volumes)
  }
  finally {
    await AppDataSource.destroy()
  }
}

main().catch((error: unknown) => {
  console.error('Database check failed:', error)
  process.exitCode = 1
})
