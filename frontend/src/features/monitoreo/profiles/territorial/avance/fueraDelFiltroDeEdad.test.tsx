/**
 * Z21 (checklist de zonas de Monitoreo territorial): el motor deja fuera del avance general la encuesta cuya edad cae
 * fuera del filtro del envío y lo publica en `advance$fuera_del_filtro` y por distrito. La pantalla dice cuántas
 * quedan fuera, con el rango, en Resumen (bajo la cifra, por distrito y en el total) y en la lectura de la insignia de
 * Avance; y avisa de las efectivas sin edad. Sin filtro declarado (corte heredado) no aparece nada.
 */

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { insigniasDelModo, lecturaDelAvance } from "../navegacion/barraTerritorial";
import { fueraDelFiltroDeEdad, rangoDeEdad } from "./fueraDelFiltroDeEdad";
import { ResumenTerritorial } from "./Resumen";
import { CORTE_DE_RESUMEN } from "./fixtures/corteDeResumen";

const AVISO = "2 encuestas efectivas sin edad: cuentan en su zona porque sin la edad no se puede aplicar el filtro de 18 a 25 años.";

const CON_FILTRO = {
  ...CORTE_DE_RESUMEN,
  advance: {
    ...CORTE_DE_RESUMEN.advance,
    district_progress: (CORTE_DE_RESUMEN.advance?.district_progress ?? []).map((fila, i) => ({ ...fila, fuera_del_filtro: i === 0 ? 3 : 0 })),
    fuera_del_filtro: { n: 3, sin_edad: 2, min: 18, max: 25, message: "", aviso_sin_edad: AVISO },
  },
} as MonitoreoTerritorialDashboard;

const pintar = (reports: MonitoreoTerritorialDashboard) => renderToStaticMarkup(
  <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=avance&pestana=resumen"]}>
    <ResumenTerritorial reports={reports} />
  </MemoryRouter>,
);

describe("encuestas fuera del filtro de edad en el avance (Z21)", () => {
  it("lee lo que publica el motor, con el rango y el conteo por distrito", () => {
    const filtro = fueraDelFiltroDeEdad(CON_FILTRO);
    expect(filtro?.frase).toBe("3 encuestas quedan fuera del filtro de edad (18 a 25 años)");
    expect(filtro?.avisoSinEdad).toBe(AVISO);
    expect([...(filtro?.porDistrito ?? [])]).toEqual([["150135", 3]]);
    expect(rangoDeEdad(18, null)).toBe("desde 18 años");
    expect(rangoDeEdad(null, 25)).toBe("hasta 25 años");
  });

  it("Resumen lo dice bajo la cifra, en el distrito y en el total, con el aviso de las que no traen edad", () => {
    const html = pintar(CON_FILTRO);
    expect(html).toContain("<b>3 encuestas quedan fuera del filtro de edad (18 a 25 años)</b>: no cuentan para la meta ni en su distrito.");
    expect(html).toContain(AVISO);
    expect(html.match(/\(3 por edad\)/g)?.length).toBe(2);
  });

  it("la insignia de Avance de la cabecera lo lleva en su lectura", () => {
    expect(insigniasDelModo(lecturaDelAvance(CON_FILTRO), null).avance).toMatchObject({
      lectura: "37 casos que cuentan de una meta de 36; 3 encuestas quedan fuera del filtro de edad (18 a 25 años)",
    });
  });

  it("una sola encuesta concuerda en singular", () => {
    const una = { ...CON_FILTRO, advance: { ...CON_FILTRO.advance, fuera_del_filtro: { n: 1, sin_edad: 0, min: 18, max: 25, message: "", aviso_sin_edad: "" } } } as MonitoreoTerritorialDashboard;
    expect(fueraDelFiltroDeEdad(una)?.frase).toBe("1 encuesta queda fuera del filtro de edad (18 a 25 años)");
  });

  it("sin filtro declarado (corte heredado) o sin nada fuera, no se dice nada", () => {
    expect(fueraDelFiltroDeEdad(CORTE_DE_RESUMEN as MonitoreoTerritorialDashboard)).toBeNull();
    const cero = { ...CON_FILTRO, advance: { ...CON_FILTRO.advance, fuera_del_filtro: { n: 0, sin_edad: 0, min: 18, max: 25, message: "", aviso_sin_edad: "" } } } as MonitoreoTerritorialDashboard;
    expect(fueraDelFiltroDeEdad(cero)).toBeNull();
    const html = pintar(CORTE_DE_RESUMEN as MonitoreoTerritorialDashboard);
    expect(html).not.toContain("filtro de edad");
    expect(html).not.toContain("por edad");
    expect(insigniasDelModo(lecturaDelAvance(CORTE_DE_RESUMEN as MonitoreoTerritorialDashboard), null).avance).toMatchObject({ lectura: "37 casos que cuentan de una meta de 36" });
  });
});
