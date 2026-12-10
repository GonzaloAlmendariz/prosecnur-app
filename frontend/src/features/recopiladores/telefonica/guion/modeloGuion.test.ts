import { describe, expect, it } from "vitest";

import { camposAjenos, insertarCampo, mismoGuion, minutosDeLectura, mover, problemasDelGuion, rellenosPendientes, statusPorClase, trozosDe } from "./modeloGuion";

const CAMPOS = ["Nombre", "Operador", "Estudio"];

describe("modeloGuion", () => {
  it("parte el texto en trozos y marca el campo sin valor", () => {
    expect(trozosDe("Hola {{Nombre}}, soy {{ Operador }}.", { Nombre: "Ana" })).toEqual([
      { tipo: "texto", valor: "Hola " },
      { tipo: "campo", campo: "Nombre", valor: "Ana" },
      { tipo: "texto", valor: ", soy " },
      { tipo: "campo", campo: "Operador", valor: null },
      { tipo: "texto", valor: "." },
    ]);
  });

  it("detecta los campos que no existen", () => {
    expect(camposAjenos("{{Nombre}} {{Apellido}}", CAMPOS)).toEqual(["Apellido"]);
  });

  it("inserta el campo en el cursor con un espacio si hace falta", () => {
    expect(insertarCampo("Hola", "Nombre", 4, 4)).toEqual({ texto: "Hola {{Nombre}}", cursor: 15 });
    expect(insertarCampo("Hola X.", "Nombre", 5, 6)).toEqual({ texto: "Hola {{Nombre}}.", cursor: 15 });
  });

  it("mueve un elemento y deja la lista igual fuera de rango", () => {
    expect(mover(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(mover(["a", "b"], 0, 5)).toEqual(["a", "b"]);
  });

  it("lista lo que impide guardar, con el número del paso", () => {
    const p = problemasDelGuion({ pasos: [{ id: "a", titulo: "", texto: "Hola {{Apellido}}" }], objeciones: [{ id: "o", objecion: "X", respuesta: "" }] }, CAMPOS);
    expect(p).toEqual([
      "Falta el título del paso 1.",
      "El paso 1 usa {{Apellido}}, que no es un campo.",
      "Falta la respuesta de la objeción 1.",
    ]);
    expect(problemasDelGuion({ pasos: [], objeciones: [] }, CAMPOS)).toEqual(["El guion necesita al menos un paso."]);
  });

  it("compara borradores sin los espacios de los bordes", () => {
    const a = { pasos: [{ id: "a", titulo: "Uno ", texto: "Hola" }], objeciones: [] };
    expect(mismoGuion(a, { pasos: [{ id: "a", titulo: "Uno", texto: " Hola" }], objeciones: [] })).toBe(true);
    expect(mismoGuion(a, { pasos: [{ id: "a", titulo: "Dos", texto: "Hola" }], objeciones: [] })).toBe(false);
  });

  it("encuentra los rellenos entre corchetes del guion de partida, sin repetir y en orden", () => {
    const g = {
      pasos: [
        { id: "a", titulo: "Objetivo", texto: "Su opinión sobre [tema del estudio]. Toma unos [minutos] minutos." },
        { id: "b", titulo: "Otro [minutos]", texto: "Hola {{Nombre}}" },
      ],
      objeciones: [{ id: "o", objecion: "¿Quién llama?", respuesta: "Llamamos de parte de [institución]." }],
    };
    expect(rellenosPendientes(g)).toEqual(["[tema del estudio]", "[minutos]", "[institución]"]);
    expect(rellenosPendientes({ pasos: [{ id: "a", titulo: "x", texto: "Toma 12 minutos (más o menos)." }], objeciones: [] })).toEqual([]);
  });

  it("estima la lectura a 150 palabras por minuto", () => {
    expect(minutosDeLectura({ pasos: [{ id: "a", titulo: "x", texto: Array(300).fill("palabra").join(" ") }], objeciones: [] })).toBe(2);
  });

  it("agrupa el catálogo por clase en el orden de Monitoreo y omite las vacías", () => {
    const g = statusPorClase([
      { codigo: "5", status: "Rechazo", clase: "rechazo", definicion: "" },
      { codigo: "2", status: "Efectivo", clase: "efectiva", definicion: "" },
    ]);
    expect(g.map((x) => x.clase)).toEqual(["efectiva", "rechazo"]);
    expect(g[0].status[0].orden).toBe(2);
  });
});
