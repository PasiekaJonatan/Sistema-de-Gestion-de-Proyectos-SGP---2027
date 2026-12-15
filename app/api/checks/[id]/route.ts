import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// PATCH - Actualizar check item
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

    // Verificar que el check item existe y obtener proyecto para validar permisos
    const checkExistente = await prisma.checkItem.findUnique({
      where: { id },
      include: {
        fase: {
          include: {
            proyecto: {
              include: { usuarios: true },
            },
          },
        },
      },
    })

    if (!checkExistente) {
      return NextResponse.json({ error: 'Check item no encontrado' }, { status: 404 })
    }

    // Verificar acceso al proyecto
    const proyecto = checkExistente.fase.proyecto
    const isAdmin = session.user.rol === 'DIRECTOR_PROYECTOS'
    const isMember = proyecto.usuarios.some(
      (u) => u.usuarioId === session.user.id
    )

    if (!isAdmin && !isMember) {
      return NextResponse.json({ error: 'Sin acceso al proyecto' }, { status: 403 })
    }

    const body = await request.json()
    const { completado, desarrollo } = body

    const updateData: any = {}

    // Si se está actualizando el estado completado
    if (completado !== undefined) {
      updateData.completado = completado
      updateData.fechaCompletado = completado ? new Date() : null
      updateData.completadoPorId = completado ? session.user.id : null
    }

    // Si se está actualizando el desarrollo
    if (desarrollo !== undefined) {
      updateData.desarrollo = desarrollo
    }

    const checkItem = await prisma.checkItem.update({
      where: { id },
      data: updateData,
    })

    // Si se desmarcó un check y la fase estaba completada, revertir
    if (completado === false) {
      const fase = checkExistente.fase

      if (fase.estado === 'COMPLETADA') {
        // Revertir la fase a EN_CURSO
        await prisma.fase.update({
          where: { id: fase.id },
          data: {
            estado: 'EN_CURSO',
            fechaFin: null,
          },
        })

        // Actualizar fase actual del proyecto si es necesario
        if (proyecto.faseActualId !== fase.id) {
          // Buscar si hay una fase posterior que esté EN_CURSO y revertirla
          const fasePosterior = await prisma.fase.findFirst({
            where: {
              proyectoId: proyecto.id,
              orden: { gt: fase.orden },
              estado: 'EN_CURSO',
            },
          })

          if (fasePosterior) {
            await prisma.fase.update({
              where: { id: fasePosterior.id },
              data: {
                estado: 'PENDIENTE',
                fechaInicio: null,
              },
            })
          }

          // Actualizar fase actual del proyecto
          await prisma.proyecto.update({
            where: { id: proyecto.id },
            data: {
              faseActualId: fase.id,
              estado: 'EN_CURSO', // Por si estaba COMPLETADO
            },
          })
        }
      }
    }

    // Si se completó un check, verificar si la fase está completa
    if (completado === true) {
      const fase = checkExistente.fase

      // Obtener todos los checks de la fase
      const checksDelaFase = await prisma.checkItem.findMany({
        where: { faseId: fase.id },
      })

      // Verificar si todos están completados
      const todosCompletados = checksDelaFase.every((c) =>
        c.id === id ? true : c.completado
      )

      if (todosCompletados) {
        // Marcar la fase actual como COMPLETADA
        await prisma.fase.update({
          where: { id: fase.id },
          data: {
            estado: 'COMPLETADA',
            fechaFin: new Date(),
          },
        })

        // Buscar la siguiente fase
        const siguienteFase = await prisma.fase.findFirst({
          where: {
            proyectoId: proyecto.id,
            orden: fase.orden + 1,
          },
        })

        if (siguienteFase) {
          // Marcar siguiente fase como EN_CURSO
          await prisma.fase.update({
            where: { id: siguienteFase.id },
            data: {
              estado: 'EN_CURSO',
              fechaInicio: new Date(),
            },
          })

          // Actualizar fase actual del proyecto
          await prisma.proyecto.update({
            where: { id: proyecto.id },
            data: { faseActualId: siguienteFase.id },
          })
        } else {
          // No hay más fases - proyecto completado
          await prisma.proyecto.update({
            where: { id: proyecto.id },
            data: { estado: 'COMPLETADO' },
          })
        }
      }
    }

    return NextResponse.json(checkItem)
  } catch (error) {
    console.error('Error al actualizar check item:', error)
    return NextResponse.json(
      { error: 'Error al actualizar' },
      { status: 500 }
    )
  }
}
