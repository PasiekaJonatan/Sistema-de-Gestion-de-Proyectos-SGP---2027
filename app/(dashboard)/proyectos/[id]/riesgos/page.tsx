'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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
import { ArrowLeft, Plus, Pencil, Trash2, Search } from 'lucide-react'
import {
  Probabilidad,
  Impacto,
  EstadoRiesgo,
  ProbabilidadLabels,
  ImpactoLabels,
  EstadoRiesgoLabels,
} from '@/types'
import { cn, getSeveridadColor, getSeveridadLabel } from '@/lib/utils'

interface Riesgo {
  id: string
  codigo: string
  descripcion: string
  causa: string | null
  consecuencia: string | null
  probabilidad: Probabilidad
  impacto: Impacto
  severidad: number
  estado: EstadoRiesgo
  responsable: { id: string; nombre: string } | null
  responsableId: string | null
  planMitigacion: string | null
  planContingencia: string | null
}

interface Usuario {
  id: string
  nombre: string
}

export default function RiesgosPage({
  params,
}: {
  params: { id: string }
}) {
  const { id: proyectoId } = params
  const router = useRouter()
  const [riesgos, setRiesgos] = useState<Riesgo[]>([])
  const [filteredRiesgos, setFilteredRiesgos] = useState<Riesgo[]>([])
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [search, setSearch] = useState('')
  const [filterEstado, setFilterEstado] = useState<string>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingRiesgo, setEditingRiesgo] = useState<Riesgo | null>(null)
  const [deleteRiesgo, setDeleteRiesgo] = useState<Riesgo | null>(null)
  const { toast } = useToast()

  const [formData, setFormData] = useState({
    descripcion: '',
    causa: '',
    consecuencia: '',
    probabilidad: 'MEDIA' as Probabilidad,
    impacto: 'MEDIO' as Impacto,
    responsableId: '',
    estado: 'IDENTIFICADO' as EstadoRiesgo,
    planMitigacion: '',
    planContingencia: '',
  })

  const fetchRiesgos = async () => {
    try {
      const res = await fetch(`/api/proyectos/${proyectoId}/riesgos`)
      if (!res.ok) throw new Error('Error al cargar riesgos')
      const data = await res.json()
      setRiesgos(data)
      setFilteredRiesgos(data)
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudieron cargar los riesgos',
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
    fetchRiesgos()
    fetchUsuarios()
  }, [proyectoId])

  useEffect(() => {
    let filtered = riesgos

    if (search) {
      filtered = filtered.filter(
        (r) =>
          r.codigo.toLowerCase().includes(search.toLowerCase()) ||
          r.descripcion.toLowerCase().includes(search.toLowerCase())
      )
    }

    if (filterEstado !== 'all') {
      filtered = filtered.filter((r) => r.estado === filterEstado)
    }

    setFilteredRiesgos(filtered)
  }, [search, filterEstado, riesgos])

  const openCreateDialog = () => {
    setEditingRiesgo(null)
    setFormData({
      descripcion: '',
      causa: '',
      consecuencia: '',
      probabilidad: Probabilidad.MEDIA,
      impacto: Impacto.MEDIO,
      responsableId: '',
      estado: EstadoRiesgo.IDENTIFICADO,
      planMitigacion: '',
      planContingencia: '',
    })
    setIsDialogOpen(true)
  }

  const openEditDialog = (riesgo: Riesgo) => {
    setEditingRiesgo(riesgo)
    setFormData({
      descripcion: riesgo.descripcion,
      causa: riesgo.causa || '',
      consecuencia: riesgo.consecuencia || '',
      probabilidad: riesgo.probabilidad,
      impacto: riesgo.impacto,
      responsableId: riesgo.responsableId || '',
      estado: riesgo.estado,
      planMitigacion: riesgo.planMitigacion || '',
      planContingencia: riesgo.planContingencia || '',
    })
    setIsDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const url = editingRiesgo
        ? `/api/riesgos/${editingRiesgo.id}`
        : `/api/proyectos/${proyectoId}/riesgos`
      const method = editingRiesgo ? 'PATCH' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          responsableId: formData.responsableId || undefined,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Error al guardar')
      }

      toast({
        title: editingRiesgo ? 'Riesgo actualizado' : 'Riesgo creado',
      })

      setIsDialogOpen(false)
      fetchRiesgos()
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Error al guardar',
        variant: 'destructive',
      })
    }
  }

  const handleDelete = async () => {
    if (!deleteRiesgo) return

    try {
      const res = await fetch(`/api/riesgos/${deleteRiesgo.id}`, {
        method: 'DELETE',
      })

      if (!res.ok) throw new Error('Error al eliminar')

      toast({ title: 'Riesgo eliminado' })
      setDeleteRiesgo(null)
      fetchRiesgos()
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo eliminar el riesgo',
        variant: 'destructive',
      })
    }
  }

  // Matriz visual de riesgos
  const renderMatriz = () => {
    const matriz: Record<string, Riesgo[]> = {}
    const probabilidades = ['MUY_ALTA', 'ALTA', 'MEDIA', 'BAJA', 'MUY_BAJA']
    const impactos = ['MUY_BAJO', 'BAJO', 'MEDIO', 'ALTO', 'MUY_ALTO']

    for (const prob of probabilidades) {
      for (const imp of impactos) {
        matriz[`${prob}-${imp}`] = riesgos.filter(
          (r) =>
            r.probabilidad === prob &&
            r.impacto === imp &&
            !['RESUELTO', 'ACEPTADO'].includes(r.estado)
        )
      }
    }

    const getCellColor = (prob: number, imp: number) => {
      const severidad = prob * imp
      if (severidad >= 17) return 'bg-red-500/20'
      if (severidad >= 10) return 'bg-orange-500/20'
      if (severidad >= 5) return 'bg-yellow-500/20'
      return 'bg-green-500/20'
    }

    const probValues: Record<string, number> = {
      MUY_ALTA: 5,
      ALTA: 4,
      MEDIA: 3,
      BAJA: 2,
      MUY_BAJA: 1,
    }

    const impValues: Record<string, number> = {
      MUY_ALTO: 5,
      ALTO: 4,
      MEDIO: 3,
      BAJO: 2,
      MUY_BAJO: 1,
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="border p-2 bg-muted"></th>
              {impactos.map((imp) => (
                <th
                  key={imp}
                  className="border p-2 bg-muted text-xs font-medium"
                >
                  {ImpactoLabels[imp as Impacto]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {probabilidades.map((prob) => (
              <tr key={prob}>
                <td className="border p-2 bg-muted text-xs font-medium">
                  {ProbabilidadLabels[prob as Probabilidad]}
                </td>
                {impactos.map((imp) => {
                  const key = `${prob}-${imp}`
                  const riesgosCell = matriz[key]
                  return (
                    <td
                      key={imp}
                      className={cn(
                        'border p-2 min-w-[80px] h-16 align-top',
                        getCellColor(probValues[prob], impValues[imp])
                      )}
                    >
                      <div className="flex flex-wrap gap-1">
                        {riesgosCell.map((r) => (
                          <Badge
                            key={r.id}
                            variant="outline"
                            className="text-xs cursor-pointer hover:bg-background"
                            onClick={() => openEditDialog(r)}
                          >
                            {r.codigo}
                          </Badge>
                        ))}
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">Gestión de Riesgos</h1>
          <p className="text-muted-foreground">
            Identifica y gestiona los riesgos del proyecto
          </p>
        </div>
        <Button onClick={openCreateDialog}>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Riesgo
        </Button>
      </div>

      {/* Matriz de Riesgos */}
      <Card>
        <CardHeader>
          <CardTitle>Matriz de Probabilidad e Impacto</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Cargando...
            </div>
          ) : (
            renderMatriz()
          )}
          <div className="flex gap-4 mt-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-green-500/20 border" />
              <span>Bajo (1-4)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-yellow-500/20 border" />
              <span>Medio (5-9)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-orange-500/20 border" />
              <span>Alto (10-16)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-red-500/20 border" />
              <span>Crítico (17-25)</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lista de Riesgos */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <CardTitle>Registro de Riesgos</CardTitle>
            <div className="flex-1" />
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterEstado} onValueChange={setFilterEstado}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {Object.entries(EstadoRiesgoLabels).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filteredRiesgos.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No hay riesgos registrados
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Descripción</TableHead>
                  <TableHead>Severidad</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Responsable</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRiesgos.map((riesgo) => (
                  <TableRow key={riesgo.id}>
                    <TableCell className="font-mono">{riesgo.codigo}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      {riesgo.descripcion}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={getSeveridadColor(riesgo.severidad)}
                      >
                        {getSeveridadLabel(riesgo.severidad)} ({riesgo.severidad})
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {EstadoRiesgoLabels[riesgo.estado]}
                      </Badge>
                    </TableCell>
                    <TableCell>{riesgo.responsable?.nombre || '-'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(riesgo)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteRiesgo(riesgo)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog crear/editar */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingRiesgo ? 'Editar Riesgo' : 'Nuevo Riesgo'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="descripcion">Descripción del Riesgo *</Label>
              <Textarea
                id="descripcion"
                value={formData.descripcion}
                onChange={(e) =>
                  setFormData({ ...formData, descripcion: e.target.value })
                }
                required
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="causa">Causa</Label>
                <Textarea
                  id="causa"
                  value={formData.causa}
                  onChange={(e) =>
                    setFormData({ ...formData, causa: e.target.value })
                  }
                  rows={2}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="consecuencia">Consecuencia</Label>
                <Textarea
                  id="consecuencia"
                  value={formData.consecuencia}
                  onChange={(e) =>
                    setFormData({ ...formData, consecuencia: e.target.value })
                  }
                  rows={2}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Probabilidad</Label>
                <Select
                  value={formData.probabilidad}
                  onValueChange={(value) =>
                    setFormData({ ...formData, probabilidad: value as Probabilidad })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ProbabilidadLabels).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Impacto</Label>
                <Select
                  value={formData.impacto}
                  onValueChange={(value) =>
                    setFormData({ ...formData, impacto: value as Impacto })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ImpactoLabels).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Responsable</Label>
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
            </div>
            {editingRiesgo && (
              <div className="space-y-2">
                <Label>Estado</Label>
                <Select
                  value={formData.estado}
                  onValueChange={(value) =>
                    setFormData({ ...formData, estado: value as EstadoRiesgo })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(EstadoRiesgoLabels).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="planMitigacion">Plan de Mitigación</Label>
              <Textarea
                id="planMitigacion"
                value={formData.planMitigacion}
                onChange={(e) =>
                  setFormData({ ...formData, planMitigacion: e.target.value })
                }
                rows={2}
                placeholder="Acciones preventivas para reducir la probabilidad o impacto"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="planContingencia">Plan de Contingencia</Label>
              <Textarea
                id="planContingencia"
                value={formData.planContingencia}
                onChange={(e) =>
                  setFormData({ ...formData, planContingencia: e.target.value })
                }
                rows={2}
                placeholder="Acciones a tomar si el riesgo se materializa"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit">
                {editingRiesgo ? 'Guardar Cambios' : 'Crear Riesgo'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm delete */}
      <AlertDialog open={!!deleteRiesgo} onOpenChange={() => setDeleteRiesgo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar Riesgo</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de eliminar el riesgo {deleteRiesgo?.codigo}? Esta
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
