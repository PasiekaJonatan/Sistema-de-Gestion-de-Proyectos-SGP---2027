import * as XLSX from 'xlsx'
import { formatDate } from '@/lib/utils'

export function exportProyectoExcel(proyecto: any) {
  const wb = XLSX.utils.book_new()

  // Hoja de Resumen
  const resumenData = [
    ['INFORME DE PROYECTO'],
    [],
    ['Nombre:', proyecto.nombre],
    ['Estado:', proyecto.estado],
    ['Fase Actual:', proyecto.faseActual?.nombre || '-'],
    ['Fecha Inicio:', formatDate(proyecto.fechaInicio)],
    ['Fecha Fin:', formatDate(proyecto.fechaFin)],
    ['Presupuesto:', proyecto.presupuesto ? `$${proyecto.presupuesto}` : '-'],
    [],
    ['INDICADORES'],
    ['Avance General:', `${proyecto.stats?.progreso || 0}%`],
    ['Tareas Completadas:', `${proyecto.stats?.tareasCompletadas || 0} de ${proyecto.stats?.totalTareas || 0}`],
    ['Riesgos Activos:', proyecto.stats?.riesgosActivos || 0],
    ['Riesgos Críticos:', proyecto.stats?.riesgosCriticos || 0],
    [],
    ['Descripción:', proyecto.descripcion || '-'],
    ['Objetivos:', proyecto.objetivos || '-'],
    ['Alcance:', proyecto.alcance || '-'],
  ]

  const wsResumen = XLSX.utils.aoa_to_sheet(resumenData)
  wsResumen['!cols'] = [{ wch: 20 }, { wch: 60 }]
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen')

  // Hoja de Tareas EDT
  if (proyecto.tareasEDT && proyecto.tareasEDT.length > 0) {
    const tareasHeader = ['Código', 'Nombre', 'Estado', 'Progreso', 'Responsable', 'Fecha Inicio', 'Fecha Fin']
    const tareasData = proyecto.tareasEDT.map((t: any) => [
      t.codigo,
      t.nombre,
      t.estado,
      `${t.progreso}%`,
      t.responsable?.nombre || '-',
      formatDate(t.fechaInicio),
      formatDate(t.fechaFin),
    ])

    const wsTareas = XLSX.utils.aoa_to_sheet([tareasHeader, ...tareasData])
    wsTareas['!cols'] = [
      { wch: 10 },
      { wch: 40 },
      { wch: 15 },
      { wch: 10 },
      { wch: 20 },
      { wch: 12 },
      { wch: 12 },
    ]
    XLSX.utils.book_append_sheet(wb, wsTareas, 'EDT')
  }

  // Hoja de Riesgos
  if (proyecto.riesgos && proyecto.riesgos.length > 0) {
    const riesgosHeader = [
      'Código',
      'Descripción',
      'Probabilidad',
      'Impacto',
      'Severidad',
      'Estado',
      'Responsable',
      'Plan Mitigación',
    ]
    const riesgosData = proyecto.riesgos.map((r: any) => [
      r.codigo,
      r.descripcion,
      r.probabilidad,
      r.impacto,
      r.severidad,
      r.estado,
      r.responsable?.nombre || '-',
      r.planMitigacion || '-',
    ])

    const wsRiesgos = XLSX.utils.aoa_to_sheet([riesgosHeader, ...riesgosData])
    wsRiesgos['!cols'] = [
      { wch: 10 },
      { wch: 50 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 15 },
      { wch: 20 },
      { wch: 40 },
    ]
    XLSX.utils.book_append_sheet(wb, wsRiesgos, 'Riesgos')
  }

  // Hoja de Equipo
  if (proyecto.usuarios && proyecto.usuarios.length > 0) {
    const equipoHeader = ['Nombre', 'Usuario', 'Rol en Proyecto', 'Rol Sistema']
    const equipoData = proyecto.usuarios.map((u: any) => [
      u.usuario.nombre,
      u.usuario.username,
      u.rol,
      u.usuario.rol,
    ])

    const wsEquipo = XLSX.utils.aoa_to_sheet([equipoHeader, ...equipoData])
    wsEquipo['!cols'] = [{ wch: 25 }, { wch: 30 }, { wch: 15 }, { wch: 20 }]
    XLSX.utils.book_append_sheet(wb, wsEquipo, 'Equipo')
  }

  return wb
}

export function exportRiesgosExcel(proyecto: { nombre: string }, riesgos: any[]) {
  const wb = XLSX.utils.book_new()

  const header = [
    'Código',
    'Descripción',
    'Causa',
    'Consecuencia',
    'Probabilidad',
    'Impacto',
    'Severidad',
    'Estado',
    'Responsable',
    'Plan Mitigación',
    'Plan Contingencia',
  ]

  const data = riesgos.map((r) => [
    r.codigo,
    r.descripcion,
    r.causa || '-',
    r.consecuencia || '-',
    r.probabilidad,
    r.impacto,
    r.severidad,
    r.estado,
    r.responsable?.nombre || '-',
    r.planMitigacion || '-',
    r.planContingencia || '-',
  ])

  const ws = XLSX.utils.aoa_to_sheet([
    [`Matriz de Riesgos - ${proyecto.nombre}`],
    [`Fecha: ${formatDate(new Date().toISOString())}`],
    [],
    header,
    ...data,
  ])

  ws['!cols'] = [
    { wch: 10 },
    { wch: 40 },
    { wch: 30 },
    { wch: 30 },
    { wch: 12 },
    { wch: 12 },
    { wch: 10 },
    { wch: 15 },
    { wch: 20 },
    { wch: 40 },
    { wch: 40 },
  ]

  XLSX.utils.book_append_sheet(wb, ws, 'Riesgos')

  return wb
}
