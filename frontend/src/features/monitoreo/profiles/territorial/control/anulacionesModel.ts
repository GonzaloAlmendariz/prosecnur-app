import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { enumerar } from "../../../../../lib/enumerar";
import { diaYMes, fmt, nombreDeDistrito, numeroDeUmp, rotuloDeAplicador } from "../rotulos";

/**
 * Control › Anulaciones (territorial.md §3.12): qué quedó fuera del conteo por
 * anulación, por distrito y por UMP, y una tarjeta por anulación activa con
 * «Revertir».
 */

export type TarjetaDeAnulacion = {
  id: string;
  titulo: string;
  /** Lo que identifica la anulación sin el alcance, que la tarjeta pinta aparte. */
  quien: string;
  alcance: "produccion" | "caso";
  casos: number | null;
  validos: number | null;
  umps: number | null;
  motivo: string;
  cuando: string;
};

export type UmpAnulada = {
  clave: string;
  ump: string;
  manzana: string;
  distrito: string;
  anuladas: number;
  validasAnuladas: number;
  estadoActual: string;
  /** El estado en una o dos palabras, para la tabla angosta (punto de color y texto corto). */
  estadoCorto: string;
  tono: TonoDeEstado;
};

export type TonoDeEstado = "ok" | "info" | "alerta" | "neutro";

export type ModeloAnulaciones = {
  casosFuera: number;
  umpsAfectadas: number;
  porDistrito: Array<{ distrito: string; casos: number }>;
  activas: TarjetaDeAnulacion[];
  revertidas: number;
  umps: UmpAnulada[];
};

function n(valor: unknown): number | null {
  const numero = Number(valor);
  return valor != null && valor !== "" && Number.isFinite(numero) ? numero : null;
}

function texto(valor: unknown): string {
  return String(valor ?? "").trim();
}

function cuando(fecha: unknown): string {
  const valor = texto(fecha);
  const hora = valor.match(/T(\d{2}:\d{2})/)?.[1] ?? "";
  return valor ? `${diaYMes(valor)}${hora ? `, ${hora}` : ""}` : "Sin fecha";
}

const ESTADO_DE_UMP: Record<string, string> = {
  complete: "Completa",
  exceeded: "Completa",
  subsanada: "Completa con subsanación",
  pending: "Con celda pendiente",
  partial: "Con celda pendiente",
  in_field: "En campo",
  missing: "Sin casos",
};

const ESTADO_CORTO: Record<string, string> = {
  "Completa con subsanación": "Subsanada",
  "Con celda pendiente": "Pendiente",
  "No está en la ruta": "Fuera de ruta",
};

/**
 * Orden de la UMP como número, no como texto (W8: 130, 1301, 131). Un reemplazo
 * ("R66" o "R66.1") va justo después de su titular, y los reemplazos de una
 * misma titular por su número. Lo que no es una UMP numerada va al final.
 */
export function compararUmp(a: string, b: string): number {
  const clave = (ump: string) => {
    const partes = /^(R)?\s*(\d+)(?:\.(\d+))?$/i.exec(ump.trim());
    return partes
      ? { numerada: 0, base: Number(partes[2]), reemplazo: partes[1] ? 1 : 0, orden: Number(partes[3] ?? 0) }
      : { numerada: 1, base: 0, reemplazo: 0, orden: 0 };
  };
  const x = clave(a);
  const y = clave(b);
  return x.numerada - y.numerada
    || x.base - y.base
    || x.reemplazo - y.reemplazo
    || x.orden - y.orden
    || a.localeCompare(b, "es", { numeric: true });
}

function tonoDeEstado(estado: string): TonoDeEstado {
  if (estado === "Completa") return "ok";
  if (estado === "Completa con subsanación") return "info";
  if (estado === "—") return "neutro";
  return "alerta";
}

export function construirAnulaciones(reports: MonitoreoTerritorialDashboard | null | undefined): ModeloAnulaciones {
  const anulaciones = reports?.production_annulments;
  const filas = anulaciones?.rows ?? [];
  const porDistrito = new Map<string, number>();
  for (const fila of filas) {
    const distrito = texto(fila.district) ? nombreDeDistrito(fila.district) : "Sin distrito";
    porDistrito.set(distrito, (porDistrito.get(distrito) ?? 0) + 1);
  }

  const entradas = anulaciones?.entries ?? [];
  const activas: TarjetaDeAnulacion[] = entradas
    .filter((entrada) => entrada.status === "active")
    .map((entrada) => {
      const caso = entrada.scope === "response";
      const quien = caso
        ? `Caso ${texto(entrada.response_label || entrada.response_id).slice(0, 12)}`
        : rotuloDeAplicador(entrada.responsible_label || entrada.responsible_key);
      return {
        id: entrada.id,
        titulo: caso ? quien : `${quien}, producción completa`,
        quien,
        alcance: caso ? "caso" : "produccion",
        casos: n(entrada.impact?.responses_excluded),
        validos: n(entrada.impact?.valid_responses_excluded),
        umps: n(entrada.impact?.umps_affected),
        motivo: texto(entrada.reason),
        cuando: cuando(entrada.created_at),
      };
    });

  const estadoPorUmp = new Map(
    (reports?.route_quota_progress?.ump_groups ?? []).map((grupo) => [numeroDeUmp(grupo.ump), String(grupo.status ?? "")]),
  );
  const conRuta = estadoPorUmp.size > 0;
  const umps: UmpAnulada[] = (anulaciones?.affected_blocks ?? []).map((bloque, indice) => {
    const ump = numeroDeUmp(bloque.ump);
    const estado = estadoPorUmp.get(ump);
    const estadoActual = !conRuta ? "—" : estado == null ? "No está en la ruta" : ESTADO_DE_UMP[estado.toLowerCase()] ?? "En campo";
    return {
      clave: texto(bloque.block_id) || `bloque-${indice}`,
      ump,
      manzana: texto(bloque.manzana),
      distrito: texto(bloque.district) ? nombreDeDistrito(bloque.district) : "Sin distrito",
      anuladas: n(bloque.responses_annulled) ?? 0,
      validasAnuladas: n(bloque.valid_annulled) ?? 0,
      estadoActual,
      estadoCorto: ESTADO_CORTO[estadoActual] ?? estadoActual,
      tono: tonoDeEstado(estadoActual),
    };
  }).sort((a, b) => compararUmp(a.ump, b.ump) || a.manzana.localeCompare(b.manzana, "es", { numeric: true }));

  return {
    casosFuera: Math.round(n(anulaciones?.summary?.annulled_responses) ?? filas.length),
    umpsAfectadas: Math.round(n(anulaciones?.summary?.affected_umps) ?? umps.length),
    porDistrito: [...porDistrito.entries()].map(([distrito, casos]) => ({ distrito, casos }))
      .sort((a, b) => Number(a.distrito === "Sin distrito") - Number(b.distrito === "Sin distrito") || b.casos - a.casos),
    activas,
    revertidas: entradas.filter((entrada) => entrada.status === "reverted").length,
    umps,
  };
}

export function resumenDeTarjeta(tarjeta: TarjetaDeAnulacion): string {
  const partes = [
    tarjeta.casos != null ? `${fmt(tarjeta.casos)} casos` : "",
    tarjeta.validos != null ? `${fmt(tarjeta.validos)} con consentimiento` : "",
    tarjeta.umps != null ? `${fmt(tarjeta.umps)} UMP` : "",
  ].filter(Boolean);
  return enumerar(partes) || "Sin el detalle del impacto";
}
