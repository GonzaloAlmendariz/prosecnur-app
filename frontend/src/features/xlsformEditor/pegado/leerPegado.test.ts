import { describe, expect, test } from "vitest";
import { leerPegado } from "./leerPegado";

const resumen = (texto: string) => leerPegado(texto).map((p) =>
  [p.clase === "pregunta" ? p.lectura.tipo : p.clase, p.lectura.enunciado, p.opciones.map((o) => `${o.codigo}=${o.etiqueta}`).join("|")].filter(Boolean).join(" / "));

describe("leerPegado", () => {
  test("cuestionario numerado con opciones en líneas sueltas", () => {
    expect(resumen(`1. ¿Cuántos años cumplidos tiene?
2. Sexo
   Hombre
   Mujer
3. ¿Qué canales usa para comunicarse?
(Marque todas las que correspondan)
   Teléfono
   Página web
   Otro
   Ninguno
4. ¿Qué tan satisfecho está con la atención?
   Muy insatisfecho
   Insatisfecho
   Satisfecho
   Muy satisfecho`)).toEqual([
      "integer / ¿Cuántos años cumplidos tiene?",
      "select_one / Sexo / 1=Hombre|2=Mujer",
      "select_multiple / ¿Qué canales usa para comunicarse? / 1=Teléfono|2=Página web|3=Otro|4=Ninguno",
      "select_one / ¿Qué tan satisfecho está con la atención? / 1=Muy insatisfecho|2=Insatisfecho|3=Satisfecho|4=Muy satisfecho",
    ]);
  });

  test("las opciones numeradas no se confunden con la pregunta siguiente", () => {
    expect(resumen(`1. Sexo
1. Hombre
2. Mujer
2. ¿Estudia actualmente?
1. Sí
2. No
99. No responde
3. ¿Por qué?`)).toEqual([
      "select_one / Sexo / 1=Hombre|2=Mujer",
      "select_one / ¿Estudia actualmente? / 1=Sí|2=No|99=No responde",
      "text / ¿Por qué?",
    ]);
  });

  test("casillas, viñetas y letras se retiran del texto", () => {
    expect(resumen("P1. ¿Tiene internet?\n( ) Sí\n( ) No\nP2. ¿En qué zona vive?\na) Urbana\nb) Rural\nP3. ¿Qué usa?\n• Celular ____\n• Laptop")).toEqual([
      "select_one / ¿Tiene internet? / 1=Sí|2=No",
      "select_one / ¿En qué zona vive? / 1=Urbana|2=Rural",
      "select_one / ¿Qué usa? / 1=Celular|2=Laptop",
    ]);
  });

  test("tabla de Word con el código en la segunda columna", () => {
    expect(resumen("1. ¿Trabaja?\nSí\t1\nNo\t2\nNo sabe\t98")).toEqual(["select_one / ¿Trabaja? / 1=Sí|2=No|98=No sabe"]);
  });

  test("secciones, y un párrafo que no es pregunta queda sin tipo", () => {
    expect(resumen(`DATOS GENERALES
1. Distrito donde vive

Le agradecemos su tiempo. La información que nos brinde es confidencial y se usará solo con fines estadísticos en este estudio.

Sección 2. Vivienda
2. ¿Cuántas personas viven en su hogar?`)).toEqual([
      "seccion / DATOS GENERALES",
      "text / Distrito donde vive",
      "sin_tipo / Le agradecemos su tiempo. La información que nos brinde es confidencial y se usará solo con fines estadísticos en este estudio.",
      "seccion / Sección 2. Vivienda",
      "integer / ¿Cuántas personas viven en su hogar?",
    ]);
  });

  test("un título en mayúsculas pegado a las opciones es una sección, salvo que todo esté en mayúsculas", () => {
    expect(resumen("1. Sexo\nHombre\nMujer\nATENCIÓN RECIBIDA\n2. ¿Volvería?")).toEqual([
      "select_one / Sexo / 1=Hombre|2=Mujer", "seccion / ATENCIÓN RECIBIDA", "select_one / ¿Volvería?",
    ]);
    expect(resumen("1. SEXO\nHOMBRE\nMUJER")).toEqual(["select_one / SEXO / 1=HOMBRE|2=MUJER"]);
  });

  test("a doble espacio las opciones siguen con su pregunta", () => {
    expect(resumen("1. Sexo\n\nHombre\n\nMujer\n\n2. ¿Tiene hijos?\n\nSí\n\nNo")).toEqual([
      "select_one / Sexo / 1=Hombre|2=Mujer", "select_one / ¿Tiene hijos? / 1=Sí|2=No",
    ]);
  });

  test("No sabe y No responde llevan los códigos de la casa", () => {
    expect(leerPegado("¿Votó?\nSí\nNo\nNo sabe\nPrefiero no responder")[0]!.opciones.map((o) => o.codigo)).toEqual(["1", "2", "98", "99"]);
  });

  test("una opción sin código no cambia los códigos escritos", () => {
    expect(leerPegado("1. ¿Qué usa?\n1. Primera\n2. Segunda\n90. No aplica\n• No sabe\n• Otra")[0]!.opciones.map((o) => o.codigo)).toEqual(["1", "2", "90", "98", "3"]);
  });

  test("un enunciado partido en dos líneas es uno", () => {
    expect(resumen("1. ¿Qué tan importante es para usted\nla calidad del servicio?\nNada\nPoco")).toEqual([
      "select_one / ¿Qué tan importante es para usted la calidad del servicio? / 1=Nada|2=Poco",
    ]);
  });

  test("un código fuera de la cuenta sigue siendo opción si es una respuesta de no respuesta", () => {
    const [p, ...resto] = leerPegado("3. ¿Tiene estudios?\n1. Sí\n2. No\n75. Prefiero no responder");
    expect(resto).toEqual([]);
    expect(p!.opciones.map((o) => o.codigo)).toEqual(["1", "2", "75"]);
  });
});
