import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// POST - Marcar todas como leídas
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    await prisma.notificacion.updateMany({
      where: {
        usuarioId: session.user.id,
        leida: false,
      },
      data: { leida: true },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error al actualizar notificaciones:', error)
    return NextResponse.json(
      { error: 'Error al actualizar' },
      { status: 500 }
    )
  }
}
