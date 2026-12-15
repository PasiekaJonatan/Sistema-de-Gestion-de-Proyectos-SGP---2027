import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { ProbabilidadValor, ImpactoValor } from '@/types'

const createRiesgoSchema = z.object({
  descripcion: z.string().min(1, 'La descripción es requerida'),
  causa: z.string().optional(),
  consecuencia: z.string().optional(),
  probabilidad: z.enum(['MUY_BAJA', 'BAJA', 'MEDIA', 'ALTA', 'MUY_ALTA']),
  impacto: z.enum(['MUY_BAJO', 'BAJO', 'MEDIO', 'ALTO', 'MUY_ALTO']),
  responsableId: z.string().optional(),
  planMitigacion: z.string().optional(),
  planContingencia: z.string().optional(),
})

// GET - Listar riesgos del proyecto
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

    const riesgos = await prisma.riesgo.findMany({
      where: { proyectoId: id },
      orderBy: { severidad: 'desc' },
      include: {
        responsable: {
          select: { id: true, nombre: true },
        },
      },
    })

    return NextResponse.json(riesgos)
  } catch (error) {
    console.error('Error al obtener riesgos:', error)
    return NextResponse.json(
      { error: 'Error al obtener riesgos' },
      { status: 500 }
    )
  }
}

// POST - Crear riesgo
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
    const isMember = proyecto.usuarios.some(
      (u) => u.usuarioId === session.user.id
    )

    if (!isAdmin && !isMember) {
      return NextResponse.json({ error: 'Sin acceso al proyecto' }, { status: 403 })
    }

    const body = await request.json()
    const validation = createRiesgoSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      )
    }

    const data = validation.data

    // Generar código
    const lastRiesgo = await prisma.riesgo.findFirst({
      where: { proyectoId },
      orderBy: { codigo: 'desc' },
    })

    let nextNumber = 1
    if (lastRiesgo) {
      const match = lastRiesgo.codigo.match(/R-(\d+)/)
      if (match) {
        nextNumber = parseInt(match[1]) + 1
      }
    }

    const codigo = `R-${String(nextNumber).padStart(3, '0')}`

    // Calcular severidad
    const probValor = ProbabilidadValor[data.probabilidad as keyof typeof ProbabilidadValor]
    const impactoValor = ImpactoValor[data.impacto as keyof typeof ImpactoValor]
    const severidad = probValor * impactoValor

    const riesgo = await prisma.riesgo.create({
      data: {
        codigo,
        descripcion: data.descripcion,
        causa: data.causa,
        consecuencia: data.consecuencia,
        probabilidad: data.probabilidad,
        impacto: data.impacto,
        severidad,
        responsableId: data.responsableId,
        planMitigacion: data.planMitigacion,
        planContingencia: data.planContingencia,
        proyectoId,
      },
      include: {
        responsable: {
          select: { id: true, nombre: true },
        },
      },
    })

    // Crear notificación si es crítico
    if (severidad >= 17) {
      const proyecto = await prisma.proyecto.findUnique({
        where: { id: proyectoId },
        include: { usuarios: { include: { usuario: true } } },
      })

      if (proyecto) {
        for (const pu of proyecto.usuarios) {
          await prisma.notificacion.create({
            data: {
              tipo: 'RIESGO_CRITICO',
              titulo: 'Nuevo riesgo crítico',
              mensaje: `Se identificó un riesgo crítico en ${proyecto.nombre}: ${data.descripcion}`,
              enlace: `/proyectos/${proyectoId}/riesgos`,
              usuarioId: pu.usuarioId,
            },
          })
        }
      }
    }

    return NextResponse.json(riesgo, { status: 201 })
  } catch (error) {
    console.error('Error al crear riesgo:', error)
    return NextResponse.json(
      { error: 'Error al crear riesgo' },
      { status: 500 }
    )
  }
}
