/**
 * Comparado a comparado (`partirEntre.ts`), con los casos de la tabla de `GUIA-COMPARAR.md` del prototipo: otra
 * pregunta con la misma forma (640 ms, paso por el neutro: cero lecturas falsas a mitad del vuelo), otra forma (700 ms
 * con ficha; 520 entre barras pegadas y puntos, sin ficha), un grupo más (520 ms, emparejado por código, nunca por
 * posición), la retoma (420 ms) y las cifras que viajan. Las duraciones son múltiplos del ritmo del recorrido.
 */
import { describe, expect, it } from "vitest";
import { DURACION_DEL_RECORRIDO_MS, duracionAlComparar, MULTIPLOS_AL_COMPARAR } from "./movimientoDelRecorrido";
import { abrir, DUR, mezclar, transicion, type Color, type Marca } from "./partir";
import { cifrasQueViajan, conFicha, cuadrosDeLaCifra, entre, neutroDe, transicionEntre } from "./partirEntre";

const AZUL: Color = [30, 60, 120, 1];
const ROJO: Color = [200, 40, 40, 1];
const VERDE: Color = [20, 150, 80, 1];
const TINTA: Color = [40, 44, 52, 1];
const base = { r: 0, cx: 0, cy: 0, r0: 0, r1: 0, a0: 0, a1: 0, op: 1 };
const rect = (k: string, rol: Marca["rol"], x: number, y: number, w: number, h: number, fill: Color, extra: Partial<Marca> = {}): Marca => ({ k, f: "rect", rol, x, y, w, h, fill, ...base, ...extra });
const dato = (op: string, gc: string, g: number, x: number, y: number, w: number, h: number, fill: Color, r = 0) => rect(`d:${op}|${gc}`, "dato", x, y, w, h, fill, { nace: `o:${op}|t`, g, gc, r });
const raya = (op: string, gc: string, x: number, y: number) => rect(`r:${op}|${gc}`, "raya", x, y, 2.5, 30, TINTA, { nace: `o:${op}|t` });

// Barras pegadas por sexo (2 grupos) y por nivel (3 grupos): dos respuestas.
const SEXO = [dato("1", "m", 0, 100, 10, 380, 14, AZUL), dato("1", "h", 1, 100, 25, 420, 14, ROJO), raya("1", "m", 498, 8), dato("2", "m", 0, 100, 60, 180, 14, AZUL), dato("2", "h", 1, 100, 75, 220, 14, ROJO), raya("2", "m", 298, 58)];
const NIVEL = [
  dato("1", "p", 0, 100, 10, 300, 9, VERDE),
  dato("1", "s", 1, 100, 20, 400, 9, AZUL),
  dato("1", "u", 2, 100, 30, 450, 9, ROJO),
  raya("1", "p", 498, 8),
  dato("2", "p", 0, 100, 60, 150, 9, VERDE),
  dato("2", "s", 1, 100, 70, 200, 9, AZUL),
  dato("2", "u", 2, 100, 80, 260, 9, ROJO),
  raya("2", "p", 298, 58),
];
const datos = (L: readonly Marca[]) => L.filter((m) => m.rol === "dato");
const mismo = (a: Color | undefined, b: Color) => !!a && a.every((v, i) => Math.abs(v - b[i]) < 0.5);

describe("las duraciones son múltiplos del ritmo del recorrido", () => {
  it("con el ritmo de 520 ms conservan las del prototipo", () => {
    expect(DURACION_DEL_RECORRIDO_MS).toBe(520);
    expect(DUR).toEqual({ simple: 520, dosTiempos: 640, conFicha: 700, tresTiempos: 760, retoma: 420, fundido: 340 });
    for (const k of Object.keys(MULTIPLOS_AL_COMPARAR) as (keyof typeof MULTIPLOS_AL_COMPARAR)[]) expect(duracionAlComparar(k)).toBe(Math.round(520 * MULTIPLOS_AL_COMPARAR[k]));
  });
});

describe("otra pregunta, la misma forma (sexo pegadas a nivel pegadas)", () => {
  const T = transicionEntre(SEXO, NIVEL, { formaA: "pegadas", formaB: "pegadas", otraVariable: true, variableA: "sexo", variableB: "nivel" });
  it("dura 640 ms", () => expect(T.dur).toBe(640));
  it("a mitad del vuelo ninguna marca lleva el color de un grupo: todas en el tono neutro del Total (cero lecturas falsas)", () => {
    const medio = datos(T.cuadro(T.dur / 2)).filter((m) => m.op > 0.4);
    expect(medio.length).toBeGreaterThan(0);
    const neutro = neutroDe(SEXO);
    for (const m of medio) expect(mismo(m.fill, neutro)).toBe(true);
  });
  it("ninguna marca de dato entra ni sale fundida: cada una nace de una de la otra pregunta (cero huérfanas)", () => {
    expect(T.pistas.filter((p) => p.fundida && p.kf.some((q) => q.m.rol === "dato"))).toHaveLength(0);
  });
  it("al final cada marca está en la suya y con el color de su grupo", () => {
    const fin = T.cuadro(T.dur);
    for (const m of datos(NIVEL)) {
      const q = fin.find((x) => x.k === m.k);
      expect(q?.y).toBeCloseTo(m.y);
      expect(q?.w).toBeCloseTo(m.w);
      expect(mismo(q?.fill, m.fill)).toBe(true);
    }
  });
  it("la vuelta es la ida al revés: pasa por los mismos cuadros clave en el orden inverso", () => {
    const V = transicionEntre(NIVEL, SEXO, { formaA: "pegadas", formaB: "pegadas", otraVariable: true, variableA: "nivel", variableB: "sexo" });
    expect(V.dur).toBe(T.dur);
    // Inicio, encuentro en el neutro (la mitad) y llegada; entre cuadros clave manda la misma curva en los dos sentidos.
    for (const f of [0, 0.5, 1]) {
      const ida = T.cuadro(T.dur * f).find((m) => m.k === "d:1|s");
      const vuelta = V.cuadro(V.dur * (1 - f)).find((m) => m.k === "d:1|s");
      expect(vuelta?.y).toBeCloseTo(ida?.y ?? NaN);
      expect(vuelta?.w).toBeCloseTo(ida?.w ?? NaN);
    }
  });
});

describe("otra forma", () => {
  const PUNTOS = [dato("1", "m", 0, 370, 12, 12, 12, AZUL, 6), dato("1", "h", 1, 410, 12, 12, 12, ROJO, 6), dato("2", "m", 0, 170, 62, 12, 12, AZUL, 6), dato("2", "h", 1, 210, 62, 12, 12, ROJO, 6)];
  it("de barras pegadas a puntos: 520 ms y sin ficha, la barra se recoge hasta ser punto", () => {
    const T = transicionEntre(SEXO, PUNTOS, { formaA: "pegadas", formaB: "puntos", otraVariable: false, variableA: "sexo", variableB: "sexo" });
    expect(T.dur).toBe(520);
    expect(T.pistas.some((p) => p.kf.some((q) => q.m.w === 40 && q.m.h === 18))).toBe(false);
    const fin = T.cuadro(T.dur).find((m) => m.k === "d:1|h");
    expect(fin?.x).toBeCloseTo(410);
    expect(fin?.r).toBeCloseTo(6);
  });
  it("de puntos a mapa de calor: 700 ms, cada marca se recoge en una ficha que viaja y crece en su sitio", () => {
    const CALOR = [rect("o:1|t", "total", 300, 10, 60, 30, AZUL), dato("1", "m", 0, 370, 10, 60, 30, AZUL), dato("1", "h", 1, 440, 10, 60, 30, ROJO), rect("o:2|t", "total", 300, 50, 60, 30, AZUL), dato("2", "m", 0, 370, 50, 60, 30, AZUL), dato("2", "h", 1, 440, 50, 60, 30, ROJO)];
    const T = transicionEntre(PUNTOS, CALOR, { formaA: "puntos", formaB: "calor", otraVariable: false, variableA: "sexo", variableB: "sexo" });
    expect(T.dur).toBe(700);
    const p = T.pistas.find((x) => x.k === "d:1|h");
    expect(p?.kf.some((q) => q.m.w === 40 && q.m.h === 18)).toBe(true);
    expect(T.cuadro(T.dur).find((m) => m.k === "d:1|h")?.x).toBeCloseTo(440);
  });
  it("una ficha viaja en ángulo recto: primero en un eje, después en el otro", () => {
    const a = rect("a", "dato", 0, 0, 100, 20, AZUL);
    const b = rect("b", "dato", 300, 200, 60, 30, AZUL);
    const K = conFicha(a, b, 600, { primero: "y" });
    expect(K.map((q) => q.t)).toEqual([0, 180, 288, 396, 600]);
    const esquina = K[2].m;
    expect(esquina.x + esquina.w / 2).toBeCloseTo(50);
    expect(esquina.y + esquina.h / 2).toBeCloseTo(215);
  });
  it("de donas a donas de otra pregunta: el anillo viaja siendo anillo, más chico", () => {
    const anillo = (k: string, gc: string, g: number, cx: number, a0: number, a1: number): Marca => ({ ...rect(k, "dato", 0, 0, 0, 0, AZUL, { nace: "o:a|t", gc, g }), f: "arc", cx, cy: 100, r0: 60, r1: 100, a0, a1 });
    const A = [anillo("d:a|m", "m", 0, 120, 0, 2), anillo("d:a|h", "h", 1, 360, 0, 3)];
    const B = [anillo("d:a|p", "p", 0, 100, 0, 1), anillo("d:a|s", "s", 1, 260, 0, 2), anillo("d:a|u", "u", 2, 420, 0, 4)];
    const { P } = entre(A, B, { formaA: "donas", formaB: "donas", otraVariable: true });
    const p = P.find((x) => x.k === "d:a|s");
    const chico = p?.kf[1].m;
    expect(chico?.f).toBe("arc");
    expect(chico?.r1).toBeCloseTo(42);
    // El color es de la respuesta: no pasa por el neutro.
    expect(p?.kf.every((q) => mismo(q.m.fill, AZUL))).toBe(true);
  });
});

describe("un grupo más o menos (la misma pregunta y la misma forma)", () => {
  // Llega un grupo nuevo ("x") antes de los que estaban: los que siguen se emparejan por su código, no por su lugar.
  const TRES = [dato("1", "x", 0, 100, 10, 300, 9, VERDE), dato("1", "m", 1, 100, 20, 380, 9, AZUL), dato("1", "h", 2, 100, 30, 420, 9, ROJO), raya("1", "x", 498, 8)];
  const DOS = SEXO.filter((m) => m.nace === "o:1|t");
  const T = transicionEntre(DOS, TRES, { formaA: "pegadas", formaB: "pegadas", otraVariable: false, variableA: "sexo", variableB: "sexo" });
  it("dura 520 ms", () => expect(T.dur).toBe(520));
  it("cada grupo que sigue parte de su propia marca", () => {
    const m0 = T.cuadro(0).find((m) => m.k === "d:1|m");
    expect(m0?.y).toBeCloseTo(10);
    expect(m0?.w).toBeCloseTo(380);
    expect(mismo(m0?.fill, AZUL)).toBe(true);
    const h0 = T.cuadro(0).find((m) => m.k === "d:1|h");
    expect(h0?.y).toBeCloseTo(25);
  });
  it("el nuevo crece en su sitio, sin fundirse", () => {
    const p = T.pistas.find((x) => x.k === "d:1|x");
    expect(p?.fundida).toBeFalsy();
    const ini = p?.kf[0].m;
    expect(ini?.w ?? 0).toBeLessThanOrEqual(0.5);
    expect(T.cuadro(T.dur).find((m) => m.k === "d:1|x")?.w).toBeCloseTo(300);
  });
  it("el que se va se recoge, sin quedarse con el lugar de otro", () => {
    const V = transicionEntre(TRES, DOS, { formaA: "pegadas", formaB: "pegadas", otraVariable: false, variableA: "sexo", variableB: "sexo" });
    const sale = V.pistas.find((x) => x.k === "d:1|x~");
    expect(sale).toBeDefined();
    const fin = sale?.kf[sale.kf.length - 1].m;
    expect((fin?.w ?? 1) * (fin?.h ?? 1)).toBeLessThan(1);
  });
});

describe("un grupo más que cambia la forma (con 2 grupos, pegadas; con 3, puntos)", () => {
  it("el grupo que vuelve crece en su sitio; los que siguen viajan desde su propia barra", () => {
    const PUNTOS3 = [dato("1", "m", 0, 370, 12, 12, 12, AZUL, 6), dato("1", "h", 1, 410, 12, 12, 12, ROJO, 6), dato("1", "x", 2, 300, 12, 12, 12, VERDE, 6)];
    const DOS = SEXO.filter((m) => m.nace === "o:1|t");
    const T = transicionEntre(DOS, PUNTOS3, { formaA: "pegadas", formaB: "puntos", otraVariable: false, variableA: "sexo", variableB: "sexo" });
    expect(T.dur).toBe(520);
    const x = T.pistas.find((p) => p.k === "d:1|x");
    expect(x?.fundida).toBeFalsy();
    expect(x?.kf[0].m.w).toBe(0);
    expect(T.cuadro(0).find((m) => m.k === "d:1|h")?.w).toBeCloseTo(420);
  });
});

describe("un cambio a mitad de otro", () => {
  it("parte de lo que se ve y dura 420 ms", () => {
    const ida = transicion(SEXO.filter((m) => m.rol !== "raya").map((m) => ({ ...m, k: m.nace ?? m.k, rol: "total" as const })).slice(0, 1), SEXO, "vuelo", "pegadas", true);
    const visto = ida.cuadro(200);
    const R = transicionEntre(visto, NIVEL, { formaA: "pegadas", formaB: "pegadas", otraVariable: false, variableA: "", variableB: "", retoma: true });
    expect(R.dur).toBe(420);
    // "Mujer" no está en la pregunta nueva: se recoge desde donde iba, no desde donde estaba antes del primer cambio.
    const r0 = R.cuadro(0).find((m) => m.k === "d:1|m~");
    const v = visto.find((m) => m.k === "d:1|m");
    expect(v).toBeDefined();
    expect(r0?.w).toBeCloseTo(v?.w ?? NaN);
    expect(r0?.y).toBeCloseTo(v?.y ?? NaN);
  });
});

describe("radar: el contorno del Total se abre en un contorno por grupo", () => {
  const poly = (k: string, rol: Marca["rol"], pts: number[], trazo: Color, extra: Partial<Marca> = {}): Marca => ({ ...rect(k, rol, 0, 0, 10, 10, trazo, extra), f: "poly", pts, trazo, sw: 2 });
  const TOTAL = poly("o:radar|t", "total", [50, 10, 90, 50, 50, 90, 10, 50], TINTA);
  const G0 = poly("d:radar|m", "dato", [50, 20, 80, 50, 50, 70, 20, 50], AZUL, { nace: "o:radar|t", g: 0, gc: "m" });
  const G1 = poly("d:radar|h", "dato", [50, 5, 95, 50, 50, 95, 5, 50], ROJO, { nace: "o:radar|t", g: 1, gc: "h" });
  const T = transicion([TOTAL], [G0, G1, { ...TOTAL, dash: "2 4" }], "vuelo", "superpuestas", true);
  it("en el primer cuadro cada grupo es el contorno del Total, con su color", () => {
    const g = T.cuadro(0).find((m) => m.k === "d:radar|h");
    expect(g?.pts).toEqual(TOTAL.pts);
    expect(mismo(g?.trazo, TINTA)).toBe(true);
  });
  it("al final cada grupo es el suyo, vértice por vértice", () => {
    const g = T.cuadro(T.dur).find((m) => m.k === "d:radar|h");
    g?.pts?.forEach((v, i) => expect(v).toBeCloseTo(G1.pts?.[i] ?? NaN));
    expect(mismo(g?.trazo, ROJO)).toBe(true);
  });
  it("no entra fundido", () => {
    const { P } = abrir([TOTAL], [G0, G1], "superpuestas");
    expect(P.filter((p) => p.fundida && p.k.startsWith("d:"))).toHaveLength(0);
  });
});

describe("batería apilada: cada tramo del total se parte en los tramos de cada grupo", () => {
  const tramo = (k: string, rol: Marca["rol"], x: number, y: number, w: number, extra: Partial<Marca> = {}) => rect(k, rol, x, y, w, 20, AZUL, extra);
  const S = [tramo("o:p1#0|t", "total", 100, 10, 200), tramo("o:p1#1|t", "total", 300, 10, 100)];
  const C = [tramo("o:p1#0|t", "total", 100, 10, 190), tramo("d:p1#0|m", "dato", 100, 22, 150, { nace: "o:p1#0|t", g: 0, gc: "m" }), tramo("d:p1#0|h", "dato", 100, 44, 230, { nace: "o:p1#0|t", g: 1, gc: "h" })];
  it("en el primer cuadro los tramos de los grupos están dentro del tramo del Total, a lo alto", () => {
    const T = transicion(S, C, "vuelo", "apiladas", true);
    for (const k of ["d:p1#0|m", "d:p1#0|h"]) {
      const m = T.cuadro(0).find((x) => x.k === k);
      expect(m?.x).toBe(100);
      expect(m?.w).toBe(200);
      expect((m?.y ?? 0) >= 10 && (m?.y ?? 0) + (m?.h ?? 0) <= 30 + 0.01).toBe(true);
    }
  });
});

describe("cifras que viajan", () => {
  it("la del Total viaja a la suya; la de cada grupo nace de ella; por clave", () => {
    const antes = [{ k: "c:cifra|t", x: 100, y: 100, w: 120, h: 60 }];
    const despues = [
      { k: "c:cifra|t", x: 110, y: 20, w: 60, h: 30 },
      { k: "c:cifra|h", nace: "c:cifra|t", x: 260, y: 120, w: 100, h: 50 },
      { k: "c:cifra|m", nace: "c:cifra|t", x: 40, y: 120, w: 100, h: 50 },
      { k: "c:otra|m", nace: "c:otra|t", x: 0, y: 0, w: 10, h: 10 },
    ];
    expect([...cifrasQueViajan(antes, despues)]).toEqual([
      [0, { de: 0, como: "viaja" }],
      [1, { de: 0, como: "nace" }],
      [2, { de: 0, como: "nace" }],
    ]);
  });
  it("la que viaja se ve siempre; la que nace se enciende en la segunda mitad, ya con su valor", () => {
    const de = { k: "c:cifra|t", x: 100, y: 100, w: 120, h: 60 };
    const a = { k: "c:cifra|m", x: 40, y: 120, w: 100, h: 50 };
    const viaja = cuadrosDeLaCifra(de, { ...a, k: "c:cifra|t" }, "viaja", 1);
    expect(viaja.every((k) => k.opacity === undefined)).toBe(true);
    expect(viaja[0].transform).toBe("translate(70px, -15px) scale(1.2)");
    const nace = cuadrosDeLaCifra(de, a, "nace", 1);
    expect(nace[0].opacity).toBe(0);
    expect(nace[1]).toEqual({ opacity: 0, offset: 0.45 });
    expect(nace[nace.length - 1].opacity).toBe(1);
  });
});

describe("de una clase de marca a otra", () => {
  it("una barra se curva hasta ser su arco: a mitad de camino es un contorno, y en los extremos es cada una", () => {
    const barra = rect("o:1|t", "total", 0, 0, 100, 20, AZUL);
    const arco: Marca = { ...barra, f: "arc", cx: 200, cy: 200, r0: 60, r1: 100, a0: 0, a1: 1.5 };
    expect(mezclar(barra, arco, 0).f).toBe("rect");
    expect(mezclar(barra, arco, 1).f).toBe("arc");
    const medio = mezclar(barra, arco, 0.5);
    expect(medio.f).toBe("poly");
    expect(medio.pts).toHaveLength(96);
  });
});
