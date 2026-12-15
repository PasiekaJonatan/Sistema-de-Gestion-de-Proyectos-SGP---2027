import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { validatePassword, validatePasswordChange } from '@/lib/validators/password'

// PATCH - Cambiar contraseña del usuario actual
export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const body = await request.json()
    const { passwordActual, passwordNueva, passwordConfirmar } = body

    // Validar campos requeridos
    if (!passwordActual || !passwordNueva || !passwordConfirmar) {
      return NextResponse.json(
        { error: 'Todos los campos son requeridos' },
        { status: 400 }
      )
    }

    // Obtener usuario actual
    const usuario = await prisma.usuario.findUnique({
      where: { id: session.user.id },
    })

    if (!usuario) {
      return NextResponse.json(
        { error: 'Usuario no encontrado' },
        { status: 404 }
      )
    }

    // Verificar contraseña actual
    const passwordMatch = await bcrypt.compare(passwordActual, usuario.password)
    if (!passwordMatch) {
      return NextResponse.json(
        { error: 'La contraseña actual es incorrecta' },
        { status: 400 }
      )
    }

    // Validar nueva contraseña
    const validation = validatePasswordChange(passwordActual, passwordNueva, passwordConfirmar)
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      )
    }

    // Hashear nueva contraseña
    const hashedPassword = await bcrypt.hash(passwordNueva, 10)

    // Actualizar contraseña
    await prisma.usuario.update({
      where: { id: session.user.id },
      data: { password: hashedPassword },
    })

    return NextResponse.json({ message: 'Contraseña actualizada correctamente' })
  } catch (error) {
    console.error('Error al cambiar contraseña:', error)
    return NextResponse.json(
      { error: 'Error al cambiar la contraseña' },
      { status: 500 }
    )
  }
}
