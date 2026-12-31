// materialTraer.ts — Material de campo › Importar de otro estudio (ADR 0167).
//
//   POST /api/recopiladores/traer/peek      {path?}           lo que ofrece otro .pulso; sin path, otra campaña de este estudio
//   POST /api/recopiladores/traer           {path?, piezas}   copia; piezas = [{id, destino}]
//   POST /api/recopiladores/traer/deshacer  {token}           vuelve a como estaba antes de esa copia
//
// Normalización defensiva: R serializa un vector de largo uno como escalar y una lista vacía como `{}`.

import { apiFetch, handle, headers } from "./core";

export type TipoDePieza = "guion" | "status" | "libro" | "textos" | "codigos" | "formatos" | "contacto" | "ficha" | "correo" | "secciones" | "logos";
const TIPOS: readonly string[] = ["guion", "status", "libro", "textos", "codigos", "formatos", "contacto", "ficha", "correo", "secciones", "logos"];

export type DestinoDePieza = {
  id: string;
  name: string;
  /** La campaña todavía no existe: la copia la crea. */
  nueva: boolean;
  /** Lo que hoy tiene esa campaña y la copia reemplazaría; "" si no tiene nada propio. */
  actual: string;
  /** Es la campaña del mismo público y la misma ronda que en el otro estudio. */
  misma_ronda: boolean;
  /** Lo de aquí ya es lo mismo. */
  igual: boolean;
};

export type PiezaImportable = {
  id: string;
  pieza: TipoDePieza;
  tipo: string;
  titulo: string;
  /** La campaña del otro estudio, si la pieza es de una. */
  campana: string;
  resumen: string;
  detalle: string[];
  /** Enlaces escritos a mano dentro de un correo: apuntan a lo del otro estudio. */
  enlaces: number;
  /** Por qué no se puede copiar; "" si se puede. */
  motivo: string;
  destinos: DestinoDePieza[];
};

export type OfertaDeEstudio = { estudio: string; propio: boolean; piezas: PiezaImportable[] };

export type ResultadoDeCopia = {
  copiadas: number;
  /** Ids de las campañas que cambiaron o se crearon. */
  campanas: string[];
  creadas: number;
  imagenes_faltan: number;
  enlaces_fijos: number;
  deshacer: string;
};

function esRegistro(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
const escalar = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const texto = (v: unknown): string => {
  const x = escalar(v);
  return typeof x === "string" ? x : typeof x === "number" ? String(x) : "";
};
const entero = (v: unknown): number => {
  const n = Number(escalar(v));
  return Number.isFinite(n) ? n : 0;
};
const textos = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []).map(texto).filter(Boolean);
const registros = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(esRegistro) : []);

export function normalizarOferta(valor: unknown): OfertaDeEstudio {
  const o = esRegistro(valor) ? valor : {};
  return {
    estudio: texto(o.estudio),
    propio: escalar(o.propio) === true,
    piezas: registros(o.piezas).filter((p) => TIPOS.includes(texto(p.pieza))).map((p) => ({
      id: texto(p.id),
      pieza: texto(p.pieza) as TipoDePieza,
      tipo: texto(p.tipo),
      titulo: texto(p.titulo),
      campana: texto(p.campana),
      resumen: texto(p.resumen),
      detalle: textos(p.detalle),
      enlaces: entero(p.enlaces),
      motivo: texto(p.motivo),
      destinos: registros(p.destinos).map((d) => ({
        id: texto(d.id), name: texto(d.name), nueva: escalar(d.nueva) === true, actual: texto(d.actual), igual: escalar(d.igual) === true,
        misma_ronda: escalar(d.misma_ronda) === true,
      })),
    })),
  };
}

const B = "/api/recopiladores/traer";

async function enviar(ruta: string, cuerpo: unknown): Promise<unknown> {
  return handle<unknown>(await apiFetch(ruta, { method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(cuerpo) }));
}

/** `path` nulo: lo de otra campaña telefónica de este mismo estudio. */
export async function apiOfertaDeEstudio(path: string | null): Promise<OfertaDeEstudio> {
  return normalizarOferta(await enviar(`${B}/peek`, path ? { path } : {}));
}

export async function apiCopiarPiezas(path: string | null, piezas: { id: string; destino: string }[]): Promise<ResultadoDeCopia> {
  const v = await enviar(B, { ...(path ? { path } : {}), piezas });
  const o = esRegistro(v) ? v : {};
  return {
    copiadas: entero(o.copiadas), campanas: textos(o.campanas), creadas: entero(o.creadas),
    imagenes_faltan: entero(o.imagenes_faltan), enlaces_fijos: entero(o.enlaces_fijos), deshacer: texto(o.deshacer),
  };
}

export async function apiDeshacerCopia(token: string): Promise<void> {
  await enviar(`${B}/deshacer`, { token });
}
