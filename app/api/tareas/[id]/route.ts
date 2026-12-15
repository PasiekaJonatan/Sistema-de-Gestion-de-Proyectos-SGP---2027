import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { actualizarProgresoEDT, actualizarEstadoPorProgreso } from '@/lib/utils/edt-progress'

const updateTaskSchema = z.object({
  nombre: z.string().min(1).optional(),
  descripcion: z.string().optional(),
  responsableId: z.string().nullable().optional(),
  fechaInicio: z.string().nullable().optional(),
  fechaFin: z.string().nullable().optional(),
  duracionEstimada: z.number().nullable().optional(),
  progreso: z.number().min(0).max(100).optional(),
  estado: z
    .enum(['PENDIENTE', 'EN_PROGRESO', 'COMPLETADA', 'BLOQUEADA', 'CANCELADA'])
    .optional(),
  costoEstimado: z.number().nullable().optional(),
  costoReal: z.number().nullable().optional(),
})

// GET - Obtener tarea por ID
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

    const tarea = await prisma.tareaEDT.findUnique({
      where: { id },
      include: {
        responsable: {
          select: { id: true, nombre: true, username: true },
        },
        padre: {
          select: { id: true, codigo: true, nombre: true },
        },
        hijos: {
          orderBy: { orden: 'asc' },
          include: {
            responsable: {
              select: { id: true, nombre: true },
            },
          },
        },
        registros: {
          orderBy: { fecha: 'desc' },
          take: 10,
          include: {
            creadoPor: {
              select: { id: true, nombre: true },
            },
          },
        },
      },
    })

    if (!tarea) {
      return NextResponse.json(
        { error: 'Tarea no encontrada' },
        { status: 404 }
      )
    }

    return NextResponse.json(tarea)
  } catch (error) {
    console.error('Error al obtener tarea:', error)
    return NextResponse.json(
      { error: 'Error al obtener tarea' },
      { status: 500 }
    )
  }
}

// PATCH - Actualizar tarea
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

    // Verificar que la tarea existe y obtener el proyecto
    const tareaExistente = await prisma.tareaEDT.findUnique({
      where: { id },
      include: {
        proyecto: {
          include: { usuarios: true },
        },
      },
    })

    if (!tareaExistente) {
      return NextResponse.json({ error: 'Tarea no encontrada' }, { status: 404 })
    }

    // Verificar acceso al proyecto
    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'
    const isMember = tareaExistente.proyecto.usuarios.some(
      (u) => u.usuarioId === session.user.id
    )
    const isResponsable = tareaExistente.responsableId === session.user.id

    if (!isAdmin && !isMember && !isResponsable) {
      return NextResponse.json({ error: 'Sin acceso' }, { status: 403 })
    }

    const body = await request.json()
    const validation = updateTaskSchema.safeParse(body)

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

    // Si el estado cambia a COMPLETADA, poner progreso a 100
    if (data.estado === 'COMPLETADA') {
      updateData.progreso = 100
    }

    const tarea = await prisma.tareaEDT.update({
      where: { id },
      data: updateData,
      include: {
        responsable: {
          select: { id: true, nombre: true },
        },
      },
    })

    // Si se actualizó el progreso o estado, propagar hacia arriba
    if (data.progreso !== undefined || data.estado !== undefined) {
      await actualizarProgresoEDT(id)
      await actualizarEstadoPorProgreso(id)
    }

    // Recargar la tarea con el progreso actualizado
    const tareaActualizada = await prisma.tareaEDT.findUnique({
      where: { id },
      include: {
        responsable: {
          select: { id: true, nombre: true },
        },
      },
    })

    return NextResponse.json(tareaActualizada)
  } catch (error) {
    console.error('Error al actualizar tarea:', error)
    return NextResponse.json(
      { error: 'Error al actualizar tarea' },
      { status: 500 }
    )
  }
}

// DELETE - Eliminar tarea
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

    // Verificar si tiene hijos y obtener proyecto para validar permisos
    const tarea = await prisma.tareaEDT.findUnique({
      where: { id },
      include: {
        _count: { select: { hijos: true } },
        proyecto: { include: { usuarios: true } },
      },
    })

    if (!tarea) {
      return NextResponse.json({ error: 'Tarea no encontrada' }, { status: 404 })
    }

    // Verificar permisos (solo admin o managers pueden eliminar)
    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'
    const isManager = tarea.proyecto.usuarios.some(
      (u) => u.usuarioId === session.user.id && u.rol === 'MANAGER'
    )

    if (!isAdmin && !isManager) {
      return NextResponse.json({ error: 'Sin permisos para eliminar' }, { status: 403 })
    }

    if (tarea._count.hijos > 0) {
      return NextResponse.json(
        { error: 'No se puede eliminar una tarea con subtareas' },
        { status: 400 }
      )
    }

    // Guardar el padreId antes de eliminar
    const padreId = tarea.padreId

    await prisma.tareaEDT.delete({
      where: { id },
    })

    // Si el padre ya no tiene hijos, marcarlo como paquete de trabajo
    if (padreId) {
      const hermanos = await prisma.tareaEDT.count({
        where: { padreId: padreId },
      })

      if (hermanos === 0) {
        await prisma.tareaEDT.update({
          where: { id: padreId },
          data: { esPaqueteTrabajo: true },
        })
      }

      // Recalcular progreso del padre después de eliminar la tarea
      await actualizarProgresoEDT(padreId)
      await actualizarEstadoPorProgreso(padreId)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error al eliminar tarea:', error)
    return NextResponse.json(
      { error: 'Error al eliminar tarea' },
      { status: 500 }
    )
  }
}
