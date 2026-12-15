'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import { ArrowLeft, FileText, Table, Download, Loader2 } from 'lucide-react'
import { exportProyectoPDF, exportRiesgosPDF } from '@/lib/exporters/pdf'
import { exportProyectoExcel, exportRiesgosExcel } from '@/lib/exporters/excel'
import * as XLSX from 'xlsx'

interface Proyecto {
  id: string
  nombre: string
  descripcion: string | null
  objetivos: string | null
  alcance: string | null
  estado: string
  fechaInicio: string | null
  fechaFin: string | null
  presupuesto: number | null
  faseActual: { nombre: string } | null
  tareasEDT: any[]
  riesgos: any[]
  usuarios: any[]
  stats: {
    progreso: number
    totalTareas: number
    tareasCompletadas: number
    riesgosActivos: number
    riesgosCriticos: number
  }
}

export default function ReportesPage({
  params,
}: {
  params: { id: string }
}) {
  const { id: proyectoId } = params
  const router = useRouter()
  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [exportingPDF, setExportingPDF] = useState<string | null>(null)
  const [exportingExcel, setExportingExcel] = useState<string | null>(null)
  const { toast } = useToast()

  const fetchProyecto = async () => {
    try {
      const res = await fetch(`/api/proyectos/${proyectoId}`)
      if (!res.ok) throw new Error('Error al cargar')
      const data = await res.json()
      setProyecto(data)
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo cargar el proyecto',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchProyecto()
  }, [proyectoId])

  const handleExportPDF = async (type: string) => {
    if (!proyecto) return

    setExportingPDF(type)
    try {
      let doc
      let filename

      if (type === 'estado') {
        doc = exportProyectoPDF({
          nombre: proyecto.nombre,
          descripcion: proyecto.descripcion || undefined,
          estado: proyecto.estado,
          faseActual: proyecto.faseActual?.nombre,
          fechaInicio: proyecto.fechaInicio || undefined,
          fechaFin: proyecto.fechaFin || undefined,
          presupuesto: proyecto.presupuesto || undefined,
          stats: proyecto.stats,
          tareas: proyecto.tareasEDT,
          riesgos: proyecto.riesgos,
        })
        filename = `${proyecto.nombre.replace(/\s+/g, '_')}_Estado.pdf`
      } else {
        doc = exportRiesgosPDF(proyecto, proyecto.riesgos)
        filename = `${proyecto.nombre.replace(/\s+/g, '_')}_Riesgos.pdf`
      }

      doc.save(filename)
      toast({ title: 'Reporte exportado', description: filename })
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo generar el PDF',
        variant: 'destructive',
      })
    } finally {
      setExportingPDF(null)
    }
  }

  const handleExportExcel = async (type: string) => {
    if (!proyecto) return

    setExportingExcel(type)
    try {
      let wb
      let filename

      if (type === 'completo') {
        wb = exportProyectoExcel(proyecto)
        filename = `${proyecto.nombre.replace(/\s+/g, '_')}_Completo.xlsx`
      } else {
        wb = exportRiesgosExcel(proyecto, proyecto.riesgos)
        filename = `${proyecto.nombre.replace(/\s+/g, '_')}_Riesgos.xlsx`
      }

      XLSX.writeFile(wb, filename)
      toast({ title: 'Reporte exportado', description: filename })
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo generar el Excel',
        variant: 'destructive',
      })
    } finally {
      setExportingExcel(null)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Cargando...</p>
      </div>
    )
  }

  if (!proyecto) return null

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Reportes</h1>
          <p className="text-muted-foreground">{proyecto.nombre}</p>
        </div>
      </div>

      {/* Reportes PDF */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-red-500" />
              Informe de Estado
            </CardTitle>
            <CardDescription>
              Resumen ejecutivo del proyecto con KPIs, riesgos principales y
              estado general.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => handleExportPDF('estado')}
              disabled={!!exportingPDF}
              className="w-full"
            >
              {exportingPDF === 'estado' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Descargar PDF
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-red-500" />
              Matriz de Riesgos
            </CardTitle>
            <CardDescription>
              Lista completa de riesgos con probabilidad, impacto, severidad y
              planes de acción.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => handleExportPDF('riesgos')}
              disabled={!!exportingPDF || proyecto.riesgos.length === 0}
              className="w-full"
            >
              {exportingPDF === 'riesgos' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Descargar PDF
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Reportes Excel */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Table className="h-5 w-5 text-green-500" />
              Reporte Completo
            </CardTitle>
            <CardDescription>
              Excel con múltiples hojas: resumen, EDT, riesgos y equipo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => handleExportExcel('completo')}
              disabled={!!exportingExcel}
              variant="outline"
              className="w-full"
            >
              {exportingExcel === 'completo' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Descargar Excel
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Table className="h-5 w-5 text-green-500" />
              Registro de Riesgos
            </CardTitle>
            <CardDescription>
              Excel detallado con todos los campos de cada riesgo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => handleExportExcel('riesgos')}
              disabled={!!exportingExcel || proyecto.riesgos.length === 0}
              variant="outline"
              className="w-full"
            >
              {exportingExcel === 'riesgos' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Descargar Excel
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Info */}
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-muted-foreground">
            Los reportes se generan con los datos actuales del proyecto. Para
            información más actualizada, genera el reporte después de completar
            las actualizaciones pendientes.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
