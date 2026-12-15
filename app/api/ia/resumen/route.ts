import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

interface ProveedorConfig {
  proveedor: 'OPENAI' | 'CLAUDE' | 'OLLAMA'
  habilitado: boolean
  prioridad: number
  modelo: string | null
}

// POST - Generar resumen con IA
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { proyecto, tipo, audiencia } = await request.json()

    // Preparar el contexto del proyecto
    const contexto = prepararContexto(proyecto)

    let prompt = ''

    if (tipo === 'completo') {
      prompt = generarPromptCompleto(contexto, audiencia)
    } else {
      prompt = generarPromptParcial(contexto)
    }

    // Intentar usar la API de IA configurada
    const resumen = await generarResumenConIA(prompt)

    return NextResponse.json({ resumen })
  } catch (error) {
    console.error('Error al generar resumen:', error)
    return NextResponse.json(
      { error: 'Error al generar resumen' },
      { status: 500 }
    )
  }
}

function prepararContexto(proyecto: any) {
  const fasesInfo = proyecto.fases.map((fase: any) => {
    const completados = fase.checkItems.filter((c: any) => c.completado).length
    const total = fase.checkItems.length
    return {
      nombre: fase.nombre,
      estado: fase.estado,
      progreso: total > 0 ? Math.round((completados / total) * 100) : 0,
      items: fase.checkItems.map((item: any) => ({
        descripcion: item.descripcion,
        completado: item.completado,
        desarrollo: item.desarrollo,
      })),
    }
  })

  const tareasInfo = proyecto.tareasEDT.map((tarea: any) => ({
    codigo: tarea.codigo,
    nombre: tarea.nombre,
    estado: tarea.estado,
    progreso: tarea.progreso,
    responsable: tarea.responsable?.nombre,
  }))

  const riesgosInfo = proyecto.riesgos.map((riesgo: any) => ({
    codigo: riesgo.codigo,
    descripcion: riesgo.descripcion,
    probabilidad: riesgo.probabilidad,
    impacto: riesgo.impacto,
    severidad: riesgo.severidad,
    estado: riesgo.estado,
    planMitigacion: riesgo.planMitigacion,
  }))

  const equipoInfo = proyecto.usuarios.map((pu: any) => ({
    nombre: pu.usuario.nombre,
    rol: pu.rol,
  }))

  return {
    nombre: proyecto.nombre,
    descripcion: proyecto.descripcion,
    objetivos: proyecto.objetivos,
    alcance: proyecto.alcance,
    estado: proyecto.estado,
    fechaInicio: proyecto.fechaInicio,
    fechaFin: proyecto.fechaFin,
    presupuesto: proyecto.presupuesto,
    avance: proyecto.stats.progreso,
    fases: fasesInfo,
    tareas: tareasInfo,
    riesgos: riesgosInfo,
    equipo: equipoInfo,
    stats: proyecto.stats,
  }
}

function generarPromptCompleto(contexto: any, audiencia: string) {
  const audienciaDescripcion: Record<string, string> = {
    ejecutivo: 'altos ejecutivos que necesitan una vision estrategica y de alto nivel, enfocada en resultados, ROI y decisiones clave',
    administrativo: 'personal administrativo que necesita entender el estado operativo, recursos y plazos del proyecto',
    tecnico: 'equipo tecnico que necesita detalles sobre implementacion, tareas especificas y aspectos tecnicos',
    stakeholders: 'interesados externos que necesitan entender el valor del proyecto, avances y riesgos principales',
    general: 'una audiencia general que necesita un resumen balanceado de todos los aspectos del proyecto',
  }

  return `Genera un resumen ejecutivo del siguiente proyecto para ${audienciaDescripcion[audiencia]}.

DATOS DEL PROYECTO:
${JSON.stringify(contexto, null, 2)}

El resumen debe incluir:
1. Estado general del proyecto
2. Avances principales
3. Riesgos relevantes para esta audiencia
4. Proximos pasos recomendados
5. Metricas clave

Adapta el lenguaje y nivel de detalle segun la audiencia (${audiencia}).
Responde en espanol.`
}

function generarPromptParcial(contexto: any) {
  return `Analiza el estado actual del siguiente proyecto y genera un informe de situacion enfocado en:

1. TAREAS PENDIENTES: Identifica las tareas que requieren atencion inmediata
2. RIESGOS CRITICOS: Cuales son los riesgos mas importantes a atender
3. FOCOS DE ATENCION: Donde debe concentrarse el equipo
4. BLOQUEOS POTENCIALES: Que podria detener el avance del proyecto
5. RECOMENDACIONES: Acciones concretas a tomar

DATOS DEL PROYECTO:
${JSON.stringify(contexto, null, 2)}

Se conciso pero completo. Prioriza la informacion accionable.
Responde en espanol.`
}

async function generarResumenConIA(prompt: string): Promise<string> {
  // Obtener configuración de proveedores desde la base de datos
  const proveedores = await prisma.configuracionIA.findMany({
    where: { habilitado: true },
    orderBy: { prioridad: 'asc' },
  })

  // Obtener configuración de fallback
  const soloPrincipalConfig = await prisma.configuracionGeneral.findUnique({
    where: { clave: 'ia_solo_principal' },
  })
  const soloPrincipal = soloPrincipalConfig?.valor === 'true'

  // Si no hay proveedores habilitados, usar fallback básico
  if (proveedores.length === 0) {
    return generarResumenBasico(prompt)
  }

  // Intentar con cada proveedor según prioridad
  const proveedoresAIntentar = soloPrincipal ? [proveedores[0]] : proveedores

  for (const config of proveedoresAIntentar) {
    try {
      let resultado: string | null = null

      switch (config.proveedor) {
        case 'OPENAI':
          resultado = await generarConOpenAI(prompt, config.modelo)
          break
        case 'CLAUDE':
          resultado = await generarConClaude(prompt, config.modelo)
          break
        case 'OLLAMA':
          resultado = await generarConOllama(prompt, config.modelo)
          break
      }

      if (resultado) {
        return resultado
      }
    } catch (error) {
      console.error(`Error con proveedor ${config.proveedor}:`, error)
      // Si soloPrincipal es true, no intentar con otros proveedores
      if (soloPrincipal) {
        break
      }
      // Continuar con el siguiente proveedor
    }
  }

  // Fallback final: resumen básico sin IA
  return generarResumenBasico(prompt)
}

async function generarConOpenAI(prompt: string, modelo: string | null): Promise<string | null> {
  const openaiKey = process.env.OPENAI_API_KEY
  if (!openaiKey) return null

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${openaiKey}`,
    },
    body: JSON.stringify({
      model: modelo || 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'Eres un asistente experto en gestion de proyectos que genera resumenes ejecutivos claros y accionables.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 2000,
    }),
  })

  if (response.ok) {
    const data = await response.json()
    return data.choices[0].message.content
  }

  const error = await response.json()
  throw new Error(error.error?.message || 'Error con OpenAI')
}

async function generarConClaude(prompt: string, modelo: string | null): Promise<string | null> {
  const anthropicKey = process.env.ANTHROPIC_API_KEY
  if (!anthropicKey) return null

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': anthropicKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: modelo || 'claude-3-haiku-20240307',
      max_tokens: 2000,
      system: 'Eres un asistente experto en gestion de proyectos que genera resumenes ejecutivos claros y accionables.',
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  })

  if (response.ok) {
    const data = await response.json()
    return data.content[0].text
  }

  const error = await response.json()
  throw new Error(error.error?.message || 'Error con Claude')
}

async function generarConOllama(prompt: string, modelo: string | null): Promise<string | null> {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434'

  const response = await fetch(`${baseUrl}/api/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: modelo || 'llama3',
      prompt: `Eres un asistente experto en gestion de proyectos que genera resumenes ejecutivos claros y accionables.\n\n${prompt}`,
      stream: false,
    }),
  })

  if (response.ok) {
    const data = await response.json()
    return data.response
  }

  throw new Error('Error con Ollama')
}

function generarResumenBasico(prompt: string): string {
  // Extraer el JSON del prompt para generar un resumen basico
  const jsonMatch = prompt.match(/DATOS DEL PROYECTO:\n([\s\S]*?)(?:\n\n|$)/)

  if (!jsonMatch) {
    return 'No se pudo generar el resumen. Configure OPENAI_API_KEY o ANTHROPIC_API_KEY en las variables de entorno para habilitar resumenes con IA.'
  }

  try {
    const contexto = JSON.parse(jsonMatch[1])

    let resumen = `== RESUMEN DEL PROYECTO: ${contexto.nombre} ==\n\n`

    resumen += `ESTADO GENERAL:\n`
    resumen += `- Estado: ${contexto.estado}\n`
    resumen += `- Avance: ${contexto.avance}%\n`
    resumen += `- Tareas: ${contexto.stats.tareasCompletadas}/${contexto.stats.totalTareas} completadas\n`
    resumen += `- Riesgos activos: ${contexto.stats.riesgosActivos} (${contexto.stats.riesgosCriticos} criticos)\n\n`

    resumen += `FASES:\n`
    contexto.fases.forEach((fase: any) => {
      resumen += `- ${fase.nombre}: ${fase.estado} (${fase.progreso}%)\n`
    })
    resumen += '\n'

    const tareasPendientes = contexto.tareas.filter((t: any) => t.estado === 'PENDIENTE' || t.estado === 'EN_PROGRESO')
    if (tareasPendientes.length > 0) {
      resumen += `TAREAS PENDIENTES (${tareasPendientes.length}):\n`
      tareasPendientes.slice(0, 5).forEach((t: any) => {
        resumen += `- ${t.codigo}: ${t.nombre} [${t.estado}]\n`
      })
      if (tareasPendientes.length > 5) {
        resumen += `  ... y ${tareasPendientes.length - 5} mas\n`
      }
      resumen += '\n'
    }

    const riesgosCriticos = contexto.riesgos.filter((r: any) => r.severidad >= 17)
    if (riesgosCriticos.length > 0) {
      resumen += `RIESGOS CRITICOS (${riesgosCriticos.length}):\n`
      riesgosCriticos.forEach((r: any) => {
        resumen += `- ${r.codigo}: ${r.descripcion}\n`
        if (r.planMitigacion) resumen += `  Mitigacion: ${r.planMitigacion}\n`
      })
      resumen += '\n'
    }

    resumen += `EQUIPO (${contexto.equipo.length} miembros):\n`
    contexto.equipo.forEach((m: any) => {
      resumen += `- ${m.nombre} (${m.rol})\n`
    })

    resumen += '\n---\nNota: Para resumenes mas detallados con IA, configure OPENAI_API_KEY o ANTHROPIC_API_KEY.'

    return resumen
  } catch (error) {
    return 'Error al procesar los datos del proyecto. Configure OPENAI_API_KEY o ANTHROPIC_API_KEY para habilitar resumenes con IA.'
  }
}
