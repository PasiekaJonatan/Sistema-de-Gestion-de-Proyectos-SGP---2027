'use client'

import { useState, useEffect, useCallback } from 'react'

interface Contadores {
  activos: number
  pausados: number
  archivados: number
  cancelados: number
}

const REFRESH_INTERVAL = 30000 // 30 segundos

export function useProyectosContadores() {
  const [contadores, setContadores] = useState<Contadores>({
    activos: 0,
    pausados: 0,
    archivados: 0,
    cancelados: 0,
  })
  const [isLoading, setIsLoading] = useState(true)

  const fetchContadores = useCallback(async () => {
    try {
      const res = await fetch('/api/proyectos/contadores')
      if (res.ok) {
        const data = await res.json()
        setContadores(data)
      }
    } catch (error) {
      console.error('Error al obtener contadores:', error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchContadores()

    // Polling cada 30 segundos
    const interval = setInterval(fetchContadores, REFRESH_INTERVAL)

    return () => clearInterval(interval)
  }, [fetchContadores])

  return { contadores, isLoading, refetch: fetchContadores }
}
