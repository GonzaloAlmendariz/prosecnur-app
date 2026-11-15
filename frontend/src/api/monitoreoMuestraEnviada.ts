// monitoreoMuestraEnviada.ts — la muestra viva de Hojas de ruta contra la foto
// que se envió a Material (I4, Monitoreo › Territorial › Insumos › Conexiones).
//
// Contrato: GET /api/monitoreo/territorial/muestra-enviada
// (`api/R/monitoreo_territorial_muestra_enviada.R`). Solo lectura: Monitoreo y
// Material miden contra la muestra enviada (ADR 0118 §3, enmienda 2026-11-01);
// esto dice si la de Hojas de ruta ya es otra, cuándo se volvió a sortear y
// cuándo se envió la que se mide.
//
// Normalizador defensivo: Plumber serializa con auto_unbox (lista de uno como
// valor suelto, escalar como vector de largo uno, NA como null).

import { apiFetch, handle, headers } from "./core";
import { enteroONulo, registro, texto } from "./normalizarR";

export type EstadoDeMuestraEnviada = "igual" | "distinta" | "sin_envio" | "sin_muestra" | "cuotas";

/** Contra qué mide Monitoreo: la muestra enviada o, sin envío, la muestra viva de Hojas de ruta (ADR 0118). */
export type FuenteDeMuestraEnviada = "envio" | "viva";

export type MuestraEnviada = {
  estado: EstadoDeMuestraEnviada;
  phase: string;
  enviadoAt: string;
  semillaEnviada: number | null;
  semillaViva: number | null;
  umpEnviadas: number;
  umpVivas: number;
  entran: string[];
  salen: string[];
  /** Manzanas que siguen en la muestra pero cambiaron de papel (titular ↔ reemplazo). */
  cambianRol: string[];
  /** UMP afectadas: las que entran, las que salen y las que cambian de papel. */
  cambian: number;
  texto: string;
  fuente: FuenteDeMuestraEnviada;
};

const ESTADOS: readonly EstadoDeMuestraEnviada[] = ["igual", "distinta", "sin_envio", "sin_muestra", "cuotas"];

function ids(value: unknown): string[] {
  const valores = Array.isArray(value) ? value : value == null || typeof value === "object" ? [] : [value];
  return valores.map(texto).filter(Boolean);
}

export function normalizeMuestraEnviada(raw: unknown): MuestraEnviada {
  const r = registro(raw);
  const crudo = texto(r.estado) as EstadoDeMuestraEnviada;
  const estado = ESTADOS.includes(crudo) ? crudo : "sin_envio";
  const fuente = texto(r.fuente);
  return {
    estado,
    phase: texto(r.phase),
    enviadoAt: texto(r.enviado_at),
    semillaEnviada: enteroONulo(r.semilla_enviada),
    semillaViva: enteroONulo(r.semilla_viva),
    umpEnviadas: enteroONulo(r.ump_enviadas) ?? 0,
    umpVivas: enteroONulo(r.ump_vivas) ?? 0,
    entran: ids(r.entran),
    salen: ids(r.salen),
    cambianRol: ids(r.cambian_rol),
    cambian: enteroONulo(r.cambian) ?? 0,
    texto: texto(r.texto),
    // Un backend anterior no publica `fuente`: sin envío, la fuente es la muestra viva.
    fuente: fuente === "viva" || fuente === "envio" ? fuente : estado === "sin_envio" ? "viva" : "envio",
  };
}

export async function getMonitoreoTerritorialMuestraEnviada(): Promise<MuestraEnviada> {
  return normalizeMuestraEnviada(
    await handle<unknown>(await apiFetch("/api/monitoreo/territorial/muestra-enviada", { headers: headers() })),
  );
}
