// modeloUnidades.ts — la lista de UMP de la campaña territorial sin React
// (ADR 0118 §1): titulares con sus reemplazos debajo, agrupadas por distrito,
// filtradas por una búsqueda sin acentos.

import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import type { EstadoUnidad } from "./revisionUnidades";
import { fechaConAnio } from "../../../lib/formatoFecha";

export type TitularConReemplazos = {
  titular: UnidadTerritorial;
  reemplazos: UnidadTerritorial[];
};

export type GrupoDeDistrito = {
  /** `ubigeo` o, sin él, el nombre del distrito: la clave del grupo. */
  clave: string;
  distrito: string;
  ubigeo: string;
  titulares: TitularConReemplazos[];
  /** Reemplazos cuya titular no está en la foto: se listan aparte, no se pierden. */
  sueltos: UnidadTerritorial[];
};

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function textoDe(u: UnidadTerritorial): string {
  return normalizar([u.label, u.unit_id, u.distrito, u.zona ? `zona ${u.zona}` : "", u.manzana ? `manzana ${u.manzana}` : ""].join(" "));
}

/** ¿Cada palabra de la búsqueda aparece en la unidad (en cualquier orden)? */
export function coincide(u: UnidadTerritorial, busqueda: string): boolean {
  const q = normalizar(busqueda.trim());
  if (!q) return true;
  const t = textoDe(u);
  return q.split(/\s+/).every((p) => t.includes(p));
}

/**
 * Agrupa por distrito, en el orden en que llegan. Una titular entra si ella o
 * alguno de sus reemplazos coincide con la búsqueda; si entra por su
 * reemplazo, sólo se muestran los reemplazos que coinciden.
 */
export function agruparUnidades(units: readonly UnidadTerritorial[], busqueda = ""): GrupoDeDistrito[] {
  const titularesPorId = new Map<string, TitularConReemplazos>();
  const grupos = new Map<string, GrupoDeDistrito>();
  const grupoDe = (u: UnidadTerritorial) => {
    const clave = u.ubigeo || u.distrito || "—";
    let g = grupos.get(clave);
    if (!g) {
      g = { clave, distrito: u.distrito, ubigeo: u.ubigeo, titulares: [], sueltos: [] };
      grupos.set(clave, g);
    }
    return g;
  };
  for (const u of units) {
    if (u.role !== "titular") continue;
    const fila = { titular: u, reemplazos: [] };
    titularesPorId.set(u.unit_id, fila);
    grupoDe(u).titulares.push(fila);
  }
  for (const u of units) {
    if (u.role !== "reemplazo") continue;
    const duena = u.titular_id ? titularesPorId.get(u.titular_id) : undefined;
    if (duena) duena.reemplazos.push(u);
    else grupoDe(u).sueltos.push(u);
  }
  const q = busqueda.trim();
  const salida: GrupoDeDistrito[] = [];
  for (const g of grupos.values()) {
    const titulares = g.titulares.flatMap((f) => {
      if (!q || coincide(f.titular, q)) return [f];
      const reemplazos = f.reemplazos.filter((r) => coincide(r, q));
      return reemplazos.length ? [{ titular: f.titular, reemplazos }] : [];
    });
    const sueltos = g.sueltos.filter((r) => coincide(r, q));
    if (titulares.length || sueltos.length) salida.push({ ...g, titulares, sueltos });
  }
  return salida;
}

/** Qué UMP se ven en Unidades: la tarea primero (revisar), luego asignar, luego todas. */
export type VistaDeUnidades = "por-revisar" | "sin-encuestador" | "todas";

/** ¿La ruta de esta titular entra en la vista? (sus reemplazos van con ella). */
function entraEnVista(titular: UnidadTerritorial, vista: VistaDeUnidades, rutasPorRevisar: ReadonlySet<string>, encuestadorDe: ReadonlyMap<string, string>): boolean {
  if (vista === "por-revisar") return rutasPorRevisar.has(titular.unit_id);
  if (vista === "sin-encuestador") return !encuestadorDe.get(titular.unit_id);
  return true;
}

/** Filtra los grupos por vista y distrito. `distrito = null` deja todos. */
export function filtrarUnidades(
  grupos: readonly GrupoDeDistrito[],
  vista: VistaDeUnidades,
  distrito: string | null,
  rutasPorRevisar: ReadonlySet<string>,
  encuestadorDe: ReadonlyMap<string, string>,
): GrupoDeDistrito[] {
  return grupos
    .filter((g) => !distrito || g.clave === distrito)
    .map((g) => ({
      ...g,
      titulares: g.titulares.filter((f) => entraEnVista(f.titular, vista, rutasPorRevisar, encuestadorDe)),
      sueltos: vista === "todas" ? g.sueltos : [],
    }))
    .filter((g) => g.titulares.length || g.sueltos.length);
}

/** Cuántas titulares hay en cada vista (para el segmentado). */
export function contarVistas(units: readonly UnidadTerritorial[], rutasPorRevisar: ReadonlySet<string>, encuestadorDe: ReadonlyMap<string, string>): Record<VistaDeUnidades, number> {
  const titulares = units.filter((u) => u.role === "titular");
  return {
    "por-revisar": titulares.filter((t) => rutasPorRevisar.has(t.unit_id)).length,
    "sin-encuestador": titulares.filter((t) => !encuestadorDe.get(t.unit_id)).length,
    todas: titulares.length,
  };
}

/** La observación que pinta la tabla: sólo lo que no está en orden. */
export function observacionDe(estado: EstadoUnidad | undefined): EstadoUnidad | null {
  return estado && estado.tono !== "ok" ? estado : null;
}

/** "Las titulares de Lima tienen de 41 a 275 viviendas.", sin contar la propia; vacía con menos de dos para comparar. */
export function referenciaDeViviendas(units: readonly UnidadTerritorial[], unidad: UnidadTerritorial): string {
  const v = units
    .filter((u) => u.role === "titular" && u.ubigeo === unidad.ubigeo && u.unit_id !== unidad.unit_id)
    .flatMap((u) => (u.viviendas ? [u.viviendas] : []));
  if (v.length < 2) return "";
  const quien = unidad.role === "titular" ? "Las demás titulares" : "Las titulares";
  return `${quien} de ${nombreDistrito(unidad.distrito)} tienen de ${Math.min(...v).toLocaleString("es-PE")} a ${Math.max(...v).toLocaleString("es-PE")} viviendas.`;
}

/** D15 (C5): la columna Observación se muestra sólo si alguna UMP de la campaña trae una; vacía en todas las filas no informa. */
export function hayObservaciones(porUnidad: ReadonlyMap<string, EstadoUnidad>): boolean {
  for (const e of porUnidad.values()) if (observacionDe(e)) return true;
  return false;
}

/** La unidad de un `foco` (`id_manzana`), o `null`. */
export function unidadDelFoco(units: readonly UnidadTerritorial[], foco: string | null | undefined): UnidadTerritorial | null {
  if (!foco) return null;
  return units.find((u) => u.unit_id === foco) ?? null;
}

/** "29 oct 2026": la fecha de un envío, siempre con el año (`lib/formatoFecha`). */
export function fechaDelEnvio(iso: string | null | undefined): string | null {
  return fechaConAnio(iso) || null;
}

/**
 * «encuestas 1–12, 120 viv.». El rango son los números de ENCUESTA de la ruta
 * (rango_inicio/rango_fin), no viviendas; las viviendas son las de la manzana en el censo.
 */
export function rangoDeLaUmp(u: Pick<UnidadTerritorial, "rango_inicio" | "rango_fin" | "viviendas">): string {
  const partes: string[] = [];
  if (u.rango_inicio !== null && u.rango_fin !== null) partes.push(`encuestas ${u.rango_inicio}–${u.rango_fin}`);
  if (u.viviendas !== null) partes.push(`${u.viviendas.toLocaleString("es-PE")} viv.`);
  return partes.join(", ");
}

/**
 * La cuenta de la cabecera de un distrito: con un filtro activo ("Por revisar", "Sin encuestador", búsqueda) las que
 * se ven son parte del distrito y la cifra lo dice ("6 de 25 titulares"); sin filtro, "25 titulares".
 */
export function rotuloDeTitulares(mostradas: number, total: number | undefined): string {
  const de = total !== undefined && total > mostradas ? ` de ${total.toLocaleString("es-PE")}` : "";
  const plural = (de ? (total ?? mostradas) : mostradas) === 1 ? "titular" : "titulares";
  return `${mostradas.toLocaleString("es-PE")}${de} ${plural}`;
}
