'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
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
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useToast } from '@/components/ui/use-toast'
import {
  ArrowLeft,
  Plus,
  ChevronRight,
  ChevronDown,
  Pencil,
  Trash2,
  CheckCircle,
  Clock,
  AlertCircle,
} from 'lucide-react'
import { EstadoTareaLabels, EstadoTarea } from '@/types'
import { cn } from '@/lib/utils'

interface Tarea {
  id: string
  codigo: string
  nombre: string
  descripcion: string | null
  nivel: number
  orden: number
  padreId: string | null
  estado: EstadoTarea
  progreso: number
  responsable: { id: string; nombre: string } | null
  responsableId: string | null
  fechaInicio: string | null
  fechaFin: string | null
  duracionEstimada: number | null
  costoEstimado: number | null
  _count: { hijos: number }
}

interface Usuario {
  id: string
  nombre: string
}

export default function EDTPage({
  params,
}: {
  params: { id: string }
}) {
  const { id: proyectoId } = params
  const router = useRouter()
  const [tareas, setTareas] = useState<Tarea[]>([])
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Tarea | null>(null)
  const [parentId, setParentId] = useState<string | null>(null)
  const [deleteTask, setDeleteTask] = useState<Tarea | null>(null)
  const { toast } = useToast()

  const [formData, setFormData] = useState({
    nombre: '',
    descripcion: '',
    responsableId: '',
    fechaInicio: '',
    fechaFin: '',
    duracionEstimada: '',
    costoEstimado: '',
    estado: EstadoTarea.PENDIENTE,
    progreso: '0',
  })

  const fetchTareas = async () => {
    try {
      const res = await fetch(`/api/proyectos/${proyectoId}/tareas`)
      if (!res.ok) throw new Error('Error al cargar tareas')
      const data = await res.json()
      setTareas(data)
      // Expandir todos por defecto
      setExpandedIds(new Set(data.map((t: Tarea) => t.id)))
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudieron cargar las tareas',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  const fetchUsuarios = async () => {
    try {
      const res = await fetch('/api/usuarios')
      if (res.ok) {
        const data = await res.json()
        setUsuarios(data)
      }
    } catch (error) {
      console.error('Error al cargar usuarios:', error)
    }
  }

  useEffect(() => {
    fetchTareas()
    fetchUsuarios()
  }, [proyectoId])

  const toggleExpand = (id: string) => {
    const newExpanded = new Set(expandedIds)
    if (newExpanded.has(id)) {
      newExpanded.delete(id)
    } else {
      newExpanded.add(id)
    }
    setExpandedIds(newExpanded)
  }

  const openCreateDialog = (parentId: string | null = null) => {
    setParentId(parentId)
    setEditingTask(null)
    setFormData({
      nombre: '',
      descripcion: '',
      responsableId: '',
      fechaInicio: '',
      fechaFin: '',
      duracionEstimada: '',
      costoEstimado: '',
      estado: EstadoTarea.PENDIENTE,
      progreso: '0',
    })
    setIsDialogOpen(true)
  }

  const openEditDialog = (tarea: Tarea) => {
    setEditingTask(tarea)
    setParentId(null)
    setFormData({
      nombre: tarea.nombre,
      descripcion: tarea.descripcion || '',
      responsableId: tarea.responsableId || '',
      fechaInicio: tarea.fechaInicio?.split('T')[0] || '',
      fechaFin: tarea.fechaFin?.split('T')[0] || '',
      duracionEstimada: tarea.duracionEstimada?.toString() || '',
      costoEstimado: tarea.costoEstimado?.toString() || '',
      estado: tarea.estado,
      progreso: tarea.progreso.toString(),
    })
    setIsDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const url = editingTask
        ? `/api/tareas/${editingTask.id}`
        : `/api/proyectos/${proyectoId}/tareas`
      const method = editingTask ? 'PATCH' : 'POST'

      const body: any = {
        nombre: formData.nombre,
        descripcion: formData.descripcion || undefined,
        responsableId: formData.responsableId || undefined,
        fechaInicio: formData.fechaInicio || undefined,
        fechaFin: formData.fechaFin || undefined,
        duracionEstimada: formData.duracionEstimada
          ? parseInt(formData.duracionEstimada)
          : undefined,
        costoEstimado: formData.costoEstimado
          ? parseFloat(formData.costoEstimado)
          : undefined,
      }

      if (editingTask) {
        body.estado = formData.estado
        body.progreso = parseInt(formData.progreso)
      } else if (parentId) {
        body.padreId = parentId
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Error al guardar')
      }

      toast({
        title: editingTask ? 'Tarea actualizada' : 'Tarea creada',
      })

      setIsDialogOpen(false)
      fetchTareas()
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Error al guardar',
        variant: 'destructive',
      })
    }
  }

  const handleDelete = async () => {
    if (!deleteTask) return

    try {
      const res = await fetch(`/api/tareas/${deleteTask.id}`, {
        method: 'DELETE',
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Error al eliminar')
      }

      toast({ title: 'Tarea eliminada' })
      setDeleteTask(null)
      fetchTareas()
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Error al eliminar',
        variant: 'destructive',
      })
    }
  }

  const getEstadoIcon = (estado: EstadoTarea) => {
    switch (estado) {
      case 'COMPLETADA':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'EN_PROGRESO':
        return <Clock className="h-4 w-4 text-blue-500" />
      case 'BLOQUEADA':
        return <AlertCircle className="h-4 w-4 text-red-500" />
      case 'CANCELADA':
        return <AlertCircle className="h-4 w-4 text-gray-500" />
      default:
        return <div className="h-4 w-4 rounded-full border-2 border-muted-foreground" />
    }
  }

  const getEstadoBadgeColor = (estado: EstadoTarea) => {
    switch (estado) {
      case 'COMPLETADA':
        return 'bg-green-500/10 text-green-600 border-green-500/20'
      case 'EN_PROGRESO':
        return 'bg-blue-500/10 text-blue-600 border-blue-500/20'
      case 'BLOQUEADA':
        return 'bg-red-500/10 text-red-600 border-red-500/20'
      case 'CANCELADA':
        return 'bg-gray-500/10 text-gray-600 border-gray-500/20'
      default:
        return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20'
    }
  }

  const renderTarea = (tarea: Tarea, level: number = 0) => {
    const hijos = tareas.filter((t) => t.padreId === tarea.id)
    const tieneHijos = hijos.length > 0
    const estaExpandido = expandedIds.has(tarea.id)

    return (
      <div key={tarea.id}>
        <div
          className={cn(
            'flex items-center gap-2 p-3 rounded-lg hover:bg-muted/50 group',
            tarea.estado === 'COMPLETADA' && 'opacity-60'
          )}
          style={{ paddingLeft: `${level * 24 + 12}px` }}
        >
          {/* Expand button */}
          <button
            onClick={() => tieneHijos && toggleExpand(tarea.id)}
            className={cn(
              'w-5 h-5 flex items-center justify-center',
              !tieneHijos && 'invisible'
            )}
          >
            {tieneHijos &&
              (estaExpandido ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              ))}
          </button>

          {/* Estado icon */}
          {getEstadoIcon(tarea.estado)}

          {/* Código */}
          <span className="font-mono text-sm text-muted-foreground min-w-[60px]">
            {tarea.codigo}
          </span>

          {/* Nombre */}
          <span className="flex-1 font-medium">{tarea.nombre}</span>

          {/* Estado */}
          <Badge variant="outline" className={cn("text-xs", getEstadoBadgeColor(tarea.estado))}>
            {EstadoTareaLabels[tarea.estado]}
          </Badge>

          {/* Responsable */}
          {tarea.responsable && (
            <Badge variant="outline" className="text-xs">
              {tarea.responsable.nombre}
            </Badge>
          )}

          {/* Progreso */}
          <div className="flex items-center gap-2 w-32">
            <Progress value={tarea.progreso} className="h-2" />
            <span className="text-xs text-muted-foreground w-8">
              {tarea.progreso}%
            </span>
          </div>

          {/* Acciones */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => openCreateDialog(tarea.id)}
              title="Agregar subtarea"
            >
              <Plus className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => openEditDialog(tarea)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            {tarea._count.hijos === 0 && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setDeleteTask(tarea)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        </div>

        {/* Hijos */}
        {tieneHijos && estaExpandido && (
          <div>{hijos.map((hijo) => renderTarea(hijo, level + 1))}</div>
        )}
      </div>
    )
  }

  const tareasRaiz = tareas.filter((t) => !t.padreId)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">
            Estructura de Desglose del Trabajo
          </h1>
          <p className="text-muted-foreground">
            Gestiona la jerarquía de tareas del proyecto
          </p>
        </div>
        <Button onClick={() => openCreateDialog(null)}>
          <Plus className="mr-2 h-4 w-4" />
          Nueva Tarea
        </Button>
      </div>

      {/* EDT */}
      <Card>
        <CardHeader>
          <CardTitle>EDT del Proyecto</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Cargando estructura...
            </div>
          ) : tareasRaiz.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground mb-4">
                No hay tareas en el EDT
              </p>
              <Button onClick={() => openCreateDialog(null)}>
                <Plus className="mr-2 h-4 w-4" />
                Crear primera tarea
              </Button>
            </div>
          ) : (
            <div className="space-y-1">
              {tareasRaiz.map((tarea) => renderTarea(tarea))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog crear/editar */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingTask
                ? 'Editar Tarea'
                : parentId
                ? 'Nueva Subtarea'
                : 'Nueva Tarea'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre *</Label>
              <Input
                id="nombre"
                value={formData.nombre}
                onChange={(e) =>
                  setFormData({ ...formData, nombre: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="descripcion">Descripcion</Label>
              <Textarea
                id="descripcion"
                value={formData.descripcion}
                onChange={(e) =>
                  setFormData({ ...formData, descripcion: e.target.value })
                }
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="responsable">Responsable</Label>
                <Select
                  value={formData.responsableId || '_none'}
                  onValueChange={(value) =>
                    setFormData({ ...formData, responsableId: value === '_none' ? '' : value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Sin asignar</SelectItem>
                    {usuarios.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="duracion">Duración (horas)</Label>
                <Input
                  id="duracion"
                  type="number"
                  value={formData.duracionEstimada}
                  onChange={(e) =>
                    setFormData({ ...formData, duracionEstimada: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fechaInicio">Fecha Inicio</Label>
                <Input
                  id="fechaInicio"
                  type="date"
                  value={formData.fechaInicio}
                  onChange={(e) =>
                    setFormData({ ...formData, fechaInicio: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fechaFin">Fecha Fin</Label>
                <Input
                  id="fechaFin"
                  type="date"
                  value={formData.fechaFin}
                  onChange={(e) =>
                    setFormData({ ...formData, fechaFin: e.target.value })
                  }
                />
              </div>
            </div>
            {editingTask && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="estado">Estado</Label>
                  <Select
                    value={formData.estado}
                    onValueChange={(value) =>
                      setFormData({ ...formData, estado: value as EstadoTarea })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(EstadoTareaLabels).map(([key, label]) => (
                        <SelectItem key={key} value={key}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="progreso">Progreso (%)</Label>
                  <Input
                    id="progreso"
                    type="number"
                    min="0"
                    max="100"
                    value={formData.progreso}
                    onChange={(e) =>
                      setFormData({ ...formData, progreso: e.target.value })
                    }
                  />
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit">
                {editingTask ? 'Guardar Cambios' : 'Crear Tarea'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm delete */}
      <AlertDialog open={!!deleteTask} onOpenChange={() => setDeleteTask(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Tarea</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de eliminar la tarea "{deleteTask?.nombre}"? Esta
              acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
