/**
 * Qué dibuja una escena y qué cifras pide, sobre el fixture que comparten R y TypeScript
 * (`documento-v1-completo.json`): cada composición con sus entradas, los grupos de carga, "comparar
 * por" en un bloque comparable y en uno que no, los gráficos propios y la cifra destacada.
 */
import { describe, expect, it } from "vitest";

import type { Escena } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { escenasDelRecorrido, PAGINA_DE_PROPIOS, resolverEscena } from "./entradas";

const t = tableroDePrueba();
const r = t.recorridos[0];
const escenas = escenasDelRecorrido(t, r);
const porId = (id: string): Escena => {
  const e = escenas.find((x) => x.id === id);
  if (!e) throw new Error(id);
  return e;
};

describe("escena resuelta", () => {
  it("cada escena de bloques resuelve sus entradas; las de clase, ninguna", () => {
    for (const e of escenas) {
      const x = resolverEscena(t, r, e);
      if (e.clase) {
        expect(x.entradas, e.id).toHaveLength(0);
        expect(x.grupos, e.id).toHaveLength(0);
      } else {
        expect(x.entradas.map((y) => y.entrada.bloque).sort(), e.id).toEqual(e.encuadre.bloques.map((b) => b.bloque).sort());
        expect(x.entradas.every((y) => y.original !== null), e.id).toBe(true);
      }
    }
  });

  it("el principal va primero; en una comparación, el lado a", () => {
    const tres = resolverEscena(t, r, { ...porId("e_tres_principal"), encuadre: { ...porId("e_tres_principal").encuadre, principal: "b_confianza" } });
    expect(tres.entradas[0].entrada.bloque).toBe("b_confianza");
    const comp = resolverEscena(t, r, porId("e_comparacion_filtros"));
    expect(comp.entradas.map((y) => y.entrada.lado)).toEqual(["a", "b"]);
    // El mismo bloque en dos estados: dos claves y dos grupos (uno por filtro de lado).
    expect(new Set(comp.entradas.map((y) => y.clave)).size).toBe(2);
  });

  it("el filtro de cada entrada es el de la escena más el de su lado, que lo reemplaza en la misma pregunta", () => {
    const e = porId("e_comparacion_bloques");
    const x = resolverEscena(t, r, e);
    for (const y of x.entradas) {
      const variables = y.filtro.map((f) => f.variable);
      expect(new Set(variables).size).toBe(variables.length);
      for (const f of y.entrada.filtro) expect(y.filtro).toContainEqual(f);
    }
  });

  it("comparar: un bloque comparable pasa a su consulta comparada y se pide aparte; uno que no, se dibuja sin comparar y dice por qué", () => {
    const e = porId("e_dos_lado");
    expect(e.estado.comparar).toBe("M3_edu");
    const x = resolverEscena(t, r, e);
    for (const y of x.entradas) {
      expect(y.comparado, y.clave).toBe(true);
      expect(y.vista?.consulta?.cruce).toBe("M3_edu");
      expect(y.vista?.consulta?.medida).toBe("cruce");
      const grupo = x.grupos.find((g) => g.clave === y.carga?.grupo);
      expect(grupo?.comparado).toBe(true);
      // El bloque que se pide es el comparado (su consulta, no la guardada).
      expect(grupo?.pagina.bloques.find((b) => b.id === y.entrada.bloque)?.consulta?.cruce).toBe("M3_edu");
    }
    // Un gráfico que compara bases no se compara por una pregunta: se dibuja sin comparar y dice por qué.
    const conOlas = resolverEscena(t, r, { ...e, encuadre: { ...e.encuadre, bloques: [...e.encuadre.bloques.slice(0, 1), { bloque: "b_dos_olas", lado: null, filtro: [], forma: null, item: null, tramo: null }] } });
    const olas = conOlas.entradas.find((y) => y.entrada.bloque === "b_dos_olas");
    expect(olas?.comparado).toBe(false);
    expect(olas?.sinComparar).toBe("compara_bases");
    expect(olas?.vista?.consulta?.cruce ?? null).toBeNull();
  });

  it("comparar: cada comparado pide además el gráfico sin comparar con su filtro (su Total) y apaga comparar con el total", () => {
    const e = porId("e_dos_lado");
    // Con "comparar con el total" pedido en el documento: al comparar se apaga, para no tener dos "Total" distintos.
    const conTotal = { ...t, paginas: t.paginas.map((p) => ({ ...p, bloques: p.bloques.map((b) => (b.consulta ? { ...b, consulta: { ...b.consulta, comparar_total: true } } : b)) })) };
    const x = resolverEscena(conTotal, r, e);
    for (const y of x.entradas) {
      expect(y.vista?.consulta?.comparar_total, y.clave).toBe(false);
      const pedido = x.grupos.find((g) => g.clave === y.carga?.grupo)?.pagina.bloques.find((b) => b.id === y.entrada.bloque);
      expect(pedido?.consulta?.comparar_total).toBe(false);
      // El Total: el bloque tal como está en el documento, en un grupo sin comparar, con el mismo filtro.
      const grupoTotal = x.grupos.find((g) => g.clave === y.total?.grupo);
      expect(grupoTotal?.comparado).toBe(false);
      expect(grupoTotal?.pagina.bloques.find((b) => b.id === y.entrada.bloque)?.consulta?.cruce ?? null).toBeNull();
      expect(grupoTotal?.filtro).toEqual(x.grupos.find((g) => g.clave === y.carga?.grupo)?.filtro);
      expect(y.vistaSinComparar?.consulta?.cruce ?? null).toBeNull();
    }
    // Los grupos del Total van al final: no desplazan a los de siempre del tope de la escena.
    const ultimos = x.grupos.slice(-new Set(x.entradas.map((y) => y.total?.grupo)).size);
    expect(ultimos.every((g) => !g.comparado)).toBe(true);
  });

  it("sin comparar, ninguna entrada pide un Total", () => {
    const x = resolverEscena(t, r, porId("e_tres_principal"));
    expect(x.entradas.every((y) => !y.total)).toBe(true);
  });

  it("un gráfico propio se pide en el grupo de los gráficos propios, que no es una página del documento", () => {
    const x = resolverEscena(t, r, porId("e_propio"));
    const g = x.grupos.find((y) => y.propio);
    expect(g).toBeDefined();
    expect(g?.pagina.id.startsWith(PAGINA_DE_PROPIOS)).toBe(true);
    expect(t.paginas.some((p) => p.id === g?.pagina.id)).toBe(false);
    expect(g?.pagina.bloques.map((b) => b.id)).toEqual(["g_trabajo"]);
    // Gráfico propio y bloque de página en la misma escena: dos grupos.
    const mixto = resolverEscena(t, r, porId("e_dos_sobre"));
    expect(mixto.grupos.map((y) => y.propio).sort()).toEqual([false, true]);
  });

  it("la cifra destacada se lee del bloque sin comparar, con el filtro de la escena, y elige su código", () => {
    const e = porId("e_uno_texto");
    const x = resolverEscena(t, r, e);
    const cifra = x.cifras[0];
    expect(cifra.bloque?.tipo).toBe("cifra");
    if (cifra.elemento.codigo !== null) expect(cifra.bloque?.aspecto.codigo).toBe(cifra.elemento.codigo);
    const comparada = resolverEscena(t, r, { ...e, estado: { ...e.estado, comparar: "M3_edu" } });
    const grupoCifra = comparada.grupos.find((g) => g.clave === comparada.cifras[0].carga?.grupo);
    expect(grupoCifra?.comparado).toBe(false);
    expect(grupoCifra?.filtro).toEqual(e.estado.filtro);
  });

  it("la vista general de la página suma, atenuados, los bloques que no lista", () => {
    const e = porId("e_pagina");
    const x = resolverEscena(t, r, e);
    const pagina = t.paginas.find((p) => p.id === e.encuadre.pagina);
    expect(x.entradas.length + x.restoDePagina.length).toBe(pagina?.bloques.length);
  });

  it("ninguna escena pide más grupos que los que la fuente admite", () => {
    for (const e of escenas) expect(resolverEscena(t, r, e).grupos.length, e.id).toBeLessThanOrEqual(4);
  });
});
