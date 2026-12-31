// Lote B de Monitoreo (16/11): inspectores de Control que entran y se funden (M4), Equipo sin desplazamiento
// horizontal con el inspector (M5, M14), la Bandeja que no salta al filtrar (M7) y cifras de los inspectores en la
// misma línea base aunque el rótulo parta (M10).
//
// Lectura textual: happy-dom no maqueta tablas ni retículas. La medida en Chromium se hizo sobre estas hojas.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (archivo: string) => fs.readFileSync(path.join(aqui, archivo), "utf8");
const sinComentarios = (texto: string) => texto.replace(/\/\*[\s\S]*?\*\//g, "");
const regla = (css: string, selector: string) => {
  const bloque = new RegExp(`(?:^|\\n|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css);
  return bloque ? bloque[1] : "";
};

const bandejaTsx = leer("BandejaTab.tsx");
const equipoTsx = leer("EquipoTab.tsx");
const reportesTsx = leer("ReportesTab.tsx");
const bandejaCss = sinComentarios(leer("bandeja.css"));
const equipoCss = sinComentarios(leer("equipo.css"));
const ocurrenciasCss = sinComentarios(leer("ocurrencias.css"));
const anulacionesCss = sinComentarios(leer("anulaciones.css"));

describe("M4: los inspectores entran deslizando y su cuerpo se funde al cambiar de foco", () => {
  it("Bandeja y Equipo: el panel lleva data-entra=\"lado\" y el cuerpo, con la key del foco, data-entra=\"aparece\"", () => {
    expect(bandejaTsx).toMatch(/className="mon-ban-panel mon-ban-inspector"[^>]*data-entra="lado"/);
    expect(bandejaTsx).toMatch(/<div key=\{caso\.id\} className="mon-ban-inspector-cuerpo" data-entra="aparece">/);
    expect(equipoTsx).toMatch(/className="mon-eq-panel mon-eq-inspector"[^>]*data-entra="lado"/);
    expect(equipoTsx).toMatch(/<div key=\{fila\.clave\} className="mon-eq-inspector-cuerpo" data-entra="aparece">/);
  });

  it("Reportes: el detalle de la UMP se funde con la key de la UMP", () => {
    expect(reportesTsx).toMatch(/<section key=\{elegida\.ump\} className="mon-rep-elegida"[^>]*data-entra="aparece">/);
  });

  it("el fundido dura 160 ms (--motion-dur-fast) y gana a la duración base del gesto", () => {
    // Clase más atributo: especificidad (0,2,0), por encima de [data-entra="aparece"] (0,1,0) sin depender del orden.
    expect(regla(bandejaCss, ".mon-ban-inspector-cuerpo[data-entra],\n.mon-ban-filas[data-entra]")).toMatch(/animation-duration:\s*var\(--motion-dur-fast\)/);
    expect(regla(equipoCss, ".mon-eq-inspector-cuerpo[data-entra]")).toMatch(/animation-duration:\s*var\(--motion-dur-fast\)/);
    expect(regla(ocurrenciasCss, ".mon-rep-elegida[data-entra]")).toMatch(/animation-duration:\s*var\(--motion-dur-fast\)/);
  });
});

describe("M5 y M14: Equipo con el inspector, filas de una línea y sin desplazamiento horizontal", () => {
  it("la celda de distritos es un nombre o un conteo, con la lista en el title; nunca unida con comas", () => {
    expect(equipoTsx).not.toMatch(/distritos\.join\(", "\)/);
    expect(equipoTsx).toMatch(/<td className="is-distritos" title=\{distritos\.titulo \|\| undefined\}>\{distritos\.texto\}<\/td>/);
    const celda = regla(equipoCss, ".mon-eq-tabla tbody td.is-distritos");
    expect(celda).not.toMatch(/white-space:\s*normal/);
    expect(celda).toMatch(/text-overflow:\s*ellipsis/);
  });

  it("el estado solo muestra la excepción", () => {
    expect(equipoTsx).not.toMatch(/"Activo"/);
    expect(equipoTsx).toMatch(/<td className="is-estado">\{estadoDeExcepcion\(fila\)\}<\/td>/);
  });

  it("con el inspector, la tabla suelta Estado, Efectivas por día y coordinación (cabecera y celda)", () => {
    expect(equipoTsx).toMatch(/<th scope="col" className="is-estado">Estado<\/th>/);
    expect(equipoTsx).toMatch(/<th scope="col" className="is-por-dia">Efectivas por día<\/th>/);
    expect((equipoTsx.match(/<th scope="col" className="[^"]*\bis-coordinacion\b[^"]*"/g) ?? []).length).toBe(4);
    expect(regla(equipoCss, ".mon-eq.con-inspector .mon-eq-tabla .is-estado,\n.mon-eq.con-inspector .mon-eq-tabla .is-por-dia,\n.mon-eq.con-inspector .mon-eq-tabla .is-coordinacion")).toMatch(/display:\s*none/);
    // Lo que suelta la tabla se lee en el inspector.
    expect(equipoTsx).toMatch(/className="mon-eq-subtitulo">Efectivas por día<\/h4>/);
    expect(equipoTsx).toMatch(/className="mon-eq-chips"/);
    expect(equipoTsx).toMatch(/>Registro de coordinación<\/h4>/);
  });

  it("la tabla angosta cede por el ancho de su contenedor, no de la ventana", () => {
    expect(regla(equipoCss, ".mon-eq-tabla-panel")).toMatch(/container:\s*mon-eq-tabla \/ inline-size/);
    expect(equipoCss).toMatch(/@container mon-eq-tabla \(max-width: \d+px\)\s*\{[\s\S]*?\.mon-eq-proporcion-barra\s*\{\s*display:\s*none;/);
    expect(equipoCss).not.toMatch(/@media \(max-width: 1180px\)\s*\{\s*\.mon-eq-tabla tbody td\.is-distritos/);
  });
});

describe("M7: la Bandeja no salta al filtrar", () => {
  it("la línea del conteo existe siempre y reserva su alto", () => {
    expect(bandejaTsx).toMatch(/<span className="mon-ban-base mon-ban-conteo" role="status">/);
    const linea = regla(bandejaCss, ".mon-ban-conteo");
    // Base fija: el corte de línea no depende del texto del conteo.
    expect(linea).toMatch(/flex:\s*1 1 14rem/);
    expect(linea).toMatch(/min-height:\s*1lh/);
  });

  it("la lista reinicia su entrada con la key del filtro, en el tbody y no fila por fila", () => {
    expect(bandejaTsx).toMatch(/<tbody key=\{`\$\{motivo \?\? ""\}\|\$\{distrito \?\? ""\}`\} className="mon-ban-filas" data-entra="aparece">/);
    expect(leer("FilaDeCaso.tsx")).not.toMatch(/data-entra/);
  });
});

describe("M10: cifras de los inspectores en la misma línea base", () => {
  for (const [nombre, css, selector] of [
    ["Equipo", equipoCss, ".mon-eq-cifras > div"],
    ["Reportes", ocurrenciasCss, ".mon-rep-cifras > div"],
    ["Anulaciones", anulacionesCss, ".mon-anu-impacto > div"],
  ] as const) {
    it(`${nombre}: cada par rótulo y cifra ocupa dos filas del dl (subgrid)`, () => {
      const par = regla(css, selector);
      expect(par).toMatch(/display:\s*grid/);
      expect(par).toMatch(/grid-row:\s*span 2/);
      expect(par).toMatch(/grid-template-rows:\s*subgrid/);
    });
  }
});
