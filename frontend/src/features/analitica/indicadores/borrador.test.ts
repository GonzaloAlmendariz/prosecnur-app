import { describe, expect, it } from "vitest";

import { ApiError } from "../../../api/core";
import {
  esRevisionVieja,
  mensajeDeError,
  normalizarDistribucion,
  normalizarDocumentoDeIndicadores,
  normalizarResumenDeIndicador,
  type Indicador,
} from "../../../api/indicadores";
import { hayCambios } from "./store";
import {
  borradorDesdeIndicador,
  borradorDuplicado,
  borradorNuevo,
  coberturaDeMinimo,
  escalaEfectiva,
  faltaEnBorrador,
  minimoDeCobertura,
  numeroEscrito,
  type Borrador,
} from "./borrador";
import {
  TRAMO_SIN_FONDO,
  TRAMO_SIN_TECHO,
  agregarDimension,
  bloqueosParaBorrar,
  contenidoConBorrador,
  contenidoSinDimension,
  contenidoSinIndicador,
  esPorcentajeDirecto,
  indicadorAlDocumento,
  renombrarDimension,
} from "./borradorAlDocumento";
import { definicionDe } from "./modeloDeIndicadores";
import {
  dependientesDe,
  escalasDeLaBase,
  fuentesNumericas,
  preguntasDeVariables,
  rangoDeCodigos,
  valoresDeOpciones,
  type PreguntaDeLaBase,
} from "./preguntasDeLaBase";

// GET /api/indicadores del recetario con varios tipos (medido el 2026-12-01,
// proyecto `recetario_alto`), recortado a lo que estas pruebas leen.
const crudo = {
  ok: true,
  base: "estudiantes",
  revision: 3,
  documento: {
    dimensiones: [
      { id: "dim_comp", nombre: "Índice de competencias", sintesis: "comp" },
      { id: "dim_ded", nombre: "Dedicación" },
    ],
    indicadores: [
      {
        id: "tec", nombre: "Competencias técnicas", tipo: "puntaje", columna: "ind_tec", cobertura: 0.333333333333333,
        dimension: "dim_comp",
        migracion: { origen: "dimensiones", cobertura: "una_respuesta" },
        cifra_anterior: { valor: 69.44, n: 172, ponderado: false },
        caso: {
          nombre: "ind_tec", regla: "puntaje", rango: [0, 100], cobertura: 0.333333333333333,
          preguntas: [
            { variable: "comp_1", opciones: ["1", "2", "3", "4"], invertir: false, sin_respuesta: ["99"] },
            { variable: "comp_2", opciones: ["1", "2", "3", "4"], invertir: true, sin_respuesta: ["99"] },
          ],
        },
      },
      {
        id: "comp", nombre: "Índice de competencias", tipo: "compuesto", columna: "ind_comp", dimension: "dim_comp",
        componentes: [{ indicador: "tec", peso: 1 }],
        caso: { regla: "indice", componentes: [{ variable: "ind_tec", peso: 1 }] },
      },
      {
        id: "mision", nombre: "Conoce la misión", tipo: "porcentaje", columna: "ind_mision",
        caso: { regla: "condiciones", modo: "alguna", condiciones: [{ variable: "conoce_mision", codigos: ["1"] }] },
      },
      { id: "neta", nombre: "Satisfacción neta", tipo: "neto", columna: "satisf_general", positivos: ["4"], negativos: ["1", "2"] },
      { id: "nivel_sat", nombre: "Nivel de satisfacción", tipo: "clasificacion", columna: "satisf_general", niveles: [{ codigo: "1" }] },
      { id: "horas", nombre: "Horas de estudio", tipo: "promedio", columna: "horas_estudio", unidad: "horas", dimension: "dim_ded" },
      { id: "prom_tec", nombre: "Promedio de técnicas", tipo: "promedio", columna: "ind_tec" },
      { id: "horas_edad", nombre: "Horas por año de edad", tipo: "razon", numerador: "horas_estudio", denominador: "edad", razon: "total" },
    ],
    alias: { sub_tec: "tec" },
  },
};

const doc = normalizarDocumentoDeIndicadores(crudo);
const ind = (id: string): Indicador => {
  const x = doc.indicadores.find((i) => i.id === id);
  if (!x) throw new Error(id);
  return x;
};

const op = (code: string, label: string) => ({ code, label, count: 0 });

const preguntas: PreguntaDeLaBase[] = preguntasDeVariables([
  { name: "comp_1", tipo_xlsform: "select_one", seccion: "", included: true, label_actual: "Estados financieros", label_original: "", n_non_missing: 1, n_missing: 0,
    opciones: [op("1", "Nada"), op("2", "Poco"), op("3", "Bastante"), op("4", "Mucho"), op("99", "No sabe")] },
  { name: "comp_2", tipo_xlsform: "select_one", seccion: "", included: true, label_actual: "Tributación", label_original: "", n_non_missing: 1, n_missing: 0,
    opciones: [op("1", "Nada"), op("2", "Poco"), op("3", "Bastante"), op("4", "Mucho"), op("99", "No sabe")] },
  { name: "sexo", tipo_xlsform: "select_one", seccion: "", included: true, label_actual: "Sexo", label_original: "", n_non_missing: 1, n_missing: 0,
    opciones: [op("1", "Mujer"), op("2", "Hombre")] },
  { name: "horas_estudio", tipo_xlsform: "integer", seccion: "", included: true, label_actual: "Horas de estudio", label_original: "", n_non_missing: 1, n_missing: 0, opciones: [] },
  { name: "ind_tec", tipo_xlsform: "decimal", seccion: "", included: true, label_actual: "Competencias técnicas", label_original: "", n_non_missing: 1, n_missing: 0, opciones: [] },
  { name: "canales", tipo_xlsform: "select_multiple", seccion: "", included: true, label_actual: "Canales", label_original: "", n_non_missing: 1, n_missing: 0, opciones: [] },
  { name: "canales.1", tipo_xlsform: "dummy_select_multiple", seccion: "", included: true, label_actual: "Web", label_original: "", n_non_missing: 1, n_missing: 0, opciones: [],
    dummy_parent: "canales", dummy_option_code: "1", dummy_option_label: "Web" },
  { name: "comentario", tipo_xlsform: "text", seccion: "", included: true, label_actual: "Comentario", label_original: "", n_non_missing: 1, n_missing: 0, opciones: [] },
]);

function con(b: Borrador, cambio: Partial<Borrador>): Borrador {
  return { ...b, ...cambio };
}

describe("preguntas de la base", () => {
  it("ofrece opción única, múltiple (con las opciones de sus dummies) y numéricas; deja fuera el texto", () => {
    expect(preguntas.map((p) => `${p.variable}:${p.clase}`)).toEqual([
      "comp_1:opcion", "comp_2:opcion", "sexo:opcion", "horas_estudio:numero", "ind_tec:numero", "canales:multiple",
    ]);
    expect(preguntas.find((p) => p.variable === "canales")?.opciones).toEqual([{ codigo: "1", etiqueta: "Web" }]);
  });

  it("agrupa escalas por sus opciones y las nombra por sus extremos sustantivos", () => {
    const escalas = escalasDeLaBase(preguntas);
    expect(escalas.map((e) => [e.rotulo, e.preguntas])).toEqual([["Nada a Mucho, 4 opciones", 2], ["Mujer a Hombre, 2 opciones", 1]]);
    expect(rangoDeCodigos(escalas[0].opciones)).toEqual([1, 4]);
  });

  it("da a cada opción el valor del motor: posición llevada al rango, invertida al revés, la especial sin valor", () => {
    const ops = escalasDeLaBase(preguntas)[0].opciones;
    const redondo = (vs: (number | null)[]) => vs.map((v) => (v === null ? null : Number(v.toFixed(4))));
    expect(redondo(valoresDeOpciones(ops, [0, 100], false).map((v) => v.valor))).toEqual([0, 33.3333, 66.6667, 100, null]);
    expect(redondo(valoresDeOpciones(ops, [0, 100], true).map((v) => v.valor))).toEqual([100, 66.6667, 33.3333, 0, null]);
  });

  it("un índice no puede usar lo que depende de él: ni sus componentes ni lo que lee su columna", () => {
    expect([...dependientesDe("tec", doc.indicadores)].sort()).toEqual(["comp", "prom_tec", "tec"]);
    const fuentes = fuentesNumericas(preguntas, doc.indicadores, "tec").map((f) => f.columna);
    expect(fuentes).toContain("horas_estudio");
    expect(fuentes).not.toContain("ind_comp");
    // La columna de un indicador se ofrece como indicador, no como pregunta.
    expect(fuentes.filter((c) => c === "ind_tec")).toEqual([]);
  });
});

describe("borrador", () => {
  it("uno nuevo nace vacío, con nombre e id libres y la cobertura de la mitad", () => {
    const b = borradorNuevo("puntaje", "dim_comp", doc.indicadores);
    expect(b).toMatchObject({ id: "puntaje_1", nombre: "Puntaje nuevo", nuevo: true, preguntas: [], cobertura: 0.5, dimension: "dim_comp" });
    expect(faltaEnBorrador(b, preguntas)).toBe("Falta al menos una pregunta.");
  });

  it("lee un indicador del documento con su definición y su lectura", () => {
    const b = borradorDesdeIndicador(ind("tec"));
    expect(b.preguntas.map((p) => [p.variable, p.invertir])).toEqual([["comp_1", false], ["comp_2", true]]);
    expect(b.cobertura).toBeCloseTo(1 / 3);
    expect(b.conCaso).toBe(true);
    expect(b.fijo).toBe(false);
    // La clasificación por las opciones de una pregunta no tiene tramos que editar.
    expect(borradorDesdeIndicador(ind("nivel_sat")).fijo).toBe(true);
  });

  it("sin escala elegida, el puntaje muestra la que comparten sus preguntas; con preguntas de escalas distintas, cada una con la suya", () => {
    const b = borradorDesdeIndicador(ind("tec"));
    expect(b.escala).toBeNull();
    expect(escalaEfectiva(b, preguntas)).toBe(escalasDeLaBase(preguntas)[0].firma);
    const mezcla = con(b, { preguntas: [...b.preguntas, { variable: "sexo", invertir: false, crudo: null }] });
    expect(escalaEfectiva(mezcla, preguntas)).toBe("");
    // Elegir "Cada pregunta con su escala" se respeta aunque compartan una.
    expect(escalaEfectiva(con(b, { escala: "" }), preguntas)).toBe("");
  });

  it("una pregunta numérica que un promedio ya lee se ofrece una sola vez", () => {
    const columnas = fuentesNumericas(preguntas, doc.indicadores, "nuevo").map((f) => f.columna);
    expect(columnas.filter((c) => c === "horas_estudio")).toHaveLength(1);
  });

  it("dice lo que falta, en el orden en que se arma", () => {
    const b = borradorNuevo("porcentaje", null, doc.indicadores);
    expect(faltaEnBorrador(b, preguntas)).toBe("Falta la pregunta de una condición.");
    const conPregunta = con(b, { condiciones: [{ variable: "sexo", codigos: [], min: "", max: "" }] });
    expect(faltaEnBorrador(conPregunta, preguntas)).toBe("Falta marcar qué respuestas cumplen una condición.");
    const completo = con(b, { condiciones: [{ variable: "sexo", codigos: ["1"], min: "", max: "" }] });
    expect(faltaEnBorrador(completo, preguntas)).toBeNull();
    expect(faltaEnBorrador(con(completo, { referencia: { tipo: "meta", meta: "80", lineaBase: "80" } }), preguntas))
      .toBe("La meta no puede ser igual a la línea de base.");
    expect(faltaEnBorrador(con(completo, { referencia: { tipo: "semaforo", modo: "bandas", bajo: "80", alto: "60" } }), preguntas))
      .toBe("El corte de Alto va por encima del de Bajo.");
  });

  it("lee números con punto o coma y rechaza lo que no es número", () => {
    expect(numeroEscrito("12.5")).toBe(12.5);
    expect(numeroEscrito("12,5")).toBe(12.5);
    expect(numeroEscrito("-3")).toBe(-3);
    expect(numeroEscrito("")).toBeNull();
    expect(numeroEscrito("1.2.3")).toBeNull();
  });

  it("la cobertura mínima se cuenta como el motor: el borde incluido; la mitad sigue siendo la mitad", () => {
    expect(minimoDeCobertura(0.5, 3)).toBe(2);
    expect(minimoDeCobertura(0.5, 4)).toBe(2);
    expect(minimoDeCobertura(1 / 3, 3)).toBe(1);
    expect(coberturaDeMinimo(2, 4)).toBe(0.5);
    expect(coberturaDeMinimo(1, 4)).toBe(0.25);
    expect(coberturaDeMinimo(4, 4)).toBe(1);
  });

  it("duplicar da id y nombre nuevos y su propio valor por caso", () => {
    const b = borradorDuplicado(ind("tec"), doc.indicadores);
    expect(b).toMatchObject({ id: "puntaje_1", nombre: "Competencias técnicas, copia", nuevo: true, conCaso: false });
    const guardado = indicadorAlDocumento(b, null, doc.indicadores, preguntas);
    expect(guardado.columna).toBeUndefined();
    expect(guardado.caso).toMatchObject({ regla: "puntaje" });
  });
});

describe("del borrador al documento", () => {
  it("conserva lo que no edita (migración, cifra anterior, alias) y no reenvía el caso de los demás", () => {
    const b = con(borradorDesdeIndicador(ind("tec")), { nombre: "Técnicas" });
    const c = contenidoConBorrador(doc, b, preguntas);
    const tec = c.indicadores.find((i) => i.id === "tec");
    expect(tec).toMatchObject({ nombre: "Técnicas", columna: "ind_tec", migracion: { origen: "dimensiones" } });
    expect(tec?.cifra_anterior).toMatchObject({ valor: 69.44 });
    // Cambiar la cobertura cambia la definición: la cifra anterior se va, como hace el motor al guardar.
    const otraCobertura = indicadorAlDocumento(con(b, { cobertura: 0.5 }), ind("tec"), doc.indicadores, preguntas);
    expect(otraCobertura).toMatchObject({ cobertura: 0.5 });
    expect(otraCobertura).not.toHaveProperty("cifra_anterior");
    // Las preguntas migradas conservan su "sin respuesta".
    expect((tec?.caso as { preguntas: { sin_respuesta?: string[] }[] }).preguntas[0].sin_respuesta).toEqual(["99"]);
    expect(c.indicadores.find((i) => i.id === "comp")).not.toHaveProperty("caso");
    expect(c.alias).toEqual({ sub_tec: "tec" });
    expect(c.dimensiones.map((d) => d.id)).toEqual(["dim_comp", "dim_ded"]);
  });

  it("un porcentaje de una condición sobre una pregunta se guarda sobre la pregunta, con su \"No sabe\"; con dos, con su calculada", () => {
    const b = con(borradorNuevo("porcentaje", null, doc.indicadores), {
      condiciones: [{ variable: "sexo", codigos: ["1"], min: "", max: "" }],
      especiales: "en_base",
    });
    expect(esPorcentajeDirecto(b, preguntas)).toBe(true);
    expect(indicadorAlDocumento(b, null, doc.indicadores, preguntas)).toMatchObject({ columna: "sexo", codigos: ["1"], especiales: "en_base" });
    const dos = con(b, { condiciones: [...b.condiciones, { variable: "horas_estudio", codigos: [], min: "10", max: "" }] });
    const g = indicadorAlDocumento(dos, null, doc.indicadores, preguntas);
    expect(g).not.toHaveProperty("columna");
    expect(g.caso).toEqual({ regla: "condiciones", modo: "alguna", condiciones: [{ variable: "sexo", codigos: ["1"] }, { variable: "horas_estudio", min: 10 }] });
    // Uno que ya tiene calculada la conserva aunque vuelva a una condición.
    expect(esPorcentajeDirecto(borradorDesdeIndicador(ind("mision")), preguntas)).toBe(false);
  });

  it("una clasificación por tramos lleva sus cortes al motor con los extremos abiertos", () => {
    const b = con(borradorNuevo("clasificacion", null, doc.indicadores), {
      fuente: "horas_estudio",
      tramos: [{ codigo: "1", etiqueta: "Bajo", hasta: "10" }, { codigo: "2", etiqueta: "Medio", hasta: "16" }, { codigo: "3", etiqueta: "Alto", hasta: "" }],
    });
    expect(faltaEnBorrador(b, preguntas)).toBeNull();
    const g = indicadorAlDocumento(b, null, doc.indicadores, preguntas);
    expect(g.caso).toEqual({ regla: "nivel", fuente: "horas_estudio", tramos: [
      { codigo: "1", etiqueta: "Bajo", desde: TRAMO_SIN_FONDO, hasta: 10 },
      { codigo: "2", etiqueta: "Medio", desde: 10, hasta: 16 },
      { codigo: "3", etiqueta: "Alto", desde: 16, hasta: TRAMO_SIN_TECHO },
    ] });
    expect(g.niveles).toEqual([{ codigo: "1", etiqueta: "Bajo" }, { codigo: "2", etiqueta: "Medio" }, { codigo: "3", etiqueta: "Alto" }]);
    expect(faltaEnBorrador(con(b, { tramos: [{ codigo: "1", etiqueta: "Bajo", hasta: "16" }, { codigo: "2", etiqueta: "Medio", hasta: "10" }, { codigo: "3", etiqueta: "Alto", hasta: "" }] }), preguntas))
      .toBe("Los tramos van de menor a mayor.");
  });

  it("un índice cita sus componentes por id y los combina por su columna, con la cobertura y la lectura", () => {
    const b = con(borradorNuevo("compuesto", "dim_comp", doc.indicadores), {
      componentes: [{ indicador: "tec", peso: "3" }, { indicador: "horas", peso: "1" }],
      cobertura: 1,
      referencia: { tipo: "semaforo", modo: "bandas", bajo: "60", alto: "80" },
      sentido: "menor_mejor",
    });
    expect(indicadorAlDocumento(b, null, doc.indicadores, preguntas)).toMatchObject({
      componentes: [{ indicador: "tec", peso: 3 }, { indicador: "horas", peso: 1 }],
      caso: { regla: "indice", componentes: [{ variable: "ind_tec", peso: 3 }, { variable: "horas_estudio", peso: 1 }] },
      cobertura: 1,
      lectura: { tipo: "semaforo", modo: "bandas", cortes: [60, 80], sentido: "menor_mejor" },
    });
  });

  it("una suma prorrateada declara sus pesos; el conteo, sus condiciones; la razón total no crea calculada", () => {
    const suma = con(borradorNuevo("suma", null, doc.indicadores), { sumandos: [{ variable: "horas_estudio", peso: "2" }, { variable: "ind_tec", peso: "0.5" }], resumen: "total" });
    expect(indicadorAlDocumento(suma, null, doc.indicadores, preguntas)).toMatchObject({
      resumen: "total",
      caso: { regla: "suma", modo: "suma", fuentes: [{ variable: "horas_estudio", peso: 2 }, { variable: "ind_tec", peso: 0.5 }] },
    });
    const razon = borradorDesdeIndicador(ind("horas_edad"));
    expect(indicadorAlDocumento(razon, ind("horas_edad"), doc.indicadores, preguntas)).not.toHaveProperty("caso");
    expect(indicadorAlDocumento(con(razon, { razon: "por_caso" }), ind("horas_edad"), doc.indicadores, preguntas).caso)
      .toEqual({ regla: "razon", numerador: "horas_estudio", denominador: "edad" });
  });

  it("una definición que el constructor no arma se conserva y solo cambia la presentación", () => {
    const b = con(borradorDesdeIndicador(ind("nivel_sat")), { nombre: "Satisfacción por nivel" });
    const g = indicadorAlDocumento(b, ind("nivel_sat"), doc.indicadores, preguntas);
    expect(g).toMatchObject({ nombre: "Satisfacción por nivel", columna: "satisf_general", niveles: [{ codigo: "1" }] });
    expect(g).not.toHaveProperty("caso");
  });

  it("borrar quita el indicador y sus alias; lo impide quien lo usa", () => {
    const c = contenidoSinIndicador(doc, "tec");
    expect(c.indicadores.map((i) => i.id)).not.toContain("tec");
    expect(c.alias).toEqual({});
    const usos = { indicadores: ["comp"], dimensiones: [], calculadas: ["ind_comp"] };
    expect(bloqueosParaBorrar(ind("tec"), doc, usos, dependientesDe("tec", doc.indicadores))).toEqual([
      'lo usa el indicador "Índice de competencias"',
      'lo usa el indicador "Promedio de técnicas"',
    ]);
    expect(bloqueosParaBorrar(ind("comp"), doc, { indicadores: [], dimensiones: ["dim_comp"], calculadas: [] }, new Set(["comp"])))
      .toEqual(['es la síntesis de "Índice de competencias"']);
    expect(bloqueosParaBorrar(ind("horas_edad"), doc, { indicadores: [], dimensiones: [], calculadas: [] }, new Set(["horas_edad"]))).toEqual([]);
  });
});

describe("dimensiones (decisión 18)", () => {
  it("agregar crea una sin nombre al final; con una vacía, lleva a esa en vez de crear otra", () => {
    const r = agregarDimension(doc);
    expect(r.ya).toBe(false);
    if (r.ya) return;
    expect(r.id).toBe("dim_1");
    expect(r.contenido.dimensiones.at(-1)).toEqual({ id: "dim_1", nombre: "" });
    const conVacia = normalizarDocumentoDeIndicadores({ ...crudo, documento: { ...crudo.documento, dimensiones: r.contenido.dimensiones } });
    expect(agregarDimension(conVacia)).toEqual({ ya: true, id: "dim_1" });
  });

  it("dos dimensiones no se llaman igual, sin mirar mayúsculas ni espacios", () => {
    expect(renombrarDimension(doc, "dim_ded", "  índice de COMPETENCIAS ")).toEqual({ ok: false, motivo: "repetido", nombre: "índice de COMPETENCIAS" });
    expect(renombrarDimension(doc, "dim_ded", "")).toMatchObject({ ok: false, motivo: "vacio" });
    expect(renombrarDimension(doc, "dim_ded", "Dedicación")).toMatchObject({ ok: false, motivo: "igual" });
    const r = renombrarDimension(doc, "dim_ded", "Tiempo de estudio");
    expect(r.ok && r.contenido.dimensiones.find((d) => d.id === "dim_ded")).toEqual({ id: "dim_ded", nombre: "Tiempo de estudio" });
  });

  it("solo se quita una dimensión sin indicadores", () => {
    expect(contenidoSinDimension(doc, "dim_ded")).toBeNull();
    const r = agregarDimension(doc);
    if (r.ya) throw new Error("no debía existir");
    const conVacia = normalizarDocumentoDeIndicadores({ ...crudo, documento: { ...crudo.documento, dimensiones: r.contenido.dimensiones } });
    expect(contenidoSinDimension(conVacia, "dim_1")?.dimensiones.map((d) => d.id)).toEqual(["dim_comp", "dim_ded"]);
  });
});

describe("errores de la escritura", () => {
  it("reconoce la revisión vieja y muestra el mensaje del motor sin su código", () => {
    const e = new ApiError("E_INDICADORES_REVISION", "Los indicadores cambiaron desde que los abriste.");
    expect(esRevisionVieja(e)).toBe(true);
    expect(esRevisionVieja(new ApiError("E_INDICADORES_INVALIDO", "x"))).toBe(false);
    expect(mensajeDeError(e)).toBe("Los indicadores cambiaron desde que los abriste.");
  });
});

describe("la definición de lo que arma el constructor", () => {
  it("nombra las preguntas y los indicadores, nunca la columna, y dice los límites de cada tramo y de cada rango", () => {
    const d = normalizarDocumentoDeIndicadores({
      revision: 1,
      documento: {
        indicadores: [
          ...crudo.documento.indicadores,
          {
            id: "niveles", nombre: "Niveles de técnicas", tipo: "clasificacion", columna: "ind_niveles",
            caso: { regla: "nivel", fuente: "ind_tec", tramos: [
              { codigo: "1", etiqueta: "Bajo", desde: -1e12, hasta: 60 },
              { codigo: "2", etiqueta: "Medio", desde: 60, hasta: 80 },
              { codigo: "3", etiqueta: "Alto", desde: 80, hasta: 1e12 },
            ] },
          },
          {
            id: "o", nombre: "Biblioteca u horas", tipo: "porcentaje", columna: "ind_o",
            caso: { regla: "condiciones", modo: "alguna", condiciones: [{ variable: "horas_estudio", min: 15 }, { variable: "ind_tec", min: 60, max: 80 }] },
          },
        ],
      },
    });
    const porId = new Map(d.indicadores.map((i) => [i.id, i]));
    const etiquetas = { horas_estudio: { etiqueta: "Horas de estudio", opciones: {} } };
    expect(definicionDe(porId.get("niveles") as Indicador, porId, etiquetas)).toBe(
      'Nivel de cada caso según "Competencias técnicas": Bajo (menos de 60), Medio (de 60 a menos de 80) y Alto (80 o más). Se reporta el porcentaje en cada nivel.',
    );
    expect(definicionDe(porId.get("o") as Indicador, porId, etiquetas)).toBe(
      'Porcentaje de casos que cumple al menos una de las condiciones (Horas de estudio: 15 o más; Competencias técnicas: de 60 a 80). Base: todos los casos, sin "No sabe".',
    );
  });
});

describe("vista previa sin guardar (F2.2c)", () => {
  it("la condición de base de un porcentaje se guarda con su modo y cita a un indicador por su id", () => {
    const b = con(borradorNuevo("porcentaje", null, doc.indicadores), {
      condiciones: [{ variable: "sexo", codigos: ["1"], min: "", max: "" }],
      baseCondicion: { activa: true, modo: "alguna", condiciones: [
        { variable: "comp_1", codigos: ["3", "4"], min: "", max: "" },
        { variable: "ind_tec", codigos: [], min: "60", max: "" },
      ] },
    });
    expect(faltaEnBorrador(b, preguntas)).toBeNull();
    expect(indicadorAlDocumento(b, null, doc.indicadores, preguntas).base_condicion).toEqual({
      modo: "alguna",
      condiciones: [{ variable: "comp_1", codigos: ["3", "4"] }, { indicador: "tec", min: 60 }],
    });
    const sinBase = con(b, { baseCondicion: { ...b.baseCondicion, activa: false } });
    expect(indicadorAlDocumento(sinBase, null, doc.indicadores, preguntas)).not.toHaveProperty("base_condicion");
    const incompleta = con(b, { baseCondicion: { activa: true, modo: "todas", condiciones: [{ variable: "", codigos: [], min: "", max: "" }] } });
    expect(faltaEnBorrador(incompleta, preguntas)).toBe("Falta la pregunta de una condición de la base.");
  });

  it("al releerla, la condición que cita un indicador vuelve a su columna", () => {
    const d = normalizarDocumentoDeIndicadores({
      revision: 1,
      documento: { indicadores: [
        ...crudo.documento.indicadores,
        { id: "p", nombre: "P", tipo: "porcentaje", columna: "sexo", codigos: ["1"],
          base_condicion: { modo: "todas", condiciones: [{ indicador: "tec", min: 60 }] } },
      ] },
    });
    const p = d.indicadores.find((i) => i.id === "p") as Indicador;
    expect(borradorDesdeIndicador(p, d.indicadores).baseCondicion).toEqual({
      activa: true, modo: "todas", condiciones: [{ variable: "ind_tec", codigos: [], min: "60", max: "" }],
    });
  });

  it("el neto escribe su \"No sabe\"; la clasificación conserva el que traía", () => {
    const neto = con(borradorDesdeIndicador(ind("neta")), { especiales: "en_base" });
    expect(indicadorAlDocumento(neto, ind("neta"), doc.indicadores, preguntas).especiales).toBe("en_base");
    const conEspeciales = normalizarDocumentoDeIndicadores({
      revision: 1,
      documento: { indicadores: [{ id: "c", nombre: "C", tipo: "clasificacion", columna: "satisf", especiales: "en_base", niveles: [{ codigo: "1" }] }] },
    }).indicadores[0];
    const b = con(borradorDesdeIndicador(conEspeciales), { nombre: "C2" });
    expect(indicadorAlDocumento(b, conEspeciales, [conEspeciales], preguntas).especiales).toBe("en_base");
  });

  it("sabe si hay cambios: uno nuevo siempre, uno abierto solo si difiere de como se abrió", () => {
    const b = borradorDesdeIndicador(ind("tec"));
    const foto = JSON.stringify(b);
    expect(hayCambios(b, foto)).toBe(false);
    expect(hayCambios(con(b, { nombre: "Otro" }), foto)).toBe(true);
    expect(hayCambios(borradorNuevo("suma", null, doc.indicadores), null)).toBe(true);
    expect(hayCambios(null, null)).toBe(false);
  });

  it("lee la distribución, fuera de la base y la marca de vista previa; nunca dibuja barras de lo que no llegó", () => {
    const r = normalizarResumenDeIndicador({
      vista_previa: true,
      total: { estado: "ok", n: 40, valor: 50, excluidos: { fuera_de_base: 12 } },
      distribucion: { estado: "ok", de: "fuente", n: 40, minimo: 0, maximo: 30, ponderado: false,
        barras: [{ desde: 0, hasta: 15, n: 30, porcentaje: 75 }, { desde: 15, hasta: 30, n: 10, porcentaje: 25 }],
        terciles: [8, 14], aviso: null },
    });
    expect(r.vistaPrevia).toBe(true);
    expect(r.total.excluidos.fueraDeBase).toBe(12);
    expect(r.distribucion).toMatchObject({ estado: "ok", de: "fuente", terciles: [8, 14] });
    expect(normalizarDistribucion({ estado: "ok", barras: [] })).toEqual({ estado: "sin" });
    expect(normalizarDistribucion({ estado: "no_aplica", motivo: "No tiene distribución." })).toEqual({ estado: "no_aplica", motivo: "No tiene distribución." });
    expect(normalizarDistribucion(null)).toBeNull();
  });
});
