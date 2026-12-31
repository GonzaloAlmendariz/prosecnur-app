// monitoreoTelefonico.ts — decisiones propias de Monitoreo › Telefónico (T9).
//
// Control › Discrepancias: el supervisor decide si una efectiva de Kobo que la
// hoja no marca «Efectivo» cuenta o no cuenta (P1–P2). La decisión se guarda en
// `monitoreo_profile.reconciliation_decisions` con nota obligatoria; mientras
// no se decide, la efectiva cuenta. Backend:
// `api/R/monitoreo_telefonico_discrepancias.R`.

import type { MonitoreoManualCaseReconciliation, MonitoreoState } from "./monitoreo";
import { apiFetch, handle, headers } from "./core";

export type DecisionDeDiscrepancia = "cuenta" | "no_cuenta";

export async function apiMonitoreoTelefonicoDecidirDiscrepancia(payload: {
  response_id: string;
  codpulso: string;
  decision: DecisionDeDiscrepancia;
  note: string;
}) {
  return handle<{ ok: true; decision: MonitoreoManualCaseReconciliation; state: MonitoreoState; saved_project: boolean }>(
    await apiFetch("/api/monitoreo/telefonico/discrepancia/decision", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ decision: payload }),
    }),
  );
}

// ---------- Rondas de supervisión (motor: api/R/monitoreo_supervision_rondas.R) ----------

/**
 * Por qué entró un caso a la ronda (`monitoreo_supervision_dirigida.R`): los
 * sospechosos (corta, efectiva sin envío, marcado por el analista) entran
 * siempre; el resto es al azar.
 */
export type MotivoDeSeleccion = "corta" | "efectiva_sin_envio" | "marcado" | "sospecha" | "aleatorio";

/** `sospecha`: sospechoso sin motivo registrado (Origen "sospecha" sin `motivo_seleccion`); el motor nunca lo escribe al seleccionar. */
export const MOTIVOS_DE_SELECCION: readonly MotivoDeSeleccion[] = ["corta", "efectiva_sin_envio", "marcado", "sospecha", "aleatorio"];

/** Casos de una ronda por su motivo (el primero de cada caso). */
export type ConteoPorMotivo = Record<MotivoDeSeleccion, number>;

/** Una ronda guardada, tal como la devuelve el motor (`.monitoreo_supervision_ronda_payload`). */
export type RondaDeSupervisionApi = {
  numero: number;
  generada_el: string;
  semilla: number | null;
  porcentaje: number | null;
  universo: number;
  corte_anterior: string;
  corte: string;
  casos: Array<Record<string, unknown>>;
  reparto: Array<Record<string, unknown>>;
  /** `dirigida` (sospechosos más azar) o `sorteo` (las rondas guardadas antes del 2026-11-17). */
  seleccion: "dirigida" | "sorteo";
  porMotivo: ConteoPorMotivo;
  publicada: { en: string; pestana: string; spreadsheet_id: string; filas: number } | null;
  /** Última lectura de su pestaña «Ronda N»: `leida`, `pestana_borrada` o `sin_pestana`. */
  resultados: { estado: string; leido_el: string; pestana: string } | null;
  /** La campaña telefónica de Material de la ronda ("" si no la trae). */
  corte_campana: string;
  /** Multiactor: el público de la ronda; "" en el telefónico. */
  publico: string;
};

function numeroONulo(valor: unknown): number | null {
  if (valor == null || valor === "" || valor === "NA") return null;
  const n = Number(Array.isArray(valor) ? valor[0] : valor);
  return Number.isFinite(n) ? n : null;
}

function textoDe(valor: unknown): string {
  if (valor == null || valor === "NA") return "";
  return String(Array.isArray(valor) ? (valor[0] ?? "") : valor);
}

function filas(valor: unknown): Array<Record<string, unknown>> {
  return Array.isArray(valor) ? valor.filter((fila): fila is Record<string, unknown> => Boolean(fila) && typeof fila === "object") : [];
}

function objeto(valor: unknown): Record<string, unknown> | null {
  return valor && typeof valor === "object" && !Array.isArray(valor) ? valor as Record<string, unknown> : null;
}

/** Conteo por motivo; lo que falta vale 0. */
export function normalizarConteoPorMotivo(raw: unknown): ConteoPorMotivo {
  const o = objeto(raw) ?? {};
  return {
    corta: numeroONulo(o.corta) ?? 0,
    efectiva_sin_envio: numeroONulo(o.efectiva_sin_envio) ?? 0,
    marcado: numeroONulo(o.marcado) ?? 0,
    sospecha: numeroONulo(o.sospecha) ?? 0,
    aleatorio: numeroONulo(o.aleatorio) ?? 0,
  };
}

/** Normalizador defensivo: Plumber manda escalares como vectores de largo uno y `{}` por `NULL`. */
export function normalizarRondasDeSupervision(raw: unknown): RondaDeSupervisionApi[] {
  const lista = Array.isArray(raw) ? raw : [];
  return lista.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const r = item as Record<string, unknown>;
    const numero = numeroONulo(r.numero);
    if (numero == null) return [];
    const pub = r.publicada && typeof r.publicada === "object" && !Array.isArray(r.publicada) ? r.publicada as Record<string, unknown> : null;
    const leida = r.resultados && typeof r.resultados === "object" && !Array.isArray(r.resultados) ? r.resultados as Record<string, unknown> : null;
    return [{
      numero,
      generada_el: textoDe(r.generada_el),
      semilla: numeroONulo(r.semilla),
      porcentaje: numeroONulo(r.porcentaje),
      universo: numeroONulo(r.universo) ?? 0,
      corte_anterior: textoDe(r.corte_anterior),
      corte: textoDe(r.corte),
      casos: filas(r.casos),
      reparto: filas(r.reparto),
      seleccion: textoDe(r.seleccion) === "dirigida" ? "dirigida" as const : "sorteo" as const,
      porMotivo: normalizarConteoPorMotivo(r.por_motivo),
      publicada: pub && textoDe(pub.pestana) ? {
        en: textoDe(pub.en), pestana: textoDe(pub.pestana), spreadsheet_id: textoDe(pub.spreadsheet_id), filas: numeroONulo(pub.filas) ?? 0,
      } : null,
      resultados: leida && textoDe(leida.estado) ? {
        estado: textoDe(leida.estado), leido_el: textoDe(leida.leido_el), pestana: textoDe(leida.pestana),
      } : null,
      corte_campana: textoDe(r.corte_campana),
      publico: textoDe(r.publico),
    }];
  }).sort((a, b) => a.numero - b.numero);
}

export async function apiSupervisionRondas() {
  const raw = await handle<{ ok: true; schema: string; rondas: unknown }>(
    await apiFetch("/api/monitoreo/telefonico/supervision/rondas", { headers: headers() }),
  );
  return { ok: true as const, rondas: normalizarRondasDeSupervision(raw.rondas) };
}

/**
 * Genera y guarda la ronda siguiente. Sin porcentaje, el motor usa 30 %.
 * `talCual`: en un proyecto sin rondas guardadas, guarda la Ronda 1 sin
 * guardar (el sorteo de antes) idéntica.
 */
export async function apiSupervisionNuevaRonda(payload: { porcentaje?: number | null; agregados?: string[]; semilla?: number; talCual?: boolean; publico?: string; corte?: CorteElegido | null }) {
  const raw = await handle<{ ok: true; ronda: unknown; rondas: unknown; marcados?: unknown; supervisados?: unknown; state?: MonitoreoState }>(
    await apiFetch("/api/monitoreo/telefonico/supervision/ronda", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        ...(payload.porcentaje != null ? { porcentaje: payload.porcentaje } : {}),
        agregados: payload.agregados ?? [],
        ...(payload.semilla != null ? { semilla: payload.semilla } : {}),
        ...(payload.talCual ? { tal_cual: true } : {}),
        // Multiactor: cada ronda sale de un público telefónico.
        ...(payload.publico ? { publico: payload.publico } : {}),
        // La ronda de un corte de Material: solo las efectivas de sus días.
        ...(payload.corte ? { corte_id: payload.corte.id, campana: payload.corte.campana } : {}),
      }),
    }),
  );
  return {
    ok: true as const,
    rondas: normalizarRondasDeSupervision(raw.rondas),
    marcados: normalizarMarcadosDeSupervision(raw.marcados),
    supervisados: normalizarSupervisados(raw.supervisados),
    // El motor ya no rearma el estado al guardar la ronda: el frente lo pide detrás.
    state: raw.state && typeof raw.state === "object" ? raw.state : null,
  };
}

/** Vista previa de la ronda siguiente: la misma selección que guardaría el motor, sin guardarla. */
export type PreviaDeRonda = {
  numero: number;
  porcentaje: number;
  /** Efectivas nuevas desde la última ronda. */
  universo: number;
  /** ceil(porcentaje × universo): lo que la ronda llena antes de crecer por los sospechosos. */
  tamano: number;
  casos: number;
  porMotivo: ConteoPorMotivo;
  /** Marcados que además son cortos o sin envío: `porMotivo` los cuenta ahí y no en `marcado`. */
  marcadosConSospecha?: number;
  /** Reparto del azar por operador. */
  reparto: Array<{ enumerador: string; efectivas: number; casos: number; minimo: boolean }>;
  avisos: string[];
};

export function normalizarPreviaDeRonda(raw: unknown): PreviaDeRonda | null {
  const p = objeto(raw);
  const numero = p ? numeroONulo(p.numero) : null;
  if (!p || numero == null) return null;
  return {
    numero,
    porcentaje: numeroONulo(p.porcentaje) ?? 0,
    universo: numeroONulo(p.universo) ?? 0,
    tamano: numeroONulo(p.tamano) ?? 0,
    casos: numeroONulo(p.casos) ?? 0,
    porMotivo: normalizarConteoPorMotivo(p.por_motivo),
    marcadosConSospecha: numeroONulo(p.marcados_con_sospecha) ?? 0,
    reparto: filas(p.reparto).map((fila) => ({
      enumerador: textoDe(fila.Enumerador),
      efectivas: numeroONulo(fila.Efectivas) ?? 0,
      casos: numeroONulo(fila.Casos) ?? 0,
      minimo: fila["Mínimo"] === true || /^(true|sí|si)$/i.test(textoDe(fila["Mínimo"])),
    })),
    avisos: (Array.isArray(p.avisos) ? p.avisos : []).map((aviso) => textoDe(aviso)).filter(Boolean),
  };
}

export async function apiSupervisionPreviaRonda(payload: { porcentaje: number; agregados?: string[]; publico?: string; corte?: CorteElegido | null }, init?: { signal?: AbortSignal }) {
  const raw = await handle<{ ok: true; previa: unknown }>(
    await apiFetch("/api/monitoreo/telefonico/supervision/ronda/previa", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        porcentaje: payload.porcentaje,
        agregados: payload.agregados ?? [],
        ...(payload.publico ? { publico: payload.publico } : {}),
        ...(payload.corte ? { corte_id: payload.corte.id, campana: payload.corte.campana } : {}),
      }),
      signal: init?.signal,
    }),
  );
  return normalizarPreviaDeRonda(raw.previa);
}

// ---------- Cortes de Material (motor: api/R/monitoreo_supervision_cortes_material.R) ----------

/** El corte que se manda con la ronda: su id y su campaña telefónica. */
export type CorteElegido = { id: string; campana: string };

/** Un corte de supervisión que definió Material: unos días de encuestas de una campaña telefónica. */
export type CorteDeMaterial = CorteElegido & {
  campanaNombre: string;
  /** Multiactor: el público de la campaña (id o rótulo); "" si no lo declara. */
  publico: string;
  desde: string;
  hasta: string;
  /** La ronda que ya eligió los casos de este corte, o null. */
  ronda: number | null;
};

export function normalizarCortesDeMaterial(raw: unknown): CorteDeMaterial[] {
  return filas(raw).flatMap((fila) => {
    const id = textoDe(fila.id).trim();
    const campana = textoDe(fila.campana).trim();
    if (!id || !campana) return [];
    const ronda = Number(fila.ronda);
    return [{
      id, campana, campanaNombre: textoDe(fila.campana_nombre), publico: textoDe(fila.publico),
      desde: textoDe(fila.desde), hasta: textoDe(fila.hasta),
      ronda: fila.ronda != null && Number.isFinite(ronda) ? ronda : null,
    }];
  });
}

export async function apiSupervisionCortesDeMaterial(init?: { signal?: AbortSignal }): Promise<CorteDeMaterial[]> {
  const raw = await handle<{ ok: true; cortes: unknown }>(
    await apiFetch("/api/monitoreo/telefonico/supervision/cortes", { headers: headers(), signal: init?.signal }),
  );
  return normalizarCortesDeMaterial(raw.cortes);
}

// ---------- Casos marcados para supervisar (motor: api/R/monitoreo_supervision_marcados.R) ----------

/** Un caso que el analista marcó y que todavía no entró a una ronda. */
export type MarcadoDeSupervision = { codigo: string; nota: string; marcadoEn: string };

export function normalizarMarcadosDeSupervision(raw: unknown): MarcadoDeSupervision[] {
  return filas(raw).flatMap((fila) => {
    const codigo = textoDe(fila.codigo).trim();
    return codigo ? [{ codigo, nota: textoDe(fila.nota), marcadoEn: textoDe(fila.marcado_en) }] : [];
  });
}

/** Un caso que ya salió en una ronda guardada: se muestra con su ronda y no se ofrece marcar. */
export type SupervisadoEnRonda = { codigo: string; ronda: number };

export function normalizarSupervisados(raw: unknown): SupervisadoEnRonda[] {
  return filas(raw).flatMap((fila) => {
    const codigo = textoDe(fila.codigo).trim();
    const ronda = numeroONulo(fila.ronda);
    return codigo && ronda != null ? [{ codigo, ronda }] : [];
  });
}

const RUTA_MARCADOS = "/api/monitoreo/telefonico/supervision/marcados";

export async function apiSupervisionMarcados() {
  const raw = await handle<{ ok: true; marcados: unknown; supervisados?: unknown }>(await apiFetch(RUTA_MARCADOS, { headers: headers() }));
  return { marcados: normalizarMarcadosDeSupervision(raw.marcados), supervisados: normalizarSupervisados(raw.supervisados) };
}

/** Marca un caso; marcarlo otra vez no lo duplica y la nota nueva reemplaza a la anterior. */
export async function apiSupervisionMarcar(payload: { codigo: string; nota?: string }) {
  const raw = await handle<{ ok: true; marcados: unknown }>(
    await apiFetch(RUTA_MARCADOS, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload.nota != null ? payload : { codigo: payload.codigo }),
    }),
  );
  return normalizarMarcadosDeSupervision(raw.marcados);
}

export async function apiSupervisionDesmarcar(codigo: string) {
  const raw = await handle<{ ok: true; quitado: unknown; marcados: unknown }>(
    await apiFetch(RUTA_MARCADOS, {
      method: "DELETE",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ codigo }),
    }),
  );
  return normalizarMarcadosDeSupervision(raw.marcados);
}

/** Marca varios casos en un pedido. Los que no se pueden marcar vuelven en `omitidos` con su motivo. */
export async function apiSupervisionMarcarVarios(codigos: string[]) {
  const raw = await handle<{ ok: true; marcados: unknown; omitidos: unknown }>(
    await apiFetch(RUTA_MARCADOS, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ codigos }),
    }),
  );
  return {
    marcados: normalizarMarcadosDeSupervision(raw.marcados),
    omitidos: filas(raw.omitidos).map((item) => ({ codigo: textoDe(item.codigo), motivo: textoDe(item.motivo) })),
  };
}

export async function apiSupervisionDesmarcarVarios(codigos: string[]) {
  const raw = await handle<{ ok: true; marcados: unknown }>(
    await apiFetch(RUTA_MARCADOS, {
      method: "DELETE",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ codigos }),
    }),
  );
  return normalizarMarcadosDeSupervision(raw.marcados);
}

export async function apiSupervisionPublicarRonda(payload: { numero: number; preguntas: string[] }) {
  const raw = await handle<{ ok: true; ronda: unknown; rondas: unknown; state: MonitoreoState }>(
    await apiFetch("/api/monitoreo/telefonico/supervision/ronda/publicar", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }),
  );
  return { ok: true as const, rondas: normalizarRondasDeSupervision(raw.rondas), state: raw.state };
}

/**
 * Lee (sólo lectura) las pestañas «Ronda N» de la hoja de supervisión y guarda
 * en cada ronda sus resultados; avisa de las rondas cuya pestaña se borró.
 */
export async function apiSupervisionLeerResultados() {
  const raw = await handle<{ ok: true; leidas: unknown; avisos: unknown; rondas: unknown; state: MonitoreoState }>(
    await apiFetch("/api/monitoreo/telefonico/supervision/resultados/leer", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: "{}",
    }),
  );
  const avisos = (Array.isArray(raw.avisos) ? raw.avisos : []).map((aviso) => textoDe(aviso)).filter(Boolean);
  return {
    ok: true as const,
    leidas: numeroONulo(raw.leidas) ?? 0,
    avisos,
    rondas: normalizarRondasDeSupervision(raw.rondas),
    state: raw.state,
  };
}
