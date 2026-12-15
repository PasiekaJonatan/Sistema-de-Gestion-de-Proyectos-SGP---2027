'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/components/ui/use-toast'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  ArrowLeft,
  Calendar,
  Target,
  FileText,
  AlertTriangle,
  CheckCircle,
  Clock,
  DollarSign,
  Users,
  Plus,
  Trash2,
} from 'lucide-react'
import { EstadoProyectoLabels, EstadoProyecto, RolProyectoLabels, RolProyecto } from '@/types'
import { formatDate, getSeveridadColor, getSeveridadLabel } from '@/lib/utils'
import Link from 'next/link'
import { ResumenTab } from '@/components/proyecto/resumen-tab'

interface Proyecto {
  id: string
  nombre: string
  descripcion: string | null
  objetivos: string | null
  alcance: string | null
  fechaInicio: string | null
  fechaFin: string | null
  presupuesto: number | null
  estado: EstadoProyecto
  faseActual: any
  fases: any[]
  usuarios: any[]
  tareasEDT: any[]
  riesgos: any[]
  stats: {
    totalTareas: number
    tareasCompletadas: number
    progreso: number
    riesgosActivos: number
    riesgosCriticos: number
  }
}

export default function ProyectoDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const { id } = params
  const router = useRouter()
  const { data: session } = useSession()
  const [proyecto, setProyecto] = useState<Proyecto | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [desarrolloModal, setDesarrolloModal] = useState<{
    open: boolean
    checkId: string
    descripcion: string
    desarrollo: string
  }>({ open: false, checkId: '', descripcion: '', desarrollo: '' })
  const [equipoModal, setEquipoModal] = useState(false)
  const [usuariosDisponibles, setUsuariosDisponibles] = useState<any[]>([])
  const [nuevoMiembro, setNuevoMiembro] = useState({ usuarioId: '', rol: 'INTEGRANTE' })
  const { toast } = useToast()
  const pathname = usePathname()

  const fetchProyecto = useCallback(async () => {
    try {
      const res = await fetch(`/api/proyectos/${id}`, { cache: 'no-store' })
      if (!res.ok) {
        if (res.status === 404) {
          router.push('/proyectos')
          return
        }
        throw new Error('Error al cargar proyecto')
      }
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
  }, [id, router, toast])

  // Fetch on mount and pathname change
  useEffect(() => {
    fetchProyecto()
  }, [fetchProyecto, pathname])

  // Refetch when window gains focus (after returning from EDT/Riesgos pages)
  useEffect(() => {
    const handleFocus = () => fetchProyecto()
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [fetchProyecto])

  const handleCheckItem = async (faseId: string, checkId: string, completado: boolean) => {
    try {
      const res = await fetch(`/api/checks/${checkId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completado }),
      })

      if (!res.ok) throw new Error('Error al actualizar')

      fetchProyecto()
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo actualizar el checklist',
        variant: 'destructive',
      })
    }
  }

  const openDesarrolloModal = (item: any) => {
    setDesarrolloModal({
      open: true,
      checkId: item.id,
      descripcion: item.descripcion,
      desarrollo: item.desarrollo || '',
    })
  }

  const handleSaveDesarrollo = async () => {
    try {
      const res = await fetch(`/api/checks/${desarrolloModal.checkId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ desarrollo: desarrolloModal.desarrollo }),
      })

      if (!res.ok) throw new Error('Error al guardar')

      toast({ title: 'Desarrollo guardado' })
      setDesarrolloModal({ open: false, checkId: '', descripcion: '', desarrollo: '' })
      fetchProyecto()
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo guardar el desarrollo',
        variant: 'destructive',
      })
    }
  }

  const openEquipoModal = async () => {
    try {
      const res = await fetch('/api/usuarios')
      if (res.ok) {
        const usuarios = await res.json()
        // Filtrar usuarios que ya están en el proyecto
        const idsEnProyecto = proyecto?.usuarios.map((u) => u.usuarioId) || []
        const disponibles = usuarios.filter((u: any) => !idsEnProyecto.includes(u.id))
        setUsuariosDisponibles(disponibles)
      }
    } catch (error) {
      console.error('Error al cargar usuarios:', error)
    }
    setNuevoMiembro({ usuarioId: '', rol: 'INTEGRANTE' })
    setEquipoModal(true)
  }

  const handleAddMiembro = async () => {
    if (!nuevoMiembro.usuarioId) {
      toast({ title: 'Selecciona un usuario', variant: 'destructive' })
      return
    }

    try {
      const res = await fetch(`/api/proyectos/${id}/usuarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nuevoMiembro),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Error al agregar')
      }

      toast({ title: 'Miembro agregado al equipo' })
      setEquipoModal(false)
      fetchProyecto()
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Error al agregar miembro',
        variant: 'destructive',
      })
    }
  }

  const handleRemoveMiembro = async (usuarioId: string) => {
    try {
      const res = await fetch(`/api/proyectos/${id}/usuarios/${usuarioId}`, {
        method: 'DELETE',
      })

      if (!res.ok) throw new Error('Error al eliminar')

      toast({ title: 'Miembro eliminado del equipo' })
      fetchProyecto()
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo eliminar el miembro',
        variant: 'destructive',
      })
    }
  }

  const handleChangeEstado = async (nuevoEstado: EstadoProyecto) => {
    try {
      const res = await fetch(`/api/proyectos/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: nuevoEstado }),
      })

      if (!res.ok) throw new Error('Error al cambiar estado')

      toast({ title: 'Estado actualizado' })
      fetchProyecto()
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo cambiar el estado',
        variant: 'destructive',
      })
    }
  }

  const getEstadoColor = (estado: EstadoProyecto) => {
    const colors: Record<EstadoProyecto, string> = {
      PLANIFICACION: 'bg-blue-500/10 text-blue-500',
      EN_CURSO: 'bg-green-500/10 text-green-500',
      PAUSADO: 'bg-yellow-500/10 text-yellow-500',
      COMPLETADO: 'bg-gray-500/10 text-gray-500',
      CANCELADO: 'bg-red-500/10 text-red-500',
    }
    return colors[estado]
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Cargando proyecto...</p>
      </div>
    )
  }

  if (!proyecto) {
    return null
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold">{proyecto.nombre}</h1>
            <Badge
              variant="outline"
              className={getEstadoColor(proyecto.estado)}
            >
              {EstadoProyectoLabels[proyecto.estado]}
            </Badge>
          </div>
          {proyecto.descripcion && (
            <p className="text-muted-foreground mt-1">{proyecto.descripcion}</p>
          )}
        </div>
        <Select value={proyecto.estado} onValueChange={(value) => handleChangeEstado(value as EstadoProyecto)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Cambiar estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="PLANIFICACION">Planificación</SelectItem>
            <SelectItem value="EN_CURSO">En Curso</SelectItem>
            <SelectItem value="PAUSADO">Pausado</SelectItem>
            <SelectItem value="COMPLETADO">Completado</SelectItem>
            <SelectItem value="CANCELADO">Cancelado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avance General (Tareas)</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{proyecto.stats.progreso}%</div>
            <Progress value={proyecto.stats.progreso} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-1">
              {proyecto.stats.tareasCompletadas} de {proyecto.stats.totalTareas} tareas
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Fase Actual</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {proyecto.faseActual?.nombre || '-'}
            </div>
            <p className="text-xs text-muted-foreground mb-2">
              {proyecto.faseActual?.orden || 0} de {proyecto.fases.length} fases
            </p>
            {(() => {
              const totalChecks = proyecto.fases.reduce((acc, fase) => acc + fase.checkItems.length, 0)
              const completedChecks = proyecto.fases.reduce((acc, fase) =>
                acc + fase.checkItems.filter((c: any) => c.completado).length, 0)
              const progresoFases = totalChecks > 0 ? Math.round((completedChecks / totalChecks) * 100) : 0
              return (
                <div className="flex items-center gap-2">
                  <Progress value={progresoFases} className="h-2 flex-1" />
                  <span className="text-xs font-medium">{progresoFases}%</span>
                </div>
              )
            })()}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Riesgos Activos</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{proyecto.stats.riesgosActivos}</div>
            {proyecto.stats.riesgosCriticos > 0 && (
              <p className="text-xs text-destructive">
                {proyecto.stats.riesgosCriticos} críticos
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Presupuesto</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {proyecto.presupuesto
                ? `$${proyecto.presupuesto.toLocaleString()}`
                : '-'}
            </div>
            <p className="text-xs text-muted-foreground">Estimado</p>
          </CardContent>
        </Card>
      </div>

      {/* Contenido principal con tabs */}
      <Tabs defaultValue="fases" className="space-y-4">
        <TabsList>
          <TabsTrigger value="fases">Fases SGP</TabsTrigger>
          <TabsTrigger value="edt">EDT</TabsTrigger>
          <TabsTrigger value="riesgos">Riesgos</TabsTrigger>
          <TabsTrigger value="equipo">Equipo</TabsTrigger>
          <TabsTrigger value="info">Información</TabsTrigger>
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
        </TabsList>

        {/* Tab Fases */}
        <TabsContent value="fases" className="space-y-4">
          <div className="grid gap-4">
            {proyecto.fases.map((fase) => {
              const completados = fase.checkItems.filter(
                (c: any) => c.completado
              ).length
              const total = fase.checkItems.length
              const progreso = total > 0 ? (completados / total) * 100 : 0
              const isActual = proyecto.faseActual?.id === fase.id

              return (
                <Card
                  key={fase.id}
                  className={isActual ? 'border-primary' : ''}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                            fase.estado === 'COMPLETADA'
                              ? 'bg-green-500 text-white'
                              : fase.estado === 'EN_CURSO'
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {fase.orden}
                        </div>
                        <div>
                          <CardTitle className="text-lg flex items-center gap-2">
                            {fase.nombre}
                            {isActual && (
                              <Badge variant="outline" className="text-xs">
                                Actual
                              </Badge>
                            )}
                          </CardTitle>
                          <p className="text-sm text-muted-foreground">
                            {fase.descripcion}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{Math.round(progreso)}%</p>
                        <p className="text-xs text-muted-foreground">
                          {completados}/{total} items
                        </p>
                      </div>
                    </div>
                    <Progress value={progreso} className="mt-2" />
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {fase.checkItems.map((item: any) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-3 p-2 rounded hover:bg-muted/50 cursor-pointer"
                          onClick={() => openDesarrolloModal(item)}
                        >
                          <div onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={item.completado}
                              onCheckedChange={(checked) =>
                                handleCheckItem(fase.id, item.id, checked as boolean)
                              }
                            />
                          </div>
                          <div className="flex-1">
                            <span
                              className={
                                item.completado
                                  ? 'line-through text-muted-foreground'
                                  : ''
                              }
                            >
                              {item.descripcion}
                            </span>
                            {item.desarrollo && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                {item.desarrollo}
                              </p>
                            )}
                          </div>
                          {item.completadoPor && (
                            <span className="text-xs text-muted-foreground">
                              {item.completadoPor.nombre}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </TabsContent>

        {/* Tab EDT */}
        <TabsContent value="edt">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Estructura de Desglose del Trabajo</CardTitle>
                <Link href={`/proyectos/${id}/edt`}>
                  <Button>Gestionar EDT</Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {proyecto.tareasEDT.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No hay tareas en el EDT</p>
                  <Link href={`/proyectos/${id}/edt`}>
                    <Button variant="link">Crear estructura</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {proyecto.tareasEDT
                    .filter((t) => !t.padreId)
                    .map((tarea) => (
                      <TareaItem
                        key={tarea.id}
                        tarea={tarea}
                        tareas={proyecto.tareasEDT}
                        level={0}
                      />
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Riesgos */}
        <TabsContent value="riesgos">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Registro de Riesgos</CardTitle>
                <Link href={`/proyectos/${id}/riesgos`}>
                  <Button>Gestionar Riesgos</Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {proyecto.riesgos.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertTriangle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No hay riesgos registrados</p>
                  <Link href={`/proyectos/${id}/riesgos`}>
                    <Button variant="link">Registrar riesgo</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {proyecto.riesgos.slice(0, 5).map((riesgo) => (
                    <div
                      key={riesgo.id}
                      className="flex items-center justify-between p-3 rounded-lg border"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm text-muted-foreground">
                            {riesgo.codigo}
                          </span>
                          <span className="font-medium">{riesgo.descripcion}</span>
                        </div>
                        {riesgo.responsable && (
                          <p className="text-sm text-muted-foreground">
                            Responsable: {riesgo.responsable.nombre}
                          </p>
                        )}
                      </div>
                      <Badge
                        variant="outline"
                        className={getSeveridadColor(riesgo.severidad)}
                      >
                        {getSeveridadLabel(riesgo.severidad)}
                      </Badge>
                    </div>
                  ))}
                  {proyecto.riesgos.length > 5 && (
                    <Link href={`/proyectos/${id}/riesgos`}>
                      <Button variant="link" className="w-full">
                        Ver todos los riesgos ({proyecto.riesgos.length})
                      </Button>
                    </Link>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Equipo */}
        <TabsContent value="equipo">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Equipo del Proyecto</CardTitle>
                <Button onClick={openEquipoModal}>
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Miembro
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {proyecto.usuarios.map((pu) => (
                  <div
                    key={pu.id}
                    className="flex items-center justify-between p-3 rounded-lg border group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Users className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{pu.usuario.nombre}</p>
                        <p className="text-sm text-muted-foreground">
                          @{pu.usuario.username}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">
                        {RolProyectoLabels[pu.rol as RolProyecto] || pu.rol}
                      </Badge>
                      {pu.rol !== 'MANAGER' && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => handleRemoveMiembro(pu.usuarioId)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Info */}
        <TabsContent value="info">
          <Card>
            <CardHeader>
              <CardTitle>Información del Proyecto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Fecha de Inicio</p>
                  <p className="font-medium">
                    {proyecto.fechaInicio
                      ? formatDate(proyecto.fechaInicio)
                      : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Fecha de Fin</p>
                  <p className="font-medium">
                    {proyecto.fechaFin ? formatDate(proyecto.fechaFin) : '-'}
                  </p>
                </div>
              </div>
              {proyecto.objetivos && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Objetivos</p>
                  <p className="whitespace-pre-wrap">{proyecto.objetivos}</p>
                </div>
              )}
              {proyecto.alcance && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Alcance</p>
                  <p className="whitespace-pre-wrap">{proyecto.alcance}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Resumen */}
        <TabsContent value="resumen">
          <ResumenTab proyecto={proyecto} />
        </TabsContent>
      </Tabs>

      {/* Dialog Desarrollo */}
      <Dialog
        open={desarrolloModal.open}
        onOpenChange={(open) =>
          setDesarrolloModal({ ...desarrolloModal, open })
        }
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Desarrollo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-muted-foreground">Item</Label>
              <p className="font-medium">{desarrolloModal.descripcion}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="desarrollo">
                Descripción del desarrollo realizado
              </Label>
              <Textarea
                id="desarrollo"
                value={desarrolloModal.desarrollo}
                onChange={(e) =>
                  setDesarrolloModal({
                    ...desarrolloModal,
                    desarrollo: e.target.value,
                  })
                }
                rows={6}
                placeholder="Describe las actividades realizadas, decisiones tomadas, resultados obtenidos..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  setDesarrolloModal({
                    open: false,
                    checkId: '',
                    descripcion: '',
                    desarrollo: '',
                  })
                }
              >
                Cancelar
              </Button>
              <Button onClick={handleSaveDesarrollo}>Guardar</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Agregar Miembro */}
      <Dialog open={equipoModal} onOpenChange={setEquipoModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Agregar Miembro al Equipo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Usuario</Label>
              <Select
                value={nuevoMiembro.usuarioId || '_none'}
                onValueChange={(value) =>
                  setNuevoMiembro({ ...nuevoMiembro, usuarioId: value === '_none' ? '' : value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar usuario..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none" disabled>Seleccionar usuario...</SelectItem>
                  {usuariosDisponibles.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.nombre} (@{u.username})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {usuariosDisponibles.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No hay usuarios disponibles para agregar
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Rol en el proyecto</Label>
              <Select
                value={nuevoMiembro.rol}
                onValueChange={(value) =>
                  setNuevoMiembro({ ...nuevoMiembro, rol: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MANAGER">Management</SelectItem>
                  <SelectItem value="TEAM_LEADER">Team Leader</SelectItem>
                  <SelectItem value="INTEGRANTE">Integrante</SelectItem>
                  <SelectItem value="SPONSOR">Sponsor</SelectItem>
                  <SelectItem value="STAKEHOLDER">Stakeholder</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setEquipoModal(false)}>
                Cancelar
              </Button>
              <Button onClick={handleAddMiembro} disabled={!nuevoMiembro.usuarioId}>
                Agregar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Componente auxiliar para mostrar tareas EDT
function TareaItem({
  tarea,
  tareas,
  level,
}: {
  tarea: any
  tareas: any[]
  level: number
}) {
  const hijos = tareas.filter((t) => t.padreId === tarea.id)
  const getEstadoIcon = (estado: string) => {
    if (estado === 'COMPLETADA') return <CheckCircle className="h-4 w-4 text-green-500" />
    if (estado === 'EN_PROGRESO') return <Clock className="h-4 w-4 text-blue-500" />
    return <div className="h-4 w-4 rounded-full border-2" />
  }

  return (
    <div>
      <div
        className="flex items-center gap-2 p-2 rounded hover:bg-muted/50"
        style={{ paddingLeft: `${level * 24 + 8}px` }}
      >
        {getEstadoIcon(tarea.estado)}
        <span className="font-mono text-sm text-muted-foreground">
          {tarea.codigo}
        </span>
        <span className={tarea.estado === 'COMPLETADA' ? 'text-muted-foreground' : ''}>
          {tarea.nombre}
        </span>
        {tarea.progreso > 0 && (
          <span className="text-xs text-muted-foreground ml-auto">
            {tarea.progreso}%
          </span>
        )}
      </div>
      {hijos.map((hijo) => (
        <TareaItem key={hijo.id} tarea={hijo} tareas={tareas} level={level + 1} />
      ))}
    </div>
  )
}
