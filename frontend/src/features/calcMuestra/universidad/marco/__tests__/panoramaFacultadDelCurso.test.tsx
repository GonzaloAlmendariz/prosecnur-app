import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PanoramaCursosHorario } from "../PanoramaCursosHorario";

/**
 * Ronda 2 del embudo (verificador, C5 de la decisión b): el Panorama agrupaba
 * por la facultad del aula (exploración) y la cabecera de la facultad por la del
 * curso (cascada). Karina E Karina decía "577 de 798" en su bloque y "577 de
 * 907" en el Panorama. Decisión de Gonzalo: todo el embudo por facultad del
 * curso. El Panorama toma las cifras de la cascada, las mismas de la cabecera.
 */
const fila = {
  bloque: {
    excKey: "karina_e_karina",
    facLabel: "Karina E Karina",
    // Cifras de la exploración (facultad del aula): no deben pintarse.
    fac: { facultad: "Karina E Karina", ch_elegibles: 577, ch_total: 907, est_aula_mediana: 30 },
  },
  resumen: { minPropio: false, minRegla: null, nivelRegla: null, detalles: [] },
  cifras: { quedan: 577, universo: 798 },
} as never;

describe("Panorama por facultad del curso", () => {
  it("pinta las cifras de la cascada, no las de la facultad del aula", () => {
    const html = renderToStaticMarkup(<PanoramaCursosHorario filas={[fila]} criterios={[]} />);
    expect(html).toMatch(/<strong>577<\/strong> de 798/);
    expect(html).not.toContain("907");
    // La mediana por aula solo existe por facultad del aula: vive en Alumnos por CH.
    expect(html).not.toContain(">Mediana<");
  });

  it("cabecera de la facultad y Panorama salen de la misma función", () => {
    const tab = readFileSync(fileURLToPath(new URL("../CursosHorarioMarcoTab.tsx", import.meta.url)), "utf8");
    expect(tab).toContain("cifrasPorFacultad(cascadaViva)");
    expect(tab).toContain("cifrasDeFacultad(cifrasViva, bloqueFoco)");
    expect(tab).toContain("cifras: cifrasDeFacultad(cifrasViva, bloque)");
  });
});
