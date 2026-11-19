import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { SeleccionCajon } from "./SeleccionPaneles";

/**
 * M4-7: el cajón "Tablas de la selección" entra con el gesto "sube" de movimiento.css y la duración de un panel,
 * sin dejar de ser un Panel del kit (formatoDelModulo.contract P2). La salida sigue en seco: el cajón se desmonta
 * al cerrar y animarla pide conservar una copia, que es del kit y no de este módulo.
 */
const css = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../mapaPage.css"), "utf8");

describe("cajón de tablas de la selección", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/hojas-ruta?seccion=seleccion&pestana=cuotas"]}>
      <SeleccionCajon titulares={[]} reemplazos={[]} cuotas={null} />
    </MemoryRouter>,
  );

  it("lleva el gesto de entrada y sigue siendo un Panel", () => {
    expect(html).toContain('data-entra="sube"');
    expect(html).toContain("pulso-panel");
    expect(html).toContain("hr-sel-cajon");
  });

  it("su hoja fija la duración de panel y apaga el escalonado", () => {
    const regla = /\.pulso-panel\.hr-sel-cajon \{[^}]*animation-duration: var\(--motion-dur-panel\)[^}]*animation-delay: 0ms/;
    expect(css).toMatch(regla);
  });
});
