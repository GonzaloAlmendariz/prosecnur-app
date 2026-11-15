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

import type { EstadoEntregaTerritorial } from "../entregaTerritorial";
import { EntregaTerritorial } from "../TerritorialHandoff";

const noop = () => {};

function cabecera(estado: EstadoEntregaTerritorial): string {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/calc-muestra?modo=territorial-handoff"]}>
      <EntregaTerritorial estado={estado} onOpen={noop} onReintentar={noop} />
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
});
