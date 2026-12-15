'use client'

import { useState } from 'react'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { useToast } from '@/components/ui/use-toast'
import { PasswordRequirements } from '@/components/auth/PasswordRequirements'
import { User, Lock, Eye, EyeOff } from 'lucide-react'
import { RolSistemaLabels, RolSistema } from '@/types'

export default function MiPerfilPage() {
  const { data: session } = useSession()
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [showPasswords, setShowPasswords] = useState({
    actual: false,
    nueva: false,
    confirmar: false,
  })
  const [formData, setFormData] = useState({
    passwordActual: '',
    passwordNueva: '',
    passwordConfirmar: '',
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const res = await fetch('/api/usuarios/me/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Error al cambiar la contraseña')
      }

      toast({
        title: 'Contraseña actualizada',
        description: 'Tu contraseña ha sido cambiada exitosamente',
      })

      // Limpiar formulario
      setFormData({
        passwordActual: '',
        passwordNueva: '',
        passwordConfirmar: '',
      })
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Error al cambiar la contraseña',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  const toggleShowPassword = (field: 'actual' | 'nueva' | 'confirmar') => {
    setShowPasswords((prev) => ({ ...prev, [field]: !prev[field] }))
  }

  const getRolColor = (rol: string) => {
    const colors: Record<string, string> = {
      DIRECTOR_PROYECTOS: 'bg-purple-500/10 text-purple-500',
      TEAM_LEADER: 'bg-blue-500/10 text-blue-500',
      MIEMBRO_EQUIPO: 'bg-green-500/10 text-green-500',
      STAKEHOLDER: 'bg-orange-500/10 text-orange-500',
    }
    return colors[rol] || 'bg-gray-500/10 text-gray-500'
  }

  if (!session?.user) {
    return null
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-3xl font-bold">Mi Perfil</h1>
        <p className="text-muted-foreground">
          Gestiona tu información y seguridad
        </p>
      </div>

      {/* Información del usuario */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Información Personal
          </CardTitle>
          <CardDescription>
            Tu información de cuenta en el sistema
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-muted-foreground">Nombre</Label>
              <p className="font-medium">{session.user.name}</p>
            </div>
            <div>
              <Label className="text-muted-foreground">Usuario</Label>
              <p className="font-medium">@{session.user.username}</p>
            </div>
          </div>
          <div>
            <Label className="text-muted-foreground">Rol en el sistema</Label>
            <div className="mt-1">
              <Badge
                variant="outline"
                className={getRolColor(session.user.rol)}
              >
                {RolSistemaLabels[session.user.rol]}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cambiar contraseña */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            Cambiar Contraseña
          </CardTitle>
          <CardDescription>
            Actualiza tu contraseña de acceso al sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="passwordActual">Contraseña actual</Label>
              <div className="relative">
                <Input
                  id="passwordActual"
                  type={showPasswords.actual ? 'text' : 'password'}
                  value={formData.passwordActual}
                  onChange={(e) =>
                    setFormData({ ...formData, passwordActual: e.target.value })
                  }
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => toggleShowPassword('actual')}
                >
                  {showPasswords.actual ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label htmlFor="passwordNueva">Nueva contraseña</Label>
              <div className="relative">
                <Input
                  id="passwordNueva"
                  type={showPasswords.nueva ? 'text' : 'password'}
                  value={formData.passwordNueva}
                  onChange={(e) =>
                    setFormData({ ...formData, passwordNueva: e.target.value })
                  }
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => toggleShowPassword('nueva')}
                >
                  {showPasswords.nueva ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="passwordConfirmar">Confirmar nueva contraseña</Label>
              <div className="relative">
                <Input
                  id="passwordConfirmar"
                  type={showPasswords.confirmar ? 'text' : 'password'}
                  value={formData.passwordConfirmar}
                  onChange={(e) =>
                    setFormData({ ...formData, passwordConfirmar: e.target.value })
                  }
                  required
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => toggleShowPassword('confirmar')}
                >
                  {showPasswords.confirmar ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            {formData.passwordNueva && (
              <PasswordRequirements password={formData.passwordNueva} />
            )}

            {formData.passwordNueva &&
              formData.passwordConfirmar &&
              formData.passwordNueva !== formData.passwordConfirmar && (
                <p className="text-sm text-destructive">
                  Las contraseñas no coinciden
                </p>
              )}

            <div className="flex justify-end pt-4">
              <Button type="submit" disabled={isLoading}>
                {isLoading ? 'Guardando...' : 'Cambiar Contraseña'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
