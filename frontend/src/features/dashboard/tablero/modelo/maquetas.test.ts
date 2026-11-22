import { describe, expect, it } from "vitest";

import { bloquesParaFuente, encaja, filtrosDelLado, MAQUETAS_DE_LAMINA, numeroDeSeparador, piezasDeLamina, titularesDeLaSeccion } from "./maquetas";
import { pasoNuevo } from "./operacionesDeRecorridos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { MAQUETAS } from "./tipos";

const t = tableroDePrueba();
const bloque = (id: string) => t.paginas.flatMap((p) => p.bloques).find((b) => b.id === id)!;

describe("catálogo de maquetas", () => {
  it("tiene las trece maquetas del prototipo, con nombre y grupo", () => {
    expect(MAQUETAS).toHaveLength(13);
    for (const m of MAQUETAS) expect(MAQUETAS_DE_LAMINA[m].nombre.length).toBeGreaterThan(3);
  });

  it("cada fuente acepta su clase de bloque y rechaza las otras", () => {
    expect(encaja("cifras", bloque("b_cifras"))).toBe(true);
    expect(encaja("cifras", bloque("b_sexo"))).toBe(false);
    expect(encaja("grafico", bloque("b_confianza"))).toBe(true);
    expect(encaja("grafico", bloque("b_mapa"))).toBe(false);
    expect(encaja("mapa", bloque("b_mapa"))).toBe(true);
    // Un bloque sin consulta no tiene cifras que mostrar en una lámina.
    expect(encaja("grafico", bloque("b_nota"))).toBe(false);
    // Unas barras de una pregunta tienen cifra principal: sirven para la Cifra grande.
    expect(encaja("cifra", bloque("b_confianza"))).toBe(true);
    expect(bloquesParaFuente(t, "mapa").map((x) => x.bloque.id)).toEqual(["b_mapa"]);
  });
});

describe("piezas de una lámina", () => {
  it("una Cifra grande sobre una fila de cifras muestra solo el ítem elegido", () => {
    const p = piezasDeLamina(t, pasoNuevo("s", "cifra", { pagina: "p_panorama", foco: "b_cifras", item: "i_mujeres" }));
    expect(p.a?.original.id).toBe("b_cifras");
    expect(p.a?.vista.consulta?.items.map((i) => i.id)).toEqual(["i_mujeres"]);
    // El original no cambia: R resuelve el bloque tal como está guardado.
    expect(p.a?.original.consulta?.items).toHaveLength(3);
  });

  it("Tres cifras toma tres ítems, saltando el conteo si hay tres más", () => {
    const p = piezasDeLamina(t, pasoNuevo("s", "tres-cifras", { foco: "b_cifras" }));
    expect(p.a?.vista.consulta?.items.map((i) => i.id)).toEqual(["i_casos", "i_mujeres", "i_confianza"]);
  });

  it("una comparación de filtros resuelve el mismo bloque con el filtro de cada lado sumado al del paso", () => {
    const paso = pasoNuevo("s", "comparacion", {
      foco: "b_confianza",
      comparar: "filtros",
      filtro: [{ variable: "M5_district", codigo: "sjl" }],
      filtro_a: [{ variable: "E2_sex", codigo: "1" }],
      filtro_b: [{ variable: "E2_sex", codigo: "2" }],
    });
    const p = piezasDeLamina(t, paso);
    expect(p.a?.filtro).toEqual([{ variable: "M5_district", codigo: "sjl" }, { variable: "E2_sex", codigo: "1" }]);
    expect(p.b?.filtro).toEqual([{ variable: "M5_district", codigo: "sjl" }, { variable: "E2_sex", codigo: "2" }]);
    expect(p.a?.original.id).toBe(p.b?.original.id);
  });

  it("un filtro del lado sobre la misma pregunta reemplaza al del paso", () => {
    expect(filtrosDelLado([{ variable: "E2_sex", codigo: "1" }], [{ variable: "E2_sex", codigo: "2" }])).toEqual([{ variable: "E2_sex", codigo: "2" }]);
  });

  it("Gráfico de unas barras ofrece la cifra principal con la misma carga", () => {
    const p = piezasDeLamina(t, pasoNuevo("s", "grafico", { foco: "b_confianza" }));
    expect(p.corta?.vista.tipo).toBe("cifra");
    expect(p.corta?.original.id).toBe("b_confianza");
  });

  it("el mapa toma la forma de burbujas del paso sin cambiar el bloque guardado", () => {
    const p = piezasDeLamina(t, pasoNuevo("s", "mapa", { foco: "b_mapa", mapa_modo: "burbujas" }));
    expect(p.a?.vista.aspecto.modo_mapa).toBe("burbujas");
    expect(p.a?.original.aspecto.modo_mapa).toBeUndefined();
  });

  it("un bloque que ya no está, o que no calza con la maqueta, se marca sin bloque", () => {
    expect(piezasDeLamina(t, pasoNuevo("s", "grafico", { foco: "b_borrado" })).sinBloque).toBe(true);
    expect(piezasDeLamina(t, pasoNuevo("s", "mapa", { foco: "b_confianza" })).sinBloque).toBe(true);
  });

  it("cierre y metodología dibujan la ficha; portada y separador no piden cifras", () => {
    expect(piezasDeLamina(t, pasoNuevo("s", "cierre")).ficha).toBe(true);
    expect(piezasDeLamina(t, pasoNuevo("s", "metodologia")).ficha).toBe(true);
    const portada = piezasDeLamina(t, pasoNuevo("s", "portada", { foco: "b_confianza" }));
    expect(portada.a).toBeNull();
    expect(portada.sinBloque).toBe(false);
  });
});

describe("separadores", () => {
  const pasos = [
    pasoNuevo("p", "portada"),
    pasoNuevo("s1", "separador", { titular: "Uno" }),
    pasoNuevo("g1", "grafico", { titular: "Confianza" }),
    pasoNuevo("g2", "grafico", { titular: "" }),
    pasoNuevo("s2", "separador", { titular: "Dos" }),
    pasoNuevo("g3", "grafico", { titular: "Empleo" }),
    pasoNuevo("c", "cierre", { titular: "Ficha técnica" }),
  ];
  it("se numeran entre los separadores del recorrido", () => {
    expect(numeroDeSeparador(pasos, "s2")).toEqual({ n: 2, de: 2 });
  });
  it("listan los titulares de su sección, sin vacíos ni el cierre", () => {
    expect(titularesDeLaSeccion(pasos, "s1")).toEqual(["Confianza"]);
    expect(titularesDeLaSeccion(pasos, "s2")).toEqual(["Empleo"]);
  });
});

describe("segunda oleada: nombres de pregunta, tramos de escala", () => {
  it("una cifra de una lámina nombra la pregunta por el rótulo corto de su enunciado, nunca por su nombre interno", async () => {
    const { conEnunciados } = await import("./maquetas");
    const fila = bloque("b_cifras");
    const variables = fila.consulta!.items.flatMap((it) => it.variables);
    const enunciados = Object.fromEntries(variables.map((v, i) => [v, `¿Recuerda haber visto mensajes del tema ${i + 1} en el último mes?`]));
    const con = conEnunciados(fila, {}, enunciados);
    const guardados = con.aspecto.enunciados as Record<string, string>;
    for (const v of variables) expect(guardados[v]).toBeTruthy();
    expect(Object.values(guardados).some((x) => /_/.test(x))).toBe(false);
    // Una pregunta con rótulo en el documento no se toca.
    expect(conEnunciados(fila, Object.fromEntries(variables.map((v) => [v, "Rótulo"])), enunciados)).toBe(fila);
  });

  it("una escala larga se parte en dos tramos y cada lámina dibuja solo las preguntas del suyo (W21)", async () => {
    const { cargaDeLaPieza, partirEscalasLargas, piezasDeLamina: piezas } = await import("./maquetas");
    const variables = Array.from({ length: 12 }, (_, i) => `A${i + 1}`);
    const escala = { ...bloque("b_confianza"), id: "b_escala", tipo: "escala" as const, consulta: { ...bloque("b_confianza").consulta!, variables } };
    const t2 = { ...t, paginas: [{ ...t.paginas[0], bloques: [...t.paginas[0].bloques, escala] }] };
    const [uno, dos] = partirEscalasLargas(t2, [pasoNuevo("s", "grafico", { foco: "b_escala", titular: "Actitudes" })], () => "s2");
    expect(uno.tramo).toEqual([0, 6]);
    expect(dos).toMatchObject({ id: "s2", tramo: [6, 12], titular: "Actitudes (2 de 2)" });
    const p = piezas(t2, dos).a!;
    expect(p.vista.consulta?.variables).toEqual(variables.slice(6));
    const parte = (clave: string) => ({ clave, resultado: { celdas: [], partes: [], grupos: [] } as never });
    const carga = cargaDeLaPieza({ estado: "listo", resultado: { partes: variables.map(parte) } as never }, p);
    expect(carga.estado === "listo" ? carga.resultado?.partes.map((x) => x.clave) : null).toEqual(variables.slice(6));
  });
});
