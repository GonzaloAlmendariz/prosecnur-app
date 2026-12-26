import type { MonitoreoState } from "../../../api/monitoreo";
import type { EstadoDelModo } from "../shell/BarraDelModo";
import * as formatoFecha from "../../../lib/formatoFecha";

/**
 * Piezas de la barra del modo que no dependen del modo: el corte corto y la
 * píldora de estado. Nacieron en `profiles/telefonico/navegacion/barraTelefonica.ts`;
 * viven aquí para que Acreditación (y quien siga) no copie ni importe del
 * perfil telefónico.
 */

/** Lima va en UTC−5 todo el año: no tiene horario de verano. */
const DESFASE_LIMA_MS = 5 * 3_600_000;

export type PartesDeLima = { dia: string; mes: string; anio: string; hora: string; minuto: string };

/**
 * Día, mes, año de dos cifras, hora y minuto de una marca del motor en la hora de Lima, la misma de la hoja
 * del cliente y del PDF. Una marca sin zona ("2026-11-16 18:10") se toma como ya local, como hace Salidas; una
 * con zona ("…T23:10:00Z") se pasa a Lima. No depende del huso del equipo ni del ICU del entorno.
 */
export function partesDeLima(valor: string | null | undefined): PartesDeLima | null {
  const texto = String(valor ?? "").trim();
  if (!texto) return null;
  const dos = (n: number) => String(n).padStart(2, "0");
  const conZona = /([zZ]|[+-]\d{2}:?\d{2})$/.test(texto);
  const local = texto.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!conZona && local) {
    return { dia: local[3], mes: local[2], anio: local[1].slice(2), hora: local[4] ?? "00", minuto: local[5] ?? "00" };
  }
  const fecha = new Date(texto);
  if (Number.isNaN(fecha.getTime())) return null;
  const lima = new Date(fecha.getTime() - DESFASE_LIMA_MS);
  return {
    dia: dos(lima.getUTCDate()),
    mes: dos(lima.getUTCMonth() + 1),
    anio: dos(lima.getUTCFullYear() % 100),
    hora: dos(lima.getUTCHours()),
    minuto: dos(lima.getUTCMinutes()),
  };
}

/** "27/07/26 09:04": el corte como sale en la hoja que recibe el cliente. En la app se usa `corteCorto`. */
export function corteDeLaHoja(valor: string | null | undefined): string {
  const texto = String(valor ?? "").trim();
  const p = partesDeLima(texto);
  return p ? `${p.dia}/${p.mes}/${p.anio} ${p.hora}:${p.minuto}` : texto;
}

/** "27 jul, 09:04" en hora de Lima. Un valor que no es fecha vuelve tal cual. */
export function corteCorto(valor: string | null | undefined): string {
  const texto = String(valor ?? "").trim();
  return formatoFecha.fechaYHora(formatoFecha.enLima(texto)) || texto;
}

/** "2 jul": día y mes de Lima. Vacío si no es fecha. */
export function diaYMesDeLima(valor: string | null | undefined): string {
  return formatoFecha.fechaCorta(formatoFecha.enLima(valor));
}

/** Lo que la píldora necesita saber del corte vigente. */
export type CorteDelEstado = Pick<Partial<MonitoreoState>, "synced_at" | "aviso_fuentes_vacias" | "cambios_del_corte" | "ultima_actualizacion"> & {
  config?: { strategy_phases?: ReadonlyArray<{ end_date?: string | null }> | null } | null;
  acreditacion?: { modo_trabajo?: string | null } | null;
};

/** Un corte de ayer es normal en campo; desde este número de días, la cabecera dice su antigüedad. */
export const DIAS_DE_CORTE_ANTIGUO = 2;

const DIA_MS = 86_400_000;

function diaDeLima(valor: string | null | undefined): number | null {
  const p = partesDeLima(valor);
  return p ? Date.UTC(2000 + Number(p.anio), Number(p.mes) - 1, Number(p.dia)) : null;
}

/** Días de calendario, en Lima, entre el corte y `ahora`; `null` si no hay corte con fecha. */
export function diasDesdeElCorte(corte: string | null | undefined, ahora: Date = new Date()): number | null {
  const dia = diaDeLima(corte);
  const hoy = diaDeLima(ahora.toISOString());
  return dia == null || hoy == null ? null : Math.max(0, Math.round((hoy - dia) / DIA_MS));
}

/** El campo cerró: se marcó el cierre o el corte ya incluye el último día declarado. */
function esCorteFinal(corte: CorteDelEstado): boolean {
  if (corte.acreditacion?.modo_trabajo === "cierre_campo") return true;
  const cierres = (corte.config?.strategy_phases ?? []).map((fase) => diaDeLima(fase.end_date)).filter((dia): dia is number => dia != null);
  const dia = diaDeLima(corte.synced_at);
  return cierres.length > 0 && dia != null && dia > Math.max(...cierres);
}

/** Respuestas ya leídas que cambiaron en la plataforma (las nuevas no son un cambio). */
export function respuestasCambiadas(corte: CorteDelEstado | null | undefined): number {
  return (corte?.cambios_del_corte?.filas ?? []).filter((fila) => fila.clave !== "nuevas").reduce((suma, fila) => suma + fila.respuestas, 0);
}

/** "Al día" dice que el corte vale para hoy: antes solo miraba que no hubiera errores. */
function estadoDelCorte(corte: CorteDelEstado, ahora: Date): EstadoDelModo {
  if (corte.ultima_actualizacion?.leyo === false) return { clave: "sin-lectura" };
  if (corte.aviso_fuentes_vacias?.tono === "atencion" && corte.aviso_fuentes_vacias.modo === "incremental") {
    return { clave: "sin-comprobar", detalle: corte.aviso_fuentes_vacias.mensaje };
  }
  const dias = diasDesdeElCorte(corte.synced_at, ahora);
  const final = esCorteFinal(corte);
  if (!final && dias != null && dias >= DIAS_DE_CORTE_ANTIGUO) return { clave: "antiguo", dias };
  const respuestas = respuestasCambiadas(corte);
  if (respuestas > 0) return { clave: "con-cambios", respuestas };
  return final ? { clave: "final" } : { clave: "al-dia" };
}

export function estadoDelModo({
  actualizando,
  cargando,
  hayEstado,
  generationStatus,
  pendienteDeRecalcular,
  error,
  corte,
  ahora = new Date(),
}: {
  actualizando: boolean;
  cargando: boolean;
  hayEstado: boolean;
  generationStatus: string;
  pendienteDeRecalcular: boolean;
  error: string;
  /** El estado leído del motor: fecha del corte, cierre del campo y resultado de la última lectura. */
  corte?: CorteDelEstado | null;
  ahora?: Date;
}): EstadoDelModo {
  if (actualizando) return { clave: "actualizando" };
  if (error) return { clave: "fallo", detalle: error };
  if (generationStatus === "failed" || generationStatus === "partial") return { clave: "fallo" };
  if (!hayEstado || cargando) return { clave: "preparando" };
  // Sin un quinto estado (§2a): el tablero aún no refleja los cambios, y el
  // menú lo dice en "Recalcular". La píldora lo nombra "Por recalcular": con
  // "Preparando" parecía que algo seguía corriendo.
  if (pendienteDeRecalcular || generationStatus === "stale") return { clave: "preparando", detalle: "Hay cambios sin recalcular", porRecalcular: true };
  return corte ? estadoDelCorte(corte, ahora) : { clave: "al-dia" };
}
