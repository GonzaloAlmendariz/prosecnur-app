// modeloReemplazos.ts: la tabla de titulares de Seguimiento › Reemplazos puntuales (ADR 0170). Cada titular con el
// reemplazo que ya trae la muestra, los puntuales entregados y lo que se sabe de ella, para decidir si hace falta otro.

import type { ReemplazoEntregado } from "../../../api/materialPorEncuestador";
import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { rotuloZona } from "../../hojasRuta/mapa/territorio/resumenDistrito";

export type TitularParaReemplazo = {
  id: string;
  label: string;
  distrito: string;
  zona: string;
  manzana: string;
  /** Los reemplazos de la muestra enviada, que campo usa primero. */
  deLaMuestra: string[];
  /** Los puntuales ya entregados. */
  puntuales: string[];
  /** Lo que campo declaró en el Excel; vacío si no declaró nada o está pendiente. */
  estado: string;
  /** Lo que la revisión de la muestra observa en ella. */
  observacion: string;
};

const conMayuscula = (t: string) => t.charAt(0).toLocaleUpperCase("es-PE") + t.slice(1);

/** Estados del Excel que dicen que la titular no se pudo trabajar. */
const FALLARON = new Set(["Reemplazada", "Anulada"]);

export function titularesParaReemplazo(
  unidades: readonly UnidadTerritorial[],
  entregados: readonly ReemplazoEntregado[],
  estadoDeCampo: ReadonlyMap<string, string>,
  observacionDe: (id: string) => string,
  /** Puntuales quitados hace un momento: la muestra leída todavía los trae, y no son reemplazos suyos. */
  quitados: ReadonlySet<string> = new Set(),
): TitularParaReemplazo[] {
  const puntuales = new Set([...entregados.map((r) => r.id_manzana), ...quitados]);
  const filas = unidades.filter((u) => u.role === "titular").map((u) => {
    const estado = estadoDeCampo.get(u.unit_id) ?? "";
    return {
      id: u.unit_id,
      label: u.label,
      distrito: nombreDistrito(u.distrito),
      zona: rotuloZona(u.zona),
      manzana: u.manzana,
      deLaMuestra: unidades.filter((r) => r.role !== "titular" && r.titular_id === u.unit_id && !puntuales.has(r.unit_id)).map((r) => r.label),
      puntuales: entregados.filter((r) => r.vigente && r.titular_id === u.unit_id).map((r) => r.label),
      estado: estado === "Pendiente" ? "" : estado,
      observacion: conMayuscula(observacionDe(u.unit_id)),
    };
  });
  // Primero las que campo declaró sin trabajar, después las observadas; dentro de cada grupo, el orden de la muestra.
  const peso = (f: TitularParaReemplazo) => (FALLARON.has(f.estado) ? 0 : f.observacion ? 1 : 2);
  return filas.map((f, i) => [f, i] as const).sort((a, b) => peso(a[0]) - peso(b[0]) || a[1] - b[1]).map(([f]) => f);
}

const plano = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-PE");

export function filtrarTitulares(filas: readonly TitularParaReemplazo[], busqueda: string): TitularParaReemplazo[] {
  const partes = plano(busqueda).split(/\s+/).filter(Boolean);
  return filas.filter((f) => {
    const texto = plano(`${f.label} ${f.distrito} zona ${f.zona} ${f.manzana} ${f.estado} ${f.observacion}`);
    return partes.every((p) => texto.includes(p));
  });
}

/** Las elegidas que todavía tienen un reemplazo de la muestra: ese se usa antes de pedir otro. */
export function avisoDeReemplazoPropio(elegidas: readonly TitularParaReemplazo[]): string {
  const con = elegidas.filter((f) => f.deLaMuestra.length);
  if (!con.length) return "";
  if (con.length === 1) return `${con[0].label} ya tiene reemplazo en la muestra: ${con[0].deLaMuestra.join(", ")}. El puntual se usa si ese también falla.`;
  const cuales = con.length === elegidas.length ? `Las ${con.length}` : `${con.length} de las ${elegidas.length}`;
  return `${cuales} elegidas ya tienen reemplazo en la muestra. El puntual se usa si ese también falla.`;
}
