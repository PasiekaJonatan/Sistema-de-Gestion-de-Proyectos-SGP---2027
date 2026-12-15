import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// GET - Contar notificaciones no leídas
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const count = await prisma.notificacion.count({
      where: {
        usuarioId: session.user.id,
        leida: false,
      },
    })

    return NextResponse.json({ count })
  } catch (error) {
    console.error('Error al contar notificaciones:', error)
    return NextResponse.json(
      { error: 'Error al contar notificaciones' },
      { status: 500 }
    )
  }
}
