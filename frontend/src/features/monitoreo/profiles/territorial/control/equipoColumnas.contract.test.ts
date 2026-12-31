// Control › Equipo con el registro de coordinación (16/11): 15 columnas y, sin el inspector, la tabla medía 1111 px en
// un marco de 924 a 1024. Las columnas secundarias de coordinación ceden por el ancho del contenedor, igual que con el
// inspector abierto, y lo que se va de la tabla sigue en el inspector. Lectura textual: happy-dom no maqueta tablas; la
// medida por régimen (marcos de 924 a 1610 px, sin desborde) se hizo con Chromium sobre este CSS.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(aqui, "equipo.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tsx = fs.readFileSync(path.join(aqui, "EquipoTab.tsx"), "utf8");

/** Cuerpo de un `@container mon-eq-tabla (max-width: Npx)`, con sus reglas anidadas. */
function bloquesDeContenedor(ancho: number): string[] {
  const marca = `@container mon-eq-tabla (max-width: ${ancho}px)`;
  const bloques: string[] = [];
  let inicio = css.indexOf(marca);
  while (inicio >= 0) {
    const abre = css.indexOf("{", inicio);
    let profundidad = 1;
    let i = abre + 1;
    while (i < css.length && profundidad > 0) {
      if (css[i] === "{") profundidad += 1;
      if (css[i] === "}") profundidad -= 1;
      i += 1;
    }
    bloques.push(css.slice(abre + 1, i - 1));
    inicio = css.indexOf(marca, i);
  }
  return bloques;
}

describe("Equipo sin desborde horizontal, con y sin registro de coordinación ni inspector", () => {
  it("la sección se marca cuando hay registro de coordinación", () => {
    expect(tsx).toMatch(/className=\{`mon-eq\$\{coordinacion \? " con-coordinacion" : ""\}/);
  });

  it("Declaradas, Rendimiento y Supervisión son secundarias en cabecera y celdas; No cuadran no", () => {
    for (const rotulo of ["Declaradas", "Rendimiento", "Supervisión"]) {
      expect(tsx).toMatch(new RegExp(`<th scope="col" className="[^"]*is-coordinacion is-coordinacion-secundaria"[^>]*>(<Termino>)?${rotulo}(</Termino>)?</th>`));
    }
    expect(tsx).toMatch(/<th scope="col" className="is-num is-coordinacion" [^>]*>No cuadran<\/th>/);
    // Cuatro celdas por fila, con y sin dato: tres secundarias en cada rama.
    const celdas = /function CeldasDeCoordinacion[\s\S]*?\n}\n/.exec(tsx)?.[0] ?? "";
    expect(celdas.match(/is-coordinacion-secundaria/g)).toHaveLength(6);
  });

  it("bajo 1440 px de tabla las secundarias ceden y bajo 940 también Efectivas por día", () => {
    const ancho = bloquesDeContenedor(1440).join("\n");
    expect(ancho).toMatch(/\.mon-eq\.con-coordinacion \.mon-eq-tabla \.is-coordinacion-secundaria\s*\{\s*display:\s*none;/);
    const angosto = bloquesDeContenedor(940).join("\n");
    expect(angosto).toMatch(/\.mon-eq\.con-coordinacion \.mon-eq-tabla \.is-por-dia\s*\{\s*display:\s*none;/);
    // Por el contenedor, nunca por la ventana: con el inspector abierto la ventana no dice cuánto mide la tabla.
    expect(css).not.toMatch(/@media[^{]*\{[^@]*is-coordinacion-secundaria/);
  });

  // Con el inspector abierto a 1024 (marco de 572 px), cifras de cuatro dígitos y distritos largos la tabla desbordaba 75
  // px; sin él, entre 941 y 1180 px de tabla las cabeceras en una línea desbordaban hasta 137 (16/11, Chromium).
  it("con el inspector y bajo 700 px de tabla Distritos cede, y la columna lleva su clase en cabecera y celda", () => {
    const bloque = bloquesDeContenedor(700).join("\n");
    expect(bloque).toMatch(/\.mon-eq\.con-inspector \.mon-eq-tabla \.is-distritos\s*\{\s*display:\s*none;/);
    expect(css).not.toMatch(/@media[^{]*\{[^@]*\.is-distritos\s*\{\s*display:\s*none/);
    expect(tsx).toMatch(/<th scope="col" className="is-distritos">Distritos<\/th>/);
    expect(tsx).toMatch(/<td className="is-distritos" title=\{distritos\.titulo \|\| undefined\}>\{distritos\.texto\}<\/td>/);
  });

  it("bajo 1180 px de tabla las celdas se juntan, las cabeceras pueden partir y la serie por día se acorta", () => {
    const media = bloquesDeContenedor(1180).join("\n");
    expect(media).toMatch(/\.mon-eq-tabla :is\(thead th, tbody td, tbody th\)\s*\{\s*padding-inline:\s*6px;/);
    expect(media).toMatch(/\.mon-eq-tabla thead th\s*\{\s*white-space:\s*normal;/);
    expect(media).toMatch(/\.mon-eq-tabla \.mon-eq-spark\s*\{\s*width:\s*64px;/);
    // La cabecera parte en dos líneas como máximo y la fila que encaja al soltar el desplazamiento queda entera bajo ella.
    expect(media).toMatch(/th\.is-cortas\s*\{\s*min-width:\s*72px;/);
    // El relleno de encaje es el alto de la cabecera, 36 px también con dos líneas (las fija `tablasTerritoriales.css`).
    // Con 46 px la fila encajaba 10 px bajo la cabecera y la anterior quedaba 32 px tapada (ui-quick-check a 1024x600).
    expect(media).not.toMatch(/scroll-padding-top/);
    expect(css).toMatch(/\.mon-eq-tabla-marco\s*\{[^}]*scroll-padding-top:\s*36px;/);
  });

  it("bajo 620 px de tabla la última columna toma el aire de la primera", () => {
    const angosta = bloquesDeContenedor(620).join("\n");
    expect(angosta).toMatch(/padding-inline:\s*4px;/);
    expect(angosta).toMatch(/\.mon-eq \.mon-eq-tabla :is\(th, td\):last-child\s*\{\s*padding-right:\s*var\(--pulso-space-3\);/);
  });

  it("las cifras de la tabla son tabulares y van a la derecha", () => {
    expect(css).toMatch(/\.mon-eq-tabla\s*\{[^}]*font-variant-numeric:\s*tabular-nums;/);
    expect(css).toMatch(/\.mon-eq-tabla \.is-num\s*\{\s*text-align:\s*right;/);
    for (const rotulo of ["Recibidas", "Efectivas", "UMP"]) {
      expect(tsx).toMatch(new RegExp(`<th scope="col" className="is-num"[^>]*>(<Termino>)?${rotulo}(</Termino>)?</th>`));
    }
  });

  it("lo que sale de la tabla sigue en el inspector", () => {
    const inspector = /function InspectorDeCodigo[\s\S]*$/.exec(tsx)?.[0] ?? "";
    for (const rotulo of ["Declaradas", "Rendimiento", "Supervisión"]) {
      expect(inspector).toMatch(new RegExp(`<dt[^>]*>${rotulo}</dt>`));
    }
    expect(inspector).toContain("Efectivas por día");
    expect(inspector).toMatch(/<ul className="mon-eq-chips">\s*\{fila\.distritos\.map/);
  });
});
