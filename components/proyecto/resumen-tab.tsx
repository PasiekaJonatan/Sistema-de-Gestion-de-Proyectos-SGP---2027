'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Loader2, FileText, TableIcon, Brain, Sparkles } from 'lucide-react'
import { formatDate, getSeveridadLabel } from '@/lib/utils'
import { EstadoProyectoLabels, EstadoProyecto, RolProyectoLabels } from '@/types'

interface ResumenTabProps {
  proyecto: any
}

type AudienciaIA = 'ejecutivo' | 'administrativo' | 'tecnico' | 'stakeholders' | 'general'

export function ResumenTab({ proyecto }: ResumenTabProps) {
  const [audiencia, setAudiencia] = useState<AudienciaIA>('general')
  const [resumenIA, setResumenIA] = useState<string>('')
  const [resumenParcial, setResumenParcial] = useState<string>('')
  const [loadingCompleto, setLoadingCompleto] = useState(false)
  const [loadingParcial, setLoadingParcial] = useState(false)

  // Generar resumen crudo (texto plano)
  const generarResumenCrudo = () => {
    let resumen = ''

    // Información del proyecto
    resumen += `=== PROYECTO: ${proyecto.nombre} ===\n`
    resumen += `Estado: ${EstadoProyectoLabels[proyecto.estado as EstadoProyecto]}\n`
    resumen += `Descripción: ${proyecto.descripcion || 'Sin descripción'}\n`
    resumen += `Objetivos: ${proyecto.objetivos || 'Sin objetivos definidos'}\n`
    resumen += `Alcance: ${proyecto.alcance || 'Sin alcance definido'}\n`
    resumen += `Fecha Inicio: ${proyecto.fechaInicio ? formatDate(proyecto.fechaInicio) : 'No definida'}\n`
    resumen += `Fecha Fin: ${proyecto.fechaFin ? formatDate(proyecto.fechaFin) : 'No definida'}\n`
    resumen += `Presupuesto: ${proyecto.presupuesto ? `$${proyecto.presupuesto.toLocaleString()}` : 'No definido'}\n`
    resumen += `Avance: ${proyecto.stats.progreso}%\n\n`

    // Fases SGP
    resumen += `=== FASES SGP ===\n`
    proyecto.fases.forEach((fase: any) => {
      const completados = fase.checkItems.filter((c: any) => c.completado).length
      const total = fase.checkItems.length
      resumen += `\n[${fase.nombre}] - ${fase.estado} (${completados}/${total} items)\n`
      resumen += `Descripción: ${fase.descripcion || ''}\n`
      fase.checkItems.forEach((item: any) => {
        resumen += `  ${item.completado ? '[X]' : '[ ]'} ${item.descripcion}\n`
        if (item.desarrollo) {
          resumen += `      Desarrollo: ${item.desarrollo}\n`
        }
      })
    })

    // EDT
    resumen += `\n=== EDT (Estructura de Desglose del Trabajo) ===\n`
    if (proyecto.tareasEDT.length === 0) {
      resumen += 'Sin tareas definidas\n'
    } else {
      proyecto.tareasEDT.forEach((tarea: any) => {
        const indent = '  '.repeat(tarea.nivel - 1)
        resumen += `${indent}${tarea.codigo} - ${tarea.nombre} [${tarea.estado}] ${tarea.progreso}%\n`
        if (tarea.descripcion) resumen += `${indent}  Descripción: ${tarea.descripcion}\n`
        if (tarea.responsable) resumen += `${indent}  Responsable: ${tarea.responsable.nombre}\n`
      })
    }

    // Riesgos
    resumen += `\n=== RIESGOS ===\n`
    if (proyecto.riesgos.length === 0) {
      resumen += 'Sin riesgos registrados\n'
    } else {
      proyecto.riesgos.forEach((riesgo: any) => {
        resumen += `\n${riesgo.codigo} - ${riesgo.descripcion}\n`
        resumen += `  Estado: ${riesgo.estado}\n`
        resumen += `  Probabilidad: ${riesgo.probabilidad} | Impacto: ${riesgo.impacto}\n`
        resumen += `  Severidad: ${getSeveridadLabel(riesgo.severidad)} (${riesgo.severidad})\n`
        if (riesgo.causa) resumen += `  Causa: ${riesgo.causa}\n`
        if (riesgo.consecuencia) resumen += `  Consecuencia: ${riesgo.consecuencia}\n`
        if (riesgo.planMitigacion) resumen += `  Plan Mitigación: ${riesgo.planMitigacion}\n`
        if (riesgo.planContingencia) resumen += `  Plan Contingencia: ${riesgo.planContingencia}\n`
        if (riesgo.responsable) resumen += `  Responsable: ${riesgo.responsable.nombre}\n`
      })
    }

    // Equipo
    resumen += `\n=== EQUIPO ===\n`
    proyecto.usuarios.forEach((pu: any) => {
      resumen += `- ${pu.usuario.nombre} (${RolProyectoLabels[pu.rol] || pu.rol})\n`
    })

    return resumen
  }

  // Generar resumen IA completo
  const generarResumenIACompleto = async () => {
    setLoadingCompleto(true)
    try {
      const res = await fetch('/api/ia/resumen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proyecto,
          tipo: 'completo',
          audiencia,
        }),
      })

      if (!res.ok) throw new Error('Error al generar resumen')

      const data = await res.json()
      setResumenIA(data.resumen)
    } catch (error) {
      setResumenIA('Error al generar el resumen. Verifica que la API de IA esté configurada correctamente.')
    } finally {
      setLoadingCompleto(false)
    }
  }

  // Generar resumen IA parcial
  const generarResumenIAParcial = async () => {
    setLoadingParcial(true)
    try {
      const res = await fetch('/api/ia/resumen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proyecto,
          tipo: 'parcial',
        }),
      })

      if (!res.ok) throw new Error('Error al generar resumen')

      const data = await res.json()
      setResumenParcial(data.resumen)
    } catch (error) {
      setResumenParcial('Error al generar el resumen. Verifica que la API de IA esté configurada correctamente.')
    } finally {
      setLoadingParcial(false)
    }
  }

  return (
    <Tabs defaultValue="crudo" className="space-y-4">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="crudo" className="flex items-center gap-2">
          <FileText className="h-4 w-4" />
          Crudo
        </TabsTrigger>
        <TabsTrigger value="procesados" className="flex items-center gap-2">
          <TableIcon className="h-4 w-4" />
          Procesados
        </TabsTrigger>
        <TabsTrigger value="ia-completo" className="flex items-center gap-2">
          <Brain className="h-4 w-4" />
          IA Completo
        </TabsTrigger>
        <TabsTrigger value="ia-parcial" className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" />
          IA Parcial
        </TabsTrigger>
      </TabsList>

      {/* Resumen Crudo */}
      <TabsContent value="crudo">
        <Card>
          <CardHeader>
            <CardTitle>Resumen Crudo</CardTitle>
            <p className="text-sm text-muted-foreground">
              Toda la información del proyecto en formato texto plano
            </p>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[600px] w-full rounded-md border p-4">
              <pre className="whitespace-pre-wrap font-mono text-sm">
                {generarResumenCrudo()}
              </pre>
            </ScrollArea>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Resumen Procesado (Tablas) */}
      <TabsContent value="procesados">
        <div className="space-y-6">
          {/* Info General */}
          <Card>
            <CardHeader>
              <CardTitle>Información General</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium w-1/4">Nombre</TableCell>
                    <TableCell>{proyecto.nombre}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Estado</TableCell>
                    <TableCell>
                      <Badge>{EstadoProyectoLabels[proyecto.estado as EstadoProyecto]}</Badge>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Avance</TableCell>
                    <TableCell>{proyecto.stats.progreso}%</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Fechas</TableCell>
                    <TableCell>
                      {proyecto.fechaInicio ? formatDate(proyecto.fechaInicio) : '-'} a{' '}
                      {proyecto.fechaFin ? formatDate(proyecto.fechaFin) : '-'}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium">Presupuesto</TableCell>
                    <TableCell>
                      {proyecto.presupuesto ? `$${proyecto.presupuesto.toLocaleString()}` : '-'}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Fases SGP */}
          <Card>
            <CardHeader>
              <CardTitle>Fases SGP</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fase</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Progreso</TableHead>
                    <TableHead>Items</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proyecto.fases.map((fase: any) => {
                    const completados = fase.checkItems.filter((c: any) => c.completado).length
                    const total = fase.checkItems.length
                    const progreso = total > 0 ? Math.round((completados / total) * 100) : 0
                    return (
                      <TableRow key={fase.id}>
                        <TableCell className="font-medium">{fase.nombre}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{fase.estado}</Badge>
                        </TableCell>
                        <TableCell>{progreso}%</TableCell>
                        <TableCell>{completados}/{total}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Tareas EDT */}
          <Card>
            <CardHeader>
              <CardTitle>Tareas EDT</CardTitle>
            </CardHeader>
            <CardContent>
              {proyecto.tareasEDT.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">Sin tareas</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Codigo</TableHead>
                      <TableHead>Nombre</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Progreso</TableHead>
                      <TableHead>Responsable</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {proyecto.tareasEDT.map((tarea: any) => (
                      <TableRow key={tarea.id}>
                        <TableCell className="font-mono">{tarea.codigo}</TableCell>
                        <TableCell>{tarea.nombre}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{tarea.estado}</Badge>
                        </TableCell>
                        <TableCell>{tarea.progreso}%</TableCell>
                        <TableCell>{tarea.responsable?.nombre || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Riesgos */}
          <Card>
            <CardHeader>
              <CardTitle>Riesgos</CardTitle>
            </CardHeader>
            <CardContent>
              {proyecto.riesgos.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">Sin riesgos</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Codigo</TableHead>
                      <TableHead>Descripcion</TableHead>
                      <TableHead>Probabilidad</TableHead>
                      <TableHead>Impacto</TableHead>
                      <TableHead>Severidad</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {proyecto.riesgos.map((riesgo: any) => (
                      <TableRow key={riesgo.id}>
                        <TableCell className="font-mono">{riesgo.codigo}</TableCell>
                        <TableCell>{riesgo.descripcion}</TableCell>
                        <TableCell>{riesgo.probabilidad}</TableCell>
                        <TableCell>{riesgo.impacto}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{getSeveridadLabel(riesgo.severidad)}</Badge>
                        </TableCell>
                        <TableCell>{riesgo.estado}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Equipo */}
          <Card>
            <CardHeader>
              <CardTitle>Equipo</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Rol en Proyecto</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {proyecto.usuarios.map((pu: any) => (
                    <TableRow key={pu.id}>
                      <TableCell>{pu.usuario.nombre}</TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {RolProyectoLabels[pu.rol] || pu.rol}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </TabsContent>

      {/* Resumen IA Completo */}
      <TabsContent value="ia-completo">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Resumen IA Completo</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Genera un resumen ejecutivo usando inteligencia artificial
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Select value={audiencia} onValueChange={(v) => setAudiencia(v as AudienciaIA)}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Audiencia" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ejecutivo">Ejecutivo</SelectItem>
                    <SelectItem value="administrativo">Administrativo</SelectItem>
                    <SelectItem value="tecnico">Tecnico</SelectItem>
                    <SelectItem value="stakeholders">Stakeholders</SelectItem>
                    <SelectItem value="general">General</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={generarResumenIACompleto} disabled={loadingCompleto}>
                  {loadingCompleto ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generando...
                    </>
                  ) : (
                    <>
                      <Brain className="mr-2 h-4 w-4" />
                      Generar Resumen
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {resumenIA ? (
              <ScrollArea className="h-[500px] w-full rounded-md border p-4">
                <div className="prose prose-sm max-w-none dark:prose-invert whitespace-pre-wrap">
                  {resumenIA}
                </div>
              </ScrollArea>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Selecciona la audiencia y genera el resumen</p>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Resumen IA Parcial */}
      <TabsContent value="ia-parcial">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Resumen IA Parcial</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Analisis de situacion: tareas pendientes, riesgos criticos, puntos de atencion
                </p>
              </div>
              <Button onClick={generarResumenIAParcial} disabled={loadingParcial}>
                {loadingParcial ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analizando...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Analizar Proyecto
                  </>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {resumenParcial ? (
              <ScrollArea className="h-[500px] w-full rounded-md border p-4">
                <div className="prose prose-sm max-w-none dark:prose-invert whitespace-pre-wrap">
                  {resumenParcial}
                </div>
              </ScrollArea>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Sparkles className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Genera un analisis automatico del estado del proyecto</p>
                <p className="text-xs mt-2">
                  Incluye: tareas pendientes, riesgos a atender, focos de atencion
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  )
}
