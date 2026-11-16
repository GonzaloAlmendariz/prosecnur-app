import { describe, expect, it } from "vitest";
import { agruparQueSeTocan, agruparUmpQueSePisan, centroDeGrupo, debeAgrupar, DIAMETRO_DE_GRUPO_DE_UMP, resumenDeGrupo } from "./agrupar";

describe("marcadores agrupados", () => {
  it("los que se tocan van juntos, también encadenados", () => {
    const grupos = agruparQueSeTocan([
      { id: "a", px: 0, py: 0 },
      { id: "b", px: 20, py: 0 },
      { id: "c", px: 40, py: 0 },
      { id: "d", px: 200, py: 0 },
    ], 28);
    expect(grupos.map((grupo) => grupo.map((punto) => punto.id))).toEqual([["a", "b", "c"], ["d"]]);
  });

  it("los que no se tocan quedan solos y en su orden", () => {
    const grupos = agruparQueSeTocan([{ id: "x", px: 100, py: 0 }, { id: "y", px: 0, py: 0 }], 28);
    expect(grupos.map((grupo) => grupo.map((punto) => punto.id))).toEqual([["x"], ["y"]]);
  });

  it("el orden de entrada se conserva dentro del grupo aunque se unan desde el final", () => {
    const grupos = agruparQueSeTocan([
      { id: "a", px: 0, py: 0 },
      { id: "b", px: 100, py: 0 },
      { id: "c", px: 50, py: 0 },
    ], 60);
    expect(grupos.map((grupo) => grupo.map((punto) => punto.id))).toEqual([["a", "b", "c"]]);
  });

  it("el marcador del grupo va al centro de sus miembros", () => {
    expect(centroDeGrupo([{ px: 0, py: 0 }, { px: 20, py: 10 }])).toEqual({ x: 10, y: 5 });
  });

  it("de lejos se agrupa; de cerca vuelve la espiral", () => {
    expect(debeAgrupar(0.02)).toBe(true);
    expect(debeAgrupar(0.9)).toBe(false);
    expect(debeAgrupar(Number.NaN)).toBe(false);
  });
});

describe("resumen del grupo", () => {
  const palabra = { singular: "pendiente", plural: "pendientes" };

  it("la píldora dice cuántas UMP agrupa, no un número suelto", () => {
    const miembros = Array.from({ length: 24 }, (_, i) => ({ aviso: i >= 22 }));
    expect(resumenDeGrupo(miembros, palabra)).toEqual({ texto: "24 UMP", conAviso: 2, rotulo: "24 UMP, 2 pendientes" });
  });

  it("sin pendientes no hay aviso", () => {
    expect(resumenDeGrupo([{ aviso: false }, { aviso: false }], palabra)).toEqual({ texto: "2 UMP", conAviso: 0, rotulo: "2 UMP" });
  });

  it("concuerda con el número", () => {
    expect(resumenDeGrupo([{ aviso: true }, { aviso: false }], palabra).rotulo).toBe("2 UMP, 1 pendiente");
  });
});

describe("agrupar sólo lo que se pisa (Los Olivos a 1024 px)", () => {
  // 25 UMP en una malla de ~26 px entre vecinos, como el distrito encuadrado a 1024 px, con tres pares encimados.
  const malla = Array.from({ length: 22 }, (_, i) => ({ id: `u${i}`, px: 40 + (i % 5) * 26 + (i % 2) * 3, py: 40 + Math.floor(i / 5) * 27 }));
  const encimados = [
    { id: "e1", px: 47, py: 44 },
    { id: "e2", px: 100, py: 98 },
    { id: "e3", px: 150, py: 150 },
  ];
  const puntos = [...malla, ...encimados];

  it("encadenados sin tope, 24 de las 25 UMP terminaban en una sola píldora", () => {
    expect(Math.max(...agruparQueSeTocan(puntos, 28).map((grupo) => grupo.length))).toBe(24);
  });

  it("con la regla de UMP la mayoría queda suelta y los grupos son chicos", () => {
    const grupos = agruparUmpQueSePisan(puntos);
    const sueltas = grupos.filter((grupo) => grupo.length === 1).length;
    expect(sueltas).toBeGreaterThanOrEqual(19);
    expect(Math.max(...grupos.map((grupo) => grupo.length))).toBeLessThanOrEqual(3);
    // Ningún grupo junta miembros a más de su diámetro tope.
    for (const grupo of grupos) {
      for (const a of grupo) for (const b of grupo) expect(Math.hypot(a.px - b.px, a.py - b.py)).toBeLessThanOrEqual(DIAMETRO_DE_GRUPO_DE_UMP);
    }
  });

  it("los que se pisan del todo siguen juntos", () => {
    const grupos = agruparUmpQueSePisan([{ id: "a", px: 0, py: 0 }, { id: "b", px: 6, py: 4 }, { id: "c", px: 300, py: 0 }]);
    expect(grupos.map((grupo) => grupo.map((punto) => punto.id))).toEqual([["a", "b"], ["c"]]);
  });

  it("una fila que se roza de a 15 px no se vuelve un solo grupo", () => {
    const fila = Array.from({ length: 10 }, (_, i) => ({ id: String(i), px: i * 15, py: 0 }));
    const grupos = agruparUmpQueSePisan(fila);
    expect(grupos.length).toBeGreaterThanOrEqual(4);
    expect(grupos.flat().map((punto) => punto.id)).toEqual(fila.map((punto) => punto.id));
  });
});
