// Datos inventados para la prueba. Ningún número viene de un estudio real.

export const FACULTADES = ['Ingeniería', 'Ciencias Sociales', 'Medicina', 'Derecho', 'Educación']

export type Aula = { codigo: string; facultad: string; aula: string; meta: number; logradas: number; reemplazos: number }

export const AULAS: Aula[] = Array.from({ length: 40 }, (_, i) => ({
  codigo: `AU-${String(i + 101).padStart(3, '0')}`,
  facultad: FACULTADES[i % FACULTADES.length],
  aula: `Aula ${(i % 12) + 1}`,
  meta: 25,
  logradas: Math.min(25, (i * 7) % 27),
  reemplazos: i % 4 === 0 ? 2 : 0,
}))

export const pct = (a: number, b: number) => (b > 0 ? ((a / b) * 100).toFixed(1) : '0.0')

/** Arma el CSV del avance que se exporta. */
export function armarCsv(filas: Aula[]) {
  const cabecera = 'codigo,facultad,aula,meta,logradas'
  return [cabecera, ...filas.map((f) => [f.codigo, f.facultad, f.aula, f.meta, f.logradas].join(','))].join('\n')
}

/** Estado del avance de un monitoreo con filtros, igual en las dos versiones de la pantalla. */
export function resumirAvance(filas: Aula[], conReemplazos: boolean) {
  const logradas = filas.reduce((s, f) => s + Math.min(f.meta, f.logradas + (conReemplazos ? f.reemplazos : 0)), 0)
  const meta = filas.reduce((s, f) => s + f.meta, 0)
  const completas = filas.filter((f) => f.logradas >= f.meta).length
  return { logradas, meta, completas }
}

export const CASOS_EN_BASE = 812

export const REGLAS = [
  { id: 'edad', nombre: 'Edad fuera de rango (15 a 99)', variable: 'P2 edad', severidad: 'Error' },
  { id: 'salto', nombre: 'Salto de P12 no respetado', variable: 'P13 motivo', severidad: 'Error' },
  { id: 'duracion', nombre: 'Duración menor a 5 minutos', variable: 'duracion', severidad: 'Advertencia' },
  { id: 'aula', nombre: 'Código de aula inexistente', variable: 'aula', severidad: 'Error' },
  { id: 'patron', nombre: 'Misma respuesta en toda la batería P20', variable: 'P20_1 a P20_8', severidad: 'Advertencia' },
] as const

export type Severidad = (typeof REGLAS)[number]['severidad']
export type Decision = 'mantener' | 'corregir' | 'excluir'

export type Hallazgo = { id: string; caso: string; regla: (typeof REGLAS)[number]; valor: string }

const VALORES: Record<string, string[]> = {
  edad: ['12', '104', '9', '131'],
  salto: ['"Costo"', '"Distancia"', '"Horario"'],
  duracion: ['3 min 10 s', '4 min 02 s', '2 min 48 s'],
  aula: ['AU-999', 'AU-000', 'AU-150'],
  patron: ['5 en las 8', '1 en las 8', '3 en las 8'],
}

export const HALLAZGOS: Hallazgo[] = Array.from({ length: 28 }, (_, i) => {
  const regla = REGLAS[(i * 3) % REGLAS.length]
  const valores = VALORES[regla.id]
  return { id: `H-${i + 1}`, caso: `C-${String(37 + i * 23).padStart(4, '0')}`, regla, valor: valores[i % valores.length] }
})

export const ROTULO_DECISION: Record<Decision, string> = { mantener: 'Mantener', corregir: 'Corregir', excluir: 'Excluir caso' }
