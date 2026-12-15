import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { z } from 'zod'

const createUserSchema = z.object({
  username: z.string().min(2, 'El usuario debe tener al menos 2 caracteres'),
  nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  rol: z.enum(['DIRECTOR_PROYECTOS', 'TEAM_LEADER', 'MIEMBRO_EQUIPO', 'STAKEHOLDER']),
})

// GET - Listar usuarios
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Solo Director de Proyectos y Team Leader pueden listar usuarios
    if (!['DIRECTOR_PROYECTOS', 'TEAM_LEADER'].includes(session.user.rol)) {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const usuarios = await prisma.usuario.findMany({
      select: {
        id: true,
        username: true,
        nombre: true,
        rol: true,
        activo: true,
        createdAt: true,
        _count: {
          select: {
            proyectos: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json(usuarios)
  } catch (error) {
    console.error('Error al obtener usuarios:', error)
    return NextResponse.json(
      { error: 'Error al obtener usuarios' },
      { status: 500 }
    )
  }
}

// POST - Crear usuario
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Solo Director de Proyectos y Team Leader pueden crear usuarios
    if (!['DIRECTOR_PROYECTOS', 'TEAM_LEADER'].includes(session.user.rol)) {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const body = await request.json()
    const validation = createUserSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      )
    }

    const { username, nombre, rol } = validation.data

    // Team Leader no puede crear otros Team Leader o Directores
    if (
      session.user.rol === 'TEAM_LEADER' &&
      ['DIRECTOR_PROYECTOS', 'TEAM_LEADER'].includes(rol)
    ) {
      return NextResponse.json(
        { error: 'No tienes permisos para crear este tipo de usuario' },
        { status: 403 }
      )
    }

    // Verificar si el username ya existe
    const existingUser = await prisma.usuario.findUnique({
      where: { username },
    })

    if (existingUser) {
      return NextResponse.json(
        { error: 'Ya existe un usuario con este nombre de usuario' },
        { status: 409 }
      )
    }

    // Crear usuario con password por defecto: Sintecrom
    const hashedPassword = await bcrypt.hash('Sintecrom', 10)

    const usuario = await prisma.usuario.create({
      data: {
        username,
        nombre,
        password: hashedPassword,
        rol,
      },
      select: {
        id: true,
        username: true,
        nombre: true,
        rol: true,
        activo: true,
        createdAt: true,
      },
    })

    return NextResponse.json(usuario, { status: 201 })
  } catch (error) {
    console.error('Error al crear usuario:', error)
    return NextResponse.json(
      { error: 'Error al crear usuario' },
      { status: 500 }
    )
  }
}
