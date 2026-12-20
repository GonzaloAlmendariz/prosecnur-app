import { describe, expect, it } from "vitest";
import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import type { VariableDeFuente } from "../../modelo/tipos";
import { tiposParaPregunta } from "../../modelo/compatibles";
import { bloqueQueComparaPor, bloqueSinCompararPor, causaSinCompararPor, conEscalasConfirmadas, consultaConPregunta, idDeItem, itemNuevo, perfilDelBloque, porNombre, preguntasParaSumar, TIPO_ANTES_DEL_CRUCE } from "./modeloInspector";

const v = (variable: string, tipo: VariableDeFuente["tipo"], opciones: string[] = ["1", "2"]): VariableDeFuente => ({
  variable, etiqueta: variable, tipo, opciones: opciones.map((codigo) => ({ codigo, etiqueta: codigo })), sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1,
});
const fuente = porNombre([v("E2", "unica"), v("A1", "escala"), v("D1", "multiple"), v("edad", "numerica", [])]);

describe("modelo del inspector", () => {
  it("sumar una pregunta: las de otras opciones o de otro tipo aparecen apagadas con su causa, no desaparecen", () => {
    const sexo = { ...v("sexo", "unica"), lista: "lst_sexo" };
    const laboral = { ...v("laboral", "unica", ["1", "2", "3"]), lista: "lst_laboral" };
    const otroSexo = { ...v("sexo2", "unica"), lista: "lst_sexo" };
    const likert = { ...v("a1", "escala"), lista: "lst_acuerdo" };
    const r = preguntasParaSumar(sexo, [sexo, laboral, otroSexo, likert, v("D1", "multiple"), v("edad", "numerica", [])], ["sexo"], []);
    expect(r.variables.map((x) => x.variable)).toEqual(["laboral", "sexo2", "a1"]);
    expect(r.causa("sexo2")).toBeNull();
    expect(r.causa("laboral")).toBe("Sus opciones no son las de la primera pregunta");
    expect(r.causa("a1")).toBe("Es de otro tipo que la primera pregunta");
  });

  it("el perfil sale de la primera pregunta y del número de preguntas", () => {
    expect(perfilDelBloque(bloqueDePrueba("escala", { variables: ["A1", "A1"] }), fuente, null)).toEqual({ tipo: "escala", preguntas: 2, esTerritorial: false, conTerritorio: false });
    expect(perfilDelBloque(bloqueDePrueba("barras", { variables: ["E2"] }), fuente, { variable: "E2", nivel: "distrito", ambitos: [] })?.esTerritorial).toBe(true);
    expect(perfilDelBloque(bloqueDePrueba("barras", { variables: [] }), fuente, null)).toBeNull();
    expect(perfilDelBloque(bloqueDePrueba("barras", { variables: ["desconocida"] }), fuente, null)).toBeNull();
  });

  it("una pregunta de una opción con su lista confirmada como escala se ofrece como escala en la galería", () => {
    const likert = { ...v("p22_1", "unica", ["1", "2", "3", "4"]), lista: "lst_p22" };
    const sexo = { ...v("p5", "unica"), lista: "lst_p5" };
    const sinConfirmar = porNombre(conEscalasConfirmadas([likert, sexo], { confirmadas: [], descartadas: [] }));
    const radar = (f: Map<string, VariableDeFuente>) => tiposParaPregunta(perfilDelBloque(bloqueDePrueba("escala", { variables: ["p22_1"] }), f, null)!).find((x) => x.tipo === "radar");
    expect(radar(sinConfirmar)?.completar).toBeUndefined();
    const confirmada = porNombre(conEscalasConfirmadas([likert, sexo], { confirmadas: ["lst_p22"], descartadas: [] }));
    expect(confirmada.get("p22_1")?.tipo).toBe("escala");
    expect(confirmada.get("p5")?.tipo).toBe("unica");
    expect(radar(confirmada)?.completar).toBe(2);
  });

  it("un bloque sin pregunta toma la consulta de la que se elige", () => {
    const vacio = { ...bloqueDePrueba("ranking"), consulta: null };
    expect(consultaConPregunta(vacio, fuente.get("D1")!)).toMatchObject({ medida: "multiple", variables: ["D1"], cortes: true });
  });

  it("las cifras nuevas no repiten id y eligen la medida por tipo de pregunta", () => {
    expect(idDeItem([{ id: "i_1", medida: "conteo", variables: [], codigo: null }, { id: "i_2", medida: "conteo", variables: [], codigo: null }])).toBe("i_3");
    expect(itemNuevo([], null)).toEqual({ id: "i_1", medida: "conteo", variables: [], codigo: null });
    expect(itemNuevo([], fuente.get("E2")!)).toMatchObject({ medida: "frecuencia", codigo: "1" });
    expect(itemNuevo([], fuente.get("edad")!)).toMatchObject({ medida: "media", codigo: null });
  });
});

describe("estantes: filtro fijo y segmento con el tope de dos", async () => {
  const { filtroFijoPosible, segmentoPosible, CAUSA_PAGINA, CAUSA_PROPIA, CAUSA_TOPE_FILTROS } = await import("./modeloInspector");
  const b = bloqueDePrueba("barras", { variables: ["A1"] });
  it("no por su propia pregunta ni por la de la página", () => {
    expect(filtroFijoPosible(b, null, "A1")).toEqual({ ok: false, causa: CAUSA_PROPIA });
    expect(filtroFijoPosible(b, { variable: "E2" }, "E2")).toEqual({ ok: false, causa: CAUSA_PAGINA });
    expect(filtroFijoPosible(b, { variable: "E2" }, "M3")).toEqual({ ok: true, causa: null });
  });
  it("hasta dos preguntas entre filtros fijos y segmento; el filtro actual del bloque se reemplaza", () => {
    const cruce = bloqueDePrueba("cruce", { medida: "cruce", variables: ["A1"], cruce: "M3", filtro: { variable: "E2", codigo: "1" } });
    expect(filtroFijoPosible(cruce, null, "M5")).toEqual({ ok: true, causa: null });
    expect(filtroFijoPosible(cruce, { variable: "E2" }, "M5")).toEqual({ ok: false, causa: CAUSA_TOPE_FILTROS });
    expect(segmentoPosible(cruce, { variable: "M5" }, "E1")).toEqual({ ok: false, causa: CAUSA_TOPE_FILTROS });
  });
});

describe("Comparar por convierte el gráfico en Cruce y quitarlo lo devuelve a su tipo", () => {
  const dona = bloqueDePrueba("dona", { variables: ["E2"], filtro: { variable: "zona", codigo: "1" } }, { titulo: "Sexo" });

  it("se ofrece en un gráfico de una pregunta de una opción o de escala, y en el Cruce", () => {
    expect(causaSinCompararPor(dona, "unica")).toBeNull();
    expect(causaSinCompararPor(bloqueDePrueba("cruce", { medida: "cruce" }), "unica")).toBeNull();
    expect(causaSinCompararPor(dona, "multiple")).toBe("Solo se compara una pregunta de una opción o de escala.");
    expect(causaSinCompararPor(bloqueDePrueba("radar", { variables: ["A1", "A2"] }), "escala")).toBe("Este tipo de gráfico no compara por otra pregunta.");
    expect(causaSinCompararPor(bloqueDePrueba("fila_cifras"), null)).toBe("No aplica a una fila de cifras.");
  });

  it("al elegir la pregunta pasa a Cruce y conserva pregunta, filtro y título; recuerda de qué tipo venía", () => {
    const cruce = bloqueQueComparaPor(dona, "edad_grupo");
    expect(cruce.tipo).toBe("cruce");
    expect(cruce.consulta).toMatchObject({ medida: "cruce", variables: ["E2"], cruce: "edad_grupo", filtro: { variable: "zona", codigo: "1" } });
    expect(cruce.aspecto).toEqual({ titulo: "Sexo", [TIPO_ANTES_DEL_CRUCE]: "dona" });
  });

  it("al quitarla vuelve a su tipo con la misma pregunta, el mismo filtro y el mismo título", () => {
    const cruce = { ...dona, ...bloqueQueComparaPor(dona, "edad_grupo") };
    const vuelta = bloqueSinCompararPor(cruce);
    expect(vuelta.tipo).toBe("dona");
    expect(vuelta.consulta).toEqual(dona.consulta);
    expect(vuelta.aspecto).toEqual({ titulo: "Sexo" });
  });

  it("una pregunta de opción múltiple también compara: pasa a Cruce con barras agrupadas y vuelve a Múltiple", () => {
    const multiple = bloqueDePrueba("multiple", { medida: "multiple", variables: ["canales"] }, { titulo: "Canales" });
    expect(causaSinCompararPor(multiple, "multiple")).toBeNull();
    const cruce = { ...multiple, ...bloqueQueComparaPor(multiple, "sexo") };
    expect(cruce.tipo).toBe("cruce");
    expect(cruce.consulta).toMatchObject({ medida: "cruce", variables: ["canales"], cruce: "sexo" });
    expect(cruce.aspecto).toMatchObject({ modo_cruce: "agrupadas", [TIPO_ANTES_DEL_CRUCE]: "multiple" });
    const vuelta = bloqueSinCompararPor(cruce);
    expect(vuelta.tipo).toBe("multiple");
    expect(vuelta.consulta).toEqual(multiple.consulta);
    expect(vuelta.aspecto).toEqual({ titulo: "Canales" });
  });

  it("un Cruce que nació Cruce se queda en Cruce, sin segmento; cambiar de segmento no pierde el tipo recordado", () => {
    const nato = bloqueDePrueba("cruce", { medida: "cruce", variables: ["E2"], cruce: "zona" });
    expect(bloqueSinCompararPor(nato)).toMatchObject({ tipo: "cruce", consulta: { cruce: null, medida: "cruce" } });
    const cruce = { ...dona, ...bloqueQueComparaPor(dona, "edad_grupo") };
    expect(bloqueQueComparaPor(cruce, "zona").aspecto[TIPO_ANTES_DEL_CRUCE]).toBe("dona");
  });
});
