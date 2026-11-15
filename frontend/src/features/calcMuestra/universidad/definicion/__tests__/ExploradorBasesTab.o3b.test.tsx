/**
 * Oleada 3b, 5.10: la tarjeta de la variable a la izquierda y "Columnas de la
 * base" como tabla a la derecha. El botón del pie solo aparece si llega
 * `onReconstruir`.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalcMuestraAulasState } from "../../../../../api/client";
import { ExploradorBasesTab } from "../ExploradorBasesTab";

const conMarco = {
  frame: {
    aula_frame: [
      { classroom_id: "CH-1", faculty: "Ciencias", eligible_students: 30 },
      { classroom_id: "CH-2", faculty: "Letras", eligible_students: 12 },
      { classroom_id: "CH-3", faculty: "Ciencias", eligible_students: 22 },
    ],
  },
} as unknown as CalcMuestraAulasState;

describe("Explorador (5.10)", () => {
  it("sin bases: el vacío vive dentro de la superficie", () => {
    const html = renderToStaticMarkup(<ExploradorBasesTab aulasState={null} workspace={null} />);
    expect(html).toContain("Todavía no hay bases declaradas");
    expect(html).not.toContain("Columnas de la base");
  });

  it("con el marco: tarjeta antes que la tabla de columnas, con sus tres encabezados", () => {
    const html = renderToStaticMarkup(<ExploradorBasesTab aulasState={conMarco} workspace={null} />);
    const tarjeta = html.indexOf('class="cmv2-expb-card"');
    const tabla = html.indexOf("Columnas de la base");
    expect(tarjeta).toBeGreaterThan(-1);
    expect(tabla).toBeGreaterThan(tarjeta);
    const inicioTabla = html.indexOf('<table class="pulso-table" aria-label="Columnas de la base"');
    expect(inicioTabla).toBeGreaterThan(tarjeta);
    const tablaHtml = html.slice(inicioTabla);
    for (const th of ["Columna", "Con dato", "Distintos"]) expect(tablaHtml).toMatch(new RegExp(`<th[^>]*>(<button[^>]*>)?${th}`));
    // La columna elegida es la fila seleccionada de la tabla del kit.
    expect(tablaHtml).toContain('aria-selected="true"');
    // Sin onReconstruir no se dibuja el pie.
    expect(html).not.toContain("cmv2-expb-pie");
  });

  it("con onReconstruir: el pie lleva la acción, deshabilitada si no se puede", () => {
    const html = renderToStaticMarkup(
      <ExploradorBasesTab aulasState={conMarco} workspace={null} onReconstruir={() => undefined} />,
    );
    expect(html).toContain("cmv2-expb-pie");
    expect(html).toMatch(/<button type="button" class="cmv2-expb-reconstruir" disabled="">Calcular población y cursos-horario elegibles<\/button>/);
  });
});
