// Revisión › Fichas del lote: qué fichas se muestran, en qué orden y en qué página.
//
// Una ficha por unidad del plan, que es lo que imprime el lote. El orden es el del operativo: titulares, luego
// reemplazos y al final el banco; dentro de cada rol, el orden en que llegan en el plan. La galería pagina de 8 en
// 8 porque cada miniatura es una página dibujada por el motor.

import type { CollectionUnit } from "../../../api/recopiladores";
import { codigoOperativoDe } from "../codigoOperativo";

export const FICHAS_POR_PAGINA = 8;

export type FiltroDeRol = "todas" | "titulares" | "reemplazos" | "adicionales";

export const FILTROS_DE_ROL: ReadonlyArray<{ id: FiltroDeRol; label: string }> = [
  { id: "todas", label: "Todas" },
  { id: "titulares", label: "Titulares" },
  { id: "reemplazos", label: "Reemplazos" },
  { id: "adicionales", label: "Adicionales" },
];

export type FichaDelLote = {
  unitId: string;
  /** "CH 1", o el rótulo de la unidad si el plan no trae código operativo. */
  codigo: string;
  curso: string;
  rol: "Titular" | "Reemplazo" | "Adicional" | "Otro";
  facultad: string;
  docente: string;
  /** Código de la titular a la que reemplaza, si la unidad es un reemplazo de cadena. */
  reemplazaA: string;
};

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");

const clave = (rol: unknown) => String(rol ?? "").trim().toLowerCase().replace(/[ -]+/g, "_");

function rolDe(unit: CollectionUnit): FichaDelLote["rol"] {
  const r = clave(unit.role);
  if (r === "titular") return "Titular";
  if (r === "chain_reserve" || r === "reserva") return "Reemplazo";
  if (r === "extra_reserve_pool") return "Adicional";
  return "Otro";
}

const RANGO: Record<FichaDelLote["rol"], number> = { Titular: 0, Reemplazo: 1, Adicional: 2, Otro: 3 };

const PASA: Record<FiltroDeRol, (rol: FichaDelLote["rol"]) => boolean> = {
  todas: () => true,
  titulares: (r) => r === "Titular",
  reemplazos: (r) => r === "Reemplazo",
  adicionales: (r) => r === "Adicional",
};

export function fichasDelLote(unidades: readonly CollectionUnit[], filtro: FiltroDeRol = "todas"): FichaDelLote[] {
  // `replacement_for` llega con el id de la unidad o con la referencia del aula de origen, según de dónde vino el plan.
  const porId = new Map<string, CollectionUnit>();
  for (const u of unidades) {
    for (const k of [u.unit_id, texto(u.dimensions?.legacy_ref), texto(u.dimensions?.classroom_id)]) if (k && !porId.has(k)) porId.set(k, u);
  }
  return unidades
    .map((u, i) => ({ u, i, rol: rolDe(u) }))
    .filter((x) => PASA[filtro](x.rol))
    .sort((a, b) => RANGO[a.rol] - RANGO[b.rol] || a.i - b.i)
    .map(({ u, rol }) => {
      const origen = texto(u.dimensions?.replacement_for);
      const reemplazada = porId.get(origen);
      return {
        unitId: u.unit_id,
        codigo: codigoOperativoDe(u) || u.label,
        curso: texto(u.dimensions?.course_name),
        rol,
        facultad: texto(u.dimensions?.faculty),
        docente: texto(u.dimensions?.teacher),
        // Solo un reemplazo reemplaza: la titular puede traer su propio código en `replacement_for`.
        reemplazaA: rol !== "Reemplazo" || reemplazada?.unit_id === u.unit_id ? "" : reemplazada ? codigoOperativoDe(reemplazada) || reemplazada.label : origen,
      };
    });
}

export function conteoPorFiltro(unidades: readonly CollectionUnit[]): Record<FiltroDeRol, number> {
  const roles = unidades.map(rolDe);
  return {
    todas: roles.length,
    titulares: roles.filter(PASA.titulares).length,
    reemplazos: roles.filter(PASA.reemplazos).length,
    adicionales: roles.filter(PASA.adicionales).length,
  };
}

export type PaginaDeFichas = { fichas: FichaDelLote[]; pagina: number; paginas: number; total: number };

/** La página pedida, acotada a las que existen. */
export function paginaDeFichas(fichas: readonly FichaDelLote[], pagina: number): PaginaDeFichas {
  const paginas = Math.max(1, Math.ceil(fichas.length / FICHAS_POR_PAGINA));
  const p = Math.min(Math.max(1, Math.trunc(pagina) || 1), paginas);
  const desde = (p - 1) * FICHAS_POR_PAGINA;
  return { fichas: fichas.slice(desde, desde + FICHAS_POR_PAGINA), pagina: p, paginas, total: fichas.length };
}

/** "Mostrando 8 de 2,430": la nota gris de la galería. */
export function notaDeLaPagina(p: PaginaDeFichas): string {
  return `Mostrando ${p.fichas.length.toLocaleString("es-PE")} de ${p.total.toLocaleString("es-PE")}`;
}
