import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Filas planas sin sombra (pulido de Gráficos, 17 dic 2026). La regla global `button` le pone sombra a todo botón; en
 * una fila transparente se ve como una mancha gris bajo la fila. `filasPlanas.css` la apaga para los botones planos
 * del módulo. Este contrato falla si una clase de esa lista sale de la hoja o si otra regla del módulo, con la clase
 * sola o con `:hover`, le vuelve a pintar sombra.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, "../..");
const PLANAS = [
  "pulso-f6-lamina",
  "pulso-f6-nodo-cabeza",
  "pulso-f6-vg-ol",
  "pulso-lista-partes-fila",
  "pulso-f6-inspector-tab",
  "pulso-f6-ayuda-boton",
  "pulso-f6-mazo-asa",
  "pulso-f6-mazo-elegir",
  "pulso-f6-regla-tipo",
];

function hojas(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return hojas(completo);
    return e.name.endsWith(".css") ? [completo] : [];
  });
}

/** Reglas `selector { cuerpo }` de primer nivel o dentro de un @media (sin anidar más). */
function reglas(css: string): { selector: string; cuerpo: string }[] {
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: { selector: string; cuerpo: string }[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(limpio))) out.push({ selector: m[1].trim(), cuerpo: m[2] });
  return out;
}

describe("filas planas de Gráficos sin sombra", () => {
  const hoja = readFileSync(path.join(aqui, "filasPlanas.css"), "utf8");

  it("la hoja nombra cada fila plana y apaga su sombra", () => {
    for (const clase of PLANAS) expect(hoja).toContain(`.${clase}`);
    expect(hoja).toMatch(/box-shadow:\s*none/);
  });

  it("ninguna regla del módulo les vuelve a poner sombra", () => {
    const archivos = [...hojas(aqui), path.join(raiz, "components/ListaPartes.css")];
    // Centinela: si el barrido deja de encontrar las hojas del módulo, el contrato no puede pasar en verde.
    expect(archivos.length).toBeGreaterThan(40);
    const choques: string[] = [];
    for (const archivo of archivos) {
      if (archivo.endsWith("filasPlanas.css")) continue;
      for (const { selector, cuerpo } of reglas(readFileSync(archivo, "utf8"))) {
        const sombra = /box-shadow:\s*([^;]+)/.exec(cuerpo)?.[1].trim();
        if (!sombra || sombra === "none") continue;
        for (const parte of selector.split(",").map((s) => s.trim())) {
          for (const clase of PLANAS) {
            if (new RegExp(`^\\.${clase}(:hover)?$`).test(parte)) choques.push(`${path.relative(raiz, archivo)}: ${parte} { box-shadow: ${sombra} }`);
          }
        }
      }
    }
    expect(choques).toEqual([]);
  });
});
