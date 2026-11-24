// @vitest-environment happy-dom
/**
 * La tarjeta de diferencias se pide con cancelación: cambiar de pedido cancela el anterior y una respuesta vieja nunca
 * pisa a una nueva; mientras espera se queda la última tarjeta; un error dice su causa.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ErrorDeDiferencias, normalizarRespuestaDeDiferencias, type PedidoDeDiferencias, type RespuestaDeDiferencias } from "../../../../api/dashboardTableroDiferencias";
import { causaDeLaTarjeta, CAUSA_INTERNA_DE_LA_TARJETA, registrarAnomalias, useDiferencias, type DiferenciasPedidas, type PedirDiferencias } from "./useDiferencias";

const respuesta = (por: string, etiqueta: string): RespuestaDeDiferencias =>
  normalizarRespuestaDeDiferencias({
    modo: "por", estado: "ninguna", variable: "A1_leg", codigo: "4", etiqueta, por, etiqueta_por: por, corte: [], proteccion: "aviso",
    total: { valor: 0.5, base: 100, estado: "publicable" }, grupos: [], partes: [], omitidos: [], nota: [], motivo: null, avisos: [],
  });

type Pendiente = { pedido: PedidoDeDiferencias; senal: AbortSignal | undefined; ok: (r: RespuestaDeDiferencias) => void; mal: (e: unknown) => void };
let pendientes: Pendiente[] = [];
const pedir: PedirDiferencias = (pedido, { signal }) => new Promise((ok, mal) => pendientes.push({ pedido, senal: signal, ok, mal }));

let ultimo: DiferenciasPedidas | null = null;
function Sonda({ pedido }: { pedido: PedidoDeDiferencias | null }) {
  ultimo = useDiferencias(pedido, (v) => v, pedir);
  return null;
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  pendientes = [];
  ultimo = null;
  host = document.createElement("div");
  root = createRoot(host);
});
afterEach(() => act(() => root.unmount()));

const P = (por: string): PedidoDeDiferencias => ({ variable: "A1_leg", codigo: "4", por, corte: [], bloque: "leg" });

describe("pedir la tarjeta de diferencias", () => {
  it("cambiar de grupo cancela el pedido anterior y la respuesta vieja no pisa a la nueva", async () => {
    await act(async () => root.render(<Sonda pedido={P("E2_sex")} />));
    await act(async () => root.render(<Sonda pedido={P("M5_district")} />));
    expect(pendientes).toHaveLength(2);
    expect(pendientes[0].senal?.aborted).toBe(true);
    expect(pendientes[1].senal?.aborted).toBe(false);
    // Llega primero la nueva y después la vieja: se queda la nueva.
    await act(async () => pendientes[1].ok(respuesta("M5_district", "Nueva")));
    await act(async () => pendientes[0].ok(respuesta("E2_sex", "Vieja")));
    expect(ultimo?.carga).toEqual({ estado: "listo" });
    expect(ultimo?.tarjeta?.etiqueta).toBe("Nueva");
  });

  it("6. con otra opción, otro gráfico u otro corte no se ven las cifras de la anterior mientras espera", async () => {
    for (const otra of [{ ...P("E2_sex"), codigo: "5" }, { ...P("E2_sex"), bloque: "otro" }, { ...P("E2_sex"), corte: [{ variable: "M5", codigo: "1" }] }]) {
      await act(async () => root.render(<Sonda pedido={{ ...P("E2_sex"), por: `g${pendientes.length}` }} />));
      await act(async () => pendientes[pendientes.length - 1].ok(respuesta("E2_sex", "Primera")));
      expect(ultimo?.tarjeta?.etiqueta).toBe("Primera");
      await act(async () => root.render(<Sonda pedido={otra} />));
      expect(ultimo?.carga).toEqual({ estado: "cargando" });
      expect(ultimo?.tarjeta).toBeNull();
    }
  });

  it("6. volver a un pedido ya respondido no lo pide otra vez", async () => {
    await act(async () => root.render(<Sonda pedido={P("otro_grupo")} />));
    await act(async () => pendientes[0].ok(respuesta("otro_grupo", "Primera")));
    await act(async () => root.render(<Sonda pedido={{ ...P("otro_grupo"), codigo: "5" }} />));
    await act(async () => pendientes[1].ok(respuesta("otro_grupo", "Segunda")));
    await act(async () => root.render(<Sonda pedido={P("otro_grupo")} />));
    expect(pendientes).toHaveLength(2);
    expect(ultimo?.carga).toEqual({ estado: "listo" });
    expect(ultimo?.tarjeta?.etiqueta).toBe("Primera");
  });

  it("mientras espera otro grupo, conserva la última tarjeta y dice que está esperando", async () => {
    await act(async () => root.render(<Sonda pedido={P("E2_sex")} />));
    await act(async () => pendientes[0].ok(respuesta("E2_sex", "Primera")));
    await act(async () => root.render(<Sonda pedido={P("M5_district")} />));
    expect(ultimo?.carga).toEqual({ estado: "cargando" });
    expect(ultimo?.tarjeta?.etiqueta).toBe("Primera");
  });

  it("el mismo pedido no se vuelve a pedir", async () => {
    await act(async () => root.render(<Sonda pedido={P("E2_sex")} />));
    await act(async () => root.render(<Sonda pedido={{ ...P("E2_sex") }} />));
    expect(pendientes).toHaveLength(1);
  });

  it("un error del motor dice su causa: la de la tarjeta con su texto, una sin traducción como error interno", async () => {
    await act(async () => root.render(<Sonda pedido={P("E2_sex")} />));
    await act(async () => pendientes[0].mal(new ErrorDeDiferencias("E_TABLERO_DIFERENCIAS", "'77' no es una respuesta de la pregunta.", 400, {})));
    expect(ultimo?.carga).toEqual({ estado: "error", causa: "'77' no es una respuesta de la pregunta." });
    expect(causaDeLaTarjeta(new Error("fallo"), (v) => v)).toBe(CAUSA_INTERNA_DE_LA_TARJETA);
    expect(causaDeLaTarjeta(new ErrorDeDiferencias("E_TABLERO_CORTE", "La cifra suma 3 variables", 400, {}), (v) => v)).toBe("Esta cifra sumaría más de dos preguntas entre filtros y cruce.");
  });

  it("las anomalías del normalizador van a la consola de desarrollo, nunca al público ni fuera de desarrollo", () => {
    const registrar = vi.fn();
    registrarAnomalias({ anomalias: ["grupos[x].marca: valor desconocido \"?\""] }, false, registrar);
    expect(registrar).not.toHaveBeenCalled();
    registrarAnomalias({ anomalias: ["grupos[x].marca: valor desconocido \"?\""] }, true, registrar);
    expect(registrar).toHaveBeenCalledTimes(1);
  });
});
