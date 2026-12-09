import { describe, expect, test } from "vitest";
import { buildXlsformIndex } from "./buildIndex";
import { buildDiagnostics } from "./diagnostics";
import { comparacionesConCodigo } from "./codigosInexistentes";

describe("comparacionesConCodigo", () => {
  test("lee igualdad, diferencia, selected y números sin comillas", () => {
    expect(comparacionesConCodigo("${zona} = 'urbano' and ${edad} >= 18")).toEqual([{ variable: "zona", codigo: "urbano", operador: "=", numero: false }]);
    expect(comparacionesConCodigo("${zona}!=\"rural\"")).toEqual([{ variable: "zona", codigo: "rural", operador: "!=", numero: false }]);
    expect(comparacionesConCodigo("selected(${servicios}, 'agua') or ${sexo} = 1")).toEqual([
      { variable: "sexo", codigo: "1", operador: "=", numero: true },
      { variable: "servicios", codigo: "agua", operador: "selected", numero: false },
    ]);
  });

  test("no toma comparaciones entre variables ni repite el mismo par", () => {
    expect(comparacionesConCodigo("${a} = ${b}")).toEqual([]);
    expect(comparacionesConCodigo("${a} = 'x' or ${a} = 'x'")).toHaveLength(1);
    // "¿Está respondida?" no compara con un código.
    expect(comparacionesConCodigo("${a} != '' and ${b} = \"\"")).toEqual([]);
  });
});

const avisos = (wb: Parameters<typeof buildXlsformIndex>[0]) =>
  buildDiagnostics(wb, buildXlsformIndex(wb)).filter((d) => d.id.startsWith("codigo-inexistente-"));

const conFilas = (rows: string[][], choices: string[][]) => ({
  survey: { columns: ["type", "name", "label", "relevant"], rows },
  choices: { columns: ["list_name", "name", "label"], rows: choices },
  settings: { columns: ["form_title", "form_id"], rows: [["Demo", "demo"]] },
});

describe("aviso de código inexistente", () => {
  const wb = conFilas(
    [
      ["select_one zona or_other", "zona", "Zona", ""],
      ["text", "calle", "Calle", "${zona} = 'urbna'"],
      ["text", "otra", "Otra zona", "${zona} = 'other'"],
      ["text", "chacra", "Chacra", "${zona} = 'rural'"],
      ["select_one ${zona}", "dinamica", "Dinámica", ""],
      ["text", "d2", "D2", "${dinamica} = 'cualquiera'"],
      ["text", "respondida", "Respondida", "${zona} != ''"],
    ],
    [["zona", "urbano", "Urbano"], ["zona", "rural", "Rural"]],
  );

  test("avisa solo la comparación con un código que no está en la lista", () => {
    const a = avisos(wb);
    expect(a.map((d) => d.title)).toEqual(['"urbna" no es una opción de "Zona"']);
    expect(a[0]!.rowIndex).toBe(1);
    expect(a[0]!.lista).toBe("zona");
    expect(a[0]!.detail).toBe('La condición de apertura usa zona = "urbna", que no se cumple nunca: "urbna" no está en la lista zona.');
  });

  test("con != dice que se cumple siempre", () => {
    const a = avisos(conFilas([["select_one zona", "zona", "Zona", ""], ["text", "x", "X", "${zona} != 'urbna'"]], [["zona", "urbano", "U"], ["zona", "rural", "R"]]));
    expect(a[0]!.detail).toContain("que se cumple siempre");
  });

  test("un número sin comillas se compara como número y la múltiple solo por selected", () => {
    const a = avisos(conFilas(
      [
        ["select_one sexo", "sexo", "Sexo", ""],
        ["select_multiple serv", "serv", "Servicios", ""],
        ["text", "a", "A", "${sexo} = 1"],
        ["text", "b", "B", "${serv} = 'agua luz'"],
        ["text", "c", "C", "selected(${serv}, 'gas')"],
      ],
      [["sexo", "01", "Hombre"], ["sexo", "02", "Mujer"], ["serv", "agua", "Agua"], ["serv", "luz", "Luz"]],
    ));
    expect(a.map((d) => d.title)).toEqual(['"gas" no es una opción de "Servicios"']);
  });

  test("una fila con varias comparaciones ajenas da un solo aviso", () => {
    const a = avisos(conFilas(
      [["select_one acuerdo", "p1", "P1", ""], ["select_one acuerdo", "p2", "P2", ""], ["text", "por_que", "Por qué", "${p1} = '1' or ${p2} = '2'"]],
      [["acuerdo", "si", "Sí"], ["acuerdo", "no", "No"]],
    ));
    expect(a).toHaveLength(1);
    expect(a[0]!.title).toBe("2 comparaciones con códigos que no están en su lista");
  });
});

describe("la ficha lleva a la lista del aviso", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const { AvisosFicha } = await import("../canvas/ficha/AvisosFicha");
  const aviso = { id: "codigo-inexistente-1-relevant", level: "warn" as const, title: "t", detail: "d", lista: "zona" };

  test("con lista y destino muestra el enlace; sin destino no", () => {
    expect(renderToStaticMarkup(createElement(AvisosFicha, { avisos: [aviso], onIrALista: () => {} }))).toContain("Ver la lista <code>zona</code>");
    expect(renderToStaticMarkup(createElement(AvisosFicha, { avisos: [aviso] }))).not.toContain("Ver la lista");
  });
});
