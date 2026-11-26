import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, Consulta, Pagina, Tablero } from "../modelo/tipos";
import { claveDeResultado, cortesDePagina, epocaDeResultados, EVENTOS_QUE_OLVIDAN_RESULTADOS, loQueFalta, olvidarResultados, pedidoDePagina, resultadosDeRespuesta } from "./useResultados";

const consulta = (variable: string): Consulta => ({
  medida: "frecuencia", variables: [variable], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false,
  base_datos: null,
});
const bloque = (id: string, c: Consulta | null, col = 0): Bloque => ({
  id, tipo: c ? "barras" : "texto", posicion: { col, fila: 0, ancho: 3, alto: 3 }, consulta: c, aspecto: {}, interaccion: {}, animacion: {},
});
const pagina = (bloques: Bloque[]): Pagina => ({ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques });
const conPagina = (p: Pagina, revision = 2): Tablero => ({ ...tableroVacio(), revision, paginas: [p] });

describe("qué pide una página y por dónde", () => {
  const guardada = pagina([bloque("b1", consulta("p1")), bloque("b2", consulta("p2"), 3), bloque("t1", null, 6)]);

  it("lo guardado tal cual va por id; lo nuevo o cambiado, como consulta suelta; el texto no pide nada", () => {
    const editada = pagina([
      bloque("b1", consulta("p1")),
      bloque("b2", consulta("p9"), 3),
      bloque("b3", consulta("p3"), 9),
      bloque("t1", null, 6),
    ]);
    expect(pedidoDePagina(editada, conPagina(guardada))).toEqual({
      bloques: ["b1"],
      consultas: { b2: consulta("p9"), b3: consulta("p3") },
    });
  });

  it("sin documento guardado todo va como consulta suelta", () => {
    expect(pedidoDePagina(guardada, null)).toEqual({ bloques: [], consultas: { b1: consulta("p1"), b2: consulta("p2") } });
  });

  it("cada bloque pide su corte: la barra de la pregunta filtrada pide el total y la que no responde, también", () => {
    const p = pagina([
      bloque("b1", consulta("p1")),
      bloque("b2", consulta("sexo"), 3),
      bloque("b3", { ...consulta("p3"), cortes: false }, 6),
    ]);
    const filtro = [{ variable: "sexo", codigo: "2" }];
    expect(cortesDePagina(p, filtro)).toEqual({ b1: filtro, b2: [], b3: [] });
  });

  it("un bloque que un clic filtra pide su propio filtro, con las mismas reglas del corte (E5)", () => {
    const p = pagina([bloque("b1", consulta("p1")), bloque("b2", consulta("p2"), 3), bloque("b3", { ...consulta("p3"), cortes: false }, 6)]);
    const filtro = [{ variable: "sexo", codigo: "2" }];
    const clic = [...filtro, { variable: "distrito", codigo: "4" }];
    // b2 suma el clic; b3 no responde a los filtros y sigue pidiendo el total.
    expect(cortesDePagina(p, filtro, null, { b2: clic, b3: clic })).toEqual({ b1: filtro, b2: clic, b3: [] });
  });

  it("la caché separa la firma de las cifras y el corte: guardar una página o filtrar pide de nuevo", () => {
    const pedido = pedidoDePagina(guardada, conPagina(guardada));
    const a = claveDeResultado("b1", pedido, 2, []);
    expect(claveDeResultado("b1", pedido, 3, [])).not.toBe(a);
    expect(claveDeResultado("b1", pedido, 2, [{ variable: "sexo", codigo: "2" }])).not.toBe(a);
    expect(claveDeResultado("b1", pedido, 2, [])).toBe(a);
  });

  it("una consulta suelta se vuelve a pedir cuando cambia lo guardado: el motor la resuelve con el territorio guardado (D7)", () => {
    // Un mapa recién creado que todavía no está guardado tal cual: va como consulta suelta. Declarar el territorio en
    // Datos cambia lo guardado; con la misma clave, el mapa seguía diciendo "Sin territorio" hasta recargar.
    const nueva = pagina([bloque("b1", consulta("p1")), bloque("m1", consulta("distrito"), 3)]);
    const pedido = pedidoDePagina(nueva, conPagina(guardada));
    expect(Object.keys(pedido.consultas)).toEqual(["m1"]);
    const antes = claveDeResultado("m1", pedido, "sin-territorio", []);
    expect(claveDeResultado("m1", pedido, "con-territorio", [])).not.toBe(antes);
    expect(claveDeResultado("m1", pedido, "sin-territorio", [])).toBe(antes);
  });

  it("pide solo lo que falta, un pedido por corte; con todo en caché no pide nada (R resolvería todo el documento)", () => {
    const pedido = pedidoDePagina(guardada, conPagina(guardada));
    const filtro = [{ variable: "zona", codigo: "2" }];
    const cortes = { b1: filtro, b2: [] };
    const enCache = new Set([claveDeResultado("b1", pedido, 2, filtro)]);
    expect(loQueFalta(pedido, 2, cortes, (c) => enCache.has(c))).toEqual([{ bloques: ["b2"] }]);
    enCache.delete(claveDeResultado("b1", pedido, 2, filtro));
    expect(loQueFalta(pedido, 2, cortes, (c) => enCache.has(c))).toEqual([
      { bloques: ["b1"], corte: filtro },
      { bloques: ["b2"] },
    ]);
    enCache.add(claveDeResultado("b1", pedido, 2, filtro)).add(claveDeResultado("b2", pedido, 2, []));
    expect(loQueFalta(pedido, 2, cortes, (c) => enCache.has(c))).toEqual([]);
    expect(loQueFalta({ bloques: [], consultas: {} }, 2, {}, () => false)).toEqual([]);
  });

  it("un bloque a medio armar no entra al pedido: queda aparte, sin consulta suelta ni id", () => {
    const sinSegmento: Bloque = { ...bloque("m1", { ...consulta("p1"), medida: "cruce" }, 3), tipo: "mapa_calor" };
    const p = pagina([bloque("b1", consulta("p1")), sinSegmento]);
    expect(pedidoDePagina(p, null)).toEqual({ bloques: [], consultas: { b1: consulta("p1") }, incompletos: ["m1"] });
    const completo: Bloque = { ...sinSegmento, consulta: { ...consulta("p1"), medida: "cruce", cruce: "sexo" } };
    expect(pedidoDePagina(pagina([completo]), null).consultas.m1?.cruce).toBe("sexo");
  });

  it("junta lo resuelto por id y lo resuelto como consulta suelta", () => {
    expect(resultadosDeRespuesta({ revision: 2, resultados: { b1: null }, consultas: {} })).toEqual({ b1: null });
  });

  it("la Ficha técnica se pide: guardada por su id; sin guardar, con ficha: true y una sola vez", () => {
    const ficha: Bloque = { ...bloque("f1", null, 6), tipo: "ficha_tecnica" };
    const p = pagina([bloque("b1", consulta("p1")), ficha]);
    expect(pedidoDePagina(p, conPagina(p))).toEqual({ bloques: ["b1", "f1"], consultas: {} });
    const sinGuardar = pedidoDePagina(p, conPagina(pagina([bloque("b1", consulta("p1"))])));
    expect(sinGuardar).toEqual({ bloques: ["b1"], consultas: {}, fichas: ["f1"] });
    const filtro = [{ variable: "sexo", codigo: "2" }];
    expect(loQueFalta(sinGuardar, 2, { b1: filtro }, () => false)).toEqual([{ bloques: ["b1"], corte: filtro }, { ficha: true }]);
    // La ficha no depende del filtro: con ella en caché no se vuelve a pedir.
    expect(loQueFalta(sinGuardar, 2, { b1: filtro }, (c) => c === claveDeResultado("f1", sinGuardar, 2, filtro))).toEqual([{ bloques: ["b1"], corte: filtro }]);
  });
});

describe("varias bases: cada bloque se pide en su base (contrato E3, sección 15)", () => {
  const conBases = (t: Tablero, predeterminada: string | null): Tablero => ({ ...t, bases: { predeterminada, rotulos: {} } });
  const p = pagina([bloque("b1", consulta("p1")), bloque("b2", { ...consulta("p2"), base_datos: "docentes" }, 3)]);
  const guardado = conBases(conPagina(p), "estudiantes");

  it("lo guardado con su misma base va por id", () => {
    expect(pedidoDePagina(p, guardado, { documento: guardado })).toEqual({ bloques: ["b1", "b2"], consultas: {}, base: "estudiantes" });
  });

  it("si la página cambió de base y aún no se guardó, sus bloques van como consulta suelta con la base escrita", () => {
    const enDocentes = { ...p, base_datos: "docentes" };
    const documento = { ...guardado, paginas: [enDocentes] };
    expect(pedidoDePagina(enDocentes, guardado, { documento })).toEqual({
      // b2 ya era de docentes: sigue por id. b1 heredaba estudiantes y ahora hereda docentes.
      bloques: ["b2"],
      consultas: { b1: { ...consulta("p1"), base_datos: "docentes" } },
      base: "docentes",
    });
  });

  it("sin base fijada vale la activa: si cambia, lo guardado deja de servir", () => {
    const sinFijar = conBases(conPagina(p), null);
    expect(pedidoDePagina(p, sinFijar, { documento: sinFijar, activa: "estudiantes" }).bloques).toEqual(["b1", "b2"]);
    const fijado = conBases(sinFijar, "docentes");
    expect(pedidoDePagina(p, sinFijar, { documento: fijado, activa: "estudiantes" }).consultas.b1.base_datos).toBe("docentes");
  });

  it("un bloque que compara bases no recibe una base: cada parte trae la suya", () => {
    const compara: Consulta = { ...consulta("x"), variables: [], comparar_bases: [{ base_datos: "docentes", variable: "p1" }, { base_datos: "estudiantes", variable: "p9" }] };
    const pc = pagina([bloque("c1", compara)]);
    const doc = conBases(conPagina(pc), "estudiantes");
    expect(pedidoDePagina(pc, null, { documento: doc }).consultas.c1).toEqual(compara);
  });

  it("la ficha sin guardar se pide y se guarda por la base de su página", () => {
    const ficha: Bloque = { ...bloque("f1", null), tipo: "ficha_tecnica" };
    const pf = { ...pagina([ficha]), base_datos: "docentes" };
    const doc = conBases(conPagina(pf), "estudiantes");
    const pedido = pedidoDePagina(pf, null, { documento: doc });
    expect(pedido).toEqual({ bloques: [], consultas: {}, fichas: ["f1"], base: "docentes" });
    expect(claveDeResultado("f1", pedido, 2, [])).toBe("f|ficha|docentes");
    expect(loQueFalta(pedido, 2, {}, () => false)).toEqual([{ ficha: true, base_datos: "docentes" }]);
  });
});

describe("la caché no sobrevive a un cambio de base o de configuración de Analítica", () => {
  it("vaciarla sube la época: lo pedido antes ya no se guarda", () => {
    const antes = epocaDeResultados();
    olvidarResultados();
    expect(epocaDeResultados()).toBe(antes + 1);
  });

  it("escucha los avisos que la app emite al cambiar la base activa, la fuente de Analítica o lo codificado", () => {
    expect([...EVENTOS_QUE_OLVIDAN_RESULTADOS]).toEqual(["pulso:active-base-changed", "pulso:analitica-source-changed", "pulso:codif-source-changed"]);
    // Los avisos existen en la app: si alguno se renombra, la caché dejaría de enterarse.
    const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
    const emisores = [
      "features/carga/variablesBase/variablesBaseModel.ts",
      "features/codificacion/useCodifSource.ts",
    ].map((f) => readFileSync(path.join(raiz, f), "utf8")).join("\n");
    expect(emisores).toContain("pulso:analitica-source-changed");
    expect(emisores).toContain("pulso:codif-source-changed");
  });
});

