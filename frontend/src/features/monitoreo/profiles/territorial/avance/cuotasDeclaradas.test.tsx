import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { normalizarCuotasDeclaradas } from "../../../../../api/monitoreoTerritorialCuotas";
import { AvanceCuotasDeclaradas } from "./AvanceCuotasDeclaradas";
import { avancePorZona, faltaDeZona } from "./porZonaModelo";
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
    const html = renderToStaticMarkup(<AvanceCuotasDeclaradas modelo={normalizarCuotasDeclaradas(CORTE_LIMA_SIN_VARIABLE)!} />);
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
    const html = renderToStaticMarkup(<AvanceCuotasDeclaradas modelo={m} />);
    const fila = html.slice(html.indexOf("<b>F001</b>"), html.indexOf("<b>F002</b>"));
    expect(fila).toContain("3 de 4");
    expect(fila).not.toContain("5 de 4");
    expect(fila).toContain("En curso");
    expect(fila).not.toContain("Completa");
    expect(fila).toContain("+2");
  });

  it("regiones: celdas del catálogo, faltan por perfil por sede y ámbito, tope por centro y sin celda con su causa", () => {
    const html = renderToStaticMarkup(<AvanceCuotasDeclaradas modelo={normalizarCuotasDeclaradas(CORTE_REGIONES)!} />);
    for (const t of ["Mujer, cursa, urbano", "Cusco, Cusco urbano", "Cusco, Centros poblados", "(Urbano)", "(más atrasado)",
      "Huayllarcocha", "Excede el tope", "12 de 10", "1 encuesta del área sin centro poblado: no se descuenta de ningún tope.",
      "Sin celda por condición de estudio", "El valor no es un nivel declarado: &quot;3&quot; (3), &quot;(vacío)&quot; (1).", "Sede o zona"]) {
      expect(html).toContain(t);
    }
    expect(html).not.toMatch(/edad<\/th>/i);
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
