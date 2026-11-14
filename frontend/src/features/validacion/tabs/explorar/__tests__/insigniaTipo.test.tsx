// V-14: el tipo de una variable lleva el mismo color en la insignia del selector, el punto de la lista y los chips:
// un solo mapa (`TIPO_TONO`) hacia los tokens `--tipo-*`.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import ChipsTipo from "../ChipsTipo";
import InsigniaTipo from "../InsigniaTipo";
import { TIPO_TONO, type TipoVariable } from "../tiposVariable";

const TIPOS: TipoVariable[] = ["so", "sm", "num", "fecha", "texto", "mixto"];

describe("color del tipo", () => {
  test("la insignia lleva el tono del mapa común y el sello se tiñe con él", () => {
    for (const tipo of TIPOS) {
      const html = renderToStaticMarkup(<InsigniaTipo tipo={tipo} />);
      expect(html).toContain(`data-tono="${TIPO_TONO[tipo]}"`);
      expect(html).toContain("vx-sello-tipo");
    }
  });

  test("el chip de cada tipo usa el mismo tono que la insignia", () => {
    const conteo = { todas: 6, so: 1, sm: 1, num: 1, fecha: 1, texto: 1 };
    const html = renderToStaticMarkup(<ChipsTipo valor="todas" conteo={conteo} onCambio={() => {}} etiqueta="Tipos" />);
    for (const tipo of ["so", "sm", "num", "texto"] as const) expect(html).toContain(`data-tono="${TIPO_TONO[tipo]}"`);
  });

  test("con `familias`, sólo esas además de Todas", () => {
    const conteo = { todas: 2, so: 1, sm: 0, num: 1, fecha: 0, texto: 0 };
    const html = renderToStaticMarkup(
      <ChipsTipo valor="todas" conteo={conteo} onCambio={() => {}} etiqueta="Tipos" familias={["so", "num"]} />,
    );
    expect(html).toContain("Única");
    expect(html).toContain("Numérica");
    expect(html).not.toContain("Abierta");
    expect(html).not.toContain("Fecha");
  });
});
