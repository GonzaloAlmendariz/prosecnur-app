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
    expect(huecos(crear("opcionN", C))).toEqual([]);
    expect(huecos(crear("cuentaDonde", C))).toEqual([{ ruta: ["c"], forma: "condicion" }]);
    expect(huecos(null)).toEqual([]);
  });
});

describe("crear", () => {
  it("en una fecha los extremos de está entre y el valor de la comparación arrancan como huecos", () => {
    for (const n of ["fecha_nac", "inicio"]) {
      const F = ctxR(n);
      expect(crear("entre", F), n).toEqual({ k: "entre", a: { k: "resp" }, lo: null, hi: null });
      expect(crear("cmp", F), n).toEqual({ k: "cmp", a: { k: "resp" }, op: ">", b: null });
      expect(huecos(crear("entre", F)).map((h) => h.ruta), n).toEqual([["lo"], ["hi"]]);
    }
  });

  it("en números y textos conservan las cifras de arranque", () => {
    for (const n of ["nota", "pago_agua", "afiliacion"]) {
      const X = ctxR(n);
      expect(crear("entre", X).lo, n).toEqual(num(1));
      expect(crear("entre", X).hi, n).toEqual(num(10));
      expect(crear("cmp", X).b, n).toEqual(num(0));
    }
    expect(crear("cmp", C).b).toEqual(num(0));
  });

  it("en un número el sujeto es la respuesta; en un texto, cuántos caracteres tiene la respuesta (H1)", () => {
    for (const n of ["nota", "pago_agua"]) {
      expect(crear("entre", ctxR(n)).a, n).toEqual({ k: "resp" });
      expect(crear("cmp", ctxR(n)).a, n).toEqual({ k: "resp" });
    }
    // `. >= 1 and . <= 10` en un texto da NaN y rechaza toda respuesta; `string-length(.)` es lo que se compara.
    for (const n of ["afiliacion", "nombre_m", "hora_sale"]) {
      const T = ctxR(n);
      expect(crear("entre", T), n).toEqual({ k: "entre", a: { k: "largo", a: { k: "resp" } }, lo: num(1), hi: num(10) });
      expect(crear("cmp", T), n).toEqual({ k: "cmp", a: { k: "largo", a: { k: "resp" } }, op: ">", b: num(0) });
      expect(aXlsform(crear("entre", T), T).texto, n).toBe("string-length(.) >= 1 and string-length(.) <= 10");
    }
    // Las demás piezas con sujeto siguen arrancando con la respuesta.
    expect(crear("llena", ctxR("afiliacion")).a).toEqual({ k: "resp" });
    expect(crear("formato", ctxR("afiliacion")).a).toEqual({ k: "resp" });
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
    expect(retirar(dos, ["items", 0])).toEqual({ k: "cmp", a: { k: "resp" }, op: "<=", b: num(300) });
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
