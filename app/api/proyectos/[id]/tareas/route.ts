import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { actualizarProgresoEDT, actualizarEstadoPorProgreso } from '@/lib/utils/edt-progress'

const createTaskSchema = z.object({
  nombre: z.string().min(1, 'El nombre es requerido'),
  descripcion: z.string().optional(),
  padreId: z.string().optional(),
  responsableId: z.string().optional(),
  fechaInicio: z.string().optional(),
  fechaFin: z.string().optional(),
  duracionEstimada: z.number().optional(),
  costoEstimado: z.number().optional(),
})

// GET - Listar tareas del proyecto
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

    const tareas = await prisma.tareaEDT.findMany({
      where: { proyectoId: id },
      orderBy: [{ nivel: 'asc' }, { orden: 'asc' }],
      include: {
        responsable: {
          select: { id: true, nombre: true },
        },
        _count: {
          select: { hijos: true, registros: true },
        },
      },
    })

    return NextResponse.json(tareas)
  } catch (error) {
    console.error('Error al obtener tareas:', error)
    return NextResponse.json(
      { error: 'Error al obtener tareas' },
      { status: 500 }
    )
  }
}

// POST - Crear tarea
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

    // Verificar acceso al proyecto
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
    const isMember = proyecto.usuarios.some(
      (u) => u.usuarioId === session.user.id
    )

    if (!isAdmin && !isManager && !isMember) {
      return NextResponse.json({ error: 'Sin acceso al proyecto' }, { status: 403 })
    }

    const body = await request.json()
    const validation = createTaskSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      )
    }

    const data = validation.data

    // Determinar nivel y orden
    let nivel = 1
    let orden = 1
    let codigoPadre = ''

    if (data.padreId) {
      const padre = await prisma.tareaEDT.findUnique({
        where: { id: data.padreId },
      })
      if (padre) {
        nivel = padre.nivel + 1
        codigoPadre = padre.codigo
      }
    }

    // Obtener el siguiente orden
    const maxOrden = await prisma.tareaEDT.findFirst({
      where: {
        proyectoId,
        padreId: data.padreId || null,
      },
      orderBy: { orden: 'desc' },
    })

    orden = maxOrden ? maxOrden.orden + 1 : 1

    // Generar código
    const codigo = codigoPadre ? `${codigoPadre}.${orden}` : `${orden}`

    const tarea = await prisma.tareaEDT.create({
      data: {
        codigo,
        nombre: data.nombre,
        descripcion: data.descripcion,
        nivel,
        orden,
        proyectoId,
        padreId: data.padreId,
        responsableId: data.responsableId,
        fechaInicio: data.fechaInicio ? new Date(data.fechaInicio) : null,
        fechaFin: data.fechaFin ? new Date(data.fechaFin) : null,
        duracionEstimada: data.duracionEstimada,
        costoEstimado: data.costoEstimado,
        esPaqueteTrabajo: true,
      },
      include: {
        responsable: {
          select: { id: true, nombre: true },
        },
      },
    })

    // Si tiene padre, marcar padre como no-paquete de trabajo
    if (data.padreId) {
      await prisma.tareaEDT.update({
        where: { id: data.padreId },
        data: { esPaqueteTrabajo: false },
      })

      // Recalcular progreso del padre (nueva tarea empieza en 0%)
      await actualizarProgresoEDT(data.padreId)
      await actualizarEstadoPorProgreso(data.padreId)
    }

    return NextResponse.json(tarea, { status: 201 })
  } catch (error) {
    console.error('Error al crear tarea:', error)
    return NextResponse.json(
      { error: 'Error al crear tarea' },
      { status: 500 }
    )
  }
}
