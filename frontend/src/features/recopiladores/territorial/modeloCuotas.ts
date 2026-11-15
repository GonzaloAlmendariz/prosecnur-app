// Material › territorial por cuotas con dimensiones declaradas (ADR 0147): lo que la pantalla lee del envío,
// armado sin red para probarlo. Las celdas se identifican por su código (nunca por su rótulo ni su posición) y
// el rótulo es el del catálogo, el mismo que arma Hojas de ruta.

import type { DimensionCuota, FiltroEdad } from "../../../api/cuotasDimensiones";
import type { AsignacionTerritorial, CuotaDeCelda, FichaDeCuotas, UnidadesTerritoriales, ZonaDeCuotas } from "../../../api/materialTerritorial";
import { frasePorDimensiones, rotuloCelda } from "../../hojasRuta/mapa/cuotas/modeloDimensiones";
import { idDeCelda } from "../../hojasRuta/mapa/cuotas/vistaCuotas";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";

export type ColumnaDeCuota = { id: string; rotulo: string };

/** La clave de la celda por sus códigos; una cuota heredada sin `celda` usa sexo y rango. */
export function idDeCuota(q: CuotaDeCelda): string {
  return Object.keys(q.celda).length ? idDeCelda(q.celda) : idDeCelda({ sexo: q.sexo.toLowerCase(), edad: q.rango_id });
}

/** El rótulo de la celda: el del servidor o, si no vino, el del catálogo. */
export function rotuloDeCuota(q: CuotaDeCelda, catalogo: readonly DimensionCuota[]): string {
  return q.rotulo || (Object.keys(q.celda).length ? rotuloCelda(q.celda, catalogo) : [q.sexo, q.rango_edad].filter(Boolean).join(", "));
}

/** Las celdas de todas las unidades, en el orden en que llegan. */
export function columnasDeCuota(unidades: readonly Pick<ZonaDeCuotas, "cuotas">[], catalogo: readonly DimensionCuota[]): ColumnaDeCuota[] {
  const vistas = new Map<string, ColumnaDeCuota>();
  for (const u of unidades) {
    for (const q of u.cuotas) {
      const id = idDeCuota(q);
      if (!vistas.has(id)) vistas.set(id, { id, rotulo: rotuloDeCuota(q, catalogo) });
    }
  }
  return [...vistas.values()];
}

/** La cuota de una celda en la unidad; `null` si la celda no rige allí (otra dimensión u otro ámbito). */
export function cuotaEnUnidad(u: Pick<ZonaDeCuotas, "cuotas">, id: string): number | null {
  const q = u.cuotas.find((x) => idDeCuota(x) === id);
  return q ? q.n : null;
}

/** El título de la tabla de unidades según qué lleva la cuota. */
export function tituloDeUnidades(unidades: readonly Pick<ZonaDeCuotas, "tipo_unidad">[]): string {
  const sedes = unidades.some((u) => u.tipo_unidad === "sede");
  const zonas = unidades.some((u) => u.tipo_unidad === "zona");
  if (sedes && zonas) return "Cuota por sede y zona";
  return sedes ? "Cuota por sede" : "Cuota por zona";
}

const conteo = (n: number, una: string, varias: string) => `${n.toLocaleString("es-PE")} ${n === 1 ? una : varias}`;

/** "3 zonas, 75 fichas y 600 entrevistas": lo que trae el envío, con su unidad. */
export function resumenDelEnvio(u: Pick<UnidadesTerritoriales, "unidades_cuota" | "fichas" | "n_entrevistas">): string {
  const sedes = u.unidades_cuota.filter((x) => x.tipo_unidad === "sede").length;
  const zonas = u.unidades_cuota.length - sedes;
  const partes = [
    sedes ? conteo(sedes, "sede", "sedes") : "",
    zonas ? conteo(zonas, "zona", "zonas") : "",
    u.fichas.length ? conteo(u.fichas.length, "ficha", "fichas") : "",
  ].filter(Boolean);
  const entrevistas = conteo(u.n_entrevistas, "entrevista", "entrevistas");
  return partes.length ? `${partes.join(", ")} y ${entrevistas}` : entrevistas;
}

/** "Cuota por sexo y condición de estudio; la edad, de 18 a 25 años, filtra quién entra." */
export function fraseDelCatalogo(dimensiones: readonly DimensionCuota[], filtro: FiltroEdad | null): string {
  const por = frasePorDimensiones(dimensiones);
  const cuota = por ? `Cuota ${por}` : "";
  if (!filtro || (filtro.min == null && filtro.max == null)) return cuota ? `${cuota}.` : "";
  const rango = filtro.min != null && filtro.max != null
    ? `de ${filtro.min} a ${filtro.max} años`
    : filtro.min != null ? `desde ${filtro.min} años` : `hasta ${filtro.max} años`;
  return `${cuota ? `${cuota}. ` : ""}Solo entran personas ${rango}.`;
}

/** "Hombre, cursa 2; Mujer, cursa 2": las metas de la ficha con el rótulo del catálogo. */
export function metasDeFicha(f: Pick<FichaDeCuotas, "cuotas">, catalogo: readonly DimensionCuota[]): string {
  return f.cuotas.map((q) => `${rotuloDeCuota(q, catalogo)} ${q.n.toLocaleString("es-PE")}`).join("; ");
}

/** "Encuestas 1 a 8"; vacío si el envío no trae el rango. */
export function rangoDeFicha(f: Pick<FichaDeCuotas, "rango_inicio" | "rango_fin">): string {
  return f.rango_inicio != null && f.rango_fin != null ? `${f.rango_inicio.toLocaleString("es-PE")} a ${f.rango_fin.toLocaleString("es-PE")}` : "";
}

/** "3 centros poblados, hasta 10 encuestas por centro"; vacío si la ficha no va a un área. */
export function areaDeFicha(f: Pick<FichaDeCuotas, "area_asignada" | "tope_por_punto">): string {
  if (!f.area_asignada.length) return "";
  const centros = conteo(f.area_asignada.length, "centro poblado", "centros poblados");
  return f.tope_por_punto != null ? `${centros}, hasta ${conteo(f.tope_por_punto, "encuesta", "encuestas")} por centro` : centros;
}

/** Quién lleva cada unidad asignable (zona, sede o ficha), con su parte si son varios. */
export function encuestadoresPorUnidad(asignacion: AsignacionTerritorial | null): Map<string, string[]> {
  const nombres = new Map((asignacion?.equipo ?? []).map((e) => [e.codigo, e.nombre]));
  const out = new Map<string, string[]>();
  for (const a of asignacion?.asignacion ?? []) {
    if (!a.codigo) continue;
    const nombre = nombres.get(a.codigo);
    const rotulo = nombre ? `${nombre} (${a.codigo})` : a.codigo;
    const lista = out.get(a.id_manzana) ?? [];
    if (!lista.includes(rotulo)) lista.push(rotulo);
    out.set(a.id_manzana, lista);
  }
  return out;
}

/** El nombre de la zona, sede o área de una ficha; un distrito, como lo muestra Hojas de ruta ("Comas"). */
export function destinoDeFicha(f: Pick<FichaDeCuotas, "zona_o_area_nombre" | "zona_o_area">): string {
  const nombre = f.zona_o_area_nombre || f.zona_o_area;
  return /^\d{6}$/.test(f.zona_o_area) ? nombreDistrito(nombre) : nombre;
}

/** El nombre de una unidad de cuota: el distrito como lo muestra Hojas de ruta; la sede, tal cual. */
export const nombreDeUnidad = (u: Pick<ZonaDeCuotas, "tipo_unidad" | "nombre">): string => (u.tipo_unidad === "zona" ? nombreDistrito(u.nombre) : u.nombre);
