// @vitest-environment happy-dom
/**
 * Las cifras de una escena en la app salen de `POST /resolver` (contrato de escenas, 4.1): los bloques guardados
 * por su id con el filtro de la escena, y los gráficos propios y las consultas comparadas como consultas sueltas.
 * El resolver es de mentira: se prueba qué se le pide, no lo que calcula.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import { resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { olvidarResultados } from "./useResultados";
import type { RespuestaResolver } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { escenasDelRecorrido } from "../escenas/entradas";
import { Escenario } from "../escenas/Escenario";
import { useFuenteDeEscenasEnVivo } from "./useCargasEnVivo";

const t = tableroDePrueba();
const recorrido = t.recorridos[0];
const escenas = escenasDelRecorrido(t, recorrido);
const RES = resultadoDePrueba("frecuencia", 900, [
  ["1", "Sí", 0.55, 495, "publicable"],
  ["2", "No", 0.45, 405, "publicable"],
]);

let pedidos: PedidoResolver[] = [];
const resolver = vi.fn(async (p: PedidoResolver): Promise<RespuestaResolver> => {
  pedidos.push(p);
  return { revision: t.revision, resultados: Object.fromEntries((p.bloques ?? []).map((id) => [id, RES])), consultas: Object.fromEntries(Object.keys(p.consultas ?? {}).map((id) => [id, RES])) };
});

function Prueba({ indice }: { indice: number }) {
  const fuente = useFuenteDeEscenasEnVivo({
    tablero: t,
    guardado: t,
    recorrido,
    estudio: { casos: 900, ambito: null, periodo: null },
    ficha: { estado: "listo", resultado: null },
    rotulo: (v) => v,
    resolver,
  });
  return fuente ? <Escenario fuente={fuente} escenas={escenas} indice={indice} movimientoReducido /> : null;
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  pedidos = [];
  resolver.mockClear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const pintar = async (id: string) => {
  await act(async () => root.render(<Prueba indice={escenas.findIndex((e) => e.id === id)} />));
  await act(async () => new Promise((r) => setTimeout(r, 0)));
};

describe("cifras de la escena en la app", () => {
  it("un bloque guardado se pide por su id con el filtro de la escena", async () => {
    await pintar("e_uno_texto");
    const e = escenas.find((x) => x.id === "e_uno_texto");
    const porId = pedidos.find((p) => p.bloques?.includes("b_confianza"));
    expect(porId?.corte).toEqual(e?.estado.filtro);
    expect(host.querySelector(".tb-esc-base")?.textContent).toBe("Base: 900 casos.");
  });

  it("un gráfico propio va como consulta suelta", async () => {
    await pintar("e_propio");
    const suelta = pedidos.find((p) => p.consultas && "g_trabajo" in p.consultas);
    expect(suelta).toBeDefined();
    expect(pedidos.some((p) => p.bloques?.includes("g_trabajo"))).toBe(false);
  });

  it("comparar: la consulta comparada va suelta, partida por la pregunta, y la escena la dibuja", async () => {
    await pintar("e_dos_lado");
    const sueltas = pedidos.flatMap((p) => Object.values(p.consultas ?? {}));
    expect(sueltas.length).toBeGreaterThanOrEqual(2);
    for (const c of sueltas) expect(c.cruce).toBe("M3_edu");
    expect(host.querySelectorAll(".tb-esc-bloque .tb-lam-bloque[data-tipo='cruce']")).toHaveLength(2);
  });
});
