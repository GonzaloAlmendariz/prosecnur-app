import type { TonoToast } from "../../../components/toasterStore";

/**
 * El recibo de «Actualizar» (L25 y §2b): un aviso no bloqueante que dice qué se
 * trajo de cada fuente y si se recalculó. Se arma con lo que devuelve el job
 * —`sync_summary` y `errors` de `/api/monitoreo/sync`, `n_rows` del job de
 * hojas—, no con lo que la interfaz supone que pasó.
 *
 * En una fuente incremental `rows` son las filas nuevas; en una lectura
 * completa, todas las que se leyeron. El recibo dice cuál de las dos es.
 */

export type ReciboDelSync = { tono: TonoToast; mensaje: string; detalle?: string };

type FilaDelResumen = { etiqueta: string; filas: number | null; incremental: boolean };
type ErrorDeFuente = { etiqueta: string; motivo: string };

function miles(n: number) {
  // Agrupación es-PE a mano («1,009»): el locale sin ICU de Node la cambia.
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function texto(valor: unknown) {
  return typeof valor === "string" ? valor.trim() : "";
}

function filasDelResumen(crudo: unknown): FilaDelResumen[] {
  if (!crudo || typeof crudo !== "object") return [];
  const entradas = Array.isArray(crudo) ? crudo : Object.values(crudo as Record<string, unknown>);
  return entradas.flatMap((entrada) => {
    if (!entrada || typeof entrada !== "object") return [];
    const raw = entrada as Record<string, unknown>;
    const filas = Number(raw.rows);
    return [{
      etiqueta: texto(raw.source_label) || texto(raw.source_id) || "Fuente",
      filas: Number.isFinite(filas) ? filas : null,
      incremental: texto(raw.mode) === "incremental",
    }];
  });
}

function erroresDelResultado(crudo: unknown): ErrorDeFuente[] {
  if (!Array.isArray(crudo)) return [];
  return crudo.flatMap((entrada) => {
    if (!entrada || typeof entrada !== "object") return [];
    const raw = entrada as Record<string, unknown>;
    return [{ etiqueta: texto(raw.source_label) || texto(raw.source_id) || "Una fuente", motivo: texto(raw.message) }];
  });
}

function lineaDeFila(fila: FilaDelResumen) {
  if (fila.filas == null) return `${fila.etiqueta}: leída`;
  if (fila.incremental) {
    if (fila.filas === 0) return `${fila.etiqueta}: sin nuevas`;
    return `${fila.etiqueta}: ${miles(fila.filas)} ${fila.filas === 1 ? "nueva" : "nuevas"}`;
  }
  return `${fila.etiqueta}: ${miles(fila.filas)} ${fila.filas === 1 ? "leída" : "leídas"}`;
}

/** Nada se leyó: el corte es el anterior y se dice por qué falló cada fuente. */
function reciboSinLectura(errores: ErrorDeFuente[]): ReciboDelSync {
  const causas = errores.map(({ etiqueta, motivo }) => (motivo ? `${etiqueta}: ${motivo.replace(/[.\s]+$/, "")}` : `${etiqueta}: falló`));
  return { tono: "error", mensaje: "No se pudo actualizar", detalle: `${causas.join(". ")}. El corte anterior no cambió` };
}

/** Recibo de `/api/monitoreo/sync`. `recalculo` dice si la relectura del estado funcionó. */
export function reciboDeSync(resultado: unknown, recalculo: { ok: true } | { ok: false; mensaje: string }): ReciboDelSync {
  const raw = resultado && typeof resultado === "object" ? resultado as Record<string, unknown> : {};
  const filas = filasDelResumen(raw.sync_summary);
  const errores = erroresDelResultado(raw.errors);
  const partes = [
    ...filas.map(lineaDeFila),
    ...errores.map((error) => `${error.etiqueta}: falló`),
  ];
  if (!filas.length && errores.length) return reciboSinLectura(errores);
  if (!recalculo.ok) {
    return { tono: "error", mensaje: "Se trajo, pero falló el recálculo", detalle: [partes.join(", "), recalculo.mensaje].filter(Boolean).join(". ") };
  }
  // Lo leído es una lista; el recálculo es otro dato y va en su propia frase.
  const detalle = [partes.join(", "), "Recalculado"].filter(Boolean).join(". ");
  return errores.length
    ? { tono: "aviso", mensaje: "Actualizado en parte", detalle }
    : { tono: "exito", mensaje: "Actualizado", detalle };
}

/** Recibo del job de hojas (`/api/monitoreo/sheets/sync`), que sólo devuelve el total. */
export function reciboDeHojas(resultado: unknown, cuantas: number, recalculo: { ok: true } | { ok: false; mensaje: string }): ReciboDelSync {
  const raw = resultado && typeof resultado === "object" ? resultado as Record<string, unknown> : {};
  const ultima = (raw.state as { ultima_actualizacion?: { leyo?: boolean; fuentes?: { nombre?: string; motivo?: string }[] } | null } | undefined)?.ultima_actualizacion;
  if (ultima?.leyo === false) {
    return reciboSinLectura((ultima.fuentes ?? []).map((fuente) => ({ etiqueta: texto(fuente.nombre) || "Una fuente", motivo: texto(fuente.motivo) })));
  }
  const filas = Number(raw.n_rows);
  const hojas = cuantas === 1 ? "1 hoja de Sheets" : `${cuantas} hojas de Sheets`;
  const leidas = Number.isFinite(filas) ? `${hojas}: ${miles(filas)} registros` : hojas;
  if (!recalculo.ok) {
    return { tono: "error", mensaje: "Se trajo, pero falló el recálculo", detalle: [leidas, recalculo.mensaje].filter(Boolean).join(". ") };
  }
  return { tono: "exito", mensaje: "Actualizado", detalle: `${leidas}. Recalculado` };
}

export function reciboDeRecalcular(
  recalculo: { ok: true } | { ok: false; mensaje: string },
  motivo: "configuracion" | "fuentes" | "al_dia" = "configuracion",
): ReciboDelSync {
  if (!recalculo.ok) return { tono: "error", mensaje: "No se pudo recalcular", detalle: recalculo.mensaje };
  if (motivo === "fuentes") {
    return {
      tono: "aviso",
      mensaje: "Faltan leer las fuentes",
      detalle: "Una fuente se agregó o cambió desde la última lectura: usa \"Traer lo nuevo\" para incluir sus respuestas.",
    };
  }
  return { tono: "exito", mensaje: "Tablero recalculado", detalle: "Sin traer nada" };
}

export function reciboDeFallo(mensaje: string): ReciboDelSync {
  return { tono: "error", mensaje: "No se pudo actualizar", detalle: mensaje };
}
