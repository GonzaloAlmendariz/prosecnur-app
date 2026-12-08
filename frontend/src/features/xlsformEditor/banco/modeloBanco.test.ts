// Banco de listas. Mata: duplicar una lista que el formulario ya tiene, pisar una lista con el mismo nombre y otro
// contenido, perder el cero inicial del ubigeo, escribir el texto en una columna que el formulario no lee, una
// cascada cuyo filtro no deja ver solo las provincias del departamento elegido, y Lima Metropolitana con Callao.
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import type { FilaTerritorio } from "../../../api/catalogoUbigeo";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { filtrosDePrueba, opcionesVisiblesEnPrueba } from "../shell/simulador/opcionesFiltradas";
import { agregarListas, columnaEtiqueta, ENTRADAS_BANCO, listasDeEntrada, usarEnPregunta, type DatosBanco } from "./modeloBanco";

const T: FilaTerritorio[] = [
  { ubigeo: "010101", departamento: "Amazonas", provincia: "Chachapoyas", distrito: "Chachapoyas" },
  { ubigeo: "010201", departamento: "Amazonas", provincia: "Bagua", distrito: "Bagua" },
  { ubigeo: "070101", departamento: "Callao", provincia: "Callao", distrito: "Callao" },
  { ubigeo: "150101", departamento: "Lima", provincia: "Lima", distrito: "Lima" },
  { ubigeo: "150110", departamento: "Lima", provincia: "Lima", distrito: "Comas" },
  { ubigeo: "150201", departamento: "Lima", provincia: "Barranca", distrito: "Barranca" },
  { ubigeo: "120206", departamento: "Junin", provincia: "Concepcion", distrito: "Comas" },
];
const DATOS: DatosBanco = { territorio: T, paises: [
  { alfa3: "PER", alfa2: "PE", nombre: "Perú", region: "Américas" },
  { alfa3: "BOL", alfa2: "BO", nombre: "Bolivia", region: "Américas" },
  { alfa3: "ESP", alfa2: "ES", nombre: "España", region: "Europa" },
  { alfa3: "ATA", alfa2: "AQ", nombre: "Antártida", region: "" },
] };

const wb = (survey: string[][] = [["select_one", "p1", "¿Dónde vive?"]], choices: string[][] = []): XlsformEditorWorkbook => ({
  survey: { columns: ["type", "name", "label"], rows: survey },
  choices: { columns: ["list_name", "name", "label"], rows: choices },
  settings: { columns: [], rows: [] },
});

const filasDe = (w: XlsformEditorWorkbook, lista: string) => {
  const iL = w.choices.columns.indexOf("list_name");
  return w.choices.rows.filter((r) => r[iL] === lista);
};
const celda = (w: XlsformEditorWorkbook, fila: string[], columna: string) => fila[w.choices.columns.indexOf(columna)];

describe("listas del banco", () => {
  it("las respuestas usan los códigos de la casa y la escala de acuerdo del estándar", () => {
    expect(listasDeEntrada("si_no", DATOS)![0]!.opciones.map((o) => `${o.codigo}=${o.etiqueta}`)).toEqual(["1=Sí", "2=No"]);
    expect(listasDeEntrada("si_no_ns", DATOS)![0]!.opciones.map((o) => o.codigo)).toEqual(["1", "2", "98"]);
    expect(listasDeEntrada("acuerdo", DATOS)![0]!.opciones.map((o) => o.etiqueta)).toEqual([
      "Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo",
    ]);
  });

  it("los lugares conservan el cero inicial y cada nivel lleva su código", () => {
    expect(listasDeEntrada("departamento", DATOS)![0]!.opciones.map((o) => o.codigo)).toEqual(["01", "07", "15", "12"]);
    const prov = listasDeEntrada("provincia", DATOS)![0]!;
    expect(prov.opciones.map((o) => o.codigo)).toEqual(["0101", "0102", "0701", "1501", "1502", "1202"]);
    expect(prov.opciones[0]!.extras).toEqual({ departamento: "01" });
  });

  it("Lima tiene sus provincias y Lima Metropolitana solo los distritos de la provincia de Lima, sin Callao", () => {
    expect(listasDeEntrada("provincia_lima", DATOS)![0]!.opciones.map((o) => o.etiqueta)).toEqual(["Lima", "Barranca"]);
    expect(listasDeEntrada("distrito_lima", DATOS)![0]!.opciones.map((o) => o.codigo)).toEqual(["150101", "150110"]);
  });

  it("los distritos de todo el país llevan su provincia y departamento: un nombre se repite en dos lugares", () => {
    const d = listasDeEntrada("distrito_peru", DATOS)![0]!.opciones;
    expect(d.filter((o) => o.etiqueta.startsWith("Comas")).map((o) => o.etiqueta)).toEqual(["Comas (Lima, Lima)", "Comas (Concepcion, Junin)"]);
  });

  it("sin el catálogo todavía, un lugar no se arma; las respuestas sí", () => {
    const vacio: DatosBanco = { territorio: null, paises: null };
    for (const e of ENTRADAS_BANCO) {
      expect(listasDeEntrada(e.id, vacio) === null).toBe(e.dato !== "fijo");
    }
  });
});

describe("agregar al formulario", () => {
  it("escribe en la columna de texto que el formulario lee (español si hay varios idiomas)", () => {
    expect(columnaEtiqueta(["list_name", "name", "label::English (en)", "label::Español (es)"])).toBe("label::Español (es)");
    expect(columnaEtiqueta(["list_name", "name"])).toBe("label");
    const w: XlsformEditorWorkbook = { ...wb(), choices: { columns: ["list_name", "name", "label::English (en)", "label::Español (es)"], rows: [] } };
    const r = agregarListas(w, listasDeEntrada("si_no", DATOS)!);
    expect(r.workbook.choices.rows[0]).toEqual(["si_no", "1", "", "Sí"]);
  });

  it("una lista igual no se duplica y una con el mismo nombre y otro contenido no se pisa", () => {
    const igual = wb(undefined, [["sn", "1", "Sí"], ["sn", "2", "No"]]);
    const r1 = agregarListas(igual, listasDeEntrada("si_no", DATOS)!);
    expect(r1.listas).toEqual([{ propuesto: "si_no", nombre: "sn", reusada: true }]);
    expect(r1.workbook.choices.rows).toHaveLength(2);

    const otra = wb(undefined, [["si_no", "1", "Sí"], ["si_no", "0", "No"]]);
    const r2 = agregarListas(otra, listasDeEntrada("si_no", DATOS)!);
    expect(r2.listas).toEqual([{ propuesto: "si_no", nombre: "si_no_2", reusada: false }]);
    expect(filasDe(r2.workbook, "si_no")).toHaveLength(2);
    expect(filasDe(r2.workbook, "si_no_2").map((f) => f[1])).toEqual(["1", "2"]);
  });

  it("no toma el nombre de una lista citada en una pregunta aunque todavía no tenga opciones", () => {
    const r = agregarListas(wb([["select_one pais", "p1", "País"]]), listasDeEntrada("pais", DATOS)!);
    expect(r.listas[0]!.nombre).toBe("pais_2");
  });

  it("agregar dos veces la misma lista la reutiliza", () => {
    const una = agregarListas(wb(), listasDeEntrada("provincia", DATOS)!).workbook;
    const dos = agregarListas(una, listasDeEntrada("provincia", DATOS)!);
    expect(dos.listas[0]).toMatchObject({ nombre: "provincia", reusada: true });
    expect(dos.workbook.choices.rows).toHaveLength(una.choices.rows.length);
  });
});

describe("en una pregunta", () => {
  it("pone la lista en la pregunta y conserva su base y su or_other", () => {
    const r = usarEnPregunta(wb([["select_multiple x or_other", "p1", "?"]]), 0, "pais", DATOS)!;
    expect(r.workbook.survey.rows[0]![0]).toBe("select_multiple pais or_other");
    expect(r.insertadas).toEqual([]);
  });

  it("no hace nada en una pregunta sin lista", () => {
    expect(usarEnPregunta(wb([["text", "p1", "?"]]), 0, "si_no", DATOS)).toBeNull();
  });

  it("la cascada inserta Provincia y Distrito debajo y en Probar Lima solo deja ver sus provincias", () => {
    const base = wb([["select_multiple", "p1", "¿Dónde vive?"], ["text", "provincia", "Otra con ese código"], ["note", "fin", "Fin"]]);
    const r = usarEnPregunta(base, 0, "cascada_territorio", DATOS)!;
    const s = r.workbook.survey;
    const iF = s.columns.indexOf("choice_filter");
    expect(s.rows.map((x) => [x[0], x[1], x[2], x[iF]])).toEqual([
      ["select_one departamento", "p1", "¿Dónde vive?", ""],
      ["select_one provincia", "provincia_2", "Provincia", "departamento = ${p1}"],
      ["select_one distrito", "distrito", "Distrito", "provincia = ${provincia_2}"],
      ["text", "provincia", "Otra con ese código", ""],
      ["note", "fin", "Fin", ""],
    ]);
    expect(r.insertadas).toEqual(["provincia_2", "distrito"]);
    const lima = filasDe(r.workbook, "provincia").filter((f) => celda(r.workbook, f, "departamento") === "15");
    expect(lima.map((f) => f[1])).toEqual(["1501", "1502"]);

    const structure = parseBuilderStructure(s);
    const filtros = filtrosDePrueba(structure, r.workbook.choices);
    expect(filtros.map((f) => f.nombre)).toEqual(["provincia_2", "distrito"]);
    const visibles = opcionesVisiblesEnPrueba(filtros, r.workbook.choices, { p1: "15", provincia_2: "1501" });
    expect([...visibles.get(1)!]).toEqual(["1501", "1502"]);
    expect([...visibles.get(2)!]).toEqual(["150101", "150110"]);
  });

  it("la cascada sin código en la pregunta no se arma", () => {
    expect(usarEnPregunta(wb([["select_one", "", "?"]]), 0, "cascada_territorio", DATOS)).toBeNull();
  });
});

describe("columnas de filtro ya escritas con otra capitalización", () => {
  it("usa la columna que el formulario ya tiene y el filtro la cita igual", () => {
    const w: XlsformEditorWorkbook = {
      ...wb(),
      choices: { columns: ["list_name", "name", "label", "Departamento"], rows: [["otra", "x", "X", "a"]] },
    };
    const r = usarEnPregunta(w, 0, "cascada_territorio", DATOS)!;
    expect(r.workbook.choices.columns.filter((c) => c.toLowerCase() === "departamento")).toEqual(["Departamento"]);
    const lima = filasDe(r.workbook, "provincia").find((f) => f[1] === "1501")!;
    expect(celda(r.workbook, lima, "Departamento")).toBe("15");
    const iF = r.workbook.survey.columns.indexOf("choice_filter");
    expect(r.workbook.survey.rows[1]![iF]).toBe("Departamento = ${p1}");
  });
});

describe("cascadas nuevas del banco (B7)", () => {
  it("región y país: las regiones de M49 y los países con su región; sin región no entra", () => {
    const [reg, pais] = listasDeEntrada("cascada_paises", DATOS)!;
    expect(reg!.opciones.map((o) => `${o.codigo}=${o.etiqueta}`)).toEqual(["americas=Américas", "europa=Europa"]);
    expect(pais!.opciones.map((o) => `${o.codigo}:${o.extras?.region}`)).toEqual(["PER:americas", "BOL:americas", "ESP:europa"]);
  });

  it("en una pregunta, la región queda arriba y País debajo, filtrado por la región", () => {
    const r = usarEnPregunta(wb([["select_one", "p1", "¿De dónde es?"]]), 0, "cascada_paises", DATOS)!;
    expect(r.insertadas).toEqual(["pais"]);
    const s = parseBuilderStructure(r.workbook.survey);
    const pais = s.outline.find((n) => n.name === "pais")!;
    expect(pais.choiceFilter).toBe("region = ${p1}");
    const visibles = opcionesVisiblesEnPrueba(filtrosDePrueba(s, r.workbook.choices), r.workbook.choices, { p1: "europa" }).get(pais.rowIndex);
    expect(visibles ? [...visibles] : null).toEqual(["ESP"]);
  });

  it("provincia y distrito de Lima: solo el departamento de Lima, sin Callao", () => {
    const [prov, dist] = listasDeEntrada("cascada_lima", DATOS)!;
    expect(prov!.opciones.map((o) => o.codigo)).toEqual(["1501", "1502"]);
    expect(dist!.opciones.map((o) => `${o.codigo}:${o.extras?.provincia}`)).toEqual(["150101:1501", "150110:1501", "150201:1502"]);
    const r = usarEnPregunta(wb(), 0, "cascada_lima", DATOS)!;
    expect(r.insertadas).toEqual(["distrito"]);
  });
});

describe("hallazgo 36: escalas de opinión en el banco", () => {
  const etiquetas = (id: Parameters<typeof listasDeEntrada>[0]) => listasDeEntrada(id, DATOS)![0]!.opciones.map((o) => `${o.codigo}=${o.etiqueta}`);

  it("frecuencia, importancia, calidad y probabilidad de cinco puntos, con códigos 1 a 5", () => {
    expect(etiquetas("frecuencia")).toEqual(["1=Nunca", "2=Rara vez", "3=A veces", "4=Casi siempre", "5=Siempre"]);
    expect(etiquetas("calidad")).toEqual(["1=Muy mala", "2=Mala", "3=Regular", "4=Buena", "5=Muy buena"]);
    expect(etiquetas("importancia")).toHaveLength(5);
    expect(etiquetas("probabilidad")[2]).toBe("3=Ni probable ni improbable");
  });

  it("el acuerdo de cuatro puntos no tiene punto medio", () => {
    expect(etiquetas("acuerdo_4")).toEqual(["1=Totalmente en desacuerdo", "2=En desacuerdo", "3=De acuerdo", "4=Totalmente de acuerdo"]);
  });

  it("todas están en el banco, entre las respuestas y escalas", () => {
    const ids = ENTRADAS_BANCO.filter((e) => e.grupo === "respuestas").map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining(["frecuencia", "importancia", "calidad", "probabilidad", "acuerdo_4"]));
  });

  it("una escala igual a otra del formulario no se duplica", () => {
    const conFrecuencia = wb(undefined, [["frec", "1", "Nunca"], ["frec", "2", "Rara vez"], ["frec", "3", "A veces"], ["frec", "4", "Casi siempre"], ["frec", "5", "Siempre"]]);
    const r = agregarListas(conFrecuencia, listasDeEntrada("frecuencia", DATOS)!);
    expect(r.listas).toEqual([{ propuesto: "frecuencia", nombre: "frec", reusada: true }]);
    expect(r.workbook.choices.rows).toHaveLength(5);
  });
});
