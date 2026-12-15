import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FolderKanban, CheckCircle } from 'lucide-react'
import Link from 'next/link'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { EstadoProyectoLabels, EstadoProyecto } from '@/types'
import { StatsCards } from '@/components/dashboard/stats-cards'

// Force dynamic rendering to always get fresh data
export const dynamic = 'force-dynamic'

async function getStats(userId: string, userRole: string) {
  const isAdmin = userRole === 'DIRECTOR_PROYECTOS'

  // Obtener proyectos según el rol
  const proyectosQuery = isAdmin
    ? {}
    : {
        OR: [
          { creadorId: userId },
          { usuarios: { some: { usuarioId: userId } } },
        ],
      }

  const proyectos = await prisma.proyecto.findMany({
    where: proyectosQuery,
    include: {
      tareasEDT: true,
      riesgos: true,
      faseActual: true,
    },
  })

  const proyectosActivos = proyectos.filter(
    (p) => p.estado === 'EN_CURSO' || p.estado === 'PLANIFICACION'
  )

  // Tareas activas (excluyendo BLOQUEADA y CANCELADA)
  const tareasActivas = proyectos.flatMap((p) =>
    p.tareasEDT.filter((t) => !['BLOQUEADA', 'CANCELADA'].includes(t.estado))
  )

  // Total de tareas activas de todos los proyectos
  const totalTareas = tareasActivas.length

  // Tareas completadas: estado COMPLETADA
  const tareasCompletadas = tareasActivas.filter((t) => t.estado === 'COMPLETADA').length

  // Tareas pendientes con detalle: PENDIENTE o EN_PROGRESO
  const tareasPendientesDetalle = proyectos.flatMap((p) =>
    p.tareasEDT
      .filter((t) => ['PENDIENTE', 'EN_PROGRESO'].includes(t.estado))
      .map((t) => ({ nombre: t.nombre, progreso: t.progreso, proyecto: p.nombre }))
  )
  const tareasPendientes = tareasPendientesDetalle.length

  // Riesgos activos (no resueltos ni aceptados) con proyecto
  const riesgosActivosConProyecto = proyectos.flatMap((p) =>
    p.riesgos
      .filter((r) => !['RESUELTO', 'ACEPTADO'].includes(r.estado))
      .map((r) => ({ ...r, proyecto: p.nombre }))
  )

  // Riesgos críticos: severidad >= 17
  const riesgosCriticosDetalle = riesgosActivosConProyecto
    .filter((r) => r.severidad >= 17)
    .map((r) => ({ descripcion: r.descripcion, proyecto: r.proyecto }))
  const riesgosCriticos = riesgosCriticosDetalle.length

  // Riesgos altos: severidad >= 12 y < 17
  const riesgosAltosDetalle = riesgosActivosConProyecto
    .filter((r) => r.severidad >= 12 && r.severidad < 17)
    .map((r) => ({ descripcion: r.descripcion, proyecto: r.proyecto }))
  const riesgosAltos = riesgosAltosDetalle.length

  return {
    proyectosActivos: proyectosActivos.length,
    totalProyectos: proyectos.length,
    tareasCompletadas,
    totalTareas,
    tareasPendientes,
    tareasPendientesDetalle: tareasPendientesDetalle.slice(0, 10), // Limitar a 10 para el tooltip
    riesgosCriticos,
    riesgosCriticosDetalle: riesgosCriticosDetalle.slice(0, 10),
    riesgosAltos,
    riesgosAltosDetalle: riesgosAltosDetalle.slice(0, 10),
    proyectos: proyectosActivos.slice(0, 5),
  }
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user) {
    return null
  }

  const stats = await getStats(session.user.id, session.user.rol)

  const getEstadoColor = (estado: string) => {
    const colors: Record<string, string> = {
      PLANIFICACION: 'bg-blue-500/10 text-blue-500',
      EN_CURSO: 'bg-green-500/10 text-green-500',
      PAUSADO: 'bg-yellow-500/10 text-yellow-500',
      COMPLETADO: 'bg-gray-500/10 text-gray-500',
      CANCELADO: 'bg-red-500/10 text-red-500',
    }
    return colors[estado] || 'bg-gray-500/10 text-gray-500'
  }

  return (
    <div className="space-y-6">
      {/* Bienvenida */}
      <div>
        <h1 className="text-3xl font-bold">
          Bienvenido, {session.user.name?.split(' ')[0] || 'Usuario'}
        </h1>
        <p className="text-muted-foreground">
          Resumen general de tus proyectos
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Proyectos Activos
            </CardTitle>
            <FolderKanban className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.proyectosActivos}</div>
            <p className="text-xs text-muted-foreground">
              de {stats.totalProyectos} proyectos totales
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Tareas Completadas
            </CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats.tareasCompletadas}/{stats.totalTareas}
            </div>
            <Progress
              value={
                stats.totalTareas > 0
                  ? (stats.tareasCompletadas / stats.totalTareas) * 100
                  : 0
              }
              className="mt-2"
            />
          </CardContent>
        </Card>

        <StatsCards
          tareasPendientes={stats.tareasPendientes}
          tareasPendientesDetalle={stats.tareasPendientesDetalle}
          riesgosCriticos={stats.riesgosCriticos}
          riesgosCriticosDetalle={stats.riesgosCriticosDetalle}
          riesgosAltos={stats.riesgosAltos}
          riesgosAltosDetalle={stats.riesgosAltosDetalle}
        />
      </div>

      {/* Lista de Proyectos */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Proyectos Recientes</CardTitle>
          <Link
            href="/proyectos"
            className="text-sm text-primary hover:underline"
          >
            Ver todos
          </Link>
        </CardHeader>
        <CardContent>
          {stats.proyectos.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FolderKanban className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No tienes proyectos activos</p>
              <Link
                href="/proyectos/nuevo"
                className="text-primary hover:underline text-sm"
              >
                Crear nuevo proyecto
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {stats.proyectos.map((proyecto) => {
                // Excluir tareas BLOQUEADA y CANCELADA
                const tareasActivas = proyecto.tareasEDT.filter(
                  (t) => !['BLOQUEADA', 'CANCELADA'].includes(t.estado)
                )
                const totalTareas = tareasActivas.length
                const completadas = tareasActivas.filter(
                  (t) => t.estado === 'COMPLETADA'
                ).length
                const progreso =
                  totalTareas > 0
                    ? Math.round(tareasActivas.reduce((acc, t) => acc + t.progreso, 0) / totalTareas)
                    : 0

                return (
                  <Link
                    key={proyecto.id}
                    href={`/proyectos/${proyecto.id}`}
                    className="block"
                  >
                    <div className="flex items-center justify-between p-4 rounded-lg border hover:bg-accent/50 transition-colors">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium">{proyecto.nombre}</h3>
                          <Badge
                            variant="outline"
                            className={getEstadoColor(proyecto.estado)}
                          >
                            {EstadoProyectoLabels[proyecto.estado as EstadoProyecto]}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Fase: {proyecto.faseActual?.nombre || 'Sin iniciar'}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-sm font-medium">
                            {Math.round(progreso)}%
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {completadas}/{totalTareas} tareas
                          </p>
                        </div>
                        <div className="w-24">
                          <Progress value={progreso} />
                        </div>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
