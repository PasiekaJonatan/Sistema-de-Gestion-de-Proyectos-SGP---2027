'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertTriangle, Clock } from 'lucide-react'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface TareaPendiente {
  nombre: string
  progreso: number
  proyecto: string
}

interface RiesgoDetalle {
  descripcion: string
  proyecto: string
}

interface StatsCardsProps {
  tareasPendientes: number
  tareasPendientesDetalle: TareaPendiente[]
  riesgosCriticos: number
  riesgosCriticosDetalle: RiesgoDetalle[]
  riesgosAltos: number
  riesgosAltosDetalle: RiesgoDetalle[]
}

export function StatsCards({
  tareasPendientes,
  tareasPendientesDetalle,
  riesgosCriticos,
  riesgosCriticosDetalle,
  riesgosAltos,
  riesgosAltosDetalle,
}: StatsCardsProps) {
  return (
    <>
      {/* Riesgos Card */}
      <TooltipProvider delayDuration={300}>
        <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Riesgos</CardTitle>
          <AlertTriangle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center justify-between cursor-pointer hover:bg-accent/50 rounded px-2 py-1 -mx-2">
                  <span className="text-sm text-muted-foreground">Críticos</span>
                  <span className="text-xl font-bold text-red-600">
                    {riesgosCriticos}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-xs">
                {riesgosCriticosDetalle.length === 0 ? (
                  <p className="text-sm">No hay riesgos críticos</p>
                ) : (
                  <div className="space-y-2">
                    <p className="font-semibold text-sm">Riesgos Críticos:</p>
                    <ul className="text-xs space-y-1 max-h-48 overflow-y-auto">
                      {riesgosCriticosDetalle.map((r, i) => (
                        <li key={i} className="border-b border-border/50 pb-1">
                          <span className="font-medium text-red-500">[{r.proyecto}]</span>
                          <br />
                          {r.descripcion.substring(0, 60)}
                          {r.descripcion.length > 60 ? '...' : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center justify-between cursor-pointer hover:bg-accent/50 rounded px-2 py-1 -mx-2">
                  <span className="text-sm text-muted-foreground">Altos</span>
                  <span className="text-xl font-bold text-orange-500">
                    {riesgosAltos}
                  </span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-xs">
                {riesgosAltosDetalle.length === 0 ? (
                  <p className="text-sm">No hay riesgos altos</p>
                ) : (
                  <div className="space-y-2">
                    <p className="font-semibold text-sm">Riesgos Altos:</p>
                    <ul className="text-xs space-y-1 max-h-48 overflow-y-auto">
                      {riesgosAltosDetalle.map((r, i) => (
                        <li key={i} className="border-b border-border/50 pb-1">
                          <span className="font-medium text-orange-500">[{r.proyecto}]</span>
                          <br />
                          {r.descripcion.substring(0, 60)}
                          {r.descripcion.length > 60 ? '...' : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </TooltipContent>
            </Tooltip>
          </div>
        </CardContent>
        </Card>
      </TooltipProvider>

      {/* Tareas Pendientes Card */}
      <TooltipProvider delayDuration={300}>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tareas Pendientes</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="cursor-pointer hover:bg-accent/50 rounded px-2 py-1 -mx-2">
                  <div className="text-2xl font-bold">{tareasPendientes}</div>
                  <p className="text-xs text-muted-foreground">
                    por completar (menos de 100%)
                  </p>
                </div>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-sm">
                {tareasPendientesDetalle.length === 0 ? (
                  <p className="text-sm">No hay tareas pendientes</p>
                ) : (
                  <div className="space-y-2">
                    <p className="font-semibold text-sm">Tareas Pendientes:</p>
                    <ul className="text-xs space-y-1 max-h-64 overflow-y-auto">
                      {tareasPendientesDetalle.map((t, i) => (
                        <li key={i} className="border-b border-border/50 pb-1">
                          <div className="flex justify-between items-center">
                            <span className="font-medium">{t.nombre}</span>
                            <span className="text-muted-foreground ml-2">{t.progreso}%</span>
                          </div>
                          <span className="text-muted-foreground">[{t.proyecto}]</span>
                        </li>
                      ))}
                      {tareasPendientes > 10 && (
                        <li className="text-muted-foreground italic pt-1">
                          ...y {tareasPendientes - 10} más
                        </li>
                      )}
                    </ul>
                  </div>
                )}
              </TooltipContent>
            </Tooltip>
          </CardContent>
        </Card>
      </TooltipProvider>
    </>
  )
}
