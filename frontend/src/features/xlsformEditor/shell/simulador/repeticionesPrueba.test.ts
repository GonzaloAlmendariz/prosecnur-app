// Repeticiones en Probar. Mata: la repetición que no se multiplica por su repeat_count, position(..) sin la instancia,
// la etiqueta de la opción que no se lee (jr:choice-name), un sum que no suma las instancias y un indexed-repeat que no
// lee la fila pedida, y un max o min que no mira las instancias.
import { describe, expect, it } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { calcularValores } from "./calculosPrueba";
import { claveInstancia, contextoDePrueba } from "./repeticionesPrueba";

const survey = {
  columns: ["type", "name", "label", "calculation", "repeat_count"],
  rows: [
    ["select_multiple servicios", "services", "Servicios recibidos", "", ""],
    ["begin_repeat", "rep_servicios", "Servicio", "", "count-selected(${services})"],
    ["calculate", "current_code", "", "selected-at(${services}, position(..)-1)", ""],
    ["calculate", "current_label", "", "jr:choice-name(${current_code}, '${services}')", ""],
    ["integer", "veces", "¿Cuántas veces usó ${current_label}?", "", ""],
    ["end_repeat", "rep_servicios", "", "", ""],
    ["calculate", "total_veces", "", "sum(${veces})", ""],
    ["calculate", "veces_segundo", "", "indexed-repeat(${veces}, ${rep_servicios}, 2)", ""],
    ["calculate", "n_servicios", "", "count(${rep_servicios})", ""],
    ["calculate", "max_veces", "", "max(${veces})", ""],
    ["calculate", "min_veces", "", "min(${veces})", ""],
    ["calculate", "prom_veces", "", "sum(${veces}) div count(${rep_servicios})", ""],
  ],
};
const etiquetas: Record<string, string> = { salud: "Atención de salud", legal: "Orientación legal", cash: "Efectivo" };
const etiquetaDeOpcion = (pregunta: string, valor: string) => (pregunta === "services" ? etiquetas[valor] : undefined);
const estructura = parseBuilderStructure(survey);

describe("repeticiones en Probar", () => {
  it("una instancia por servicio marcado, cada una con su código y su etiqueta", () => {
    const ctx = contextoDePrueba(estructura, { services: ["salud", "cash"] }, 1, etiquetaDeOpcion, {}, calcularValores);
    expect(ctx.instancias.get("rep_servicios")).toBe(2);
    expect(ctx.valores[claveInstancia("current_code", 1)]).toBe("salud");
    expect(ctx.valores[claveInstancia("current_code", 2)]).toBe("cash");
    expect(ctx.valores[claveInstancia("current_label", 2)]).toBe("Efectivo");
    expect(ctx.valores.n_servicios).toBe("2");
  });

  it("sum e indexed-repeat leen las respuestas de cada instancia", () => {
    const respuestas = { services: ["salud", "legal", "cash"], [claveInstancia("veces", 1)]: "2", [claveInstancia("veces", 2)]: "5" };
    const ctx = contextoDePrueba(estructura, respuestas, 1, etiquetaDeOpcion, {}, calcularValores);
    expect(ctx.instancias.get("rep_servicios")).toBe(3);
    expect(ctx.valores.total_veces).toBe("7");
    expect(ctx.valores.veces_segundo).toBe("5");
  });

  it("max, min y el promedio miran las instancias con número", () => {
    const respuestas = { services: ["salud", "legal"], [claveInstancia("veces", 1)]: "2", [claveInstancia("veces", 2)]: "6" };
    const ctx = contextoDePrueba(estructura, respuestas, 1, etiquetaDeOpcion, {}, calcularValores);
    expect(ctx.valores.max_veces).toBe("6");
    expect(ctx.valores.min_veces).toBe("2");
    expect(ctx.valores.prom_veces).toBe("4");
  });

  it("sin servicios marcados la repetición no tiene instancias", () => {
    const ctx = contextoDePrueba(estructura, {}, 1, etiquetaDeOpcion, {}, calcularValores);
    expect(ctx.instancias.get("rep_servicios")).toBe(0);
  });

  it("sin repeat_count, las instancias son las que se agregan (al menos una)", () => {
    const libre = parseBuilderStructure({
      columns: ["type", "name", "label"],
      rows: [["begin_repeat", "miembros", "Miembro"], ["text", "nombre", "Nombre"], ["end_repeat", "miembros", ""]],
    });
    const id = [...libre.sections.values()].find((s) => s.kind === "repeat")!.id;
    expect(contextoDePrueba(libre, {}, 1, etiquetaDeOpcion, {}, calcularValores).instancias.get("miembros")).toBe(1);
    expect(contextoDePrueba(libre, {}, 1, etiquetaDeOpcion, { [id]: 3 }, calcularValores).instancias.get("miembros")).toBe(3);
  });

  it("una repetición cuyo número sale de un conteo con condición tiene esas vueltas", () => {
    const hogar = parseBuilderStructure({
      columns: ["type", "name", "label", "calculation", "repeat_count"],
      rows: [
        ["integer", "n", "Miembros", "", ""],
        ["begin_group", "Part1", "Parte 1", "", ""],
        ["begin_repeat", "miembros", "Miembro", "", "${n}"],
        ["integer", "edad", "Edad", "", ""],
        ["end_repeat", "miembros", "", "", ""],
        ["end_group", "Part1", "", "", ""],
        ["calculate", "n_adultos", "", "count(/data/Part1/miembros[edad >= 18])", ""],
        ["calculate", "edad_adulto", "", "/data/Part1/miembros[edad >= 18]/edad", ""],
        ["begin_repeat", "adultos", "Adulto", "", "${n_adultos}"],
        ["text", "ocupacion", "Ocupación", "", ""],
        ["end_repeat", "adultos", "", "", ""],
      ],
    });
    const respuestas = { n: "3", [claveInstancia("edad", 1)]: "40", [claveInstancia("edad", 2)]: "12", [claveInstancia("edad", 3)]: "19" };
    const ctx = contextoDePrueba(hogar, respuestas, 1, etiquetaDeOpcion, {}, calcularValores);
    expect(ctx.valores.n_adultos).toBe("2");
    expect(ctx.valores.edad_adulto).toBe("40");
    expect(ctx.instancias.get("adultos")).toBe(2);
  });
});
