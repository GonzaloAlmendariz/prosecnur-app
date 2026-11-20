import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * Contrato del movimiento de los arrastres de Codificación (hoja arrastreMovimiento.css y las dos hojas que
 * dibujan lo que arrastra y lo que recibe). Lo que fija:
 *  - el fantasma se levanta (escala 1.03) y su sombra aparece por la opacidad de un pseudo-elemento;
 *  - el punteado de "puedes soltar aquí" y el anillo de la tarjeta bajo el cursor se dibujan en
 *    pseudo-elementos y se animan por opacidad, no por borde ni sombra;
 *  - el resorte solo gobierna `transform`;
 *  - el pulso del receptor corre una vez y todo se apaga con movimiento reducido.
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const leer = (rel: string) => fs.readFileSync(path.join(AQUI, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

const movimiento = leer("arrastreMovimiento.css");
const preguntas = leer("preguntas/preguntas.css");
const codigos = leer("codificar/codigos.css");

const bloques = (css: string) => [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map(([, selector, cuerpo]) => ({ selector: selector!.trim(), cuerpo: cuerpo! }));
const reglaDe = (css: string, selector: string) => {
  const hallada = bloques(css).find((b) => b.selector === selector);
  if (!hallada) throw new Error(`sin regla ${selector}`);
  return hallada.cuerpo;
};

describe("el fantasma se levanta", () => {
  test("cada fantasma entra con el gesto de levantado a 1.03 y sin rotación", () => {
    for (const selector of [".pulso-preg-fantasma", ".pulso-cc-fantasma"]) {
      expect(movimiento).toContain(selector);
    }
    const keyframes = movimiento.match(/@keyframes pulso-cod-levanta\s*\{([\s\S]*?\}\s*)\}/)?.[1] ?? "";
    expect(keyframes).toMatch(/scale\(1\.03\)/);
    expect(keyframes).not.toMatch(/rotate/);
    expect(reglaDe(movimiento, ".pulso-preg-fantasma,\n.pulso-cc-fantasma")).toMatch(
      /animation:\s*pulso-cod-levanta var\(--motion-dur-press\) var\(--motion-ease-out\) both/,
    );
  });

  test("la sombra de elevación es un ::after que aparece por opacidad", () => {
    const sombra = reglaDe(movimiento, ".pulso-preg-fantasma::after,\n.pulso-cc-fantasma::after");
    expect(sombra).toMatch(/box-shadow:\s*var\(--pulso-shadow-high\)/);
    expect(sombra).toMatch(/animation:\s*pulso-cod-eleva var\(--motion-dur-press\)/);
    expect(movimiento).toMatch(/@keyframes pulso-cod-eleva\s*\{\s*from\s*\{\s*opacity:\s*0;\s*\}\s*\}/);
  });

  test("el fantasma ya no trae su sombra alta en su propia caja (si no, aparecería sin gesto)", () => {
    expect(reglaDe(preguntas, ".pulso-preg-fantasma")).not.toContain("--pulso-shadow-high");
    expect(reglaDe(codigos, ".pulso-cc-fantasma")).not.toContain("--pulso-shadow-high");
  });

  test("el cursor del arrastre es grabbing en la raíz de cada mesa", () => {
    expect(reglaDe(movimiento, [
      ".pulso-preg[data-arrastrando],",
      ".pulso-preg[data-arrastrando] *,",
      ".pulso-cc-mesa[data-arrastrando],",
      ".pulso-cc-mesa[data-arrastrando] *,",
      ".pulso-cc-codigos-cuerpo[data-arrastrando] *,",
      ".pulso-ct-libro[data-arrastrando] *",
    ].join("\n"))).toMatch(/cursor:\s*grabbing/);
  });
});

describe("el destino aparece con fundido", () => {
  test("el punteado y el anillo de la tarjeta de código son pseudo-elementos con opacidad", () => {
    const punteado = reglaDe(movimiento, ".pulso-cc-codigo.pulso-cv2-grupo::after");
    expect(punteado).toMatch(/border:\s*1px dashed/);
    expect(punteado).toMatch(/opacity:\s*0/);
    expect(punteado).toMatch(/transition:\s*opacity var\(--motion-dur-fast\)/);
    expect(punteado).toMatch(/pointer-events:\s*none/);
    expect(reglaDe(movimiento, ".pulso-cc-codigo.pulso-cv2-grupo[data-destino]::after")).toMatch(/opacity:\s*1/);
    const anillo = reglaDe(movimiento, ".pulso-cc-codigo.pulso-cv2-grupo::before");
    expect(anillo).toMatch(/box-shadow:\s*0 0 0 4px/);
    expect(anillo).toMatch(/transition:\s*opacity var\(--motion-dur-base\)/);
    expect(reglaDe(movimiento, ".pulso-cc-codigo.pulso-cv2-grupo[data-sobre]::before")).toMatch(/opacity:\s*1/);
  });

  test("la tarjeta ya no cambia su borde a punteado ni su sombra en seco", () => {
    expect(reglaDe(codigos, ".pulso-cc-codigo.pulso-cv2-grupo[data-destino]")).not.toMatch(/border-style/);
    const sobre = reglaDe(codigos, ".pulso-cc-codigo.pulso-cv2-grupo[data-sobre]");
    expect(sobre).not.toMatch(/box-shadow/);
    expect(sobre).toMatch(/transform:\s*scale\(1\.015\)/);
    expect(reglaDe(codigos, ".pulso-cc-codigo.pulso-cv2-grupo")).not.toMatch(/transition:[^;]*box-shadow/);
  });

  test("el anillo de la fila destino de Preguntas es un ::before con opacidad", () => {
    expect(reglaDe(movimiento, ".pulso-preg-fila::before")).toMatch(/transition:\s*opacity var\(--motion-dur-base\)/);
    expect(reglaDe(movimiento, ".pulso-preg-fila[data-sobre]::before")).toMatch(/opacity:\s*1/);
    expect(reglaDe(preguntas, ".pulso-preg-fila[data-sobre]")).not.toMatch(/box-shadow/);
  });

  test("el nodo de enlace transiciona fondo, borde y texto", () => {
    const lazo = reglaDe(preguntas, ".pulso-preg-lazo");
    for (const propiedad of ["background-color", "border-color", "color"]) {
      expect(lazo).toMatch(new RegExp(`${propiedad} var\\(--motion-dur-fast\\) var\\(--motion-ease-out\\)`));
    }
  });
});

describe("el resorte solo gobierna transform", () => {
  for (const [nombre, css] of [["arrastreMovimiento.css", movimiento], ["preguntas.css", preguntas], ["codigos.css", codigos]] as const) {
    test(`${nombre}: cada uso de un resorte es una transición de transform`, () => {
      const usos = [...css.matchAll(/([a-z-]+)\s+var\(--motion-dur-[a-z]+\)\s+var\(--motion-ease-resorte[a-z-]*\)/g)];
      for (const [, propiedad] of usos) expect(propiedad, nombre).toBe("transform");
      expect([...css.matchAll(/--motion-ease-resorte/g)].length, nombre).toBe(usos.length);
    });
  }

  test("la tarjeta y la fila destino usan el resorte suave en su escala", () => {
    expect(reglaDe(codigos, ".pulso-cc-codigo.pulso-cv2-grupo")).toMatch(/transform var\(--motion-dur-base\) var\(--motion-ease-resorte-suave\)/);
    expect(reglaDe(preguntas, ".pulso-preg-fila")).toMatch(/transform var\(--motion-dur-base\) var\(--motion-ease-resorte-suave\)/);
  });
});

describe("el pulso del receptor", () => {
  test("es un anillo que crece a 1.03 y se apaga, en --motion-dur-panel, una sola vez", () => {
    expect(movimiento).toMatch(/@keyframes pulso-cod-recibe\s*\{\s*from\s*\{\s*opacity:\s*1;\s*transform:\s*scale\(1\);\s*\}\s*to\s*\{\s*opacity:\s*0;\s*transform:\s*scale\(1\.03\);\s*\}\s*\}/);
    for (const selector of [
      ".pulso-cc-codigo.pulso-cv2-grupo[data-recibio]::before",
      ".pulso-preg-fila[data-recibio]::before",
      ".pulso-ct-libro-fila[data-recibio]::before",
    ]) {
      const cuerpo = reglaDe(movimiento, selector);
      expect(cuerpo, selector).toMatch(/animation:\s*pulso-cod-recibe var\(--motion-dur-panel\) var\(--motion-ease-out\) both/);
      expect(cuerpo, selector).not.toMatch(/infinite/);
    }
  });
});

describe("movimiento reducido", () => {
  test("todo lo nuevo se apaga", () => {
    const reducido = movimiento.slice(movimiento.indexOf("@media (prefers-reduced-motion: reduce)"));
    for (const nombre of [".pulso-preg-fantasma", ".pulso-cc-fantasma::after", "[data-recibio]::before", ".pulso-cc-codigo.pulso-cv2-grupo::before", ".pulso-preg-fila::before"]) {
      expect(reducido, nombre).toContain(nombre);
    }
    expect(reducido).toMatch(/animation:\s*none/);
    expect(reducido).toMatch(/transition:\s*none/);
    expect(preguntas).toMatch(/prefers-reduced-motion: reduce\)\s*\{[\s\S]*\.pulso-preg-fila\[data-sobre\]\s*\{\s*transform:\s*none/);
  });
});

describe("un solo vocabulario de movimiento", () => {
  test("codificacion-v2.css y sugerenciasModulo.css no escriben duraciones ni curvas a mano", () => {
    for (const hoja of ["codificacion-v2.css", "sugerenciasModulo.css"]) {
      const css = leer(hoja);
      const sueltas = [...css.matchAll(/transition(?:-[a-z]+)?\s*:([^;]+);/g)].map((m) => m[1]!).filter((v) => /\b\d+(?:\.\d+)?m?s\b(?!\s*!important)|\bease\b(?!-)|\bease-in-out\b/.test(v));
      // La regla del marco reducido fija 1 ms a propósito (apaga la transición).
      expect(sueltas.filter((v) => !/\b1ms\b/.test(v)), hoja).toEqual([]);
    }
  });
});

describe("la tarjeta de código no cambia de alto al activarse el destino (C2)", () => {
  test("los ejemplos y el aviso del lote comparten un hueco fijo de dos renglones, uno encima del otro", () => {
    expect(reglaDe(codigos, ".pulso-cc-codigo-texto")).toMatch(/min-height:\s*calc\(var\(--pulso-type-caption-size\) \* 1\.4 \* 2\)/);
    expect(reglaDe(codigos, ".pulso-cc-codigo-texto > *")).toMatch(/grid-area:\s*1 \/ 1/);
    expect(reglaDe(codigos, ".pulso-cc-codigo-texto[data-con-aviso] > .pulso-cc-codigo-ejemplos")).toMatch(/opacity:\s*0/);
    expect(codigos).toMatch(/\.pulso-cc-codigo-marcada \{[^}]*-webkit-line-clamp:\s*2/);
  });
});

// P12 del loop (19/11): los avisos que aparecen por una acción del usuario entran con gesto, no en seco.
describe("avisos de Codificación que aparecen por una acción", () => {
  test.each([
    ["PalabrasPanel.tsx", /className="pulso-cv2-pal-aviso is-error"[^>]*data-entra="sube"/],
    ["PalabrasPanel.tsx", /className="pulso-cv2-pal-aviso is-ok"[^>]*data-entra="sube"/],
    ["AgruparCategoriasCodificador.tsx", /className="pulso-agrupar-aviso is-error"[^>]*data-entra="sube"/],
  ])("%s lleva data-entra en su aviso", (archivo, patron) => {
    expect(leer(archivo)).toMatch(patron);
  });
});
