import { PrismaClient, RolSistema } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Iniciando seed de la base de datos...')

  // Crear usuario i+d por defecto
  const hashedPassword = await bcrypt.hash('Sintecrom', 10)

  const usuarioID = await prisma.usuario.upsert({
    where: { username: 'i+d' },
    update: {},
    create: {
      username: 'i+d',
      nombre: 'i+d',
      password: hashedPassword,
      rol: RolSistema.DIRECTOR_PROYECTOS,
      activo: true,
    },
  })

  console.log('Usuario i+d creado:', usuarioID.username)

  console.log('')
  console.log('========================================')
  console.log('Seed completado exitosamente!')
  console.log('========================================')
  console.log('')
  console.log('Usuario inicial:')
  console.log('  - Usuario: i+d')
  console.log('  - Password: Sintecrom')
  console.log('  - Rol: Director de Proyectos')
  console.log('')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
