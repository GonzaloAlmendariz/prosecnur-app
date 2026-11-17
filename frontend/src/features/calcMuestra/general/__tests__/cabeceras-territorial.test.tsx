/**
 * D13 del plan de maquetas: la cabecera "Diseño de rutas" de la entrega
 * territorial lleva el chip "Pendiente", como en la maqueta. Es la única sección
 * del modo: sin contador de pestañas (hallazgos a 1024, 2026-11-14). El diseño
 * se hace en Hojas de ruta; mientras se lee el tipo o si la lectura falla, la
 * cabecera no afirma ningún estado.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { TabHeadingEstado } from "../../../../components/TabHeading";
import { estadoDelDisenoDeRutas, type EstadoEntregaTerritorial } from "../entregaTerritorial";
import { EntregaTerritorial } from "../TerritorialHandoff";

const noop = () => {};

function cabecera(estado: EstadoEntregaTerritorial, disenoDeRutas?: TabHeadingEstado): string {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/calc-muestra?modo=territorial-handoff"]}>
      <EntregaTerritorial estado={estado} disenoDeRutas={disenoDeRutas} onOpen={noop} onReintentar={noop} />
    </MemoryRouter>,
  );
  return html.match(/<header class="pulso-tab-heading[\s\S]*?<\/header>/)?.[0] ?? "";
}

describe("cabecera de la entrega territorial", () => {
  it.each([
    [{ clave: "listo", tipo: "Territorial aleatorio" }],
    [{ clave: "sin-tipo" }],
  ] as const)("con el tipo leído (%o) dice Pendiente fuera del h2", (estado) => {
    const html = cabecera(estado);
    expect(html).not.toContain("pestaña 1 de 1");
    expect(html).toContain('<h2>Diseño de rutas</h2>');
    expect(html).toContain('class="pulso-tab-heading-estado" data-estado="pendiente">Pendiente</span>');
  });

  it.each([
    [{ clave: "leyendo" }],
    [{ clave: "error", mensaje: "El servidor no respondió." }],
  ] as const)("sin el tipo (%o) no afirma estado", (estado) => {
    const html = cabecera(estado);
    expect(html).not.toBe("");
    expect(html).not.toContain("pulso-tab-heading-estado");
  });

  // Demo de Lima (17/11): con la muestra seleccionada y en campo, la cabecera
  // decía Pendiente. Lee el estado de Hojas de ruta del resumen del proyecto.
  it("con la muestra seleccionada en Hojas de ruta dice Listo", () => {
    const hojas = {
      phase: "field",
      districts_count: 8,
      n_objetivo: 800,
      blocks_count: 100,
      replacement_blocks_count: 100,
      interviews_count: 800,
      quota_assigned: 0,
      from_pilot: false,
    };
    expect(estadoDelDisenoDeRutas(hojas)).toBe("listo");
    expect(estadoDelDisenoDeRutas({ ...hojas, blocks_count: 0 })).toBe("parcial");
    expect(estadoDelDisenoDeRutas({ ...hojas, blocks_count: 0, districts_count: 0, n_objetivo: 0 })).toBe("pendiente");
    expect(estadoDelDisenoDeRutas(null)).toBeUndefined();
    const html = cabecera({ clave: "listo", tipo: "Territorial aleatorio" }, "listo");
    expect(html).toContain('class="pulso-tab-heading-estado" data-estado="listo">Listo</span>');
  });
});
