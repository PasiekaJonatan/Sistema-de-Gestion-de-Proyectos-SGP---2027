import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return '-'
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function formatDateTime(date: Date | string | null | undefined): string {
  if (!date) return '-'
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function calcularSeveridad(probabilidad: number, impacto: number): number {
  return probabilidad * impacto
}

export function getSeveridadColor(severidad: number): string {
  if (severidad >= 17) return 'text-red-500 bg-red-500/10'
  if (severidad >= 10) return 'text-orange-500 bg-orange-500/10'
  if (severidad >= 5) return 'text-yellow-500 bg-yellow-500/10'
  return 'text-green-500 bg-green-500/10'
}

export function getSeveridadLabel(severidad: number): string {
  if (severidad >= 17) return 'Crítico'
  if (severidad >= 10) return 'Alto'
  if (severidad >= 5) return 'Medio'
  return 'Bajo'
}

export function getEstadoColor(estado: string): string {
  const colores: Record<string, string> = {
    PLANIFICACION: 'text-blue-500 bg-blue-500/10',
    EN_CURSO: 'text-green-500 bg-green-500/10',
    PAUSADO: 'text-yellow-500 bg-yellow-500/10',
    COMPLETADO: 'text-gray-500 bg-gray-500/10',
    CANCELADO: 'text-red-500 bg-red-500/10',
    PENDIENTE: 'text-gray-500 bg-gray-500/10',
    EN_PROGRESO: 'text-blue-500 bg-blue-500/10',
    COMPLETADA: 'text-green-500 bg-green-500/10',
    BLOQUEADA: 'text-red-500 bg-red-500/10',
  }
  return colores[estado] || 'text-gray-500 bg-gray-500/10'
}

export function getEstadoLabel(estado: string): string {
  const labels: Record<string, string> = {
    PLANIFICACION: 'Planificación',
    EN_CURSO: 'En Curso',
    PAUSADO: 'Pausado',
    COMPLETADO: 'Completado',
    CANCELADO: 'Cancelado',
    PENDIENTE: 'Pendiente',
    EN_PROGRESO: 'En Progreso',
    COMPLETADA: 'Completada',
    BLOQUEADA: 'Bloqueada',
  }
  return labels[estado] || estado
}

export function generarCodigoEDT(nivel: number, orden: number, codigoPadre?: string): string {
  if (codigoPadre) {
    return `${codigoPadre}.${orden}`
  }
  return `${orden}`
}

export function generarCodigoRiesgo(numero: number): string {
  return `R-${String(numero).padStart(3, '0')}`
}
