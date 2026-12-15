import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { ProbabilidadValor, ImpactoValor } from '@/types'

const updateRiesgoSchema = z.object({
  descripcion: z.string().min(1).optional(),
  causa: z.string().nullable().optional(),
  consecuencia: z.string().nullable().optional(),
  probabilidad: z.enum(['MUY_BAJA', 'BAJA', 'MEDIA', 'ALTA', 'MUY_ALTA']).optional(),
  impacto: z.enum(['MUY_BAJO', 'BAJO', 'MEDIO', 'ALTO', 'MUY_ALTO']).optional(),
  estado: z
    .enum([
      'IDENTIFICADO',
      'EN_ANALISIS',
      'MITIGANDO',
      'RESUELTO',
      'ACEPTADO',
      'MATERIALIZADO',
    ])
    .optional(),
  responsableId: z.string().nullable().optional(),
  planMitigacion: z.string().nullable().optional(),
  planContingencia: z.string().nullable().optional(),
})

// GET - Obtener riesgo por ID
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

    const riesgo = await prisma.riesgo.findUnique({
      where: { id },
      include: {
        responsable: {
          select: { id: true, nombre: true, username: true },
        },
        proyecto: {
          select: { id: true, nombre: true },
        },
      },
    })

    if (!riesgo) {
      return NextResponse.json(
        { error: 'Riesgo no encontrado' },
        { status: 404 }
      )
    }

    return NextResponse.json(riesgo)
  } catch (error) {
    console.error('Error al obtener riesgo:', error)
    return NextResponse.json(
      { error: 'Error al obtener riesgo' },
      { status: 500 }
    )
  }
}

// PATCH - Actualizar riesgo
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

    const body = await request.json()
    const validation = updateRiesgoSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      )
    }

    const data = validation.data
    const updateData: any = { ...data }

    // Recalcular severidad si cambia probabilidad o impacto
    if (data.probabilidad || data.impacto) {
      const currentRiesgo = await prisma.riesgo.findUnique({
        where: { id },
      })

      if (currentRiesgo) {
        const prob = data.probabilidad || currentRiesgo.probabilidad
        const imp = data.impacto || currentRiesgo.impacto

        const probValor = ProbabilidadValor[prob as keyof typeof ProbabilidadValor]
        const impactoValor = ImpactoValor[imp as keyof typeof ImpactoValor]
        updateData.severidad = probValor * impactoValor
      }
    }

    // Si se resuelve, agregar fecha de resolución
    if (data.estado === 'RESUELTO') {
      updateData.fechaResolucion = new Date()
    }

    const riesgo = await prisma.riesgo.update({
      where: { id },
      data: updateData,
      include: {
        responsable: {
          select: { id: true, nombre: true },
        },
      },
    })

    return NextResponse.json(riesgo)
  } catch (error) {
    console.error('Error al actualizar riesgo:', error)
    return NextResponse.json(
      { error: 'Error al actualizar riesgo' },
      { status: 500 }
    )
  }
}

// DELETE - Eliminar riesgo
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

    // Verificar que el riesgo existe y obtener proyecto para validar permisos
    const riesgo = await prisma.riesgo.findUnique({
      where: { id },
      include: {
        proyecto: { include: { usuarios: true } },
      },
    })

    if (!riesgo) {
      return NextResponse.json({ error: 'Riesgo no encontrado' }, { status: 404 })
    }

    // Verificar permisos (solo admin o managers pueden eliminar)
    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'
    const isManager = riesgo.proyecto.usuarios.some(
      (u) => u.usuarioId === session.user.id && u.rol === 'MANAGER'
    )

    if (!isAdmin && !isManager) {
      return NextResponse.json({ error: 'Sin permisos para eliminar' }, { status: 403 })
    }

    await prisma.riesgo.delete({
      where: { id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error al eliminar riesgo:', error)
    return NextResponse.json(
      { error: 'Error al eliminar riesgo' },
      { status: 500 }
    )
  }
}
