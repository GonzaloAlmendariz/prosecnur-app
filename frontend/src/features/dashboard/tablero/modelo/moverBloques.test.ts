import { describe, expect, it } from "vitest";

import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { documentoParaR } from "../../../../api/dashboardTablero";
import { cambiosEnElDestino, copiarBloquesAPagina, escenasQueLosUsan, moverBloquesAPagina } from "./moverBloques";
import { normalizarTablero } from "./normalizar";
import { choca } from "./rejilla";
import type { Bloque, Pagina, Tablero } from "./tipos";

const t0 = tableroDePrueba();
const PANORAMA = "p_panorama";
const COMPARACIONES = "p_comparaciones";
const pagina = (t: Tablero, id: string): Pagina => t.paginas.find((p) => p.id === id)!;
const bloque = (t: Tablero, id: string): Bloque => t.paginas.flatMap((p) => p.bloques).find((b) => b.id === id)!;
const sinSolapes = (p: Pagina) => p.bloques.every((a, i) => p.bloques.every((b, j) => i === j || !choca(a.posicion, b.posicion)));
const lugares = (p: Pagina) => Object.fromEntries(p.bloques.map((b) => [b.id, b.posicion]));
const fija = (n: number) => () => n;
/** El motor acepta el documento: pasa por el mismo normalizador que el guardado. */
const guardable = (t: Tablero) => expect(() => normalizarTablero(documentoParaR(t))).not.toThrow();

/** Dos páginas con bloques sueltos que ninguna escena usa, con reglas de clic entre ellos. */
function conSueltos(): Tablero {
  const suelto = (id: string, col: number, fila: number, destinos: Record<string, string> = {}): Bloque => ({
    ...JSON.parse(JSON.stringify(bloque(t0, "b_legitimidad"))) as Bloque,
    id,
    tipo: "barras",
    posicion: { col, fila, ancho: 4, alto: 3 },
    consulta: { ...bloque(t0, "b_legitimidad").consulta!, medida: "frecuencia", variables: ["A1_legitimate"], cruce: null },
    aspecto: { titulo: `Título de ${id}`, formato: { decimales: 1 } },
    interaccion: Object.keys(destinos).length ? { modo: "resalta", destinos } : {},
  });
  const p = pagina(t0, PANORAMA);
  return {
    ...t0,
    paginas: t0.paginas.map((x) =>
      x.id === PANORAMA ? { ...p, bloques: [...p.bloques, suelto("s1", 0, 11, { s2: "filtra", b_sexo: "ignora" }), suelto("s2", 4, 11, { s1: "filtra" }), suelto("s3", 8, 11, { s1: "ignora", s2: "filtra" })] } : x,
    ),
  };
}

describe("copiar a otra página", () => {
  it("la copia lleva consulta, formato e interacción, con un id que nadie usa, y el original no cambia", () => {
    const t = conSueltos();
    const r = copiarBloquesAPagina(t, PANORAMA, COMPARACIONES, ["s1"]);
    expect(r.ids).toHaveLength(1);
    expect(bloque(t, r.ids[0])).toBeUndefined();
    const copia = bloque(r.documento, r.ids[0]);
    expect(copia.aspecto).toEqual(bloque(t, "s1").aspecto);
    expect(copia.consulta).toEqual(bloque(t, "s1").consulta);
    expect(pagina(r.documento, PANORAMA)).toEqual(pagina(t, PANORAMA));
    // No comparten objetos: cambiar el formato de una no cambia la otra.
    expect(copia.aspecto).not.toBe(bloque(t, "s1").aspecto);
    guardable(r.documento);
  });

  it("el destino conserva cada uno de sus lugares y no hay solapes", () => {
    const t = conSueltos();
    for (const ids of [["s1"], ["s1", "s2"], ["s1", "s2", "s3"], ["b_cifras", "b_mapa"]]) {
      const antes = lugares(pagina(t, COMPARACIONES));
      const r = copiarBloquesAPagina(t, PANORAMA, COMPARACIONES, ids);
      const p = pagina(r.documento, COMPARACIONES);
      expect(lugares(p)).toMatchObject(antes);
      expect(sinSolapes(p)).toBe(true);
      expect(p.bloques).toHaveLength(pagina(t, COMPARACIONES).bloques.length + ids.length);
    }
  });

  it("varios conservan la disposición que tenían entre ellos", () => {
    const t = conSueltos();
    const r = copiarBloquesAPagina(t, PANORAMA, COMPARACIONES, ["s3", "s1", "s2"]);
    const lugar = r.ids.map((id) => bloque(r.documento, id).posicion);
    expect(lugar.map((p) => p.col)).toEqual([0, 4, 8]);
    expect(new Set(lugar.map((p) => p.fila)).size).toBe(1);
  });

  it("un id al azar repetido, también el de un gráfico propio de un recorrido, no choca", () => {
    const t = conSueltos();
    const primera = copiarBloquesAPagina(t, PANORAMA, COMPARACIONES, ["s1"], null, fija(0.5));
    const propio = primera.ids[0];
    const conPropio: Tablero = { ...t, recorridos: t.recorridos.map((r) => ({ ...r, graficos: r.graficos.map((g) => ({ ...g, id: propio })) })) };
    const r = copiarBloquesAPagina(conPropio, PANORAMA, COMPARACIONES, ["s1", "s2"], null, fija(0.5));
    expect(r.ids).not.toContain(propio);
    expect(new Set(r.ids).size).toBe(2);
  });

  it("las reglas de clic siguen a los bloques que van juntos y sueltan a los que se quedan", () => {
    const t = conSueltos();
    const r = copiarBloquesAPagina(t, PANORAMA, COMPARACIONES, ["s1", "s2"]);
    const [c1, c2] = r.ids;
    expect(bloque(r.documento, c1).interaccion).toEqual({ modo: "resalta", destinos: { [c2]: "filtra" } });
    expect(bloque(r.documento, c2).interaccion).toEqual({ modo: "resalta", destinos: { [c1]: "filtra" } });
    const sola = copiarBloquesAPagina(t, PANORAMA, COMPARACIONES, ["s2"]);
    expect(bloque(sola.documento, sola.ids[0]).interaccion).toEqual({ modo: "resalta" });
  });

  it("un bloque que usa una escena se copia: las escenas y los gráficos propios quedan como estaban", () => {
    const r = copiarBloquesAPagina(t0, PANORAMA, COMPARACIONES, ["b_confianza"]);
    expect(r.ids).toHaveLength(1);
    expect(r.documento.recorridos).toBe(t0.recorridos);
    guardable(r.documento);
  });

  it("a su misma página, o sin bloques, no cambia nada", () => {
    expect(copiarBloquesAPagina(t0, PANORAMA, PANORAMA, ["b_sexo"])).toEqual({ documento: t0, ids: [] });
    expect(copiarBloquesAPagina(t0, PANORAMA, COMPARACIONES, ["no_esta"]).documento).toBe(t0);
    expect(() => copiarBloquesAPagina(t0, PANORAMA, "p_no", ["b_sexo"])).toThrow();
  });
});

describe("mover a otra página", () => {
  it("el bloque se va con su id, formato y consulta; las dos páginas quedan sin solapes", () => {
    const t = conSueltos();
    const antes = lugares(pagina(t, COMPARACIONES));
    const r = moverBloquesAPagina(t, PANORAMA, COMPARACIONES, ["s1"]);
    expect(r).toMatchObject({ ids: ["s1"], escenas: 0 });
    expect(pagina(r.documento, PANORAMA).bloques.some((b) => b.id === "s1")).toBe(false);
    expect(bloque(r.documento, "s1")).toMatchObject({ aspecto: bloque(t, "s1").aspecto, consulta: bloque(t, "s1").consulta });
    expect(lugares(pagina(r.documento, COMPARACIONES))).toMatchObject(antes);
    for (const p of r.documento.paginas) expect(sinSolapes(p)).toBe(true);
    expect(r.documento.recorridos).toBe(t.recorridos);
    guardable(r.documento);
  });

  it("los que se quedan sueltan las reglas de clic hacia el que se fue", () => {
    const r = moverBloquesAPagina(conSueltos(), PANORAMA, COMPARACIONES, ["s1"]);
    expect(bloque(r.documento, "s1").interaccion).toEqual({ modo: "resalta" });
    expect(bloque(r.documento, "s2").interaccion).toEqual({ modo: "resalta" });
    expect(bloque(r.documento, "s3").interaccion).toEqual({ modo: "resalta", destinos: { s2: "filtra" } });
  });

  it("un bloque que usa una escena no se mueve, ni solo ni con otros, y dice cuántas son", () => {
    const t = conSueltos();
    expect(escenasQueLosUsan(t, ["s1"])).toBe(0);
    const solo = moverBloquesAPagina(t, PANORAMA, COMPARACIONES, ["b_mapa"]);
    expect(solo).toMatchObject({ ids: [], escenas: 2 });
    expect(solo.documento).toBe(t);
    expect(moverBloquesAPagina(t, PANORAMA, COMPARACIONES, ["s1", "b_mapa"]).documento).toBe(t);
  });

  it("también en la vista general de la página: la escena nombra el bloque", () => {
    expect(moverBloquesAPagina(t0, COMPARACIONES, PANORAMA, ["b_empleo"])).toMatchObject({ ids: [], escenas: 1 });
  });

  it("una página puede quedar sin bloques", () => {
    const vacia: Tablero = { ...t0, paginas: [...t0.paginas, { id: "p-x", nombre: "Sola", icono: "", base_datos: null, filtro: null, bloques: [{ ...bloque(conSueltos(), "s1"), posicion: { col: 0, fila: 0, ancho: 4, alto: 3 } }] }] };
    const r = moverBloquesAPagina(vacia, "p-x", COMPARACIONES, ["s1"]);
    expect(pagina(r.documento, "p-x").bloques).toEqual([]);
    guardable(r.documento);
  });
});

describe("lo que cambia en la página de destino", () => {
  it("el filtro fijo de la otra página, al entrar y al salir", () => {
    const t = conSueltos();
    expect(cambiosEnElDestino(t, PANORAMA, COMPARACIONES, ["s1"])).toEqual({ filtro: { antes: null, despues: { variable: "E2_sex", codigo: "2" } }, bases: [] });
    expect(cambiosEnElDestino(t, COMPARACIONES, PANORAMA, ["b_legitimidad"])).toEqual({ filtro: { antes: { variable: "E2_sex", codigo: "2" }, despues: null }, bases: [] });
  });

  it("un bloque sin cifras, o con su propio filtro de la misma pregunta, no cambia", () => {
    expect(cambiosEnElDestino(t0, COMPARACIONES, PANORAMA, ["b_nota"])).toEqual({ filtro: null, bases: [] });
    const t = conSueltos();
    const conFiltro: Tablero = { ...t, paginas: t.paginas.map((p) => ({ ...p, bloques: p.bloques.map((b) => (b.id === "s1" ? { ...b, consulta: { ...b.consulta!, filtro: { variable: "E2_sex", codigo: "1" } } } : b)) })) };
    expect(cambiosEnElDestino(conFiltro, PANORAMA, COMPARACIONES, ["s1"]).filtro).toBeNull();
  });

  it("otra base: el bloque conserva la suya, escrita, y el filtro de la página de otra base no le llega", () => {
    const t = conSueltos();
    const otra: Tablero = { ...t, paginas: t.paginas.map((p) => (p.id === COMPARACIONES ? { ...p, base_datos: "Segunda ola" } : p)) };
    expect(cambiosEnElDestino(otra, PANORAMA, COMPARACIONES, ["s1"])).toEqual({ filtro: null, bases: ["Monitoreo territorial"] });
    const copia = copiarBloquesAPagina(otra, PANORAMA, COMPARACIONES, ["s1"]);
    expect(bloque(copia.documento, copia.ids[0]).consulta?.base_datos).toBe("Monitoreo territorial");
    expect(bloque(moverBloquesAPagina(otra, PANORAMA, COMPARACIONES, ["s1"]).documento, "s1").consulta?.base_datos).toBe("Monitoreo territorial");
    // En la misma base no se escribe nada: el bloque sigue heredando la de su página.
    expect(bloque(moverBloquesAPagina(t, PANORAMA, COMPARACIONES, ["s1"]).documento, "s1").consulta?.base_datos).toBeNull();
  });
});
