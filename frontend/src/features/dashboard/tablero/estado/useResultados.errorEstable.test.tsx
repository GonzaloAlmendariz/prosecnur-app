// @vitest-environment happy-dom
//
// Un bloque que el motor no puede calcular (`errores_por_bloque`) queda con su causa a la vista: no vuelve a pedirse en
// bucle ni regresa a la espera. Antes, poner la causa cambiaba la clave de reintento y el efecto la borraba y volvía a
// pedir: el bloque quedaba en esqueleto para siempre.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import type { CargaDeBloque } from "../modelo/contratoVista";
import type { Bloque, Consulta, Filtro, Pagina, RespuestaResolver } from "../modelo/tipos";
import { olvidarResultados, useResultados } from "./useResultados";

const consulta: Consulta = { medida: "promedio", variables: ["satisf"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null };
const bloque: Bloque = { id: "b1", tipo: "cifra", posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta, aspecto: {}, interaccion: {}, animacion: {} };
const PAGINA: Pagina = { id: "p1", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [bloque] };
const SIN: Filtro[] = [];

let llamadas = 0;
const resolver = async (p: PedidoResolver): Promise<RespuestaResolver> => {
  llamadas += 1;
  const ids = Object.keys(p.consultas ?? {});
  return {
    revision: 1,
    resultados: {},
    consultas: {},
    errores: Object.fromEntries(ids.map((id) => [id, {
      codigo: "E_TABLERO_MEDIDA",
      mensaje: "El promedio de 'satisf' incluiría el código 99, que parece una no respuesta y no está configurado como código especial en Analítica.",
      status: 400,
      details: { variable: "satisf", medida: "promedio", codigos: ["99"] },
    }])),
  };
};

let carga: CargaDeBloque | undefined;
function Sonda({ p = PAGINA, r = resolver }: { p?: Pagina; r?: typeof resolver }) {
  carga = useResultados(p, null, SIN, null, r).cargas.b1;
  return null;
}

let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  llamadas = 0;
  root = createRoot(document.createElement("div"));
});
afterEach(() => act(() => root.unmount()));

it("la causa del motor queda a la vista y no se vuelve a pedir", async () => {
  await act(async () => root.render(<Sonda />));
  for (let i = 0; i < 6; i += 1) await act(async () => new Promise((ok) => setTimeout(ok, 0)));
  expect(carga).toMatchObject({ estado: "error" });
  expect(llamadas).toBe(1);
});

// Fila de cifras con un promedio que el motor rechaza: las demás cifras se dibujan y la que falla lleva su causa.
const item = (id: string, variable: string, medida: Consulta["medida"]) => ({ id, medida, variables: [variable], codigo: null });
const FILA: Pagina = {
  ...PAGINA,
  bloques: [{ ...bloque, tipo: "fila_cifras", consulta: { ...consulta, medida: "frecuencia", variables: [], items: [item("i1", "sexo", "frecuencia"), item("i2", "satisf", "promedio"), item("i3", "turno", "frecuencia")] } }],
};
const pedidos: PedidoResolver[] = [];
const resolverDeFila = async (p: PedidoResolver): Promise<RespuestaResolver> => {
  pedidos.push(p);
  const c = p.consultas?.b1;
  if (c?.items.some((i) => i.variables[0] === "satisf")) return resolver(p);
  const partes = (c?.items ?? []).map((i) => ({ clave: i.id, resultado: { base: 612, celdas: [], partes: [], avisos: [] } }));
  return { revision: 1, resultados: {}, consultas: { b1: { base: null, celdas: [], partes, avisos: [] } as unknown as RespuestaResolver["consultas"][string] } };
};

it("una fila con una cifra que falla dibuja las demás y marca solo esa con su causa", async () => {
  pedidos.length = 0;
  await act(async () => root.render(<Sonda p={FILA} r={resolverDeFila} />));
  for (let i = 0; i < 6; i += 1) await act(async () => new Promise((ok) => setTimeout(ok, 0)));
  expect(carga?.estado).toBe("listo");
  const r = carga?.estado === "listo" ? carga.resultado : null;
  expect(r?.partes.map((p) => p.clave)).toEqual(["i1", "i3"]);
  expect(r?.partes_sin_calcular?.i2?.causa).toMatch(/código 99 parece una no respuesta/);
  expect(pedidos.length).toBe(2);
});
