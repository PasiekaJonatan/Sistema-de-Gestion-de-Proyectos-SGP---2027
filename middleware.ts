import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const pathname = req.nextUrl.pathname

    // Si el usuario está autenticado e intenta acceder a login, redirigir al dashboard
    if (pathname === '/login' && token) {
      return NextResponse.redirect(new URL('/', req.url))
    }

    // Verificar permisos de administración
    if (pathname.startsWith('/administracion')) {
      const allowedRoles = ['DIRECTOR_PROYECTOS', 'TEAM_LEADER']
      if (!token || !allowedRoles.includes(token.rol as string)) {
        return NextResponse.redirect(new URL('/', req.url))
      }
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const pathname = req.nextUrl.pathname

        // Permitir acceso a login sin autenticación
        if (pathname === '/login') {
          return true
        }

        // Todas las demás rutas requieren autenticación
        return !!token
      },
    },
  }
)

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (auth API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!api/auth|_next/static|_next/image|favicon.ico|public).*)',
  ],
}
