import { describe, expect, it } from "vitest";

import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import { normalizarTablero } from "../modelo/normalizar";
import { crearRecorrido, pasoNuevo } from "../modelo/operacionesDeRecorridos";
import { completarPaso, dosCategorias, laminaDePartida, recorridosListos, textoDePartida, titularDePartida, type DatosParaProponer } from "./laminasDePartida";
import { tableroDePrueba } from "./recorridosDePrueba";

const t = tableroDePrueba();
const datos: DatosParaProponer = {
  categorias: (v) =>
    v === "E2_sex"
      ? [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }]
      : v === "M5_district"
        ? [{ codigo: "ate", etiqueta: "Ate" }, { codigo: "sjl", etiqueta: "San Juan de Lurigancho" }]
        : [],
  seccion: (v) => (v === "A7_trust" ? "Confianza" : null),
};

describe("láminas de partida", () => {
  it("cada maqueta toma un bloque de su clase, no todas el mismo (X5)", () => {
    const fuente = (m: Parameters<typeof laminaDePartida>[1]) => laminaDePartida(t, m, datos).foco;
    expect(fuente("mapa")).toBe("b_mapa");
    expect(fuente("grafico")).not.toBe("b_mapa");
    expect(fuente("comparacion")).not.toBe("b_mapa");
    expect(fuente("tres-cifras")).toBe("b_cifras");
    expect(fuente("cifra")).toBe("b_cifras");
  });

  it("Hallazgo prefiere un bloque Hallazgo y Cifra grande una proporción antes que el conteo de casos", () => {
    const casos = { ...bloqueDePrueba("cifra", { medida: "conteo", variables: [] }, {}, "b_casos"), posicion: { col: 0, fila: 20, ancho: 3, alto: 3 } };
    const hallazgo = { ...bloqueDePrueba("hallazgo", { variables: ["A7_trust"] }, { texto: "{cifra} confía." }, "b_hallazgo"), posicion: { col: 3, fila: 20, ancho: 4, alto: 4 } };
    const t2 = { ...t, paginas: [{ ...t.paginas[0], bloques: [casos, ...t.paginas[0].bloques, hallazgo] }, ...t.paginas.slice(1)] };
    expect(laminaDePartida(t2, "cita", datos).foco).toBe("b_hallazgo");
    expect(laminaDePartida(t2, "cifra", datos).foco).toBe("b_cifras");
  });

  it("una lámina cuya fuente ya calza no cambia de bloque", () => {
    const p = completarPaso(t, pasoNuevo("s", "grafico", { foco: "b_informacion", pagina: "p_panorama" }), datos);
    expect(p.foco).toBe("b_informacion");
  });

  it("una comparación arranca con dos categorías del primer filtro que no es su pregunta", () => {
    const p = laminaDePartida(t, "comparacion", datos, { foco: "b_sexo" });
    expect(p.filtro_a).toEqual([{ variable: "M5_district", codigo: "ate" }]);
    expect(p.filtro_b).toEqual([{ variable: "M5_district", codigo: "sjl" }]);
    expect(p.titular).toContain("Ate y San Juan de Lurigancho");
    expect(dosCategorias(t, { ...datos, categorias: () => [] })).toBeNull();
  });

  it("sin filtros con dos categorías, compara dos bloques", () => {
    const p = laminaDePartida(t, "comparacion", { ...datos, categorias: () => [] }, { foco: "b_confianza" });
    expect(p.comparar).toBe("graficos");
    expect(p.foco_b).not.toBe("b_confianza");
    expect(p.foco_b).not.toBeNull();
  });

  it("titulares de partida de las láminas de apertura y cierre", () => {
    expect(titularDePartida(t, pasoNuevo("s", "portada"), datos)).toBe(t.identidad.titulo);
    expect(titularDePartida(t, pasoNuevo("s", "cierre"), datos)).toBe("Ficha técnica");
    expect(titularDePartida(t, pasoNuevo("s", "texto"), datos)).toBe("");
  });
});

describe("lámina de texto de partida", () => {
  it("propone el nombre del recorrido y los titulares de las láminas que siguen, sin las de apertura", () => {
    const r = { nombre: "Resumen ejecutivo", pasos: [pasoNuevo("a", "portada", { titular: "Portada" }), pasoNuevo("b", "grafico", { titular: "Confianza" }), pasoNuevo("c", "separador", { titular: "Sección" }), pasoNuevo("d", "cifra", { titular: "Mujeres" }), pasoNuevo("e", "cierre", { titular: "Ficha técnica" })] };
    expect(textoDePartida(r, "a")).toEqual({ titular: "Resumen ejecutivo", puntos: ["Confianza", "Mujeres"] });
    expect(textoDePartida(r, "d").puntos).toEqual([]);
  });
});

describe("recorridos listos", () => {
  const listos = recorridosListos(t, datos);

  it("propone resumen, secciones, territorio (el tablero tiene un mapa), hallazgos clave y contexto", () => {
    expect(listos.map((l) => l.clave)).toEqual(["resumen", "secciones", "territorio", "hallazgos", "contexto"]);
  });

  it("hallazgos clave anuncia primero los titulares de las escenas que muestra y cierra con la metodología", () => {
    const h = listos.find((l) => l.clave === "hallazgos")!;
    // El tablero de prueba no tiene bloques de hallazgo ni de cifra destacada: los hallazgos son dos gráficos.
    expect(h.pasos.map((p) => p.maqueta)).toEqual(["portada", "texto", "grafico", "grafico", "metodologia", "cierre"]);
    expect(h.pasos[1].puntos).toEqual(h.pasos.slice(2, 4).map((p) => p.titular));
  });

  it("informe al cliente: contexto, hallazgos y recomendaciones y las recomendaciones quedan para que el analista las escriba", () => {
    const c = listos.find((l) => l.clave === "contexto")!;
    expect(c.pasos.map((p) => p.maqueta)).toEqual(["portada", "separador", "tres-cifras", "metodologia", "separador", "grafico", "grafico-texto", "grafico", "comparacion", "texto", "cierre"]);
    expect(c.pasos.filter((p) => p.maqueta === "separador").map((p) => p.titular)).toEqual(["Contexto", "Hallazgos"]);
    expect(c.pasos[9]).toMatchObject({ titular: "Recomendaciones", puntos: [] });
  });

  it("resultados por sección lleva una lámina de contenido con tres secciones o más", () => {
    const tres = { ...datos, seccion: (v: string) => (v.length % 3 === 0 ? "Uno" : v.length % 3 === 1 ? "Dos" : "Tres") };
    const s = recorridosListos(t, tres).find((l) => l.clave === "secciones")!;
    expect(s.pasos[1]).toMatchObject({ maqueta: "texto", titular: "Contenido" });
    // La lámina de texto muestra tres puntos: con más secciones, el contenido sigue en otra lámina y ninguna se pierde.
    const contenido = s.pasos.filter((p) => p.maqueta === "texto" && p.titular === "Contenido");
    expect(contenido.every((p) => p.puntos.length <= 3)).toBe(true);
    expect(contenido.flatMap((p) => p.puntos)).toEqual(s.pasos.filter((p) => p.maqueta === "separador").map((p) => p.titular));
    const dos = { ...datos, seccion: () => "Única" };
    expect(recorridosListos(t, dos).find((l) => l.clave === "secciones")!.pasos[1].maqueta).toBe("separador");
  });

  it("todos abren con portada y terminan con cierre (X14)", () => {
    for (const l of listos) {
      expect(l.pasos[0].maqueta).toBe("portada");
      expect(l.pasos[l.pasos.length - 1].maqueta).toBe("cierre");
    }
  });

  it("el resumen ejecutivo sigue el orden del prototipo", () => {
    expect(listos[0].pasos.map((p) => p.maqueta)).toEqual(["portada", "tres-cifras", "cifra", "grafico", "comparacion", "mapa", "cierre"]);
  });

  it("los titulares no se repiten y el recorrido creado es válido para R", () => {
    for (const l of listos) {
      const titulares = l.pasos.filter((p) => p.maqueta !== "separador" && p.maqueta !== "portada" && p.maqueta !== "cierre").map((p) => p.titular);
      expect(new Set(titulares).size).toBe(titulares.length);
      const { documento } = crearRecorrido(t, { nombre: l.nombre, pasos: l.pasos });
      expect(() => normalizarTablero(documento)).not.toThrow();
    }
  });

  it("el resumen ejecutivo no repite la fila de cifras en dos escenas seguidas", () => {
    const pasos = listos[0].pasos;
    for (let i = 1; i < pasos.length; i += 1) {
      if (pasos[i].foco && pasos[i].maqueta !== "comparacion") expect(pasos[i].foco).not.toBe(pasos[i - 1].foco);
    }
    const cifra = pasos.find((p) => p.maqueta === "cifra");
    expect(cifra?.foco).not.toBe("b_cifras");
    // Con la fila de cifras como único bloque con cifra, el resumen no trae una escena de cifra.
    const soloFila = { ...t, paginas: [{ ...t.paginas[0], bloques: t.paginas[0].bloques.filter((b) => b.tipo === "fila_cifras") }], recorridos: [] };
    expect(recorridosListos(soloFila, datos)[0].pasos.map((p) => p.maqueta)).toEqual(["portada", "tres-cifras", "cierre"]);
  });

  it("el titular de una cifra usa el enunciado de la pregunta, nunca el nombre de la columna", () => {
    const fila = bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items: [{ id: "i_mision", medida: "frecuencia", variables: ["conoce_mision"], codigo: "1" }] }, {}, "b_fila");
    const t2 = { ...t, paginas: [{ ...t.paginas[0], bloques: [fila] }], recorridos: [] };
    const paso = pasoNuevo("s", "cifra", { foco: "b_fila", pagina: t.paginas[0].id, item: "i_mision" });
    const conEnunciado = { ...datos, enunciado: (v: string) => (v === "conoce_mision" ? "¿Conoce la misión de la universidad?" : undefined) };
    const titular = titularDePartida(t2, paso, conEnunciado);
    expect(titular).not.toContain("conoce_mision");
    expect(titular).toMatch(/misión/);
    // Sin enunciado en la fuente, el título del bloque y no el código.
    expect(titularDePartida(t2, paso, datos)).not.toContain("conoce_mision");
  });

  it("un tablero sin mapa no propone Territorio; sin páginas, ninguno", () => {
    const sinMapa = { ...t, paginas: t.paginas.map((p) => ({ ...p, bloques: p.bloques.filter((b) => b.tipo !== "mapa_cobertura") })), recorridos: [] };
    expect(recorridosListos(sinMapa, datos).map((l) => l.clave)).toEqual(["resumen", "secciones", "hallazgos", "contexto"]);
    expect(recorridosListos({ ...t, paginas: [], recorridos: [] }, datos)).toEqual([]);
  });
});
