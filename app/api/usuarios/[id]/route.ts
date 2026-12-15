import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { z } from 'zod'

const updateUserSchema = z.object({
  nombre: z.string().min(2).optional(),
  username: z.string().min(2).optional(),
  password: z.string().min(6).optional(),
  rol: z.enum(['DIRECTOR_PROYECTOS', 'TEAM_LEADER', 'MIEMBRO_EQUIPO', 'STAKEHOLDER']).optional(),
  activo: z.boolean().optional(),
  action: z.enum(['RESET_PASSWORD']).optional(),
})

const DEFAULT_PASSWORD = 'Sintecrom'

// GET - Obtener usuario por ID
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = params

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const usuario = await prisma.usuario.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        nombre: true,
        rol: true,
        activo: true,
        createdAt: true,
        proyectos: {
          include: {
            proyecto: {
              select: {
                id: true,
                nombre: true,
                estado: true,
              },
            },
          },
        },
      },
    })

    if (!usuario) {
      return NextResponse.json(
        { error: 'Usuario no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json(usuario)
  } catch (error) {
    console.error('Error al obtener usuario:', error)
    return NextResponse.json(
      { error: 'Error al obtener usuario' },
      { status: 500 }
    )
  }
}

// PATCH - Actualizar usuario
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = params

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Solo Director de Proyectos puede editar usuarios (excepto su propio perfil)
    const isOwnProfile = session.user.id === id
    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'

    if (!isAdmin && !isOwnProfile) {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const body = await request.json()
    const validation = updateUserSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      )
    }

    const data = validation.data

    // Acción especial: RESET_PASSWORD (solo Director)
    if (data.action === 'RESET_PASSWORD') {
      if (!isAdmin) {
        return NextResponse.json(
          { error: 'Solo el Director de Proyectos puede restablecer contraseñas' },
          { status: 403 }
        )
      }

      const hashedPassword = await bcrypt.hash(DEFAULT_PASSWORD, 10)
      await prisma.usuario.update({
        where: { id },
        data: { password: hashedPassword },
      })

      return NextResponse.json({
        success: true,
        message: 'Contraseña restablecida a valor por defecto'
      })
    }

    // Si no es admin, no puede cambiar rol ni estado activo
    if (!isAdmin) {
      delete data.rol
      delete data.activo
    }

    // Si hay cambio de username, verificar que no exista
    if (data.username) {
      const existingUser = await prisma.usuario.findFirst({
        where: {
          username: data.username,
          NOT: { id },
        },
      })

      if (existingUser) {
        return NextResponse.json(
          { error: 'Ya existe un usuario con este nombre de usuario' },
          { status: 409 }
        )
      }
    }

    // Si hay cambio de contraseña, hashear
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10)
    }

    const usuario = await prisma.usuario.update({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        nombre: true,
        rol: true,
        activo: true,
        createdAt: true,
      },
    })

    return NextResponse.json(usuario)
  } catch (error) {
    console.error('Error al actualizar usuario:', error)
    return NextResponse.json(
      { error: 'Error al actualizar usuario' },
      { status: 500 }
    )
  }
}

// DELETE - Eliminar usuario
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = params

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Solo Director de Proyectos puede eliminar usuarios
    if (session.user.rol !== 'DIRECTOR_PROYECTOS') {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    // No puede eliminarse a sí mismo
    if (session.user.id === id) {
      return NextResponse.json(
        { error: 'No puedes eliminar tu propio usuario' },
        { status: 400 }
      )
    }

    await prisma.usuario.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error al eliminar usuario:', error)
    return NextResponse.json(
      { error: 'Error al eliminar usuario' },
      { status: 500 }
    )
  }
}
