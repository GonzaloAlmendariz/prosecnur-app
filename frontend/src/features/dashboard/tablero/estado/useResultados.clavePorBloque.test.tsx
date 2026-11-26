// @vitest-environment happy-dom
//
// La caché de resultados es por bloque y solo con lo que decide sus cifras (`claveDeCifras.ts`):
// - mover, redimensionar o retitular un bloque, y cambiar el tema o los logos, no vuelve a pedir nada;
// - cada campo que cambia cifras vuelve a pedir, y solo los bloques a los que les toca;
// - el resultado de una consulta suelta sirve después de guardar;
// - dos vistas que necesitan la misma cifra la piden una vez aunque el resto de su pedido sea distinto;
// - un pedido que ya nadie espera se cancela.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, Consulta, Filtro, Pagina, RespuestaResolver, Resultado, Tablero } from "../modelo/tipos";
import { olvidarResultados, useResultados, type BasesDelPedido } from "./useResultados";

const consulta = (variables: string[], extra: Partial<Consulta> = {}): Consulta => ({
  medida: "frecuencia", variables, cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...extra,
});
const bloque = (id: string, c: Consulta | null, extra: Partial<Bloque> = {}): Bloque => ({
  id, tipo: "barras", posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: c, aspecto: {}, interaccion: {}, animacion: {}, ...extra,
});
const pagina = (bloques: Bloque[], extra: Partial<Pagina> = {}): Pagina => ({ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques, ...extra });
const tablero = (p: Pagina, extra: Partial<Tablero> = {}): Tablero => ({ ...tableroVacio(), revision: 2, bases: { predeterminada: "estudiantes", rotulos: {} }, paginas: [p], ...extra });

const vacio = (): Resultado => ({ celdas: [], partes: [], avisos: [], base: 10 }) as unknown as Resultado;

type Enviado = { pedido: PedidoResolver; senal: AbortSignal | undefined };
let root: Root;
let enviados: Enviado[];
let pendientes: (() => void)[];
const cargas: Record<string, CargaDeBloque>[] = [];

const resolver = (pedido: PedidoResolver, opciones?: { signal?: AbortSignal }): Promise<RespuestaResolver> => {
  enviados.push({ pedido, senal: opciones?.signal });
  return new Promise((ok) => {
    const ids = [...(pedido.bloques ?? []), ...Object.keys(pedido.consultas ?? {})];
    const r = Object.fromEntries(ids.map((id) => [id, vacio()]));
    pendientes.push(() => ok({ revision: 1, resultados: pedido.bloques ? r : {}, consultas: pedido.consultas ? r : {} }));
  });
};
/** Ids pedidos desde la marca, por id de bloque o como consulta suelta. */
const pedidosDesde = (marca: number): string[] => enviados.slice(marca).flatMap((e) => [...(e.pedido.bloques ?? []), ...Object.keys(e.pedido.consultas ?? {})]).sort();

const SIN_FILTRO: Filtro[] = [];

type Vista = { p: Pagina; guardado: Tablero | null; documento?: Tablero | null; filtro?: Filtro[]; activa?: string | null; i?: number };
function Sonda({ p, guardado, documento, filtro = SIN_FILTRO, activa = null, i = 0 }: Vista) {
  const bases: BasesDelPedido | undefined = documento === undefined ? undefined : { documento, activa };
  cargas[i] = useResultados(p, guardado, filtro, null, resolver, undefined, undefined, bases).cargas;
  return null;
}

async function responder(): Promise<void> {
  await act(async () => {
    for (const ok of pendientes.splice(0)) ok();
    await Promise.resolve();
  });
}
/** Monta la página guardada tal cual y deja sus cifras en la caché. */
async function mostrar(vista: Vista): Promise<number> {
  await act(async () => root.render(<Sonda {...vista} />));
  await responder();
  return enviados.length;
}
async function cambiar(vista: Vista): Promise<void> {
  await act(async () => root.render(<Sonda {...vista} />));
  await responder();
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  enviados = [];
  pendientes = [];
  cargas.length = 0;
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
});

const B1 = bloque("b1", consulta(["p1"]));
const B2 = bloque("b2", consulta(["p2"]), { posicion: { col: 6, fila: 0, ancho: 6, alto: 4 } });
const P = pagina([B1, B2]);

describe("lo que no cambia cifras no vuelve a pedir", () => {
  const casos: [string, (t: Tablero) => Tablero][] = [
    ["mover un bloque", (t) => ({ ...t, paginas: [pagina([{ ...B1, posicion: { ...B1.posicion, fila: 8 } }, B2])] })],
    ["redimensionar un bloque", (t) => ({ ...t, paginas: [pagina([{ ...B1, posicion: { ...B1.posicion, ancho: 3, alto: 9 } }, B2])] })],
    ["retitular un bloque", (t) => ({ ...t, paginas: [pagina([{ ...B1, aspecto: { titulo: "Otro título" } }, B2])] })],
    ["cambiar el tipo de gráfico entre los que calculan igual", (t) => ({ ...t, paginas: [pagina([{ ...B1, tipo: "dona" }, B2])] })],
    ["renombrar la página", (t) => ({ ...t, paginas: [pagina([B1, B2], { nombre: "Otro nombre", icono: "mapa" })] })],
    ["cambiar el tema", (t) => ({ ...t, tema: { ...t.tema, acento: "#123456" } })],
    ["subir un logo", (t) => ({ ...t, identidad: { ...t.identidad, logos: [{ id: "l1" }] } as Tablero["identidad"] })],
    ["cambiar una paleta", (t) => ({ ...t, paletas: { estudiantes: { lista: { "1": "#000000" } } } })],
  ];
  it.each(casos)("%s", async (_nombre, editar) => {
    const guardado = tablero(P);
    const marca = await mostrar({ p: P, guardado, documento: guardado });
    expect(pedidosDesde(0)).toEqual(["b1", "b2"]);
    const antes = cargas[0].b1;
    // El cambio en el documento y, tras la pausa, el mismo cambio ya guardado con otra revisión.
    const editado = editar(guardado);
    await cambiar({ p: editado.paginas[0], guardado, documento: editado });
    await cambiar({ p: editado.paginas[0], guardado: { ...editado, revision: 3 }, documento: editado });
    expect(pedidosDesde(marca)).toEqual([]);
    expect(cargas[0].b1?.estado).toBe("listo");
    // La carga del bloque es el mismo objeto: un bloque con `memo` no se vuelve a dibujar.
    expect(cargas[0].b1).toBe(antes);
  });
});

describe("cada campo que cambia cifras vuelve a pedir", () => {
  const documento: [string, (t: Tablero) => Tablero][] = [
    ["los filtros declarados", (t) => ({ ...t, cortes: { ...t.cortes, variables: ["sexo"] } })],
    ["el mínimo de casos", (t) => ({ ...t, minimo_casos: { ...t.minimo_casos, suprimir: t.minimo_casos.suprimir + 1 } })],
    ["la protección", (t) => ({ ...t, proteccion: t.proteccion === "estricta" ? "aviso" : "estricta" })],
    ["mostrar los casos", (t) => ({ ...t, mostrar_casos: !t.mostrar_casos })],
    ["una agrupación", (t) => ({ ...t, agrupaciones: { estudiantes: { p9: [] } } })],
    ["una escala confirmada", (t) => ({ ...t, escalas: { estudiantes: { confirmadas: ["acuerdo"], descartadas: [] } } })],
    ["el territorio", (t) => ({ ...t, territorio: { estudiantes: { variable: "distrito" } } as unknown as Tablero["territorio"] })],
    ["un rótulo de pregunta", (t) => ({ ...t, rotulos: { estudiantes: { p9: "Corto" } } })],
    ["una pregunta excluida", (t) => ({ ...t, excluidas: { estudiantes: ["p9"] } })],
    ["la base predeterminada", (t) => ({ ...t, bases: { ...t.bases, predeterminada: "docentes" } })],
    ["el rótulo de una base", (t) => ({ ...t, bases: { ...t.bases, rotulos: { estudiantes: "Alumnado" } } })],
  ];
  it.each(documento)("del documento, %s: todos los bloques", async (_nombre, editar) => {
    const guardado = tablero(P);
    const marca = await mostrar({ p: P, guardado, documento: guardado });
    const editado = { ...editar(guardado), revision: 3 };
    await cambiar({ p: P, guardado: editado, documento: editado });
    expect(pedidosDesde(marca)).toEqual(["b1", "b2"]);
  });

  const deLaPagina: [string, Partial<Pagina>][] = [
    ["el filtro fijo de la página", { filtro: { variable: "sexo", codigo: "2" } }],
    ["la base de la página", { base_datos: "docentes" }],
  ];
  it.each(deLaPagina)("de la página, %s: sus bloques", async (_nombre, extra) => {
    const guardado = tablero(P);
    const marca = await mostrar({ p: P, guardado, documento: guardado });
    const p = pagina([B1, B2], extra);
    const editado = { ...guardado, paginas: [p], revision: 3 };
    await cambiar({ p, guardado: editado, documento: editado });
    expect(pedidosDesde(marca)).toEqual(["b1", "b2"]);
  });

  const deLaConsulta: [string, Partial<Consulta>][] = [
    ["la pregunta", { variables: ["p7"] }],
    ["la medida", { medida: "multiple" }],
    ["Comparar por", { medida: "cruce", cruce: "sexo" }],
    ["el filtro fijo del bloque", { filtro: { variable: "sexo", codigo: "2" } }],
    ["no responder a los filtros", { cortes: false }],
    ["comparar con el total", { comparar_total: true }],
    ["la base del bloque", { base_datos: "docentes" }],
  ];
  it.each(deLaConsulta)("de la consulta, %s: solo ese bloque", async (_nombre, extra) => {
    const guardado = tablero(P);
    const marca = await mostrar({ p: P, guardado, documento: guardado });
    const p = pagina([{ ...B1, consulta: { ...consulta(["p1"]), ...extra } }, B2]);
    const editado = { ...guardado, paginas: [p], revision: 3 };
    // Ya guardado: el bloque va por su id y su clave lleva la consulta nueva.
    await cambiar({ p, guardado: editado, documento: editado });
    expect(pedidosDesde(marca)).toEqual(["b1"]);
  });

  it("la opción que ubica un mapa de resultado (aspecto.codigo): solo el mapa", async () => {
    const mapa = bloque("m1", consulta(["p1"]), { tipo: "mapa_resultado", aspecto: { codigo: "1", titulo: "Mapa" } });
    const p = pagina([mapa, B2]);
    const guardado = tablero(p);
    const marca = await mostrar({ p, guardado, documento: guardado });
    const otra = pagina([{ ...mapa, aspecto: { codigo: "2", titulo: "Mapa" } }, B2]);
    const editado = { ...guardado, paginas: [otra], revision: 3 };
    await cambiar({ p: otra, guardado: editado, documento: editado });
    expect(pedidosDesde(marca)).toEqual(["m1"]);
  });

  it("pasar de un gráfico a un mapa con la misma consulta: el motor lo calcula por otro camino", async () => {
    const guardado = tablero(P);
    const marca = await mostrar({ p: P, guardado, documento: guardado });
    const p = pagina([{ ...B1, tipo: "areas" }, B2]);
    const editado = { ...guardado, paginas: [p], revision: 3 };
    await cambiar({ p, guardado: editado, documento: editado });
    expect(pedidosDesde(marca)).toEqual(["b1"]);
  });

  it("la ficha técnica con todas las bases (aspecto.todas_las_bases)", async () => {
    const ficha = bloque("f1", null, { tipo: "ficha_tecnica" });
    const p = pagina([ficha, B2]);
    const guardado = tablero(p);
    const marca = await mostrar({ p, guardado, documento: guardado });
    const otra = pagina([{ ...ficha, aspecto: { todas_las_bases: true } }, B2]);
    const editado = { ...guardado, paginas: [otra], revision: 3 };
    await cambiar({ p: otra, guardado: editado, documento: editado });
    expect(pedidosDesde(marca)).toEqual(["f1"]);
  });

  it("la base activa del estudio y el filtro del lector", async () => {
    // Sin base fijada en el documento, la activa decide con cuál se calcula.
    const guardado = tablero(P, { bases: { predeterminada: null, rotulos: {} } });
    let marca = await mostrar({ p: P, guardado, documento: guardado, activa: "estudiantes" });
    await cambiar({ p: P, guardado, documento: guardado, activa: "docentes" });
    expect(pedidosDesde(marca)).toEqual(["b1", "b2"]);
    marca = enviados.length;
    const conFiltro = { ...guardado, cortes: { ...guardado.cortes, variables: ["sexo"] } };
    await cambiar({ p: P, guardado: conFiltro, documento: conFiltro, activa: "docentes" });
    marca = enviados.length;
    await cambiar({ p: P, guardado: conFiltro, documento: conFiltro, activa: "docentes", filtro: [{ variable: "sexo", codigo: "2" }] });
    expect(pedidosDesde(marca)).toEqual(["b1", "b2"]);
  });

  it("con protección estricta, el cruce de otro bloque cambia la red entre estados: se piden todos; con aviso, solo el que cambió", async () => {
    for (const proteccion of ["estricta", "aviso"] as const) {
      olvidarResultados();
      const guardado = tablero(P, { proteccion });
      const marca = await mostrar({ p: P, guardado, documento: guardado });
      const p = pagina([B1, { ...B2, consulta: consulta(["p2"], { medida: "cruce", cruce: "sexo" }) }]);
      const editado = { ...guardado, paginas: [p], revision: 3 };
      await cambiar({ p, guardado: editado, documento: editado });
      expect(pedidosDesde(marca)).toEqual(proteccion === "estricta" ? ["b1", "b2"] : ["b2"]);
    }
  });
});

describe("un cambio no dispara una cadena de pedidos", () => {
  it("el resultado de la consulta suelta sirve después de guardar: el bloque no se vuelve a pedir", async () => {
    const guardado = tablero(P);
    const marca = await mostrar({ p: P, guardado, documento: guardado });
    // Cambia la pregunta de b1: todavía no está guardado y va como consulta suelta.
    const p = pagina([{ ...B1, consulta: consulta(["p7"]) }, B2]);
    const editado = { ...guardado, paginas: [p] };
    await cambiar({ p, guardado, documento: editado });
    expect(enviados.slice(marca).map((e) => Object.keys(e.pedido.consultas ?? {}))).toEqual([["b1"]]);
    const antes = cargas[0].b1;
    // Llega el guardado: el bloque ya va por su id.
    await cambiar({ p, guardado: { ...editado, revision: 3 }, documento: editado });
    expect(pedidosDesde(marca)).toEqual(["b1"]);
    expect(cargas[0].b1).toBe(antes);
  });

  it("un mapa o un bloque de una página con filtro fijo sí se vuelven a pedir al guardar: el motor los calcula con el documento", async () => {
    const mapa = bloque("m1", consulta(["p1"]), { tipo: "mapa_resultado", aspecto: { codigo: "1" } });
    for (const [p0, cambiado] of [
      [pagina([mapa]), pagina([{ ...mapa, consulta: consulta(["p7"]) }])],
      [pagina([B1], { filtro: { variable: "sexo", codigo: "2" } }), pagina([{ ...B1, consulta: consulta(["p7"]) }], { filtro: { variable: "sexo", codigo: "2" } })],
    ] as const) {
      olvidarResultados();
      const guardado = tablero(p0);
      const marca = await mostrar({ p: p0, guardado, documento: guardado });
      const editado = { ...guardado, paginas: [cambiado] };
      await cambiar({ p: cambiado, guardado, documento: editado });
      await cambiar({ p: cambiado, guardado: { ...editado, revision: 3 }, documento: editado });
      expect(enviados.slice(marca)).toHaveLength(2);
    }
  });

  it("dos vistas que necesitan el mismo bloque lo piden una vez, aunque una pida además otros", async () => {
    const guardado = tablero(P);
    await act(async () =>
      root.render(
        <>
          <Sonda p={P} guardado={guardado} documento={guardado} i={0} />
          <Sonda p={pagina([B1])} guardado={guardado} documento={guardado} i={1} />
        </>,
      ),
    );
    expect(pedidosDesde(0)).toEqual(["b1", "b2"]);
    await responder();
    expect(cargas[0].b1?.estado).toBe("listo");
    expect(cargas[1].b1?.estado).toBe("listo");
    expect(pedidosDesde(0)).toEqual(["b1", "b2"]);
  });

  it("volver a dibujar mientras el pedido está en camino no lo repite ni lo cancela", async () => {
    const guardado = tablero(P);
    await act(async () => root.render(<Sonda p={P} guardado={guardado} documento={guardado} />));
    // Un arrastre: el documento cambia en cada cuadro y ninguna cifra cambia.
    for (let fila = 1; fila <= 5; fila += 1) {
      const movido = { ...guardado, paginas: [pagina([{ ...B1, posicion: { ...B1.posicion, fila } }, B2])] };
      await act(async () => root.render(<Sonda p={movido.paginas[0]} guardado={guardado} documento={movido} />));
    }
    expect(enviados).toHaveLength(1);
    expect(enviados[0].senal?.aborted).toBe(false);
    await responder();
    expect(cargas[0].b1?.estado).toBe("listo");
  });

  it("un pedido que ya nadie espera se cancela: cambiar de pregunta dos veces seguidas deja vivo solo el último", async () => {
    const guardado = tablero(pagina([B1]));
    await mostrar({ p: guardado.paginas[0], guardado, documento: guardado });
    const marca = enviados.length;
    const con = (v: string) => pagina([{ ...B1, consulta: consulta([v]) }]);
    await act(async () => root.render(<Sonda p={con("p7")} guardado={guardado} documento={{ ...guardado, paginas: [con("p7")] }} />));
    await act(async () => root.render(<Sonda p={con("p8")} guardado={guardado} documento={{ ...guardado, paginas: [con("p8")] }} />));
    const [primero, segundo] = enviados.slice(marca);
    expect(primero.senal?.aborted).toBe(true);
    expect(segundo.senal?.aborted).toBe(false);
    await responder();
    expect(cargas[0].b1?.estado).toBe("listo");
  });
});
