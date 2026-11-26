/**
 * Las rejillas de los comparados de puntos y de lista (`.tb-puntos`, `.tb-lista`) son de su forma y de nadie más.
 *
 * Verificación final del 2026-11-25: la hilera de un conteo en las barras también se llamaba `.tb-puntos`, con
 * `display: flex` en `bloques.css`. En la app, donde las hojas cargan por partes, esa regla llegaba después que la de
 * `puntos.css` y la rejilla del comparado quedaba en flex: los rótulos de grupo montados a la izquierda, las filas de 595
 * px en un bloque de 1035, las cifras apiladas y la mitad de la tabla sin pintar. En el visor publicado, con una sola
 * hoja, el orden era el otro y no se veía. happy-dom no aplica hojas: lo que se vigila es el nombre.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, "../../../../..");

function archivos(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) return n === "node_modules" ? [] : archivos(p, ext);
    return ext.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

const deLaForma = (p: string) => p.startsWith(`${aqui}${path.sep}`);
const REJILLAS = ["tb-puntos", "tb-lista"] as const;

describe("rejillas de los comparados sin otra clase del mismo nombre", () => {
  it("ninguna hoja fuera de `comparado/` escribe una regla para `.tb-puntos` o `.tb-lista`", () => {
    const hojas = archivos(raiz, /\.css$/).filter((p) => !deLaForma(p));
    // El barrido encontró hojas que mirar, entre ellas la de los bloques: si el filtro deja de casar, no pasa en verde.
    expect(hojas.length).toBeGreaterThan(50);
    expect(hojas.some((p) => p.endsWith(`bloques${path.sep}bloques.css`))).toBe(true);
    const fuera = hojas
      .flatMap((p) => {
        const hoja = readFileSync(p, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
        return REJILLAS.filter((c) => new RegExp(`\\.${c}(?![\\w-])`).test(hoja)).map((c) => `${path.relative(raiz, p)}: .${c}`);
      });
    expect(fuera).toEqual([]);
  });

  it("ningún componente fuera de `comparado/` lleva la clase `tb-puntos` o `tb-lista`", () => {
    const componentes = archivos(raiz, /\.tsx$/).filter((p) => !deLaForma(p));
    expect(componentes.length).toBeGreaterThan(200);
    const fuera = componentes
      .flatMap((p) => {
        const codigo = readFileSync(p, "utf8");
        return REJILLAS.filter((c) => new RegExp(`className=\\{?[\`"']${c}(?![\\w-])`).test(codigo)).map((c) => `${path.relative(raiz, p)}: ${c}`);
      });
    expect(fuera).toEqual([]);
  });

  it("la hilera de un conteo tiene su propio nombre", () => {
    expect(readFileSync(path.join(aqui, "../estados.tsx"), "utf8")).toContain('className="tb-hilera-puntos"');
    expect(readFileSync(path.join(aqui, "../bloques.css"), "utf8")).toMatch(/\.tb-hilera-puntos \{ display: flex;/);
  });
});

describe("la leyenda de grupos del comparado va arriba en la app y en el publicado", () => {
  it("su regla pesa más que la leyenda larga de la escala, sin depender del orden de las hojas", () => {
    const hoja = readFileSync(path.join(aqui, "comparado.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(hoja).toMatch(/\.tb-escala-ley\.tb-comparado-ley\[data-larga="si"\] \{ order: 0; display: flex;/);
    // La regla de dos partes sola empataba con la de `bloques.css` y perdía en la app.
    expect(hoja).not.toMatch(/(^|\})\s*\.tb-comparado-ley\[data-larga="si"\]\s*\{/m);
  });
});
