// Una repetición que recorre un listado anterior: todas sus filas o solo las que cumplen algo, y los datos de cada
// fila en cada vuelta. Mata: la cuenta que cuenta otra cosa, el filtro que se pierde al volver a leer, y el dato que
// lee la vuelta de la repetición en lugar de la fila del listado.
import { describe, expect, it } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { getCell } from "../../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../../types";
import { calcularValores } from "../../shell/simulador/calculosPrueba";
import { claveInstancia, contextoDePrueba } from "../../shell/simulador/repeticionesPrueba";
import { crearDatoDeVuelta, datosDeVuelta, escribirListado, leerListado, listadosPosibles } from "./modeloListado";

const nuevo = (): XlsformEditorWorkbook => ({
  survey: {
    name: "survey",
    columns: ["type", "name", "label", "calculation", "repeat_count"],
    rows: [
      ["integer", "n", "¿Cuántos viven en el hogar?", "", ""],
      ["begin_repeat", "miembros", "Miembro", "", "${n}"],
      ["text", "nombre", "Nombre", "", ""],
      ["integer", "edad", "Edad", "", ""],
      ["end_repeat", "miembros", "", "", ""],
      ["begin_repeat", "adultos", "Adulto", "", ""],
      ["text", "ocupacion", "Ocupación", "", ""],
      ["end_repeat", "adultos", "", "", ""],
    ],
  },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
  settings: { name: "settings", columns: [], rows: [] },
});
const estructura = (wb: XlsformEditorWorkbook) => parseBuilderStructure(wb.survey);
const fila = (wb: XlsformEditorWorkbook, nombre: string) => wb.survey.rows.findIndex((r) => r[1] === nombre && r[0] !== "end_repeat");

describe("repetición por cada fila de un listado", () => {
  it("ofrece como listado las repeticiones anteriores", () => {
    const wb = nuevo();
    expect(listadosPosibles(estructura(wb), fila(wb, "adultos")).map((m) => m.name)).toEqual(["miembros"]);
  });

  it("todas las filas: count del listado, y el dato de cada vuelta lee la misma fila", () => {
    const wb = nuevo();
    escribirListado(wb, estructura(wb), fila(wb, "adultos"), "adultos", "miembros", null);
    expect(getCell(wb.survey, fila(wb, "adultos"), "repeat_count")).toBe("count(${miembros})");
    expect(leerListado("count(${miembros})", estructura(wb))).toEqual({ listado: "miembros", filtro: null });
    const dato = crearDatoDeVuelta(wb, fila(wb, "adultos"), "adultos", "miembros", "nombre");
    expect(getCell(wb.survey, fila(wb, dato), "calculation")).toBe("indexed-repeat(${nombre}, ${miembros}, position(..))");
    expect(datosDeVuelta(estructura(wb), fila(wb, "adultos"), "miembros")).toEqual([{ name: "adultos_nombre", pregunta: "nombre" }]);
  });

  it("solo las filas que cumplen: se vuelve a leer, y Probar da una vuelta por cada una con su nombre", () => {
    const wb = nuevo();
    crearDatoDeVuelta(wb, fila(wb, "adultos"), "adultos", "miembros", "nombre");
    escribirListado(wb, estructura(wb), fila(wb, "adultos"), "adultos", "miembros", { pregunta: "edad", op: ">=", valor: "18" });
    const raw = getCell(wb.survey, fila(wb, "adultos"), "repeat_count");
    expect(raw).toBe("count-selected(${adultos_filas})");
    const s = estructura(wb);
    expect(leerListado(raw, s)).toMatchObject({ listado: "miembros", filtro: { pregunta: "edad", op: ">=", valor: "18" } });
    expect(getCell(wb.survey, fila(wb, "adultos_nombre"), "calculation")).toBe("indexed-repeat(${nombre}, ${miembros}, ${adultos_n_fila})");

    const respuestas = {
      n: "3",
      [claveInstancia("nombre", 1)]: "Ana", [claveInstancia("edad", 1)]: "40",
      [claveInstancia("nombre", 2)]: "Luis", [claveInstancia("edad", 2)]: "12",
      [claveInstancia("nombre", 3)]: "Rosa", [claveInstancia("edad", 3)]: "19",
    };
    const ctx = contextoDePrueba(s, respuestas, 1, () => undefined, {}, calcularValores);
    expect(ctx.instancias.get("adultos")).toBe(2);
    expect([ctx.valores[claveInstancia("adultos_nombre", 1)], ctx.valores[claveInstancia("adultos_nombre", 2)]]).toEqual(["Ana", "Rosa"]);
  });

  it("cambiar la condición reescribe los mismos cálculos sin duplicarlos", () => {
    const wb = nuevo();
    escribirListado(wb, estructura(wb), fila(wb, "adultos"), "adultos", "miembros", { pregunta: "edad", op: ">=", valor: "18" });
    const filas = wb.survey.rows.length;
    escribirListado(wb, estructura(wb), fila(wb, "adultos"), "adultos", "miembros", { pregunta: "nombre", op: "=", valor: "Ana María" });
    expect(wb.survey.rows.length).toBe(filas);
    expect(getCell(wb.survey, fila(wb, "adultos_fila"), "calculation")).toBe("if(${nombre} = 'Ana María', position(..), '')");
    expect(leerListado(getCell(wb.survey, fila(wb, "adultos"), "repeat_count"), estructura(wb))?.filtro?.valor).toBe("Ana María");
  });
});
