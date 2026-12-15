import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const addUserSchema = z.object({
  usuarioId: z.string().min(1, 'Usuario requerido'),
  rol: z.enum(['MANAGER', 'TEAM_LEADER', 'INTEGRANTE', 'SPONSOR', 'STAKEHOLDER', 'MIEMBRO', 'OBSERVADOR']),
})

// POST - Agregar usuario al proyecto
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id: proyectoId } = params

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Verificar permisos (solo admin o managers del proyecto)
    const proyecto = await prisma.proyecto.findUnique({
      where: { id: proyectoId },
      include: { usuarios: true },
    })

    if (!proyecto) {
      return NextResponse.json({ error: 'Proyecto no encontrado' }, { status: 404 })
    }

    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'
    const isManager = proyecto.usuarios.some(
      (u) => u.usuarioId === session.user.id && u.rol === 'MANAGER'
    )

    if (!isAdmin && !isManager) {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const body = await request.json()
    const validation = addUserSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      )
    }

    const { usuarioId, rol } = validation.data

    // Verificar que el usuario existe
    const usuario = await prisma.usuario.findUnique({
      where: { id: usuarioId },
    })

    if (!usuario) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
    }

    // Verificar que no esté ya en el proyecto
    const yaEnProyecto = proyecto.usuarios.some((u) => u.usuarioId === usuarioId)
    if (yaEnProyecto) {
      return NextResponse.json(
        { error: 'El usuario ya es miembro del proyecto' },
        { status: 409 }
      )
    }

    // Agregar al proyecto
    const proyectoUsuario = await prisma.proyectoUsuario.create({
      data: {
        proyectoId,
        usuarioId,
        rol,
      },
      include: {
        usuario: {
          select: { id: true, nombre: true, username: true },
        },
      },
    })

    return NextResponse.json(proyectoUsuario, { status: 201 })
  } catch (error) {
    console.error('Error al agregar usuario al proyecto:', error)
    return NextResponse.json(
      { error: 'Error al agregar usuario' },
      { status: 500 }
    )
  }
}
