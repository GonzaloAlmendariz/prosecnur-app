/**
 * Z23 (checklist de zonas, ADR 0147 precisiones): con envío por cuotas el Resumen y la insignia de Avance leen
 * `advance.cuotas_cabecera`: "Cuentan para la meta" es la suma de las unidades con cuota, "Sin cuota" va aparte y hay
 * un solo "Faltan". Lo que no cuenta por edad va en líneas propias con su conteo por unidad, y los casos fuera del
 * filtro o sin edad se listan con su rótulo, no como "No cuenta". Sin esas claves no aparece nada nuevo.
 */

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard, TerritorialResponseAuditRow } from "../../../../../api/client";
import { insigniasDelModo, lecturaDelAvance } from "../navegacion/barraTerritorial";
import { construirRecorrido } from "../control/recorridoModel";
import { casosDeUmp } from "./fichaUmpModel";
import { cuentanDelDistrito } from "./cuentanDelDistrito";
import { tablaTerritorialDelCliente } from "../TerritorialOutputsPanel";
import { construirResumen } from "./resumenModel";
import { ResumenTerritorial } from "./Resumen";
import { CORTE_DE_RESUMEN } from "./fixtures/corteDeResumen";

// Cifras del sintético territorial_cuotas: 719 válidas, 716 con cuota, 710 cierran una celda, 5 sin celda, 1 sobre la
// cuota, 3 sin cuota, 90 faltan y 4 sin edad. 710 + 90 = 800.
const CON_CABECERA = {
  ...CORTE_DE_RESUMEN,
  advance: {
    ...CORTE_DE_RESUMEN.advance,
    validas: 719,
    meta: 800,
    no_validas: 14,
    total_respuestas: 733,
    district_progress: (CORTE_DE_RESUMEN.advance?.district_progress ?? []).map((fila, i) => ({ ...fila, fuera_del_filtro: i === 0 ? 2 : 0, sin_edad: i === 0 ? 1 : 0 })),
    cuotas_cabecera: {
      schema: "monitoreo_territorial_cuotas_cabecera_v1", meta: 800, cuentan_para_la_meta: 710, efectivas: 716, sin_celda: 5, sin_cuota: 3, faltan: 90,
      excedente: 1, fuera_del_filtro: 10, sin_edad: 4, base: "Encuestas efectivas de las unidades con cuota", denominador: "Meta del envío", nivel: "estudio",
    },
    fuera_del_filtro: { n: 10, sin_edad: 4, min: 18, max: 25, rotulo: "Fuera del filtro de edad (no elegible)", message: "", aviso_sin_edad: "" },
    sin_edad: {
      n: 4, rotulo: "Sin edad legible (no cuenta hasta corregirla)", message: "",
      por_unidad: [{ id: "080101", nombre: "CUSCO", tipo: "zona", n: 1 }, { id: "150110", nombre: "COMAS", tipo: "zona", n: 3 }],
    },
  },
} as unknown as MonitoreoTerritorialDashboard;

const pintar = (reports: MonitoreoTerritorialDashboard) => renderToStaticMarkup(
  <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=avance&pestana=resumen"]}>
    <ResumenTerritorial reports={reports} />
  </MemoryRouter>,
);

describe("cabecera del envío por cuotas (Z23)", () => {
  it("Cuentan para la meta son las que cierran una celda; lo demás se resta a la vista en el embudo", () => {
    const modelo = construirResumen(CON_CABECERA);
    expect([modelo.cuentan, modelo.meta, modelo.avance]).toEqual([710, 800, "89 %"]);
    expect(modelo.embudo.map((paso) => [paso.clave, paso.valor])).toEqual([
      ["recibidas", 50], ["anuladas", 10], ["corte", 733], ["no-cuentan", 14], ["sin-cuota", 3], ["sin-celda", 5], ["excedente", 1], ["cuentan", 710], ["observacion", 5],
    ]);
    expect(modelo.metaAlcanzada).toBeNull();
    // Una sola cifra: lo que cuenta y lo que falta completan la meta.
    expect(modelo.cuentan + (modelo.cabecera?.faltan ?? 0)).toBe(modelo.meta);
  });

  it("un corte anterior, con las que cierran celdas en `aportan`, da la misma cifra", () => {
    const cabecera = { ...(CON_CABECERA.advance?.cuotas_cabecera as object), cuentan_para_la_meta: 716, aportan: 710, efectivas: undefined };
    const modelo = construirResumen({ ...CON_CABECERA, advance: { ...CON_CABECERA.advance, cuotas_cabecera: cabecera } } as unknown as MonitoreoTerritorialDashboard);
    expect([modelo.cuentan, modelo.cabecera?.efectivas]).toEqual([710, 716]);
  });

  it("en cada distrito cuentan y faltan completan la meta, también en un corte sin la clave nueva", () => {
    expect(cuentanDelDistrito({ validas: 183, meta: 200, brecha: 19, falta_en: "150110" })).toBe(181);
    expect(cuentanDelDistrito({ validas: 183, meta: 200, brecha: 19, falta_en: "150110", cuentan: 181 })).toBe(181);
    expect(cuentanDelDistrito({ validas: 183, meta: 200, brecha: 17 })).toBe(183);
    expect(cuentanDelDistrito({ validas: 40, meta: null, brecha: null, falta_en: "SEDE" })).toBe(40);
  });

  it("el total de la hoja del cliente es el de la barra", () => {
    const total = tablaTerritorialDelCliente(CON_CABECERA)?.total;
    expect(total).toEqual(["Total", "800", "710", "90", "88.8 %"]);
  });

  it("Resumen dice Sin cuota aparte, un solo Faltan y las dos líneas de lo que no cuenta por edad", () => {
    const html = pintar(CON_CABECERA);
    expect(html).toContain("<b>710</b> / 800");
    expect(html).toContain("Sin cuota: <b>3</b>");
    expect(html).toContain("Sin celda asignada: <b>5</b>");
    expect(html).toContain("Asignar en Insumos › Reglas");
    // Una sola cifra de "Faltan" (el chip la repite en su nombre accesible, pero es la misma).
    expect(new Set([...html.matchAll(/Faltan (\d+)/g)].map((m) => m[1]))).toEqual(new Set(["90"]));
    expect(html).not.toMatch(/Faltan \d+ para la meta/);
    expect(html).toContain("Faltan 90 en las celdas de cuota");
    expect(html).toContain("Fuera del filtro de edad (no elegible)<small> (18 a 25 años)</small></span><b>10</b>");
    expect(html).toContain("Sin edad legible (no cuenta hasta corregirla)<small>1 en Cusco y 3 en Comas</small></span><b>4</b>");
    expect(html).toContain("(1 sin edad)");
  });

  it("la insignia de Avance lee la cabecera", () => {
    expect(insigniasDelModo(lecturaDelAvance(CON_CABECERA), null).avance).toMatchObject({
      valor: "88.8 %",
      base: "710/800",
      lectura: "710 casos que cuentan de una meta de 800, faltan 90 en las celdas de cuota, 5 sin celda asignada, 3 sin cuota, 10 encuestas quedan fuera del filtro de edad (18 a 25 años)",
    });
  });

  it("sin cabecera ni sin_edad (corte heredado o por UMP) no aparece nada nuevo", () => {
    const html = pintar(CORTE_DE_RESUMEN as MonitoreoTerritorialDashboard);
    expect(html).not.toContain("Sin cuota");
    expect(html).not.toContain("sin edad");
    expect(html).not.toContain("Fuera del filtro de edad (no elegible)");
    expect(construirResumen(CORTE_DE_RESUMEN as MonitoreoTerritorialDashboard).embudo.some((paso) => paso.clave === "sin-cuota")).toBe(false);
  });

  it("los casos fuera del filtro y sin edad se listan con su rótulo, no como No cuenta", () => {
    const filas = [
      { response_id: "a", advance_block_id: "M1", advance_valid: false, advance_status: "no_elegible", validation_status: "no_elegible", submission_date_iso: "2026-06-13", submission_hour: "10:00" },
      { response_id: "b", advance_block_id: "M1", advance_valid: false, advance_status: "sin_edad", validation_status: "sin_edad", submission_date_iso: "2026-06-13", submission_hour: "11:00" },
      { response_id: "c", advance_block_id: "M1", advance_valid: false, advance_status: "no_defendible", validation_status: "no_defendible", submission_date_iso: "2026-06-13", submission_hour: "12:00" },
    ] as unknown as TerritorialResponseAuditRow[];
    const validacion = { response_audit: filas } as unknown as MonitoreoTerritorialDashboard;
    expect(casosDeUmp(validacion, "1", new Set(["M1"]))?.map((caso) => caso.rotuloDeEstado)).toEqual([
      "Fuera del filtro de edad (no elegible)",
      "Sin edad legible (no cuenta hasta corregirla)",
      "No cuenta",
    ]);
    expect(construirRecorrido(validacion).aplicadores[0].jornadas[0].formularios.map((f) => f.rotuloDeEstado)).toEqual([
      "Fuera del filtro de edad (no elegible)",
      "Sin edad legible (no cuenta hasta corregirla)",
      "No cuenta",
    ]);
  });
});
