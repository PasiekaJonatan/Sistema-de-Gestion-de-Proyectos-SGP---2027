'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { cn } from '@/lib/utils'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  LayoutDashboard,
  FolderKanban,
  Users,
  Settings,
  ChevronDown,
  FolderOpen,
  Archive,
  PauseCircle,
  XCircle,
  User,
  Bot,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useProyectosContadores } from '@/hooks/useProyectosContadores'
import { useState } from 'react'

interface NavChild {
  title: string
  href: string
  roles?: string[] // Si está definido, solo esos roles pueden ver este item
}

interface NavItem {
  title: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  children?: NavChild[]
  roles?: string[]
}

const navItems: NavItem[] = [
  {
    title: 'Dashboard',
    href: '/',
    icon: LayoutDashboard,
  },
  {
    title: 'Proyectos',
    icon: FolderKanban,
    children: [
      { title: 'Activos', href: '/proyectos' },
      { title: 'Pausados', href: '/proyectos/pausados' },
      { title: 'Archivados', href: '/proyectos/archivados' },
      { title: 'Cancelados', href: '/proyectos/cancelados' },
    ],
  },
  {
    title: 'Administración',
    icon: Settings,
    // Sin roles = visible para todos
    children: [
      { title: 'Usuarios', href: '/administracion/usuarios', roles: ['DIRECTOR_PROYECTOS'] },
      { title: 'Configuración IA', href: '/administracion/api', roles: ['DIRECTOR_PROYECTOS'] },
      { title: 'Mi Perfil', href: '/administracion/perfil' }, // Visible para todos
    ],
  },
]

export function Sidebar() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const { contadores } = useProyectosContadores()
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({
    Proyectos: true,
  })

  // Mapeo de títulos a contadores y colores
  const contadorConfig: Record<string, { count: number; color: string }> = {
    Activos: { count: contadores.activos, color: 'bg-green-500/10 text-green-600' },
    Pausados: { count: contadores.pausados, color: 'bg-yellow-500/10 text-yellow-600' },
    Archivados: { count: contadores.archivados, color: 'bg-gray-500/10 text-gray-600' },
    Cancelados: { count: contadores.cancelados, color: 'bg-red-500/10 text-red-600' },
  }

  const toggleMenu = (title: string) => {
    setOpenMenus((prev) => ({ ...prev, [title]: !prev[title] }))
  }

  const userRole = session?.user?.rol

  const filteredNavItems = navItems.filter((item) => {
    if (!item.roles) return true
    return item.roles.includes(userRole as string)
  })

  return (
    <div className="flex h-full w-64 flex-col border-r bg-card">
      {/* Logo */}
      <div className="flex h-16 items-center border-b px-6">
        <Link href="/" className="flex items-center gap-2">
          <FolderKanban className="h-6 w-6 text-primary" />
          <span className="font-semibold text-lg">SGP</span>
        </Link>
      </div>

      {/* Navegación */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {filteredNavItems.map((item) => (
            <div key={item.title}>
              {item.href ? (
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    pathname === item.href
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.title}
                </Link>
              ) : (
                <>
                  <button
                    onClick={() => toggleMenu(item.title)}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <item.icon className="h-5 w-5" />
                      {item.title}
                    </div>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 transition-transform',
                        openMenus[item.title] && 'rotate-180'
                      )}
                    />
                  </button>
                  {openMenus[item.title] && item.children && (
                    <div className="ml-4 mt-1 space-y-1">
                      {item.children
                        .filter((child) => {
                          // Si el child no tiene roles definidos, es visible para todos
                          if (!child.roles) return true
                          // Si tiene roles, verificar que el usuario tenga uno de ellos
                          return child.roles.includes(userRole as string)
                        })
                        .map((child) => {
                          const contador = contadorConfig[child.title]
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              className={cn(
                                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                                pathname === child.href
                                  ? 'bg-primary/10 text-primary font-medium'
                                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                              )}
                            >
                              {child.title === 'Activos' && (
                                <FolderOpen className="h-4 w-4" />
                              )}
                              {child.title === 'Pausados' && (
                                <PauseCircle className="h-4 w-4" />
                              )}
                              {child.title === 'Archivados' && (
                                <Archive className="h-4 w-4" />
                              )}
                              {child.title === 'Cancelados' && (
                                <XCircle className="h-4 w-4" />
                              )}
                              {child.title === 'Usuarios' && (
                                <Users className="h-4 w-4" />
                              )}
                              {child.title === 'Configuración IA' && (
                                <Bot className="h-4 w-4" />
                              )}
                              {child.title === 'Mi Perfil' && (
                                <User className="h-4 w-4" />
                              )}
                              <span className="flex-1">{child.title}</span>
                              {contador && (
                                <Badge
                                  variant="secondary"
                                  className={cn('ml-auto text-xs px-1.5 py-0.5 min-w-[20px] justify-center', contador.color)}
                                >
                                  {contador.count}
                                </Badge>
                              )}
                            </Link>
                          )
                        })}
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </nav>
      </ScrollArea>

      {/* Footer del sidebar */}
      <div className="border-t p-4">
        <p className="text-xs text-muted-foreground text-center">
          Sistema GP v1.0
        </p>
      </div>
    </div>
  )
}
