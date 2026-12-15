import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { EstadoFase } from '@prisma/client'

const createProjectSchema = z.object({
  nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  descripcion: z.string().optional(),
  objetivos: z.string().optional(),
  alcance: z.string().optional(),
  fechaInicio: z.string().optional(),
  fechaFin: z.string().optional(),
  presupuesto: z.number().optional(),
})

// Fases SGP predefinidas
const fasesSGP = [
  {
    nombre: 'Inicio',
    descripcion: 'Definición inicial del proyecto y autorización formal',
    orden: 1,
    checkItems: [
      'Definir objetivos del proyecto',
      'Identificar stakeholders',
      'Definir alcance inicial',
      'Establecer equipo de trabajo',
      'Definir criterios de éxito',
      'Elaborar acta de constitución',
    ],
  },
  {
    nombre: 'Planificación',
    descripcion: 'Desarrollo del plan de gestión del proyecto',
    orden: 2,
    checkItems: [
      'Crear EDT (Estructura de Desglose)',
      'Estimar duraciones y recursos',
      'Definir cronograma',
      'Establecer presupuesto',
      'Identificar riesgos iniciales',
      'Definir plan de comunicación',
      'Establecer líneas base',
    ],
  },
  {
    nombre: 'Ejecución y Control',
    descripcion: 'Realización del trabajo y monitoreo del progreso',
    orden: 3,
    checkItems: [
      'Ejecutar tareas del EDT',
      'Monitorear avance vs plan',
      'Gestionar cambios',
      'Actualizar registro de riesgos',
      'Reportar estado a stakeholders',
      'Controlar costos y tiempos',
    ],
  },
  {
    nombre: 'Cierre',
    descripcion: 'Finalización formal del proyecto',
    orden: 4,
    checkItems: [
      'Verificar entregables completados',
      'Obtener aceptación formal',
      'Documentar lecciones aprendidas',
      'Liberar recursos',
      'Archivar documentación',
      'Cerrar contratos',
    ],
  },
]

// GET - Listar proyectos
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const includeArchived = searchParams.get('archived') === 'true'
    const estadoParam = searchParams.get('estado')

    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'

    // Construir filtros
    const whereClause: any = {}

    if (!isAdmin) {
      whereClause.OR = [
        { creadorId: session.user.id },
        { usuarios: { some: { usuarioId: session.user.id } } },
      ]
    }

    // Filtrar por estado específico si se proporciona
    if (estadoParam) {
      // Validar que sea un estado válido
      const estadosValidos = ['PLANIFICACION', 'EN_CURSO', 'PAUSADO', 'COMPLETADO', 'CANCELADO']
      if (estadosValidos.includes(estadoParam)) {
        whereClause.estado = estadoParam
      }
    } else if (!includeArchived) {
      // Comportamiento legacy: activos = no completados ni cancelados
      whereClause.estado = { notIn: ['COMPLETADO', 'CANCELADO', 'PAUSADO'] }
    } else {
      // archived=true: solo completados (legacy)
      whereClause.estado = 'COMPLETADO'
    }

    const proyectos = await prisma.proyecto.findMany({
      where: whereClause,
      include: {
        creador: {
          select: { id: true, nombre: true },
        },
        faseActual: {
          select: { id: true, nombre: true, orden: true },
        },
        _count: {
          select: {
            tareasEDT: true,
            riesgos: true,
            usuarios: true,
          },
        },
        tareasEDT: {
          select: { estado: true, esPaqueteTrabajo: true, progreso: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    })

    // Calcular progreso - excluir tareas BLOQUEADA y CANCELADA
    const proyectosConProgreso = proyectos.map((p) => {
      const tareasActivas = p.tareasEDT.filter(
        (t) => !['BLOQUEADA', 'CANCELADA'].includes(t.estado)
      )
      const total = tareasActivas.length
      // Una tarea se considera completada si su estado es COMPLETADA
      const completadas = tareasActivas.filter(
        (t) => t.estado === 'COMPLETADA'
      ).length
      // Promedio del progreso de las tareas activas
      const progreso = total > 0
        ? Math.round(tareasActivas.reduce((acc, t) => acc + t.progreso, 0) / total)
        : 0

      return {
        ...p,
        tareasEDT: undefined,
        progreso,
        tareasCompletadas: completadas,
        totalTareas: total,
      }
    })

    return NextResponse.json(proyectosConProgreso)
  } catch (error) {
    console.error('Error al obtener proyectos:', error)
    return NextResponse.json(
      { error: 'Error al obtener proyectos' },
      { status: 500 }
    )
  }
}

// POST - Crear proyecto
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Solo Director de Proyectos y Team Leader pueden crear proyectos
    if (!['DIRECTOR_PROYECTOS', 'TEAM_LEADER'].includes(session.user.rol)) {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const body = await request.json()
    const validation = createProjectSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      )
    }

    const data = validation.data

    // Crear proyecto con fases SGP
    const proyecto = await prisma.proyecto.create({
      data: {
        nombre: data.nombre,
        descripcion: data.descripcion,
        objetivos: data.objetivos,
        alcance: data.alcance,
        fechaInicio: data.fechaInicio ? new Date(data.fechaInicio) : null,
        fechaFin: data.fechaFin ? new Date(data.fechaFin) : null,
        presupuesto: data.presupuesto,
        creadorId: session.user.id,
      },
    })

    // Crear fases SGP
    let primeraFaseId: string | null = null

    for (const faseData of fasesSGP) {
      const fase = await prisma.fase.create({
        data: {
          nombre: faseData.nombre,
          descripcion: faseData.descripcion,
          orden: faseData.orden,
          estado: faseData.orden === 1 ? EstadoFase.EN_CURSO : EstadoFase.PENDIENTE,
          proyectoId: proyecto.id,
        },
      })

      if (faseData.orden === 1) {
        primeraFaseId = fase.id
      }

      // Crear check items
      for (let i = 0; i < faseData.checkItems.length; i++) {
        await prisma.checkItem.create({
          data: {
            descripcion: faseData.checkItems[i],
            orden: i + 1,
            faseId: fase.id,
          },
        })
      }
    }

    // Actualizar fase actual del proyecto
    if (primeraFaseId) {
      await prisma.proyecto.update({
        where: { id: proyecto.id },
        data: { faseActualId: primeraFaseId },
      })
    }

    // Asignar creador como manager del proyecto
    await prisma.proyectoUsuario.create({
      data: {
        proyectoId: proyecto.id,
        usuarioId: session.user.id,
        rol: 'MANAGER',
      },
    })

    return NextResponse.json(proyecto, { status: 201 })
  } catch (error) {
    console.error('Error al crear proyecto:', error)
    return NextResponse.json(
      { error: 'Error al crear proyecto' },
      { status: 500 }
    )
  }
}
