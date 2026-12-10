import { describe, expect, it } from "vitest";
import { lineaDelAvance, type HechosDeMonitoreo } from "./lecturaDeMonitoreo";

const base: HechosDeMonitoreo = {
  family: "telefonico",
  has_snapshot: true,
  collected: 1401,
  valid: 226,
  target: 400,
  avance_pct: 56.5,
  alerts: 0,
  valid_label: "efectivas",
};

describe("la sub-línea de avance del Home", () => {
  it("sin la cifra por grupo, dice la base y no resta meta menos total", () => {
    expect(lineaDelAvance(base)).toBe("226 de 400 efectivas");
  });

  it("con lo que falta publicado, dice esa cifra", () => {
    expect(lineaDelAvance({ ...base, faltan: 176 })).toBe("226 de 400 efectivas, faltan 176");
    expect(lineaDelAvance({ ...base, valid: 423, faltan: 0 })).toBe("423 de 400 efectivas, meta cumplida");
  });

  it("no da la meta por cumplida si un grupo sigue debajo aunque el total pase", () => {
    // 410 de 400 con una región debajo de su meta: el total cubre, la cuota no.
    expect(lineaDelAvance({ ...base, valid: 410, actors_count: 5, actors_done: 4 })).toBe("410 de 400 efectivas");
    expect(lineaDelAvance({ ...base, valid: 410, actors_count: 5, actors_done: 5 })).toBe("410 de 400 efectivas, meta cumplida");
    // Con un único grupo, pasar el total es cumplir.
    expect(lineaDelAvance({ ...base, valid: 410 })).toBe("410 de 400 efectivas, meta cumplida");
  });

  it("con el total por encima de la meta, dice dónde falta", () => {
    expect(lineaDelAvance({ ...base, family: "acreditacion", valid: 370, target: 320, faltan: 30 }))
      .toBe("370 de 320 efectivas, faltan 30 en los públicos rezagados");
    expect(lineaDelAvance({ ...base, valid: 410, faltan: 12 })).toBe("410 de 400 efectivas, faltan 12 en los grupos rezagados");
  });
});
