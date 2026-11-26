// @vitest-environment happy-dom
//
// Presupuesto de pedidos al motor (puntos 3 y 4 de la revisión de la vista de armado):
// - guardar una escena (titular, composición, encuadre) cambia la revisión del tablero pero no ninguna cifra: no
//   se vuelve a pedir nada de lo que ya se mostró;
// - dos vistas que piden lo mismo a la vez (el escenario y la miniatura de la escena elegida) mandan un solo pedido;
// - un bloque a medio armar (un mapa de calor sin "Comparar por") no se pide hasta que está completo.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, Consulta, Pagina, Recorrido, RespuestaResolver, Resultado, Tablero } from "../modelo/tipos";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { firmaDeCalculo } from "./claveDeCifras";
import { olvidarResultados, useResultados } from "./useResultados";

const consulta = (variables: string[], extra: Partial<Consulta> = {}): Consulta => ({
  medida: "frecuencia", variables, cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...extra,
});
const bloque = (id: string, c: Consulta, tipo: Bloque["tipo"] = "barras"): Bloque => ({
  id, tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: c, aspecto: {}, interaccion: {}, animacion: {},
});
const pagina = (bloques: Bloque[]): Pagina => ({ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques });
const recorrido = (titular: string): Recorrido => ({ id: "r1", nombre: "Recorrido", pasos: [], graficos: [], escenas: [{ id: "e1", titular }] } as unknown as Recorrido);
const tablero = (p: Pagina, revision: number, titular: string): Tablero => ({ ...tableroVacio(), revision, paginas: [p], recorridos: [recorrido(titular)] });

const vacio = (): Resultado => ({ celdas: [], partes: [], avisos: [], base: 10 }) as unknown as Resultado;

let host: HTMLDivElement;
let root: Root;
let pedidos: PedidoResolver[];
let pendientes: (() => void)[];
const cargas: Record<string, CargaDeBloque>[] = [];

// Responde cuando la prueba lo pide: así dos vistas montadas a la vez encuentran el pedido todavía en camino.
const resolver = (pedido: PedidoResolver): Promise<RespuestaResolver> => {
  pedidos.push(pedido);
  return new Promise((ok) => {
    const ids = [...(pedido.bloques ?? []), ...Object.keys(pedido.consultas ?? {})];
    const r = Object.fromEntries(ids.map((id) => [id, vacio()]));
    pendientes.push(() => ok({ revision: 1, resultados: pedido.bloques ? r : {}, consultas: pedido.consultas ? r : {} }));
  });
};

// Un filtro estable: un arreglo nuevo en cada render volvería a calcular los cortes en cada vuelta.
const SIN_FILTRO: { variable: string; codigo: string }[] = [];

function Sonda({ p, guardado, i = 0 }: { p: Pagina; guardado: Tablero | null; i?: number }) {
  cargas[i] = useResultados(p, guardado, SIN_FILTRO, null, resolver).cargas;
  return null;
}

async function responder(): Promise<void> {
  await act(async () => {
    const lista = pendientes.splice(0);
    for (const ok of lista) ok();
    await Promise.resolve();
  });
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  pedidos = [];
  pendientes = [];
  cargas.length = 0;
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
});

describe("presupuesto de pedidos al editar una escena", () => {
  it("la firma de lo que el documento declara para el cálculo no cambia con los recorridos ni con la revisión; sí con el mínimo de casos", () => {
    const p = pagina([bloque("b1", consulta(["p1"]))]);
    const uno = tablero(p, 2, "Uno");
    expect(firmaDeCalculo(uno)).toBe(firmaDeCalculo(tablero(p, 3, "Otro titular")));
    expect(firmaDeCalculo({ ...uno, minimo_casos: { ...uno.minimo_casos, suprimir: uno.minimo_casos.suprimir + 1 } })).not.toBe(firmaDeCalculo(uno));
  });

  it("guardar el titular o la composición de una escena no vuelve a pedir las cifras ya mostradas", async () => {
    const p = pagina([bloque("b1", consulta(["p1"])), bloque("b2", consulta(["p2"]))]);
    act(() => root.render(<Sonda p={p} guardado={tablero(p, 2, "Uno")} />));
    await responder();
    expect(pedidos).toHaveLength(1);
    expect(cargas[0].b1?.estado).toBe("listo");
    // El guardado de la escena trae un documento nuevo con otra revisión y la misma página.
    act(() => root.render(<Sonda p={{ ...p }} guardado={tablero(p, 3, "Titular nuevo")} />));
    act(() => root.render(<Sonda p={{ ...p }} guardado={tablero(p, 4, "Titular nuevo, otra composición")} />));
    await responder();
    expect(pedidos).toHaveLength(1);
    expect(cargas[0].b1?.estado).toBe("listo");
  });

  it("dos vistas que piden lo mismo a la vez mandan un solo pedido", async () => {
    const p = pagina([bloque("b1", consulta(["p1"]))]);
    const g = tablero(p, 2, "Uno");
    act(() =>
      root.render(
        <>
          <Sonda p={p} guardado={g} i={0} />
          <Sonda p={{ ...p }} guardado={g} i={1} />
        </>,
      ),
    );
    expect(pedidos).toHaveLength(1);
    await responder();
    expect(cargas[0].b1?.estado).toBe("listo");
    expect(cargas[1].b1?.estado).toBe("listo");
  });
});

describe("un bloque a medio armar no se pide", () => {
  it("armar un mapa de calor paso a paso no pide nada hasta que tiene su Comparar por", async () => {
    const pasos = [
      consulta([], { medida: "cruce" }),
      consulta(["a1"], { medida: "cruce" }),
      consulta(["a1", "a2"], { medida: "cruce" }),
      consulta(["a1", "a2", "a3"], { medida: "cruce" }),
    ];
    for (const c of pasos) {
      act(() => root.render(<Sonda p={pagina([bloque("m1", c, "mapa_calor")])} guardado={null} />));
      // Ni espera ni error: el bloque dibuja lo que le falta.
      expect(cargas[0].m1).toEqual({ estado: "listo", resultado: null });
    }
    expect(pedidos).toHaveLength(0);
    act(() => root.render(<Sonda p={pagina([bloque("m1", consulta(["a1", "a2", "a3"], { medida: "cruce", cruce: "sexo" }), "mapa_calor")])} guardado={null} />));
    expect(pedidos).toHaveLength(1);
    expect(Object.keys(pedidos[0].consultas ?? {})).toEqual(["m1"]);
  });

  it("vale para cualquier cruce sin segmento y para unas líneas sin eje", () => {
    act(() =>
      root.render(
        <Sonda
          p={pagina([bloque("c1", consulta(["a1"], { medida: "cruce" }), "cruce"), bloque("l1", consulta(["a1"], { medida: "promedio" }), "lineas"), bloque("b1", consulta(["a1"], { medida: "cruce" }))])}
          guardado={null}
        />,
      ),
    );
    expect(pedidos).toHaveLength(0);
  });
});
