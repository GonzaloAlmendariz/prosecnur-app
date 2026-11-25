/**
 * Los casos del prototipo (`tmp/revamp-comparar/probar-formas.cjs`): la matriz de la sección 2.3 escrita a mano, no con
 * la función (17 tipos por 6 tamaños de comparación, 102 celdas), sus 16 filas de variante y las comprobaciones de
 * causas, rótulos largos, elección de grupos y dos gráficos. Después, lo que la app hace con cada forma: dibujarla si ya
 * la construyó (tandas 1 a 5) o dejar el gráfico sin comparar con su motivo y su tanda (paneles, puntos unidos y
 * sustitución, tanda 6). El respaldo de antes de la tanda 1 queda para una cifra sin la cifra que se compara.
 */

import { describe, expect, it } from "vitest";
import {
  automatica,
  causaDe,
  conRespaldo,
  elegir,
  esDibujadaEn,
  formaDeDos,
  formaDeLaEscena,
  formaEnLaApp,
  gruposElegidos,
  FORMAS_EN_LA_APP,
  TANDA_DE_FORMA,
  respaldoDeTanda1,
  TIPOS_CON_RESPALDO,
  type ContextoDeForma,
  type FormaDeComparar,
  type TipoDeComparar,
} from "./formaComparada";

const G = [2, 3, 4, 5, 8, 12] as const;
type Esperada = FormaDeComparar | null;
const D = "donas", A = "apiladas", P = "pegadas", U = "puntos", C = "calor", F = "cifras", L = "lista", S = "superpuestas", N = "paneles", T = "tabla", X = "sustitucion", E = "emparejados", _ = null; // prettier-ignore
type Fila = [TipoDeComparar, Partial<ContextoDeForma>, readonly Esperada[]];

/** Las 17 filas de la matriz (una por tipo con datos), por seis tamaños: 102 celdas. */
const MATRIZ: readonly Fila[] = [
  ["cifra", {}, [F, F, F, L, L, L]],
  ["fila", { items: 4 }, [T, T, T, T, T, T]],
  ["barras", { k: 5 }, [P, P, U, U, C, C]],
  ["multiple", { k: 8, multiple: true }, [P, U, U, U, C, C]],
  ["escala", { k: 5 }, [A, A, A, A, A, A]],
  ["bateria", { k: 5, items: 11 }, [U, U, U, U, C, C]],
  ["ranking", { k: 5 }, [U, U, U, U, C, C]],
  ["cruce", { segmentos: 3 }, [N, N, X, X, X, X]],
  ["mapaCalor", { items: 6, columnas: 3 }, [N, N, X, X, X, X]],
  ["radar", { items: 6, k: 5 }, [S, S, N, U, C, C]],
  ["hallazgo", {}, [F, F, F, L, L, L]],
  ["tabla", { k: 6 }, [T, T, T, T, T, C]],
  ["dona", { k: 3 }, [D, D, A, A, A, A]],
  ["lineas", { k: 5 }, [S, S, S, S, C, C]],
  ["dispersion", { categorias: 8 }, [E, N, N, N, _, _]],
  ["mapa", { k: 6 }, [N, N, N, C, C, C]],
  ["areas", { k: 6 }, [U, U, U, U, C, C]],
];

/** Filas de variante: promedio, media, baterías de pocos ítems, líneas de varias series, cobertura y tamaños de lista. */
const VARIANTES: readonly Fila[] = [
  ["promedio", {}, [F, F, L, L, L, L]],
  ["media", {}, [F, F, F, L, L, L]],
  ["bateria", { k: 5, items: 5 }, [A, U, U, U, C, C]],
  ["bateria", { k: 5, items: 4 }, [A, A, U, U, C, C]],
  ["tablaBateria", { k: 5, items: 5 }, [T, T, T, T, C, C]],
  ["lineasVarias", { series: 3 }, [N, N, N, N, _, _]],
  ["lineasVarias", { series: 5 }, [N, N, N, _, _, _]],
  ["cobertura", { k: 6 }, [N, N, C, C, C, C]],
  ["areasCobertura", { k: 6 }, [P, U, U, U, C, C]],
  ["dona", { k: 5 }, [D, D, A, A, A, A]],
  // Una dona lleva hasta 5 respuestas: con 6 va apilada.
  ["dona", { k: 6 }, [A, A, A, A, A, A]],
  ["dona", { k: 8 }, [P, U, U, U, C, C]],
  ["barras", { k: 9 }, [U, U, U, U, C, C]],
  ["barras", { k: 12 }, [C, C, C, C, C, C]],
  ["multiple", { k: 5, multiple: true }, [P, P, U, U, C, C]],
  ["cruce", { segmentos: 5 }, [N, X, X, X, X, X]],
  ["mapaCalor", { items: 6, columnas: 5 }, [X, X, X, X, X, X]],
];

/** Un caso de la matriz en foco (1136 x 464) con rótulos de grupo de 8 letras, como el prototipo. */
const enFoco = (tipo: TipoDeComparar, g: number, o: Partial<ContextoDeForma>): ContextoDeForma => ({ tipo, g, k: 1, w: 1136, h: 464, letras: Array<number>(g).fill(8), ...o });

const celdas = (filas: readonly Fila[]) => filas.flatMap(([tipo, o, esperadas]) => G.map((g, i) => ({ nombre: `${tipo} ${JSON.stringify(o)} con ${g} grupos`, c: enFoco(tipo, g, o), esperada: esperadas[i] })));

describe("matriz de formas del prototipo (sección 2.3)", () => {
  const matriz = celdas(MATRIZ);
  it("son 102 celdas", () => expect(matriz).toHaveLength(102));
  it.each(matriz)("$nombre: $esperada", ({ c, esperada }) => expect(automatica(c).forma).toBe(esperada));
});

describe("filas de variante del prototipo", () => {
  it.each(celdas(VARIANTES))("$nombre: $esperada", ({ c, esperada }) => expect(automatica(c).forma).toBe(esperada));
});

describe("causas, rótulos largos, grupos elegidos y dos gráficos (comprobaciones del prototipo)", () => {
  const c = (o: Partial<ContextoDeForma> & { tipo: TipoDeComparar }): ContextoDeForma => ({ k: 3, g: 2, w: 1136, h: 464, letras: [5, 6], ...o });

  it("rótulos de grupo largos: mapa de calor girado", () => {
    expect(automatica(c({ tipo: "barras", g: 8, k: 6, letras: Array<number>(8).fill(28) })).forma).toBe("calorGirado");
  });
  it("con más de 8 respuestas no se gira", () => {
    expect(automatica(c({ tipo: "barras", g: 8, k: 9, letras: Array<number>(8).fill(28) })).forma).toBe("calor");
  });
  it("una múltiple nunca se apila", () => {
    expect(automatica(c({ tipo: "multiple", g: 8, k: 5, multiple: true })).forma).not.toBe("apiladas");
  });
  it("causa de apilar una múltiple", () => {
    expect(causaDe("apiladas", c({ tipo: "multiple", multiple: true }))).toMatch(/no suman/);
  });
  it("causa de cuatro donas", () => {
    expect(causaDe("donas", c({ tipo: "dona", g: 4 }))).toBe("Hasta 3 grupos.");
  });
  it("causa de siete respuestas en donas", () => {
    expect(causaDe("donas", c({ tipo: "dona", k: 7 }))).toBe("Hasta 5 respuestas.");
    expect(causaDe("donas", c({ tipo: "dona", k: 6 }))).toBe("Hasta 5 respuestas.");
  });
  it("causa de barras pegadas que no caben", () => {
    expect(causaDe("pegadas", c({ tipo: "barras", k: 9, g: 4 }))).toBe("No caben las 9 respuestas con 4 grupos.");
  });
  it("causa de una batería apilada", () => {
    expect(causaDe("apiladas", c({ tipo: "bateria", k: 5, items: 8, g: 3 }))).toBe("Son 24 filas: hasta 12.");
  });
  it("una forma inadmisible vuelve a la automática", () => {
    expect(elegir(c({ tipo: "dona", g: 4 }), "donas").forma).toBe("apiladas");
  });
  it("una forma admisible se respeta", () => {
    expect(elegir(c({ tipo: "dona", g: 2 }), "apiladas").forma).toBe("apiladas");
  });
  it("una palabra que no entra en su columna: se gira", () => {
    expect(automatica(c({ tipo: "barras", g: 12, k: 5, w: 909, h: 436, letras: Array<number>(12).fill(8), palabra: 12 })).forma).toBe("calorGirado");
  });
  it("no cabe: dice la causa", () => {
    expect(automatica(c({ tipo: "barras", g: 12, k: 9, w: 548, letras: Array<number>(12).fill(8), palabra: 9, palabraOp: 10 })).causa ?? "").toMatch(/No caben los 12 grupos/);
  });

  const gr = Array.from({ length: 16 }, (_x, i) => ({ cod: String(i), base: 100 - i }));
  gr[0].base = 1;
  gr.push({ cod: "z", base: 0 });
  it("más de 12 grupos: los de mayor base, en el orden del cuestionario", () => {
    const e = gruposElegidos(gr);
    expect(e).toHaveLength(12);
    expect(e.some((x) => x.cod === "0")).toBe(false);
    expect(e[0].cod).toBe("1");
    expect(e[11].cod).toBe("12");
  });
  it("hasta 12 grupos: todos", () => {
    expect(gruposElegidos(gr.slice(0, 5))).toHaveLength(5);
  });
  it("grupos elegidos por el lector, sin los que no tienen casos", () => {
    expect(gruposElegidos(gr, ["3", "5", "z"]).map((x) => x.cod).join()).toBe("3,5");
  });
  it("dos gráficos: 2 donas, no 3", () => {
    expect(automatica(c({ tipo: "dona", k: 3, w: 548 })).forma).toBe("donas");
    expect(automatica(c({ tipo: "dona", k: 3, g: 3, w: 548 })).forma).toBe("apiladas");
  });
  it("dos gráficos: 4 grupos pasan al mapa de calor", () => {
    expect(automatica(c({ tipo: "barras", k: 5, g: 4, w: 548 })).forma).toBe("calor");
  });
  it("dos gráficos de la misma familia toman la forma del que admite menos", () => {
    // Barras de 5 respuestas caben pegadas; una múltiple de 8 con 3 grupos ya no: las dos van en puntos.
    expect(formaDeDos(c({ tipo: "barras", g: 3, k: 5 }), c({ tipo: "multiple", g: 3, k: 8, multiple: true }))).toEqual(["puntos", "puntos"]);
    // De familias distintas, cada uno la suya.
    expect(formaDeDos(c({ tipo: "dona", g: 4, k: 3 }), c({ tipo: "barras", g: 4, k: 5 }))).toEqual(["apiladas", "puntos"]);
  });
});

describe("la forma en la app (tandas 1 a 6)", () => {
  it("dibuja pegadas, apiladas, mapa de calor, donas, puntos, lista, tabla, superpuestas, cifras, paneles, puntos unidos y sustitución", () => {
    expect([...FORMAS_EN_LA_APP].sort()).toEqual(["apiladas", "calor", "calorGirado", "cifras", "donas", "emparejados", "lista", "paneles", "pegadas", "puntos", "superpuestas", "sustitucion", "tabla"]);
    expect(TANDA_DE_FORMA).toEqual({});
    expect(formaEnLaApp(enFoco("barras", 2, { k: 5 }))).toMatchObject({ forma: "pegadas", dibujo: "pegadas", respaldo: false, enLaApp: true, motivo: null });
    expect(formaEnLaApp(enFoco("escala", 5, { k: 5 }))).toMatchObject({ forma: "apiladas", dibujo: "apiladas", enLaApp: true });
    expect(formaEnLaApp(enFoco("dona", 4, { k: 3 }))).toMatchObject({ forma: "apiladas", dibujo: "apiladas", enLaApp: true });
    expect(formaEnLaApp(enFoco("barras", 8, { k: 5 }))).toMatchObject({ forma: "calor", dibujo: "calor", enLaApp: true });
    expect(formaEnLaApp(enFoco("barras", 8, { k: 6, letras: Array<number>(8).fill(28) }))).toMatchObject({ forma: "calorGirado", dibujo: "calorGirado", enLaApp: true });
  });

  it("tanda 3: puntos en barras, múltiple y ranking de 4 o 5 grupos; lista en una cifra de 5 o más", () => {
    expect(formaEnLaApp(enFoco("barras", 4, { k: 5 }))).toMatchObject({ forma: "puntos", dibujo: "puntos", respaldo: false, motivo: null, tanda: null });
    expect(formaEnLaApp(enFoco("multiple", 3, { k: 8, multiple: true }))).toMatchObject({ dibujo: "puntos", respaldo: false });
    expect(formaEnLaApp(enFoco("ranking", 2, { k: 5 }))).toMatchObject({ dibujo: "puntos", respaldo: false });
    expect(formaEnLaApp(enFoco("cifra", 5, {}))).toMatchObject({ forma: "lista", dibujo: "lista", respaldo: false });
    expect(formaEnLaApp(enFoco("promedio", 4, {}))).toMatchObject({ forma: "lista", dibujo: "lista", respaldo: false });
  });

  it("tanda 5: cifras en una cifra, un hallazgo o un promedio de pocos grupos", () => {
    expect(formaEnLaApp(enFoco("hallazgo", 2, {}))).toMatchObject({ forma: "cifras", dibujo: "cifras", respaldo: false, motivo: null });
    expect(formaEnLaApp(enFoco("cifra", 4, {}))).toMatchObject({ dibujo: "cifras" });
    expect(formaEnLaApp(enFoco("promedio", 3, {}))).toMatchObject({ dibujo: "cifras" });
  });

  it("tanda 2: una dona con 2 o 3 grupos se dibuja en donas, sin respaldo", () => {
    expect(formaEnLaApp(enFoco("dona", 2, { k: 3 }))).toMatchObject({ forma: "donas", dibujo: "donas", respaldo: false, enLaApp: true, motivo: null, tanda: null });
    expect(formaEnLaApp(enFoco("dona", 3, { k: 5 }))).toMatchObject({ forma: "donas", dibujo: "donas", respaldo: false, tanda: null });
    // Hasta 5 respuestas: con 6, barras apiladas.
    expect(formaEnLaApp(enFoco("dona", 3, { k: 6 }))).toMatchObject({ forma: "apiladas", dibujo: "apiladas" });
    // En medio ancho caben dos donas, no tres: con tres grupos, barras apiladas.
    expect(formaEnLaApp({ ...enFoco("dona", 3, { k: 3 }), w: 548 })).toMatchObject({ dibujo: "apiladas" });
    expect(TIPOS_CON_RESPALDO.has("dona")).toBe(false);
  });

  it("tanda 4: tabla en una tabla de hasta 8 grupos y en una de varias preguntas de hasta 5; el radar de 2 o 3 grupos, superpuesto", () => {
    expect(formaEnLaApp(enFoco("tabla", 2, { k: 6 }))).toMatchObject({ forma: "tabla", dibujo: "tabla", respaldo: false, motivo: null, tanda: null });
    expect(formaEnLaApp(enFoco("tabla", 8, { k: 6 }))).toMatchObject({ dibujo: "tabla" });
    expect(formaEnLaApp(enFoco("tablaBateria", 5, { k: 5, items: 5 }))).toMatchObject({ dibujo: "tabla" });
    expect(formaEnLaApp(enFoco("radar", 3, { items: 6, k: 5 }))).toMatchObject({ forma: "superpuestas", dibujo: "superpuestas", enLaApp: true });
    expect(formaEnLaApp(enFoco("bateria", 2, { k: 5, items: 5 }))).toMatchObject({ dibujo: "apiladas" });
    expect(TIPOS_CON_RESPALDO.has("tabla")).toBe(false);
  });

  it("tanda 6: líneas superpuestas y tabla de una fila de cifras; una forma sigue sin dibujarse en un tipo que la regla no se la da", () => {
    expect(esDibujadaEn("superpuestas", "radar")).toBe(true);
    expect(esDibujadaEn("superpuestas", "lineas")).toBe(true);
    expect(esDibujadaEn("superpuestas", "barras")).toBe(false);
    expect(esDibujadaEn("tabla", "fila")).toBe(true);
    expect(formaEnLaApp(enFoco("lineas", 2, { k: 5 }))).toMatchObject({ forma: "superpuestas", dibujo: "superpuestas", enLaApp: true, motivo: null, tanda: null });
    expect(formaEnLaApp(enFoco("fila", 2, { items: 4 }))).toMatchObject({ forma: "tabla", dibujo: "tabla", enLaApp: true, motivo: null, tanda: null });
  });

  it("respaldo: la regla de antes de la tanda 1, con su umbral de 4 grupos y su alto", () => {
    // k (20 g + 8) + 72 <= alto: 6 x 48 + 72 = 360 caben en 464; 6 x 68 + 72 = 480 no.
    expect(respaldoDeTanda1(enFoco("barras", 2, { k: 6 }))).toBe("pegadas");
    expect(respaldoDeTanda1(enFoco("barras", 3, { k: 6 }))).toBe("calor");
    expect(respaldoDeTanda1(enFoco("barras", 3, { k: 5 }))).toBe("pegadas");
    expect(respaldoDeTanda1(enFoco("cifra", 4, { k: 2 }))).toBe("calor");
    // Con rótulos de grupo largos el mapa de respaldo se gira, como el de la tanda 1.
    expect(respaldoDeTanda1(enFoco("barras", 8, { k: 6, letras: Array<number>(8).fill(28) }))).toBe("calorGirado");
    expect(respaldoDeTanda1(enFoco("dona", 2, { k: 6 }))).toBeNull();
  });

  it("tanda 6: paneles, puntos unidos y sustitución se dibujan, sin respaldo; lo que la regla deja sin forma dice su causa", () => {
    expect(TIPOS_CON_RESPALDO.has("mapa")).toBe(false);
    expect(formaEnLaApp(enFoco("mapa", 2, { k: 6 }))).toMatchObject({ forma: "paneles", dibujo: "paneles", respaldo: false, enLaApp: true, motivo: null, tanda: null });
    expect(formaEnLaApp(enFoco("radar", 4, { items: 6, k: 5 }))).toMatchObject({ forma: "paneles", dibujo: "paneles", enLaApp: true });
    expect(formaEnLaApp(enFoco("cruce", 4, { segmentos: 3 }))).toMatchObject({ forma: "sustitucion", dibujo: "sustitucion", enLaApp: true, motivo: null });
    expect(formaEnLaApp(enFoco("dispersion", 2, { categorias: 8 }))).toMatchObject({ forma: "emparejados", dibujo: "emparejados", enLaApp: true });
    expect(formaEnLaApp(enFoco("dispersion", 8, { categorias: 8 }))).toMatchObject({ forma: null, dibujo: null, enLaApp: false, motivo: "Hasta 6 grupos." });
    expect(formaEnLaApp(enFoco("lineasVarias", 5, { series: 5 }))).toMatchObject({ forma: null, enLaApp: false, motivo: "Hasta 4 grupos." });
  });

  it("cifras sin la cifra que se compara: pasan al respaldo; el promedio, que no lo tiene, dice por qué", () => {
    expect(conRespaldo(formaEnLaApp(enFoco("cifra", 2, { k: 5 })))).toMatchObject({ forma: "cifras", dibujo: "pegadas", respaldo: true });
    expect(conRespaldo(formaEnLaApp(enFoco("hallazgo", 8, { k: 5 })))).toMatchObject({ forma: "lista", dibujo: "calor", respaldo: true });
    expect(conRespaldo(formaEnLaApp(enFoco("promedio", 2, {})))).toMatchObject({ dibujo: null, enLaApp: false });
  });

  it("sin forma posible, la causa de la regla", () => {
    const f = formaEnLaApp({ tipo: "barras", g: 12, k: 9, w: 548, h: 464, letras: Array<number>(12).fill(8), palabra: 9, palabraOp: 10 });
    expect(f).toMatchObject({ forma: null, dibujo: null, enLaApp: false, tanda: null });
    expect(f.motivo).toBe("No caben los 12 grupos en este ancho.");
  });

  it("cada celda de la matriz: su forma si ya se dibuja; si no, su respaldo o su motivo", () => {
    let respaldos = 0;
    let sinComparar = 0;
    const todas = [...celdas(MATRIZ), ...celdas(VARIANTES)];
    for (const { c, esperada } of todas) {
      const f = formaEnLaApp(c);
      if (!f.enLaApp) sinComparar++;
      expect(f.forma).toBe(esperada);
      const propia = esperada !== null && esDibujadaEn(esperada, c.tipo);
      const conR = esperada !== null && !propia && esperada !== "sustitucion" && TIPOS_CON_RESPALDO.has(c.tipo);
      expect(f.respaldo).toBe(conR);
      expect(f.dibujo).toBe(propia ? esperada : conR ? respaldoDeTanda1(c) : null);
      expect(f.enLaApp).toBe(propia || conR);
      if (f.enLaApp) expect(f.motivo).toBeNull();
      else expect(f.motivo).toMatch(/\.$/);
      if (conR) respaldos++;
    }
    // Ninguna celda usa ya el respaldo: las donas (tanda 2) y la tabla (tanda 4) se dibujan con su forma.
    expect(respaldos).toBe(0);
    // Tanda 6: de las 204 celdas (198 y la fila de la dona con 6 respuestas) solo quedan sin comparar las 7 que la regla
    // deja sin forma (dispersión y líneas de varias series con demasiados grupos).
    expect(todas).toHaveLength(204);
    expect(sinComparar).toBe(7);
  });
});

describe("la forma pedida en Ver como (tanda 7)", () => {
  it("la pedida se dibuja si la regla la admite; si no, la automática", () => {
    expect(formaEnLaApp(enFoco("barras", 2, { k: 5 }), "puntos")).toMatchObject({ forma: "puntos", dibujo: "puntos", enLaApp: true });
    // La tabla comparada lee el mismo cruce que las barras: se dibuja también en barras, dona, escala y radar.
    expect(formaEnLaApp(enFoco("barras", 2, { k: 5 }), "tabla")).toMatchObject({ forma: "tabla", dibujo: "tabla", respaldo: false });
    expect(esDibujadaEn("tabla", "dona") && esDibujadaEn("tabla", "escala") && esDibujadaEn("tabla", "radar")).toBe(true);
    expect(esDibujadaEn("tabla", "lineas")).toBe(false);
    // Barras pegadas con 8 grupos: "Hasta 4 grupos."; se queda la automática.
    expect(formaEnLaApp(enFoco("barras", 8, { k: 5 }), "pegadas")).toMatchObject({ forma: "calor", dibujo: "calor" });
  });
});

describe("forma común de la escena", () => {
  const f = (c: ContextoDeForma) => formaEnLaApp(c);
  it("dos gráficos de la misma familia toman la misma forma; si uno necesita el mapa de calor, los dos", () => {
    // Revisión en la app: comparar por nivel educativo dejaba barras a la izquierda y mapa a la derecha.
    const mitad: Partial<ContextoDeForma> = { w: 548, h: 464 };
    const a = f(enFoco("barras", 3, { k: 3, ...mitad }));
    const b = f(enFoco("barras", 3, { k: 9, ...mitad }));
    expect([a.forma, b.forma]).toEqual(["pegadas", "calor"]);
    const comun = formaDeLaEscena([a, b]);
    expect(comun?.get("opciones")).toBe("calor");
    expect(formaEnLaApp(a.contexto, comun?.get("opciones")).forma).toBe("calor");
  });
  it("de familias distintas, cada uno la suya", () => {
    const comun = formaDeLaEscena([f(enFoco("dona", 4, { k: 3 })), f(enFoco("barras", 8, { k: 5 }))]);
    expect(comun?.size).toBe(0);
  });
  it("tres de la misma familia: la del primero que todos admiten", () => {
    const comun = formaDeLaEscena([f(enFoco("barras", 3, { k: 3 })), f(enFoco("barras", 3, { k: 9 })), f(enFoco("barras", 3, { k: 4 }))]);
    expect(comun?.get("opciones")).toBe("puntos");
  });
  it("sin gráficos comparados, ninguna", () => {
    expect(formaDeLaEscena([])).toBeNull();
  });
});
