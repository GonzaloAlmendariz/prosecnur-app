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
};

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
  return unidades
    .map((u, i) => ({ u, i, rol: rolDe(u) }))
    .filter((x) => PASA[filtro](x.rol))
    .sort((a, b) => RANGO[a.rol] - RANGO[b.rol] || a.i - b.i)
    .map(({ u, rol }) => {
      const curso = u.dimensions?.course_name;
      return {
        unitId: u.unit_id,
        codigo: codigoOperativoDe(u) || u.label,
        curso: typeof curso === "string" ? curso.trim() : "",
        rol,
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
