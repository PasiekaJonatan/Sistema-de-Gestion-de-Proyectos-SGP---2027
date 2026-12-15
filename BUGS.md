# Reporte de Auditoría de Errores — Sistema de Gestión de Proyectos PMI

**Fecha:** 2026-04-06  
**Auditor:** CTO Bug Inspector  
**Versión del Sistema:** 1.0

---

## Resumen Ejecutivo

| Severidad | Total | Resueltos | Pendientes |
|-----------|-------|-----------|------------|
| Critico   | 3     | 2         | 1          |
| Alto      | 4     | 3         | 1          |
| Medio     | 4     | 2         | 2          |
| Bajo      | 4     | 1         | 3          |
| **Total** | **15**| **8**     | **7**      |

**Estado General:** Se resolvieron las vulnerabilidades de autorización críticas en los endpoints de API. Quedan pendientes: 1 issue de configuración (NODE_TLS en Dockerfile), 1 de seguridad (NEXTAUTH_SECRET), y 5 issues menores de calidad.

---

## Proyecto Analizado

**Nombre:** Sistema de Gestión de Proyectos PMI  
**Propósito:** Sistema web para gestión de proyectos basado en metodología PMI con EDT, gestión de riesgos y KPIs.

**Stack Tecnológico:**
- Next.js 14 (App Router) + TypeScript
- PostgreSQL + Prisma ORM
- NextAuth.js (autenticación con credentials)
- Tailwind CSS + Shadcn/UI
- Docker + Docker Compose

---

## Errores Conocidos del Historial (Resueltos)

| ID | Error | Estado | Archivo |
|----|-------|--------|---------|
| HIST-001 | Alpine libc6-compat incompatible | RESUELTO | Dockerfile |
| HIST-002 | npm ci requiere package-lock.json | RESUELTO | Dockerfile |
| HIST-003 | SSL SELF_SIGNED_CERT_IN_CHAIN | RESUELTO | Dockerfile |
| HIST-004 | Prisma SSL error | RESUELTO | Dockerfile |
| HIST-005 | Type error RolSistema string vs enum | RESUELTO | usuarios/page.tsx:208 |
| HIST-006 | Type error EstadoTarea string vs enum | RESUELTO | edt/page.tsx:160 |

---

## Errores Nuevos Encontrados

### Critico

#### ERR-001: Falta validación de acceso al proyecto en API de tareas

| Campo | Valor |
|-------|-------|
| **Tipo** | Seguridad |
| **Severidad** | Critico |
| **Archivo** | `app/api/proyectos/[id]/tareas/route.ts` |
| **Línea** | 54-147 |
| **Estado** | RESUELTO |

**Descripción:** El endpoint POST para crear tareas solo verifica que el usuario esté autenticado, pero no valida que tenga acceso al proyecto. Cualquier usuario autenticado puede crear tareas en cualquier proyecto.

**Reproducción:** Usuario con rol STAKEHOLDER puede hacer POST a `/api/proyectos/{cualquier-id}/tareas` y crear tareas en proyectos donde no es miembro.

**Fix sugerido:**
```typescript
// Agregar después de la validación de sesión
const proyecto = await prisma.proyecto.findUnique({
  where: { id: proyectoId },
  include: { usuarios: true }
})

const hasAccess = proyecto?.creadorId === session.user.id ||
  proyecto?.usuarios.some(u => u.usuarioId === session.user.id) ||
  session.user.rol === 'DIRECTOR_PMO'

if (!hasAccess) {
  return NextResponse.json({ error: 'Sin acceso' }, { status: 403 })
}
```

---

#### ERR-002: Falta validación de acceso al proyecto en API de riesgos

| Campo | Valor |
|-------|-------|
| **Tipo** | Seguridad |
| **Severidad** | Critico |
| **Archivo** | `app/api/proyectos/[id]/riesgos/route.ts` |
| **Línea** | 52-149 |
| **Estado** | RESUELTO |

**Descripción:** Mismo problema que ERR-001. El endpoint POST para crear riesgos no valida acceso al proyecto.

---

#### ERR-003: NODE_TLS_REJECT_UNAUTHORIZED=0 en producción

| Campo | Valor |
|-------|-------|
| **Tipo** | Seguridad / Config |
| **Severidad** | Critico |
| **Archivo** | `Dockerfile` |
| **Línea** | 8, 15 |
| **Estado** | Nuevo |

**Descripción:** La variable `NODE_TLS_REJECT_UNAUTHORIZED=0` deshabilita la validación de certificados SSL. Esto es aceptable durante el build en entornos corporativos con proxy SSL, pero la imagen de producción (`runner`) hereda este setting de forma implícita si se usa en runtime.

**Reproducción:** Al desplegar en producción, las conexiones HTTPS a servicios externos no validarán certificados, permitiendo ataques MITM.

**Fix sugerido:** Asegurarse de que la variable NO esté seteada en la etapa `runner`, o setearla explícitamente a `1` en producción.

---

### Alto

#### ERR-004: Falta control de permisos en PATCH/DELETE de tareas

| Campo | Valor |
|-------|-------|
| **Tipo** | Seguridad |
| **Severidad** | Alto |
| **Archivo** | `app/api/tareas/[id]/route.ts` |
| **Línea** | 82-198 |
| **Estado** | RESUELTO |

**Descripción:** Los endpoints PATCH y DELETE de tareas no verifican que el usuario tenga permisos para modificar/eliminar. Cualquier usuario autenticado puede modificar cualquier tarea.

---

#### ERR-005: Falta control de permisos en DELETE de riesgos

| Campo | Valor |
|-------|-------|
| **Tipo** | Seguridad |
| **Severidad** | Alto |
| **Archivo** | `app/api/riesgos/[id]/route.ts` |
| **Línea** | 138-163 |
| **Estado** | RESUELTO |

**Descripción:** El endpoint DELETE de riesgos no verifica permisos. Cualquier usuario autenticado puede eliminar riesgos de cualquier proyecto.

---

#### ERR-006: Falta control de permisos en PATCH de check items

| Campo | Valor |
|-------|-------|
| **Tipo** | Seguridad |
| **Severidad** | Alto |
| **Archivo** | `app/api/checks/[id]/route.ts` |
| **Línea** | 7-39 |
| **Estado** | RESUELTO |

**Descripción:** El endpoint PATCH para marcar/desmarcar check items de fases no verifica que el usuario sea miembro del proyecto.

---

#### ERR-007: NEXTAUTH_SECRET débil en .env

| Campo | Valor |
|-------|-------|
| **Tipo** | Seguridad / Config |
| **Severidad** | Alto |
| **Archivo** | `.env` |
| **Línea** | 6 |
| **Estado** | Nuevo |

**Descripción:** El archivo `.env` contiene un secreto placeholder: `"cambia-este-secreto-en-produccion-genera-uno-con-openssl"`. Si se despliega sin cambiar, las sesiones JWT serían predecibles.

**Nota:** Está documentado en README pero permanece como riesgo si se omite el paso.

---

### Medio

#### ERR-008: Enlace a página inexistente en Sidebar

| Campo | Valor |
|-------|-------|
| **Tipo** | Lógica |
| **Severidad** | Medio |
| **Archivo** | `components/layout/sidebar.tsx` |
| **Línea** | 47 |
| **Estado** | RESUELTO |

**Descripción:** El sidebar incluye un enlace a `/administracion/configuracion` pero esa página no existe, causando error 404.

**Fix sugerido:** Crear la página o remover el enlace temporalmente.

---

#### ERR-009: Potencial null pointer en Dashboard

| Campo | Valor |
|-------|-------|
| **Tipo** | Runtime |
| **Severidad** | Medio |
| **Archivo** | `app/(dashboard)/page.tsx` |
| **Línea** | 88 |
| **Estado** | RESUELTO |

**Descripción:** `session.user.name?.split(' ')[0]` - si `name` es `null` o `undefined`, mostrará "undefined" en la UI.

**Fix sugerido:**
```typescript
{session.user.name?.split(' ')[0] || 'Usuario'}
```

---

#### ERR-010: Falta validación de formato de fechas en APIs

| Campo | Valor |
|-------|-------|
| **Tipo** | Runtime |
| **Severidad** | Medio |
| **Archivos** | Múltiples rutas API |
| **Estado** | Nuevo |

**Descripción:** Los endpoints usan `new Date(data.fechaInicio)` sin validar que el string sea una fecha válida. Un string malformado crea un `Invalid Date` que puede causar comportamientos inesperados.

**Fix sugerido:** Agregar validación con Zod: `.refine(val => !isNaN(Date.parse(val)))` o usar `z.coerce.date()`.

---

#### ERR-011: useEffect con dependencias vacías puede causar closures stale

| Campo | Valor |
|-------|-------|
| **Tipo** | Lógica |
| **Severidad** | Medio |
| **Archivos** | Múltiples páginas client |
| **Estado** | Nuevo |

**Descripción:** Patrones como `useEffect(() => { fetchData() }, [])` sin incluir `toast` en dependencias podrían causar closures stale del toast.

**Ejemplo:** `app/(dashboard)/proyectos/page.tsx:100-102`

---

### Bajo

#### ERR-012: Función `generarCodigoEDT` no utilizada

| Campo | Valor |
|-------|-------|
| **Tipo** | Deuda técnica |
| **Severidad** | Bajo |
| **Archivo** | `lib/utils.ts` |
| **Línea** | 78-83 |
| **Estado** | Nuevo |

**Descripción:** La función está definida pero la lógica de generación de códigos está duplicada en `app/api/proyectos/[id]/tareas/route.ts:106`.

---

#### ERR-013: Literales string en lugar de constantes enum

| Campo | Valor |
|-------|-------|
| **Tipo** | Consistencia de tipos |
| **Severidad** | Bajo |
| **Archivo** | `app/(dashboard)/proyectos/[id]/riesgos/page.tsx` |
| **Línea** | 163-170 |
| **Estado** | RESUELTO |

**Descripción:** `openCreateDialog` usa strings literales `'MEDIA'`, `'MEDIO'`, `'IDENTIFICADO'` en lugar de `Probabilidad.MEDIA`, `Impacto.MEDIO`, `EstadoRiesgo.IDENTIFICADO`.

---

#### ERR-014: Sin estado de loading en operaciones Delete

| Campo | Valor |
|-------|-------|
| **Tipo** | UX |
| **Severidad** | Bajo |
| **Archivos** | Múltiples páginas |
| **Estado** | Nuevo |

**Descripción:** Los botones de eliminar no muestran estado de carga mientras la operación está en progreso, permitiendo clicks múltiples.

---

#### ERR-015: fetchUsuarios no maneja error de permisos

| Campo | Valor |
|-------|-------|
| **Tipo** | Lógica |
| **Severidad** | Bajo |
| **Archivos** | `edt/page.tsx`, `riesgos/page.tsx` |
| **Estado** | Nuevo |

**Descripción:** Las páginas EDT y Riesgos llaman a `/api/usuarios` para cargar el dropdown de responsables. Si el usuario es MIEMBRO_EQUIPO (sin permiso para listar usuarios), el fetch falla silenciosamente y el dropdown queda vacío.

---

## Mapa de Riesgo

| Módulo/Archivo | Errores |
|----------------|---------|
| `app/api/proyectos/[id]/tareas/route.ts` | 1 Critico |
| `app/api/proyectos/[id]/riesgos/route.ts` | 1 Critico |
| `app/api/tareas/[id]/route.ts` | 1 Alto |
| `app/api/riesgos/[id]/route.ts` | 1 Alto |
| `app/api/checks/[id]/route.ts` | 1 Alto |
| `Dockerfile` | 1 Critico |
| `.env` | 1 Alto |
| `components/layout/sidebar.tsx` | 1 Medio |
| `app/(dashboard)/page.tsx` | 1 Medio |

**Concentración:** La mayor densidad de errores está en la **capa de API** (7 de 15 errores), específicamente en validaciones de autorización.

---

## Plan de Acción Priorizado

### Fase 1 — Críticos y de Seguridad (inmediato)

1. **ERR-001, ERR-002, ERR-004, ERR-005, ERR-006:** Implementar middleware o helper de validación de acceso a proyecto que se reutilice en todos los endpoints.
2. **ERR-003:** Revisar Dockerfile para que la etapa `runner` no herede `NODE_TLS_REJECT_UNAUTHORIZED=0`.
3. **ERR-007:** Agregar validación al inicio de la app que falle si `NEXTAUTH_SECRET` tiene el valor placeholder.

### Fase 2 — Funcionalidad (corto plazo)

4. **ERR-008:** Crear página `/administracion/configuracion` o eliminar enlace.
5. **ERR-009:** Agregar fallback para nombre de usuario.
6. **ERR-010:** Agregar validación de fechas en schemas Zod.

### Fase 3 — Calidad de Código (mediano plazo)

7. **ERR-011 a ERR-015:** Refactoring menor para mejorar consistencia y UX.

---

## Quick Wins

| ID | Esfuerzo | Impacto | Descripción |
|----|----------|---------|-------------|
| ERR-009 | 1 min | Medio | Agregar `\|\| 'Usuario'` fallback |
| ERR-008 | 2 min | Medio | Comentar enlace inexistente en sidebar |
| ERR-013 | 5 min | Bajo | Cambiar strings a constantes enum |

---

## Errores que Requieren Decisión de Arquitectura

| ID | Decisión Requerida |
|----|-------------------|
| ERR-001 a ERR-006 | Definir estrategia de autorización: middleware centralizado vs. verificación por endpoint. Recomiendo crear un helper `checkProjectAccess(projectId, userId, minRole?)` reutilizable. |
| ERR-003 | Decidir si usar multi-stage build con certificados CA corporativos o confiar en la red interna de Docker. |

---

## Conclusión

El sistema está funcionalmente completo pero requiere **atención inmediata en la capa de autorización**. Los 6 errores de seguridad (ERR-001 a ERR-006) representan el mayor riesgo y deberían abordarse antes de cualquier despliegue a producción.

El resto de errores son menores y no bloquean el uso del sistema en desarrollo.
