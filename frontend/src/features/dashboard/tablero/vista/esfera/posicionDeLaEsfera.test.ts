/**
 * Las comprobaciones del lugar del menú de esfera, portadas del prototipo aprobado (`probar-radial.cjs`, 2,604 de 2,604):
 * nada se sale, nada tapa un control, nada se encima, bordes y esquinas, 3 a 12 herramientas, cuatro tamaños de sala y,
 * al final, las mismas mutaciones del prototipo, que tienen que dejar la batería en rojo.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import * as Real from "./posicionDeLaEsfera";

type Radial = Pick<typeof Real, "colocar" | "colocarOAgrupar" | "medidas" | "inter">;
type Obst = Real.Obstaculo;

const ANCHO: Real.MedirTexto = (s, t) => s.length * t * 0.56;
const NOMBRES = ["Comparar por", "Ver como", "Dos gráficos", "Frente al total", "Filtro", "Resaltar el mayor", "Ordenar", "Diferencias", "Guardar como escena", "Quitar la comparación", "Volver al total", "Copiar imagen"];
/** Lámina de cada resolución, en px. */
const LAM: Record<string, [number, number]> = { "1440x1000": [1136, 639], "1280x720": [976, 549], "1024x600": [835, 470], "1180x820": [1148, 646] };
/** Aire alrededor de la lámina que también es sala: a los lados, arriba y abajo. */
const PANEL: Record<string, [number, number, number]> = { "1440x1000": [20, 130, 130], "1280x720": [20, 10, 50], "1024x600": [90, 4, 8], "1180x820": [16, 10, 30] };
/** Obstáculos típicos en u: título, fichas, pie y un gráfico de cinco barras con sus rótulos. */
const OBST = (w: number): Obst[] => {
  const k = w / 1280;
  const u = (x: number, y: number, a: number, b: number, tipo: Obst["tipo"]): Obst => ({ x: x * k, y: y * k, w: a * k, h: b * k, tipo });
  const o = [u(72, 20, 700, 32, "control"), u(72, 52, 500, 56, "control"), u(72, 112, 560, 36, "control"), u(1080, 23, 128, 26, "control"), u(72, 652, 1136, 68, "control")];
  for (let i = 0; i < 5; i++) {
    const y = 230 + i * 80;
    o.push(u(72, y + 8, 180, 24, "texto"), u(1110, y + 8, 98, 24, "texto"), u(260, y, 150 + 90 * (5 - i), 34, "dato"));
  }
  return o;
};
const items = (k: number) => NOMBRES.slice(0, k).map((rotulo) => ({ rotulo }));

type Corrida = { n: number; mal: number; fallas: string[]; agr: number; peor: { dato: number; texto: number } };

/** La batería del prototipo, comprobación por comprobación. `parar`: corta en la primera falla (las mutaciones). */
function correr(R: Radial, solo: readonly string[] | null = null, parar = false): Corrida {
  let n = 0;
  let mal = 0;
  let agr = 0;
  const fallas: string[] = [];
  const peor = { dato: 0, texto: 0 };
  class Parar extends Error {}
  const ok = (c: boolean, m: string) => {
    n++;
    if (!c) {
      mal++;
      if (fallas.length < 12) fallas.push(m);
      if (parar) throw new Parar();
    }
  };
  try {
    // Las comprobaciones cortas van primero: tres mutaciones solo caen en ellas, y con `parar` la batería termina ahí en
    // vez de recorrer antes las cuatro resoluciones.
    if (!solo) {
      for (const w of [320, 600, 759, 900]) ok(R.medidas(w, false).lado >= 44 && R.medidas(w, true).lado >= 44, `a ${w} px la herramienta baja de 44`);
      // Un vacío conocido gana: datos a la izquierda, libre a la derecha.
      const M = R.medidas(1000);
      const caja = { x: 0, y: 0, w: 1000, h: 600 };
      const r = R.colocar({ centro: { x: 500, y: 300 }, items: items(6), caja, obstaculos: [{ x: 0, y: 0, w: 480, h: 600, tipo: "dato" }], ancho: ANCHO, ...M });
      ok(!!r && r.puntaje.dato < 1000, `con sitio libre no tapa datos (${r?.puntaje.dato.toFixed(0)})`);
      const r2 = R.colocar({ centro: { x: 500, y: 300 }, items: items(6), caja, obstaculos: [{ x: 0, y: 0, w: 1000, h: 290, tipo: "control" }], ancho: ANCHO, ...M });
      ok(!!r2 && r2.puntaje.control < 1, "con sitio libre no tapa controles");
      const s = (k: number) => R.colocar({ centro: { x: 500, y: 300 }, items: items(k), caja, ancho: ANCHO, ...M });
      ok((s(12)?.rr ?? 0) > (s(4)?.rr ?? Infinity), "con más herramientas el radio crece");
      const r3 = R.colocar({ centro: { x: 500, y: 300 }, items: items(5), caja, ancho: ANCHO, ...M });
      ok(!!r3 && r3.radio <= 110, `a igualdad, el radio menor (${r3?.radio})`);
    }
    for (const [res, [w, h]] of Object.entries(LAM)) {
      if (solo && !solo.includes(res)) continue;
      for (const tactil of res === "1180x820" ? [true] : [false]) {
        const M = R.medidas(w, tactil);
        const caja = { x: -PANEL[res][0], y: -PANEL[res][1], w: w + 2 * PANEL[res][0], h: h + PANEL[res][1] + PANEL[res][2] };
        const obst = OBST(w);
        const z = { x: (72 * w) / 1280, y: (168 * w) / 1280, w: (1136 * w) / 1280, h: (464 * w) / 1280 };
        const puntos: Record<string, [number, number]> = { centro: [0.5, 0.5], izq: [0.01, 0.5], der: [0.99, 0.5], arriba: [0.5, 0.02], abajo: [0.5, 0.98], ai: [0.01, 0.02], ad: [0.99, 0.02], bi: [0.01, 0.98], bd: [0.99, 0.98] };
        for (const [pn, [fx, fy]] of Object.entries(puntos))
          for (const cuantas of [3, 5, 7, 9, 10, 11, 12]) {
            const r = R.colocarOAgrupar({ centro: { x: z.x + z.w * fx, y: z.y + z.h * fy }, items: items(cuantas), caja, obstaculos: obst, ancho: ANCHO, ...M });
            const id = `${res} ${pn} ${cuantas}`;
            ok(!!r && r.puestos.length === (r.visibles === cuantas ? cuantas : r.visibles + 1), `${id}: sin lugar`);
            if (!r) continue;
            if (r.visibles < cuantas) agr++;
            ok(cuantas > 5 || r.visibles === cuantas, `${id}: agrupa con pocas`);
            ok(r.anillos < 3, `${id}: tres anillos`);
            const tot = r.puestos.length;
            ok(r.puntaje.fuera < 1, `${id}: se sale ${r.puntaje.fuera.toFixed(0)} px2`);
            ok(r.puntaje.control < 1, `${id}: tapa controles ${r.puntaje.control.toFixed(0)} px2`);
            let juntas = 0;
            for (let i = 0; i < tot; i++)
              for (let j = i + 1; j < tot; j++) {
                const a = r.puestos[i];
                const b = r.puestos[j];
                if (R.inter(a.c, b.c, M.hueco - 0.01) || R.inter(a.c, b.n, 2.9) || R.inter(a.n, b.c, 2.9) || R.inter(a.n, b.n, 5.9)) juntas++;
              }
            ok(!juntas, `${id}: ${juntas} pares encimados`);
            const e = { x: r.centro.x - r.esfera / 2, y: r.centro.y - r.esfera / 2, w: r.esfera, h: r.esfera };
            ok(!r.puestos.some((p) => R.inter(p.n, e, 1) || R.inter(p.c, e, 1)), `${id}: pisa la esfera`);
            ok(r.lado >= 44, `${id}: bajo 44 px`);
            ok(
              r.puestos.every((p) => !R.inter(p.c, p.n, 2)),
              `${id}: un nombre pisa su herramienta`,
            );
            ok(
              r.puestos.every((p) => p.arriba === p.n.y < p.c.y),
              `${id}: el nombre no va del lado de afuera`,
            );
            peor.dato = Math.max(peor.dato, r.puntaje.dato);
            peor.texto = Math.max(peor.texto, r.puntaje.texto);
            // Cerca de un borde abre hacia adentro.
            const cx = r.puestos.reduce((s, p) => s + p.x, 0) / tot - r.centro.x;
            if (pn === "izq" && cuantas > 4 && PANEL[res][0] < 60) ok(cx > 0, `${id}: no abre hacia adentro`);
            if (pn === "der" && cuantas > 4 && PANEL[res][0] < 60) ok(cx < 0, `${id}: no abre hacia adentro`);
          }
        for (const cuantas of [3, 5, 7, 10, 12]) {
          const r = R.colocar({ esquina: "abajo-derecha", centro: { x: w - 40, y: h - 40 }, items: items(cuantas), caja, ancho: ANCHO, ...M });
          ok(!!r && r.puntaje.fuera < 1, `${res} esquina ${cuantas}`);
          if (r)
            ok(
              r.puestos.every((p) => p.x <= r.centro.x + 1 && p.y <= r.centro.y + 1),
              `${res} esquina ${cuantas}: hacia adentro`,
            );
        }
      }
    }
  } catch (e) {
    if (!(e instanceof Parar)) throw e;
  }
  return { n, mal, fallas, agr, peor };
}

describe("lugar del menú de esfera (comprobaciones del prototipo)", () => {
  it("pasa las 2,604 comprobaciones del prototipo", { timeout: 120_000 }, () => {
    const r = correr(Real);
    expect(r.fallas).toEqual([]);
    expect(r.n).toBe(2604);
    expect(r.mal).toBe(0);
    // El prototipo agrupa en "Más" en 20 casos; aquí, lo mismo.
    expect(r.agr).toBe(20);
  });

  it("abre en el punto tocado y enseña el nombre del lado de afuera", () => {
    const M = Real.medidas(1136);
    const r = Real.colocarOAgrupar({ centro: { x: 500, y: 300 }, items: items(5), caja: { x: 0, y: 0, w: 1136, h: 640 }, ancho: ANCHO, ...M });
    expect(r).not.toBeNull();
    expect(r?.centro).toEqual({ x: 500, y: 300 });
    expect(r?.visibles).toBe(5);
    expect(r?.puestos.every((p) => (p.arriba ? p.n.y + p.n.h <= p.c.y : p.n.y >= p.c.y + p.c.h))).toBe(true);
  });

  it("cuando las últimas pasan a Más, Más es la última herramienta", { timeout: 60_000 }, () => {
    const [w, h] = LAM["1280x720"];
    const M = Real.medidas(w);
    const caja = { x: -PANEL["1280x720"][0], y: -PANEL["1280x720"][1], w: w + 2 * PANEL["1280x720"][0], h: h + PANEL["1280x720"][1] + PANEL["1280x720"][2] };
    const z = { x: (72 * w) / 1280, y: (168 * w) / 1280, w: (1136 * w) / 1280, h: (464 * w) / 1280 };
    const agrupadas = [0.02, 0.5, 0.98].flatMap((fy) =>
      [0.01, 0.5, 0.99].flatMap((fx) => {
        const r = Real.colocarOAgrupar({ centro: { x: z.x + z.w * fx, y: z.y + z.h * fy }, items: items(12), caja, obstaculos: OBST(w), ancho: ANCHO, ...M });
        return r && r.visibles < 12 ? [r] : [];
      }),
    );
    expect(agrupadas.length).toBeGreaterThan(0);
    for (const r of agrupadas) {
      expect(r.puestos).toHaveLength(r.visibles + 1);
      expect(r.its[r.visibles].lineas).toEqual([Real.ROTULO_MAS]);
    }
  });
});

// --- Mutaciones: la batería tiene que verlas ---------------------------------------------------------

const FUENTE = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "posicionDeLaEsfera.ts"), "utf8");

function cargar(texto: string): Radial {
  const js = ts.transpileModule(texto, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const m: { exports: Record<string, unknown> } = { exports: {} };
  vm.runInNewContext(js, { module: m, exports: m.exports, Math, Map, Object, Infinity, Number, Array });
  return m.exports as unknown as Radial;
}

/** Las mutaciones de `probar-radial.cjs`, escritas contra este archivo. */
const MUTACIONES: [string, string, string][] = [
  ["sin penalizar salirse", "fuera: 400", "fuera: 0"],
  ["sin penalizar controles", "control: 60", "control: 0"],
  ["sin penalizar datos", "dato: 1 }", "dato: 0 }"],
  ["sin espacio mínimo", "const tocan = (a: Huella, b: Huella, g: number): boolean => inter(a.c, b.c, g) ||", "const tocan = (a: Huella, b: Huella, g: number): boolean => inter(a.c, b.c, -30) || (false && inter(a.c, b.c, g)) ||"],
  ["a igualdad, el radio mayor", "rr < mejor.rr))", "rr > mejor.rr))"],
  ["nombre siempre abajo", "arriba ? y - r - 3 - h : y + r + 3", "y - h / 2"],
  ["sin cuidar la esfera", "if (inter(l[i].n, e, 2) || inter(l[i].c, e, 2)) bien = false;", ""],
  ["herramientas de 36", "lado: 44, hueco: 8", "lado: 36, hueco: 8"],
  ["esquina hacia afuera", '"abajo-derecha": 180', '"abajo-derecha": 0'],
];

describe("las mutaciones del prototipo dejan la batería en rojo", () => {
  it("el archivo sin mutar, cargado igual, pasa una resolución entera", { timeout: 60_000 }, () => {
    expect(correr(cargar(FUENTE), ["1024x600"]).mal).toBe(0);
  });
  for (const [nombre, de, a] of MUTACIONES) {
    it(`mutación: ${nombre}`, { timeout: 120_000 }, () => {
      expect(FUENTE.includes(de)).toBe(true);
      expect(correr(cargar(FUENTE.replace(de, a)), null, true).mal).toBeGreaterThan(0);
    });
  }
});
