// P15 del loop (19/11): a 1024x600 el fantasma de las listas de Gráficos salía de la ventana (el del mazo, 92 px por la
// derecha ya en la ruta normal). Mata: un fantasma que se dibuja fuera de la ventana.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ClientRect, Modifier } from "@dnd-kit/core";
import { describe, expect, it } from "vitest";
import { acotarEnEje, fantasmaAcotadoALaVentana, MARGEN_DEL_FANTASMA } from "./acotarFantasma";

const rect = (left: number, top: number, width: number, height: number): ClientRect =>
  ({ left, top, width, height, right: left + width, bottom: top + height }) as ClientRect;
const aplicar = (args: Partial<Parameters<Modifier>[0]>) =>
  fantasmaAcotadoALaVentana({
    transform: { x: 0, y: 0, scaleX: 1, scaleY: 1 },
    active: null, activatorEvent: null, activeNodeRect: null, containerNodeRect: null, draggingNodeRect: null,
    over: null, overlayNodeRect: null, scrollableAncestors: [], scrollableAncestorRects: [], windowRect: null,
    ...args,
  } as Parameters<Modifier>[0]);

describe("acotarEnEje", () => {
  it("deja la caja donde está si cabe, y la frena en el margen de cada borde", () => {
    expect(acotarEnEje(100, 50, 600)).toBe(100);
    expect(acotarEnEje(-30, 50, 600)).toBe(MARGEN_DEL_FANTASMA);
    expect(acotarEnEje(580, 50, 600)).toBe(600 - MARGEN_DEL_FANTASMA - 50);
  });
  it("una caja más grande que la ventana queda pegada al margen inicial", () => {
    expect(acotarEnEje(200, 700, 600)).toBe(MARGEN_DEL_FANTASMA);
  });
});

describe("fantasmaAcotadoALaVentana", () => {
  it("la tarjeta del mazo (320x347) arrastrada cerca de la esquina inferior derecha de 1024x600 no sale", () => {
    const nodo = rect(600, 200, 320, 347);
    const t = aplicar({ draggingNodeRect: nodo, overlayNodeRect: nodo, windowRect: rect(0, 0, 1024, 600), transform: { x: 196, y: 134, scaleX: 1, scaleY: 1 } });
    const left = nodo.left + t.x;
    const top = nodo.top + t.y;
    expect(left + 320).toBeLessThanOrEqual(1024 - MARGEN_DEL_FANTASMA);
    expect(top + 347).toBeLessThanOrEqual(600 - MARGEN_DEL_FANTASMA);
  });
  it("lejos de los bordes no toca el desplazamiento", () => {
    const nodo = rect(300, 200, 200, 52);
    const t = aplicar({ draggingNodeRect: nodo, overlayNodeRect: nodo, windowRect: rect(0, 0, 1440, 1000), transform: { x: 40, y: -30, scaleX: 1, scaleY: 1 } });
    expect([t.x, t.y]).toEqual([40, -30]);
  });
});

describe("dónde se usa", () => {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  it("el fantasma de Gráficos monta el modificador y la Estructura no ancla el scroll", () => {
    expect(fs.readFileSync(path.join(aqui, "FantasmaArrastre.tsx"), "utf8")).toMatch(/modifiers=\{MODIFICADORES\}/);
    const css = fs.readFileSync(path.join(aqui, "../laminas/estructuraInforme.css"), "utf8");
    expect(css).toMatch(/\.pulso-f6-estructura-cuerpo \{[^}]*overflow-anchor: none;/);
  });
  it("Preguntas usa el fantasma acotado de Codificar con la capa a la medida del fantasma", () => {
    const preguntas = path.join(aqui, "../../codificacion");
    expect(fs.readFileSync(path.join(preguntas, "preguntas/arrastre.ts"), "utf8")).toMatch(/fantasmaJuntoAlCursor: Modifier = fantasmaDentroDeLaVentana/);
    expect(fs.readFileSync(path.join(preguntas, "PreguntasLanding.tsx"), "utf8")).toMatch(/modifiers=\{\[fantasmaJuntoAlCursor\]\} style=\{ESTILO_DE_LA_CAPA_DEL_FANTASMA\}/);
  });
});
