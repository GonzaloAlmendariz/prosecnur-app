import { describe, expect, it } from "vitest";

import { tableroParaR } from "../modelo/escenas";
import type { Escena } from "../modelo/tipos";
import {
  agrupacionesDelBloque,
  conBorrador,
  esquemaDeComposicion,
  filtroDeValor,
  IMAN,
  moverCaja,
  opcionesDeCifra,
  opcionesDeFiltro,
  LARGO_DISTINTIVO,
  ladosDePartida,
  nombresDelPlano,
  planoEnFilas,
  redimensionarCaja,
  segundosDe,
} from "./modeloDelArmado";
import { tableroDePrueba } from "./recorridosDePrueba";

const t = tableroDePrueba();
const escena = tableroParaR(t).recorridos[0].pasos.find((e) => e.id === "e_uno_texto") as Escena;

describe("modelo de la vista de armado", () => {
  it("el escenario dibuja el texto que se escribe; el borrador de otra escena no la toca", () => {
    expect(conBorrador(escena, { paso: escena.id, campo: "titular", texto: "Nuevo" }).titular).toBe("Nuevo");
    expect(conBorrador(escena, { paso: "otra", campo: "titular", texto: "Nuevo" })).toBe(escena);
    expect(conBorrador(escena, null)).toBe(escena);
  });

  it("los filtros de la escena son solo los declarados, con su categoría", () => {
    const categorias = (v: string) => (v === "E2_sex" ? [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }] : []);
    const ops = opcionesDeFiltro(t, categorias, (v) => (v === "E2_sex" ? "Sexo" : v));
    expect(ops.map((o) => o.rotulo)).toEqual(["Sexo: Hombre", "Sexo: Mujer"]);
    expect(filtroDeValor("E2_sex|2", ops)).toEqual({ variable: "E2_sex", codigo: "2" });
    expect(filtroDeValor("__total", ops)).toBeNull();
  });

  it("la cifra destacada ofrece la principal, cada opción y cada agrupación declarada (no suma nada)", () => {
    const b = t.paginas[0].bloques.find((x) => x.id === "b_confianza");
    const agrupaciones = b ? agrupacionesDelBloque(t, t.paginas[0], b) : [];
    expect(agrupaciones.map((a) => a.id)).toEqual(["favorable", "desfavorable"]);
    const ops = opcionesDeCifra([{ codigo: "1", etiqueta: "Nada" }, { codigo: "5", etiqueta: "Mucho" }], agrupaciones);
    expect(ops).toEqual([
      { codigo: null, rotulo: "Cifra principal", agrupacion: false },
      { codigo: "1", rotulo: "Nada", agrupacion: false },
      { codigo: "5", rotulo: "Mucho", agrupacion: false },
      { codigo: "favorable", rotulo: "De acuerdo", agrupacion: true },
      { codigo: "desfavorable", rotulo: "En desacuerdo", agrupacion: true },
    ]);
  });

  it("Comparación parte con una categoría por lado solo con el mismo gráfico en los dos; con dos distintos, sin filtro", () => {
    const par = [{ variable: "sexo", codigo: "1" }, { variable: "sexo", codigo: "2" }] as const;
    expect(ladosDePartida(1, par)).toEqual([[par[0]], [par[1]]]);
    expect(ladosDePartida(2, par)).toBeNull();
    expect(ladosDePartida(1, null)).toBeNull();
  });

  it("el plano de la página pone cada bloque en filas, en el orden de la página y sin que ninguno pise a otro", () => {
    const filas = planoEnFilas(t.paginas[0]);
    expect(filas.flatMap((f) => f.fichas).length).toBe(t.paginas[0].bloques.length);
    for (const f of filas) expect(f.fichas.reduce((s, x) => s + x.ancho, 0) + f.libre).toBe(12);
  });

  it("dos bloques montados en la página quedan en filas distintas y dos columnas apiladas se leen en orden", () => {
    const bloque = (id: string, fila: number, col: number, ancho: number, alto = 2) => ({ ...t.paginas[0].bloques[0], id, posicion: { fila, col, ancho, alto } });
    // "casos" (col 0, 3 de ancho) y "sexo" (fila 1, col 0, 6 de ancho) se pisan en la página: el plano los separa.
    const filas = planoEnFilas({ bloques: [bloque("sexo", 1, 0, 6), bloque("laboral", 0, 6, 6), bloque("casos", 0, 0, 3), bloque("mayoria", 3, 6, 6), bloque("actitudes", 8, 0, 12)] });
    expect(filas.map((f) => f.fichas.map((x) => x.id))).toEqual([["casos", "laboral"], ["sexo", "mayoria"], ["actitudes"]]);
    expect(filas[0].libre).toBe(3);
    expect(filas[2].libre).toBe(0);
  });

  it("los nombres que quedarían iguales se distinguen: por su enunciado o, si es el mismo, por el tipo de gráfico", () => {
    const n = nombresDelPlano([
      { id: "a", corto: "Sexo", completo: "¿Cuál es su sexo?", tipo: "Barras" },
      { id: "b", corto: "Sexo", completo: "¿Cuál es su sexo?", tipo: "Dona" },
      { id: "c", corto: "Mayoría de las personas", completo: "La mayoría de las personas que llegan al país buscan trabajo", tipo: "Barras" },
      { id: "d", corto: "Mayoría de las personas", completo: "La mayoría de las personas refugiadas pueden integrarse.", tipo: "Barras" },
      { id: "e", corto: "Casos", completo: "Casos", tipo: "Cifra destacada" },
      { id: "f", corto: "Casos", completo: "Casos", tipo: "Cifra destacada" },
    ]);
    expect(n.get("a")?.visible).toBe("Sexo, barras");
    expect(n.get("b")?.visible).toBe("Sexo, dona");
    expect(n.get("c")?.visible).not.toBe(n.get("d")?.visible);
    for (const id of ["c", "d"]) expect((n.get(id)?.visible ?? "").length).toBeLessThanOrEqual(LARGO_DISTINTIVO);
    for (const id of ["c", "d"]) expect(n.get(id)?.visible).not.toMatch(/[.,;:]$/);
    expect(n.get("d")?.completo).toBe("La mayoría de las personas refugiadas pueden integrarse.");
    expect([n.get("e")?.visible, n.get("f")?.visible]).toEqual(["Casos, cifra destacada 1", "Casos, cifra destacada 2"]);
    const visibles = [...n.values()].map((x) => x.visible.toLocaleLowerCase("es"));
    expect(new Set(visibles).size).toBe(visibles.length);
  });

  it("la miniatura de cada composición tiene tantas cajas como bloques, dentro de la zona", () => {
    expect(esquemaDeComposicion("uno-texto").cajas.length).toBe(1);
    expect(esquemaDeComposicion("uno-texto").texto).not.toBeNull();
    expect(esquemaDeComposicion("tres-principal").cajas.length).toBe(3);
    expect(esquemaDeComposicion("cuatro-principal").cajas.length).toBe(4);
    expect(esquemaDeComposicion("comparacion").cajas.length).toBe(2);
    for (const c of esquemaDeComposicion("cuatro-rejilla").cajas) expect(c.x >= 0 && c.y >= 0 && c.x + c.w <= 1.001 && c.y + c.h <= 1.001).toBe(true);
  });

  it("mover una caja la pega a la guía cercana y no la deja salir del margen seguro", () => {
    const caja = { x: 0.2, y: 0.2, ancho: 0.2, alto: 0.1 };
    // El centro queda cerca de 0.5: se pega al centro del área segura.
    const r = moverCaja(caja, 0.2 + IMAN / 2, 0);
    expect(r.caja.x).toBe(0.4);
    expect(r.guias).toEqual([{ eje: "x", en: 0.5 }]);
    expect(moverCaja(caja, 5, 5).caja).toMatchObject({ x: 0.8, y: 0.9 });
    expect(moverCaja(caja, -5, -5).caja).toMatchObject({ x: 0, y: 0 });
    // Se pega al borde de otra caja.
    const otra = { x: 0.6, y: 0.6, ancho: 0.1, alto: 0.1 };
    expect(moverCaja(caja, 0.205, 0.2, [otra]).caja.x).toBe(0.4);
  });

  it("agrandar no baja del mínimo ni sale del área", () => {
    expect(redimensionarCaja({ x: 0.9, y: 0.9, ancho: 0.05, alto: 0.05 }, 1, 1)).toEqual({ x: 0.9, y: 0.9, ancho: 0.1, alto: 0.1 });
    expect(redimensionarCaja({ x: 0.1, y: 0.1, ancho: 0.05, alto: 0.05 }, -1, -1)).toEqual({ x: 0.1, y: 0.1, ancho: 0.02, alto: 0.02 });
  });

  it("los segundos van de 2 a 120; vacío toma los de partida", () => {
    expect([segundosDe(""), segundosDe("1"), segundosDe("8"), segundosDe("400"), segundosDe("x")]).toEqual([null, 2, 8, 120, null]);
  });
});
