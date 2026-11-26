import { describe, expect, it } from "vitest";
import type { VariableDeFuente } from "../../modelo/tipos";
import { filasDeLista, filtrarOpciones, opcionesDePreguntas, siguienteElegible } from "./modeloSelector";

const v = (variable: string, etiqueta: string, raiz: string | null, tipo: VariableDeFuente["tipo"] = "unica"): VariableDeFuente => ({
  variable, etiqueta, tipo, opciones: [], sirve_como_corte: false, categorias: [], seccion: null,
  seccion_raiz: raiz ? { id: raiz, etiqueta: raiz === "g1" ? "Datos generales" : "Actitudes" } : null,
  lista: null, ordinal: null, contexto: null, bateria: 1,
});

const variables = [
  v("consent", "Si está de acuerdo con continuar, por favor confirme", null),
  v("E2_sex", "¿Cuál es su sexo?", "g1"),
  v("A1", "Las personas refugiadas suelen huir de su país debido a violencia", "g2", "escala"),
  v("A2", "Las personas refugiadas pueden hacer una contribución positiva", "g2", "escala"),
];

describe("opciones del desplegable de preguntas", () => {
  it("lleva el rótulo corto al disparador y el enunciado completo a la lista, con tipo y sección", () => {
    const o = opcionesDePreguntas(variables, { E2_sex: "Sexo" });
    const sexo = o.find((x) => x.valor === "E2_sex");
    expect(sexo).toMatchObject({ rotulo: "Sexo", enunciado: "¿Cuál es su sexo?", tipo: "unica", seccion: "Datos generales", causa: null });
    const a1 = o.find((x) => x.valor === "A1");
    expect(a1?.rotulo.length, "el rótulo del disparador es corto").toBeLessThan(a1?.enunciado?.length ?? 0);
  });

  it("dos preguntas que empiezan igual no comparten rótulo", () => {
    const o = opcionesDePreguntas(variables, {});
    expect(o.find((x) => x.valor === "A1")?.rotulo).not.toBe(o.find((x) => x.valor === "A2")?.rotulo);
  });

  it("deja al final las preguntas fuera de toda sección y marca con su causa las que no se pueden elegir", () => {
    const o = opcionesDePreguntas(variables, {}, (x) => (x === "A2" ? "Ya es el segmento del bloque." : null));
    expect(o.map((x) => x.valor)).toEqual(["E2_sex", "A1", "A2", "consent"]);
    expect(o.find((x) => x.valor === "A2")?.causa).toBe("Ya es el segmento del bloque.");
  });
});

describe("búsqueda y filas de la lista", () => {
  const o = opcionesDePreguntas(variables, {});

  it("busca sin tildes ni mayúsculas en el enunciado, la sección y el tipo", () => {
    expect(filtrarOpciones(o, "CONTRIBUCION").map((x) => x.valor)).toEqual(["A2"]);
    expect(filtrarOpciones(o, "datos generales").map((x) => x.valor)).toEqual(["E2_sex"]);
    expect(filtrarOpciones(o, "escala").map((x) => x.valor)).toEqual(["A1", "A2"]);
    expect(filtrarOpciones(o, "  ")).toHaveLength(4);
  });

  it("pone una cabecera cada vez que cambia la sección y numera solo las opciones", () => {
    const filas = filasDeLista(o);
    expect(filas.map((f) => (f.clase === "cabecera" ? `# ${f.seccion}` : f.opcion.valor))).toEqual([
      "# Datos generales", "E2_sex", "# Actitudes", "A1", "A2", "# Preguntas sin sección", "consent",
    ]);
    expect(filas.flatMap((f) => (f.clase === "opcion" ? [f.indice] : []))).toEqual([0, 1, 2, 3]);
  });

  it("una opción suelta (sin sección) no lleva cabecera", () => {
    expect(filasDeLista([{ valor: "__sin", rotulo: "Sin filtro fijo" }, ...o])[0]).toMatchObject({ clase: "opcion" });
  });

  it("el cursor salta las opciones apagadas y da la vuelta", () => {
    const conCausa = o.map((x) => (x.valor === "A1" ? { ...x, causa: "No sirve." } : x));
    expect(siguienteElegible(conCausa, 0, 1)).toBe(2);
    expect(siguienteElegible(conCausa, 2, -1)).toBe(0);
    expect(siguienteElegible(conCausa, 3, 1)).toBe(0);
    expect(siguienteElegible(conCausa, -1, 1)).toBe(0);
  });
});
