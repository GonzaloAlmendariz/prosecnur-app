/**
 * La escena de cada paso: con un gráfico en foco pide solo lo que se ve, conserva su clave (para volar) y el filtro de su
 * lado; guardarla la deja como la acepta el documento, sin cambiar su forma.
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import { resolverEscena } from "./entradas";
import { rotuloPropioDelFiltro } from "../modelo/bases";
import { conFiltro, conTarjeta, conTraido, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "../modelo/consultasEnVivo";
import { guardarLoEnVivo } from "../modelo/escenaDeLoEnVivo";
import { escenaDelPaso, escenaParaGuardar } from "./escenaDelPaso";
import { PASO_DEL_GUION, type Paso } from "../modelo/exploracion";
import type { Escena } from "../modelo/tipos";
import { validarEscena } from "../modelo/validarEscena";

const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO_VIVO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO_VIVO, recorrido: TABLERO_VIVO.recorridos[0], activa: null, preguntas, nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const foco = (clave: string, cambios: Partial<Paso> = {}): Paso => ({ ...PASO_DEL_GUION, disposicion: { tipo: "foco", clave }, ...cambios });
const pedidos = (e: ReturnType<typeof escenaDelPaso>) => resolverEscena(TABLERO_VIVO, e.recorrido, e.escena).grupos.flatMap((g) => g.pagina.bloques.map((b) => b.id));
const entrada = (bloque: string, lado: "a" | "b" | null, codigo?: string) => ({ bloque, lado, filtro: codigo ? [{ variable: "E_dist", codigo }] : [], forma: null, item: null, tramo: null });

describe("la escena de un paso", () => {
  it("en el guion es la escena del guion, tal cual", () => {
    expect(escenaDelPaso(ctx, escena("s-vivienda"), PASO_DEL_GUION, 3).escena).toBe(escena("s-vivienda"));
  });

  it("en foco pide solo las cifras del gráfico a la vista", () => {
    expect(pedidos(escenaDelPaso(ctx, escena("s-vivienda"), PASO_DEL_GUION, 1))).toEqual(["b_viv", "b_lab"]);
    const e = escenaDelPaso(ctx, escena("s-vivienda"), foco("u~b_lab"), 1);
    expect(pedidos(e)).toEqual(["b_lab"]);
    expect(e.titulo).toBe("Situación laboral");
    expect(e.enfocables.map((g) => [g.clave, g.tipo])).toEqual([["u~b_viv", "dona"], ["u~b_lab", "barras"]]);
    expect(e.escena.id).not.toBe("s-vivienda");
  });

  it("en foco se retiran la cifra destacada, el apoyo, la anotación y la opción resaltada del guion; las condiciones siguen", () => {
    const e = escenaDelPaso(ctx, escena("s-seguridad"), foco("u~b_seg", { condiciones: conFiltro(SIN_VIVO, { variable: "E_sex", codigo: "2" }) }), 1).escena;
    expect(e.elementos).toEqual([]);
    expect(e.apoyo).toBe("");
    expect(e.estado).toMatchObject({ filtro: [{ variable: "E_sex", codigo: "2" }], resaltada: null });
  });

  it("vale con 1, 2, 3 gráficos, con uno traído y en la vista general (solo los encendidos)", () => {
    for (const [id, n] of [["s-laboral", 1], ["s-vivienda", 2], ["s-confianza", 3], ["s-pagina", 2]] as const) expect(escenaDelPaso(ctx, escena(id), PASO_DEL_GUION, 1).enfocables).toHaveLength(n);
    const traido = conTraido(SIN_VIVO, "V_viv");
    const e = escenaDelPaso(ctx, escena("s-laboral"), foco(`u~${traido.traidos[0].id}`, { condiciones: traido }), 1);
    expect(e.paso.disposicion.tipo).toBe("foco");
    expect(e.escena.encuadre.bloques.map((b) => b.bloque)).toEqual([traido.traidos[0].id]);
  });

  it("una escena sin gráficos no tiene nada que enfocar", () => {
    expect(escenaDelPaso(ctx, escena("s-portada"), PASO_DEL_GUION, 1).enfocables).toEqual([]);
  });

  it("en una comparación cada lado conserva su clave y su filtro, y se nombra con él", () => {
    const base = escena("s-vivienda");
    const comparada: Escena = { ...base, composicion: "comparacion", encuadre: { ...base.encuadre, bloques: [entrada("b_lab", "a", "1"), entrada("b_lab", "b", "3")] } };
    const e = escenaDelPaso(ctx, comparada, foco("b~b_lab"), 1);
    expect(e.escena.encuadre.bloques).toEqual([entrada("b_lab", "b", "3")]);
    expect(e.enfocables.map((g) => g.nombre)).toHaveLength(2);
    expect(e.titulo).toMatch(/^Situación laboral \(Distrito: .+\)$/);
    const g = escenaParaGuardar(ctx, e);
    expect(g.encuadre.bloques).toEqual([entrada("b_lab", null)]);
    expect(g.estado.filtro).toEqual([{ variable: "E_dist", codigo: "3" }]);
    expect(validarEscena({ ...g, id: "s-x" }, TABLERO_VIVO, TABLERO_VIVO.recorridos[0])).toBeNull();
  });

  it("con la tarjeta del mismo gráfico, sigue; la de otro no se queda en foco", () => {
    const t = { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", segmento: null } as const;
    const con = (clave: string) => escenaDelPaso(ctx, escena("s-vivienda"), foco(clave, { condiciones: conTarjeta(SIN_VIVO, t), comparacion: { por: "E_dist", otra: null } }), 1).paso;
    expect(con("u~b_lab").condiciones.tarjeta).toEqual(t);
    expect(con("u~b_viv").condiciones.tarjeta ?? null).toBeNull();
  });

  it("la tarjeta guardada de la escena sigue en el foco de su gráfico y no en el de otro", () => {
    const d = { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", por: "E_dist", otra: null } as const;
    const e0: Escena = { ...escena("s-vivienda"), estado: { ...escena("s-vivienda").estado, diferencias: d } };
    expect(escenaDelPaso(ctx, e0, foco("u~b_lab"), 1).escena.estado.diferencias).toEqual(d);
    expect(escenaDelPaso(ctx, e0, foco("u~b_viv"), 1).escena.estado.diferencias).toBeNull();
  });

  it("guardar un foco da una escena de un gráfico a todo el ancho, sin cambiar la forma del documento", () => {
    const e = escenaDelPaso(ctx, escena("s-vivienda"), foco("u~b_lab"), 1);
    const r = guardarLoEnVivo(TABLERO_VIVO, TABLERO_VIVO.recorridos[0].id, "s-vivienda", { recorrido: e.recorrido, escena: escenaParaGuardar(ctx, e) }, { preguntas, azar: () => 0.42 });
    expect(r.tipo).toBe("listo");
    if (r.tipo !== "listo") return;
    const nueva = r.documento.recorridos[0].pasos[r.indice].escena;
    expect(nueva).toMatchObject({ composicion: "uno-ancho", titular: "Situación laboral" });
    expect(nueva?.encuadre.bloques.map((b) => b.bloque)).toEqual(["b_lab"]);
    expect(Object.keys(nueva ?? {}).sort()).toEqual(Object.keys(escena("s-vivienda")).sort());
  });
});
