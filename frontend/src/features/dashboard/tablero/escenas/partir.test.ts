/**
 * La partida (`partir.ts`), con las reglas de `partir.js` y `directa.js` del prototipo: en el primer cuadro la barra
 * del total, partida en piezas, mide lo mismo que la original; en el último cuadro cada marca está en la suya; la vuelta
 * es la ida al revés; la división espera entera antes de cortar; con movimiento reducido o con muchas marcas, fundido.
 */
import { describe, expect, it } from "vitest";
import {
  abrir,
  animacionQueToca,
  curva,
  DUR,
  entradaDelTexto,
  esCifra,
  ESPERA,
  MAX_MARCAS,
  partirGeo,
  textosQueSiguen,
  transicion,
  trazoDelArco,
  type Color,
  type Marca,
} from "./partir";

const AZUL: Color = [30, 60, 120, 1];
const ROJO: Color = [200, 40, 40, 1];
const GRIS: Color = [40, 40, 40, 1];
const base = { r: 0, cx: 0, cy: 0, r0: 0, r1: 0, a0: 0, a1: 0, op: 1 };
const rect = (k: string, rol: Marca["rol"], x: number, y: number, w: number, h: number, fill: Color, extra: Partial<Marca> = {}): Marca => ({ k, f: "rect", rol, x, y, w, h, fill, ...base, ...extra });

// Barras sin comparar: una por respuesta. Comparadas en pegadas: dos grupos por respuesta y la raya del Total.
const S = [rect("o:1|t", "total", 100, 10, 400, 30, AZUL), rect("o:2|t", "total", 100, 60, 200, 30, AZUL)];
const C = [
  rect("d:1|0", "dato", 100, 10, 380, 14, AZUL, { nace: "o:1|t", g: 0 }),
  rect("d:1|1", "dato", 100, 25, 420, 14, ROJO, { nace: "o:1|t", g: 1 }),
  rect("r:1|0", "raya", 498, 8, 2.5, 34, GRIS, { nace: "o:1|t" }),
  rect("d:2|0", "dato", 100, 60, 180, 14, AZUL, { nace: "o:2|t", g: 0 }),
  rect("d:2|1", "dato", 100, 75, 220, 14, ROJO, { nace: "o:2|t", g: 1 }),
  rect("r:2|0", "raya", 298, 58, 2.5, 34, GRIS, { nace: "o:2|t" }),
];
const datos = (L: Marca[]) => L.filter((m) => m.rol === "dato");

describe("la curva", () => {
  it("es cubic-bezier(0.2, 0, 0, 1): empieza en 0, termina en 1 y frena al final", () => {
    expect(curva(0)).toBe(0);
    expect(curva(1)).toBe(1);
    expect(curva(0.5)).toBeGreaterThan(0.8);
    expect(curva(0.9)).toBeLessThanOrEqual(1);
  });
});

describe("vuelo (la de partida)", () => {
  const T = transicion(S, C, "vuelo", "pegadas", true);
  it("en el primer cuadro las piezas de cada barra cubren la barra del total, del mismo largo y alto", () => {
    const c0 = T.cuadro(0);
    const piezas = datos(c0).filter((m) => m.nace === "o:1|t");
    expect(piezas).toHaveLength(2);
    for (const p of piezas) {
      expect(p.x).toBe(100);
      expect(p.w).toBe(400);
    }
    // Las piezas llegan del borde de arriba al de abajo: la última cubre hasta el final, sin costuras.
    expect(Math.min(...piezas.map((p) => p.y))).toBe(10);
    expect(Math.max(...piezas.map((p) => p.y + p.h))).toBe(40);
  });
  it("la raya del Total sale del final de la barra y con su color", () => {
    const raya = T.cuadro(0).find((m) => m.k === "r:1|0");
    expect(raya?.x).toBeCloseTo(497.5);
    expect(raya?.fill).toEqual(AZUL);
  });
  it("al final cada marca está en la suya; la duración es la simple más la espera", () => {
    expect(T.dur).toBe(DUR.simple);
    const fin = T.cuadro(T.dur);
    for (const m of C) {
      const q = fin.find((x) => x.k === m.k);
      expect(q?.x).toBeCloseTo(m.x);
      expect(q?.w).toBeCloseTo(m.w);
      expect(q?.y).toBeCloseTo(m.y);
    }
  });
  it("a mitad de camino las piezas ya tomaron el color de su grupo", () => {
    const medio = T.cuadro(200).find((m) => m.k === "d:1|1");
    expect(medio?.fill[0]).toBeCloseTo(200);
  });
  it("nada gira ni rebota: el ancho de una barra no pasa del de su punto de partida ni del de llegada", () => {
    for (let t = 0; t <= T.dur; t += 20) {
      const m = T.cuadro(t).find((x) => x.k === "d:1|1");
      if (!m) continue;
      expect(m.w).toBeLessThanOrEqual(420 + 0.01);
      expect(m.w).toBeGreaterThanOrEqual(400 - 0.01);
    }
  });
});

describe("la vuelta es la ida al revés", () => {
  it("empieza donde terminó la ida y termina donde empezó", () => {
    const ida = transicion(S, C, "vuelo", "pegadas", true);
    const vuelta = transicion(C, S, "vuelo", "pegadas", false);
    expect(vuelta.dur).toBe(ida.dur);
    const ini = vuelta.cuadro(0).find((m) => m.k === "d:1|1");
    expect(ini?.w).toBeCloseTo(420);
    const fin = vuelta.cuadro(vuelta.dur).filter((m) => m.nace === "o:1|t" && m.rol === "dato");
    expect(fin.every((m) => Math.abs(m.w - 400) < 0.01)).toBe(true);
  });
});

describe("división", () => {
  it("la barra se queda entera, se corta en su sitio con el largo del total y después va a la suya", () => {
    const T = transicion(S, C, "division", "pegadas", true);
    const en = (t: number) => T.cuadro(t).find((m) => m.k === "d:1|1");
    // Hasta los 140 ms todas las partes tienen el largo del total.
    expect(en(0)?.w).toBe(400);
    expect(en(140)?.w).toBeCloseTo(400);
    expect(en(140)?.y).toBeCloseTo(25);
    expect(en(T.dur)?.w).toBeCloseTo(420);
  });
  it("en el mapa de calor los grupos se abren desde la celda del Total de su fila", () => {
    const celdas = [rect("o:1|t", "total", 300, 10, 60, 30, AZUL), rect("d:1|0", "dato", 370, 10, 60, 30, ROJO, { nace: "o:1|t", g: 0 })];
    const { P } = partirGeo([S[0]], celdas, "calor");
    const grupo = P.find((p) => p.k === "d:1|0");
    expect(grupo?.kf[0].t).toBe(230);
    expect(grupo?.kf[0].m.x).toBe(300);
  });
});

describe("donas: anillo a anillos", () => {
  const arco = (k: string, rol: Marca["rol"], cx: number, a0: number, a1: number, extra: Partial<Marca> = {}): Marca => ({ ...rect(k, rol, 0, 0, 0, 0, AZUL, extra), f: "arc", cx, cy: 100, r0: 60, r1: 100, a0, a1 });
  it("cada copia empieza con su pedazo del arco del total, en el mismo sitio, y la duración es la de dos tiempos", () => {
    const A = [arco("o:a|t", "total", 200, 0, 3)];
    const B = [arco("d:a|0", "dato", 120, 0, 2.8, { nace: "o:a|t", g: 0 }), arco("d:a|1", "dato", 420, 0, 3.2, { nace: "o:a|t", g: 1 })];
    const { D, P } = abrir(A, B, "donas");
    expect(D).toBe(DUR.dosTiempos - ESPERA);
    const p0 = P.find((p) => p.k === "d:a|0")?.kf[0].m;
    const p1 = P.find((p) => p.k === "d:a|1")?.kf[0].m;
    expect(p0?.cx).toBe(200);
    expect(p0?.a0).toBe(0);
    expect(p0?.a1).toBeCloseTo(1);
    expect(p1?.a0).toBeCloseTo(1);
    // El anillo entero cubre las piezas en el primer instante.
    expect(P.some((p) => p.k === "o:a|t^")).toBe(true);
  });
  it("de dona a apiladas (D1): cada arco se recoge, pasa a ser su tramo del Total y esa barra se parte en filas; ninguna marca entra con fundido", () => {
    // La dona sin comparar: un arco por respuesta, nombrado por su código. Las apiladas: los tramos del Total por su orden
    // (`o:#0|t`) con el código aparte (`oc`), y los de cada grupo, que nacen de ellos.
    const dona = [arco("o:1|t", "total", 200, 0, 3, { oc: "1" }), arco("o:2|t", "total", 200, 3, 6.2, { oc: "2" })];
    const apiladas = [
      rect("o:#0|t", "total", 100, 20, 240, 14, AZUL, { oc: "1" }),
      rect("o:#1|t", "total", 340, 20, 260, 14, ROJO, { oc: "2" }),
      rect("d:#0|g1", "dato", 100, 50, 230, 14, AZUL, { nace: "o:#0|t", g: 0, gc: "g1", oc: "1" }),
      rect("d:#1|g1", "dato", 330, 50, 270, 14, ROJO, { nace: "o:#1|t", g: 0, gc: "g1", oc: "2" }),
      rect("d:#0|g2", "dato", 100, 80, 250, 14, AZUL, { nace: "o:#0|t", g: 1, gc: "g2", oc: "1" }),
      rect("d:#1|g2", "dato", 350, 80, 250, 14, ROJO, { nace: "o:#1|t", g: 1, gc: "g2", oc: "2" }),
    ];
    const { D, P } = abrir(dona, apiladas, "apiladas");
    expect(D).toBe(DUR.dosTiempos - ESPERA);
    // Ninguna marca nueva entra con fundido ni el anillo se apaga aparte: todo viaja desde su arco.
    expect(P.filter((p) => p.fundida).map((p) => p.k)).toEqual([]);
    const total = P.find((p) => p.k === "o:#1|t");
    expect(total?.kf[0].m.f).toBe("arc");
    expect(total?.kf[0].m.a0).toBe(3);
    // A los 36 % es una barra junto al anillo; a los 70 %, su tramo del Total.
    const junto = total?.kf.find((q) => Math.abs(q.t - D * 0.36) < 0.01)?.m;
    expect(junto?.f).toBe("rect");
    expect(junto?.x).toBeCloseTo(200 - 100 * 0.9);
    const llega = total?.kf.find((q) => Math.abs(q.t - D * 0.7) < 0.01)?.m;
    expect([llega?.x, llega?.w, llega?.y]).toEqual([340, 260, 20]);
    // Un grupo viaja con su arco hasta el tramo del Total y sale del pie de ese tramo hacia su fila.
    const grupo = P.find((p) => p.k === "d:#0|g2");
    expect(grupo?.kf[0].m.f).toBe("arc");
    const pie = grupo?.kf.find((q) => Math.abs(q.t - D * 0.7) < 0.01)?.m;
    expect(pie).toMatchObject({ f: "rect", x: 100, w: 240, h: 0.5 });
    expect(pie?.y).toBeCloseTo(33.5);
    expect(grupo?.kf.at(-1)?.m).toMatchObject({ x: 100, y: 80, w: 250 });
    // La vuelta es el inverso exacto: empieza en las apiladas y termina en el arco.
    const ida = transicion(dona, apiladas, "vuelo", "apiladas", true);
    const vuelta = transicion(apiladas, dona, "vuelo", "apiladas", false);
    expect(vuelta.dur).toBe(ida.dur);
    expect(vuelta.cuadro(0).find((m) => m.k === "d:#1|g2")).toMatchObject({ f: "rect", x: 350, y: 80 });
    const alFinal = vuelta.cuadro(vuelta.dur).filter((m) => m.k === "o:#1|t" || m.k === "d:#1|g1");
    expect(alFinal.length).toBe(2);
    expect(alFinal.every((m) => m.f === "arc" && m.a0 === 3)).toBe(true);
  });
  it("el trazo de un arco empieza arriba y gira en el sentido del reloj", () => {
    expect(trazoDelArco({ cx: 50, cy: 50, r0: 30, r1: 50, a0: 0, a1: Math.PI / 2 })).toBe("M50 0A50 50 0 0 1 100 50L80 50A30 30 0 0 0 50 20Z");
  });
});

describe("cuál animación toca", () => {
  it("la del tablero; con movimiento reducido o con más de 260 marcas, fundido", () => {
    expect(animacionQueToca("division", 20, false)).toBe("division");
    expect(animacionQueToca("vuelo", 20, true)).toBe("fundido");
    expect(animacionQueToca("vuelo", MAX_MARCAS + 1, false)).toBe("fundido");
    expect(animacionQueToca("vuelo", MAX_MARCAS, false)).toBe("vuelo");
  });
  it("el fundido no tiene marcas que viajen y dura 340 ms", () => {
    const T = transicion(S, C, "fundido", "pegadas", true);
    expect(T.dur).toBe(340);
    expect(T.pistas).toHaveLength(0);
  });
});

describe("textos", () => {
  it("una cifra nunca viaja: entra ya final", () => {
    expect(esCifra("55.9 %")).toBe(true);
    expect(esCifra("1,283")).toBe(true);
    expect(esCifra("Propia")).toBe(false);
    expect(esCifra("18 a 24")).toBe(false);
  });
  it("los rótulos de la pregunta siguen a su sitio nuevo; las cifras no", () => {
    const antes = [{ texto: "Propia", x: 0, y: 10 }, { texto: "55.9 %", x: 500, y: 10 }];
    const despues = [{ texto: "55.9 %", x: 500, y: 12 }, { texto: "Propia", x: 0, y: 40 }];
    expect([...textosQueSiguen(antes, despues)]).toEqual([[1, 0]]);
  });
  it("un rótulo lejano no viaja: entra", () => {
    expect(textosQueSiguen([{ texto: "Propia", x: 0, y: 10 }], [{ texto: "Propia", x: 400, y: 10 }]).size).toBe(0);
  });
  it("las cifras nuevas entran en los últimos 130 ms; los demás textos, desde 170 ms antes del final", () => {
    expect(entradaDelTexto("31.2 %", 520, false)).toEqual({ desde: 390, hasta: 510 });
    expect(entradaDelTexto("Mujer", 520, false)).toEqual({ desde: 350, hasta: 480 });
  });
});
