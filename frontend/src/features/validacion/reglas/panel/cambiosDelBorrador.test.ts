// Segunda pasada de Procesamiento, V-11: cerrar tras solo elegir el tipo no pide descartar cambios.
import { describe, expect, it } from "vitest";
import { borradorInicial, reducirBorrador } from "../borradorDeRegla";
import { hayCambiosEnElBorrador } from "./cambiosDelBorrador";

const NUEVA = { inicial: null, tipo: null, pregunta: null, semilla: null };

describe("cambios del borrador al cerrar", () => {
  it("una nueva con solo el tipo elegido no tiene cambios", () => {
    const b = reducirBorrador(borradorInicial(NUEVA), { tipo: "elegir-tipo", valor: "coherencia_2v" });
    expect(hayCambiosEnElBorrador(b, NUEVA)).toBe(false);
  });

  it("cambiar de tipo sin llenar nada tampoco", () => {
    let b = reducirBorrador(borradorInicial(NUEVA), { tipo: "elegir-tipo", valor: "coherencia_2v" });
    b = reducirBorrador(b, { tipo: "elegir-tipo", valor: "rango_num" });
    expect(hayCambiosEnElBorrador(b, NUEVA)).toBe(false);
  });

  it("con el tipo de la dirección y la pregunta de Explorar, abrir y cerrar no tiene cambios", () => {
    const inicio = { inicial: null, tipo: "condiciones" as const, pregunta: "edad", semilla: null };
    expect(hayCambiosEnElBorrador(borradorInicial(inicio), inicio)).toBe(false);
  });

  it("una pregunta elegida sí es un cambio", () => {
    let b = reducirBorrador(borradorInicial(NUEVA), { tipo: "elegir-tipo", valor: "rango_num" });
    b = reducirBorrador(b, { tipo: "variables", valor: ["edad"] });
    expect(hayCambiosEnElBorrador(b, NUEVA)).toBe(true);
  });

  it("lo llenado en un tipo que se dejó con Cambiar también", () => {
    let b = reducirBorrador(borradorInicial(NUEVA), { tipo: "elegir-tipo", valor: "rango_num" });
    b = reducirBorrador(b, { tipo: "param", clave: "min", valor: "18" });
    b = reducirBorrador(b, { tipo: "elegir-tipo", valor: "no_nulo" });
    expect(hayCambiosEnElBorrador(b, NUEVA)).toBe(true);
  });
});
