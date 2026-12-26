// Territorial › Entrega, vista faro de la pasada de diseño (2 nov 2026): el reparto
// de la muestra entre el equipo, leído de un vistazo. Puro, para probarlo sin red.
//
// Gonzalo: «se ven con fondos grandes, ausencia de contenedores, ausencia de
// elementos UI sofisticados». La entrega era un formulario suelto; aquí se arma lo
// que la pantalla tiene que mostrar: cuántas UMP hay, cuántas tienen encuestador,
// cómo se reparten por distrito y cuánto carga cada persona del equipo.
//
// Identidad con color determinista (patrón del Sistema Pabellón, copiado y no
// importado: el módulo canónico es de Monitoreo): el mismo encuestador lleva el
// mismo tono en su avatar y en cada UMP que tiene asignada.

import type { AsignacionTerritorial, UnidadesTerritoriales } from "../../../api/materialTerritorial";

export const TONOS_DE_EQUIPO = 16;

export type PersonaDelEquipo = {
  codigo: string;
  nombre: string;
  iniciales: string;
  tono: number;
  asignadas: number;
};

export type UmpDelTablero = {
  unitId: string;
  label: string;
  /** Tono del encuestador asignado; `null` si la UMP no tiene encuestador. */
  tono: number | null;
  encuestador: string | null;
  /** Código del encuestador asignado, para resaltar sus UMP al elegirlo. */
  codigo: string | null;
  /** Estado que campo declaró en el Excel de asignación; `null` si no declaró ninguno. */
  enCampo: EstadoEnCampo | null;
};

/** Los estados del Excel de asignación (`.MTX_ESTADOS` en collection_territorial_excel.R), en orden de avance. */
export const ESTADOS_EN_CAMPO = [
  { id: "pendiente", rotulo: "Pendiente" },
  { id: "en-campo", rotulo: "En campo" },
  { id: "finalizada", rotulo: "Finalizada" },
  { id: "reemplazada", rotulo: "Reemplazada" },
  { id: "anulada", rotulo: "Anulada" },
] as const;

export type EstadoEnCampo = (typeof ESTADOS_EN_CAMPO)[number]["id"];

const POR_ROTULO = new Map<string, EstadoEnCampo>(ESTADOS_EN_CAMPO.map((e) => [e.rotulo.toLocaleLowerCase("es-PE"), e.id]));

/** Lee el estado declarado; un rótulo fuera de la lista no se adivina (la celda de Origen lo muestra tal cual). */
export function estadoEnCampo(rotulo: string | undefined): EstadoEnCampo | null {
  return rotulo ? POR_ROTULO.get(rotulo.trim().toLocaleLowerCase("es-PE")) ?? null : null;
}

export type DistritoDelTablero = {
  distrito: string;
  total: number;
  asignadas: number;
  umps: UmpDelTablero[];
};

export type TableroDeEntrega = {
  total: number;
  asignadas: number;
  distritos: DistritoDelTablero[];
  equipo: PersonaDelEquipo[];
  /** UMP por estado declarado por campo; vacío si campo no subió el Excel con estados. */
  enCampo: Partial<Record<EstadoEnCampo, number>>;
};

const porNumero = new Intl.Collator("es-PE", { numeric: true, sensitivity: "base" });

/**
 * El tono de cada persona del equipo, por el orden de su código: hasta 16 personas, ninguna comparte tono. Repartido por
 * una huella del código, con 12 personas varias salían del mismo color y sus UMP parecían de una sola.
 */
export function tonosDelEquipo(equipo: readonly { codigo: string }[]): (codigo: string) => number {
  const codigos = [...new Set(equipo.map((e) => e.codigo))].sort((a, b) => porNumero.compare(a, b));
  const orden = new Map(codigos.map((c, i) => [c, i % TONOS_DE_EQUIPO]));
  return (codigo) => orden.get(codigo) ?? tonoDeCodigo(codigo);
}

/** El tono de un código que ya no está en el equipo. */
export function tonoDeCodigo(codigo: string): number {
  let h = 5381;
  for (let i = 0; i < codigo.length; i += 1) h = ((h << 5) + h + codigo.charCodeAt(i)) >>> 0;
  return h % TONOS_DE_EQUIPO;
}

export function inicialesDe(nombre: string, codigo: string): string {
  const palabras = nombre.trim().split(/\s+/).filter((p) => /\p{L}/u.test(p));
  if (palabras.length >= 2) return (palabras[0][0] + palabras[palabras.length - 1][0]).toLocaleUpperCase("es-PE");
  if (palabras.length === 1) return palabras[0].slice(0, 2).toLocaleUpperCase("es-PE");
  return codigo.slice(-2).toLocaleUpperCase("es-PE");
}

export function armarTablero(
  unidades: UnidadesTerritoriales | null,
  asignacion: AsignacionTerritorial | null,
  estadoDeCampo: ReadonlyMap<string, string> = new Map(),
): TableroDeEntrega {
  const titulares = (unidades?.units ?? []).filter((u) => u.role === "titular");
  const tonoDe = tonosDelEquipo(asignacion?.equipo ?? []);
  const nombres = new Map((asignacion?.equipo ?? []).map((e) => [e.codigo, e.nombre]));
  const codigoDe = new Map(
    (asignacion?.asignacion ?? []).filter((a) => a.codigo && a.role === "titular").map((a) => [a.id_manzana, a.codigo]),
  );

  const cuenta = new Map<string, number>();
  const porDistrito = new Map<string, UmpDelTablero[]>();
  const enCampo: Partial<Record<EstadoEnCampo, number>> = {};
  for (const u of titulares) {
    const estado = estadoEnCampo(estadoDeCampo.get(u.unit_id));
    if (estado) enCampo[estado] = (enCampo[estado] ?? 0) + 1;
    const codigo = codigoDe.get(u.unit_id) ?? null;
    if (codigo) cuenta.set(codigo, (cuenta.get(codigo) ?? 0) + 1);
    const ump: UmpDelTablero = {
      unitId: u.unit_id,
      label: u.label,
      tono: codigo ? tonoDe(codigo) : null,
      encuestador: codigo ? (nombres.get(codigo) || codigo) : null,
      codigo,
      enCampo: estado,
    };
    const clave = u.distrito || "Sin distrito";
    porDistrito.set(clave, [...(porDistrito.get(clave) ?? []), ump]);
  }

  const distritos = [...porDistrito.entries()]
    .map(([distrito, umps]) => ({
      distrito,
      total: umps.length,
      asignadas: umps.filter((u) => u.encuestador).length,
      umps: [...umps].sort((a, b) => porNumero.compare(a.label, b.label)),
    }))
    .sort((a, b) => porNumero.compare(a.distrito, b.distrito));

  // Todo el equipo, sin techo: también quien todavía no tiene UMP.
  const equipo = (asignacion?.equipo ?? [])
    .map((e) => ({
      codigo: e.codigo,
      nombre: e.nombre || e.codigo,
      iniciales: inicialesDe(e.nombre, e.codigo),
      tono: tonoDe(e.codigo),
      asignadas: cuenta.get(e.codigo) ?? 0,
    }))
    .sort((a, b) => b.asignadas - a.asignadas || porNumero.compare(a.nombre, b.nombre));

  const asignadas = distritos.reduce((n, d) => n + d.asignadas, 0);
  return { total: titulares.length, asignadas, distritos, equipo, enCampo };
}
