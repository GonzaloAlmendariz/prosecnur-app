// Datos inventados para Material de campo en modo aulas.

import { FACULTADES } from '../datos'

export type AulaPlan = { codigo: string; facultad: string; curso: string; docente: string; rol: 'Titular' | 'Reemplazo'; dia: string; franja: string; enlace: boolean; recopilador: string | null }

const CURSOS = ['Estadística I', 'Ética profesional', 'Anatomía', 'Derecho civil', 'Didáctica general', 'Cálculo II', 'Sociología urbana', 'Fisiología']
const DOCENTES = ['R. Paredes', 'M. Quispe', 'L. Huamán', 'C. Torres', 'A. Flores', 'J. Rojas', 'P. Medina', 'S. Vargas']
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']
const FRANJAS = ['08:00 a 10:00', '10:00 a 12:00', '14:00 a 16:00', '16:00 a 18:00']
const RECOPILADORES = ['Equipo A', 'Equipo B', 'Equipo C']

export const PLAN: AulaPlan[] = Array.from({ length: 36 }, (_, i) => ({
  codigo: `AU-${String(201 + i)}`,
  facultad: FACULTADES[i % FACULTADES.length],
  curso: CURSOS[(i * 3) % CURSOS.length],
  docente: DOCENTES[(i * 5) % DOCENTES.length],
  rol: i % 6 === 5 ? 'Reemplazo' : 'Titular',
  dia: DIAS[i % DIAS.length],
  franja: FRANJAS[(i * 7) % FRANJAS.length],
  enlace: i % 9 !== 4,
  recopilador: i % 11 === 7 ? null : RECOPILADORES[i % RECOPILADORES.length],
}))

export const TIPOS_DE_FICHA = [
  { id: 'aula', nombre: 'Ficha de aula', rol: 'Titular', fichas: 30, descripcion: 'Código QR del aula, curso, docente y franja.' },
  { id: 'reemplazo', nombre: 'Ficha de reemplazo', rol: 'Reemplazo', fichas: 6, descripcion: 'Indica a qué aula titular reemplaza.' },
  { id: 'prueba', nombre: 'Ficha de prueba', rol: 'Prueba', fichas: 1, descripcion: 'Para probar el enlace antes de imprimir el lote.' },
]

export const PLANTILLAS = [
  { id: 'plan', nombre: 'Plan del día', hoja: 'Plan', filas: 36 },
  { id: 'disp', nombre: 'Disponibilidad de aplicadores', hoja: 'Disponibilidad', filas: 12 },
  { id: 'accesos', nombre: 'Excel de accesos', hoja: 'Accesos', filas: 34 },
  { id: 'recibo', nombre: 'Recibo de paquetes', hoja: 'Recibos', filas: 5 },
]
