import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { RolSistema } from '@prisma/client'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        username: { label: 'Usuario', type: 'text' },
        password: { label: 'Contraseña', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          throw new Error('Usuario y contraseña son requeridos')
        }

        const usuario = await prisma.usuario.findUnique({
          where: { username: credentials.username },
        })

        if (!usuario) {
          throw new Error('Usuario no encontrado')
        }

        if (!usuario.activo) {
          throw new Error('Usuario desactivado')
        }

        const passwordMatch = await bcrypt.compare(
          credentials.password,
          usuario.password
        )

        if (!passwordMatch) {
          throw new Error('Contraseña incorrecta')
        }

        return {
          id: usuario.id,
          username: usuario.username,
          name: usuario.nombre,
          rol: usuario.rol,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.username = user.username
        token.rol = user.rol
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.username = token.username as string
        session.user.rol = token.rol as RolSistema
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60, // 24 horas
  },
  secret: process.env.NEXTAUTH_SECRET,
}

// Extender tipos de NextAuth
declare module 'next-auth' {
  interface User {
    id: string
    username: string
    rol: RolSistema
  }

  interface Session {
    user: {
      id: string
      username: string
      name: string
      rol: RolSistema
    }
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string
    username: string
    rol: RolSistema
  }
}
