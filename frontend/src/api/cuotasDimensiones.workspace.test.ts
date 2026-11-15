import { describe, expect, it } from "vitest";

import { aplicarBorrador } from "../features/hojasRuta/mapa/muestra/desdeConfig";
import { normalizarDeclaracionCuotas, type DeclaracionCuotas } from "./cuotasDimensiones";
import { cuerpoPersistWorkspace, type HojasRutaIntegratedConfig } from "./hojasRuta";

/**
 * La trampa del ADR 0147: `POST /api/hojas-ruta/workspace` guarda la config ENTERA que manda el cliente. Si algún
 * paso del camino (el borrador de Muestra, el cuerpo del guardado) reconstruye la config con una lista de claves
 * conocidas, cada guardado de workspace borra `dimensiones_cuota` sin avisar. Este test sigue el camino de los
 * guardados de la página, desde la config tal como llega del servidor hasta el JSON que se envía.
 */

const DECLARACION: DeclaracionCuotas = {
  schema: "cuotas_dimensiones_v1",
  dimensiones: [
    { clave: "sexo", etiqueta: "Sexo", tipo: "sexo", reparto: "igual", niveles: [{ codigo: "hombre", etiqueta: "Hombre" }, { codigo: "mujer", etiqueta: "Mujer" }] },
    { clave: "condicion", etiqueta: "Condición de estudio", tipo: "categorica", reparto: "proporciones", proporciones_por: { "150110": { cursa: 0.5, no_cursa: 0.5 } }, niveles: [{ codigo: "cursa", etiqueta: "Cursa" }, { codigo: "no_cursa", etiqueta: "No cursa" }] },
  ],
  filtro_edad: { min: 18, max: 25 },
  sedes: [{ id: "lima", nombre: "Lima", cuota_en: "zona", zonas: ["150128", "150133", "150110"] }],
  fichas: { meta_por_celda: 2, dimensiones: ["sexo", "condicion"] },
};

// La config como la devuelve `/api/hojas-ruta/state` (JSON): sólo lo que el camino toca, más la declaración.
const DEL_SERVIDOR = JSON.parse(JSON.stringify({
  territorios: ["150128", "150133", "150110"],
  entrevistas_por_manzana: 8,
  sample_size_mode: "external_district",
  sample_size: { design_effect: 1 },
  caracter_cuotas: { sexo: "meta", condicion: "referencial" },
  dimensiones_cuota: DECLARACION,
})) as HojasRutaIntegratedConfig;

const enviada = (cuerpo: unknown) => (JSON.parse(JSON.stringify(cuerpo)) as { config: HojasRutaIntegratedConfig }).config;

describe("un guardado de workspace no borra la declaración de dimensiones", () => {
  it("guardar la muestra (borrador encima de la config) la manda intacta", () => {
    const config = aplicarBorrador(DEL_SERVIDOR, { n_por_distrito: { "150128": 200, "150133": 200, "150110": 200 } });
    const c = enviada(cuerpoPersistWorkspace(config, {}, {}, "field"));
    expect(c.dimensiones_cuota).toEqual(DECLARACION);
    expect(c.caracter_cuotas).toEqual({ sexo: "meta", condicion: "referencial" });
  });

  it("cambiar territorios o recalcular la población (config con cambios encima) la manda intacta", () => {
    const c = enviada(cuerpoPersistWorkspace({ ...DEL_SERVIDOR, territorios: ["150110"] }, {}, {}, "field"));
    expect(c.dimensiones_cuota).toEqual(DECLARACION);
    expect(normalizarDeclaracionCuotas(c.dimensiones_cuota)).toEqual(DECLARACION);
  });
});
