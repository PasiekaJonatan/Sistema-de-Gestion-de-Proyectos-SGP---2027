'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import {
  Bell,
  AlertTriangle,
  Clock,
  Calendar,
  CheckCircle,
  MessageSquare,
  UserPlus,
} from 'lucide-react'
import { formatDateTime } from '@/lib/utils'
import { TipoNotificacion } from '@/types'
import Link from 'next/link'

interface Notificacion {
  id: string
  tipo: TipoNotificacion
  titulo: string
  mensaje: string
  enlace: string | null
  leida: boolean
  createdAt: string
}

export default function NotificacionesPage() {
  const router = useRouter()
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

  const fetchNotificaciones = async () => {
    try {
      const res = await fetch('/api/notificaciones')
      if (!res.ok) throw new Error('Error al cargar')
      const data = await res.json()
      setNotificaciones(data)
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudieron cargar las notificaciones',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchNotificaciones()
  }, [])

  const handleMarkAsRead = async (id: string) => {
    try {
      await fetch(`/api/notificaciones/${id}`, { method: 'PATCH' })
      setNotificaciones((prev) =>
        prev.map((n) => (n.id === id ? { ...n, leida: true } : n))
      )
    } catch (error) {
      console.error('Error al marcar como leída:', error)
    }
  }

  const handleMarkAllAsRead = async () => {
    try {
      await fetch('/api/notificaciones/leer-todas', { method: 'POST' })
      setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })))
      toast({ title: 'Todas las notificaciones marcadas como leídas' })
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudieron actualizar las notificaciones',
        variant: 'destructive',
      })
    }
  }

  const getIcon = (tipo: TipoNotificacion) => {
    switch (tipo) {
      case 'RIESGO_CRITICO':
        return <AlertTriangle className="h-5 w-5 text-red-500" />
      case 'TAREA_VENCIDA':
        return <Clock className="h-5 w-5 text-orange-500" />
      case 'HITO_PROXIMO':
        return <Calendar className="h-5 w-5 text-blue-500" />
      case 'CAMBIO_FASE':
        return <CheckCircle className="h-5 w-5 text-green-500" />
      case 'ASIGNACION':
        return <UserPlus className="h-5 w-5 text-purple-500" />
      case 'COMENTARIO':
        return <MessageSquare className="h-5 w-5 text-gray-500" />
      default:
        return <Bell className="h-5 w-5" />
    }
  }

  const noLeidas = notificaciones.filter((n) => !n.leida).length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Notificaciones</h1>
          <p className="text-muted-foreground">
            {noLeidas > 0
              ? `${noLeidas} notificaciones sin leer`
              : 'No tienes notificaciones sin leer'}
          </p>
        </div>
        {noLeidas > 0 && (
          <Button variant="outline" onClick={handleMarkAllAsRead}>
            Marcar todas como leídas
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">
              Cargando notificaciones...
            </div>
          ) : notificaciones.length === 0 ? (
            <div className="text-center py-12">
              <Bell className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <p className="text-muted-foreground">No tienes notificaciones</p>
            </div>
          ) : (
            <div className="divide-y">
              {notificaciones.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-4 hover:bg-muted/50 transition-colors ${
                    !notif.leida ? 'bg-primary/5' : ''
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="mt-1">{getIcon(notif.tipo)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium">{notif.titulo}</h3>
                        {!notif.leida && (
                          <Badge variant="default" className="text-xs">
                            Nueva
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {notif.mensaje}
                      </p>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(notif.createdAt)}
                        </span>
                        {notif.enlace && (
                          <Link
                            href={notif.enlace}
                            className="text-xs text-primary hover:underline"
                            onClick={() => handleMarkAsRead(notif.id)}
                          >
                            Ver detalle
                          </Link>
                        )}
                        {!notif.leida && (
                          <button
                            className="text-xs text-muted-foreground hover:text-foreground"
                            onClick={() => handleMarkAsRead(notif.id)}
                          >
                            Marcar como leída
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
