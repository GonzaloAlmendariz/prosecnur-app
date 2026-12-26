// El material impreso de cada encuestador (`/api/recopiladores/campaigns/territorial/por-encuestador`,
// collection_territorial_por_encuestador.R) y los reemplazos puntuales ya entregados
// (`.../territorial/reemplazos`, collection_territorial_reemplazos.R). ADR 0170.

import { apiFetch, handle, headers } from "./core";
import type { JobStart } from "./jobs";
import type { TipoDeEnvio } from "./materialTerritorial";

export type PiezaPorEncuestador = "relacion" | "carta" | "fichas" | "conteo" | "ruteo" | "consolidados";
/** `cambio`: lo que lleva la persona cambió después de generar su material. */
export type EstadoDelMaterial = "sin_generar" | "al_dia" | "cambio";

export type OpcionesPorEncuestador = { piezas: PiezaPorEncuestador[]; con_reemplazos: boolean; doble_cara: boolean };

export type PersonaConMaterial = {
  codigo: string;
  nombre: string;
  titulares: number;
  reemplazos: number;
  encuestas: number;
  distritos: string[];
  umps: string[];
  estado: EstadoDelMaterial;
  generado_en: string;
  /** Unidades que recibió después de generar su material, y las que ya no lleva. */
  entran: string[];
  salen: string[];
};

export type MaterialPorEncuestador = {
  kind: TipoDeEnvio;
  stale: boolean;
  equipo: number;
  titulares: number;
  sin_encuestador: number;
  opciones: OpcionesPorEncuestador;
  personas: PersonaConMaterial[];
};

export type ReemplazoEntregado = {
  id_manzana: string;
  label: string;
  titular_id: string;
  titular_label: string;
  distrito: string;
  zona: string;
  manzana: string;
  motivo: string;
  en: string;
  /** `false`: se envió otra muestra y su titular ya no está. */
  vigente: boolean;
};

const PIEZAS: readonly PiezaPorEncuestador[] = ["relacion", "carta", "fichas", "conteo", "ruteo", "consolidados"];
const RUTA = "/api/recopiladores/campaigns/territorial";

const uno = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const registro = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === null || v === undefined || typeof v === "object" ? [] : [v]);
const texto = (v: unknown): string => { const x = uno(v); return typeof x === "string" ? x : ""; };
const entero = (v: unknown): number => { const x = uno(v); return typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0; };
const textos = (v: unknown): string[] => lista(v).map(texto).filter(Boolean);

export function normalizarMaterialPorEncuestador(crudo: unknown): MaterialPorEncuestador {
  const o = registro(crudo);
  const op = registro(o.opciones);
  if (!Array.isArray(o.personas)) throw new Error("El backend devolvió un reparto por encuestador inválido.");
  return {
    kind: texto(o.kind) === "cuotas" ? "cuotas" : "ump",
    stale: uno(o.stale) === true,
    equipo: entero(o.equipo),
    titulares: entero(o.titulares),
    sin_encuestador: entero(o.sin_encuestador),
    opciones: {
      piezas: PIEZAS.filter((p) => textos(op.piezas).includes(p)),
      con_reemplazos: uno(op.con_reemplazos) !== false,
      doble_cara: uno(op.doble_cara) !== false,
    },
    personas: o.personas.map(registro).filter((p) => texto(p.codigo)).map((p) => {
      const estado = texto(p.estado);
      return {
        codigo: texto(p.codigo),
        nombre: texto(p.nombre),
        titulares: entero(p.titulares),
        reemplazos: entero(p.reemplazos),
        encuestas: entero(p.encuestas),
        distritos: textos(p.distritos),
        umps: textos(p.umps),
        estado: estado === "al_dia" || estado === "cambio" ? estado : "sin_generar",
        generado_en: texto(p.generado_en),
        entran: textos(p.entran),
        salen: textos(p.salen),
      };
    }),
  };
}

export function normalizarReemplazosEntregados(crudo: unknown): ReemplazoEntregado[] {
  return lista(registro(crudo).reemplazos).map(registro).filter((r) => texto(r.id_manzana)).map((r) => ({
    id_manzana: texto(r.id_manzana),
    label: texto(r.label),
    titular_id: texto(r.titular_id),
    titular_label: texto(r.titular_label),
    distrito: texto(r.distrito),
    zona: texto(r.zona),
    manzana: texto(r.manzana),
    motivo: texto(r.motivo),
    en: texto(r.en),
    vigente: uno(r.vigente) === true,
  }));
}

const deLaCampana = (campaignId: string) => new URLSearchParams({ id: campaignId }).toString();
const enviar = async (ruta: string, cuerpo: Record<string, unknown>) => handle<unknown>(
  await apiFetch(ruta, { method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(cuerpo) }),
);

export async function apiMaterialPorEncuestador(campaignId: string): Promise<MaterialPorEncuestador> {
  return normalizarMaterialPorEncuestador(await handle<unknown>(await apiFetch(`${RUTA}/por-encuestador?${deLaCampana(campaignId)}`, { headers: headers() })));
}

/** Arranca el trabajo: un PDF si es una persona, un ZIP con uno por persona si son varias. Sin `codigos`, todas. */
export async function apiGenerarMaterialPorEncuestador(campaignId: string, codigos: readonly string[], opciones: OpcionesPorEncuestador, soloCambios = false): Promise<JobStart> {
  return (await enviar(`${RUTA}/por-encuestador`, { id: campaignId, codigos, ...opciones, solo_cambios: soloCambios })) as JobStart;
}

export async function apiReemplazosEntregados(campaignId: string): Promise<ReemplazoEntregado[]> {
  return normalizarReemplazosEntregados(await handle<unknown>(await apiFetch(`${RUTA}/reemplazos?${deLaCampana(campaignId)}`, { headers: headers() })));
}

/** Quita del registro un reemplazo que no se usó; con `restaurar`, lo devuelve. */
export async function apiQuitarReemplazoEntregado(campaignId: string, idManzana: string, restaurar = false): Promise<ReemplazoEntregado[]> {
  return normalizarReemplazosEntregados(await enviar(`${RUTA}/reemplazos/quitar`, { id: campaignId, id_manzana: idManzana, restaurar }));
}
