// QA del formato, H2: sobre la imagen de ACNUR el título y el gráfico caían con la geometría de Pulso (franja de
// antetítulo): la marca "Título" dejaba fuera la primera línea y "Gráfico" empezaba en la segunda barra. Las zonas salen
// de las formas reales del PPT.
import { describe, expect, it } from "vitest";
import type { PreviewForma } from "../../../api/graficos";
import { cajasDePieza, ranurasSobreFormas, rotuloPieReal, zonasDeTextoReales } from "./zonasDesdeFormas";

const forma = (rol: PreviewForma["rol"], x: number, y: number, w: number, h: number, grupo: string | null = null, nombre: string = rol): PreviewForma =>
  ({ nombre, rol, x, y, w, h, ptMin: null, ptMax: null, lineas: null, recortado: null, grupo } as PreviewForma);

// Lámina ACNUR: título arriba (sin antetítulo) y gráfico desde 1.3 in.
const ACNUR = [forma("titulo", 0.5, 0.25, 12, 0.9), forma("grafico", 0.6, 1.3, 12, 4.8), forma("base", 8, 6.1, 4.6, 0.3), forma("pie", 0, 6.55, 13.333, 0.95)];

describe("zonas desde las formas reales", () => {
  it("el título cae donde el PPT lo dibujó, no en la franja de Pulso", () => {
    const zonas = zonasDeTextoReales(ACNUR, [{ campo: "titulo", x: 0.037, y: 0.058, w: 0.78, h: 0.07 }, { campo: "antetitulo", x: 0.037, y: 0.022, w: 0.68, h: 0.036 }]);
    expect(zonas[0].y).toBeCloseTo(0.25 / 7.5, 4);
    expect(zonas[0].h).toBeCloseTo(0.9 / 7.5, 4);
    // Sin forma de antetítulo, ese campo conserva la geometría de siempre.
    expect(zonas[1]).toEqual({ campo: "antetitulo", x: 0.037, y: 0.022, w: 0.68, h: 0.036 });
  });

  it("la pieza Gráfico empieza donde empieza el gráfico; sin formas no hay cajas reales", () => {
    expect(cajasDePieza(ACNUR, "grafico")[0].y).toBeCloseTo(1.3 / 7.5, 4);
    expect(cajasDePieza(ACNUR, "logos")).toHaveLength(1);
    expect(cajasDePieza(null, "titulo")).toEqual([]);
    // Lo que va dentro de un grupo lo cubre su grupo.
    expect(cajasDePieza([forma("titulo", 1, 1, 1, 1, "g1")], "titulo")).toEqual([]);
  });

  it("las ranuras se emparejan con los gráficos por su lugar, sólo si hay tantos como ranuras", () => {
    const dos = [forma("grafico", 7, 1.2, 5, 4), forma("grafico", 0.5, 1.2, 5, 4)];
    const ranuras = [{ k: 1, rect: { x: 0.03, y: 0.2, width: 0.45, height: 0.6 } }, { k: 2, rect: { x: 0.52, y: 0.2, width: 0.45, height: 0.6 } }];
    const r = ranurasSobreFormas(dos, ranuras);
    expect(r[0].rect.x).toBeCloseTo(0.5 / 13.333, 4);
    expect(r[1].rect.x).toBeCloseTo(7 / 13.333, 4);
    expect(ranurasSobreFormas([dos[0]], ranuras)).toEqual(ranuras);
  });

  // Gonzalo, 2026-12-21: en una lámina de Pulso "Logos y pie" resaltaba la base (sin logos en la lámina) y "Base" caía en
  // una caja fija que no seguía al texto. El motor nativo escribe la base y el número dentro del grupo `prosecnur:pie`.
  const PULSO = [
    forma("titulo", 0.35, 0.3, 10.4, 0.8, null, "prosecnur:titulo"),
    forma("grafico", 0.35, 1.3, 12.6, 5, null, "prosecnur:grafico:escala"),
    forma("pie", 0.35, 6.75, 12.6, 0.5, null, "prosecnur:pie"),
    forma("base", 0.35, 6.75, 10.5, 0.48, "prosecnur:pie", "Base lamina"),
    forma("pie", 12.2, 6.75, 0.6, 0.3, "prosecnur:pie", "Folio lamina"),
  ];

  it("la base se resalta sobre su caja dentro del pie, con el largo de sus dos líneas", () => {
    const [base] = cajasDePieza(PULSO, "base");
    expect(base.w).toBeCloseTo(10.5 / 13.333, 4);
    expect(base.h).toBeCloseTo(0.48 / 7.5, 4);
    const [zona] = zonasDeTextoReales(PULSO, [{ campo: "base", x: 0.03, y: 0.9, w: 0.16, h: 0.03 }]);
    expect(zona.w).toBeCloseTo(10.5 / 13.333, 4);
  });

  it("el pie sin logos es el número de lámina y no arrastra la base", () => {
    const pie = cajasDePieza(PULSO, "logos");
    expect(pie).toHaveLength(1);
    expect(pie[0].x).toBeCloseTo(12.2 / 13.333, 4);
    expect(rotuloPieReal(PULSO)).toBe("Número de lámina");
  });

  it("la marca dice lo que la lámina lleva", () => {
    const conLogo = [...PULSO, forma("pie", 11, 0.2, 1.8, 0.6, null, "prosecnur:logo_casa")];
    expect(rotuloPieReal(conLogo)).toBe("Logos y pie");
    expect(rotuloPieReal([forma("pie", 11, 0.2, 1.8, 0.6, null, "logo cliente")])).toBe("Logos");
    expect(rotuloPieReal(ACNUR)).toBe("Pie de lámina");
    expect(rotuloPieReal(PULSO.slice(0, 2))).toBeNull();
    expect(rotuloPieReal(null)).toBeUndefined();
  });
});
