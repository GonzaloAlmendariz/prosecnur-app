/** Con muchas herramientas en una sala compacta, la app prefiere un solo arco con "Más" a dos anillos en zigzag. */
import { describe, expect, it } from "vitest";

import { colocarOAgrupar, medidas, ROTULO_MAS } from "./posicionDeLaEsfera";

const ROTULOS = ["Comparar por", "Forma", "Dos gráficos", "Reparto", "Frente al total", "Filtro", "Resaltar el mayor", "Ordenar", "Diferencias", "Guardar como escena", "Volver al total", "Escena completa"];
const ancho = (s: string, t: number) => s.length * t * 0.56;

describe("un solo arco", () => {
  it("donde la regla del prototipo usa dos anillos, la app usa uno solo y las últimas van a Más", { timeout: 60_000 }, () => {
    let dos = 0;
    // Una sala compacta con la fila de fichas arriba (un control que no se tapa).
    for (const w of [560, 700]) {
      for (const h of [420]) {
        const caja = { x: 0, y: 0, w, h };
        const entrada = { centro: { x: w / 2, y: h / 2 }, items: ROTULOS.map((rotulo) => ({ rotulo })), caja, obstaculos: [{ x: 0, y: 0, w, h: 40, tipo: "control" as const }], ancho, ...medidas(w) };
        const libre = colocarOAgrupar(entrada);
        if (libre?.anillos !== 2) continue;
        dos += 1;
        const uno = colocarOAgrupar({ ...entrada, unAnillo: true });
        if (!uno) continue;
        expect(uno.anillos).toBe(1);
        expect(uno.its[uno.visibles]?.lineas).toEqual([ROTULO_MAS]);
      }
    }
    expect(dos).toBe(2);
  });
});
