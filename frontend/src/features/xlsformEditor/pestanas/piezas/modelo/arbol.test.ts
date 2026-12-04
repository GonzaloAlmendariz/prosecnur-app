// Huecos, colocar y retirar: siguiente hueco elegido, reemplazo por forma y grupos que se deshacen.
import { describe, expect, it } from "vitest";
import type { Nodo } from "../tipos";
import { colocar, crear, crearPregunta, huecos, obtener, poner, retirar } from "./arbol";
import { aXlsform } from "./escritura";
import { ctxC, ctxR } from "./pruebas/contexto";

const C = ctxC();
const R = ctxR("nota");
const num = (v: number): Nodo => ({ k: "num", v });

describe("huecos", () => {
  it("en orden de lectura, con su forma", () => {
    const si = crear("si", C);
    expect(huecos(si)).toEqual([
      { ruta: ["casos", 0, "c"], forma: "condicion" },
      { ruta: ["casos", 0, "v"], forma: "valor" },
      { ruta: ["sino"], forma: "valor" },
    ]);
    expect(huecos(crear("y", R))).toEqual([
      { ruta: ["items", 0], forma: "condicion" },
      { ruta: ["items", 1], forma: "condicion" },
    ]);
    expect(huecos(crear("sumaDe", C)).map((h) => h.forma)).toEqual(["valor", "valor"]);
    expect(huecos(crear("opcionN", C))).toEqual([{ ruta: ["lugar"], forma: "valor" }]);
    expect(huecos(crear("cuentaDonde", C))).toEqual([{ ruta: ["c"], forma: "condicion" }]);
    expect(huecos(null)).toEqual([]);
  });
});

describe("crear", () => {
  // Brújula (Gonzalo, 2026-12-04): "eso está vacío hasta que yo no haga eso, no hay ni siquiera un cero".
  it("una comparación nace vacía: sin sujeto, sin operador y sin cifra, en todo tipo y en un cálculo", () => {
    for (const ctx of [R, ctxR("afiliacion"), ctxR("fecha_nac"), ctxR("pago_agua"), C]) {
      const n = ctx.actual.nombre;
      expect(crear("cmp", ctx), n).toEqual({ k: "cmp", a: null, op: undefined, b: null });
      expect(crear("entre", ctx), n).toEqual({ k: "entre", a: null, lo: null, hi: null });
      expect(huecos(crear("cmp", ctx)).map((h) => h.ruta), n).toEqual([["a"], ["b"]]);
      expect(huecos(crear("entre", ctx)).map((h) => h.ruta), n).toEqual([["a"], ["lo"], ["hi"]]);
      expect(aXlsform(crear("cmp", ctx), ctx), n).toEqual({ texto: "… … …", completa: false });
    }
  });

  it("las piezas con sujeto lo dejan como hueco para arrastrar la respuesta", () => {
    const T = ctxR("afiliacion");
    for (const k of ["llena", "formato", "esEntero", "decimales", "largo", "dias"] as const) {
      expect(crear(k, T).a, k).toBeNull();
    }
  });

  it("en opción múltiple la paleta no ofrece la respuesta: el sujeto de tiene respuesta nace puesto", () => {
    expect(crear("llena", ctxR("servicios")).a).toEqual({ k: "resp" });
  });

  it("un número nace con el campo vacío y su escritura queda incompleta, sin 0 ni NaN", () => {
    const n = crear("num", R);
    expect(n).toEqual({ k: "num" });
    expect("v" in n).toBe(true);
    expect(aXlsform(n, R)).toEqual({ texto: "…", completa: false });
  });

  it("las cantidades de opciones, los decimales y el redondeo nacen sin cifra", () => {
    const M = ctxR("servicios");
    for (const k of ["exacto", "max", "min"] as const) {
      expect(crear(k, M), k).toEqual({ k });
      expect(aXlsform(crear(k, M), M), k).toEqual({ texto: "count-selected(.) " + { exacto: "=", max: "<=", min: ">=" }[k] + " …", completa: false });
    }
    expect(crear("decimales", ctxR("pago_agua")).n).toBeUndefined();
    expect(aXlsform(crear("redondear", C), C)).toEqual({ texto: "round(…, …)", completa: false });
    const lleno = poner(crear("redondear", C), ["a"], num(2.345));
    expect(aXlsform(lleno, C).completa).toBe(false);
    expect(aXlsform(poner(lleno, ["n"], 1), C)).toEqual({ texto: "round(2.345, 1)", completa: true });
  });

  it("los valores de arranque del prototipo ya no se siembran: si está vacía, los días entre y el lugar", () => {
    expect(crear("primero", C)).toEqual({ k: "primero", a: null, b: null });
    expect(crear("dias", ctxR("fecha_nac")).b).toBeNull();
    expect(crear("opcionN", C).lugar).toBeNull();
    expect(crear("enVuelta", C).lugar).toBeNull();
  });

  it("lo que entra completo por diseño no cambia: y, o, operar dos valores, una fecha escrita como", () => {
    expect(crear("y", R)).toEqual({ k: "y", items: [null, null] });
    expect(crear("o", R)).toEqual({ k: "o", items: [null, null] });
    expect(crear("arit", C).aop).toBe("+");
    expect(crear("fechaComo", C).ff).toBe("%Y");
  });
});

describe("colocar", () => {
  it("en la raíz vacía, y deja elegido el primer hueco de la pieza nueva", () => {
    const r = colocar(null, null, crear("arit", C));
    expect(r?.siguiente).toEqual(["a"]);
    const r2 = colocar(r!.raiz, r!.siguiente, crearPregunta("peso"));
    expect(r2?.raiz).toEqual({ k: "arit", a: { k: "preg", id: "peso" }, aop: "+", b: null });
    expect(r2?.siguiente).toBeNull();
  });

  it("sin hueco elegido va al primero libre de su forma", () => {
    const si = crear("si", C);
    const r = colocar(si, null, { k: "txt", v: "a" });
    expect(r?.raiz?.casos?.[0]?.v).toEqual({ k: "txt", v: "a" });
    const r2 = colocar(r!.raiz, null, { k: "txt", v: "b" });
    expect(r2?.raiz?.sino).toEqual({ k: "txt", v: "b" });
    const r3 = colocar(r2!.raiz, null, crear("cmp", C));
    expect(r3?.siguiente).toEqual(["casos", 0, "c", "a"]);
  });

  it("una condición sobre una regla sin huecos se apila como un requisito más", () => {
    const r = colocar(crear("cmp", R), null, crear("llena", R));
    expect(r?.raiz?.k).toBe("y");
    expect(r?.raiz?.items).toHaveLength(2);
    const r2 = colocar(r!.raiz, null, crear("esEntero", R));
    expect(r2?.raiz?.items).toHaveLength(3);
  });

  it("rechaza la forma que no encaja y la ruta que no existe", () => {
    const si = crear("si", C);
    expect(colocar(si, ["casos", 0, "c"], { k: "num", v: 1 })).toBeNull();
    expect(colocar(si, ["casos", 0, "v"], crear("cmp", C))).toBeNull();
    expect(colocar(si, ["casos", 3, "v"], { k: "num", v: 1 })).toBeNull();
    expect(colocar(crear("arit", C), null, crear("cmp", C))).toBeNull();
  });

  it("una pieza puesta se reemplaza por otra de su forma", () => {
    const cmp = crear("cmp", R);
    const r = colocar(cmp, ["b"], { k: "anio" });
    expect(r?.raiz?.b).toEqual({ k: "anio" });
    expect(colocar(cmp, ["a"], crear("llena", R))).toBeNull();
  });
});

describe("retirar", () => {
  const dos: Nodo = { k: "y", items: [crear("cmp", R), { ...crear("cmp", R), op: "<=", b: num(300) }] };

  it("quitar un requisito de dos cierra el hueco y deshace el grupo", () => {
    expect(retirar(dos, ["items", 1])).toEqual(crear("cmp", R));
    expect(retirar(dos, ["items", 0])).toEqual({ k: "cmp", a: null, op: "<=", b: num(300) });
  });

  it("de tres quedan dos, en orden", () => {
    const tres: Nodo = { k: "y", items: [...dos.items!, crear("llena", R)] };
    const r = retirar(tres, ["items", 1]);
    expect(r?.items?.map((i) => i?.k)).toEqual(["cmp", "llena"]);
  });

  it("quitar el grupo deja su única condición, o nada", () => {
    expect(retirar({ k: "o", items: [crear("llena", R), null] }, [])).toEqual(crear("llena", R));
    expect(retirar(dos, [])).toBeNull();
  });

  it("dentro de otra pieza deja el hueco", () => {
    const si = poner(crear("si", C), ["sino"], { k: "num", v: 1 });
    expect(retirar(si, ["sino"])?.sino).toBeNull();
    const suma: Nodo = { k: "sumaDe", items: [num(1), num(2)] };
    expect(retirar(suma, ["items", 0])?.items).toEqual([null, num(2)]);
    expect(retirar({ k: "sumaDe", items: [num(1), num(2), num(3)] }, ["items", 0])?.items).toEqual([num(2), num(3)]);
  });

  it("no muta el árbol original", () => {
    const copia = structuredClone(dos);
    retirar(dos, ["items", 1]);
    poner(dos, ["items", 0, "op"], "=");
    expect(dos).toEqual(copia);
  });
});

describe("obtener y poner", () => {
  it("leen y escriben por ruta", () => {
    const n = poner(crear("si", C), ["casos", 0, "v"], { k: "num", v: 3 });
    expect(obtener(n, ["casos", 0, "v"])).toEqual({ k: "num", v: 3 });
    expect(obtener(n, ["casos", 0, "c"])).toBeNull();
    expect(obtener(n, ["casos", 5, "c"])).toBeUndefined();
    expect(poner(n, [], null)).toBeNull();
  });
});
