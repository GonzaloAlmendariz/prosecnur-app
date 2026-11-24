// @vitest-environment happy-dom
//
// Mientras llegan las cifras nuevas de un bloque: con otro filtro se sigue viendo lo anterior, entero y marcado como en espera
// (con su base); con otra consulta (comparado por grupos) no, porque se verían los rótulos de una y la base de la otra.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import type { CargaDeBloque } from "../modelo/contratoVista";
import type { Bloque, Consulta, Filtro, Pagina, RespuestaResolver, Resultado } from "../modelo/tipos";
import { firmaDeDibujo, olvidarResultados, useResultados } from "./useResultados";

const consulta = (extra: Partial<Consulta> = {}): Consulta => ({ medida: "frecuencia", variables: ["P1"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...extra });
const bloque = (c: Consulta, tipo: Bloque["tipo"] = "barras"): Bloque => ({ id: "b1", tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: c, aspecto: {}, interaccion: {}, animacion: {} });
const pagina = (b: Bloque): Pagina => ({ id: "p1", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [b] });

let base = 1283;
let pendientes: (() => void)[] = [];
const resolver = (p: PedidoResolver): Promise<RespuestaResolver> => {
  const esta = base;
  return new Promise((ok) => {
    const r = Object.fromEntries(Object.keys(p.consultas ?? {}).map((id) => [id, { celdas: [], partes: [], avisos: [], base: esta } as unknown as Resultado]));
    pendientes.push(() => ok({ revision: 1, resultados: {}, consultas: r }));
  });
};
const responder = async () => act(async () => void pendientes.splice(0).forEach((f) => f()));

let carga: CargaDeBloque | undefined;
function Sonda({ p, filtro }: { p: Pagina; filtro: Filtro[] }) {
  carga = useResultados(p, null, filtro, null, resolver).cargas.b1;
  return null;
}
const SIN: Filtro[] = [];
const MUJER: Filtro[] = [{ variable: "E_sex", codigo: "2" }];
const FRECUENCIA = pagina(bloque(consulta()));
const COMPARADA = pagina(bloque(consulta({ medida: "cruce", cruce: "E_sex" }), "cruce"));

let root: Root;
const poner = async (p: Pagina, filtro: Filtro[]) => act(async () => root.render(<Sonda p={p} filtro={filtro} />));
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  pendientes = [];
  base = 1283;
  root = createRoot(document.createElement("div"));
});
afterEach(() => act(() => root.unmount()));

it("con otro filtro se conserva lo anterior, con su base y en espera", async () => {
  await poner(FRECUENCIA, SIN);
  await responder();
  base = 655;
  await poner(FRECUENCIA, MUJER);
  expect(carga).toMatchObject({ estado: "listo", esperando: true, resultado: { base: 1283 } });
  await responder();
  expect(carga).toMatchObject({ estado: "listo", resultado: { base: 655 } });
  expect(carga && "esperando" in carga ? carga.esperando : undefined).toBeUndefined();
});

it("con la consulta comparada se espera: nunca se ve la base de la anterior", async () => {
  await poner(FRECUENCIA, SIN);
  await responder();
  await poner(COMPARADA, SIN);
  expect(carga).toEqual({ estado: "cargando" });
  await responder();
  expect(carga).toMatchObject({ estado: "listo" });
  await poner(FRECUENCIA, MUJER);
  expect(carga).toEqual({ estado: "cargando" });
});

it("la firma del dibujo no depende del filtro ni del total", () => {
  expect(firmaDeDibujo(bloque(consulta({ filtro: MUJER[0], comparar_total: true })))).toBe(firmaDeDibujo(bloque(consulta())));
  expect(firmaDeDibujo(bloque(consulta({ variables: ["P2"] })))).not.toBe(firmaDeDibujo(bloque(consulta())));
});
