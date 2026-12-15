'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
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
  DialogTrigger,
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
import { useToast } from '@/components/ui/use-toast'
import {
  Plus,
  Search,
  FolderKanban,
  Calendar,
  Users,
  AlertTriangle,
} from 'lucide-react'
import { EstadoProyectoLabels, EstadoProyecto } from '@/types'
import { formatDate } from '@/lib/utils'

interface Proyecto {
  id: string
  nombre: string
  descripcion: string | null
  fechaInicio: string | null
  fechaFin: string | null
  estado: EstadoProyecto
  faseActual: { nombre: string } | null
  creador: { nombre: string }
  progreso: number
  tareasCompletadas: number
  totalTareas: number
  _count: {
    tareasEDT: number
    riesgos: number
    usuarios: number
  }
}

export default function ProyectosPage() {
  const { data: session } = useSession()
  const [proyectos, setProyectos] = useState<Proyecto[]>([])
  const [filteredProyectos, setFilteredProyectos] = useState<Proyecto[]>([])
  const [search, setSearch] = useState('')
  const [filterEstado, setFilterEstado] = useState<string>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const { toast } = useToast()

  const [formData, setFormData] = useState({
    nombre: '',
    descripcion: '',
    objetivos: '',
    alcance: '',
    fechaInicio: '',
    fechaFin: '',
    presupuesto: '',
  })

  const pathname = usePathname()

  const canCreate = ['DIRECTOR_PROYECTOS', 'TEAM_LEADER'].includes(
    session?.user?.rol || ''
  )

  const fetchProyectos = useCallback(async () => {
    try {
      const res = await fetch('/api/proyectos', { cache: 'no-store' })
      if (!res.ok) throw new Error('Error al cargar proyectos')
      const data = await res.json()
      setProyectos(data)
      setFilteredProyectos(data)
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudieron cargar los proyectos',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }, [toast])

  // Refetch when page is visited
  useEffect(() => {
    fetchProyectos()
  }, [pathname, fetchProyectos])

  // Refetch when window gains focus
  useEffect(() => {
    const handleFocus = () => fetchProyectos()
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [fetchProyectos])

  useEffect(() => {
    let filtered = proyectos

    if (search) {
      filtered = filtered.filter(
        (p) =>
          p.nombre.toLowerCase().includes(search.toLowerCase()) ||
          p.descripcion?.toLowerCase().includes(search.toLowerCase())
      )
    }

    if (filterEstado !== 'all') {
      filtered = filtered.filter((p) => p.estado === filterEstado)
    }

    setFilteredProyectos(filtered)
  }, [search, filterEstado, proyectos])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const res = await fetch('/api/proyectos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          presupuesto: formData.presupuesto
            ? parseFloat(formData.presupuesto)
            : undefined,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Error al crear proyecto')
      }

      toast({
        title: 'Proyecto creado',
        description: 'El proyecto se creó correctamente con las fases SGP',
      })

      setIsDialogOpen(false)
      setFormData({
        nombre: '',
        descripcion: '',
        objetivos: '',
        alcance: '',
        fechaInicio: '',
        fechaFin: '',
        presupuesto: '',
      })
      fetchProyectos()
    } catch (error) {
      toast({
        title: 'Error',
        description:
          error instanceof Error ? error.message : 'Error al crear proyecto',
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Proyectos</h1>
          <p className="text-muted-foreground">
            Gestiona y da seguimiento a tus proyectos
          </p>
        </div>
        {canCreate && (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Nuevo Proyecto
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Crear Nuevo Proyecto</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="nombre">Nombre del Proyecto *</Label>
                    <Input
                      id="nombre"
                      value={formData.nombre}
                      onChange={(e) =>
                        setFormData({ ...formData, nombre: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="col-span-2 space-y-2">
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
                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="objetivos">Objetivos</Label>
                    <Textarea
                      id="objetivos"
                      value={formData.objetivos}
                      onChange={(e) =>
                        setFormData({ ...formData, objetivos: e.target.value })
                      }
                      rows={2}
                    />
                  </div>
                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="alcance">Alcance</Label>
                    <Textarea
                      id="alcance"
                      value={formData.alcance}
                      onChange={(e) =>
                        setFormData({ ...formData, alcance: e.target.value })
                      }
                      rows={2}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fechaInicio">Fecha de Inicio</Label>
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
                    <Label htmlFor="fechaFin">Fecha de Fin</Label>
                    <Input
                      id="fechaFin"
                      type="date"
                      value={formData.fechaFin}
                      onChange={(e) =>
                        setFormData({ ...formData, fechaFin: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="presupuesto">Presupuesto</Label>
                    <Input
                      id="presupuesto"
                      type="number"
                      value={formData.presupuesto}
                      onChange={(e) =>
                        setFormData({ ...formData, presupuesto: e.target.value })
                      }
                      placeholder="0.00"
                    />
                  </div>
                </div>
                <div className="bg-muted p-3 rounded-lg text-sm">
                  <p className="font-medium mb-1">Fases SGP</p>
                  <p className="text-muted-foreground">
                    Se crearán automáticamente las 4 fases SGP: Inicio,
                    Planificación, Ejecución y Control, Cierre.
                  </p>
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDialogOpen(false)}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit">Crear Proyecto</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar proyectos..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterEstado} onValueChange={setFilterEstado}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filtrar por estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                {Object.entries(EstadoProyectoLabels).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Lista de proyectos */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">
          Cargando proyectos...
        </div>
      ) : filteredProyectos.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FolderKanban className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground mb-4">
              {search || filterEstado !== 'all'
                ? 'No se encontraron proyectos con esos filtros'
                : 'No hay proyectos activos'}
            </p>
            {canCreate && !search && filterEstado === 'all' && (
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Crear primer proyecto
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredProyectos.map((proyecto) => (
            <Link key={proyecto.id} href={`/proyectos/${proyecto.id}`}>
              <Card className="h-full hover:shadow-md transition-shadow cursor-pointer">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-lg">{proyecto.nombre}</CardTitle>
                    <Badge
                      variant="outline"
                      className={getEstadoColor(proyecto.estado)}
                    >
                      {EstadoProyectoLabels[proyecto.estado]}
                    </Badge>
                  </div>
                  {proyecto.descripcion && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {proyecto.descripcion}
                    </p>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Fase actual */}
                  <div className="text-sm">
                    <span className="text-muted-foreground">Fase: </span>
                    <span className="font-medium">
                      {proyecto.faseActual?.nombre || 'Sin iniciar'}
                    </span>
                  </div>

                  {/* Progreso */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Avance</span>
                      <span className="font-medium">{proyecto.progreso}%</span>
                    </div>
                    <Progress value={proyecto.progreso} className="h-2" />
                    <p className="text-xs text-muted-foreground">
                      {proyecto.tareasCompletadas} de {proyecto.totalTareas} tareas
                    </p>
                  </div>

                  {/* Info adicional */}
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-4 w-4" />
                      <span>
                        {proyecto.fechaInicio
                          ? formatDate(proyecto.fechaInicio)
                          : 'Sin fecha'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        <span>{proyecto._count.usuarios}</span>
                      </div>
                      {proyecto._count.riesgos > 0 && (
                        <div className="flex items-center gap-1 text-warning">
                          <AlertTriangle className="h-4 w-4" />
                          <span>{proyecto._count.riesgos}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
