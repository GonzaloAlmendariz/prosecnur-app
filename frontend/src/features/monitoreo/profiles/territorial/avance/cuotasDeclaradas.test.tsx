import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";

import { normalizarCuotasDeclaradas } from "../../../../../api/monitoreoTerritorialCuotas";
import { AvanceCuotasDeclaradas } from "./AvanceCuotasDeclaradas";
import { avancePorZona, faltaDeZona } from "./porZonaModelo";
import { columnasDeAvance, encabezadoDeMatriz } from "./cuotasDeclaradasVista";
import { CORTE_LIMA_SIN_VARIABLE, CORTE_REGIONES } from "./fixtures/corteDeCuotasDeclaradas";

// ADR 0147: el avance con dimensiones declaradas. Rojo antes: el tablero leía el corte v2 como heredado y
// convertía la celda sin variable en 0 efectivas y 0 que faltan.
describe("avance con cuotas declaradas", () => {
  it("una dimensión sin variable no se cuenta como 0: Resumen y Mapa la reciben marcada", () => {
    const m = avancePorZona(CORTE_LIMA_SIN_VARIABLE)!;
    expect(m.declarado).toBe(true);
    expect(m.celdasSinVariable).toBe(4);
    expect(m.zonas[0].celdas.every((c) => c.sinVariable)).toBe(true);
    expect(m.zonas[0].celdas.map((c) => c.sexo)).toEqual(["Hombre, cursa", "Hombre, no cursa", "Mujer, cursa", "Mujer, no cursa"]);
    expect(faltaDeZona(m.zonas[0])).toBe(0);
  });

  it("la matriz dice sin variable, nunca 0 de 50", () => {
    const html = renderToStaticMarkup(<MemoryRouter><AvanceCuotasDeclaradas modelo={normalizarCuotasDeclaradas(CORTE_LIMA_SIN_VARIABLE)!} /></MemoryRouter>);
    expect(html).toContain("<b>sin variable</b><small>meta 50</small>");
    expect(html).not.toMatch(/<b>0<\/b><small>de 50<\/small>/);
    expect(html).toContain("Sin variable</strong>");
    expect(html).toContain("4 celdas quedan sin medir");
    expect(html).toContain("no tiene columna en la base");
    // Fuera del filtro de edad, con su conteo y su causa.
    expect(html).toContain("Fuera del filtro de edad <small>(de 18 a 25 años)</small>");
    expect(html).toContain("No cuentan en ninguna celda ni en las efectivas de su zona.");
  });

  it("una ficha con excedente en una meta y falta en otra no está completa y el excedente no suma", () => {
    const m = normalizarCuotasDeclaradas(CORTE_LIMA_SIN_VARIABLE)!;
    const f = m.fichas!.items[0];
    expect(f.estado).toBe("en_curso");
    expect(f.completa).toBe(false);
    const html = renderToStaticMarkup(<MemoryRouter><AvanceCuotasDeclaradas modelo={m} /></MemoryRouter>);
    const fila = html.slice(html.indexOf("<b>F001</b>"), html.indexOf("<b>F002</b>"));
    expect(fila).toContain("3 de 4");
    expect(fila).not.toContain("5 de 4");
    expect(fila).toContain("En curso");
    expect(fila).not.toContain("Completa");
    expect(fila).toContain("+2");
  });

  it("regiones: celdas del catálogo, faltan por perfil por sede y ámbito, tope por centro y sin celda con su causa", () => {
    const html = renderToStaticMarkup(<MemoryRouter><AvanceCuotasDeclaradas modelo={normalizarCuotasDeclaradas(CORTE_REGIONES)!} /></MemoryRouter>);
    for (const t of ["Mujer, cursa, urbano", "Cusco, Cusco urbano", "Cusco, Centros poblados", "(Urbano)", "(más atrasado)",
      "Huayllarcocha", "Excede el tope", "12 de 10", "1 encuesta del área sin centro poblado: no se descuenta de ningún tope.",
      "Sin celda por condición de estudio", "El valor no es un nivel declarado: &quot;3&quot; (3), &quot;(vacío)&quot; (1).", "Sede o zona"]) {
      expect(html).toContain(t);
    }
    expect(html).not.toMatch(/edad<\/th>/i);
  });

  // N27 y N37 de la auditoría estética: el rótulo de tres partes por columna ("Hombre, cursa estudios superiores,
  // urbano") se montaba con sus vecinos. Rojo antes: el encabezado era una sola fila con el rótulo entero.
  it("el encabezado de la matriz va en niveles, uno por dimensión, con un grupo por juego de dimensiones", () => {
    const m = normalizarCuotasDeclaradas(CORTE_REGIONES)!;
    const e = encabezadoDeMatriz(columnasDeAvance(m), m.dimensiones);
    expect(e.filas.length).toBeGreaterThan(1);
    const cubiertas = (fila: typeof e.filas[number]) => fila.reduce((s, h) => s + h.span, 0);
    expect(cubiertas(e.filas[0])).toBe(e.columnas.length);
    // Ningún rótulo del encabezado junta dimensiones con comas: cada nivel dice una sola cosa.
    for (const fila of e.filas.slice(e.filas.length > m.dimensiones.length ? 1 : 0)) for (const h of fila) expect(h.rotulo).not.toMatch(/, /);
    const html = renderToStaticMarkup(<MemoryRouter><AvanceCuotasDeclaradas modelo={m} /></MemoryRouter>);
    const thead = html.slice(html.indexOf("<thead>"), html.indexOf("</thead>"));
    expect(thead).toMatch(/<th scope="colgroup" colspan="\d+"[^>]*><span>Hombre<\/span>/i);
    expect(thead).not.toContain("<span>Mujer, cursa, urbano</span>");
    expect(thead).toContain('title="Hombre, cursa"');
    // La celda dice la cifra y la meta; lo que falta va al título y a "Faltan por perfil".
    expect(html).not.toMatch(/<em>faltan \d+<\/em>/);
  });

  it("un envío heredado no es declarado: sigue con el tablero de siempre", () => {
    const heredado = { kind: "cuotas", total: { meta: 4 }, zonas: [{ id_zona: "150101", celdas: [{ sexo: "Hombre", rango_edad: "18 a 29", meta: 2, efectivas: 1, falta: 1 }] }] };
    expect(normalizarCuotasDeclaradas(heredado)).toBeNull();
    const m = avancePorZona(heredado)!;
    expect(m.declarado).toBeUndefined();
    expect(m.zonas[0].celdas[0]).toMatchObject({ sexo: "Hombre", rangoEdad: "18 a 29", efectivas: 1, falta: 1 });
    expect(faltaDeZona(m.zonas[0])).toBe(1);
  });
});
