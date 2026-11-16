// Territorial por cuotas › Entrega: el mismo tablero que en UMP (cifras, reparto teñido por encuestador y equipo
// con su carga), con las fichas del envío en lugar de las UMP y las sedes o zonas en lugar de los distritos.
// Puro, para probarlo sin red. Devuelve `null` si el envío no trae fichas: entonces se asignan zonas y basta la tabla.

import type { AsignacionTerritorial, UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { nombreDeUnidad } from "./modeloCuotas";
import { fichasDeUnidad } from "./modeloMatrizDeCuota";
import { inicialesDe, tonoDeCodigo, type TableroDeEntrega, type UmpDelTablero } from "./modeloTablero";

const porNumero = new Intl.Collator("es-PE", { numeric: true, sensitivity: "base" });

/** Clave de la unidad de cuota de una ficha (`<tipo>-<id>`, la del foco de Zonas), por id de ficha. */
export type UnidadDeFicha = Map<string, string>;

export function armarTableroCuotas(
  unidades: UnidadesTerritoriales | null,
  asignacion: AsignacionTerritorial | null,
): { tablero: TableroDeEntrega; unidadDeFicha: UnidadDeFicha } | null {
  if (!unidades || unidades.kind !== "cuotas" || !unidades.fichas.length) return null;
  const nombres = new Map((asignacion?.equipo ?? []).map((e) => [e.codigo, e.nombre]));
  // Una ficha la lleva un encuestador: si la asignación trae varios, cuenta el primero (igual que la tabla).
  const codigoDe = new Map<string, string>();
  for (const a of asignacion?.asignacion ?? []) {
    if (a.codigo && a.role === "ficha" && !codigoDe.has(a.id_manzana)) codigoDe.set(a.id_manzana, a.codigo);
  }
  const cuenta = new Map<string, number>();
  const unidadDeFicha: UnidadDeFicha = new Map();
  const distritos = unidades.unidades_cuota.map((u) => {
    const clave = `${u.tipo_unidad}-${u.id_zona}`;
    const umps: UmpDelTablero[] = fichasDeUnidad(u, unidades.fichas).map((f) => {
      unidadDeFicha.set(f.unit_id, clave);
      const codigo = codigoDe.get(f.unit_id) ?? null;
      if (codigo) cuenta.set(codigo, (cuenta.get(codigo) ?? 0) + 1);
      return {
        unitId: f.unit_id,
        label: f.label,
        tono: codigo ? tonoDeCodigo(codigo) : null,
        encuestador: codigo ? (nombres.get(codigo) || codigo) : null,
        codigo,
      };
    }).sort((a, b) => porNumero.compare(a.label, b.label));
    return { distrito: nombreDeUnidad(u), total: umps.length, asignadas: umps.filter((x) => x.encuestador).length, umps };
  }).filter((d) => d.total > 0);
  const equipo = (asignacion?.equipo ?? [])
    .map((e) => ({
      codigo: e.codigo,
      nombre: e.nombre || e.codigo,
      iniciales: inicialesDe(e.nombre, e.codigo),
      tono: tonoDeCodigo(e.codigo),
      asignadas: cuenta.get(e.codigo) ?? 0,
    }))
    .sort((a, b) => b.asignadas - a.asignadas || porNumero.compare(a.nombre, b.nombre));
  const total = distritos.reduce((n, d) => n + d.total, 0);
  const asignadas = distritos.reduce((n, d) => n + d.asignadas, 0);
  return { tablero: { total, asignadas, distritos, equipo }, unidadDeFicha };
}
