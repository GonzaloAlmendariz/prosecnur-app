// Repeticiones en Probar. Mata: la repetición que no se multiplica por su repeat_count, position(..) sin la instancia,
// la etiqueta de la opción que no se lee (jr:choice-name), un sum que no suma las instancias y un indexed-repeat que no
// lee la fila pedida, y un max o min que no mira las instancias.
import { describe, expect, it } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { calcularValores } from "./calculosPrueba";
import { activasParaRuta, claveConteo, claveInstancia, contextoDePrueba, cuantasInstancias, instanciaActiva, rutaActiva, vistaActiva } from "./repeticionesPrueba";
import { pasoDeVuelta, rotuloDeVuelta, sinRespuestasDeVuelta } from "./recorridoInstancias";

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

  it("suma, mayor y menor de un campo en las vueltas que cumplen (C7)", () => {
    const hogar = parseBuilderStructure({
      columns: ["type", "name", "label", "calculation", "repeat_count"],
      rows: [
        ["integer", "n", "Miembros", "", ""],
        ["begin_repeat", "miembros", "Miembro", "", "${n}"],
        ["integer", "edad", "Edad", "", ""],
        ["integer", "ingreso", "Ingreso", "", ""],
        ["end_repeat", "miembros", "", "", ""],
        ["calculate", "suma_adultos", "", "sum(/data/miembros[edad >= 18]/ingreso)", ""],
        ["calculate", "mayor_adultos", "", "max(/data/miembros[edad >= 18]/ingreso)", ""],
        ["calculate", "menor_adultos", "", "min(/data/miembros[edad >= 18]/ingreso)", ""],
        ["calculate", "mayor_ninos", "", "max(/data/miembros[edad >= 99]/ingreso)", ""],
      ],
    });
    const respuestas = {
      n: "3",
      [claveInstancia("edad", 1)]: "40", [claveInstancia("ingreso", 1)]: "1500",
      [claveInstancia("edad", 2)]: "12", [claveInstancia("ingreso", 2)]: "0",
      [claveInstancia("edad", 3)]: "19", [claveInstancia("ingreso", 3)]: "900",
    };
    const ctx = contextoDePrueba(hogar, respuestas, 1, etiquetaDeOpcion, {}, calcularValores);
    expect(ctx.valores.suma_adultos).toBe("2400");
    expect(ctx.valores.mayor_adultos).toBe("1500");
    expect(ctx.valores.menor_adultos).toBe("900");
    expect(ctx.valores.mayor_ninos).toBe("");
  });
});

describe("repeticiones anidadas en Probar (C8)", () => {
  // Hogares y, en cada hogar, sus miembros: cada hogar tiene sus propias vueltas de miembros.
  const anidada = parseBuilderStructure({
    columns: ["type", "name", "label", "calculation", "repeat_count"],
    rows: [
      ["integer", "n_hogares", "Hogares", "", ""],
      ["begin_repeat", "hogar", "Hogar", "", "${n_hogares}"],
      ["integer", "n_miembros", "Miembros", "", ""],
      ["calculate", "num_hogar", "", "position(..)", ""],
      ["begin_repeat", "miembro", "Miembro", "", "${n_miembros}"],
      ["integer", "edad", "Edad", "", ""],
      ["calculate", "num_miembro", "", "position(..)", ""],
      ["end_repeat", "miembro", "", "", ""],
      ["calculate", "suma_edades", "", "sum(${edad})", ""],
      ["calculate", "cuantos", "", "count(${miembro})", ""],
      ["end_repeat", "hogar", "", "", ""],
      ["calculate", "total_edades", "", "sum(${edad})", ""],
    ],
  });
  const respuestas = {
    n_hogares: "2",
    [claveInstancia("n_miembros", 1)]: "2",
    [claveInstancia("n_miembros", 2)]: "3",
    [claveInstancia("edad", "1.1")]: "40",
    [claveInstancia("edad", "1.2")]: "10",
    [claveInstancia("edad", "2.1")]: "30",
    [claveInstancia("edad", "2.2")]: "5",
    [claveInstancia("edad", "2.3")]: "1",
  };
  const ctx = contextoDePrueba(anidada, respuestas, 1, etiquetaDeOpcion, {}, calcularValores);
  const hogar = [...ctx.repeticiones.values()].find((r) => r.nombre === "hogar")!;
  const miembro = [...ctx.repeticiones.values()].find((r) => r.nombre === "miembro")!;

  it("cada vuelta de afuera tiene sus propias vueltas de adentro", () => {
    expect(ctx.instancias.get("hogar")).toBe(2);
    expect(ctx.instancias.get(claveConteo("miembro", "1"))).toBe(2);
    expect(ctx.instancias.get(claveConteo("miembro", "2"))).toBe(3);
    expect(ctx.valores[claveInstancia("num_miembro", "2.3")]).toBe("3");
    expect(ctx.valores[claveInstancia("num_hogar", 2)]).toBe("2");
  });

  it("sum y count desde una vuelta de afuera miran solo sus vueltas de adentro; fuera, todas", () => {
    expect(ctx.valores[claveInstancia("suma_edades", 1)]).toBe("50");
    expect(ctx.valores[claveInstancia("suma_edades", 2)]).toBe("36");
    expect(ctx.valores[claveInstancia("cuantos", 2)]).toBe("3");
    expect(ctx.valores.total_edades).toBe("86");
  });

  it("la vuelta activa de adentro se recuerda por vuelta de afuera", () => {
    const activas = { [hogar.id]: 2, [claveConteo(miembro.id, "2")]: 3, [claveConteo(miembro.id, "1")]: 2 };
    expect(rutaActiva(ctx, miembro, activas)).toBe("2.3");
    expect(cuantasInstancias(ctx, miembro, activas)).toBe(3);
    expect(vistaActiva(ctx, activas).edad).toBe("1");
    expect(rutaActiva(ctx, miembro, { ...activas, [hogar.id]: 1 })).toBe("1.2");
    expect(activasParaRuta(ctx, miembro, "2.1")).toEqual({ [hogar.id]: 2, [claveConteo(miembro.id, "2")]: 1 });
    expect(instanciaActiva(ctx, miembro, {})).toBe(1);
  });

  it("Siguiente al final del último miembro pasa al hogar que sigue; Anterior vuelve", () => {
    // Páginas: 0 fuera, 1 hogar, 2 miembro, 3 fuera.
    const reps = [null, hogar, miembro, null];
    const enHogar1Ultimo = { [hogar.id]: 1, [claveConteo(miembro.id, "1")]: 2 };
    expect(pasoDeVuelta(1, 2, miembro, reps, ctx, { [hogar.id]: 1 })).toEqual({ activas: { [claveConteo(miembro.id, "1")]: 2 }, pagina: 2 });
    expect(pasoDeVuelta(1, 2, miembro, reps, ctx, enHogar1Ultimo)).toEqual({ activas: { [hogar.id]: 2 }, pagina: 1 });
    expect(pasoDeVuelta(1, 1, hogar, reps, ctx, enHogar1Ultimo)).toBeNull();
    const enHogar2Ultimo = { [hogar.id]: 2, [claveConteo(miembro.id, "2")]: 3 };
    expect(pasoDeVuelta(1, 2, miembro, reps, ctx, enHogar2Ultimo)).toBeNull();
    expect(pasoDeVuelta(-1, 1, hogar, reps, ctx, { [hogar.id]: 2 })).toEqual({ activas: { [hogar.id]: 1 }, pagina: 2 });
  });

  it("quitar una vuelta de afuera borra también sus respuestas de adentro", () => {
    const quedan = sinRespuestasDeVuelta(respuestas, hogar, "", 2, ctx);
    expect(Object.keys(quedan).sort()).toEqual(["edad#1.1", "edad#1.2", "n_hogares", "n_miembros#1"]);
  });

  it("el rótulo de la vuelta dice en qué vuelta de afuera está", () => {
    expect(rotuloDeVuelta("2", 3)).toBe("2 de 3");
    expect(rotuloDeVuelta("2.1", 3)).toBe("1 de 3, en la vuelta 2");
  });
});
