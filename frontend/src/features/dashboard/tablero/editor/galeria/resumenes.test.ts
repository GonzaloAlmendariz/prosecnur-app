import { describe, expect, it } from "vitest";
import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { resumenDe } from "../../modelo/catalogo";
import type { VariableDeFuente } from "../../modelo/tipos";
import { bloqueConResumen, CAUSA_PUNTOS, gruposDeBrecha, gruposDelCruce, nivelesDeLinea, ofertaDeResumenes, type EntradaDeResumenes } from "./resumenes";

const cats = (n: number) => Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1), etiqueta: `G${i + 1}`, n: 10, menos_del_minimo: false }));
const v = (variable: string, tipo: VariableDeFuente["tipo"], grupos = 0, opciones = 2): VariableDeFuente => ({
  variable,
  etiqueta: `Enunciado de ${variable}`,
  tipo,
  opciones: Array.from({ length: opciones }, (_, i) => ({ codigo: String(i + 1), etiqueta: i === 0 ? "Sí" : `O${i + 1}` })),
  sirve_como_corte: grupos > 0,
  categorias: cats(grupos),
  seccion: null,
  seccion_raiz: null,
  lista: tipo === "escala" ? "acuerdo" : null,
  ordinal: null,
  contexto: null,
  bateria: 1,
});

const variables = [v("ayuda", "unica", 2), v("sub", "unica"), v("A1", "escala"), v("sexo", "unica", 2), v("distrito", "unica", 7), v("edad", "numerica")];
const entrada = (bloque: EntradaDeResumenes["bloque"]): EntradaDeResumenes => ({ bloque, variables, filtroDePagina: null });
const por = (e: EntradaDeResumenes) => Object.fromEntries(ofertaDeResumenes(e).map((o) => [o.clave, o]));

describe("oferta de gráficos de resumen", () => {
  it("con una pregunta de una opción se ofrecen todos menos Puntos comparativos, que dice dónde se arma", () => {
    const o = por(entrada(bloqueDePrueba("barras", { variables: ["ayuda"] })));
    expect(o.brecha).toMatchObject({ estado: "disponible", pide: "grupo" });
    expect(o.salto).toMatchObject({ estado: "disponible", pide: "salto" });
    expect(o.agrupadas.estado).toBe("disponible");
    expect(o.multiapiladas.estado).toBe("disponible");
    expect(o.puntos).toMatchObject({ estado: "apagada", causa: CAUSA_PUNTOS });
  });

  it("lo que falta apaga la entrada con su causa", () => {
    const numerica = por(entrada(bloqueDePrueba("cifra", { variables: ["edad"], medida: "media" })));
    expect(numerica.brecha).toMatchObject({ estado: "apagada", causa: "Pide una pregunta de una opción o de escala." });
    expect(numerica.salto.causa).toBe("La pregunta filtro tiene que ser una sola, de una opción.");
    // Sin una pregunta de 2 a 4 grupos no hay brecha: los de 7 grupos no cuentan.
    const sinGrupos = { bloque: bloqueDePrueba("barras", { variables: ["ayuda"] }), variables: [v("ayuda", "unica"), v("distrito", "unica", 7), v("sub", "unica")], filtroDePagina: null };
    expect(por(sinGrupos).brecha.causa).toBe("El estudio no tiene una pregunta de 2 a 4 grupos.");
  });

  it("Comparar por y Niveles no ofrecen una pregunta con todos sus casos en una opción ni una sin casos (QA de cierre, defecto 3)", () => {
    const consentimiento = { ...v("consiente", "unica", 2), categorias: [{ codigo: "1", etiqueta: "Sí", n: 1283, menos_del_minimo: false }, { codigo: "2", etiqueta: "No", n: 0, menos_del_minimo: true }] };
    const razon = { ...v("razon", "unica", 3), categorias: cats(3).map((c) => ({ ...c, n: 0, menos_del_minimo: true })) };
    const e: EntradaDeResumenes = { bloque: bloqueDePrueba("barras", { variables: ["ayuda"] }), variables: [consentimiento, razon, ...variables], filtroDePagina: null };
    for (const lista of [gruposDeBrecha(e), gruposDelCruce(e), nivelesDeLinea(e)]) {
      const ofrecidas = lista.map((x) => x.variable);
      expect(ofrecidas).not.toContain("consiente");
      expect(ofrecidas).not.toContain("razon");
    }
    expect(gruposDeBrecha(e).map((x) => x.variable)).toEqual(["sexo"]);
    // Solo el consentimiento como pregunta de grupos: la brecha dice que no hay con qué partir.
    const soloConsentimiento = { ...e, variables: [v("ayuda", "unica"), consentimiento] };
    expect(por(soloConsentimiento).brecha.causa).toBe("El estudio no tiene una pregunta de 2 a 4 grupos.");
  });

  it("marca como elegido el resumen que el bloque ya es", () => {
    const brecha = bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1"], cruce: "sexo", brecha: true });
    expect(por(entrada(brecha)).brecha.estado).toBe("elegida");
    const agrupadas = bloqueDePrueba("cruce", { medida: "cruce", variables: ["ayuda"], cruce: "sexo" }, { modo_cruce: "agrupadas" });
    expect(por(entrada(agrupadas)).agrupadas.estado).toBe("elegida");
    expect(por(entrada(agrupadas)).multiapiladas.estado).toBe("disponible");
  });
});

describe("el bloque que queda", () => {
  it("brecha: mapa de calor con cruce, varias preguntas y brecha", () => {
    const b = bloqueConResumen(bloqueDePrueba("escala", { variables: ["A1"] }), { clave: "brecha", grupo: "sexo", preguntas: ["A2"], enunciados: { A2: "Otra" } });
    expect(b.tipo).toBe("mapa_calor");
    expect(b.consulta).toMatchObject({ medida: "cruce", variables: ["A1", "A2"], cruce: "sexo", brecha: true });
    expect(b.aspecto.enunciados).toEqual({ A2: "Otra" });
    expect(resumenDe(b)).toBe("brecha");
  });

  it("salto: barras de la filtro con la subpregunta y una sola respuesta que la habilita; sin filtro fijo ni comparar con el total", () => {
    const antes = bloqueDePrueba("barras", { variables: ["ayuda"], filtro: { variable: "sexo", codigo: "1" }, comparar_total: true });
    const b = bloqueConResumen(antes, { clave: "salto", subpregunta: "sub", habilita: "1", enunciado: "Enunciado de sub" });
    expect(b.tipo).toBe("barras");
    expect(b.consulta).toMatchObject({ medida: "frecuencia", variables: ["ayuda"], filtro: null, comparar_total: false, salto: { subpregunta: "sub", habilita: ["1"] } });
    expect(resumenDe(b)).toBe("salto");
  });

  it("barras agrupadas y multiapiladas: el bloque comparado, agrupado o apilado", () => {
    const barras = bloqueDePrueba("barras", { variables: ["ayuda"] });
    const agrupadas = bloqueConResumen(barras, { clave: "agrupadas", grupo: "sexo" });
    expect(agrupadas).toMatchObject({ tipo: "cruce", consulta: { medida: "cruce", cruce: "sexo" }, aspecto: { modo_cruce: "agrupadas", tipo_previo: "barras" } });
    const apiladas = bloqueConResumen({ ...agrupadas, consulta: agrupadas.consulta }, { clave: "multiapiladas", grupo: "sexo" });
    expect(apiladas.aspecto.modo_cruce).toBeUndefined();
  });
});

describe("panorama y fortalezas", () => {
  it("se guardan como escala en frecuencia con los valores de partida del motor", () => {
    const antes = bloqueDePrueba("escala", { variables: ["A1"], cruce: "sexo", comparar_total: true });
    const p = bloqueConResumen(antes, { clave: "panorama", preguntas: ["A2"], enunciados: {} });
    expect(p).toMatchObject({ tipo: "escala", consulta: { medida: "frecuencia", variables: ["A1", "A2"], cruce: null, comparar_total: false, panorama: { referencia: 60 } } });
    expect(resumenDe(p)).toBe("panorama");
    const f = bloqueConResumen(p, { clave: "fortalezas", preguntas: [], enunciados: {} });
    expect(f.consulta).toMatchObject({ extremos: { n: 5 } });
    expect(f.consulta?.panorama).toBeUndefined();
    expect(resumenDe(f)).toBe("fortalezas");
  });

  it("sin otra pregunta de la misma escala no hay batería", () => {
    const o = por({ ...entrada(bloqueDePrueba("escala", { variables: ["A1"] })), candidatas: 0 });
    expect(o.panorama.causa).toBe("El estudio no tiene otras preguntas de esta escala.");
    expect(por({ ...entrada(bloqueDePrueba("escala", { variables: ["A1"] })), candidatas: 1 }).panorama.estado).toBe("disponible");
  });
});

describe("total y línea por nivel y cobertura", () => {
  const nivel = v("curso", "unica", 4);
  const conNivel = [...variables, nivel];
  const pedida = (bloque: EntradaDeResumenes["bloque"], vs = conNivel) => por({ bloque, variables: vs, filtroDePagina: null });

  it("la línea por nivel pide una pregunta con niveles y dice su causa si falta", () => {
    expect(pedida(bloqueDePrueba("barras", { variables: ["ayuda"] })).lineas_nivel).toMatchObject({ estado: "disponible", pide: "niveles" });
    expect(pedida(bloqueDePrueba("barras", { variables: ["ayuda"] }), [v("ayuda", "unica"), v("sub", "unica")]).lineas_nivel).toMatchObject({ estado: "apagada", causa: "El estudio no tiene una pregunta de 2 a 12 niveles." });
    // Una pregunta de 13 niveles pasa el tope de la tabla.
    expect(pedida(bloqueDePrueba("barras", { variables: ["ayuda"] }), [v("ayuda", "unica"), v("muchos", "unica", 13)]).lineas_nivel.estado).toBe("apagada");
    expect(pedida(bloqueDePrueba("cifra", { variables: ["edad"], medida: "media" })).lineas_nivel.causa).toBe("Pide una sola pregunta de una opción o de escala.");
  });

  it("la cobertura se ofrece sin pedir nada y se apaga solo sin bases", () => {
    const b = bloqueDePrueba("barras", { variables: ["ayuda"] });
    expect(pedida(b).cobertura).toMatchObject({ estado: "disponible", pide: "bases" });
    expect(por({ bloque: b, variables, filtroDePagina: null, bases: 0 }).cobertura).toMatchObject({ estado: "apagada", causa: "El estudio no tiene bases cargadas." });
  });

  it("línea por nivel: líneas con la pregunta, sus niveles y sin series; se reconoce como tal", () => {
    const antes = bloqueDePrueba("barras", { variables: ["ayuda"], comparar_total: true });
    const b = bloqueConResumen(antes, { clave: "lineas_nivel", niveles: "curso" });
    expect(b).toMatchObject({ tipo: "lineas", consulta: { medida: "cruce", variables: ["ayuda"], cruce: "curso", items: [], comparar_total: false, lineas_nivel: { series: [] } } });
    expect(resumenDe(b)).toBe("lineas_nivel");
    expect(pedida(b).lineas_nivel.estado).toBe("elegida");
  });

  it("cobertura: conteo sin preguntas, filtros ni comparación; pasar a otro resumen limpia la marca", () => {
    const antes = bloqueDePrueba("barras", { variables: ["ayuda"], cruce: "sexo", filtro: { variable: "sexo", codigo: "1" } });
    const b = bloqueConResumen(antes, { clave: "cobertura" });
    expect(b).toMatchObject({ tipo: "barras", consulta: { medida: "conteo", variables: [], cruce: null, filtro: null, items: [], cobertura: true } });
    expect(b.consulta?.comparar_bases).toBeUndefined();
    expect(resumenDe(b)).toBe("cobertura");
    const luego = bloqueConResumen({ ...b, consulta: b.consulta && { ...b.consulta, variables: ["ayuda"] } }, { clave: "brecha", grupo: "sexo", preguntas: [], enunciados: {} });
    expect(luego.consulta?.cobertura).toBeUndefined();
    expect(resumenDe(luego)).toBe("brecha");
  });

  it("cobertura: el título de partida (el enunciado de la pregunta que deja) se limpia; uno propio se respeta (QA final, defecto 5)", () => {
    const enunciado = "La mayoría de las personas que llegan al país buscan trabajo.";
    const deLaPregunta = bloqueDePrueba("barras", { variables: ["ayuda"] }, { titulo: enunciado, enunciados: { ayuda: enunciado } });
    expect(bloqueConResumen(deLaPregunta, { clave: "cobertura" }).aspecto.titulo).toBeUndefined();
    // Con otro espaciado sigue siendo el de partida.
    const espaciado = bloqueDePrueba("barras", { variables: ["ayuda"] }, { titulo: `  ${enunciado.replace(" ", "  ")}`, enunciados: { ayuda: enunciado } });
    expect(bloqueConResumen(espaciado, { clave: "cobertura" }).aspecto.titulo).toBeUndefined();
    // El analista lo cambió: se respeta, aunque sea largo.
    const propio = bloqueDePrueba("barras", { variables: ["ayuda"] }, { titulo: "Personas que buscan trabajo al llegar al país, según la encuesta", enunciados: { ayuda: enunciado } });
    expect(bloqueConResumen(propio, { clave: "cobertura" }).aspecto.titulo).toBe("Personas que buscan trabajo al llegar al país, según la encuesta");
    expect(bloqueConResumen(bloqueDePrueba("barras", { variables: ["ayuda"] }, { titulo: "Participación" }), { clave: "cobertura" }).aspecto.titulo).toBe("Participación");
    // Un bloque anterior que no guardó el enunciado: la regla de `BloqueMarco`, un texto con forma de enunciado es el de la pregunta.
    expect(bloqueConResumen(bloqueDePrueba("barras", { variables: ["ayuda"] }, { titulo: enunciado }), { clave: "cobertura" }).aspecto.titulo).toBeUndefined();
  });
});
