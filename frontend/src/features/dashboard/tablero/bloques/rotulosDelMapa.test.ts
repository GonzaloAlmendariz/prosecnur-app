import { describe, expect, it } from "vitest";
import { posicionDelDetalle } from "./detalleDelBloque";
import { cajaDeRotulo, desenredarGuias, ubicarRotulos, type AnclaDeRotulo, type CajaDelLienzo, type RotuloUbicado } from "./territorio";

const W = 600;
const H = 450;
const cruzan = (a: CajaDelLienzo, b: CajaDelLienzo) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const contiene = (a: CajaDelLienzo, b: CajaDelLienzo) => b.x0 >= a.x0 && b.x1 <= a.x1 && b.y0 >= a.y0 && b.y1 <= a.y1;
const ancla = (clave: string, numero: number, x0: number, y0: number, x1: number, y1: number, nombre = "San Martín de Porres", texto = "17.3 %"): AnclaDeRotulo => ({
  clave,
  numero,
  centro: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 },
  caja: { x0, y0, x1, y1 },
  nombre,
  texto,
});

/** Lo que se dibuja: la caja de cada rótulo escrito y de cada número (un círculo de 18 px más 2 de holgura). */
function dibujado(anclas: readonly AnclaDeRotulo[], u: Map<string, RotuloUbicado>, px: number) {
  const r = (11 * W) / px;
  return anclas.map((a) => {
    const o = u.get(a.clave);
    if (!o) throw new Error(`sin ubicar: ${a.clave}`);
    if (o.numero !== null) return { a, escrito: false, caja: { x0: o.x - r, y0: o.y - r, x1: o.x + r, y1: o.y + r } };
    const { ancho, alto } = cajaDeRotulo(a.nombre, a.texto, px, W);
    return { a, escrito: true, caja: { x0: o.x - ancho / 2, y0: o.y - alto / 2, x1: o.x + ancho / 2, y1: o.y + alto / 2 } };
  });
}

/** Ningún rótulo pisa a otro ni a un número, cabe en el lienzo y no tapa áreas: ni la suya (salvo que quepa dentro) ni otra. */
function sinMontarse(anclas: readonly AnclaDeRotulo[], u: Map<string, RotuloUbicado>, px: number, reservadas: readonly CajaDelLienzo[] = []) {
  const d = dibujado(anclas, u, px);
  for (const x of d.filter((e) => e.escrito)) {
    expect(contiene({ x0: 0, y0: 0, x1: W, y1: H }, x.caja), `${x.a.clave} sale del lienzo`).toBe(true);
    for (const y of d) if (y !== x) expect(cruzan(x.caja, y.caja), `${x.a.clave} pisa a ${y.a.clave}`).toBe(false);
    for (const otra of anclas) {
      if (otra === x.a) expect(cruzan(x.caja, otra.caja) && !contiene(otra.caja, x.caja), `${x.a.clave} tapa su área`).toBe(false);
      else expect(cruzan(x.caja, otra.caja), `${x.a.clave} tapa el área ${otra.clave}`).toBe(false);
    }
    for (const r of reservadas) expect(cruzan(x.caja, r), `${x.a.clave} tapa un control`).toBe(false);
  }
  return d;
}

describe("rótulos del mapa: se escriben solo si caben sin montarse", () => {
  it("un área chica no queda tapada por su propio rótulo: va al lado o como número", () => {
    const anclas = [ancla("smp", 1, 200, 150, 230, 200)];
    const u = ubicarRotulos(anclas, 560, W, H);
    const [d] = sinMontarse(anclas, u, 560);
    expect(d.escrito).toBe(true);
  });

  it("un área grande lleva su rótulo dentro, en su centro", () => {
    const anclas = [ancla("sjl", 1, 150, 80, 450, 380, "San Juan de Lurigancho", "16.1 %")];
    const u = ubicarRotulos(anclas, 560, W, H);
    expect(u.get("sjl")).toEqual({ numero: null, x: 300, y: 230 });
  });

  it("seis distritos juntos en un bloque mediano: ningún texto se monta y los que no caben quedan con su número", () => {
    const anclas = [
      ancla("sjm", 1, 300, 300, 330, 350, "San Juan de Miraflores", "17.5 %"),
      ancla("smp", 2, 230, 120, 262, 175, "San Martín de Porres", "17.3 %"),
      ancla("cho", 3, 270, 330, 305, 365, "Chorrillos", "16.8 %"),
      ancla("ate", 4, 330, 190, 420, 225, "Ate (Vitarte)", "16.4 %"),
      ancla("sjl", 5, 290, 100, 350, 190, "San Juan de Lurigancho", "16.1 %"),
      ancla("oli", 6, 250, 175, 285, 205, "Los Olivos", "15.9 %"),
    ];
    for (const px of [330, 560]) {
      const u = ubicarRotulos(anclas, px, W, H);
      const d = sinMontarse(anclas, u, px);
      expect(d.some((e) => !e.escrito), `${px}: alguno numerado`).toBe(px === 330);
      // Cada área sin rótulo lleva su número del orden, cerca de su centro, y dos números no se tapan.
      const numeros = d.filter((x) => !x.escrito);
      for (const e of numeros) {
        const o = u.get(e.a.clave);
        expect(o?.numero).toBe(e.a.numero);
        expect(Math.hypot((o?.x ?? 0) - e.a.centro.x, (o?.y ?? 0) - e.a.centro.y)).toBeLessThanOrEqual((2 * 2 * 11 * W) / px + 1e-6 + (6 * W) / px);
      }
      for (const x of numeros) for (const y of numeros) if (x !== y) expect(cruzan(x.caja, y.caja), `${x.a.clave} tapa el número de ${y.a.clave}`).toBe(false);
    }
  });

  it("dos áreas con el centro casi en el mismo punto: sus números no se tapan", () => {
    const anclas = [ancla("a", 1, 290, 200, 300, 210), ancla("b", 2, 292, 203, 302, 213)];
    const u = ubicarRotulos(anclas, 330, W, H, [{ x0: 0, y0: 0, x1: W, y1: 150 }, { x0: 0, y0: 260, x1: W, y1: H }, { x0: 0, y0: 0, x1: 250, y1: H }, { x0: 340, y0: 0, x1: W, y1: H }]);
    const d = dibujado(anclas, u, 330);
    expect(d.every((e) => !e.escrito)).toBe(true);
    expect(cruzan(d[0].caja, d[1].caja)).toBe(false);
  });

  it("un rótulo no tapa los controles del mapa", () => {
    const anclas = [ancla("ate", 1, 470, 40, 520, 80, "Ate (Vitarte)", "16.4 %")];
    const controles = [{ x0: 540, y0: 0, x1: 600, y1: 110 }];
    sinMontarse(anclas, ubicarRotulos(anclas, 560, W, H, controles), 560, controles);
  });

  it("dentro de su área el rótulo no tapa más de la mitad de ella: el color del área sigue a la vista", () => {
    // Celdas de 60 por 36 en un mapa de 600 px: el rótulo con fondo llenaría la celda; va al lado o queda su número.
    const anclas = [ancla("a", 1, 100, 100, 160, 136, "Nunca", "94 casos"), ancla("b", 2, 240, 100, 300, 136, "Siempre", "79 casos")];
    const u = ubicarRotulos(anclas, 600, W, H);
    for (const a of anclas) {
      const o = u.get(a.clave);
      if (o?.numero !== null) continue;
      const { ancho, alto } = cajaDeRotulo(a.nombre, a.texto, 600, W);
      const dentro = o.x >= a.caja.x0 && o.x <= a.caja.x1 && o.y >= a.caja.y0 && o.y <= a.caja.y1;
      if (dentro) expect(ancho * alto, `${a.clave} tapa su área`).toBeLessThanOrEqual(0.5 * (a.caja.x1 - a.caja.x0) * (a.caja.y1 - a.caja.y0));
    }
  });
});

describe("guías de los rótulos del mapa (2026-11-27)", () => {
  const lienzo = { x0: 0, y0: 0, x1: W, y1: H };
  it("dos rótulos del mismo costado cuyas guías se cruzan quedan en el orden de sus áreas de norte a sur", () => {
    // Norte (y=100) con su rótulo abajo a la derecha y sur (y=200) con el suyo arriba: las guías se cruzan.
    const norte = { clave: "norte", centro: { x: 300, y: 100 }, caja: { x0: 400, y0: 190, x1: 460, y1: 210 } };
    const sur = { clave: "sur", centro: { x: 300, y: 200 }, caja: { x0: 400, y0: 90, x1: 460, y1: 110 } };
    const movidos = new Map(desenredarGuias([norte, sur], lienzo).map((r) => [r.clave, r.caja]));
    expect(movidos.get("norte")?.y0).toBe(90);
    expect(movidos.get("sur")?.y0).toBe(190);
  });

  it("no toca rótulos de costados distintos ni guías que no se cruzan", () => {
    const a = { clave: "a", centro: { x: 300, y: 100 }, caja: { x0: 400, y0: 90, x1: 460, y1: 110 } };
    const b = { clave: "b", centro: { x: 300, y: 200 }, caja: { x0: 400, y0: 190, x1: 460, y1: 210 } };
    const c = { clave: "c", centro: { x: 300, y: 150 }, caja: { x0: 100, y0: 290, x1: 160, y1: 310 } };
    expect(desenredarGuias([a, b, c], lienzo)).toEqual([]);
  });
});

describe("detalle al señalar un área del mapa (2026-11-27)", () => {
  const bloque = { left: 0, top: 0, width: 700, height: 500 };
  it("va al costado del área y su rótulo, no encima", () => {
    const evitar = { left: 200, top: 150, right: 300, bottom: 230 };
    const p = posicionDelDetalle(bloque, { x: 250, y: 190 }, evitar);
    expect(p.x).toBeGreaterThanOrEqual(300);
    expect(p.y).toBeGreaterThanOrEqual(8);
  });

  it("se voltea a la izquierda si a la derecha no cabe en la tarjeta", () => {
    const evitar = { left: 500, top: 150, right: 620, bottom: 230 };
    const p = posicionDelDetalle(bloque, { x: 560, y: 190 }, evitar);
    expect(p.x + 252).toBeLessThanOrEqual(500);
  });
});
