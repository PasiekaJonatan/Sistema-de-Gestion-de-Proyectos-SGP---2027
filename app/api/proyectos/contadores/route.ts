import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Obtener contadores de proyectos por estado
export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'

    // Filtro base según permisos
    const baseWhere: any = {}
    if (!isAdmin) {
      baseWhere.OR = [
        { creadorId: session.user.id },
        { usuarios: { some: { usuarioId: session.user.id } } },
      ]
    }

    // Contar proyectos por cada categoría
    const [activos, pausados, archivados, cancelados] = await Promise.all([
      // Activos: PLANIFICACION + EN_CURSO
      prisma.proyecto.count({
        where: {
          ...baseWhere,
          estado: { in: ['PLANIFICACION', 'EN_CURSO'] },
        },
      }),
      // Pausados: PAUSADO
      prisma.proyecto.count({
        where: {
          ...baseWhere,
          estado: 'PAUSADO',
        },
      }),
      // Archivados: COMPLETADO
      prisma.proyecto.count({
        where: {
          ...baseWhere,
          estado: 'COMPLETADO',
        },
      }),
      // Cancelados: CANCELADO
      prisma.proyecto.count({
        where: {
          ...baseWhere,
          estado: 'CANCELADO',
        },
      }),
    ])

    return NextResponse.json({
      activos,
      pausados,
      archivados,
      cancelados,
    })
  } catch (error) {
    console.error('Error al obtener contadores:', error)
    return NextResponse.json(
      { error: 'Error al obtener contadores' },
      { status: 500 }
    )
  }
}
