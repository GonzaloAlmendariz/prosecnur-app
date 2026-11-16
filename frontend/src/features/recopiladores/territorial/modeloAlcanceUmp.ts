// Territorial › Unidades: por qué una UMP "no alcanza" (ADR 0116 §1). La ruta pide k entrevistas; con la
// respuesta y la ocupación del estudio eso son v visitas en el 90 % de las rutas, y la manzana alcanza si tiene
// al menos v viviendas. El inspector muestra las tres cifras y la frase con la causa. Puro para probarlo.

import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import { alcanzaManzana, visitasCap, type SupuestosVisitas } from "../../hojasRuta/seleccion/visitas";

export type AlcanceDeUmp = {
  entrevistas: number;
  /** Visitas que pide la ruta en el 90 % de los casos; `null` sin supuestos del estudio. */
  visitas: number | null;
  viviendas: number | null;
  /** `null` si falta el dato para decidir. */
  alcanza: boolean | null;
  /** La frase con la causa, para el aviso; vacía si alcanza o si no hay dato. */
  causa: string;
};

const pct = (x: number) => `${Math.round(x * 100)} %`;
const conteo = (n: number, uno: string, varios: string) => `${n.toLocaleString("es-PE")} ${n === 1 ? uno : varios}`;

export function alcanceDeUmp(u: Pick<UnidadTerritorial, "rango_inicio" | "rango_fin" | "viviendas">, supuestos?: SupuestosVisitas): AlcanceDeUmp {
  const entrevistas = u.rango_inicio !== null && u.rango_fin !== null ? u.rango_fin - u.rango_inicio + 1 : 0;
  const viviendas = u.viviendas;
  if (!supuestos || entrevistas <= 0) {
    const alcanza = viviendas === null || entrevistas <= 0 ? null : viviendas >= entrevistas;
    return {
      entrevistas,
      visitas: null,
      viviendas,
      alcanza,
      causa: alcanza === false ? `La manzana tiene ${conteo(viviendas ?? 0, "vivienda", "viviendas")} para ${conteo(entrevistas, "entrevista", "entrevistas")}.` : "",
    };
  }
  const visitas = visitasCap(entrevistas, supuestos);
  const alcanza = viviendas === null ? null : alcanzaManzana(viviendas, entrevistas, supuestos);
  const ocupacion = supuestos.ocupacion ?? 1;
  const supuesto = ocupacion < 1
    ? `con ${pct(supuestos.respuesta)} de respuesta y ${pct(ocupacion)} de ocupación`
    : `con ${pct(supuestos.respuesta)} de respuesta`;
  return {
    entrevistas,
    visitas,
    viviendas,
    alcanza,
    causa: alcanza === false
      ? `La ruta pide ${conteo(visitas, "visita", "visitas")} ${supuesto} y la manzana tiene ${conteo(viviendas ?? 0, "vivienda", "viviendas")}.`
      : "",
  };
}
