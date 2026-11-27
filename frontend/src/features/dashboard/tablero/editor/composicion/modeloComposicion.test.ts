/** La señal de página uniforme: cuándo aparece, qué ofrece y qué deja cada acción en el documento. */
import { describe, expect, it } from "vitest";

import { estiloDelBloque } from "../../modelo/estiloDeBloque";
import { tableroVacio } from "../../modelo/normalizar";
import type { Bloque, Pagina, Tablero, TipoBloque, VariableDeFuente } from "../../modelo/tipos";
import { aplicarAccion, composicionDePagina, type ContextoDeComposicion } from "./modeloComposicion";

const bloque = (id: string, tipo: TipoBloque, col: number, fila: number, extra: Partial<Bloque> = {}): Bloque => ({
  id,
  tipo,
  posicion: { col, fila, ancho: 4, alto: 6 },
  consulta: { medida: "frecuencia", variables: [id], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
  aspecto: { titulo: `Pregunta ${id}` },
  interaccion: {},
  animacion: {},
  ...extra,
});
const pagina = (bloques: Bloque[], nombre = "Perfil"): Pagina => ({ id: "p1", nombre, icono: "", base_datos: null, filtro: null, bloques });
const tablero = (p: Pagina): Tablero => ({ ...tableroVacio(), paginas: [p] });
const variable = (nombre: string, opciones: number): VariableDeFuente =>
  ({ variable: nombre, etiqueta: nombre, tipo: "unica", opciones: Array.from({ length: opciones }, (_, i) => ({ codigo: String(i + 1), etiqueta: `Opción ${i + 1}` })) }) as VariableDeFuente;
const ctx = (p: Pagina, variables: VariableDeFuente[] = []): ContextoDeComposicion => ({
  tablero: tablero(p),
  variables: new Map(variables.map((v) => [v.variable, v])),
  territorial: null,
  titulo: (b) => String(b.aspecto.titulo ?? b.id),
  conVista: () => true,
});
const TRES = [bloque("a", "barras", 0, 0), bloque("b", "barras", 4, 0), bloque("c", "barras", 8, 0)];

describe("página uniforme", () => {
  it("aparece con tres bloques o más del mismo tipo, tamaño y estilo", () => {
    const p = pagina(TRES);
    const c = composicionDePagina(p, ctx(p));
    expect(c.plana).toBe(true);
    expect(c.resumen).toBe("3 bloques del mismo tipo y tamaño");
  });

  it("no aparece con menos de tres bloques ni en una página vacía", () => {
    for (const bloques of [[], TRES.slice(0, 2)]) {
      const p = pagina(bloques);
      expect(composicionDePagina(p, ctx(p))).toEqual({ plana: false, resumen: null, acciones: [] });
    }
  });

  it("desaparece si un bloque cambia de tipo, de tamaño o de estilo", () => {
    const variantes: Bloque[][] = [
      [TRES[0], TRES[1], { ...TRES[2], tipo: "dona" }],
      [TRES[0], TRES[1], { ...TRES[2], posicion: { ...TRES[2].posicion, ancho: 8 } }],
      [TRES[0], TRES[1], { ...TRES[2], posicion: { ...TRES[2].posicion, alto: 4 } }],
      [{ ...TRES[0], aspecto: { estilo: "destacado" } }, TRES[1], TRES[2]],
    ];
    for (const bloques of variantes) {
      const p = pagina(bloques);
      expect(composicionDePagina(p, ctx(p)).plana).toBe(false);
    }
  });
});

describe("acciones de la señal", () => {
  it("sin una pregunta que convenga en otro tipo, ofrece destacar el primer bloque en orden de lectura y añadir un título de sección", () => {
    const p = pagina([TRES[2], TRES[0], TRES[1]]);
    expect(composicionDePagina(p, ctx(p)).acciones).toEqual([
      { clase: "destacar", bloque: "a", rotulo: 'Destacar "Pregunta a"' },
      { clase: "seccion", rotulo: "Añadir título de sección" },
    ]);
  });

  it("con una pregunta de 2 opciones en barras, ofrece pasarla a dona", () => {
    const p = pagina(TRES);
    const c = composicionDePagina(p, ctx(p, [variable("a", 5), variable("b", 2), variable("c", 4)]));
    expect(c.acciones[0]).toEqual({ clase: "cambiar_tipo", bloque: "b", tipo: "dona", rotulo: 'Pasar "Pregunta b" a dona' });
  });

  it("destacar deja el bloque con ese estilo y la señal se va", () => {
    const p = pagina(TRES);
    const [destacar] = composicionDePagina(p, ctx(p)).acciones;
    const despues = aplicarAccion(tablero(p), "p1", destacar);
    const q = despues.paginas[0];
    expect(estiloDelBloque(q.bloques.find((b) => b.id === "a")!)).toBe("destacado");
    expect(q.bloques.map((b) => b.posicion)).toEqual(p.bloques.map((b) => b.posicion));
    expect(composicionDePagina(q, ctx(q)).plana).toBe(false);
  });

  it("pasar a dona cambia el tipo sin perder la pregunta ni el título", () => {
    const p = pagina(TRES);
    const c = composicionDePagina(p, ctx(p, [variable("b", 2)]));
    const q = aplicarAccion(tablero(p), "p1", c.acciones[0]).paginas[0];
    const b = q.bloques.find((x) => x.id === "b")!;
    expect(b.tipo).toBe("dona");
    expect(b.consulta?.variables).toEqual(["b"]);
    expect(b.aspecto.titulo).toBe("Pregunta b");
    expect(composicionDePagina(q, ctx(q)).plana).toBe(false);
  });

  it("el título de sección entra arriba, a todo el ancho, con el nombre de la página, y baja lo demás sin desordenarlo", () => {
    const p = pagina(TRES);
    const accion = composicionDePagina(p, ctx(p)).acciones.find((a) => a.clase === "seccion")!;
    const q = aplicarAccion(tablero(p), "p1", accion).paginas[0];
    const nuevo = q.bloques.find((b) => !["a", "b", "c"].includes(b.id))!;
    expect(nuevo).toMatchObject({ tipo: "texto", posicion: { col: 0, fila: 0, ancho: 12, alto: 2 }, aspecto: { estilo: "seccion", titulo: "Perfil" } });
    for (const b of TRES) expect(q.bloques.find((x) => x.id === b.id)!.posicion).toEqual({ ...b.posicion, fila: b.posicion.fila + 2 });
    expect(composicionDePagina(q, ctx(q)).plana).toBe(false);
  });

  it("una página que ya tiene título de sección no ofrece otro", () => {
    const seccion = bloque("s", "barras", 0, 0);
    const p = pagina([...TRES, { ...seccion, tipo: "texto", consulta: null, aspecto: { estilo: "seccion", titulo: "Perfil" } }]);
    expect(composicionDePagina(p, ctx(p)).plana).toBe(false);
  });
});
