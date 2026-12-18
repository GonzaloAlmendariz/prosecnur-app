import { describe, expect, it } from "vitest";
import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import type { Bloque, Pagina } from "../../modelo/tipos";
import {
  accionDelClic,
  alternarFijado,
  conModoDeClic,
  filtrosDeLaPagina,
  fijadoTrasFiltrar,
  modoDeClic,
  resaltadoDelBloque,
  resaltadosDeLaPagina,
  textoDelResaltado,
  type Fijado,
} from "./Resaltado";

const barras = (id: string, variable: string, interaccion: Bloque["interaccion"] = {}): Bloque => ({
  ...bloqueDePrueba("barras", { medida: "frecuencia", variables: [variable] }, {}, id),
  interaccion,
});
const texto: Bloque = { ...bloqueDePrueba("texto", {}, {}, "t"), consulta: null };

function pagina(...bloques: Bloque[]): Pagina {
  return { id: "p", nombre: "P", icono: "", base_datos: null, filtro: null, bloques };
}

const distrito = { variable: "m5_district", codigo: "4" };

describe("interacciones entre bloques", () => {
  it("el clic resalta por defecto y cada destino puede filtrar o no afectarse", () => {
    const a = barras("a", "m5_district", { destinos: { b: "filtra", c: "ignora", x: "otra" } });
    expect(modoDeClic(a, "b")).toBe("filtra");
    expect(modoDeClic(a, "c")).toBe("ignora");
    expect(modoDeClic(a, "d")).toBe("resalta");
    // Un valor que no es un modo vale el de partida.
    expect(modoDeClic(a, "x")).toBe("resalta");
    // La forma del documento de partida: un modo general.
    expect(modoDeClic(barras("z", "v", { modo: "filtra" }), "b")).toBe("filtra");
  });

  it("el modo de partida no se escribe en el documento", () => {
    const i = conModoDeClic({}, "b", "filtra");
    expect(i).toEqual({ destinos: { b: "filtra" } });
    expect(conModoDeClic(i, "b", "resalta")).toEqual({});
    expect(conModoDeClic({ otra: 1 }, "b", "ignora")).toEqual({ otra: 1, destinos: { b: "ignora" } });
  });

  it("el clic filtra solo si el bloque filtra a otro; Ctrl o Cmd siempre resalta", () => {
    const a = barras("a", "m5_district", { destinos: { b: "filtra" } });
    const p = pagina(a, barras("b", "E2_sex"), texto);
    expect(accionDelClic(a, p)).toBe("filtra");
    expect(accionDelClic(a, p, true)).toBe("resalta");
    expect(accionDelClic(barras("a", "m5_district"), p)).toBe("resalta");
    // Un bloque sin datos no cuenta como destino.
    expect(accionDelClic(barras("a", "m5_district", { destinos: { t: "filtra" } }), pagina(texto))).toBe("resalta");
  });
});

describe("resaltado cruzado", () => {
  it("volver a tocar la misma categoría la suelta, y resaltar quita el filtro de esa pregunta", () => {
    const filtro = [{ variable: "m5_district", codigo: "2" }, { variable: "E2_sex", codigo: "1" }];
    const r = alternarFijado(null, distrito, "a", "resalta", filtro);
    expect(r.fijado).toEqual({ categoria: distrito, origen: "a", accion: "resalta" });
    expect(r.filtro).toEqual([{ variable: "E2_sex", codigo: "1" }]);
    expect(alternarFijado(r.fijado, distrito, "a", "resalta", r.filtro).fijado).toBeNull();
    // Filtrar con el clic no toca el filtro del lector.
    expect(alternarFijado(null, distrito, "a", "filtra", filtro).filtro).toBe(filtro);
  });

  it("un filtro por la misma pregunta suelta el resaltado", () => {
    const f: Fijado = { categoria: distrito, origen: "a", accion: "resalta" };
    expect(fijadoTrasFiltrar(f, [{ variable: "m5_district", codigo: "1" }])).toBeNull();
    expect(fijadoTrasFiltrar(f, [{ variable: "E2_sex", codigo: "1" }])).toBe(f);
  });

  it("cada bloque ve el resaltado según lo que declaró el de origen", () => {
    const a = barras("a", "m5_district", { destinos: { c: "ignora" } });
    const p = pagina(a, barras("b", "m5_district"), barras("c", "m5_district"));
    const f: Fijado = { categoria: distrito, origen: "a", accion: "resalta" };
    expect(resaltadosDeLaPagina(p, f, null)).toEqual({ a: distrito, b: distrito, c: null });
    // El puntero resalta en toda la página.
    const puntero = { variable: "m5_district", codigo: "1" };
    expect(resaltadoDelBloque(p.bloques[2], p, f, puntero)).toEqual(puntero);
    // Un clic que filtra no resalta en los destinos, sí en el de origen.
    const filtra: Fijado = { categoria: distrito, origen: "a", accion: "filtra" };
    expect(resaltadosDeLaPagina(p, filtra, null)).toEqual({ a: distrito, b: null, c: null });
    expect(textoDelResaltado("Distrito", "Ate (Vitarte)")).toBe("Resaltado: Distrito, Ate (Vitarte)");
    expect(textoDelResaltado(null, "Ate")).toBe("Resaltado: Ate");
    expect(textoDelResaltado("Distrito", "Ate", "filtra")).toBe("Filtro por clic: Distrito, Ate");
  });

  it("sin resaltado del lector, el bloque de la pregunta de un filtro marca la opción filtrada", () => {
    const p = pagina(barras("a", "turno"), barras("b", "E2_sex"), texto);
    const noche = { variable: "turno", codigo: "3" };
    expect(resaltadosDeLaPagina(p, null, null, [noche, { variable: "E2_sex", codigo: "1" }])).toEqual({ a: noche, b: { variable: "E2_sex", codigo: "1" }, t: null });
    expect(resaltadosDeLaPagina(p, null, null, [{ variable: "m5_district", codigo: "4" }])).toEqual({ a: null, b: null, t: null });
    // Un resaltado del lector manda sobre la marca del filtro.
    expect(resaltadosDeLaPagina(p, null, distrito, [noche]).a).toEqual(distrito);
  });
});

describe("un clic que filtra pasa por el corte del bloque", () => {
  const a = barras("a", "m5_district", { destinos: { b: "filtra", c: "ignora" } });
  const p = pagina(a, barras("b", "E2_sex"), barras("c", "M3_edu"), barras("d", "M3_edu"));
  const titulo = (b: Bloque) => (b.id === "a" ? "Casos por distrito" : b.id);
  const rotulo = (v: string) => (v === "m5_district" ? "Distrito" : v);
  const filtra: Fijado = { categoria: distrito, origen: "a", accion: "filtra" };

  it("solo los destinos que filtran suman la categoría, reemplazando la misma pregunta", () => {
    const lector = [{ variable: "m5_district", codigo: "1" }, { variable: "E2_sex", codigo: "2" }];
    const r = filtrosDeLaPagina(p, lector, filtra, ["m5_district", "E2_sex"], titulo, rotulo);
    expect(r.porBloque).toEqual({ b: [{ variable: "E2_sex", codigo: "2" }, distrito] });
    expect(r.notas).toEqual({});
  });

  it("con varias opciones en otro filtro, el clic filtra solo por su categoría y lo dice", () => {
    const lector = [{ variable: "E2_sex", codigo: "1" }, { variable: "E2_sex", codigo: "2" }];
    const r = filtrosDeLaPagina(p, lector, filtra, ["m5_district", "E2_sex"], titulo, rotulo);
    expect(r.porBloque).toEqual({ b: [distrito] });
    expect(r.notas.b).toBe("b se filtra solo por Distrito: un filtro con varias opciones no se combina con otro.");
  });

  it("una pregunta que no es filtro del tablero no se filtra, y el destino lo dice", () => {
    const r = filtrosDeLaPagina(p, [], filtra, ["E2_sex"], titulo, rotulo);
    expect(r.porBloque).toEqual({});
    expect(r.notas.b).toBe("b no se filtra: Distrito no es un filtro del tablero.");
  });

  it("sin clic que filtre no cambia ningún bloque", () => {
    expect(filtrosDeLaPagina(p, [], null, ["m5_district"], titulo, rotulo)).toEqual({ porBloque: {}, notas: {} });
    expect(filtrosDeLaPagina(p, [], { ...filtra, accion: "resalta" }, ["m5_district"], titulo, rotulo).porBloque).toEqual({});
  });
});
