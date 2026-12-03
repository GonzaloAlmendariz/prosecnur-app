// Modelo de la pregunta de orden con tabla de lugares, contra el caso compartido con el motor R.
import { describe, expect, test } from "vitest";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { getCell, rowToRecord } from "../parsing/sheetUtils";
import { CASO, workbookDelCaso } from "./casoCompartido.fixture";
import { wbDci } from "./rankingExpandido.fixture";
import {
  cambiarTipoConOrden,
  configDeFila,
  escribirCampoOrden,
  leerConfigOrden,
  lugares,
  nombresGenerados,
  ordenables,
  quitarOrdenTabla, migrarTextosOrden, CELDAS_ALTA_ORDEN } from "./modeloOrdenTabla";

const wb = workbookDelCaso();
const fila = (name: string) => wb.survey.rows.findIndex((r) => r[1] === name);
const codigos = (lista: string) => wb.choices.rows.filter((r) => r[0] === lista).map((r) => r[1]!);

describe("nombres que genera, iguales a los del motor", () => {
  // Mata: la ficha que promete una variable que el motor no escribe (o calla una que sí), y un orden de filas
  // distinto del que el motor exporta.
  test.each(["p2", "p9"] as const)("%s", (p) => {
    const config = configDeFila(wb.survey, fila(p))!;
    const lista = p === "p2" ? "canales" : "rasgos";
    const g = nombresGenerados(p, config, codigos(lista));
    expect(g.filas).toEqual(CASO.esperado[p].nombres);
    expect(g.analizables).toEqual(CASO.esperado[p].analizables);
    expect(g.auxiliares).toEqual(CASO.esperado[p].auxiliares);
    expect(g.lugares).toBe(CASO.esperado[p].maximo);
    expect(ordenables(config, codigos(lista))).toEqual(CASO.esperado[p].ordenables);
  });
});

describe("lectura de las columnas", () => {
  // Mata: leer como tabla de lugares una selección sin `pulso_orden`, un `rank` o una selección única, y perder el
  // trato o el máximo declarados.
  test("lee la configuración del caso", () => {
    expect(configDeFila(wb.survey, fila("p2"))).toEqual({ maximo: 3, otro: "5", otroTexto: "¿Qué otro canal?", sola: "6", texto: "Por favor, ordena los canales que marcaste, del que más usas al que menos:", trato: "tu", msgMax: "", msgSola: "", msgRepetido: "", pie: "", ayudaPapel: "" });
    expect(configDeFila(wb.survey, fila("p9"))).toMatchObject({ maximo: null, otro: "", sola: "", trato: "usted" });
    expect(configDeFila(wb.survey, fila("acepta"))).toBeNull();
    expect(leerConfigOrden({ type: "select_multiple canales" })).toBeNull();
    expect(leerConfigOrden({ type: "rank canales", pulso_orden: "tabla" })).toBeNull();
    expect(leerConfigOrden({ type: "select_one canales", pulso_orden: "tabla" })).toBeNull();
  });
  test("un máximo fuera de 1 a 10 se lee como sin tope y nunca hay más lugares que ordenables", () => {
    expect(leerConfigOrden({ type: "select_multiple x", pulso_orden: "tabla", pulso_orden_max: "12" })?.maximo).toBeNull();
    expect(lugares({ maximo: 8 }, 4)).toBe(4);
    expect(lugares({ maximo: null }, 12)).toBe(12);
    expect(nombresGenerados("q", { maximo: null, otro: "", otroTexto: "", sola: "", texto: "", trato: "tu", msgMax: "", msgSola: "", msgRepetido: "", pie: "", ayudaPapel: "" }, Array.from({ length: 12 }, (_, i) => String(i + 1))).excede).toBe(true);
  });
  test("el índice marca el nodo y no crea filas auxiliares", () => {
    // Mata: una Estructura con las filas que genera el motor; la forma compacta es una fila por pregunta.
    const idx = buildXlsformIndex(wb);
    expect(idx.structure.outline.map((n) => n.name)).toEqual(["acepta", "p2", "p9", "p10"]);
    expect(idx.structure.outline.find((n) => n.name === "p2")?.ordenTabla?.maximo).toBe(3);
    expect(idx.structure.outline.find((n) => n.name === "acepta")?.ordenTabla).toBeUndefined();
  });
});

describe("escritura", () => {
  // Mata: vaciar un campo que crea una columna vacía en el survey y una conversión que pierde la lista o deja las
  // columnas `pulso_orden*` en una pregunta que ya no ordena.
  test("vaciar una columna que no existe no la crea", () => {
    const survey = { name: "survey", columns: ["type", "name"], rows: [["select_multiple l", "q"]] };
    escribirCampoOrden(survey, 0, "maximo", "");
    expect(survey.columns).toEqual(["type", "name"]);
    escribirCampoOrden(survey, 0, "maximo", "4");
    expect(rowToRecord(survey, 0).pulso_orden_max).toBe("4");
  });

  test("pasar a Ordenar opciones conserva nombre, rótulo y lista y escribe la tabla, nunca un rank", () => {
    const survey = { name: "survey", columns: ["type", "name", "label"], rows: [["select_one canales", "q", "¿Canal?"], ["text", "t", "Texto"]] };
    expect(cambiarTipoConOrden(survey, 0, "rank")).toBe(true);
    expect(rowToRecord(survey, 0)).toMatchObject({ type: "select_multiple canales", name: "q", label: "¿Canal?", pulso_orden: "tabla" });
    expect(cambiarTipoConOrden(survey, 1, "rank")).toBe(true);
    expect(getCell(survey, 1, "type")).toBe("select_multiple lista_t");
    expect(survey.rows.some((r) => /^rank\b/.test(r[0] ?? ""))).toBe(false);
  });

  test("salir de Ordenar opciones borra sus columnas y conserva la lista si sigue con opciones", () => {
    const w = workbookDelCaso();
    const p2 = w.survey.rows.findIndex((r) => r[1] === "p2");
    const p9 = w.survey.rows.findIndex((r) => r[1] === "p9");
    expect(cambiarTipoConOrden(w.survey, p2, "select_one")).toBe(true);
    expect(getCell(w.survey, p2, "type")).toBe("select_one canales");
    expect(getCell(w.survey, p2, "pulso_orden")).toBe("");
    // p9 todavía usa las columnas: siguen en el survey.
    expect(w.survey.columns).toContain("pulso_orden");
    quitarOrdenTabla(w.survey, p9);
    expect(w.survey.columns.filter((c) => c.startsWith("pulso_orden"))).toEqual([]);
    expect(rowToRecord(w.survey, p9)).toMatchObject({ type: "select_multiple rasgos", name: "p9", label: "¿Qué rasgos valora más?" });
  });

  test("un cambio de tipo que no toca el orden se deja al cambio de siempre", () => {
    const survey = { name: "survey", columns: ["type", "name"], rows: [["select_one l", "q"]] };
    expect(cambiarTipoConOrden(survey, 0, "text")).toBe(false);
    expect(getCell(survey, 0, "type")).toBe("select_one l");
  });
});

// Decisión de Gonzalo (2026-12-03): el ranking no redacta textos por defecto ni tiene interruptor de trato. Un
// formulario anterior recibe una vez los textos de su trato; uno nuevo nace con las columnas de texto vacías.
describe("textos del analista", () => {
  const libro = (columnas: string[], fila: string[]) => ({
    survey: { name: "survey", columns: ["type", "name", "label", ...columnas], rows: [["select_multiple m", "p2", "Medios", ...fila]] },
    choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [["m", "1", "Radio"], ["m", "2", "TV"], ["m", "3", "Prensa"], ["m", "9", "Ninguno"]] },
  });

  test("un formulario anterior recibe una vez los textos de su trato", () => {
    const wb = libro(["pulso_orden", "pulso_orden_max", "pulso_orden_sola", "pulso_orden_trato"], ["tabla", "2", "9", "usted"]);
    expect(migrarTextosOrden(wb)).toBe(true);
    const c = configDeFila(wb.survey, 0)!;
    expect(c).toMatchObject({ texto: "Por favor, ordene las opciones que marcó:", msgMax: "Solo puede marcar hasta 2 opciones.", msgSola: 'Si marca "Ninguno", no marque ninguna otra.', pie: "Use cada lugar una sola vez.", trato: "tu" });
    // Una segunda vez no toca nada: ya tiene columnas de texto.
    expect(migrarTextosOrden(wb)).toBe(false);
  });

  test("la Encuesta de medios (ranking escrito fila por fila) no cambia ni una celda", () => {
    const wb = wbDci();
    const antes = JSON.stringify(wb.survey);
    expect(migrarTextosOrden(wb)).toBe(false);
    expect(JSON.stringify(wb.survey)).toBe(antes);
  });

  test("una pieza nueva nace con las columnas de texto vacías y no se migra", () => {
    for (const c of ["pulso_orden_msg_max", "pulso_orden_msg_sola", "pulso_orden_msg_repetido", "pulso_orden_pie", "pulso_orden_ayuda_papel"]) {
      expect(CELDAS_ALTA_ORDEN[c]).toBe("");
    }
    const wb = libro(["pulso_orden", "pulso_orden_msg_repetido"], ["tabla", ""]);
    expect(migrarTextosOrden(wb)).toBe(false);
    expect(configDeFila(wb.survey, 0)).toMatchObject({ texto: "", msgRepetido: "", pie: "" });
  });
});
