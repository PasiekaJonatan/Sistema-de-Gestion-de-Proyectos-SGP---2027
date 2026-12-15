import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const updateConfigSchema = z.object({
  proveedores: z.array(z.object({
    proveedor: z.enum(['OPENAI', 'CLAUDE', 'OLLAMA']),
    habilitado: z.boolean(),
    prioridad: z.number(),
    modelo: z.string().optional(),
  })),
  soloPrincipal: z.boolean().optional(),
})

// Proveedores por defecto
const PROVEEDORES_DEFAULT = [
  { proveedor: 'OPENAI' as const, habilitado: false, prioridad: 1, modelo: 'gpt-4o-mini' },
  { proveedor: 'CLAUDE' as const, habilitado: false, prioridad: 2, modelo: 'claude-3-haiku-20240307' },
  { proveedor: 'OLLAMA' as const, habilitado: false, prioridad: 3, modelo: 'llama3' },
]

// GET - Obtener configuración de proveedores IA
export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Solo Director puede ver la configuración
    if (session.user.rol !== 'DIRECTOR_PROYECTOS') {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    // Obtener configuración de proveedores
    let proveedores = await prisma.configuracionIA.findMany({
      orderBy: { prioridad: 'asc' },
    })

    // Si no hay proveedores, crear los valores por defecto
    if (proveedores.length === 0) {
      for (const config of PROVEEDORES_DEFAULT) {
        await prisma.configuracionIA.create({
          data: config,
        })
      }
      // Crear configuración general por defecto
      await prisma.configuracionGeneral.upsert({
        where: { clave: 'ia_solo_principal' },
        create: { clave: 'ia_solo_principal', valor: 'false' },
        update: {},
      })
      // Volver a obtener los proveedores
      proveedores = await prisma.configuracionIA.findMany({
        orderBy: { prioridad: 'asc' },
      })
    }

    // Obtener configuración general
    const soloPrincipalConfig = await prisma.configuracionGeneral.findUnique({
      where: { clave: 'ia_solo_principal' },
    })

    // Verificar estado de API keys
    const estadoProveedores = proveedores.map((p) => {
      let tieneApiKey = false
      let apiKeyEnv = ''

      switch (p.proveedor) {
        case 'OPENAI':
          tieneApiKey = !!process.env.OPENAI_API_KEY
          apiKeyEnv = 'OPENAI_API_KEY'
          break
        case 'CLAUDE':
          tieneApiKey = !!process.env.ANTHROPIC_API_KEY
          apiKeyEnv = 'ANTHROPIC_API_KEY'
          break
        case 'OLLAMA':
          // Ollama no requiere API key, solo URL
          tieneApiKey = true
          apiKeyEnv = 'OLLAMA_BASE_URL (opcional)'
          break
      }

      return {
        ...p,
        tieneApiKey,
        apiKeyEnv,
      }
    })

    return NextResponse.json({
      proveedores: estadoProveedores,
      soloPrincipal: soloPrincipalConfig?.valor === 'true',
    })
  } catch (error) {
    console.error('Error al obtener configuración IA:', error)
    return NextResponse.json(
      { error: 'Error al obtener configuración' },
      { status: 500 }
    )
  }
}

// PUT - Actualizar configuración de proveedores IA
export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Solo Director puede modificar la configuración
    if (session.user.rol !== 'DIRECTOR_PROYECTOS') {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const body = await request.json()
    const validation = updateConfigSchema.safeParse(body)

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 }
      )
    }

    const { proveedores, soloPrincipal } = validation.data

    // Actualizar cada proveedor
    for (const config of proveedores) {
      await prisma.configuracionIA.upsert({
        where: { proveedor: config.proveedor },
        create: {
          proveedor: config.proveedor,
          habilitado: config.habilitado,
          prioridad: config.prioridad,
          modelo: config.modelo,
        },
        update: {
          habilitado: config.habilitado,
          prioridad: config.prioridad,
          modelo: config.modelo,
        },
      })
    }

    // Actualizar configuración general si se proporcionó
    if (soloPrincipal !== undefined) {
      await prisma.configuracionGeneral.upsert({
        where: { clave: 'ia_solo_principal' },
        create: {
          clave: 'ia_solo_principal',
          valor: soloPrincipal.toString(),
        },
        update: {
          valor: soloPrincipal.toString(),
        },
      })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error al actualizar configuración IA:', error)
    return NextResponse.json(
      { error: 'Error al actualizar configuración' },
      { status: 500 }
    )
  }
}
