// materialTelefonicaCasos.ts: revisión de los casos de la campaña telefónica (collection_telefonica_casos.R).
//
//   GET  /api/recopiladores/campaigns/telefonica/casos-revision?id=
//   POST /api/recopiladores/campaigns/telefonica/hoja-conservar   {id, huella}

import { apiFetch, handle, headers } from "./core";

export type CasoRevisado = {
  caso: string;
  nombre: string;
  telefonos: string[];
  responsable: string;
  /** Solo en el ejemplo: el valor de cada campo del guion que sale de una columna del libro. */
  datos?: Record<string, string>;
};
export type RevisionDeCasos = {
  /** Falso si no se pudo comprobar; `causa` dice por qué. */
  disponible: boolean;
  causa: string;
  casos: number;
  /** Los primeros 500. */
  lista: CasoRevisado[];
};
export type DiferenciaConLaHoja = { cuota: string; enLaHoja: string; casos: number; enMaterial: string[] };
export type RepartoDeLaHoja = {
  disponible: boolean;
  casos: number;
  leidos: number;
  diferencias: DiferenciaConLaHoja[];
  /** Operadores por cuota según la hoja, de más a menos casos. */
  propuesta: Record<string, string[]>;
  /** Personas de la hoja que no están en Operadores. */
  nuevos: string[];
  huella: string;
  /** Se decidió conservar el reparto de Material frente a esta misma diferencia. */
  conservado: boolean;
  leidaEn: string;
};
/** Lo que cambió en los casos desde la última entrega al equipo (collection_telefonica_entrega.R). */
export type CambiosSinEntregar = {
  desde: string;
  total: number;
  nuevos: number;
  retirados: number;
  retiradosConLlamadas: number;
  otroOperador: number;
  corregidos: number;
};
/** Una fila del libro: columna y valor. */
export type FilaDelLibro = Record<string, string>;
export type RevisionTelefonica = {
  disponible: boolean;
  causa: string;
  total: number;
  /** Las primeras filas del libro, en su orden. */
  primeras: FilaDelLibro[];
  /** Un caso con nombre y teléfono, para la vista previa del guion. */
  ejemplo: CasoRevisado | null;
  sinTelefono: RevisionDeCasos;
  repetidos: RevisionDeCasos;
  /** Casos de muestra de una cuota sin operadores; `null` si la campaña no tiene operadores. */
  sinAsignar: RevisionDeCasos | null;
  /** `null` en un estudio sin otro canal. */
  respondieron: RevisionDeCasos | null;
  reparto: RepartoDeLaHoja;
  /** `null` si la base de esta ronda todavía no se entregó. */
  sinEntregar: CambiosSinEntregar | null;
};

type Registro = Record<string, unknown>;
const registro = (v: unknown): Registro => (v && typeof v === "object" && !Array.isArray(v) ? (v as Registro) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const texto = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const entero = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0);
/** Un vector de R de largo uno puede llegar como escalar. */
const textos = (v: unknown): string[] => (typeof v === "string" ? [v] : lista(v).map(texto)).filter(Boolean);

function caso(v: unknown): CasoRevisado {
  const c = registro(v);
  return { caso: texto(c.caso), nombre: texto(c.nombre), telefonos: textos(c.telefonos), responsable: texto(c.responsable) };
}

function ejemplo(v: unknown): CasoRevisado | null {
  const o = registro(v);
  if (!texto(o.nombre)) return null;
  const datos = lista(o.datos).map(registro).map((d) => [texto(d.campo), texto(d.valor)] as const).filter(([campo]) => campo);
  return { ...caso(v), datos: Object.fromEntries(datos) };
}

function sinEntregar(v: unknown): CambiosSinEntregar | null {
  const o = registro(v);
  if (!("total" in o)) return null;
  return {
    desde: texto(o.desde), total: entero(o.total), nuevos: entero(o.nuevos), retirados: entero(o.retirados),
    retiradosConLlamadas: entero(o.retirados_con_llamadas), otroOperador: entero(o.otro_operador), corregidos: entero(o.corregidos),
  };
}

function revision(v: unknown): RevisionDeCasos {
  const o = registro(v);
  return {
    disponible: o.disponible === true,
    causa: texto(o.causa),
    casos: entero(o.casos),
    lista: lista(o.lista).map(caso),
  };
}

export function normalizarRevisionTelefonica(v: unknown): RevisionTelefonica {
  const o = registro(v);
  const r = registro(o.reparto_de_la_hoja);
  return {
    disponible: o.disponible === true,
    causa: texto(o.causa),
    total: entero(o.total),
    primeras: lista(o.primeras).map((f) => Object.fromEntries(Object.entries(registro(f)).map(([k, x]) => [k, texto(x)]))),
    ejemplo: ejemplo(o.ejemplo),
    sinTelefono: revision(o.sin_telefono),
    repetidos: revision(o.repetidos),
    // R escribe un `NULL` como `{}`: sin `disponible` no hay comprobación.
    sinAsignar: "disponible" in registro(o.sin_asignar) ? revision(o.sin_asignar) : null,
    respondieron: "disponible" in registro(o.respondieron) ? revision(o.respondieron) : null,
    reparto: {
      disponible: r.disponible === true,
      casos: entero(r.casos),
      leidos: entero(r.leidos),
      diferencias: lista(r.diferencias).map((x) => {
        const d = registro(x);
        return { cuota: texto(d.cuota), enLaHoja: texto(d.en_la_hoja), casos: entero(d.casos), enMaterial: textos(d.en_material) };
      }),
      propuesta: Object.fromEntries(Object.entries(registro(r.propuesta)).map(([q, ops]) => [q, textos(ops)])),
      nuevos: textos(r.nuevos),
      huella: texto(r.huella),
      conservado: r.conservado === true,
      leidaEn: texto(r.leida_en),
    },
    sinEntregar: sinEntregar(o.sin_entregar),
  };
}

const BASE = "/api/recopiladores/campaigns/telefonica";

export async function apiRevisionTelefonica(campaignId: string, signal?: AbortSignal): Promise<RevisionTelefonica> {
  const qs = new URLSearchParams({ id: campaignId });
  return normalizarRevisionTelefonica(await handle<unknown>(await apiFetch(`${BASE}/casos-revision?${qs.toString()}`, { headers: headers(), signal })));
}

/** Con la huella de la diferencia, deja de avisarla; vacía, la vuelve a avisar. */
export async function apiConservarRepartoDeMaterial(campaignId: string, huella: string): Promise<RevisionTelefonica> {
  return normalizarRevisionTelefonica(await handle<unknown>(await apiFetch(`${BASE}/hoja-conservar`, {
    method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify({ id: campaignId, huella }),
  })));
}
