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
  planoDePagina,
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

  it("el plano de la página pone cada bloque en su lugar de la rejilla", () => {
    const { rectangulos } = planoDePagina(t.paginas[0]);
    expect(rectangulos.length).toBe(t.paginas[0].bloques.length);
    for (const r of rectangulos) {
      expect(r.x + r.w).toBeLessThanOrEqual(1.0001);
      expect(r.y + r.h).toBeLessThanOrEqual(1.0001);
    }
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
