import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { TraspasoAMonitoreo } from "./TraspasoAMonitoreo";
import type { FilaDelTraspaso } from "./filasDelTraspaso";

const FILAS: FilaDelTraspaso[] = [
  { id: "plan", que: "Cursos-horario", detalle: "2 titulares y 1 reserva", como: "recibo", donde: "Insumos › Fuentes, Entrega de Material", estado: "al-dia" },
  { id: "accesos", que: "Enlaces por aula", detalle: "Falta preparar los enlaces.", como: "recibo", donde: "Insumos › Fuentes", estado: "sin-entregar", rotuloEstado: "Sin preparar", accion: "ir-a-accesos" },
  { id: "corte", que: "Cortes de supervisión", detalle: "Lo decide Monitoreo", como: "vuelve", donde: "Control › Supervisión", estado: "sin-dato", causa: "No se lee aquí." },
];

const pintar = (accionDeFila?: (f: FilaDelTraspaso) => string) =>
  renderToStaticMarkup(<MemoryRouter><TraspasoAMonitoreo modo="aulas" filas={FILAS} propio="Las respuestas de la plataforma." accion={<button type="button">Abrir Monitoreo</button>} accionDeFila={accionDeFila} /></MemoryRouter>);

describe("Traspaso a Monitoreo", () => {
  it("es una tabla con las cuatro columnas del prototipo y una celda por columna en cada fila", () => {
    const html = pintar();
    expect(html).toContain('role="table" aria-label="Traspaso a Monitoreo"');
    const encabezados = [...html.matchAll(/<span role="columnheader">([^<]+)<\/span>/g)].map((m) => m[1]);
    expect(encabezados).toEqual(["Insumo", "Entrega", "Vista en Monitoreo", "Estado"]);
    const filas = html.split('class="rec-traspaso-fila" role="row"').slice(1);
    expect(filas).toHaveLength(FILAS.length);
    for (const fila of filas) {
      expect(fila.match(/role="rowheader"/g)).toHaveLength(1);
      expect(fila.match(/role="cell"/g)).toHaveLength(3);
    }
  });

  it("nombra cómo llega cada cosa con lo que hay que hacer y el estado con su rótulo", () => {
    const html = pintar();
    expect(html).toContain("Con el botón Entregar");
    expect(html).toContain("De Monitoreo a Material");
    expect(html).toContain("Al día");
    expect(html).toContain("Sin preparar");
    expect(html).toContain("Sin dato");
    // La causa de un estado que no está al día se lee bajo el chip, sin pasar el puntero.
    expect(html).toContain('<span class="rec-traspaso-causa">No se lee aquí.</span>');
  });

  it("una fila al día no pinta causa aunque la traiga", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><TraspasoAMonitoreo modo="aulas" filas={[{ ...FILAS[0], causa: "No debería verse." }]} propio="x" /></MemoryRouter>,
    );
    expect(html).not.toContain("No debería verse.");
    expect(html).not.toContain("rec-traspaso-causa");
  });

  it("lleva el pie de lo que Monitoreo conecta por su cuenta y la acción del panel", () => {
    const html = pintar();
    expect(html).toContain("Monitoreo conecta por su cuenta");
    expect(html).toContain("Las respuestas de la plataforma.");
    expect(html).toContain("Abrir Monitoreo");
  });

  it("la acción de una fila sólo aparece si quien monta la tabla sabe resolverla", () => {
    expect(pintar()).not.toContain("Ir a Accesos");
    expect(pintar((f) => (f.accion === "ir-a-accesos" ? "Ir a Accesos" : ""))).toContain("Ir a Accesos");
  });

  // Gonzalo pidió las columnas alineadas en todas las filas: una sola grilla declara las pistas y cada fila las
  // hereda con subgrid; ninguna fila declara las suyas.
  it("una sola grilla declara las pistas del prototipo y las filas las heredan", () => {
    const css = readFileSync(new URL("./traspasoAMonitoreo.css", import.meta.url), "utf8");
    expect(css).toMatch(/--rec-traspaso-como: 210px;/);
    expect(css).toMatch(/--rec-traspaso-donde: 240px;/);
    expect(css).toMatch(/--rec-traspaso-estado: 170px;/);
    expect(css).toMatch(/\.rec-traspaso-fila \{[^}]*grid-template-columns: subgrid;/);
    expect(css.match(/grid-template-columns: minmax\(0, 1fr\) var/g)).toHaveLength(1);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it("cada lugar de Monitoreo que existe en el modo es un enlace a esa pestaña", () => {
    const html = pintar();
    expect(html).toContain('href="/monitoreo?modo=aulas&amp;seccion=insumos&amp;pestana=fuentes"');
    // "Control › Supervisión" no existe en Monitoreo de aulas: queda como texto, sin inventar un destino.
    expect(html).toContain("<span>Control › Supervisión</span>");
  });
});
