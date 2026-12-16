import { describe, expect, it } from "vitest";
import type { Grupo, PreguntaAbierta, RespuestaUnica } from "../../../api/codificacion";
import { coincidenciasConOpciones, esTextoDeOtro, madreDelOtro, tramosDeTarjetas } from "./opcionesDeLaPregunta";

function pregunta(parent: string, tipo: string, extra: Partial<PreguntaAbierta> = {}): PreguntaAbierta {
  return {
    parent,
    parent_label: parent,
    tipo,
    subtipo: tipo,
    modo_so: "",
    text_col: "",
    parent_col: parent,
    list_norm: "",
    col_efectiva: parent,
    n_respuestas: 0,
    n_unicas: 0,
    n_codificadas: 0,
    status: "pendiente",
    habilitada: true,
    preview: [],
    section: "s1",
    section_label: "Sección",
    q_order: 1,
    candidatos_texto: [],
    pareja: null,
    marcada: false,
    marcada_auto: false,
    ...extra,
  } as PreguntaAbierta;
}

function respuesta(texto: string, clave = texto.toLowerCase()): RespuestaUnica {
  return { texto, texto_normalizado: clave, variantes: 1, frecuencia: 1, uuids: [] };
}

const opcion = (codigo: string, etiqueta: string, respuestas: string[] = []): Grupo => ({ id: `ex_${codigo}`, codigo, etiqueta, respuestas, origen: "existente" });
const nuevo = (codigo: string, etiqueta: string, respuestas: string[] = []): Grupo => ({ id: `g${codigo}`, codigo, etiqueta, respuestas, origen: "nuevo" });

describe("esTextoDeOtro", () => {
  it("reconoce el Otro por el nombre de la columna, también el _other de Kobo", () => {
    expect(esTextoDeOtro(pregunta("Where_spent_cash_details_other", "text"))).toBe(true);
    expect(esTextoDeOtro(pregunta("canales_otro", "text"))).toBe(true);
    expect(esTextoDeOtro(pregunta("p8_especifique", "text"))).toBe(true);
  });
  it("reconoce el Otro por su rótulo", () => {
    expect(esTextoDeOtro(pregunta("p12b", "text", { parent_label: "Otro, por favor especificar" }))).toBe(true);
  });
  it("una abierta de opinión no es un Otro", () => {
    expect(esTextoDeOtro(pregunta("comentario", "text", { parent_label: "¿Qué cambiaría de la carrera?" }))).toBe(false);
    expect(esTextoDeOtro(pregunta("canales_otro", "select_one"))).toBe(false);
  });
});

describe("madreDelOtro", () => {
  const canales = pregunta("canales", "select_multiple", { q_order: 5, candidatos_texto: [{ col: "canales_otro", parent_detectado: "canales", confianza: 1 }] });
  const sexo = pregunta("sexo", "select_one", { q_order: 1 });
  const texto = pregunta("canales_otro", "text", { q_order: 6, parent_label: "Otro canal, especifique" });

  it("propone la cerrada que el motor sugiere por el nombre", () => {
    const m = madreDelOtro(texto, [sexo, canales, texto]);
    expect(m?.sugerida?.parent).toBe("canales");
    expect(m?.opciones.map((p) => p.parent)).toEqual(["canales", "sexo"]);
  });

  it("sin propuesta del motor, un texto rotulado como Otro va con la cerrada de justo antes", () => {
    const suelta = pregunta("lugar", "select_one", { q_order: 3 });
    const otro = pregunta("p4", "text", { q_order: 4, parent_label: "Otro, por favor especificar" });
    expect(madreDelOtro(otro, [sexo, suelta, otro])?.sugerida?.parent).toBe("lugar");
  });

  it("no ofrece nada para una abierta que nadie propone ni para un texto ya unido", () => {
    const comentario = pregunta("comentario", "text", { q_order: 9, parent_label: "¿Qué cambiaría?" });
    expect(madreDelOtro(comentario, [sexo, comentario])).toBeNull();
    const unida = pregunta("canales", "select_multiple", { text_col: "canales_otro", pareja: { child_col: "canales_otro", modo_so: "", dummy_col: "" } });
    expect(madreDelOtro(texto, [unida, texto])).toBeNull();
  });

  it("una abierta no es el Otro de la cerrada vecina solo por compartir sección", () => {
    // Demo del 16-12: "¿Qué cambiaría de la carrera?" salía como el "Otro" de Canales, que tiene opción "Otro".
    const conOtro = pregunta("canales", "select_multiple", {
      q_order: 5,
      opciones_sm: [{ codigo: "1", label: "Redes sociales" }, { codigo: "7", label: "Otro", es_otros_por_rotulo: true }],
      candidatos_texto: [{ col: "canales_otro", parent_detectado: "canales", confianza: 1 }],
    } as Partial<PreguntaAbierta>);
    const comentario = pregunta("comentario", "text", { q_order: 9, parent_label: "¿Qué cambiaría de la carrera?" });
    expect(madreDelOtro(comentario, [sexo, conOtro, comentario])).toBeNull();
    // El texto del "Otro" sigue encontrando su pregunta.
    expect(madreDelOtro(texto, [sexo, conOtro, texto])?.sugerida?.parent).toBe("canales");
  });
});

describe("coincidenciasConOpciones", () => {
  const grupos = [opcion("1", "Redes sociales"), opcion("2", "Página web de la Facultad"), opcion("7", "Otro"), nuevo("8", "Compañeros")];

  it("propone la opción que la respuesta dice o contiene, sin tildes ni mayúsculas", () => {
    const m = coincidenciasConOpciones([respuesta("REDES SOCIALES"), respuesta("por las redes sociales"), respuesta("pagina web de la facultad")], grupos);
    expect(m.get("redes sociales")?.codigo).toBe("1");
    expect(m.get("por las redes sociales")?.codigo).toBe("1");
    expect(m.get("pagina web de la facultad")?.codigo).toBe("2");
  });

  it("no propone la opción Otro, ni lo que ya tiene código, ni lo que no coincide", () => {
    const conCodigo = [...grupos.slice(0, 3), nuevo("8", "Compañeros", ["redes sociales"])];
    const m = coincidenciasConOpciones([respuesta("otro"), respuesta("Redes sociales"), respuesta("un afiche")], conCodigo);
    expect(m.size).toBe(0);
  });

  it("una respuesta que calza con dos opciones no se decide sola", () => {
    const dos = [opcion("1", "Radio"), opcion("2", "Televisión")];
    expect(coincidenciasConOpciones([respuesta("radio y televisión")], dos).size).toBe(0);
  });
});

describe("tramosDeTarjetas", () => {
  it("parte en opciones y nuevos donde cambia la clase", () => {
    expect([...tramosDeTarjetas([opcion("1", "a"), opcion("2", "b"), nuevo("3", "c")])]).toEqual([[0, "opciones"], [2, "nuevos"]]);
  });
  it("una abierta sin opciones no tiene tramos", () => {
    expect(tramosDeTarjetas([nuevo("1", "a")]).size).toBe(0);
  });
});
