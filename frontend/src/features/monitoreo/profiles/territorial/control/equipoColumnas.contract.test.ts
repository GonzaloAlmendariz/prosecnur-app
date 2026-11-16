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

describe("Equipo con el registro de coordinación, sin desborde horizontal", () => {
  it("la sección se marca cuando hay registro de coordinación", () => {
    expect(tsx).toMatch(/className=\{`mon-eq\$\{coordinacion \? " con-coordinacion" : ""\}/);
  });

  it("Declaradas, Rendimiento y Supervisión son secundarias en cabecera y celdas; No cuadran no", () => {
    for (const rotulo of ["Declaradas", "Rendimiento", "Supervisión"]) {
      expect(tsx).toMatch(new RegExp(`<th scope="col" className="[^"]*is-coordinacion is-coordinacion-secundaria"[^>]*>${rotulo}</th>`));
    }
    expect(tsx).toMatch(/<th scope="col" className="is-num is-coordinacion" [^>]*>No cuadran<\/th>/);
    // Cuatro celdas por fila, con y sin dato: tres secundarias en cada rama.
    const celdas = /function CeldasDeCoordinacion[\s\S]*?\n}\n/.exec(tsx)?.[0] ?? "";
    expect(celdas.match(/is-coordinacion-secundaria/g)).toHaveLength(6);
  });

  it("bajo 1440 px de tabla las secundarias ceden y bajo 940 también Cuentan por día", () => {
    const ancho = bloquesDeContenedor(1440).join("\n");
    expect(ancho).toMatch(/\.mon-eq\.con-coordinacion \.mon-eq-tabla \.is-coordinacion-secundaria\s*\{\s*display:\s*none;/);
    const angosto = bloquesDeContenedor(940).join("\n");
    expect(angosto).toMatch(/\.mon-eq\.con-coordinacion \.mon-eq-tabla \.is-por-dia\s*\{\s*display:\s*none;/);
    // Por el contenedor, nunca por la ventana: con el inspector abierto la ventana no dice cuánto mide la tabla.
    expect(css).not.toMatch(/@media[^{]*\{[^@]*is-coordinacion-secundaria/);
  });

  it("lo que sale de la tabla sigue en el inspector", () => {
    const inspector = /function InspectorDeCodigo[\s\S]*$/.exec(tsx)?.[0] ?? "";
    for (const rotulo of ["Declaradas", "Rendimiento", "Supervisión"]) {
      expect(inspector).toMatch(new RegExp(`<dt[^>]*>${rotulo}</dt>`));
    }
    expect(inspector).toContain("Cuentan por día");
  });
});
