import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// DELETE - Eliminar usuario del proyecto
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; usuarioId: string } }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id: proyectoId, usuarioId } = params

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

    // Verificar que el usuario está en el proyecto
    const miembro = proyecto.usuarios.find((u) => u.usuarioId === usuarioId)
    if (!miembro) {
      return NextResponse.json(
        { error: 'El usuario no es miembro del proyecto' },
        { status: 404 }
      )
    }

    // No permitir eliminar al único manager
    if (miembro.rol === 'MANAGER') {
      const cantidadManagers = proyecto.usuarios.filter((u) => u.rol === 'MANAGER').length
      if (cantidadManagers <= 1) {
        return NextResponse.json(
          { error: 'No se puede eliminar al único manager del proyecto' },
          { status: 400 }
        )
      }
    }

    // Eliminar del proyecto
    await prisma.proyectoUsuario.delete({
      where: {
        proyectoId_usuarioId: {
          proyectoId,
          usuarioId,
        },
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error al eliminar usuario del proyecto:', error)
    return NextResponse.json(
      { error: 'Error al eliminar usuario' },
      { status: 500 }
    )
  }
}
