# SGP 2027 — Plan 1: Cimientos (repo, tests, permisos, auditoría, navegación) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dejar el SGP versionado en GitHub, con tests, un helper único de permisos, auditoría automática e inmutable, y la navegación nueva: barra de íconos más un menú de proyecto agrupado por las fases del PMBOK. Sobre esto se construyen los planes 2 a 6.

**Architecture:** La auditoría es una extensión `$extends` del cliente Prisma. Intercepta create/update/upsert/delete de los modelos auditados, calcula el diff con una función pura y escribe `Auditoria` con el cliente base. El usuario de cada operación llega por `AsyncLocalStorage`, que fija un envoltorio común de rutas API (`rutaAuditada`). Los permisos se calculan con una función pura (`puede`) sobre un rol efectivo derivado del rol de sistema y del rol en el proyecto. La navegación pasa a un layout de proyecto (`proyectos/[id]/layout.tsx`) con menú lateral propio; las pestañas de la página actual pasan a ser rutas.

**Tech Stack:** Next.js 14.2 App Router, React 18, TypeScript 5, Prisma 5.14, PostgreSQL (`db-center`), NextAuth 4 (JWT), Tailwind + shadcn/ui, lucide-react, Vitest (nuevo).

**Spec:** `docs/superpowers/specs/2026-12-07-sgp-espacios-proyecto-design.md` (§5, §7.1, §7.8, §7.9, §8.2, §8.7, §9 etapas 0–2).

**Planes siguientes (no incluidos aquí):** 2 Acta de constitución + Registro de actas · 3 Archivos + Seguimiento · 4 Correos EML · 5 Calendario + eventos + alertas · 6 Acta de cierre + Informes JSON/MD.

**Directorio de trabajo:** `C:\Users\jpasieka\Desktop\contenedores\SGP-2027\Sistema-Gestion-de-Proyectos V.0` (todas las rutas son relativas a él).

## Global Constraints

- Interfaz y datos en español (Argentina). Mensajes de error de API como los actuales: `{ error: '...' }`.
- Remoto: `https://github.com/PasiekaJonatan/Sistema-de-Gestion-de-Proyectos-SGP---2027.git`. `main` = estado inicial importado; el trabajo de este plan va en la rama `plan-1-cimientos`.
- Nunca versionar: `.env`, `data/` (volumen de Postgres), `.next/`, `.vs/`, `.superpowers/`, `node_modules/`, `tsconfig.tsbuildinfo`.
- Migraciones: se **generan sin base** con `npx prisma migrate diff --from-schema-datamodel <viejo> --to-schema-datamodel prisma/schema.prisma --script` y se guardan en `prisma/migrations/<timestamp>_<nombre>/migration.sql`. Se aplican con `npx prisma migrate deploy`; nunca `migrate dev` ni `db push` contra `db-center`.
- `Auditoria` no tiene ninguna FK; guarda `proyectoId`, `usuarioId` y `usuarioNombre` como datos planos.
- Sin API de edición ni de borrado de `Auditoria`.
- Los proyectos no se borran físicamente: `DELETE /api/proyectos/[id]` pasa a `estado = CANCELADO`.
- Proyecto `COMPLETADO` = solo lectura para todas las acciones de escritura (solo `proyecto.reabrir` sigue permitido, para Director).
- Severidad de riesgo “alta” = `severidad >= 10` (umbral existente en `lib/utils.ts`).
- Verificación de cada tarea con UI: `npx tsc --noEmit` y `npm run lint` sin errores nuevos; `npm test` en verde.

## Review Focus

1. **Operación sin sesión** (seed, scripts, `edt-progress` llamado fuera de una ruta): la escritura no falla y la auditoría queda con `usuarioId = null`, `usuarioNombre = 'sistema'`. → test en Task 4.
2. **Campos que no se comparan bien** (`Decimal`, `Date`, `null` contra `undefined`, `updatedAt`): un update que no cambia nada visible no genera una fila; `updatedAt` y `createdAt` nunca aparecen en el diff. → tests en Task 3.
3. **Datos sensibles**: el diff de `Usuario` no debe contener `password` (ni el hash). → test en Task 3.
4. **Usuario que no es miembro** y entra por URL directa a `/proyectos/<id>/...`: recibe 404 o 403 en layout y API, no datos. → test de `puede` en Task 2 y paso de verificación en Task 6.
5. **Tarea que vuelve atrás** (COMPLETADA → EN_PROGRESO): `fechaFinReal` vuelve a `null` y se registra MODIFICAR; `fechaInicioReal` no se pisa si ya estaba. → test en Task 3.

---

### Task 1: Repositorio y base de tests

**Files:**
- Modify: `.gitignore`
- Modify: `package.json` (scripts `test`, `test:watch`; devDeps `vitest`, `vite-tsconfig-paths`)
- Create: `vitest.config.ts`
- Create: `tests/smoke.test.ts`

**Interfaces:**
- Produces: `npm test` (= `vitest run`); alias `@/` resuelto en tests.

- [ ] **Step 1: Agregar al `.gitignore`**: `data/`, `.vs/`, `.superpowers/`. Confirmar que `.env` ya está.
- [ ] **Step 2: `git init -b main`**, `git add -A`, verificar con `git status --short | grep -E "\.env$|^.. data/|\.next/"` que **no sale nada**. Commit `chore: importa SGP V.0 tal como estaba` (incluye `docs/superpowers/`).
- [ ] **Step 3: Remoto y push de main**: `git remote add origin https://github.com/PasiekaJonatan/Sistema-de-Gestion-de-Proyectos-SGP---2027.git`, `git push -u origin main`. Esperado: push OK (repo remoto vacío). Si el remoto tiene commits, detenerse y avisar.
- [ ] **Step 4: `git switch -c plan-1-cimientos`**.
- [ ] **Step 5: Instalar** `npm i -D vitest@^2 vite-tsconfig-paths@^5`; `vitest.config.ts` con `plugins: [tsconfigPaths()]`, `test: { environment: 'node', include: ['tests/**/*.test.ts'] }`. Scripts `"test": "vitest run"`, `"test:watch": "vitest"`.
- [ ] **Step 6: Smoke test**: `tests/smoke.test.ts` importa `cn` de `@/lib/utils` y verifica `cn('a', false && 'b', 'c') === 'a c'`.
- [ ] **Step 7: Correr** `npm test`. Esperado: 1 passed.
- [ ] **Step 8: Agregar `tests/` y `vitest.config.ts` a `.dockerignore`.** Commit `chore: vitest y gitignore`.

---

### Task 2: Helper de permisos (puro + acceso a datos)

**Files:**
- Create: `lib/permisos.ts` (puro)
- Create: `lib/permisos-db.ts` (consulta Prisma)
- Test: `tests/permisos.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // lib/permisos.ts
  export type RolEfectivo = 'DIRECTOR' | 'GESTOR' | 'INTEGRANTE' | 'LECTOR'
  export type Accion =
    | 'proyecto.ver' | 'proyecto.editar' | 'proyecto.reabrir'
    | 'acta.editar' | 'acta.firmar'
    | 'edt.editar' | 'riesgo.editar' | 'acuerdo.convertir' | 'seguimiento.editar'
    | 'auditoria.ver'
  export function rolEfectivo(rolSistema: RolSistema, rolProyecto: RolProyecto | null): RolEfectivo | null
  export function puede(accion: Accion, ctx: { rol: RolEfectivo | null; proyectoCerrado: boolean }): boolean
  // lib/permisos-db.ts
  export type ContextoProyecto = { existe: boolean; rol: RolEfectivo | null; proyectoCerrado: boolean; estado: EstadoProyecto | null }
  export async function contextoProyecto(usuario: { id: string; rol: RolSistema }, proyectoId: string): Promise<ContextoProyecto>
  export async function proyectosVisibles(usuario: { id: string; rol: RolSistema }): Promise<'todos' | string[]>
  ```

- [ ] **Step 1: Tests de `rolEfectivo`**:
  - `DIRECTOR_PROYECTOS` con cualquier rol, incluido `null`, da `'DIRECTOR'`.
  - `MANAGER` y `TEAM_LEADER` dan `'GESTOR'`.
  - `INTEGRANTE` y `MIEMBRO` dan `'INTEGRANTE'`.
  - `SPONSOR`, `STAKEHOLDER` y `OBSERVADOR` dan `'LECTOR'`.
  - Un rol de sistema que no es Director, sin rol en el proyecto, da `null`.
- [ ] **Step 2: Tests de `puede`** según la tabla del spec §7.9, con `proyectoCerrado = false`. Los casos “ver” solo habilitan `proyecto.ver`:
  ```ts
  const esperado = {
    'proyecto.ver':       { DIRECTOR: true,  GESTOR: true,  INTEGRANTE: true,  LECTOR: true },
    'proyecto.editar':    { DIRECTOR: true,  GESTOR: true,  INTEGRANTE: false, LECTOR: false },
    'acta.editar':        { DIRECTOR: true,  GESTOR: true,  INTEGRANTE: false, LECTOR: false },
    'acta.firmar':        { DIRECTOR: true,  GESTOR: true,  INTEGRANTE: false, LECTOR: false },
    'edt.editar':         { DIRECTOR: true,  GESTOR: true,  INTEGRANTE: true,  LECTOR: false },
    'riesgo.editar':      { DIRECTOR: true,  GESTOR: true,  INTEGRANTE: true,  LECTOR: false },
    'acuerdo.convertir':  { DIRECTOR: true,  GESTOR: true,  INTEGRANTE: true,  LECTOR: false },
    'seguimiento.editar': { DIRECTOR: true,  GESTOR: true,  INTEGRANTE: true,  LECTOR: false },
    'auditoria.ver':      { DIRECTOR: true,  GESTOR: true,  INTEGRANTE: true,  LECTOR: false },
    'proyecto.reabrir':   { DIRECTOR: false, GESTOR: false, INTEGRANTE: false, LECTOR: false }, // abierto: nada que reabrir
  }
  ```
  Además:
  - Con `rol: null`, todas las acciones dan `false`.
  - Con `proyectoCerrado: true`:
    - las acciones de escritura (`*.editar`, `acta.firmar`, `acuerdo.convertir`) dan `false` para **todos**, Director incluido;
    - `proyecto.ver` y `auditoria.ver` mantienen lo de la tabla;
    - `proyecto.reabrir` da `true` solo para `DIRECTOR`.
- [ ] **Step 3: Correr** `npx vitest run tests/permisos.test.ts`. Esperado: FAIL (módulo inexistente).
- [ ] **Step 4: Implementar `lib/permisos.ts`** como tabla constante `Record<Accion, RolEfectivo[]>` más la regla de cierre. Importar los enums desde `@prisma/client`.
- [ ] **Step 5: Implementar `lib/permisos-db.ts`**:
  - `contextoProyecto` hace un `findUnique` del proyecto con `usuarios: { where: { usuarioId } }`. Si no existe, devuelve `{ existe:false, rol:null, proyectoCerrado:false, estado:null }`. `proyectoCerrado = estado === 'COMPLETADO'`.
  - `proyectosVisibles` devuelve `'todos'` para Director; para el resto, los ids de `ProyectoUsuario` del usuario.
- [ ] **Step 6: Correr** `npm test`. Esperado: PASS.
- [ ] **Step 7: Commit** `feat: helper unico de permisos por proyecto`.

---

### Task 3: Modelo de auditoría, fechas reales y funciones puras

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261207000000_auditoria_codigo_fechas_reales/migration.sql`
- Create: `lib/auditoria/diff.ts`
- Test: `tests/auditoria-diff.test.ts`

**Interfaces:**
- Produces:
  ```prisma
  enum AccionAuditoria { CREAR MODIFICAR ELIMINAR INICIAR CERRAR APROBAR SUBIR REABRIR }
  model Auditoria {
    id            String          @id @default(cuid())
    fecha         DateTime        @default(now())
    usuarioId     String?
    usuarioNombre String
    proyectoId    String?
    entidad       String          // nombre del modelo Prisma, p.ej. "TareaEDT"
    entidadId     String
    accion        AccionAuditoria
    descripcion   String?         // p.ej. "1.2 Relevamiento"
    cambios       Json            // CambioCampo[]
    @@index([proyectoId, fecha])
    @@index([entidad, entidadId])
    @@index([fecha])
  }
  // Proyecto: + codigo String? @unique  + color String?
  // TareaEDT: + fechaInicioReal DateTime?  + fechaFinReal DateTime?
  ```
  ```ts
  // lib/auditoria/diff.ts
  export type CambioCampo = { campo: string; antes: unknown; despues: unknown }
  export const CAMPOS_IGNORADOS: string[]            // ['createdAt','updatedAt']
  export const CAMPOS_SENSIBLES: Record<string, string[]> // { Usuario: ['password'] }
  export function normalizarValor(v: unknown): unknown   // Decimal→string, Date→ISO, undefined→null
  export function calcularCambios(entidad: string, antes: Record<string, unknown> | null, despues: Record<string, unknown> | null): CambioCampo[]
  export function clasificarAccion(entidad: string, operacion: 'create' | 'update' | 'delete', cambios: CambioCampo[]): AccionAuditoria
  export function fechasRealesPorTransicion(antes: { estado: string; fechaInicioReal: Date | null; fechaFinReal: Date | null }, estadoNuevo: string | undefined, ahora: Date): { fechaInicioReal?: Date | null; fechaFinReal?: Date | null }
  export function descripcionEntidad(entidad: string, fila: Record<string, unknown>): string | null
  ```

- [ ] **Step 1: Tests de `calcularCambios`**:
  - `create` (antes `null`) lista todos los campos con `antes: null`, sin `createdAt` ni `updatedAt`.
  - `delete` (después `null`) lista todos con `despues: null`.
  - `update` que solo cambia `updatedAt` da `[]`.
  - Un `Decimal('100.00')` contra `'100'` sin cambio real da `[]` (normalizar con `new Prisma.Decimal(x).toString()`).
  - Dos `Date` con el mismo instante dan `[]`.
  - Para `Usuario`, `password` no aparece nunca, ni en create ni en update.
  - Un cambio de `estado` `PENDIENTE` → `EN_PROGRESO` da `[{campo:'estado', antes:'PENDIENTE', despues:'EN_PROGRESO'}]`.
- [ ] **Step 2: Tests de `clasificarAccion`**:
  - `create` da `CREAR`; `delete` da `ELIMINAR`.
  - En `TareaEDT`, un update con `estado`→`EN_PROGRESO` da `INICIAR` y con `estado`→`COMPLETADA` da `CERRAR`.
  - En `Proyecto`, un update con `estado` `COMPLETADO`→otro da `REABRIR`.
  - Cualquier otro update da `MODIFICAR`.
- [ ] **Step 3: Tests de `fechasRealesPorTransicion`** con `ahora = new Date('2026-12-07T12:00:00Z')`:
  - PENDIENTE→EN_PROGRESO sin inicio real da `{ fechaInicioReal: ahora }`.
  - EN_PROGRESO→COMPLETADA da `{ fechaFinReal: ahora }`, y también `fechaInicioReal: ahora` si era `null`.
  - COMPLETADA→EN_PROGRESO da `{ fechaFinReal: null }` y no toca un `fechaInicioReal` existente.
  - Si el estado no cambia o viene `undefined`, da `{}`.
- [ ] **Step 4: Correr**. Esperado: FAIL.
- [ ] **Step 5: Implementar `lib/auditoria/diff.ts`**. `descripcionEntidad` devuelve:
  - `TareaEDT`: `"<codigo> <nombre>"`
  - `Riesgo`: `"<codigo> <descripcion…60>"`
  - `Proyecto`: `nombre`
  - `Usuario`: `nombre`
  - `CheckItem`: `descripcion`
  - cualquier otro caso: `null`.
- [ ] **Step 6: Correr**. Esperado: PASS.
- [ ] **Step 7: Schema y migración**. Copiar el schema actual a un archivo temporal en el scratchpad y editar `schema.prisma`. Generar el SQL con `npx prisma migrate diff --from-schema-datamodel <tmp> --to-schema-datamodel prisma/schema.prisma --script > prisma/migrations/20261207000000_auditoria_codigo_fechas_reales/migration.sql`. Agregar a mano al final del SQL el trigger de inmutabilidad:
  ```sql
  CREATE OR REPLACE FUNCTION auditoria_inmutable() RETURNS trigger AS $$
  BEGIN RAISE EXCEPTION 'Auditoria es de solo agregado'; END; $$ LANGUAGE plpgsql;
  CREATE TRIGGER auditoria_sin_cambios BEFORE UPDATE OR DELETE ON "Auditoria"
  FOR EACH ROW EXECUTE FUNCTION auditoria_inmutable();
  ```
  Correr `npx prisma validate` y `npx prisma generate`. Esperado: sin errores.
- [ ] **Step 8: Commit** `feat: modelo de auditoria, codigo y color de proyecto, fechas reales de tarea`.

---

### Task 4: Extensión Prisma de auditoría y contexto de usuario

**Files:**
- Create: `lib/auditoria/contexto.ts`
- Create: `lib/auditoria/extension.ts`
- Modify: `lib/prisma.ts`
- Create: `lib/api/ruta-auditada.ts`
- Test: `tests/auditoria-extension.test.ts`

**Interfaces:**
- Consumes: `calcularCambios`, `clasificarAccion`, `fechasRealesPorTransicion`, `descripcionEntidad` (Task 3).
- Produces:
  ```ts
  // contexto.ts
  export type UsuarioAuditoria = { id: string; nombre: string }
  export function conUsuario<T>(u: UsuarioAuditoria, fn: () => Promise<T>): Promise<T>
  export function usuarioActual(): UsuarioAuditoria | null
  // extension.ts
  export const MODELOS_AUDITADOS: readonly string[] // ['Proyecto','ProyectoUsuario','Fase','CheckItem','TareaEDT','Riesgo','Registro','Usuario']
  export type ResolverProyecto = (entidad: string, fila: Record<string, unknown>) => Promise<string | null>
  export function crearExtensionAuditoria(base: PrismaClient, opciones?: { resolverProyecto?: ResolverProyecto; ahora?: () => Date }): ReturnType<typeof Prisma.defineExtension>
  // lib/prisma.ts
  export const prismaBase: PrismaClient
  export const prisma // = prismaBase.$extends(crearExtensionAuditoria(prismaBase))
  // ruta-auditada.ts
  export type UsuarioSesion = { id: string; name: string; rol: RolSistema; username: string }
  export function rutaAuditada<C>(handler: (req: NextRequest, ctx: C, usuario: UsuarioSesion) => Promise<Response>): (req: NextRequest, ctx: C) => Promise<Response>
  ```

- [ ] **Step 1: Tests**, con un `base` falso: un objeto con `findUnique` en memoria por modelo, y `auditoria.create` que acumula en un array. Se arma la función `$allModels` que devuelve la extensión y se la invoca a mano con `{ model, operation, args, query }`:
  - `create` de `TareaEDT` dentro de `conUsuario({id:'u1',nombre:'Ana'}, …)` escribe una `Auditoria` con `accion:'CREAR'`, `usuarioId:'u1'`, `usuarioNombre:'Ana'`, `proyectoId` tomado de la fila y `descripcion:'1.1 Relevamiento'`.
  - `update` de `TareaEDT` con `data:{estado:'EN_PROGRESO'}`: el `args.data` que recibe `query` incluye `fechaInicioReal` = `ahora()`, y la acción es `INICIAR`.
  - `update` sin cambios reales no escribe auditoría.
  - Sin `conUsuario`: se escribe con `usuarioId:null` y `usuarioNombre:'sistema'`.
  - Un modelo no auditado (`Notificacion`) no escribe nada.
  - `delete` lee la fila antes y escribe `ELIMINAR` con los valores anteriores.
  - Si falla la escritura de auditoría, falla la operación: la excepción se propaga. *(Decisión: la auditoría no puede tener huecos.)*
- [ ] **Step 2: Correr**. Esperado: FAIL.
- [ ] **Step 3: Implementar `contexto.ts`** con `AsyncLocalStorage` de `node:async_hooks`.
- [ ] **Step 4: Implementar `extension.ts`** con `Prisma.defineExtension({ query: { $allModels: { create, update, upsert, delete } } })`. Comportamiento:
  - Para `update`, `upsert` y `delete`, leer la fila previa con `base[modelo].findUnique({ where: args.where })`.
  - En `TareaEDT.update`, fusionar en `args.data` el resultado de `fechasRealesPorTransicion`.
  - Ejecutar `query(args)` y escribir con `base.auditoria.create`.
  - El `proyectoId` por defecto se resuelve así:
    - `Proyecto` → `id`;
    - si la fila tiene `proyectoId`, se usa ese;
    - `CheckItem` → `base.fase.findUnique({where:{id:faseId}}).proyectoId`;
    - `Usuario` → `null`.
- [ ] **Step 5: `lib/prisma.ts`**: exportar `prismaBase` (el singleton actual) y `prisma = prismaBase.$extends(crearExtensionAuditoria(prismaBase))`, manteniendo el cacheo en `globalThis` para dev.
- [ ] **Step 6: `rutaAuditada`**:
  - Obtiene `getServerSession(authOptions)`.
  - Sin sesión, responde `NextResponse.json({ error: 'No autorizado' }, { status: 401 })`.
  - Con sesión, ejecuta el handler dentro de `conUsuario({ id, nombre: name })`.
- [ ] **Step 7: Correr** `npm test` y `npx tsc --noEmit`. Esperado: PASS, sin errores de tipos (los usos de `prisma` siguen compilando con el cliente extendido).
- [ ] **Step 8: Commit** `feat: auditoria automatica por extension de prisma`.

---

### Task 5: Rutas API con permisos, auditoría y baja lógica

**Files:**
- Modify (envolver los handlers que escriben con `rutaAuditada` y reemplazar los chequeos ad-hoc por `contextoProyecto` + `puede`):
  - `app/api/proyectos/route.ts` (POST: el creador queda como `MANAGER`, como hoy)
  - `app/api/proyectos/[id]/route.ts` (PATCH: `proyecto.editar`; DELETE → `update estado CANCELADO`, solo Director)
  - `app/api/proyectos/[id]/tareas/route.ts` y `app/api/tareas/[id]/route.ts` (`edt.editar`)
  - `app/api/proyectos/[id]/riesgos/route.ts` y `app/api/riesgos/[id]/route.ts` (`riesgo.editar`)
  - `app/api/proyectos/[id]/usuarios/route.ts` y `.../[usuarioId]/route.ts` (`proyecto.editar`)
  - `app/api/checks/[id]/route.ts` (`proyecto.editar`)
  - `app/api/usuarios/route.ts`, `app/api/usuarios/[id]/route.ts`, `app/api/usuarios/me/password/route.ts` (solo `rutaAuditada`; sus reglas de rol quedan igual)
  - Todos los GET con `[id]` de proyecto: `proyecto.ver`; si `existe === false`, 404.
- Create: `lib/api/respuestas.ts`
- Test: `tests/respuestas.test.ts`

**Interfaces:**
- Consumes: `rutaAuditada`, `contextoProyecto`, `puede` (Tasks 2 y 4).
- Produces:
  ```ts
  export function noEncontrado(msg = 'No encontrado'): NextResponse        // 404
  export function sinPermiso(msg = 'Sin permiso'): NextResponse           // 403
  export function proyectoCerrado(): NextResponse                         // 409 { error: 'El proyecto está cerrado (solo lectura)' }
  export function verificarPermiso(ctx: ContextoProyecto, accion: Accion): NextResponse | null // null = OK; orden: !existe→404, cerrado y acción de escritura→409, !puede→403
  ```

- [ ] **Step 1: Tests de `verificarPermiso`**:
  - `existe:false` da 404.
  - Cerrado con `edt.editar` da 409.
  - Cerrado con `proyecto.ver` da `null`.
  - `LECTOR` con `riesgo.editar` da 403.
  - `INTEGRANTE` con `edt.editar` da `null`.
- [ ] **Step 2: Correr**. Esperado: FAIL. **Step 3:** Implementar. **Step 4:** Correr. Esperado: PASS.
- [ ] **Step 5: Migrar las rutas** de la lista. Cambio de comportamiento intencional, documentado en el commit: el responsable de una tarea que no es miembro del proyecto ya no puede editarla (hoy sí puede, por `isResponsable`).
- [ ] **Step 6: Verificar** `npx tsc --noEmit`, `npm run lint` y `npm test`. Esperado: limpio.
- [ ] **Step 7: Verificación manual** contra la base, con el contenedor o con `npm run dev` y `DATABASE_URL` de `.env`:
  - `npx prisma migrate deploy`.
  - Editar una tarea a EN_PROGRESO y luego consultar `SELECT accion, "usuarioNombre", cambios FROM "Auditoria" ORDER BY fecha DESC LIMIT 3;`. Esperado: una fila `INICIAR` con tu usuario.
  - `UPDATE "Auditoria" SET accion='CREAR';`. Esperado: error “Auditoria es de solo agregado”.
  - “Eliminar” un proyecto de prueba. Esperado: pasa a Cancelados y la fila sigue existiendo.
- [ ] **Step 8: Commit** `feat: rutas con permisos unificados, auditoria y baja logica de proyectos`.

---

### Task 6: Barra de íconos y layout del proyecto con menú PMBOK

**Files:**
- Create: `components/layout/icon-rail.tsx` (reemplaza a `Sidebar` en `app/(dashboard)/layout.tsx`)
- Delete: `components/layout/sidebar.tsx`
- Create: `components/proyecto/menu-proyecto.tsx` (client, resalta la ruta activa)
- Create: `components/proyecto/encabezado-proyecto.tsx`
- Create: `app/(dashboard)/proyectos/[id]/layout.tsx` (server component)
- Create: `components/proyectos/filtro-estado-nav.tsx` (Activos / Pausados / Archivados / Cancelados como segmentos arriba de las 4 listas)
- Modify: `app/(dashboard)/proyectos/page.tsx`, `pausados/page.tsx`, `archivados/page.tsx`, `cancelados/page.tsx` (usar `FiltroEstadoNav`)
- Create: `lib/navegacion.ts`
- Test: `tests/navegacion.test.ts`

**Interfaces:**
- Consumes: `contextoProyecto`, `puede` (Task 2).
- Produces:
  ```ts
  // lib/navegacion.ts
  export type ItemMenu = { titulo: string; ruta: string; disponible: boolean; requiere?: Accion }
  export type GrupoMenu = { grupo: 'Inicio' | 'Planificación' | 'Ejecución' | 'Monitoreo' | 'Cierre' | null; items: ItemMenu[] }
  export function menuProyecto(proyectoId: string): GrupoMenu[]
  export function itemActivo(pathname: string, proyectoId: string): string | null // devuelve la ruta del item activo (prefijo más largo)
  export const ITEMS_RIEL: { titulo: string; ruta: string; icono: string; disponible: boolean; soloDirector?: boolean }[]
  ```
  Menú (spec §7.1). `disponible:false` = se muestra gris con el tooltip “Próximamente”:
  - `null`: Resumen `/proyectos/[id]` ✔
  - Inicio: Acta de constitución `/acta` ✗ · Equipo `/equipo` ✔
  - Planificación: EDT / Tareas `/edt` ✔ · Riesgos `/riesgos` ✔
  - Ejecución: Seguimiento `/seguimiento` ✗ · Correos `/correos` ✗ · Archivos `/archivos` ✗
  - Monitoreo: Calendario `/calendario` ✗ · Auditoría `/auditoria` ✔ (requiere `auditoria.ver`) · Informes `/informes` ✔
  - Cierre: Acta de cierre `/cierre` ✗

  Riel:
  - Inicio `/` (Home) ✔
  - Proyectos `/proyectos` (FolderKanban) ✔
  - Calendario `/calendario` (CalendarDays) ✗
  - Registro de actas `/actas` (FileSignature) ✗
  - Auditoría `/auditoria` (ShieldCheck) ✔
  - Administración (Settings) ✔: popover con Usuarios y Configuración IA (solo Director) y Mi perfil.

- [ ] **Step 1: Tests de `navegacion`**:
  - `menuProyecto('p1')` tiene los 6 grupos en orden, con las rutas que empiezan con `/proyectos/p1`.
  - `itemActivo('/proyectos/p1/edt', 'p1')` da `'/proyectos/p1/edt'`.
  - `itemActivo('/proyectos/p1', 'p1')` da `'/proyectos/p1'`.
  - `itemActivo('/proyectos/p1/riesgos/x', 'p1')` da `'/proyectos/p1/riesgos'`.
- [ ] **Step 2: FAIL → implementar `lib/navegacion.ts` → PASS.**
- [ ] **Step 3: `IconRail`**: barra oscura de 56 px de ancho (`bg-slate-900`), íconos lucide con `Tooltip` de shadcn y el activo resaltado. Los items no disponibles van deshabilitados con el tooltip “Próximamente”.
- [ ] **Step 4: Layout de proyecto**:
  - `getServerSession` y `contextoProyecto`. Si `!existe` o `!puede('proyecto.ver')`, llamar a `notFound()`.
  - Grilla `[menú 220px | contenido]`. El encabezado `EncabezadoProyecto` arriba del contenido muestra:
    - `codigo` en una pastilla azul (si es `null`, una pastilla gris “sin código”);
    - el nombre;
    - una pastilla “Sin acta” (gris), hasta que el Plan 2 la reemplace;
    - la fase actual (`faseActual.nombre`);
    - el % de avance, con `avanceEDT` de la Task 7.
  - El menú oculta los items cuyo `requiere` no cumple `puede`.
- [ ] **Step 5: `FiltroEstadoNav`** en las 4 páginas de listas.
- [ ] **Step 6: Verificar** `npx tsc --noEmit`, `npm run lint`, `npm test`, y manualmente en `npm run dev`:
  - el riel aparece en todas las páginas;
  - al entrar a un proyecto aparece el menú agrupado;
  - un usuario no miembro (por ejemplo `equipo@empresa.com`, en un proyecto donde no está) que abre `/proyectos/<id>` recibe 404.
- [ ] **Step 7: Commit** `feat: barra de iconos general y menu de proyecto por fases PMBOK`.

---

### Task 7: Pestañas actuales a rutas y página Resumen

**Files:**
- Create: `lib/proyecto/resumen.ts`
- Test: `tests/resumen.test.ts`
- Modify: `app/(dashboard)/proyectos/[id]/page.tsx`, que pasa a ser **Resumen** con:
  - KPIs;
  - “Próximos 7 días”;
  - “Últimos movimientos”;
  - “Fases SGP”, el checklist actual con su modal de desarrollo, movido tal cual;
  - “Datos del proyecto”, el contenido actual del tab *Información*, con su edición.
- Create: `app/(dashboard)/proyectos/[id]/equipo/page.tsx` (contenido del tab *Equipo*, movido tal cual)
- Create: `app/(dashboard)/proyectos/[id]/informes/page.tsx` (contenido de `reportes/page.tsx` + `ResumenTab` IA)
- Modify: `app/(dashboard)/proyectos/[id]/reportes/page.tsx` → `redirect('/proyectos/[id]/informes')`
- Modify: `app/(dashboard)/proyectos/[id]/edt/page.tsx`, `riesgos/page.tsx` (quitar el botón “volver” y el título duplicado, que ahora vienen del layout)
- Create: `app/api/proyectos/[id]/resumen/route.ts` (GET → `ResumenProyecto`)

**Interfaces:**
- Produces:
  ```ts
  type TareaMin = { id: string; codigo: string; nombre: string; nivel: number; progreso: number; estado: string; fechaInicio: Date | null; fechaFin: Date | null }
  type RiesgoMin = { severidad: number; estado: string }
  export function avanceEDT(tareas: TareaMin[]): number            // promedio redondeado de progreso de nivel 1; 0 si no hay
  export function tareasVencidas(tareas: TareaMin[], hoy: Date): TareaMin[] // fechaFin < inicio del día de hoy y estado ∉ {COMPLETADA, CANCELADA}
  export function riesgosAltos(riesgos: RiesgoMin[]): number        // severidad >= 10 y estado ∉ {RESUELTO, ACEPTADO}
  export type ItemProximo = { tipo: 'inicio' | 'vencimiento'; fecha: Date; tarea: TareaMin }
  export function proximosDias(tareas: TareaMin[], hoy: Date, dias = 7): ItemProximo[] // fechaInicio o fechaFin en [hoy, hoy+dias], ordenado por fecha, excluye COMPLETADA/CANCELADA
  export type ResumenProyecto = { avance: number; vencidas: number; riesgosAltos: number; proximos: ItemProximo[]; movimientos: { fecha: string; usuarioNombre: string; accion: string; entidad: string; descripcion: string | null }[] }
  ```
  `movimientos` = las últimas 10 filas de `Auditoria` del proyecto.

- [ ] **Step 1: Tests** con `hoy = new Date('2026-12-07T10:00:00')`:
  - `avanceEDT` con niveles 1 de 50 y 0, más un nivel 2 de 100, da 25; con `[]` da 0.
  - `tareasVencidas`: `fechaFin` 2026-12-06 EN_PROGRESO está vencida; 2026-12-07 no; COMPLETADA del 01/12 no.
  - `riesgosAltos`: severidad 10 IDENTIFICADO cuenta; 17 RESUELTO no cuenta; 9 no cuenta.
  - `proximosDias`: una tarea con `fechaFin` 2026-12-10 da 1 ítem `vencimiento`; una con inicio el 08/12 y fin el 20/12 da 1 ítem `inicio`; una con fin el 15/12 queda fuera; el resultado sale ordenado por fecha.
- [ ] **Step 2: FAIL → implementar → PASS.**
- [ ] **Step 3: Ruta `resumen`** (`proyecto.ver`) y **página Resumen**. Diseño según la maqueta A:
  - 4 tarjetas KPI. “Acuerdos abiertos” todavía no existe: se muestran 3 tarjetas hasta el Plan 3.
  - Dos columnas, “Próximos 7 días” y “Últimos movimientos”, con íconos ▬ ▶ ✔ ⚠.
- [ ] **Step 4: Mover Equipo, Informes y quitar duplicados en EDT y Riesgos.** El componente de la página vieja queda sin `Tabs`.
- [ ] **Step 5: Verificar** `npx tsc --noEmit`, `npm run lint`, `npm test`, y manualmente:
  - cada item disponible del menú abre su página;
  - `/proyectos/<id>/reportes` redirige a `/informes`;
  - el checklist de fases y su modal siguen funcionando.
- [ ] **Step 6: Commit** `feat: secciones del proyecto como rutas y pagina Resumen`.

---

### Task 8: Vistas de auditoría (proyecto y general)

**Files:**
- Create: `lib/auditoria/consulta.ts`
- Test: `tests/auditoria-consulta.test.ts`
- Create: `app/api/proyectos/[id]/auditoria/route.ts` (GET, `auditoria.ver`)
- Create: `app/api/auditoria/route.ts` (GET; filtra con `proyectosVisibles`; los no-Director solo ven filas de proyectos donde su rol efectivo cumple `auditoria.ver`, y nunca filas con `proyectoId = null`)
- Create: `components/auditoria/tabla-auditoria.tsx` (filtros + tabla + botón Exportar Excel con `xlsx`, ya instalado)
- Create: `app/(dashboard)/proyectos/[id]/auditoria/page.tsx`, `app/(dashboard)/auditoria/page.tsx`

**Interfaces:**
- Produces:
  ```ts
  export type FiltrosAuditoria = { desde?: string; hasta?: string; usuarioId?: string; entidad?: string; accion?: AccionAuditoria; texto?: string; pagina?: number } // 50 por página
  export function parsearFiltros(sp: URLSearchParams): FiltrosAuditoria
  export function construirWhere(f: FiltrosAuditoria, alcance: { proyectoIds: 'todos' | string[] }): Prisma.AuditoriaWhereInput
  // GET → { filas: Auditoria[]; total: number; pagina: number }
  ```
  Etiquetas de la UI:
  - entidad: TareaEDT→“Tarea”, Riesgo→“Riesgo”, Proyecto→“Proyecto”, ProyectoUsuario→“Equipo”, Fase→“Fase”, CheckItem→“Checklist”, Registro→“Registro”, Usuario→“Usuario”;
  - acción: CREAR→“Creó”, MODIFICAR→“Modificó”, ELIMINAR→“Eliminó”, INICIAR→“Inició”, CERRAR→“Cerró”, APROBAR→“Aprobó”, SUBIR→“Subió”, REABRIR→“Reabrió”.

  Cada fila se puede expandir y muestra la tabla campo / antes / después.

- [ ] **Step 1: Tests**:
  - `parsearFiltros` con `?accion=INICIAR&pagina=2&desde=2026-12-01` lo traduce bien e ignora una acción inválida.
  - `construirWhere` con `proyectoIds:['a','b']` incluye `proyectoId: { in: ['a','b'] }`; con `'todos'` no filtra por proyecto.
  - `hasta` se vuelve inclusivo (`lt` el día siguiente).
  - `texto` busca en `descripcion` con `contains` e `insensitive`.
- [ ] **Step 2: FAIL → implementar → PASS.**
- [ ] **Step 3: Rutas y páginas.** Exportar Excel genera un archivo con las columnas Fecha, Usuario, Proyecto, Entidad, Descripción, Acción, Campo, Antes, Después (una fila por campo cambiado).
- [ ] **Step 4: Verificar** `npx tsc --noEmit`, `npm run lint`, `npm test`, y manualmente:
  - con el usuario Director, `/auditoria` muestra las filas de la Task 5;
  - con `stakeholder@cliente.com`, el ítem Auditoría del proyecto no aparece y `GET /api/proyectos/<id>/auditoria` responde 403.
- [ ] **Step 5: Commit** `feat: vistas de auditoria por proyecto y general`.

---

### Task 9: Cierre del plan

- [ ] **Step 1:** `npm run build`. Esperado: build OK.
- [ ] **Step 2:** `docker compose up -d --build`, luego `docker compose exec app npx prisma migrate deploy`. Revisar `http://localhost:3011`: login, riel, menú, Resumen y Auditoría.
- [ ] **Step 3:** Actualizar `README.md`: sección “Estructura nueva” (riel y menú PMBOK), `npm test`, el procedimiento de migraciones con `migrate diff` y la nota sobre que la auditoría es inmutable. Commit `docs: readme de la estructura nueva`.
- [ ] **Step 4:** `git push -u origin plan-1-cimientos`.
