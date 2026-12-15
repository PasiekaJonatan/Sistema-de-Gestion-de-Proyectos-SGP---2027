import { prisma } from '@/lib/prisma'

/**
 * Calcula el progreso de una tarea basándose en el promedio del progreso de sus hijos.
 * Si la tarea no tiene hijos, retorna su progreso actual.
 *
 * Fórmula: progreso = (suma de progreso de hijos) / cantidad de hijos
 *
 * Ejemplo:
 * - Tarea 1.1: 100%
 * - Tarea 1.2: 100%
 * - Tarea 1.3: 50%
 * - Tarea 1.4: 0%
 * Progreso padre = (100 + 100 + 50 + 0) / 4 = 62.5% → redondeado a 63%
 */
export async function calcularProgresoTarea(tareaId: string): Promise<number> {
  const tarea = await prisma.tareaEDT.findUnique({
    where: { id: tareaId },
    include: {
      hijos: {
        select: { id: true, progreso: true },
      },
    },
  })

  if (!tarea) {
    return 0
  }

  // Si no tiene hijos, retornar el progreso actual de la tarea
  if (tarea.hijos.length === 0) {
    return tarea.progreso
  }

  // Calcular promedio del progreso de los hijos
  const sumaProgreso = tarea.hijos.reduce((acc, hijo) => acc + hijo.progreso, 0)
  const progresoCalculado = Math.round(sumaProgreso / tarea.hijos.length)

  return progresoCalculado
}

/**
 * Actualiza el progreso de una tarea y propaga el cambio hacia arriba
 * a todos los padres en la jerarquía.
 *
 * @param tareaId - ID de la tarea que inició el cambio
 */
export async function propagarProgresoHaciaArriba(tareaId: string): Promise<void> {
  // Obtener la tarea con su padre
  const tarea = await prisma.tareaEDT.findUnique({
    where: { id: tareaId },
    select: { id: true, padreId: true },
  })

  if (!tarea || !tarea.padreId) {
    // No hay padre, terminar la propagación
    return
  }

  // Calcular el nuevo progreso del padre
  const nuevoProgreso = await calcularProgresoTarea(tarea.padreId)

  // Actualizar el progreso del padre
  await prisma.tareaEDT.update({
    where: { id: tarea.padreId },
    data: { progreso: nuevoProgreso },
  })

  // Propagar recursivamente hacia arriba
  await propagarProgresoHaciaArriba(tarea.padreId)
}

/**
 * Recalcula el progreso de una tarea basándose en sus hijos (si tiene)
 * y propaga el cambio hacia arriba.
 *
 * Esta función debe llamarse cuando:
 * - Se actualiza el progreso o estado de una tarea
 * - Se crea una nueva tarea hija
 * - Se elimina una tarea
 *
 * @param tareaId - ID de la tarea que cambió
 */
export async function actualizarProgresoEDT(tareaId: string): Promise<void> {
  const tarea = await prisma.tareaEDT.findUnique({
    where: { id: tareaId },
    include: {
      hijos: { select: { id: true } },
    },
  })

  if (!tarea) {
    return
  }

  // Si la tarea tiene hijos, recalcular su progreso primero
  if (tarea.hijos.length > 0) {
    const nuevoProgreso = await calcularProgresoTarea(tareaId)
    await prisma.tareaEDT.update({
      where: { id: tareaId },
      data: { progreso: nuevoProgreso },
    })
  }

  // Propagar hacia arriba
  await propagarProgresoHaciaArriba(tareaId)
}

/**
 * Determina el estado de una tarea basándose en el progreso de sus hijos.
 *
 * - 0% = PENDIENTE
 * - 1-99% = EN_PROGRESO
 * - 100% = COMPLETADA
 */
export function determinarEstadoPorProgreso(progreso: number): 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' {
  if (progreso === 0) return 'PENDIENTE'
  if (progreso === 100) return 'COMPLETADA'
  return 'EN_PROGRESO'
}

/**
 * Recalcula y actualiza el estado de una tarea padre basándose en el progreso.
 * También actualiza el estado de los padres recursivamente.
 */
export async function actualizarEstadoPorProgreso(tareaId: string): Promise<void> {
  const tarea = await prisma.tareaEDT.findUnique({
    where: { id: tareaId },
    select: { id: true, progreso: true, padreId: true, hijos: { select: { id: true } } },
  })

  if (!tarea) return

  // Solo actualizar estado automáticamente si la tarea tiene hijos
  // Las tareas hoja (sin hijos) se actualizan manualmente
  if (tarea.hijos.length > 0) {
    const nuevoEstado = determinarEstadoPorProgreso(tarea.progreso)
    await prisma.tareaEDT.update({
      where: { id: tareaId },
      data: { estado: nuevoEstado },
    })
  }

  // Propagar al padre
  if (tarea.padreId) {
    await actualizarEstadoPorProgreso(tarea.padreId)
  }
}
