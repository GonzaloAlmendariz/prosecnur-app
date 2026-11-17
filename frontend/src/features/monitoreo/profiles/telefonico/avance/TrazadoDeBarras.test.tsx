import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ALTO_CIFRA_PCT, TrazadoDeBarras, alturaDeCifra } from "./TrazadoDeBarras";

const columnas = [
  { fecha: "2026-07-02", total: 109, titulo: "", segmentos: [{ clase: "is-serie-0", valor: 109 }] },
  { fecha: "2026-07-03", total: 1100, titulo: "", segmentos: [{ clase: "is-serie-0", valor: 1100 }] },
];

describe("banda de días sin registro", () => {
  const cinco = ["01", "02", "03", "04", "05"].map((d) => ({
    fecha: `2026-07-${d}`, total: 10, titulo: "", segmentos: [{ clase: "is-serie-0", valor: 10 }],
  }));

  it("angosta (uno o dos días) usa el rótulo corto y deja el completo como título", () => {
    const html = renderToStaticMarkup(
      <TrazadoDeBarras columnas={cinco} tituloIzquierdo="Llamados" banda={{ desde: 4, rotulo: "Sin registro en la hoja", rotuloCorto: "Sin hoja" }} />,
    );
    expect(html).toContain("mon-trazado-banda is-angosta");
    expect(html).toContain('title="Sin registro en la hoja"');
    expect(html).toContain(">Sin hoja<");
  });

  it("ancha conserva el rótulo completo en horizontal", () => {
    const html = renderToStaticMarkup(
      <TrazadoDeBarras columnas={cinco} tituloIzquierdo="Llamados" banda={{ desde: 1, rotulo: "Sin registro en la hoja", rotuloCorto: "Sin hoja" }} />,
    );
    expect(html).not.toContain("is-angosta");
    expect(html).toContain(">Sin registro en la hoja<");
    expect(html).not.toContain(">Sin hoja<");
  });
});

describe("trazado de un panel por escala", () => {
  it("pinta el eje izquierdo con título y marcas en es-PE", () => {
    const html = renderToStaticMarkup(<TrazadoDeBarras columnas={columnas} tituloIzquierdo="Efectivas por día" />);
    expect(html).toContain("Efectivas por día");
    expect(html).toContain(">1,250<");
    expect(html).not.toContain("mon-trazado-eje is-derecho");
  });

  it("el acumulado va en su propio panel, con la meta en la misma escala y sin fechas", () => {
    const html = renderToStaticMarkup(
      <TrazadoDeBarras
        sinFechas
        columnas={columnas}
        tituloIzquierdo="Acumulado contra la meta"
        linea={{ valores: [109, 1209], rotuloFinal: "1,209" }}
        referencia={{ valor: 1400, rotulo: "Meta 1,400" }}
      />,
    );
    expect(html).toContain("mon-trazado is-linea");
    expect(html).not.toContain("mon-trazado-pila");
    expect(html).not.toContain("mon-trazado-fechas");
    // Una sola escala: 0 a 1,500, y la meta cae en 1,400 de ESA escala.
    expect(html).toContain(">1,500<");
    const meta = Number(/mon-trazado-referencia" style="bottom:([\d.]+)%/.exec(html)?.[1]);
    expect(meta).toBeCloseTo((1400 / 1500) * 100, 1);
    expect(html).toMatch(/mon-trazado-cifra is-final[^>]*>1,209</);
  });

  it("QA 2026-11-16: la referencia de las barras se lee en el eje de las barras (36 por día no cruza una meta de 400)", () => {
    const html = renderToStaticMarkup(
      <TrazadoDeBarras
        columnas={[{ fecha: "2026-11-10", total: 36, titulo: "", segmentos: [{ clase: "is-serie-0", valor: 36 }] }]}
        tituloIzquierdo="Efectivas por día"
        referencia={{ valor: 25.4, rotulo: "Necesario al cierre", clase: "is-necesario" }}
      />,
    );
    expect(html).not.toContain("is-derecho");
    const linea = Number(/mon-trazado-referencia is-necesario" style="bottom:([\d.]+)%/.exec(html)?.[1]);
    const barra = Number(/mon-trazado-pila" style="height:([\d.]+)%/.exec(html)?.[1]);
    expect(linea).toBeLessThan(barra);
  });
});

describe("la cifra de la barra no queda tachada por la meta", () => {
  it("si la línea cruza la cifra, la cifra sube por encima de la línea", () => {
    // PDM 02/07: 109 sobre un eje de 150 (72.7 %) y la meta 400 sobre 500 (80 %).
    const barra = (109 / 150) * 100;
    const meta = (400 / 500) * 100;
    const cifra = alturaDeCifra(barra, meta);
    expect(cifra).toBeGreaterThan(meta);
    // MV 07/08 y 08/08: 15 sobre 20 (75 %) y la meta 100 sobre 120 (83.3 %).
    expect(alturaDeCifra(75, (100 / 120) * 100)).toBeGreaterThan((100 / 120) * 100);
  });

  it("con la meta cerca del tope, la cifra baja bajo la línea en vez de salirse del área", () => {
    const meta = 96;
    const cifra = alturaDeCifra(90, meta);
    expect(cifra + ALTO_CIFRA_PCT).toBeLessThanOrEqual(meta);
    expect(cifra).toBeGreaterThanOrEqual(0);
  });

  it("si la línea pasa lejos, la cifra se queda sobre su barra", () => {
    expect(alturaDeCifra(30, 80)).toBe(30);
    expect(alturaDeCifra(90, 40)).toBe(90);
    expect(alturaDeCifra(50, null)).toBe(50);
    // Justo por encima del alto de la cifra ya no la toca.
    expect(alturaDeCifra(50, 50 + ALTO_CIFRA_PCT + 3)).toBe(50);
  });

  it("en el trazado, la cifra que cruzaba la meta queda por encima de la línea", () => {
    const html = renderToStaticMarkup(
      <TrazadoDeBarras
        columnas={[{ fecha: "2026-07-02", total: 109, titulo: "", segmentos: [{ clase: "is-serie-0", valor: 109 }] },
          { fecha: "2026-07-03", total: 133, titulo: "", segmentos: [{ clase: "is-serie-0", valor: 133 }] }]}
        tituloIzquierdo="Efectivas por día"
        referencia={{ valor: 120, rotulo: "Necesario al cierre" }}
      />,
    );
    const meta = Number(/mon-trazado-referencia" style="bottom:([\d.]+)%/.exec(html)?.[1]);
    const cifra = Number(/mon-trazado-cifra" style="bottom:([\d.]+)%">109</.exec(html)?.[1]);
    expect(meta).toBeGreaterThan(0);
    expect(cifra).toBeGreaterThan(meta);
  });
});
