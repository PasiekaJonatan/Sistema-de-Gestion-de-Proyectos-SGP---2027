# CHANGES.md - Plan de Implementación SGP

---

# CAMBIO 1: Pestaña Resumen + Configuración IA Multi-Proveedor

## Resumen Ejecutivo

Implementar una nueva pestaña **"Resumen"** en la vista de detalle de proyectos con tres modos de visualización (Crudo, Procesados, Resumen IA), junto con una página de **Administración > API** para configurar múltiples proveedores de IA (OpenAI, Claude, Ollama) con sistema de fallback configurable.

### Alcance del Cambio
- Nueva pestaña "Resumen" con 3 sub-secciones
- Nueva página de configuración de proveedores IA
- Sistema multi-proveedor con fallback
- Chat interactivo con acciones rápidas
- Exportación a PDF/Word/Clipboard

---

## Diagnóstico del Estado Actual

### Estructura Existente
```
app/(dashboard)/proyectos/[id]/page.tsx    # Vista detalle con tabs
app/(dashboard)/administracion/usuarios/   # Admin usuarios existente
components/layout/sidebar.tsx              # Menú lateral con Administración
prisma/schema.prisma                       # Sin modelos IA
.env.example                               # Sin variables IA
```

### TabsList Actual (línea 398-404)
```tsx
<TabsList>
  <TabsTrigger value="fases">Fases SGP</TabsTrigger>
  <TabsTrigger value="edt">EDT</TabsTrigger>
  <TabsTrigger value="riesgos">Riesgos</TabsTrigger>
  <TabsTrigger value="equipo">Equipo</TabsTrigger>
  <TabsTrigger value="info">Información</TabsTrigger>
</TabsList>
```

### Datos Disponibles en `proyecto`
- `fases[]` → checkItems con completado, desarrollo
- `tareasEDT[]` → código, nombre, estado, progreso, responsable
- `riesgos[]` → código, severidad, probabilidad, impacto, estado
- `usuarios[]` → rol, nombre, email
- `descripcion`, `objetivos`, `alcance`, `presupuesto`, `fechas`

---

## Arquitectura del Cambio

### Diagrama de Componentes

```
┌─────────────────────────────────────────────────────────────────────┐
│                        FRONTEND                                      │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │  app/(dashboard)/proyectos/[id]/page.tsx                    │    │
│  │  ┌─────────────────────────────────────────────────────┐    │    │
│  │  │ TabsList                                             │    │    │
│  │  │ [Fases][EDT][Riesgos][Equipo][Info][RESUMEN]        │    │    │
│  │  └─────────────────────────────────────────────────────┘    │    │
│  │                         │                                    │    │
│  │  ┌─────────────────────▼─────────────────────────────┐     │    │
│  │  │ TabsContent value="resumen"                        │     │    │
│  │  │  ┌──────────┐ ┌───────────┐ ┌─────────────────┐   │     │    │
│  │  │  │  Crudo   │ │Procesados │ │  Resumen IA     │   │     │    │
│  │  │  │          │ │           │ │                 │   │     │    │
│  │  │  │ Raw data │ │ Tablas +  │ │ Chat + Acciones │   │     │    │
│  │  │  │ collaps. │ │ Audiencia │ │ + Export        │   │     │    │
│  │  │  └──────────┘ └───────────┘ └─────────────────┘   │     │    │
│  │  └───────────────────────────────────────────────────┘     │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │  app/(dashboard)/administracion/api/page.tsx                │    │
│  │  ┌─────────────────────────────────────────────────────┐    │    │
│  │  │ Proveedores IA (drag & drop para prioridad)          │    │    │
│  │  │ ┌──────────┐ ┌──────────┐ ┌──────────┐              │    │    │
│  │  │ │ OpenAI   │ │ Claude   │ │ Ollama   │              │    │    │
│  │  │ │ [x] On   │ │ [ ] Off  │ │ [x] On   │              │    │    │
│  │  │ │ Prio: 1  │ │ Prio: -  │ │ Prio: 2  │              │    │    │
│  │  │ │ ● Ready  │ │ ○ No key │ │ ● Ready  │              │    │    │
│  │  │ └──────────┘ └──────────┘ └──────────┘              │    │    │
│  │  │ [ ] Usar solo proveedor principal (sin fallback)     │    │    │
│  │  └─────────────────────────────────────────────────────┘    │    │
│  └─────────────────────────────────────────────────────────────┘    │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          API ROUTES                                  │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  /api/configuracion/ia/                                              │
│    GET  → Obtener config proveedores (prioridad, habilitados)       │
│    PUT  → Actualizar orden/habilitación                              │
│                                                                      │
│  /api/configuracion/ia/test                                          │
│    POST → Probar conexión con proveedor específico                   │
│                                                                      │
│  /api/proyectos/[id]/resumen                                         │
│    GET  → Obtener datos crudos consolidados                          │
│                                                                      │
│  /api/proyectos/[id]/resumen/ia                                      │
│    POST → Generar resumen IA (body: { audiencia, tipo })            │
│                                                                      │
│  /api/proyectos/[id]/resumen/chat                                    │
│    POST → Chat contextual sobre el proyecto                          │
│                                                                      │
│  /api/proyectos/[id]/resumen/acciones                                │
│    POST → Ejecutar acción sugerida (crear tarea, notificar)         │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        SERVICIOS IA                                  │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  lib/services/ia/                                                    │
│    ├── provider-manager.ts   # Gestión fallback y selección         │
│    ├── openai-provider.ts    # Implementación OpenAI                │
│    ├── claude-provider.ts    # Implementación Claude                │
│    ├── ollama-provider.ts    # Implementación Ollama                │
│    ├── prompts.ts            # Templates por audiencia               │
│    └── types.ts              # Interfaces compartidas               │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        BASE DE DATOS                                 │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  model ConfiguracionIA {                                             │
│    id           String   @id @default(cuid())                       │
│    proveedor    ProveedorIA                                          │
│    habilitado   Boolean  @default(false)                            │
│    prioridad    Int      @default(0)                                │
│    modelo       String?  // gpt-4o, claude-3-opus, llama3           │
│    updatedAt    DateTime @updatedAt                                 │
│  }                                                                   │
│                                                                      │
│  model ConfiguracionGeneral {                                        │
│    id                  String  @id @default(cuid())                 │
│    usarSoloProvPrinc   Boolean @default(false)                      │
│  }                                                                   │
│                                                                      │
│  enum ProveedorIA {                                                  │
│    OPENAI                                                            │
│    CLAUDE                                                            │
│    OLLAMA                                                            │
│  }                                                                   │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Flujo de Fallback

```
┌─────────────────┐
│ Solicitud IA    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐     ┌─────────────────┐
│ Obtener config  │────▶│ Ordenar por     │
│ habilitados     │     │ prioridad       │
└─────────────────┘     └────────┬────────┘
                                 │
         ┌───────────────────────┘
         ▼
┌─────────────────┐
│ Proveedor #1    │
│ (mayor prio)    │
└────────┬────────┘
         │
    ┌────┴────┐
    │¿Éxito?  │
    └────┬────┘
    Sí   │   No
    │    │    │
    ▼    │    ▼
┌───────┐│ ┌─────────────────┐
│Return ││ │¿Solo principal? │
│result ││ └────────┬────────┘
└───────┘│     Sí   │   No
         │     │    │    │
         │     ▼    │    ▼
         │ ┌───────┐│ ┌─────────────────┐
         │ │ Error ││ │ Proveedor #2    │
         │ │       ││ │ (siguiente)     │
         │ └───────┘│ └────────┬────────┘
         │          │          │
         └──────────┴──────────┘ (loop hasta éxito o fin)
```

---

## Desglose de Tareas por Fase

### FASE 1: Infraestructura + "Crudo"
**Estimación: 3-4 días de desarrollo**

#### 1.1 Base de Datos
- [ ] Crear migración `add_configuracion_ia`
- [ ] Agregar modelos `ConfiguracionIA`, `ConfiguracionGeneral`
- [ ] Agregar enum `ProveedorIA`
- [ ] Seed inicial con 3 proveedores deshabilitados

#### 1.2 Variables de Entorno
- [ ] Agregar a `.env.example`:
  ```
  OPENAI_API_KEY=""
  ANTHROPIC_API_KEY=""
  OLLAMA_BASE_URL="http://localhost:11434"
  ```

#### 1.3 API Configuración IA
- [ ] `GET /api/configuracion/ia` - Listar proveedores con estado
- [ ] `PUT /api/configuracion/ia` - Actualizar prioridad/habilitación
- [ ] `POST /api/configuracion/ia/test` - Test de conexión

#### 1.4 Página Administración > API
- [ ] Crear `app/(dashboard)/administracion/api/page.tsx`
- [ ] Agregar al sidebar en `components/layout/sidebar.tsx`
- [ ] UI con cards por proveedor (indicador de estado, toggle, prioridad)
- [ ] Checkbox "usar solo proveedor principal"
- [ ] Botón test de conexión con feedback visual

#### 1.5 Pestaña "Resumen" - Modo Crudo
- [ ] Agregar `TabsTrigger value="resumen"` al TabsList
- [ ] Crear `TabsContent value="resumen"` con sub-tabs internos
- [ ] Componente `ResumenCrudo.tsx`:
  - Secciones colapsables: Fases SGP, EDT, Riesgos, Equipo, Info
  - Mostrar todos los campos sin procesar
  - Indicadores visuales de completitud

---

### FASE 2: "Procesados" (Tablas Formateadas)
**Estimación: 2-3 días de desarrollo**

#### 2.1 Componente ResumenProcesados
- [ ] Crear `components/proyecto/ResumenProcesados.tsx`
- [ ] Selector de audiencia (Ejecutivo, Administrativo, Técnico, Stakeholders, General)
- [ ] Tablas formateadas según audiencia:

| Audiencia | Fases | EDT | Riesgos | Equipo | Info |
|-----------|-------|-----|---------|--------|------|
| Ejecutivo | % avance, semáforos | Hitos principales | Solo críticos | Responsables clave | KPIs |
| Administrativo | Todo con fechas | Todo con costos | Todos + planes | Completo + roles | Presupuesto |
| Técnico | Detalle checks | Todo + dependencias | Todos + técnico | Skills/áreas | Alcance técnico |
| Stakeholders | Resumen visual | Entregables | Impacto negocio | Contactos | Objetivos |
| General | Balanceado | Balanceado | Balanceado | Balanceado | Balanceado |

#### 2.2 Exportación Básica
- [ ] Botón "Copiar al portapapeles" (formato tabla markdown)
- [ ] Preparar estructura para PDF/Word (fase 3)

---

### FASE 3: Integración IA
**Estimación: 4-5 días de desarrollo**

#### 3.1 Servicios de Proveedores IA
- [ ] Crear `lib/services/ia/types.ts` (interfaces)
- [ ] Crear `lib/services/ia/openai-provider.ts`
- [ ] Crear `lib/services/ia/claude-provider.ts`
- [ ] Crear `lib/services/ia/ollama-provider.ts`
- [ ] Crear `lib/services/ia/provider-manager.ts` (lógica fallback)

#### 3.2 Prompts por Audiencia
- [ ] Crear `lib/services/ia/prompts.ts`
- [ ] Template para cada audiencia con instrucciones específicas:
  ```typescript
  const PROMPTS = {
    EJECUTIVO: `Genera un resumen ejecutivo conciso...`,
    TECNICO: `Analiza técnicamente el estado del proyecto...`,
    // ...
  }
  ```

#### 3.3 API Resumen IA
- [ ] `POST /api/proyectos/[id]/resumen/ia`
  - Body: `{ audiencia: 'EJECUTIVO' | 'TECNICO' | ... }`
  - Retorna resumen generado + metadata (proveedor usado, tokens)

#### 3.4 UI Resumen IA Básico
- [ ] Componente `ResumenIA.tsx`
- [ ] Selector de audiencia
- [ ] Botón "Generar Resumen"
- [ ] Área de visualización con markdown
- [ ] Indicador de proveedor usado
- [ ] Loading state con skeleton

#### 3.5 Exportación Completa
- [ ] Exportar a PDF (usar lib existente `lib/exporters/pdf.ts`)
- [ ] Exportar a Word/DOCX
- [ ] Copiar al portapapeles

---

### FASE 4: Chat Interactivo + Acciones
**Estimación: 4-5 días de desarrollo**

#### 4.1 Chat Contextual
- [ ] `POST /api/proyectos/[id]/resumen/chat`
  - Body: `{ mensaje: string, historial: Message[] }`
  - Contexto: datos del proyecto inyectados en system prompt
- [ ] Componente `ChatIA.tsx`:
  - Input de mensaje
  - Historial de conversación
  - Typing indicator
  - Auto-scroll

#### 4.2 Detección de Acciones
- [ ] Parser de respuestas IA para detectar sugerencias accionables
- [ ] Formato de acción en respuesta:
  ```json
  {
    "tipo": "CREAR_TAREA",
    "datos": { "nombre": "...", "descripcion": "..." },
    "texto": "Sugiero crear una tarea para..."
  }
  ```

#### 4.3 Acciones Rápidas
- [ ] `POST /api/proyectos/[id]/resumen/acciones`
- [ ] Tipos de acción soportados:
  - `CREAR_TAREA` → Crea TareaEDT
  - `CREAR_RIESGO` → Crea Riesgo
  - `NOTIFICAR_EQUIPO` → Crea Notificaciones para usuarios del proyecto
  - `CAMBIAR_ESTADO_TAREA` → Actualiza estado
  - `AGREGAR_NOTA` → Agrega desarrollo a CheckItem
- [ ] UI: Botones de acción debajo de sugerencias IA
- [ ] Confirmación antes de ejecutar
- [ ] Feedback visual post-acción

#### 4.4 Mejoras UX
- [ ] Preguntas sugeridas iniciales
- [ ] Historial persistente (sessionStorage)
- [ ] Regenerar respuesta
- [ ] Feedback positivo/negativo en respuestas

---

## Archivos a Modificar/Crear (Cambio 1)

### Archivos a MODIFICAR

| Archivo | Cambio |
|---------|--------|
| `prisma/schema.prisma` | Agregar modelos ConfiguracionIA, ConfiguracionGeneral, enum ProveedorIA |
| `.env.example` | Agregar variables OPENAI_API_KEY, ANTHROPIC_API_KEY, OLLAMA_BASE_URL |
| `components/layout/sidebar.tsx` | Agregar enlace "API" en Administración |
| `app/(dashboard)/proyectos/[id]/page.tsx` | Agregar TabsTrigger y TabsContent para "resumen" |

### Archivos a CREAR

| Archivo | Propósito |
|---------|-----------|
| `prisma/migrations/XXXX_add_configuracion_ia/` | Migración BD |
| `app/api/configuracion/ia/route.ts` | GET/PUT config proveedores |
| `app/api/configuracion/ia/test/route.ts` | POST test conexión |
| `app/api/proyectos/[id]/resumen/route.ts` | GET datos crudos |
| `app/api/proyectos/[id]/resumen/ia/route.ts` | POST generar resumen |
| `app/api/proyectos/[id]/resumen/chat/route.ts` | POST chat contextual |
| `app/api/proyectos/[id]/resumen/acciones/route.ts` | POST ejecutar acción |
| `app/(dashboard)/administracion/api/page.tsx` | Página config IA |
| `components/proyecto/ResumenCrudo.tsx` | Vista datos crudos |
| `components/proyecto/ResumenProcesados.tsx` | Vista tablas formateadas |
| `components/proyecto/ResumenIA.tsx` | Vista resumen IA |
| `components/proyecto/ChatIA.tsx` | Chat interactivo |
| `components/proyecto/AccionRapida.tsx` | Botones de acción |
| `lib/services/ia/types.ts` | Interfaces IA |
| `lib/services/ia/provider-manager.ts` | Lógica fallback |
| `lib/services/ia/openai-provider.ts` | Provider OpenAI |
| `lib/services/ia/claude-provider.ts` | Provider Claude |
| `lib/services/ia/ollama-provider.ts` | Provider Ollama |
| `lib/services/ia/prompts.ts` | Templates prompts |

---

## Riesgos Identificados y Mitigación (Cambio 1)

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|--------------|---------|------------|
| API keys expuestas en logs | Media | Alto | Sanitizar logs, nunca loguear keys, usar variables de entorno |
| Costos IA descontrolados | Media | Medio | Límite de tokens por request, caché de respuestas similares, usar Ollama para desarrollo |
| Latencia alta en resumen IA | Alta | Medio | Streaming de respuestas, skeleton loading, timeout con retry |
| Ollama no disponible | Media | Bajo | Fallback automático a cloud providers |
| Prompts mal calibrados | Alta | Medio | Iteración con usuarios reales, A/B testing de prompts |
| Acciones destructivas por error | Baja | Alto | Confirmación obligatoria, dry-run previo, log de acciones |
| Contexto muy largo para IA | Media | Medio | Truncar datos inteligentemente, priorizar info relevante |

---

## Plan de Pruebas (Cambio 1)

### Tests Unitarios
- [ ] `provider-manager.test.ts` - Lógica de fallback
- [ ] `prompts.test.ts` - Generación correcta de prompts
- [ ] Mocks para cada proveedor IA

### Tests de Integración
- [ ] API configuración IA (CRUD completo)
- [ ] API resumen con provider mock
- [ ] Flujo fallback cuando provider falla

### Tests E2E (Manual)
- [ ] Configurar proveedor desde UI
- [ ] Generar resumen para cada audiencia
- [ ] Chat con preguntas variadas
- [ ] Ejecutar cada tipo de acción rápida
- [ ] Exportar a PDF/Word
- [ ] Verificar fallback deshabilitando provider principal

### Checklist de Validación por Fase

**Fase 1:**
- [ ] Admin puede ver/editar config de proveedores
- [ ] Indicador de estado (key presente/ausente)
- [ ] Test de conexión funciona
- [ ] Pestaña Resumen visible
- [ ] Modo Crudo muestra todos los datos

**Fase 2:**
- [ ] Selector de audiencia funciona
- [ ] Tablas se adaptan por audiencia
- [ ] Copiar al portapapeles funciona

**Fase 3:**
- [ ] Resumen IA se genera correctamente
- [ ] Fallback funciona si primer provider falla
- [ ] Exportación PDF/Word funciona
- [ ] Loading states apropiados

**Fase 4:**
- [ ] Chat mantiene contexto del proyecto
- [ ] Acciones sugeridas son relevantes
- [ ] Ejecutar acción crea/modifica entidad correcta
- [ ] Confirmación previene errores

---

## Criterios de Éxito (Cambio 1)

### Funcionales
1. **Resumen Crudo**: Muestra 100% de los datos del proyecto en formato colapsable
2. **Resumen Procesados**: Tablas correctamente filtradas por audiencia, exportables
3. **Resumen IA**: Genera análisis coherente en <10 segundos (p90)
4. **Chat**: Responde preguntas sobre el proyecto con contexto correcto
5. **Acciones**: Ejecuta correctamente cada tipo de acción soportada
6. **Fallback**: Si provider #1 falla, provider #2 responde en <15 segundos

### No Funcionales
1. **Seguridad**: API keys nunca expuestas en frontend ni logs
2. **Performance**: Página carga en <2s, resumen IA en <10s
3. **UX**: Loading states claros, errores informativos
4. **Mantenibilidad**: Agregar nuevo provider IA requiere solo 1 archivo nuevo

---

## Dependencias de Paquetes (Cambio 1)

```json
{
  "dependencies": {
    "openai": "^4.x",
    "@anthropic-ai/sdk": "^0.x",
    "ollama": "^0.x",
    "@dnd-kit/core": "^6.x",
    "@dnd-kit/sortable": "^8.x"
  }
}
```

---

## Timeline Estimado (Cambio 1)

```
Semana 1: Fase 1 (Infraestructura + Crudo)
├── Día 1-2: BD + API config + variables entorno
├── Día 3-4: Página Admin API + Sidebar
└── Día 5: Pestaña Resumen + Crudo

Semana 2: Fase 2 + Inicio Fase 3
├── Día 1-2: ResumenProcesados + audiencias
├── Día 3: Exportación básica
└── Día 4-5: Servicios providers IA

Semana 3: Fase 3 (continuación)
├── Día 1-2: Provider manager + fallback
├── Día 3-4: API resumen IA + UI
└── Día 5: Exportación completa

Semana 4: Fase 4
├── Día 1-2: Chat contextual
├── Día 3-4: Acciones rápidas
└── Día 5: Testing + ajustes finales
```

---
---

# CAMBIO 2: Gestión de Contraseñas y Página Mi Perfil

## Resumen Ejecutivo

Implementar un sistema de gestión de contraseñas con dos niveles de acceso:
- **Todos los usuarios**: Página "Mi Perfil" para cambiar su propia contraseña
- **Directores de Proyectos**: Además, pueden restablecer contraseñas de otros usuarios a `Sintecrom`

### Alcance del Cambio
- Nueva página "Administración > Mi Perfil" (visible para todos los roles)
- Funcionalidad de cambio de contraseña con validación estricta
- Botón "Restablecer contraseña" en gestión de usuarios (solo Directores)
- Modificación del menú lateral según rol

---

## Arquitectura del Cambio

### Diagrama de Flujo de Menú por Rol

```
┌─────────────────────────────────────────────────────────────────────┐
│                     SIDEBAR - ADMINISTRACIÓN                         │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────────────┐         ┌─────────────────────┐            │
│  │ DIRECTOR_PROYECTOS  │         │ Otros Roles         │            │
│  │                     │         │ (TEAM_LEADER,       │            │
│  │ Administración      │         │  MIEMBRO_EQUIPO,    │            │
│  │ ├── Usuarios ✓      │         │  STAKEHOLDER)       │            │
│  │ ├── Mi Perfil ✓     │         │                     │            │
│  │ └── API ✓           │         │ Administración      │            │
│  │                     │         │ └── Mi Perfil ✓     │            │
│  └─────────────────────┘         └─────────────────────┘            │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Flujo de Cambio de Contraseña

```
┌──────────────────┐
│ Usuario accede a │
│   "Mi Perfil"    │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Ingresa:         │
│ - Contraseña     │
│   actual         │
│ - Nueva          │
│ - Confirmar      │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐     ┌──────────────────┐
│ Validaciones:    │ No  │ Mostrar error    │
│ - Actual correcta│────▶│ específico       │
│ - Nueva ≠ actual │     └──────────────────┘
│ - Mín 8 chars    │
│ - Mayúsc+minúsc  │
│ - Al menos 1 núm │
│ - Confirmación = │
└────────┬─────────┘
         │ Sí
         ▼
┌──────────────────┐
│ Actualizar hash  │
│ en BD            │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Toast: "Contra-  │
│ seña actualizada"│
└──────────────────┘
```

### Flujo de Reset de Contraseña (Solo Director)

```
┌──────────────────┐
│ Director en      │
│ "Usuarios"       │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Click "Restable- │
│ cer contraseña"  │
│ en fila usuario  │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Confirmar:       │
│ "¿Restablecer    │
│ contraseña de    │
│ [nombre]?"       │
└────────┬─────────┘
         │ Confirmar
         ▼
┌──────────────────┐
│ Hash "Sintecrom" │
│ → Usuario.pass   │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Toast: "Contra-  │
│ seña restablecida│
│ a Sintecrom"     │
└──────────────────┘
```

---

## Desglose de Tareas

### FASE 1: Backend - API de Contraseñas
**Estimación: 1 día**

#### 1.1 Validador de Contraseña
- [ ] Crear `lib/validators/password.ts`:
  ```typescript
  export function validatePassword(password: string): { valid: boolean; errors: string[] } {
    const errors: string[] = []
    if (password.length < 8) errors.push('Mínimo 8 caracteres')
    if (!/[A-Z]/.test(password)) errors.push('Debe incluir mayúscula')
    if (!/[a-z]/.test(password)) errors.push('Debe incluir minúscula')
    if (!/[0-9]/.test(password)) errors.push('Debe incluir número')
    return { valid: errors.length === 0, errors }
  }
  ```

#### 1.2 API Cambio de Contraseña
- [ ] Crear `app/api/usuarios/me/password/route.ts`:
  - `PATCH` - Cambiar contraseña propia
  - Requiere: `{ passwordActual, passwordNueva }`
  - Validaciones: contraseña actual correcta, nueva cumple requisitos, nueva ≠ actual

#### 1.3 API Reset de Contraseña
- [ ] Modificar `app/api/usuarios/[id]/route.ts`:
  - Agregar acción `PATCH { action: 'RESET_PASSWORD' }`
  - Solo permitido para rol `DIRECTOR_PROYECTOS`
  - Hashear `Sintecrom` y guardar

---

### FASE 2: Frontend - Página Mi Perfil
**Estimación: 1-2 días**

#### 2.1 Página Mi Perfil
- [ ] Crear `app/(dashboard)/administracion/perfil/page.tsx`:
  - Mostrar info del usuario actual (nombre, username, rol)
  - Sección "Cambiar Contraseña" con formulario
  - Campos: Contraseña actual, Nueva contraseña, Confirmar contraseña
  - Indicador visual de requisitos de contraseña (checklist en tiempo real)
  - Botón "Guardar cambios"

#### 2.2 Componente de Requisitos de Contraseña
- [ ] Crear `components/auth/PasswordRequirements.tsx`:
  ```
  Requisitos de contraseña:
  ✓ Mínimo 8 caracteres
  ✗ Al menos una mayúscula
  ✓ Al menos una minúscula
  ✗ Al menos un número
  ```
  - Indicadores que se actualizan mientras el usuario escribe

---

### FASE 3: Frontend - Modificaciones
**Estimación: 1 día**

#### 3.1 Modificar Sidebar
- [ ] Actualizar `components/layout/sidebar.tsx`:
  - Mostrar "Administración" a TODOS los roles
  - Condicionar hijos según rol:
    - `DIRECTOR_PROYECTOS`: Usuarios, Mi Perfil, API
    - Otros: Solo Mi Perfil
  - Agregar ícono `User` para "Mi Perfil"

#### 3.2 Modificar Página Usuarios (para Directores)
- [ ] Actualizar `app/(dashboard)/administracion/usuarios/page.tsx`:
  - Agregar botón "Restablecer contraseña" (ícono `KeyRound`) en cada fila
  - Dialog de confirmación antes de resetear
  - Toast de confirmación post-reset

---

## Archivos a Modificar/Crear (Cambio 2)

### Archivos a CREAR

| Archivo | Propósito |
|---------|-----------|
| `lib/validators/password.ts` | Validación de requisitos de contraseña |
| `app/api/usuarios/me/password/route.ts` | API cambio de contraseña propia |
| `app/(dashboard)/administracion/perfil/page.tsx` | Página Mi Perfil |
| `components/auth/PasswordRequirements.tsx` | UI de requisitos de contraseña |

### Archivos a MODIFICAR

| Archivo | Cambio |
|---------|--------|
| `components/layout/sidebar.tsx` | Mostrar Administración a todos, condicionar hijos por rol |
| `app/api/usuarios/[id]/route.ts` | Agregar acción RESET_PASSWORD |
| `app/(dashboard)/administracion/usuarios/page.tsx` | Botón restablecer contraseña |

---

## Reglas de Validación de Contraseña

| Requisito | Validación | Mensaje de Error |
|-----------|------------|------------------|
| Longitud mínima | `length >= 8` | "Mínimo 8 caracteres" |
| Mayúscula | `/[A-Z]/` | "Debe incluir al menos una mayúscula" |
| Minúscula | `/[a-z]/` | "Debe incluir al menos una minúscula" |
| Número | `/[0-9]/` | "Debe incluir al menos un número" |
| No repetida | `nueva !== actual` | "La nueva contraseña debe ser diferente a la actual" |
| Confirmación | `nueva === confirmar` | "Las contraseñas no coinciden" |

---

## Plan de Pruebas (Cambio 2)

### Tests Manuales

**Mi Perfil - Cambio de Contraseña:**
- [ ] Cambiar contraseña con todos los requisitos cumplidos → éxito
- [ ] Contraseña actual incorrecta → error específico
- [ ] Nueva contraseña sin mayúscula → error en validación
- [ ] Nueva contraseña sin minúscula → error en validación
- [ ] Nueva contraseña sin número → error en validación
- [ ] Nueva contraseña < 8 caracteres → error en validación
- [ ] Nueva = actual → error "debe ser diferente"
- [ ] Confirmación no coincide → error "no coinciden"
- [ ] Después de cambiar, login con nueva contraseña funciona

**Restablecer Contraseña (Director):**
- [ ] Director puede ver botón "Restablecer" en cada usuario
- [ ] No-director NO ve el botón
- [ ] Click en restablecer muestra confirmación
- [ ] Confirmar resetea a `Sintecrom`
- [ ] Usuario puede loguearse con `Sintecrom` después del reset

**Navegación:**
- [ ] DIRECTOR_PROYECTOS ve: Usuarios, Mi Perfil, API
- [ ] TEAM_LEADER ve: Mi Perfil (solo)
- [ ] MIEMBRO_EQUIPO ve: Mi Perfil (solo)
- [ ] STAKEHOLDER ve: Mi Perfil (solo)

---

## Criterios de Éxito (Cambio 2)

| Criterio | Métrica |
|----------|---------|
| Cambio de contraseña funcional | Usuario puede cambiar y usar nueva contraseña |
| Validaciones funcionan | Todos los requisitos se validan correctamente |
| Reset funciona | Director puede resetear y usuario puede usar Sintecrom |
| Menú correcto por rol | Cada rol ve solo lo que corresponde |
| UX clara | Requisitos de contraseña visibles mientras se escribe |

---

## Timeline Estimado (Cambio 2)

```
Día 1: Backend
├── Validador de contraseña
├── API cambio de contraseña
└── API reset de contraseña

Día 2: Frontend Mi Perfil
├── Página Mi Perfil
├── Componente PasswordRequirements
└── Integración con API

Día 3: Frontend + Testing
├── Modificar Sidebar
├── Agregar botón reset en Usuarios
└── Testing completo
```

---
---

# CAMBIO 3: Navegación de Proyectos con Contadores

## Resumen Ejecutivo

Expandir el menú de Proyectos para incluir las secciones "Pausados" y "Cancelados", además de agregar indicadores numéricos (badges) a cada sección mostrando la cantidad de proyectos en cada estado.

### Alcance del Cambio
- Nuevas páginas: `/proyectos/pausados` y `/proyectos/cancelados`
- Indicadores numéricos en el sidebar para cada sección
- Modificación de la API para soportar filtros por estado
- Nueva API para obtener contadores

---

## Mapeo de Estados

| Sección Menú | Estados Incluidos | Color Badge |
|--------------|-------------------|-------------|
| Activos | PLANIFICACION, EN_CURSO | Verde |
| Pausados | PAUSADO | Amarillo |
| Archivados | COMPLETADO | Gris |
| Cancelados | CANCELADO | Rojo |

---

## Arquitectura del Cambio

### Diagrama del Menú Actualizado

```
┌─────────────────────────────────────────────────────────────────────┐
│                     SIDEBAR - PROYECTOS                              │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  Proyectos                                                           │
│  ├── 📂 Activos ──────────────────────────────────── (12)           │
│  │       Estados: PLANIFICACION, EN_CURSO                           │
│  │                                                                   │
│  ├── ⏸️  Pausados ─────────────────────────────────── (3)            │
│  │       Estados: PAUSADO                                            │
│  │                                                                   │
│  ├── 📦 Archivados ────────────────────────────────── (8)           │
│  │       Estados: COMPLETADO                                         │
│  │                                                                   │
│  └── ❌ Cancelados ────────────────────────────────── (2)            │
│          Estados: CANCELADO                                          │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Flujo de Datos para Contadores

```
┌──────────────┐     ┌───────────────────────┐     ┌──────────────┐
│   Sidebar    │────▶│ GET /api/proyectos/   │────▶│  PostgreSQL  │
│  (useEffect) │     │     contadores        │     │              │
└──────────────┘     └───────────────────────┘     └──────────────┘
                              │
                              ▼
                     ┌───────────────────────┐
                     │ {                     │
                     │   activos: 12,        │
                     │   pausados: 3,        │
                     │   archivados: 8,      │
                     │   cancelados: 2       │
                     │ }                     │
                     └───────────────────────┘
```

---

## Desglose de Tareas

### FASE 1: Backend
**Estimación: 0.5 días**

#### 1.1 API de Contadores
- [ ] Crear `app/api/proyectos/contadores/route.ts`:
  ```typescript
  // GET - Obtener contadores por estado
  // Respuesta: { activos, pausados, archivados, cancelados }
  ```
- [ ] Aplicar mismos filtros de permisos (Director ve todos, otros ven los suyos)

#### 1.2 Modificar API de Proyectos
- [ ] Actualizar `app/api/proyectos/route.ts`:
  - Agregar soporte para query param `?estado=PAUSADO` o `?estado=CANCELADO`
  - Refactorizar lógica de filtrado para ser más flexible

---

### FASE 2: Páginas de Proyectos
**Estimación: 0.5 días**

#### 2.1 Página Pausados
- [ ] Crear `app/(dashboard)/proyectos/pausados/page.tsx`:
  - Copiar estructura de `archivados/page.tsx`
  - Filtrar por `?estado=PAUSADO`
  - Título: "Proyectos Pausados"
  - Ícono: `Pause`
  - Color badge: Amarillo

#### 2.2 Página Cancelados
- [ ] Crear `app/(dashboard)/proyectos/cancelados/page.tsx`:
  - Copiar estructura de `archivados/page.tsx`
  - Filtrar por `?estado=CANCELADO`
  - Título: "Proyectos Cancelados"
  - Ícono: `XCircle`
  - Color badge: Rojo

#### 2.3 Actualizar Página Archivados
- [ ] Modificar `app/(dashboard)/proyectos/archivados/page.tsx`:
  - Cambiar filtro de `archived=true` a `?estado=COMPLETADO`
  - Actualizar descripción: "Proyectos completados"

---

### FASE 3: Sidebar con Contadores
**Estimación: 1 día**

#### 3.1 Hook de Contadores
- [ ] Crear `hooks/useProyectosContadores.ts`:
  ```typescript
  export function useProyectosContadores() {
    const [contadores, setContadores] = useState({ activos: 0, pausados: 0, archivados: 0, cancelados: 0 })
    // Fetch inicial + polling cada 30s o invalidación por eventos
    return contadores
  }
  ```

#### 3.2 Modificar Sidebar
- [ ] Actualizar `components/layout/sidebar.tsx`:
  - Agregar enlaces "Pausados" y "Cancelados"
  - Integrar hook de contadores
  - Mostrar badges con números
  - Íconos apropiados para cada sección:
    - Activos: `FolderOpen` (verde)
    - Pausados: `PauseCircle` (amarillo)
    - Archivados: `Archive` (gris)
    - Cancelados: `XCircle` (rojo)

---

## Archivos a Modificar/Crear (Cambio 3)

### Archivos a CREAR

| Archivo | Propósito |
|---------|-----------|
| `app/api/proyectos/contadores/route.ts` | API para obtener contadores por estado |
| `app/(dashboard)/proyectos/pausados/page.tsx` | Página de proyectos pausados |
| `app/(dashboard)/proyectos/cancelados/page.tsx` | Página de proyectos cancelados |
| `hooks/useProyectosContadores.ts` | Hook para obtener y cachear contadores |

### Archivos a MODIFICAR

| Archivo | Cambio |
|---------|--------|
| `app/api/proyectos/route.ts` | Agregar filtro por `?estado=X` |
| `app/(dashboard)/proyectos/archivados/page.tsx` | Cambiar filtro a `?estado=COMPLETADO` |
| `components/layout/sidebar.tsx` | Agregar enlaces + badges con contadores |

---

## Diseño Visual de los Badges

```tsx
// Componente Badge con número
<Badge variant="secondary" className="ml-auto text-xs px-1.5 py-0.5">
  {contador}
</Badge>

// Colores por estado
const badgeColors = {
  activos: 'bg-green-500/10 text-green-600',
  pausados: 'bg-yellow-500/10 text-yellow-600', 
  archivados: 'bg-gray-500/10 text-gray-600',
  cancelados: 'bg-red-500/10 text-red-600',
}
```

---

## Plan de Pruebas (Cambio 3)

### Tests Manuales

**Navegación:**
- [ ] Click en "Activos" muestra proyectos PLANIFICACION + EN_CURSO
- [ ] Click en "Pausados" muestra proyectos PAUSADO
- [ ] Click en "Archivados" muestra proyectos COMPLETADO
- [ ] Click en "Cancelados" muestra proyectos CANCELADO

**Contadores:**
- [ ] Contadores muestran números correctos
- [ ] Al cambiar estado de un proyecto, los contadores se actualizan
- [ ] Usuario no-director ve solo sus proyectos en contadores
- [ ] Director ve todos los proyectos en contadores

**UI:**
- [ ] Badges visibles y con colores correctos
- [ ] Íconos apropiados para cada sección
- [ ] Hover states funcionan

---

## Criterios de Éxito (Cambio 3)

| Criterio | Métrica |
|----------|---------|
| Navegación completa | 4 secciones funcionales |
| Contadores precisos | Números coinciden con proyectos reales |
| Filtrado correcto | Cada página muestra solo sus estados |
| Performance | Contadores cargan en < 500ms |
| Actualización | Contadores reflejan cambios en < 5s |

---

## Timeline Estimado (Cambio 3)

```
Día 1:
├── Mañana: API contadores + modificar API proyectos
└── Tarde: Páginas pausados + cancelados

Día 2:
├── Mañana: Hook contadores + sidebar
└── Tarde: Testing + ajustes
```

**Total: 2 días**

---
---

# CAMBIO 4: Cálculo Automático de Progreso EDT

## Resumen Ejecutivo

Implementar cálculo automático del progreso de tareas padre basándose en el promedio del progreso de sus tareas hijas, con propagación recursiva hacia arriba en la jerarquía EDT.

### Lógica de Cálculo

```
Progreso Padre = (Σ progreso de hijos) / cantidad de hijos

Ejemplo:
Tarea 1 (? %)
├── Tarea 1.1 (100%)
├── Tarea 1.2 (100%)
├── Tarea 1.3 (50%)
└── Tarea 1.4 (0%)

Progreso Tarea 1 = (100 + 100 + 50 + 0) / 4 = 62.5% → 63%
```

### Comportamiento
- El progreso se propaga recursivamente hacia arriba
- Tareas sin hijos (paquetes de trabajo) se actualizan manualmente
- Al crear/eliminar tareas hijas, se recalcula el progreso del padre
- El estado de tareas padre se actualiza automáticamente:
  - 0% = PENDIENTE
  - 1-99% = EN_PROGRESO
  - 100% = COMPLETADA

---

## Archivos Creados/Modificados

### Creado
| Archivo | Propósito |
|---------|-----------|
| `lib/utils/edt-progress.ts` | Funciones de cálculo y propagación de progreso |

### Modificados
| Archivo | Cambio |
|---------|--------|
| `app/api/tareas/[id]/route.ts` | Propagar progreso al actualizar/eliminar tarea |
| `app/api/proyectos/[id]/tareas/route.ts` | Propagar progreso al crear tarea |

---

## Funciones Implementadas

```typescript
// Calcula el progreso de una tarea basándose en sus hijos
calcularProgresoTarea(tareaId: string): Promise<number>

// Propaga el progreso hacia arriba en la jerarquía
propagarProgresoHaciaArriba(tareaId: string): Promise<void>

// Función principal: recalcula y propaga
actualizarProgresoEDT(tareaId: string): Promise<void>

// Actualiza el estado basándose en el progreso
actualizarEstadoPorProgreso(tareaId: string): Promise<void>
```

---

## Criterios de Éxito

| Criterio | Verificación |
|----------|--------------|
| Cálculo correcto | Progreso padre = promedio de hijos |
| Propagación recursiva | Cambio en hoja actualiza todos los ancestros |
| Crear tarea | Nuevo hijo con 0% reduce progreso del padre |
| Eliminar tarea | Se recalcula progreso del padre |
| Estado automático | 0%=PENDIENTE, 1-99%=EN_PROGRESO, 100%=COMPLETADA |

**Estado: COMPLETADO**

---
---

# CAMBIO HISTÓRICO: Migración Prisma a PostgreSQL Directo

## Resumen Ejecutivo

Migración completa del ORM Prisma a conexión directa con PostgreSQL usando `pg` (node-postgres), junto con reestructuración del sistema de autenticación (email → username) y actualización de roles de usuario.

| Aspecto | Antes | Después |
|---------|-------|---------|
| ORM | Prisma 5.14 | pg (node-postgres) directo |
| Login | Email | Username |
| Usuario inicial | 4 usuarios de ejemplo | Solo `i+d` |
| Password por defecto | Variadas | `Sintecrom` |
| Roles | DIRECTOR_PMO, PROJECT_MANAGER, MIEMBRO_EQUIPO, STAKEHOLDER | DIRECTOR_PROYECTOS, TEAM_LEADER, MIEMBRO_EQUIPO, STAKEHOLDER |

---

## Diagnóstico del Estado Actual

### Dependencias de Prisma (26 archivos afectados)

```
lib/prisma.ts                              # Cliente singleton
lib/auth.ts                                # Autenticación NextAuth
prisma/schema.prisma                       # Esquema (10 modelos)
prisma/seed.ts                             # Seed con 4 usuarios + proyecto demo
prisma/migrations/*                        # 3 migraciones

app/api/usuarios/route.ts                  # CRUD usuarios
app/api/usuarios/[id]/route.ts
app/api/proyectos/route.ts                 # CRUD proyectos
app/api/proyectos/[id]/route.ts
app/api/proyectos/[id]/usuarios/route.ts
app/api/proyectos/[id]/usuarios/[usuarioId]/route.ts
app/api/proyectos/[id]/tareas/route.ts
app/api/proyectos/[id]/riesgos/route.ts
app/api/tareas/[id]/route.ts
app/api/riesgos/[id]/route.ts
app/api/checks/[id]/route.ts
app/api/notificaciones/route.ts
app/api/notificaciones/[id]/route.ts
app/api/notificaciones/count/route.ts
app/api/notificaciones/leer-todas/route.ts
app/(dashboard)/page.tsx                   # Dashboard con queries
```

### Modelo de Datos Actual

```
Usuario (email único) ──┬── ProyectoUsuario ──── Proyecto
                        ├── TareaEDT
                        ├── Riesgo
                        ├── Registro
                        ├── Notificacion
                        └── CheckItem

Proyecto ──┬── Fase ──── CheckItem
           ├── TareaEDT (jerárquica)
           ├── Riesgo
           └── Registro
```

---

## Arquitectura del Cambio

### Diagrama de Migración

```
┌─────────────────────────────────────────────────────────────────┐
│                        ANTES                                     │
├─────────────────────────────────────────────────────────────────┤
│  Next.js API Routes                                              │
│         │                                                        │
│         ▼                                                        │
│  ┌─────────────┐    ┌──────────────────┐                        │
│  │ lib/prisma  │───▶│ @prisma/client   │                        │
│  │   .ts       │    │ (ORM generado)   │                        │
│  └─────────────┘    └────────┬─────────┘                        │
│                              │                                   │
│                              ▼                                   │
│                     ┌──────────────────┐                        │
│                     │   PostgreSQL     │                        │
│                     └──────────────────┘                        │
└─────────────────────────────────────────────────────────────────┘

                              │
                              ▼

┌─────────────────────────────────────────────────────────────────┐
│                       DESPUÉS                                    │
├─────────────────────────────────────────────────────────────────┤
│  Next.js API Routes                                              │
│         │                                                        │
│         ▼                                                        │
│  ┌─────────────┐    ┌──────────────────┐                        │
│  │  lib/db.ts  │───▶│   pg (Pool)      │                        │
│  │  (queries)  │    │  node-postgres   │                        │
│  └─────────────┘    └────────┬─────────┘                        │
│                              │                                   │
│                              ▼                                   │
│                     ┌──────────────────┐                        │
│                     │   PostgreSQL     │                        │
│                     └──────────────────┘                        │
└─────────────────────────────────────────────────────────────────┘
```

### Cambio en el Modelo Usuario

```sql
-- ANTES
CREATE TABLE "Usuario" (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,  -- Login por email
  nombre TEXT NOT NULL,
  password TEXT NOT NULL,
  rol TEXT NOT NULL,           -- DIRECTOR_PMO, PROJECT_MANAGER...
  activo BOOLEAN DEFAULT true,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP
);

-- DESPUÉS
CREATE TABLE "Usuario" (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,  -- Login por username
  nombre TEXT NOT NULL,
  password TEXT NOT NULL,
  rol TEXT NOT NULL,              -- DIRECTOR_PROYECTOS, TEAM_LEADER...
  activo BOOLEAN DEFAULT true,
  "createdAt" TIMESTAMP DEFAULT NOW(),
  "updatedAt" TIMESTAMP
);
```

### Mapeo de Roles

| Rol Anterior | Rol Nuevo | Enum Value |
|--------------|-----------|------------|
| DIRECTOR_PMO | Director de Proyectos | `DIRECTOR_PROYECTOS` |
| PROJECT_MANAGER | TeamLeader | `TEAM_LEADER` |
| MIEMBRO_EQUIPO | Miembro del equipo | `MIEMBRO_EQUIPO` |
| STAKEHOLDER | Stakeholders | `STAKEHOLDER` |

---

## Desglose de Tareas de Implementación

### Fase 1: Preparación y Dependencias

- [ ] **1.1** Instalar dependencias nuevas
  ```bash
  npm install pg
  npm install -D @types/pg
  ```

- [ ] **1.2** Desinstalar Prisma
  ```bash
  npm uninstall @prisma/client prisma
  ```

- [ ] **1.3** Eliminar archivos de Prisma
  - `prisma/schema.prisma`
  - `prisma/migrations/` (directorio completo)
  - `prisma/seed.ts`
  - `lib/prisma.ts`

### Fase 2: Capa de Base de Datos

- [ ] **2.1** Crear cliente de conexión `lib/db.ts`
  - Pool de conexiones con `pg`
  - Configuración desde `DATABASE_URL`
  - Helper para queries parametrizadas

- [ ] **2.2** Crear script de inicialización SQL `scripts/init.sql`
  - Crear todas las tablas
  - Crear enums (roles, estados)
  - Crear índices
  - Insertar usuario `i+d` por defecto

- [ ] **2.3** Crear módulos de queries por entidad
  - `lib/queries/usuarios.ts`
  - `lib/queries/proyectos.ts`
  - `lib/queries/tareas.ts`
  - `lib/queries/riesgos.ts`
  - `lib/queries/fases.ts`
  - `lib/queries/notificaciones.ts`
  - `lib/queries/registros.ts`

### Fase 3: Sistema de Autenticación

- [ ] **3.1** Actualizar `lib/auth.ts`
  - Cambiar búsqueda por email → username
  - Usar queries SQL directas
  - Actualizar tipos de sesión

- [ ] **3.2** Actualizar `types/index.ts`
  - Cambiar `RolSistema` enum
  - Reemplazar `email` por `username` en interfaces

- [ ] **3.3** Actualizar página de login `app/(auth)/login/page.tsx`
  - Campo "Usuario" en lugar de "Email"
  - Validación de username

### Fase 4: Migración de API Routes

- [ ] **4.1** Usuarios
  - `app/api/usuarios/route.ts` - Listar/Crear (password: Sintecrom)
  - `app/api/usuarios/[id]/route.ts` - CRUD individual

- [ ] **4.2** Proyectos
  - `app/api/proyectos/route.ts`
  - `app/api/proyectos/[id]/route.ts`
  - `app/api/proyectos/[id]/usuarios/route.ts`
  - `app/api/proyectos/[id]/usuarios/[usuarioId]/route.ts`
  - `app/api/proyectos/[id]/tareas/route.ts`
  - `app/api/proyectos/[id]/riesgos/route.ts`

- [ ] **4.3** Entidades relacionadas
  - `app/api/tareas/[id]/route.ts`
  - `app/api/riesgos/[id]/route.ts`
  - `app/api/checks/[id]/route.ts`

- [ ] **4.4** Notificaciones
  - `app/api/notificaciones/route.ts`
  - `app/api/notificaciones/[id]/route.ts`
  - `app/api/notificaciones/count/route.ts`
  - `app/api/notificaciones/leer-todas/route.ts`

- [ ] **4.5** Dashboard
  - `app/(dashboard)/page.tsx` - Queries de estadísticas

### Fase 5: Interfaz de Usuario

- [ ] **5.1** Actualizar administración de usuarios
  - `app/(dashboard)/administracion/usuarios/page.tsx`
  - Mostrar username en lugar de email
  - Crear usuarios sin campo email

- [ ] **5.2** Actualizar componentes que muestren email
  - Header con info de usuario
  - Listados de usuarios en proyectos
  - Asignaciones de tareas/riesgos

### Fase 6: Scripts y Configuración

- [ ] **6.1** Crear nuevo seed `scripts/seed.ts`
  - Solo usuario `i+d` con password `Sintecrom` hasheada
  - Rol: `DIRECTOR_PROYECTOS`

- [ ] **6.2** Actualizar `package.json`
  - Eliminar scripts de Prisma
  - Agregar scripts para SQL
  ```json
  {
    "scripts": {
      "db:init": "psql $DATABASE_URL -f scripts/init.sql",
      "db:seed": "tsx scripts/seed.ts"
    }
  }
  ```

- [ ] **6.3** Actualizar `Dockerfile`
  - Eliminar `prisma generate`
  - Actualizar proceso de build

- [ ] **6.4** Actualizar `docker-compose.yml`
  - Agregar volumen para script init
  - Configurar inicialización automática

---

## Archivos a Modificar, Crear o Eliminar

### Eliminar (7 archivos/directorios)

| Archivo | Razón |
|---------|-------|
| `prisma/schema.prisma` | Reemplazado por SQL directo |
| `prisma/migrations/` | Ya no se usa Prisma migrate |
| `prisma/seed.ts` | Reemplazado por `scripts/seed.ts` |
| `lib/prisma.ts` | Reemplazado por `lib/db.ts` |

### Crear (12+ archivos)

| Archivo | Descripción |
|---------|-------------|
| `lib/db.ts` | Cliente pg con pool de conexiones |
| `lib/queries/usuarios.ts` | Queries SQL para usuarios |
| `lib/queries/proyectos.ts` | Queries SQL para proyectos |
| `lib/queries/tareas.ts` | Queries SQL para EDT |
| `lib/queries/riesgos.ts` | Queries SQL para riesgos |
| `lib/queries/fases.ts` | Queries SQL para fases/checks |
| `lib/queries/notificaciones.ts` | Queries SQL para notificaciones |
| `lib/queries/registros.ts` | Queries SQL para registros |
| `scripts/init.sql` | DDL completo de la BD |
| `scripts/seed.ts` | Seed con usuario i+d |
| `scripts/migrate-roles.sql` | Migración de roles existentes |

### Modificar (20+ archivos)

| Archivo | Cambios |
|---------|---------|
| `package.json` | Dependencias y scripts |
| `lib/auth.ts` | Login por username, queries SQL |
| `types/index.ts` | Nuevos roles, username |
| `app/(auth)/login/page.tsx` | Campo username |
| `app/api/usuarios/route.ts` | SQL directo, password Sintecrom |
| `app/api/usuarios/[id]/route.ts` | SQL directo |
| `app/api/proyectos/route.ts` | SQL directo |
| `app/api/proyectos/[id]/route.ts` | SQL directo |
| `app/api/proyectos/[id]/usuarios/route.ts` | SQL directo |
| `app/api/proyectos/[id]/usuarios/[usuarioId]/route.ts` | SQL directo |
| `app/api/proyectos/[id]/tareas/route.ts` | SQL directo |
| `app/api/proyectos/[id]/riesgos/route.ts` | SQL directo |
| `app/api/tareas/[id]/route.ts` | SQL directo |
| `app/api/riesgos/[id]/route.ts` | SQL directo |
| `app/api/checks/[id]/route.ts` | SQL directo |
| `app/api/notificaciones/*.ts` | SQL directo (4 archivos) |
| `app/(dashboard)/page.tsx` | SQL directo |
| `app/(dashboard)/administracion/usuarios/page.tsx` | Username UI |
| `Dockerfile` | Eliminar prisma generate |
| `docker-compose.yml` | Init script |

---

## Riesgos Identificados y Mitigación

| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|--------------|---------|------------|
| Pérdida de datos en migración de roles | Media | Alto | Script de migración con backup previo, mapeo explícito de roles |
| Queries SQL con errores | Media | Medio | Tests manuales exhaustivos por endpoint |
| Usuarios existentes sin username | Alta | Alto | Script de migración que convierta email a username |
| Inyección SQL | Baja | Crítico | Usar queries parametrizadas ($1, $2) siempre |
| Pool de conexiones agotado | Baja | Alto | Configurar límites adecuados, logging de conexiones |

### Plan de Migración de Datos Existentes

```sql
-- Migrar usuarios existentes (email → username)
UPDATE "Usuario" 
SET username = SPLIT_PART(email, '@', 1)
WHERE username IS NULL;

-- Migrar roles
UPDATE "Usuario" SET rol = 'DIRECTOR_PROYECTOS' WHERE rol = 'DIRECTOR_PMO';
UPDATE "Usuario" SET rol = 'TEAM_LEADER' WHERE rol = 'PROJECT_MANAGER';
-- MIEMBRO_EQUIPO y STAKEHOLDER se mantienen igual
```

---

## Plan de Pruebas y Validación

### Tests Manuales Requeridos

1. **Autenticación**
   - [ ] Login con usuario `i+d` / `Sintecrom`
   - [ ] Login fallido con credenciales incorrectas
   - [ ] Sesión persiste al refrescar
   - [ ] Logout funciona correctamente

2. **Gestión de Usuarios**
   - [ ] Crear usuario nuevo (password = Sintecrom automático)
   - [ ] Editar usuario existente
   - [ ] Desactivar usuario
   - [ ] Login con usuario recién creado

3. **Proyectos**
   - [ ] Crear proyecto nuevo
   - [ ] Ver proyecto existente (el que ya está cargado)
   - [ ] Asignar usuarios a proyecto
   - [ ] Ver fases SGP con checklists

4. **EDT y Tareas**
   - [ ] Crear tareas
   - [ ] Estructura jerárquica funciona
   - [ ] Asignar responsables

5. **Riesgos**
   - [ ] CRUD completo de riesgos
   - [ ] Matriz de severidad

6. **Notificaciones**
   - [ ] Se muestran correctamente
   - [ ] Marcar como leídas

---

## Fases de Implementación / Roadmap

```
Semana 1: Preparación
├── Día 1-2: Fase 1 (Dependencias) + Fase 2.1-2.2 (DB client + Init SQL)
├── Día 3-4: Fase 2.3 (Módulos de queries)
└── Día 5: Fase 3 (Autenticación)

Semana 2: Migración Core
├── Día 1-2: Fase 4.1-4.2 (APIs usuarios y proyectos)
├── Día 3: Fase 4.3-4.4 (APIs restantes)
├── Día 4: Fase 5 (UI updates)
└── Día 5: Fase 6 (Scripts, Docker)

Semana 3: Validación
├── Día 1-2: Testing completo
├── Día 3: Migración de datos existentes
├── Día 4: Fixes y ajustes
└── Día 5: Deploy y verificación final
```

---

## Criterios de Éxito

| Criterio | Métrica |
|----------|---------|
| Prisma eliminado | 0 referencias a `@prisma` en código |
| Login funcional | Usuario `i+d` puede autenticarse |
| Roles actualizados | 4 nuevos roles operativos |
| Datos preservados | Proyecto existente accesible post-migración |
| Password por defecto | Nuevos usuarios se crean con `Sintecrom` |
| Sin regresiones | Todas las funcionalidades actuales operativas |

---

## Notas Adicionales

### Usuario Inicial Post-Migración

```
Username: i+d
Password: Sintecrom
Rol: Director de Proyectos (DIRECTOR_PROYECTOS)
Activo: true
```

### Comando de Inicialización Completa

```bash
# Desarrollo
npm run db:init && npm run db:seed

# Docker (automático al iniciar)
docker-compose up -d
```

---

*Documento generado: 2026-04-13*
*CTO: Claude*
