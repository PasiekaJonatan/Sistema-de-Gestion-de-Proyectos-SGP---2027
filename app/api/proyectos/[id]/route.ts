import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const updateProjectSchema = z.object({
  nombre: z.string().min(2).optional(),
  descripcion: z.string().optional(),
  objetivos: z.string().optional(),
  alcance: z.string().optional(),
  fechaInicio: z.string().nullable().optional(),
  fechaFin: z.string().nullable().optional(),
  presupuesto: z.number().nullable().optional(),
  estado: z
    .enum(['PLANIFICACION', 'EN_CURSO', 'PAUSADO', 'COMPLETADO', 'CANCELADO'])
    .optional(),
})

// GET - Obtener proyecto por ID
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

    const proyecto = await prisma.proyecto.findUnique({
      where: { id },
      include: {
        creador: {
          select: { id: true, nombre: true, username: true },
        },
        faseActual: true,
        fases: {
          orderBy: { orden: 'asc' },
          include: {
            checkItems: {
              orderBy: { orden: 'asc' },
              include: {
                completadoPor: {
                  select: { id: true, nombre: true },
                },
              },
            },
          },
        },
        usuarios: {
          include: {
            usuario: {
              select: { id: true, nombre: true, username: true, rol: true },
            },
          },
        },
        tareasEDT: {
          orderBy: [{ nivel: 'asc' }, { orden: 'asc' }],
          include: {
            responsable: {
              select: { id: true, nombre: true },
            },
          },
        },
        riesgos: {
          orderBy: { severidad: 'desc' },
          include: {
            responsable: {
              select: { id: true, nombre: true },
            },
          },
        },
        _count: {
          select: {
            registros: true,
          },
        },
      },
    })

    if (!proyecto) {
      return NextResponse.json(
        { error: 'Proyecto no encontrado' },
        { status: 404 }
      )
    }

    // Verificar acceso
    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'
    const isCreator = proyecto.creadorId === session.user.id
    const isMember = proyecto.usuarios.some(
      (u) => u.usuarioId === session.user.id
    )

    if (!isAdmin && !isCreator && !isMember) {
      return NextResponse.json({ error: 'Sin acceso' }, { status: 403 })
    }

    // Calcular estadísticas - excluir tareas BLOQUEADA y CANCELADA
    const tareasActivas = proyecto.tareasEDT.filter(
      (t) => !['BLOQUEADA', 'CANCELADA'].includes(t.estado)
    )
    const totalTareas = tareasActivas.length

    // Una tarea se considera completada si su estado es COMPLETADA
    const tareasCompletadas = tareasActivas.filter(
      (t) => t.estado === 'COMPLETADA'
    ).length

    // Calcular progreso como promedio del progreso de las tareas activas
    const progreso = totalTareas > 0
      ? Math.round(tareasActivas.reduce((acc, t) => acc + t.progreso, 0) / totalTareas)
      : 0

    const riesgosActivos = proyecto.riesgos.filter(
      (r) => !['RESUELTO', 'ACEPTADO'].includes(r.estado)
    ).length
    const riesgosCriticos = proyecto.riesgos.filter(
      (r) => r.severidad >= 17 && !['RESUELTO', 'ACEPTADO'].includes(r.estado)
    ).length

    return NextResponse.json({
      ...proyecto,
      stats: {
        totalTareas,
        tareasCompletadas,
        progreso,
        riesgosActivos,
        riesgosCriticos,
      },
    })
  } catch (error) {
    console.error('Error al obtener proyecto:', error)
    return NextResponse.json(
      { error: 'Error al obtener proyecto' },
      { status: 500 }
    )
  }
}

// PATCH - Actualizar proyecto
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

    const proyecto = await prisma.proyecto.findUnique({
      where: { id },
      include: { usuarios: true },
    })

    if (!proyecto) {
      return NextResponse.json(
        { error: 'Proyecto no encontrado' },
        { status: 404 }
      )
    }

    // Verificar permisos de edición
    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'
    const isManager = proyecto.usuarios.some(
      (u) => u.usuarioId === session.user.id && u.rol === 'MANAGER'
    )

    if (!isAdmin && !isManager) {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const body = await request.json()
    const validation = updateProjectSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      )
    }

    const data = validation.data

    const updateData: any = { ...data }

    if (data.fechaInicio !== undefined) {
      updateData.fechaInicio = data.fechaInicio ? new Date(data.fechaInicio) : null
    }
    if (data.fechaFin !== undefined) {
      updateData.fechaFin = data.fechaFin ? new Date(data.fechaFin) : null
    }

    const updated = await prisma.proyecto.update({
      where: { id },
      data: updateData,
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('Error al actualizar proyecto:', error)
    return NextResponse.json(
      { error: 'Error al actualizar proyecto' },
      { status: 500 }
    )
  }
}

// DELETE - Eliminar proyecto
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

    // Solo admin puede eliminar proyectos
    if (session.user.rol !== 'DIRECTOR_PROYECTOS') {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    await prisma.proyecto.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error al eliminar proyecto:', error)
    return NextResponse.json(
      { error: 'Error al eliminar proyecto' },
      { status: 500 }
    )
  }
}
