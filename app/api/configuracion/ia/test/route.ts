import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

// POST - Test de conexión con proveedor IA
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    if (session.user.rol !== 'DIRECTOR_PROYECTOS') {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const { proveedor } = await request.json()

    let success = false
    let message = ''
    let modelo = ''

    switch (proveedor) {
      case 'OPENAI':
        const openaiResult = await testOpenAI()
        success = openaiResult.success
        message = openaiResult.message
        modelo = openaiResult.modelo
        break

      case 'CLAUDE':
        const claudeResult = await testClaude()
        success = claudeResult.success
        message = claudeResult.message
        modelo = claudeResult.modelo
        break

      case 'OLLAMA':
        const ollamaResult = await testOllama()
        success = ollamaResult.success
        message = ollamaResult.message
        modelo = ollamaResult.modelo
        break

      default:
        return NextResponse.json(
          { error: 'Proveedor no válido' },
          { status: 400 }
        )
    }

    return NextResponse.json({ success, message, modelo })
  } catch (error) {
    console.error('Error en test de conexión:', error)
    return NextResponse.json(
      { error: 'Error al probar conexión' },
      { status: 500 }
    )
  }
}

async function testOpenAI(): Promise<{ success: boolean; message: string; modelo: string }> {
  const apiKey = process.env.OPENAI_API_KEY

  if (!apiKey) {
    return {
      success: false,
      message: 'OPENAI_API_KEY no configurada en variables de entorno',
      modelo: '',
    }
  }

  try {
    const response = await fetch('https://api.openai.com/v1/models', {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    })

    if (response.ok) {
      const data = await response.json()
      const hasGPT4 = data.data.some((m: any) => m.id.includes('gpt-4'))
      return {
        success: true,
        message: 'Conexión exitosa con OpenAI',
        modelo: hasGPT4 ? 'gpt-4o-mini' : 'gpt-3.5-turbo',
      }
    } else {
      const error = await response.json()
      return {
        success: false,
        message: `Error de autenticación: ${error.error?.message || 'API key inválida'}`,
        modelo: '',
      }
    }
  } catch (error) {
    return {
      success: false,
      message: `Error de conexión: ${error instanceof Error ? error.message : 'Unknown'}`,
      modelo: '',
    }
  }
}

async function testClaude(): Promise<{ success: boolean; message: string; modelo: string }> {
  const apiKey = process.env.ANTHROPIC_API_KEY

  if (!apiKey) {
    return {
      success: false,
      message: 'ANTHROPIC_API_KEY no configurada en variables de entorno',
      modelo: '',
    }
  }

  try {
    // Test simple con mensaje mínimo
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-haiku-20240307',
        max_tokens: 10,
        messages: [{ role: 'user', content: 'test' }],
      }),
    })

    if (response.ok) {
      return {
        success: true,
        message: 'Conexión exitosa con Claude',
        modelo: 'claude-3-haiku-20240307',
      }
    } else {
      const error = await response.json()
      return {
        success: false,
        message: `Error: ${error.error?.message || 'API key inválida'}`,
        modelo: '',
      }
    }
  } catch (error) {
    return {
      success: false,
      message: `Error de conexión: ${error instanceof Error ? error.message : 'Unknown'}`,
      modelo: '',
    }
  }
}

async function testOllama(): Promise<{ success: boolean; message: string; modelo: string }> {
  const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434'

  try {
    const response = await fetch(`${baseUrl}/api/tags`, {
      method: 'GET',
    })

    if (response.ok) {
      const data = await response.json()
      const modelos = data.models?.map((m: any) => m.name) || []
      const modeloDefault = modelos.includes('llama3') ? 'llama3' : modelos[0] || 'No hay modelos'

      return {
        success: true,
        message: `Ollama disponible con ${modelos.length} modelos`,
        modelo: modeloDefault,
      }
    } else {
      return {
        success: false,
        message: 'Ollama no respondió correctamente',
        modelo: '',
      }
    }
  } catch (error) {
    return {
      success: false,
      message: `Ollama no disponible en ${baseUrl}`,
      modelo: '',
    }
  }
}
