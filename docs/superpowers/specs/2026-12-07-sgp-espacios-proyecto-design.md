# SGP 2027 — Espacios por proyecto, Acta, Seguimiento, Correos, Calendario, Auditoría e Informes

**Fecha:** 2026-12-07
**Base:** `Sistema-Gestion-de-Proyectos V.0` (Next.js 14 App Router, Prisma 5, PostgreSQL en `db-center`, NextAuth, Tailwind + shadcn/ui, Docker, puerto 3011).
**Referencias:** `SGP-2027/ActaDeConstitucionDeProyecto-v01.xlsm` (formato del Acta, registro de actas, acta de seguimiento), `SGP-2027/EML/eml2chat.html` (parser de correos que ya funciona), `SGP-2027/EML/*.eml` (muestras reales).

---

## 1. Intención

El SGP es el sistema de gestión de proyectos de la empresa bajo estándares PMBOK. Hoy la información de cada proyecto está repartida entre el SGP, el `.xlsm` del Acta, archivos en SharePoint, correos y un TXT personal. Se busca:

- **Centralizar** toda la información en el SGP, **ramificada por proyecto**: cada proyecto tiene su propio espacio de trabajo.
- **Ver un seguimiento real** de cada proyecto: qué se planificó, qué pasó y cuándo, quién lo cambió.
- **Formalizar el ciclo PMBOK**: Acta de constitución al inicio, seguimiento durante y Acta de cierre al final, todo con registro.
- Ser **amigable** para usuarios no expertos **sin perder funcionalidad**, con una estructura más limpia y visualmente ordenada.

Éxito = abrir un proyecto y poder contestar, sin salir del SGP: en qué fase está, qué se acordó, qué está vencido, qué viene, qué se habló por correo, qué archivos lo respaldan y quién cambió qué y cuándo. Y poder exportarlo todo en crudo.

## 2. Objetivos

1. **Espacio por proyecto** con menú propio agrupado por los grupos de procesos del PMBOK.
2. **Acta de constitución** cargada en el SGP (no en `.xlsm`), con borrador, aprobación, revisiones que conservan las anteriores, exportación a PDF, y un **Registro de actas** global.
3. **Seguimiento**: reuniones con acuerdos (separados del EDT, con opción de convertirlos en tarea) y registros de avance.
4. **Correos**: subir `.eml`, verlo como conversación, cada mensaje en el calendario, adjuntos a Archivos.
5. **Archivos** subidos al SGP, por proyecto y por carpeta.
6. **Calendario** por proyecto y general, alimentado por todo lo que tiene fecha; eventos y alertas cargables a mano.
7. **Acta de cierre** con formato PMBOK, exportable a PDF.
8. **Auditoría** inmutable de cambios y de inicio/cierre de tareas.
9. **Informes crudos** por proyecto: **JSON** (para la skill `informe-preliminar-proyecto`) y **Markdown** (para leer o procesar).

## 3. No-objetivos

- **No** se integra con Outlook ni con SharePoint por API. Los correos entran como `.eml` descargado por el usuario; SharePoint solo como enlace guardado.
- **No** se modifica ni se usa `Agendas-Tareas` / `LEEME.txt`. Quedan como herramienta personal aparte.
- **No** se importa el `.xlsm` (ni actas ni seguimientos históricos) en esta etapa. *(Decisión mía; ver §10.)*
- **No** se envían mails de alerta: las alertas son dentro del SGP (notificaciones existentes + calendario).
- **No** se reescribe lo que funciona (auth, roles, EDT, riesgos, fases): se reubica y se amplía.

## 4. Anti-objetivos (fracaso aunque “funcione”)

- Que cargar algo requiera más pasos que el Excel actual.
- Que el EDT se llene de acuerdos sueltos de reunión.
- Que la auditoría dependa de que cada pantalla “se acuerde” de registrar, y por eso tenga huecos.
- Que un mismo hilo de correo subido dos veces duplique mensajes en el calendario.
- Que una revisión aprobada del Acta se pueda alterar.
- Que el informe crudo omita datos que están en el sistema.

## 5. Restricciones

- Mismo stack y despliegue: contenedor `app` en el puerto 3011, red externa `i+d-network`, Postgres centralizado `db-center` (`pmo_db`). Migraciones con `prisma migrate deploy`, aplicadas a mano (como hoy).
- Los archivos subidos necesitan **un volumen persistente** nuevo en `docker-compose.yml`.
- Roles existentes: sistema (`DIRECTOR_PROYECTOS`, `TEAM_LEADER`, `MIEMBRO_EQUIPO`, `STAKEHOLDER`) y proyecto (`MANAGER`, `TEAM_LEADER`, `INTEGRANTE`, `SPONSOR`, `STAKEHOLDER`). Los permisos nuevos se apoyan en estos.
- **La carpeta del SGP no está en git.** Lo primero es versionarla (cuidando que `.env` no entre; `.superpowers/` al `.gitignore`).
- `BUGS.md` lista 7 pendientes. No bloquean, pero los que tocan áreas que se modifican se corrigen al pasar.
- Idioma de la interfaz y de los datos: español (Argentina).

## 6. Enfoques considerados

| Enfoque | A favor | En contra | Decisión |
|---|---|---|---|
| **A. Ampliar SGP V.0** | Reutiliza auth, roles, EDT, riesgos, fases, notificaciones y exportadores; conserva datos | Arrastra deuda (BUGS.md, sin git) | **Elegido** por el usuario |
| B. Reescribir desde cero | Código prolijo | Semanas rehaciendo lo que ya anda | Descartado |
| C. Módulos en contenedores separados (como Agenda-Tareas) | Aislamiento | Fragmenta lo que se quiere centralizar: varios logins, auditoría partida | Descartado |

## 7. Decisiones del usuario

### 7.1 Navegación (maquetas elegidas)
- **Barra de íconos general fija** a la izquierda: Inicio (dashboard), Proyectos, Calendario general, Registro de actas, Auditoría general, Administración.
- **Menú del proyecto** al lado, agrupado por grupos de procesos PMBOK:
  - *Resumen*
  - **Inicio:** Acta de constitución · Equipo
  - **Planificación:** EDT / Tareas · Riesgos
  - **Ejecución:** Seguimiento · Correos · Archivos
  - **Monitoreo:** Calendario · Auditoría · Informes
  - **Cierre:** Acta de cierre
- Encabezado del proyecto: identificador (p.ej. `RDD`), nombre, estado del Acta (`Rev.01 ✔ Aprobada` / `Borrador`), fase actual y % de avance.
- **Resumen**: KPIs (avance EDT, tareas vencidas, acuerdos abiertos, riesgos altos), “Próximos 7 días” y “Últimos movimientos”.
- Las pestañas actuales de `proyectos/[id]` (Fases SGP, EDT, Riesgos, Equipo, Información, Resumen) se redistribuyen en estas secciones como rutas propias (`/proyectos/[id]/acta`, `/edt`, `/calendario`, …). Las “Fases SGP” con su checklist se muestran dentro de *Resumen*.

### 7.2 Acta de constitución
- Campos (los del Excel): nombre, **identificador** (código corto, único), problemática actual, objetivos, equipo, plazos, recursos, riesgos y oportunidades (criterios de decisión), indicadores, aspectos ambientales (si corresponde), firmas: Team Leader + fecha, Sponsor + fecha, Rev. + fecha.
- **Crear proyecto = asistente de 5 pasos** (Identificación → Problema y objetivos → Equipo y plazos → Riesgos e indicadores → Firmas), con ayuda por campo y guardado automático. Al terminar, el Acta queda en **Borrador**.
- **Después, el Acta se ve como documento** con el formato del Acta del Excel y se edita en el lugar (opción C de las maquetas).
- **Borrador no bloquea**: se puede cargar EDT, archivos, correos, todo. Mientras tanto se muestra una franja “Acta en borrador · falta firma del Sponsor”.
- **Firmas = registro de firma, no firma electrónica.** El Sponsor (p.ej. “G. Broide”) puede no tener usuario. Un usuario con permiso (Director, Manager o Team Leader del proyecto) **registra** cada firma: nombre del firmante (usuario del sistema o texto libre), fecha de firma, quién la registró y cuándo, y un adjunto opcional de evidencia (mail, papel escaneado) que va a Archivos/Acta.
- **Aprobada** cuando están registradas **las dos firmas** (Team Leader y Sponsor). En ese momento la revisión se congela, sin edición posible.
- **Objetivos como lista**: un objetivo por ítem (el asistente acepta uno por línea). Así el Acta de cierre puede evaluarlos uno por uno. *(Mi decisión.)*
- **Sincronización con el proyecto**: al aprobarse una revisión, `nombre`, `objetivos` y `fechaInicio`/`fechaFin` (de “Plazos”, si se cargaron como fechas) se copian a `Proyecto`. Mientras el Acta está en Borrador, el proyecto conserva los valores anteriores. “Equipo” y “Recursos” son texto libre del Acta (en el Excel, “Equipo” describe actividades); el equipo real sigue en `ProyectoUsuario`. *(Mi decisión.)*
- **Proyectos existentes sin Acta**: se muestran en estado “Sin acta”, en el Registro y con una franja, con un botón que abre el asistente ya completado con los datos actuales del proyecto. Si el check “Elaborar acta de constitución” ya estaba marcado, se respeta. *(Mi decisión.)*
- **Revisiones**: modificar un Acta aprobada crea `Rev. N+1` (copia de la anterior, en Borrador). Las anteriores quedan intactas y consultables, con diferencias por campo respecto de la anterior.
- **PDF** con el formato visual del Acta del Excel; marca de agua “BORRADOR” si no está aprobada.
- **Registro de actas** (reemplaza la hoja “Tabla Constitución”): todos los proyectos × revisiones, con proyecto, identificador, rev., estado, Team Leader, Sponsor y fechas. Con filtros y exportación a Excel.
- Al aprobarse la primera revisión, se marca solo el check “Elaborar acta de constitución” de la fase Inicio.

### 7.3 Seguimiento
- **Reunión de seguimiento**: fecha, participantes, notas y una lista de **acuerdos**.
- **Acuerdo**: detalle, responsable (usuario o texto libre, p.ej. “Todos”), plazo, estado (abierto / cumplido / descartado) e **historial de avances** (texto + fecha), como las columnas “Avances” y “Fecha avances” del Excel.
- **Convertir en tarea**: crea una `TareaEDT` con los datos del acuerdo, la deja vinculada, y el acuerdo muestra el estado y el avance de la tarea.
- **Registros de avance**: se usa el modelo `Registro` existente (AVANCE, COMENTARIO, CAMBIO, INCIDENCIA, DECISION), que hoy no tiene interfaz. Se muestra como bitácora dentro de Seguimiento.

### 7.4 Correos (EML)
- Se sube un `.eml` a la sección Correos del proyecto (botón o arrastrar y soltar). **El original se guarda tal cual.**
- Se parsea con la lógica de `eml2chat.html` (decodificación de encabezados RFC 2047, quoted-printable, base64, multipart, **separación del hilo citado en mensajes individuales**), llevada a TypeScript del lado del servidor.
- Se muestra como **conversación**: remitente, destinatarios, fecha, cuerpo; orden cronológico conmutable.
- **Cada mensaje aparece en el calendario** en su fecha.
- **Imágenes y adjuntos** van a Archivos del proyecto (carpeta *Correos*), con referencia al correo de origen.
- **Re-subir un hilo ampliado agrega solo los mensajes nuevos.** Se identifican por `Message-ID` cuando existe y, si no, por una huella de remitente + fecha + asunto normalizado. (La muestra “Dotación x turno” no trae `Message-ID`.)
- Opcional: vincular un correo a una tarea del EDT o a un riesgo.

### 7.5 Archivos
- Se suben al SGP. Se guardan en un volumen persistente, en carpetas por proyecto: **Acta, Seguimiento, Correos, Técnicos, Cierre** (más las que el usuario cree).
- También se puede registrar un **enlace a SharePoint** como ítem de Archivos.
- Subir, renombrar, mover y eliminar queda auditado. Eliminar es una baja lógica.

### 7.6 Calendario
- Vistas **Mes / Semana / Lista**. Dos alcances: **por proyecto** (menú del proyecto) y **general** (barra de íconos), con filtro por proyecto y un color por proyecto.
- **Fuentes** (todo lo que tiene fecha):

  | Fuente | Cómo se ve |
  |---|---|
  | Tarea EDT con `fechaInicio`–`fechaFin` | barra de rango (`▬`) |
  | Inicio real / cierre real de tarea | punto `▶` / `✔` |
  | Cambio de fase, aprobación de Acta, Acta de cierre | hito |
  | Reunión de seguimiento | `●` |
  | Plazo de acuerdo | alerta `⏰` |
  | Riesgo identificado / materializado | `⚠` |
  | Mensaje de correo | `✉` (agrupado por hilo y día: “HoneyComb (2)”) |
  | Archivo subido, registro de avance | movimiento (solo en vista Lista o con filtro activado) |
  | Evento o alerta manual | según tipo |

- Colores por tipo (maqueta): EDT azul, cerrado verde, reuniones violeta, correos gris, riesgos rojo, alertas ámbar.
- **Clic en un día → “+ Evento”**: crea un evento manual (reunión, hito, evento, alerta) asociado al proyecto, con fecha o rango y aviso previo opcional.
- **Pasado = registro, futuro = alertas**: tareas por vencer o vencidas, acuerdos por vencer, eventos con aviso y riesgos altos sin tratar generan notificaciones (modelo `Notificacion` existente).

### 7.7 Acta de cierre (propuesta PMBOK aceptada)
- Por cada objetivo del Acta vigente: si se cumplió (sí / parcial / no) y con qué evidencia.
- Fechas y costos planificados contra los reales (calculados desde el proyecto y el EDT, editables).
- Entregables aceptados; lecciones aprendidas; pendientes transferidos.
- Firmas de Team Leader y Sponsor.
- Antes de firmar, el sistema **advierte** si quedan tareas o acuerdos abiertos (no bloquea).
- Las firmas se **registran** igual que en el Acta de constitución.
- Con las dos firmas → proyecto `COMPLETADO` y **solo lectura** para todo, incluidos correos y archivos. PDF con el mismo estilo que el Acta.
- **Reapertura**: solo un `DIRECTOR_PROYECTOS` puede reabrir, indicando un motivo (auditado). El Acta de cierre vuelve a Borrador conservando lo cargado; al firmarse de nuevo queda la marca “reabierto el …”. No lleva revisiones numeradas. *(Mi decisión.)*

### 7.8 Auditoría
- Tabla única `Auditoria`: fecha y hora, usuario, proyecto, entidad (tarea, acta, riesgo, archivo, correo, acuerdo, …), id de la entidad, acción (crear, modificar, iniciar, cerrar, eliminar, aprobar, subir), y **valor anterior y nuevo por campo**.
- Se registra **automáticamente** en la capa de datos, no en cada pantalla.
- Inmutable: sin API de edición ni de borrado.
- **Sin cascada**: `Auditoria` guarda `proyectoId` como dato, **sin clave foránea con borrado en cascada**, para que nada en la base pueda arrastrarla.
- **Los proyectos ya no se borran físicamente**: la acción “Eliminar” actual pasa a archivar o cancelar (las vistas Archivados y Cancelados ya existen). Así no se pierden auditoría, archivos ni correos. *(Mi decisión.)*
- Vista por proyecto (menú *Monitoreo → Auditoría*) y general (barra de íconos), con filtros y exportación.
- “Inicio de tareas”: el paso de una tarea a `EN_PROGRESO` y a `COMPLETADA` se registra como acción `iniciar` / `cerrar` y además fija `fechaInicioReal` / `fechaFinReal` en la tarea.

### 7.9 Permisos (aprobados por el usuario)

Rol de sistema `DIRECTOR_PROYECTOS` = “Director”. Los demás según su rol **en el proyecto**:

| Acción | Director | Manager / Team Leader | Integrante | Sponsor / Stakeholder |
|---|---|---|---|---|
| Acta (constitución y cierre): editar y registrar firmas | ✔ | ✔ | — | ver |
| EDT, riesgos, convertir acuerdo en tarea | ✔ | ✔ | ✔ | ver |
| Reuniones, acuerdos, eventos, correos, archivos | ✔ | ✔ | ✔ | ver |
| Auditoría del proyecto | ✔ | ✔ | ver | — |
| Vistas generales (calendario, registro de actas, auditoría) | todos los proyectos | solo sus proyectos | solo sus proyectos | solo sus proyectos |
| Reabrir proyecto cerrado | ✔ | — | — | — |

“ver” = solo lectura. Los roles heredados `MIEMBRO` y `OBSERVADOR` se tratan como `INTEGRANTE` y `SPONSOR`. Se centraliza en un helper único de permisos por proyecto que usan todas las rutas.

### 7.10 Informes crudos
- Por proyecto, desde *Monitoreo → Informes*:
  - **JSON**: todo lo del proyecto, pensado para la skill `informe-preliminar-proyecto`. Incluye información general, Acta con todas sus revisiones, equipo, fases y checklist, EDT completo (jerarquía, fechas plan/real, estados, costos, responsables), riesgos, reuniones, acuerdos y avances, registros, correos (mensajes completos en texto), índice de archivos (metadatos y ruta, sin binarios), eventos, Acta de cierre y auditoría completa.
  - **Markdown**: el mismo contenido, en secciones legibles con tablas.
- Se mantienen los exportadores PDF y Excel actuales.

## 8. Diseño técnico (propuesta para el constructor)

### 8.1 Modelo de datos (nuevo o cambiado; nombres orientativos)
- `Proyecto`: + `codigo` (identificador, único), + `color`.
- `TareaEDT`: + `fechaInicioReal`, `fechaFinReal`, + `acuerdoOrigenId?`.
- `ActaConstitucion` (1 por proyecto) → `ActaRevision` (n): `numero`, `estado` (BORRADOR / APROBADA), todos los campos del Acta (`objetivos` como lista), `fechaRevision`, `aprobadaEn` → `FirmaRegistrada` (n): `rol` (TEAM_LEADER / SPONSOR), `firmanteUsuarioId?` / `firmanteNombre`, `fechaFirma`, `registradaPorId`, `registradaEn`, `evidenciaArchivoId?`. El Acta de cierre usa la misma tabla de firmas.
- `Reunion` (proyecto, fecha, participantes, notas) → `Acuerdo` (detalle, responsableId?/responsableTexto, plazo, estado, tareaId?) → `AvanceAcuerdo` (texto, fecha, autor).
- `Carpeta` (proyecto, nombre, fija o de usuario) → `Archivo` (nombre, tipo MIME, tamaño, ruta en el volumen, hash, enlace externo?, origen: correo?, subidoPor, eliminado).
- `HiloCorreo` (proyecto, asunto, archivo `.eml` original) → `MensajeCorreo` (huella única por proyecto, messageId?, de, para, cc, fecha, asunto, texto, html saneado) → adjuntos como `Archivo`. Vínculo opcional a tarea o riesgo.
- `Evento` (proyecto, tipo, título, descripción, inicio, fin?, avisoMinutos?, creadoPor).
- `ActaCierre` (proyecto, evaluación por objetivo en JSON, plan/real, entregables, lecciones, pendientes, firmas, estado).
- `Auditoria` (append-only).

### 8.2 Auditoría automática
Una extensión del cliente Prisma intercepta create/update/delete de los modelos auditados, lee el estado anterior y escribe el diff. El usuario de la operación se toma de un contexto por request (`AsyncLocalStorage`) que fija un helper común de las rutas API. *(Mi decisión.)* Opcional reforzado: un trigger en Postgres que rechace UPDATE/DELETE sobre `Auditoria`.

### 8.3 Calendario
Un endpoint agrega las fuentes de §7.6 para un rango de fechas y un alcance (proyecto o general) y devuelve una lista uniforme `{id, tipo, proyecto, titulo, inicio, fin?, enlace}`. El front usa **FullCalendar** (mes, semana, lista). *(Mi decisión.)*

### 8.4 Alertas
Un chequeo idempotente genera las notificaciones vencidas o próximas. Corre al cargar el dashboard o el layout (con un límite de una vez cada N minutos) y además queda expuesto como endpoint para un cron externo si se quiere. *(Mi decisión: no hay scheduler en Next.js; esto evita sumar uno.)*

### 8.5 Archivos
Volumen `sgp-archivos:/data/archivos`, estructura `/<proyectoId>/<carpetaId>/<uuid>-<nombre-saneado>`. Descarga mediante una ruta API con control de acceso por proyecto. Límite por archivo configurable (por defecto 50 MB).

### 8.6 PDFs
Acta y Acta de cierre con `jspdf` + `jspdf-autotable` (ya instalados), replicando el layout del Excel (título en banda, grilla etiqueta/valor, bloque de firmas de 3 columnas).

### 8.7 Pruebas
El SGP no tiene framework de tests. Se suma **Vitest** para la lógica pura: parser EML y separación de hilos (con las 2 muestras reales como fixtures), diff de auditoría, armado de revisiones, agregador del calendario y generador de informes JSON/MD. *(Mi decisión.)*

## 9. Orden de entrega

Cada etapa es usable por sí sola:

0. **Base**: `git init` del SGP, `.gitignore` (`.env`, `.superpowers/`, `.next/`), Vitest.
1. **Navegación nueva**: barra de íconos, layout de proyecto con el menú PMBOK, redistribución de las pestañas actuales en rutas, *Resumen*.
2. **Auditoría** (primero, para que todo lo que sigue quede auditado) + fechas reales de tareas.
3. **Acta de constitución**: asistente, documento, revisiones, PDF, Registro de actas.
4. **Archivos** + volumen.
5. **Seguimiento**: reuniones, acuerdos, convertir en tarea, bitácora de registros.
6. **Correos EML**.
7. **Calendario** (proyecto y general) + eventos manuales + alertas.
8. **Acta de cierre**.
9. **Informes JSON / Markdown**.

## 10. Decisiones dejadas al constructor o tomadas por mí (a revisar)

- No importar el `.xlsm` histórico (CIC, RDD) en esta etapa; se cargan a mano o con un importador posterior.
- Responsable de acuerdo: usuario del sistema **o** texto libre (“Todos”).
- Los proyectos existentes sin `codigo` reciben uno provisional a completar.
- Detalles visuales finos (espaciado, íconos de lucide) siguiendo las maquetas y el tema actual de `globals.css`.
