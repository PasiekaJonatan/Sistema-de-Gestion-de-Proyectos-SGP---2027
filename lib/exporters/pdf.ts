import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatDate } from '@/lib/utils'

interface ProyectoData {
  nombre: string
  descripcion?: string
  estado: string
  faseActual?: string
  fechaInicio?: string
  fechaFin?: string
  presupuesto?: number
  stats: {
    progreso: number
    totalTareas: number
    tareasCompletadas: number
    riesgosActivos: number
    riesgosCriticos: number
  }
  tareas: any[]
  riesgos: any[]
}

export function exportProyectoPDF(proyecto: ProyectoData) {
  const doc = new jsPDF()
  let y = 20

  // Título
  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text(proyecto.nombre, 14, y)
  y += 10

  // Estado y Fase
  doc.setFontSize(12)
  doc.setFont('helvetica', 'normal')
  doc.text(`Estado: ${proyecto.estado} | Fase: ${proyecto.faseActual || '-'}`, 14, y)
  y += 10

  // Fechas
  doc.setFontSize(10)
  doc.text(
    `Inicio: ${formatDate(proyecto.fechaInicio)} | Fin: ${formatDate(proyecto.fechaFin)}`,
    14,
    y
  )
  y += 15

  // Resumen Ejecutivo
  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.text('Resumen Ejecutivo', 14, y)
  y += 8

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')

  const stats = [
    ['Avance General', `${proyecto.stats.progreso}%`],
    ['Tareas Completadas', `${proyecto.stats.tareasCompletadas} de ${proyecto.stats.totalTareas}`],
    ['Riesgos Activos', `${proyecto.stats.riesgosActivos}`],
    ['Riesgos Críticos', `${proyecto.stats.riesgosCriticos}`],
    ['Presupuesto', proyecto.presupuesto ? `$${proyecto.presupuesto.toLocaleString()}` : '-'],
  ]

  autoTable(doc, {
    startY: y,
    head: [['Indicador', 'Valor']],
    body: stats,
    theme: 'grid',
    headStyles: { fillColor: [59, 130, 246] },
    margin: { left: 14 },
    tableWidth: 80,
  })

  y = (doc as any).lastAutoTable.finalY + 15

  // Top 5 Riesgos
  if (proyecto.riesgos.length > 0) {
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text('Top 5 Riesgos', 14, y)
    y += 8

    const riesgosData = proyecto.riesgos.slice(0, 5).map((r) => [
      r.codigo,
      r.descripcion.substring(0, 50) + (r.descripcion.length > 50 ? '...' : ''),
      r.severidad.toString(),
      r.estado,
    ])

    autoTable(doc, {
      startY: y,
      head: [['Código', 'Descripción', 'Severidad', 'Estado']],
      body: riesgosData,
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246] },
      margin: { left: 14 },
      columnStyles: {
        1: { cellWidth: 80 },
      },
    })

    y = (doc as any).lastAutoTable.finalY + 15
  }

  // Descripción
  if (proyecto.descripcion) {
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    doc.text('Descripción', 14, y)
    y += 8

    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    const lines = doc.splitTextToSize(proyecto.descripcion, 180)
    doc.text(lines, 14, y)
  }

  // Footer
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(
      `Generado el ${formatDate(new Date().toISOString())} | Página ${i} de ${pageCount}`,
      14,
      doc.internal.pageSize.height - 10
    )
  }

  return doc
}

export function exportRiesgosPDF(proyecto: { nombre: string }, riesgos: any[]) {
  const doc = new jsPDF('landscape')

  // Título
  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text(`Matriz de Riesgos - ${proyecto.nombre}`, 14, 20)

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.text(`Fecha: ${formatDate(new Date().toISOString())}`, 14, 28)

  // Tabla de riesgos
  const riesgosData = riesgos.map((r) => [
    r.codigo,
    r.descripcion.substring(0, 40) + (r.descripcion.length > 40 ? '...' : ''),
    r.probabilidad,
    r.impacto,
    r.severidad.toString(),
    r.estado,
    r.responsable?.nombre || '-',
  ])

  autoTable(doc, {
    startY: 35,
    head: [['Código', 'Descripción', 'Prob.', 'Impacto', 'Sev.', 'Estado', 'Responsable']],
    body: riesgosData,
    theme: 'grid',
    headStyles: { fillColor: [59, 130, 246] },
    styles: { fontSize: 8 },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 70 },
      4: { halign: 'center' },
    },
  })

  return doc
}
