// Enums sincronizados con Prisma schema
export enum RolSistema {
  DIRECTOR_PROYECTOS = 'DIRECTOR_PROYECTOS',
  TEAM_LEADER = 'TEAM_LEADER',
  MIEMBRO_EQUIPO = 'MIEMBRO_EQUIPO',
  STAKEHOLDER = 'STAKEHOLDER',
}

export enum RolProyecto {
  MANAGER = 'MANAGER',
  TEAM_LEADER = 'TEAM_LEADER',
  INTEGRANTE = 'INTEGRANTE',
  SPONSOR = 'SPONSOR',
  STAKEHOLDER = 'STAKEHOLDER',
  // Legacy values (for backward compatibility with existing data)
  MIEMBRO = 'MIEMBRO',
  OBSERVADOR = 'OBSERVADOR',
}

export const RolProyectoLabels: Record<string, string> = {
  MANAGER: 'Management',
  TEAM_LEADER: 'Team Leader',
  INTEGRANTE: 'Integrante',
  SPONSOR: 'Sponsor',
  STAKEHOLDER: 'Stakeholder',
  // Legacy mappings
  MIEMBRO: 'Integrante',
  OBSERVADOR: 'Sponsor',
}

export enum EstadoProyecto {
  PLANIFICACION = 'PLANIFICACION',
  EN_CURSO = 'EN_CURSO',
  PAUSADO = 'PAUSADO',
  COMPLETADO = 'COMPLETADO',
  CANCELADO = 'CANCELADO',
}

export enum EstadoFase {
  PENDIENTE = 'PENDIENTE',
  EN_CURSO = 'EN_CURSO',
  COMPLETADA = 'COMPLETADA',
}

export enum EstadoTarea {
  PENDIENTE = 'PENDIENTE',
  EN_PROGRESO = 'EN_PROGRESO',
  COMPLETADA = 'COMPLETADA',
  BLOQUEADA = 'BLOQUEADA',
  CANCELADA = 'CANCELADA',
}

export enum Probabilidad {
  MUY_BAJA = 'MUY_BAJA',
  BAJA = 'BAJA',
  MEDIA = 'MEDIA',
  ALTA = 'ALTA',
  MUY_ALTA = 'MUY_ALTA',
}

export enum Impacto {
  MUY_BAJO = 'MUY_BAJO',
  BAJO = 'BAJO',
  MEDIO = 'MEDIO',
  ALTO = 'ALTO',
  MUY_ALTO = 'MUY_ALTO',
}

export enum EstadoRiesgo {
  IDENTIFICADO = 'IDENTIFICADO',
  EN_ANALISIS = 'EN_ANALISIS',
  MITIGANDO = 'MITIGANDO',
  RESUELTO = 'RESUELTO',
  ACEPTADO = 'ACEPTADO',
  MATERIALIZADO = 'MATERIALIZADO',
}

export enum TipoRegistro {
  AVANCE = 'AVANCE',
  COMENTARIO = 'COMENTARIO',
  CAMBIO = 'CAMBIO',
  INCIDENCIA = 'INCIDENCIA',
  DECISION = 'DECISION',
}

export enum TipoNotificacion {
  RIESGO_CRITICO = 'RIESGO_CRITICO',
  TAREA_VENCIDA = 'TAREA_VENCIDA',
  HITO_PROXIMO = 'HITO_PROXIMO',
  CAMBIO_FASE = 'CAMBIO_FASE',
  ASIGNACION = 'ASIGNACION',
  COMENTARIO = 'COMENTARIO',
}

// Mapeos para UI
export const RolSistemaLabels: Record<RolSistema, string> = {
  [RolSistema.DIRECTOR_PROYECTOS]: 'Director de Proyectos',
  [RolSistema.TEAM_LEADER]: 'Team Leader',
  [RolSistema.MIEMBRO_EQUIPO]: 'Miembro del Equipo',
  [RolSistema.STAKEHOLDER]: 'Stakeholder',
}

export const EstadoProyectoLabels: Record<EstadoProyecto, string> = {
  [EstadoProyecto.PLANIFICACION]: 'Planificación',
  [EstadoProyecto.EN_CURSO]: 'En Curso',
  [EstadoProyecto.PAUSADO]: 'Pausado',
  [EstadoProyecto.COMPLETADO]: 'Completado',
  [EstadoProyecto.CANCELADO]: 'Cancelado',
}

export const EstadoFaseLabels: Record<EstadoFase, string> = {
  [EstadoFase.PENDIENTE]: 'Pendiente',
  [EstadoFase.EN_CURSO]: 'En Curso',
  [EstadoFase.COMPLETADA]: 'Completada',
}

export const EstadoTareaLabels: Record<EstadoTarea, string> = {
  [EstadoTarea.PENDIENTE]: 'Pendiente',
  [EstadoTarea.EN_PROGRESO]: 'En Progreso',
  [EstadoTarea.COMPLETADA]: 'Completada',
  [EstadoTarea.BLOQUEADA]: 'Bloqueada',
  [EstadoTarea.CANCELADA]: 'Cancelada',
}

export const ProbabilidadLabels: Record<Probabilidad, string> = {
  [Probabilidad.MUY_BAJA]: 'Muy Baja (10%)',
  [Probabilidad.BAJA]: 'Baja (30%)',
  [Probabilidad.MEDIA]: 'Media (50%)',
  [Probabilidad.ALTA]: 'Alta (70%)',
  [Probabilidad.MUY_ALTA]: 'Muy Alta (90%)',
}

export const ImpactoLabels: Record<Impacto, string> = {
  [Impacto.MUY_BAJO]: 'Muy Bajo',
  [Impacto.BAJO]: 'Bajo',
  [Impacto.MEDIO]: 'Medio',
  [Impacto.ALTO]: 'Alto',
  [Impacto.MUY_ALTO]: 'Muy Alto',
}

export const EstadoRiesgoLabels: Record<EstadoRiesgo, string> = {
  [EstadoRiesgo.IDENTIFICADO]: 'Identificado',
  [EstadoRiesgo.EN_ANALISIS]: 'En Análisis',
  [EstadoRiesgo.MITIGANDO]: 'Mitigando',
  [EstadoRiesgo.RESUELTO]: 'Resuelto',
  [EstadoRiesgo.ACEPTADO]: 'Aceptado',
  [EstadoRiesgo.MATERIALIZADO]: 'Materializado',
}

// Valores numéricos para cálculos
export const ProbabilidadValor: Record<Probabilidad, number> = {
  [Probabilidad.MUY_BAJA]: 1,
  [Probabilidad.BAJA]: 2,
  [Probabilidad.MEDIA]: 3,
  [Probabilidad.ALTA]: 4,
  [Probabilidad.MUY_ALTA]: 5,
}

export const ImpactoValor: Record<Impacto, number> = {
  [Impacto.MUY_BAJO]: 1,
  [Impacto.BAJO]: 2,
  [Impacto.MEDIO]: 3,
  [Impacto.ALTO]: 4,
  [Impacto.MUY_ALTO]: 5,
}

// Interfaces para respuestas de API
export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
    details?: Record<string, unknown>
  }
}

// Tipo para sesión de usuario
export interface UserSession {
  id: string
  username: string
  nombre: string
  rol: RolSistema
}
