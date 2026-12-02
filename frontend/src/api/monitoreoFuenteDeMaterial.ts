// monitoreoFuenteDeMaterial.ts: Monitoreo toma el barrido de Material (ADR 0155 §3, etapa 7).
//
// Las fuentes del estado de Monitoreo (`sources` de GET /api/monitoreo/state) pueden traer, desde la etapa 7:
//   origen          "material" (la pestaña del libro de barrido que creó Material, virtual o conectada a mano al
//                   mismo documento) | "manual" (una conexión manual de barrido a otro documento)
//   solo_lectura    la fuente virtual: no está guardada entre las fuentes de Monitoreo
//   url             el Sheets del libro de barrido
//   campaign_id     la campaña de Material dueña del barrido
//   aviso_material  "Distinto al barrido de Material" cuando gana una conexión manual a otro documento
//   barrido_material  [{campaign_id, url, pestana}]: el barrido que Material tiene y no se lee
//
// Se lee con normalización defensiva: una fuente sin estos campos (backend anterior) es una fuente como las de antes.

import { lista, registro, texto } from "./normalizarR";

export type OrigenDeFuente = "material" | "manual";

export type BarridoDeMaterial = { campaign_id: string; url: string; pestana: string };

export type MaterialDeFuente = {
  origen: OrigenDeFuente | null;
  /** La toma de Material: no se renombra, no se cambia su conexión y no se borra desde Monitoreo. */
  deMaterial: boolean;
  /** La fuente virtual, que no está guardada entre las fuentes de Monitoreo. */
  soloLectura: boolean;
  url: string;
  campaignId: string;
  /** El aviso del backend cuando gana una conexión manual distinta; "" si no hay. */
  aviso: string;
  barridosDeMaterial: BarridoDeMaterial[];
};

export const LO_TOMA_DE_MATERIAL = "Lo toma de Material";

function enlaceSeguro(valor: unknown): string {
  const t = texto(valor);
  return /^https:\/\//i.test(t) ? t : "";
}

/** Lo que dice una fuente del estado sobre el barrido de Material. Acepta cualquier valor. */
export function materialDeFuente(fuente: unknown): MaterialDeFuente {
  const o = registro(fuente);
  const crudo = texto(o.origen);
  const origen: OrigenDeFuente | null = crudo === "material" || crudo === "manual" ? crudo : null;
  const soloLectura = o.solo_lectura === true || (Array.isArray(o.solo_lectura) && o.solo_lectura[0] === true);
  return {
    origen,
    deMaterial: origen === "material",
    soloLectura,
    url: enlaceSeguro(o.url),
    campaignId: texto(o.campaign_id),
    aviso: origen === "material" ? "" : texto(o.aviso_material),
    barridosDeMaterial: lista(o.barrido_material)
      .map((b) => ({ campaign_id: texto(b.campaign_id), url: enlaceSeguro(b.url), pestana: texto(b.pestana) }))
      .filter((b) => b.url),
  };
}
