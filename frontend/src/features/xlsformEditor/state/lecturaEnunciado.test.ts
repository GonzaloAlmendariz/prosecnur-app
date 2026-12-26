import { describe, expect, test } from "vitest";
import { createBlankWorkbook, rowToRecord } from "../parsing/sheetUtils";
import { conTipoDeClave, insertarLectura, leerBusqueda, leerEnunciado, pareceEnunciado } from "./lecturaEnunciado";

describe("leerEnunciado", () => {
  test.each([
    ["¿Cuántos años tiene?", "integer", "Entre 0 y 110", "edad"],
    ["¿Cuál es su número de celular?", "text", "9 dígitos que empiezan en 9", "celular"],
    ["Correo electrónico", "text", "Con formato de correo", "correo"],
    ["Número de DNI", "text", "8 dígitos", "dni"],
    ["¿Cuántos hijos tiene?", "integer", "0 o más", "hijos"],
    ["¿Cuál es su fecha de nacimiento?", "date", "", "fecha_nacimiento"],
    ["¿A qué hora salió de su casa?", "time", "", "hora_salio_casa"],
    ["Del 0 al 10, ¿qué tan probable es que nos recomiende?", "range", "De 0 a 10", "probable_recomiende"],
    ["¿Qué servicios usa? Marque todas las que correspondan", "select_multiple", "", "servicios_usa_marque"],
  ])("%s", (texto, tipo, regla, codigo) => {
    expect(leerEnunciado(texto)).toMatchObject({ tipo, regla, codigo });
  });

  test.each([
    ["¿Qué tan satisfecho está con la atención?", "satisfaccion"],
    ["¿Con qué frecuencia usa el transporte público?", "frecuencia"],
    ["¿Tiene acceso a internet en su casa?", "si_no"],
  ])("%s trae su lista del banco", (texto, banco) => {
    expect(leerEnunciado(texto)).toMatchObject({ tipo: "select_one", banco });
  });

  // Expresiones parecidas que piden otra cosa: queda en texto corto, sin regla.
  test.each([
    "¿Qué debería mejorar?",
    "¿Por qué eligió la carrera?",
    "¿Qué actividades hay para la tercera edad en su barrio?",
    "Nombre de la persona entrevistada",
  ])("%s queda en texto corto y sin regla", (texto) => {
    expect(leerEnunciado(texto)).toMatchObject({ tipo: "text", regla: "", motivo: null, celdas: {} });
  });

  test("una pregunta con alternativas no es de sí o no", () => {
    expect(leerEnunciado("¿Trabaja en el sector público o en el privado?").banco).toBeNull();
  });

  test("cita la expresión como está escrita", () => {
    expect(leerEnunciado("¿Cuántos AÑOS tiene usted?").motivo).toBe("Cuántos AÑOS tiene");
  });
});

test("el buscador distingue un enunciado del nombre de un tipo", () => {
  expect(["celular", "dni", "sí o no", "¿Qué opina?"].every(pareceEnunciado)).toBe(true);
  expect(["texto", "gps", "nota"].some(pareceEnunciado)).toBe(false);
  expect(leerBusqueda("celular").enunciado).toBe("Celular");
  expect(leerBusqueda("sí o no")).toMatchObject({ enunciado: "", banco: "si_no" });
});

describe("insertarLectura", () => {
  test("escribe texto, código, regla y mensaje, y no repite códigos", () => {
    const libro = createBlankWorkbook();
    insertarLectura(libro, 0, leerEnunciado("¿Cuál es su celular?"));
    insertarLectura(libro, 1, leerEnunciado("¿Cuál es el celular de un familiar?"));
    expect(rowToRecord(libro.survey, 0)).toMatchObject({ type: "text", name: "celular", constraint: "regex(., '^9[0-9]{8}$')" });
    expect(rowToRecord(libro.survey, 1).name).toBe("celular_2");
  });

  test("dos preguntas de sí o no comparten la lista", () => {
    const libro = createBlankWorkbook();
    insertarLectura(libro, 0, leerEnunciado("¿Tiene hijos?"));
    insertarLectura(libro, 1, leerEnunciado("¿Trabaja actualmente?"));
    expect([0, 1].map((i) => rowToRecord(libro.survey, i).type)).toEqual(["select_one si_no", "select_one si_no"]);
    expect(libro.choices.rows).toHaveLength(2);
  });

  test("elegir otro tipo quita la regla y la lista del propuesto", () => {
    expect(conTipoDeClave(leerEnunciado("¿Cuántos años tiene?"), "text")).toMatchObject({ tipo: "text", celdas: {}, regla: "" });
    expect(conTipoDeClave(leerEnunciado("¿Tiene hijos?"), "section")).toBeNull();
  });
});
