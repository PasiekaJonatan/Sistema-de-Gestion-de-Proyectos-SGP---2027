'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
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
import { useToast } from '@/components/ui/use-toast'
import { Archive, Eye } from 'lucide-react'
import { EstadoProyectoLabels, EstadoProyecto } from '@/types'
import { formatDate } from '@/lib/utils'

interface Proyecto {
  id: string
  nombre: string
  estado: EstadoProyecto
  fechaInicio: string | null
  fechaFin: string | null
  progreso: number
  creador: { nombre: string }
}

export default function ProyectosArchivadosPage() {
  const [proyectos, setProyectos] = useState<Proyecto[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    const fetchProyectos = async () => {
      try {
        const res = await fetch('/api/proyectos?estado=COMPLETADO')
        if (!res.ok) throw new Error('Error al cargar')
        const data = await res.json()
        setProyectos(data)
      } catch (error) {
        toast({
          title: 'Error',
          description: 'No se pudieron cargar los proyectos',
          variant: 'destructive',
        })
      } finally {
        setIsLoading(false)
      }
    }

    fetchProyectos()
  }, [toast])

  const getEstadoColor = () => {
    return 'bg-green-500/10 text-green-500'
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Proyectos Archivados</h1>
        <p className="text-muted-foreground">
          Proyectos completados exitosamente
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Cargando...
            </div>
          ) : proyectos.length === 0 ? (
            <div className="text-center py-12">
              <Archive className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground">
                No hay proyectos archivados
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Fecha Inicio</TableHead>
                  <TableHead>Fecha Fin</TableHead>
                  <TableHead>Avance Final</TableHead>
                  <TableHead>Creador</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {proyectos.map((proyecto) => (
                  <TableRow key={proyecto.id}>
                    <TableCell className="font-medium">
                      {proyecto.nombre}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={getEstadoColor()}
                      >
                        {EstadoProyectoLabels[proyecto.estado]}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDate(proyecto.fechaInicio)}</TableCell>
                    <TableCell>{formatDate(proyecto.fechaFin)}</TableCell>
                    <TableCell>{proyecto.progreso}%</TableCell>
                    <TableCell>{proyecto.creador?.nombre}</TableCell>
                    <TableCell className="text-right">
                      <Link href={`/proyectos/${proyecto.id}`}>
                        <Button variant="ghost" size="icon">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
