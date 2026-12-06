export type NivelPermiso = 'ninguno' | 'lectura' | 'escritura' | 'admin';

export interface PermisosModulos {
  finanzas?: NivelPermiso;
  agenda?: NivelPermiso;
  miembros?: NivelPermiso;
  equipo?: NivelPermiso;
  eventos?: NivelPermiso;
  usuarios?: 'ninguno' | 'lectura' | 'admin';
  bautismos?: NivelPermiso;
  cartelera?: NivelPermiso;
  cumpleaneros?: NivelPermiso;
}

export interface AuthUser {
  id?: number;
  username: string;
  nombre_completo: string;
  rol: string;
  permisos: PermisosModulos;
  correo?: string | null;
  telefono?: string | null;
  direccion?: string | null;
}

export interface Usuario {
  id: number;
  username: string;
  nombre_completo: string | null;
  rol: string;
  permisos: PermisosModulos | null;
  password_plain: string | null;
  activo: boolean;
  correo: string | null;
  telefono: string | null;
  direccion: string | null;
}

export interface ProfileData {
  id: number;
  username: string;
  rol: string;
  activo: boolean;
  correo: string | null;
  telefono: string | null;
  direccion: string | null;
}

export interface Actividad {
  id: number;
  fecha: string;
  actividad: string;
  detalles: string | null;
  categoria: string | null;
  completado: boolean;
}

export interface Miembro {
  id: number;
  nombre: string;
  fecha_nacimiento: string;
  congregacion: string;
  bautizado: boolean;
  confirmado: boolean;
}

export interface Bautismo {
  id: number;
  numero_registro: string;
  nombre_persona: string;
  genero: 'M' | 'F' | string;
  fecha_nacimiento: string;
  lugar_nacimiento: string;
  padre: string | null;
  madre: string | null;
  padrinos: string | null;
  fecha_bautismo: string;
  pastor_oficiante: string;
  lugar_bautismo: string | null;
  es_reposicion: boolean;
  nota_reposicion: string | null;
  miembro_id: number | null;
  created_at?: string;
}

export interface MiembroEquipo {
  id: number;
  nombre: string;
  cargo: string;
  nivel: number;
}

export interface FinanzaTransaccion {
  id: number;
  fecha: string;
  tipo: 'ingreso' | 'egreso';
  categoria: string;
  descripcion: string | null;
  monto: number;
  recibo_no: string | null;
  asistentes: number;
  comulgantes: number;
  recibido_por: string | null;
}

export interface FinanzaTalonario {
  id: number;
  nombre: string;
  rango_inicio: number;
  rango_fin: number;
  actual: number;
  activo: boolean;
  tipo: 'ingreso' | 'egreso' | string;
}

export interface FinanzaCategoria {
  id: number;
  nombre: string;
}

export interface FinanzasDatosResponse {
  transacciones: FinanzaTransaccion[];
  talonarios: FinanzaTalonario[];
  categorias: FinanzaCategoria[];
}

export interface EventoResumen {
  total_participantes: number;
  total_boletos: number;
  total_recaudado: number;
  total_pendiente: number;
  total_proyectado: number;
  boletos_entregados: number;
  boletos_no_entregados: number;
  porcentaje_recaudado: number;
  porcentaje_entregado: number;
}

export interface EventoEspecial {
  id: number;
  nombre: string;
  descripcion: string | null;
  tipo: string;
  precio_boleto: number;
  fecha_evento: string | null;
  meta_recaudacion: number | null;
  activo: boolean;
  created_at: string;
  resumen?: EventoResumen;
}

export interface EventoParticipante {
  id: number;
  evento_id: number;
  nombre_persona: string;
  telefono: string | null;
  cantidad_boletos: number;
  numeros_boletos: string | null;
  monto_total: number;
  pagado: boolean;
  entregado: boolean;
  notas: string | null;
  created_at: string;
}

export type AppModuleId =
  | 'inicio'
  | 'agenda'
  | 'cartelera'
  | 'finanzas'
  | 'miembros'
  | 'cumpleaneros'
  | 'bautismos'
  | 'equipo'
  | 'eventos'
  | 'usuarios'
  | 'perfil'
  | 'info';

export const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export const DAY_NAMES_SHORT = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
export const DAY_NAMES_FULL = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export function canAccessModule(user: AuthUser | null, moduleId: AppModuleId): boolean {
  if (!user) return false;
  if (user.rol === 'admin') return true;
  if (moduleId === 'inicio' || moduleId === 'perfil' || moduleId === 'info') return true;
  if (moduleId === 'usuarios') return false;

  const perms = user.permisos || {};
  if (moduleId === 'cartelera') {
    if (perms.cartelera !== undefined) return perms.cartelera !== 'ninguno';
    return perms.agenda ? perms.agenda !== 'ninguno' : true;
  }
  if (moduleId === 'cumpleaneros') {
    if (perms.cumpleaneros !== undefined) return perms.cumpleaneros !== 'ninguno';
    return perms.miembros ? perms.miembros !== 'ninguno' : true;
  }
  const modPerm = (perms as Record<string, string | undefined>)[moduleId];
  if (modPerm !== undefined) return modPerm !== 'ninguno';
  return true;
}

export function canWriteModule(user: AuthUser | null, moduleKey: keyof PermisosModulos): boolean {
  if (!user) return false;
  if (user.rol === 'admin') return true;
  const p = user.permisos?.[moduleKey];
  if (p === 'escritura' || p === 'admin') return true;
  if (moduleKey === 'bautismos' && p === undefined && user.rol !== 'invitado' && user.rol !== 'fiscal') {
    return true;
  }
  return false;
}

export function parseLocalDate(isoStr?: string | null): Date {
  if (!isoStr) return new Date();
  const clean = isoStr.split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }
  const d = new Date(isoStr);
  return new Date(d.getTime() + d.getTimezoneOffset() * 60000);
}

export function toIsoDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReadableDate(isoStr?: string | null, includeYear = true): string {
  if (!isoStr) return 'Sin fecha';
  const d = parseLocalDate(isoStr);
  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTH_NAMES[d.getMonth()] || '';
  return includeYear ? `${day} de ${month.toLowerCase()} de ${d.getFullYear()}` : `${day} de ${month.toLowerCase()}`;
}

export function formatShortDate(isoStr?: string | null): string {
  if (!isoStr) return '';
  const d = parseLocalDate(isoStr);
  const day = String(d.getDate()).padStart(2, '0');
  const month = (MONTH_NAMES[d.getMonth()] || '').substring(0, 3);
  return `${day} ${month} ${d.getFullYear()}`;
}

export function formatLempira(val: number | undefined | null): string {
  const num = Number(val || 0);
  return `L. ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function detectCategoryFromTitle(title: string): string {
  const t = (title || '').toLowerCase();
  if (t.includes('aseo') || t.includes('limpieza') || t.includes('reparaci') || t.includes('mantenimiento') || t.includes('pintura')) {
    return 'mantenimiento';
  }
  if (t.includes('rifa') || t.includes('boleto') || t.includes('venta') || t.includes('ofrenda') || t.includes('colecta') || t.includes('sorteo')) {
    return 'recaudacion';
  }
  if (t.includes('aniversario') || t.includes('cena') || t.includes('fiesta') || t.includes('navid') || t.includes('cumplea') || t.includes('convivio')) {
    return 'celebracion';
  }
  if (t.includes('reuni') || t.includes('asamblea') || t.includes('directiva') || t.includes('consejo') || t.includes('sesi')) {
    return 'reunion';
  }
  if (t.includes('culto') || t.includes('misa') || t.includes('servicio') || t.includes('vigilia') || t.includes('estudio') || t.includes('oraci') || t.includes('escuela')) {
    return 'culto';
  }
  return 'otro';
}
