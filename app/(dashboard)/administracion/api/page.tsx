'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/components/ui/use-toast'
import {
  ChevronUp,
  ChevronDown,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Key,
  Loader2,
  Bot,
  Sparkles,
  Server
} from 'lucide-react'

interface Proveedor {
  id: string
  proveedor: 'OPENAI' | 'CLAUDE' | 'OLLAMA'
  habilitado: boolean
  prioridad: number
  modelo: string | null
  tieneApiKey: boolean
  apiKeyEnv: string
}

interface ConfiguracionIA {
  proveedores: Proveedor[]
  soloPrincipal: boolean
}

const proveedorInfo: Record<string, {
  nombre: string
  descripcion: string
  icon: React.ComponentType<{ className?: string }>
  color: string
}> = {
  OPENAI: {
    nombre: 'OpenAI',
    descripcion: 'GPT-4o, GPT-4o-mini para razonamiento avanzado',
    icon: Sparkles,
    color: 'text-green-500',
  },
  CLAUDE: {
    nombre: 'Claude (Anthropic)',
    descripcion: 'Claude 3 para contexto largo y respuestas estructuradas',
    icon: Bot,
    color: 'text-purple-500',
  },
  OLLAMA: {
    nombre: 'Ollama (Local)',
    descripcion: 'Modelos locales sin conexión a internet',
    icon: Server,
    color: 'text-orange-500',
  },
}

export default function ConfiguracionAPIPage() {
  const [config, setConfig] = useState<ConfiguracionIA | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [testingProvider, setTestingProvider] = useState<string | null>(null)
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string; modelo?: string }>>({})
  const { toast } = useToast()

  const fetchConfig = async () => {
    try {
      const res = await fetch('/api/configuracion/ia')
      if (!res.ok) throw new Error('Error al cargar configuración')
      const data = await res.json()
      setConfig(data)
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudo cargar la configuración de IA',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchConfig()
  }, [])

  const saveConfig = async (newConfig: ConfiguracionIA) => {
    setIsSaving(true)
    try {
      const res = await fetch('/api/configuracion/ia', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proveedores: newConfig.proveedores.map(p => ({
            proveedor: p.proveedor,
            habilitado: p.habilitado,
            prioridad: p.prioridad,
            modelo: p.modelo,
          })),
          soloPrincipal: newConfig.soloPrincipal,
        }),
      })

      if (!res.ok) throw new Error('Error al guardar')

      toast({
        title: 'Configuración guardada',
        description: 'Los cambios se aplicaron correctamente',
      })
    } catch (error) {
      toast({
        title: 'Error',
        description: 'No se pudieron guardar los cambios',
        variant: 'destructive',
      })
    } finally {
      setIsSaving(false)
    }
  }

  const toggleProveedor = async (proveedor: string) => {
    if (!config) return

    const newProveedores = config.proveedores.map(p =>
      p.proveedor === proveedor ? { ...p, habilitado: !p.habilitado } : p
    )

    const newConfig = { ...config, proveedores: newProveedores }
    setConfig(newConfig)
    await saveConfig(newConfig)
  }

  const toggleSoloPrincipal = async () => {
    if (!config) return

    const newConfig = { ...config, soloPrincipal: !config.soloPrincipal }
    setConfig(newConfig)
    await saveConfig(newConfig)
  }

  const moverPrioridad = async (proveedor: string, direccion: 'up' | 'down') => {
    if (!config) return

    const sorted = [...config.proveedores].sort((a, b) => a.prioridad - b.prioridad)
    const index = sorted.findIndex(p => p.proveedor === proveedor)

    if (direccion === 'up' && index > 0) {
      // Intercambiar con el anterior
      const temp = sorted[index].prioridad
      sorted[index].prioridad = sorted[index - 1].prioridad
      sorted[index - 1].prioridad = temp
    } else if (direccion === 'down' && index < sorted.length - 1) {
      // Intercambiar con el siguiente
      const temp = sorted[index].prioridad
      sorted[index].prioridad = sorted[index + 1].prioridad
      sorted[index + 1].prioridad = temp
    }

    const newConfig = { ...config, proveedores: sorted }
    setConfig(newConfig)
    await saveConfig(newConfig)
  }

  const testConnection = async (proveedor: string) => {
    setTestingProvider(proveedor)
    setTestResults(prev => ({ ...prev, [proveedor]: undefined as any }))

    try {
      const res = await fetch('/api/configuracion/ia/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proveedor }),
      })

      const data = await res.json()

      setTestResults(prev => ({
        ...prev,
        [proveedor]: {
          success: data.success,
          message: data.message || data.error,
          modelo: data.modelo,
        },
      }))

      if (data.success) {
        toast({
          title: 'Conexión exitosa',
          description: `${proveedorInfo[proveedor].nombre} respondió correctamente`,
        })
      } else {
        toast({
          title: 'Error de conexión',
          description: data.message || data.error,
          variant: 'destructive',
        })
      }
    } catch (error) {
      setTestResults(prev => ({
        ...prev,
        [proveedor]: {
          success: false,
          message: 'Error de red al probar conexión',
        },
      }))
      toast({
        title: 'Error',
        description: 'No se pudo probar la conexión',
        variant: 'destructive',
      })
    } finally {
      setTestingProvider(null)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!config) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        Error al cargar la configuración
      </div>
    )
  }

  const sortedProveedores = [...config.proveedores].sort((a, b) => a.prioridad - b.prioridad)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Configuración de IA</h1>
        <p className="text-muted-foreground">
          Gestiona los proveedores de inteligencia artificial para la generación de resúmenes
        </p>
      </div>

      {/* Información sobre API Keys */}
      <Card className="border-blue-200 bg-blue-50/50 dark:border-blue-900 dark:bg-blue-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Key className="h-5 w-5 text-blue-500" />
            Configuración de API Keys
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <p>
            Las API keys deben configurarse en el archivo <code className="bg-muted px-1.5 py-0.5 rounded">.env</code> del servidor:
          </p>
          <ul className="mt-2 space-y-1 list-disc list-inside">
            <li><code>OPENAI_API_KEY</code> - Para OpenAI (GPT-4)</li>
            <li><code>ANTHROPIC_API_KEY</code> - Para Claude</li>
            <li><code>OLLAMA_BASE_URL</code> - URL de Ollama (opcional, default: localhost:11434)</li>
          </ul>
        </CardContent>
      </Card>

      {/* Configuración de fallback */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Comportamiento de Fallback</CardTitle>
          <CardDescription>
            Define cómo se comporta el sistema cuando un proveedor falla
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center space-x-3">
            <Checkbox
              id="soloPrincipal"
              checked={config.soloPrincipal}
              onCheckedChange={toggleSoloPrincipal}
            />
            <label
              htmlFor="soloPrincipal"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              Usar solo el proveedor principal (sin fallback)
            </label>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {config.soloPrincipal
              ? 'Si el proveedor principal falla, no se intentará con otros proveedores'
              : 'Si un proveedor falla, se intentará automáticamente con el siguiente en la lista de prioridad'
            }
          </p>
        </CardContent>
      </Card>

      {/* Lista de proveedores */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Proveedores de IA</CardTitle>
          <CardDescription>
            Ordena los proveedores por prioridad (arrastra o usa las flechas). El primero habilitado será el principal.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sortedProveedores.map((proveedor, index) => {
            const info = proveedorInfo[proveedor.proveedor]
            const Icon = info.icon
            const testResult = testResults[proveedor.proveedor]
            const esPrincipal = index === 0 && proveedor.habilitado &&
              sortedProveedores.filter(p => p.habilitado).length > 0 &&
              sortedProveedores.filter(p => p.habilitado)[0].proveedor === proveedor.proveedor

            return (
              <div
                key={proveedor.id}
                className={`
                  flex items-center gap-4 p-4 rounded-lg border transition-colors
                  ${proveedor.habilitado ? 'bg-card' : 'bg-muted/50 opacity-60'}
                  ${esPrincipal ? 'ring-2 ring-primary ring-offset-2' : ''}
                `}
              >
                {/* Controles de prioridad */}
                <div className="flex flex-col gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    disabled={index === 0 || isSaving}
                    onClick={() => moverPrioridad(proveedor.proveedor, 'up')}
                  >
                    <ChevronUp className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    disabled={index === sortedProveedores.length - 1 || isSaving}
                    onClick={() => moverPrioridad(proveedor.proveedor, 'down')}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </div>

                {/* Icono y nombre */}
                <div className="flex items-center gap-3 flex-1">
                  <div className={`p-2 rounded-lg bg-muted ${info.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{info.nombre}</span>
                      {esPrincipal && (
                        <Badge className="bg-primary/10 text-primary text-xs">
                          Principal
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{info.descripcion}</p>
                    {proveedor.modelo && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Modelo: <code className="bg-muted px-1 rounded">{proveedor.modelo}</code>
                      </p>
                    )}
                  </div>
                </div>

                {/* Estado de API Key */}
                <div className="flex items-center gap-2">
                  {proveedor.proveedor === 'OLLAMA' ? (
                    <Badge variant="outline" className="text-blue-500 border-blue-200">
                      Local
                    </Badge>
                  ) : proveedor.tieneApiKey ? (
                    <Badge variant="outline" className="text-green-500 border-green-200">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      API Key
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-red-500 border-red-200">
                      <XCircle className="h-3 w-3 mr-1" />
                      Sin API Key
                    </Badge>
                  )}
                </div>

                {/* Resultado del test */}
                {testResult && (
                  <div className="flex items-center">
                    {testResult.success ? (
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-red-500" />
                    )}
                  </div>
                )}

                {/* Botón de test */}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={testingProvider !== null}
                  onClick={() => testConnection(proveedor.proveedor)}
                >
                  {testingProvider === proveedor.proveedor ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  <span className="ml-2 hidden sm:inline">Test</span>
                </Button>

                {/* Switch de habilitado */}
                <Switch
                  checked={proveedor.habilitado}
                  onCheckedChange={() => toggleProveedor(proveedor.proveedor)}
                  disabled={isSaving}
                />
              </div>
            )
          })}
        </CardContent>
      </Card>

      {/* Resultados de tests */}
      {Object.keys(testResults).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Resultados de Pruebas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(testResults).map(([proveedor, result]) => (
              <div
                key={proveedor}
                className={`p-3 rounded-lg text-sm ${
                  result.success
                    ? 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400'
                    : 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400'
                }`}
              >
                <div className="flex items-center gap-2">
                  {result.success ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <XCircle className="h-4 w-4" />
                  )}
                  <span className="font-medium">{proveedorInfo[proveedor].nombre}:</span>
                  <span>{result.message}</span>
                </div>
                {result.modelo && (
                  <p className="mt-1 ml-6 text-xs opacity-80">
                    Modelo detectado: {result.modelo}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
