import { describe, expect, it } from "vitest";
import { agruparUmpQueSePisan, centroDeGrupo } from "./agrupar";
import { anchoDeGrupo } from "./marcador";
import { seTocanEnPantalla, type CajaEnPantalla } from "./separar";
import { AIRE_DE_PILDORA, cajaDePildora, DESVIO_MAXIMO_DE_PILDORA, ubicarUmp } from "./ubicarGrupos";

/** 11 px bold: unos 6.5 px por carácter ("3 UMP" mide unos 33). */
const medir = (texto: string) => texto.length * 6.5;

// Los Olivos a 1024 x 600: un racimo de UMP sobre la avenida (casi una recta vertical, de a 7 a 13 px) y otras sueltas.
const avenida = Array.from({ length: 18 }, (_, i) => ({ id: `a${i}`, px: 300 + ((i * 7) % 5) - 2, py: 90 + i * 10 + (i % 3) * 3 }));
const sueltas = [
  { id: "s1", px: 330, py: 140 },
  { id: "s2", px: 268, py: 200 },
  { id: "s3", px: 120, py: 120 },
  { id: "s4", px: 480, py: 300 },
  { id: "s5", px: 325, py: 260 },
];
const puntos = [...avenida, ...sueltas];

const cajaDeSuelto = (x: number, y: number): CajaEnPantalla => ({ x: x - 12, y: y - 12, w: 24, h: 24 });

describe("píldoras de grupo que no se pisan", () => {
  it("con las píldoras en el centro de su grupo, el racimo de la avenida quedaba encimado", () => {
    const cajas = agruparUmpQueSePisan(puntos).filter((g) => g.length > 1).map((grupo) => {
      const { x, y } = centroDeGrupo(grupo);
      return cajaDePildora(x, y, anchoDeGrupo(medir(`${grupo.length} UMP`)));
    });
    const choques = cajas.flatMap((a, i) => cajas.slice(i + 1).filter((b) => seTocanEnPantalla(a, b, AIRE_DE_PILDORA)));
    expect(choques.length).toBeGreaterThan(0);
  });

  it("ninguna píldora se corta con otra píldora ni con un marcador suelto, con 4 px de aire", () => {
    const { pildoras, sueltos } = ubicarUmp(puntos, medir);
    expect(pildoras.length).toBeGreaterThan(0);
    pildoras.forEach((a, i) => {
      for (const b of pildoras.slice(i + 1)) expect(seTocanEnPantalla(a.caja, b.caja, AIRE_DE_PILDORA)).toBe(false);
      for (const s of sueltos) expect(seTocanEnPantalla(a.caja, cajaDeSuelto(s.sx, s.sy), AIRE_DE_PILDORA)).toBe(false);
      expect(Math.hypot(a.sx - a.px, a.sy - a.py)).toBeLessThanOrEqual(DESVIO_MAXIMO_DE_PILDORA + 1e-9);
    });
    // Cada UMP aparece una sola vez: suelta o dentro de un grupo.
    const ids = [...sueltos.map((s) => s.id), ...pildoras.flatMap((p) => p.grupo.map((g) => g.id))].sort();
    expect(ids).toEqual(puntos.map((p) => p.id).sort());
    // El texto concuerda con sus miembros.
    for (const p of pildoras) expect(p.texto).toBe(`${p.grupo.length} UMP`);
  });

  it("sin agrupar (de cerca), todas sueltas y sin píldoras", () => {
    const { pildoras, sueltos } = ubicarUmp(puntos, medir, false);
    expect(pildoras).toEqual([]);
    expect(sueltos).toHaveLength(puntos.length);
  });

  it("dos píldoras vecinas que caben se abren sin fundirse", () => {
    const pares = [{ id: "a", px: 200, py: 200 }, { id: "b", px: 206, py: 204 }, { id: "c", px: 200, py: 222 }, { id: "d", px: 206, py: 226 }];
    const { pildoras } = ubicarUmp(pares, medir);
    expect(pildoras.map((p) => p.grupo.length).sort()).toEqual([2, 2]);
    expect(seTocanEnPantalla(pildoras[0].caja, pildoras[1].caja, AIRE_DE_PILDORA)).toBe(false);
  });
});
