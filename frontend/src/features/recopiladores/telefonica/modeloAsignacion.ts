// Telefónica › Entrega › Asignación a operadores: el modelo puro de la pestaña (ADR 0155 §4, etapa 5).
//
// Qué cuotas se ven, qué operadores atiende cada una, la carga de cada operador y la tabla del reparto. Las
// cantidades salen tal cual del backend (`reparto`, collection_barrido_reparto.R): este módulo no reparte.
// Cada edición devuelve la asignación ENTERA, que es lo que el PUT reemplaza.

import {
  CARGA_MAXIMA,
  CARGA_MINIMA,
  CARGA_POR_DEFECTO,
  CUOTA_UNICA,
  type AsignacionTelefonica,
  type ConfigDelReparto,
  type RepartoTelefonico,
} from "../../../api/materialTelefonicaReparto";

const SEMILLA_MAXIMA = 2_147_483_647;

/** Una cuota de la vista: su valor, sus casos de muestra y quiénes la atienden, en su orden. */
export type CuotaDeLaVista = { valor: string; casos: number; operadores: string[] };

/** Una fila de la tabla del reparto: lo que publica el backend, con 0 en la cuota que el operador no atiende. */
export type FilaDelReparto = { operador: string; carga: number; casos: number[]; total: number };

/**
 * Los operadores de cada cuota. Sin variable y sin nada marcado, el backend reparte la cuota única entre
 * todos los responsables: se leen de `reparto.por_operador` (los que tienen esa cuota) para mostrar lo que
 * de verdad se reparte.
 */
export function operadoresEfectivos(c: ConfigDelReparto, asignacion: AsignacionTelefonica = c.asignacion): Record<string, string[]> {
  const marcados = Object.keys(asignacion.operadores_por_cuota).length > 0;
  if (asignacion.variable_cuota || marcados) {
    return Object.fromEntries(
      Object.entries(asignacion.operadores_por_cuota).map(([q, ops]) => [q, ops.filter((o) => c.responsables.includes(o))]),
    );
  }
  const delReparto = c.reparto.por_operador.filter((p) => CUOTA_UNICA in p.casos).map((p) => p.operador);
  return { [CUOTA_UNICA]: delReparto.length ? delReparto : [...c.responsables] };
}

/**
 * Las cuotas en el orden del backend; después, las que tienen operadores marcados y no tienen casos en la
 * selección (`cuotas_sin_casos`), para que esos operadores se puedan quitar.
 */
export function cuotasDeLaVista(c: ConfigDelReparto, asignacion: AsignacionTelefonica = c.asignacion): CuotaDeLaVista[] {
  const efectivos = operadoresEfectivos(c, asignacion);
  const conCasos = c.reparto.cuotas.map((q) => ({ valor: q.valor, casos: q.casos, operadores: efectivos[q.valor] ?? [] }));
  const vistas = new Set(conCasos.map((q) => q.valor));
  const sinCasos = c.reparto.cuotas_sin_casos
    .filter((q) => !vistas.has(q) && (efectivos[q]?.length ?? 0) > 0)
    .map((q) => ({ valor: q, casos: 0, operadores: efectivos[q] ?? [] }));
  return [...conCasos, ...sinCasos];
}

/** La asignación con los operadores efectivos escritos: así el PUT no depende de la regla de la cuota única. */
function conOperadores(c: ConfigDelReparto, asignacion: AsignacionTelefonica, cuota: string, ops: string[]): AsignacionTelefonica {
  const efectivos = operadoresEfectivos(c, asignacion);
  return { ...asignacion, operadores_por_cuota: { ...efectivos, [cuota]: ops } };
}

/** Marca a un operador en una cuota (al final de su lista). `null` si ya la atiende o no es responsable. */
export function marcarOperador(c: ConfigDelReparto, asignacion: AsignacionTelefonica, cuota: string, operador: string): AsignacionTelefonica | null {
  if (!c.responsables.includes(operador)) return null;
  const actuales = operadoresEfectivos(c, asignacion)[cuota] ?? [];
  if (actuales.includes(operador)) return null;
  return conOperadores(c, asignacion, cuota, [...actuales, operador]);
}

/** Quita a un operador de una cuota. `null` si no la atendía. */
export function quitarOperador(c: ConfigDelReparto, asignacion: AsignacionTelefonica, cuota: string, operador: string): AsignacionTelefonica | null {
  const actuales = operadoresEfectivos(c, asignacion)[cuota] ?? [];
  if (!actuales.includes(operador)) return null;
  return conOperadores(c, asignacion, cuota, actuales.filter((o) => o !== operador));
}

/** La carga redondeada a décimos y dentro de 0.1 a 2.0. */
export function redondearCarga(valor: number): number {
  if (!Number.isFinite(valor)) return CARGA_POR_DEFECTO;
  return Math.min(CARGA_MAXIMA, Math.max(CARGA_MINIMA, Math.round(valor * 10) / 10));
}

export function cargaDe(asignacion: AsignacionTelefonica, operador: string): number {
  return asignacion.carga[operador] ?? CARGA_POR_DEFECTO;
}

/** Cambia la carga de un operador. `null` si queda igual. */
export function cambiarCarga(asignacion: AsignacionTelefonica, operador: string, valor: number): AsignacionTelefonica | null {
  const carga = redondearCarga(valor);
  if (carga === cargaDe(asignacion, operador)) return null;
  return { ...asignacion, carga: { ...asignacion.carga, [operador]: carga } };
}

/**
 * Otra variable de cuota. Los operadores marcados eran valores de la variable anterior: se descartan, y la
 * nueva parte sin operadores (sus casos quedan sin asignar hasta marcarlos). `null` si es la misma.
 */
export function cambiarVariable(asignacion: AsignacionTelefonica, variable: string): AsignacionTelefonica | null {
  if (variable === asignacion.variable_cuota) return null;
  return { ...asignacion, variable_cuota: variable, operadores_por_cuota: {} };
}

/** Dos asignaciones que reparten igual: deshacer a mano una edición no deja un cambio sin aplicar. */
export function mismaAsignacion(c: ConfigDelReparto, a: AsignacionTelefonica, b: AsignacionTelefonica): boolean {
  const ops = (x: AsignacionTelefonica) => JSON.stringify(
    Object.entries(operadoresEfectivos(c, x)).filter(([, l]) => l.length).map(([q, l]) => [q, [...l].sort()]).sort(),
  );
  return a.semilla === b.semilla && a.variable_cuota === b.variable_cuota && ops(a) === ops(b)
    && c.responsables.every((o) => cargaDe(a, o) === cargaDe(b, o));
}

/** "Nueva asignación aleatoria": la semilla siguiente. Cambian los casos de cada operador, no las cantidades. */
export function otraSemilla(asignacion: AsignacionTelefonica): AsignacionTelefonica {
  const siguiente = asignacion.semilla >= SEMILLA_MAXIMA ? 1 : asignacion.semilla + 1;
  return { ...asignacion, semilla: siguiente };
}

/** Las filas de la tabla, con las cifras del backend tal cual; una cuota que el operador no atiende vale 0. */
export function filasDelReparto(reparto: RepartoTelefonico, cuotas: readonly string[]): FilaDelReparto[] {
  return reparto.por_operador.map((p) => ({
    operador: p.operador,
    carga: p.carga,
    casos: cuotas.map((q) => p.casos[q] ?? 0),
    total: p.total,
  }));
}

/** "Norte", "Norte y Sur", "Norte, Sur y Centro". */
export function enumerar(valores: readonly string[]): string {
  if (valores.length <= 1) return valores[0] ?? "";
  return `${valores.slice(0, -1).join(", ")} y ${valores[valores.length - 1]}`;
}

/** El aviso de las cuotas sin operadores, o `null` si todas tienen alguno. */
export function avisoSinOperadores(reparto: RepartoTelefonico): string | null {
  if (!reparto.disponible || !reparto.sin_operadores.length) return null;
  return `${enumerar(reparto.sin_operadores)}: sin operadores marcados; sus casos quedan sin asignar.`;
}

/** Hay algún caso con operador: sin ninguno, "Asignar" no tiene qué escribir en Responsable. */
export function hayCasosAsignados(reparto: RepartoTelefonico): boolean {
  return reparto.disponible && reparto.por_operador.some((p) => p.total > 0);
}

/** "1 caso", "576 casos". */
export function conteoDe(n: number, uno: string, varios: string, fmt: (n: number) => string): string {
  return `${fmt(n)} ${n === 1 ? uno : varios}`;
}
