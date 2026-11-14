// @vitest-environment happy-dom
/**
 * A2 (segunda pasada, 2026-11-14): el panel "Códigos especiales" quedaba en
 * "Revisando las preguntas del estudio" sin salida mientras el motor atendía
 * otras lecturas. Ahora, pasado el plazo, dice que sigue y por qué; si falla da
 * la causa y "Volver a leer"; si llega sin conteo por pregunta lo dice y relee
 * una vez cuando termina la lectura de las variables.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CodigoEspecialSugerido, CodigosEspecialesLeidos } from "../../../api/analitica";
import { useLecturaDeCodigos } from "../entrega/EntregaDelLibro";
import { opcionesCodigosEspeciales } from "../panes/codigosEspecialesModel";
import { CodigosEspeciales, PLAZO_LECTURA_LENTA_MS } from "./CodigosEspeciales";

const leer = vi.fn<() => Promise<CodigosEspecialesLeidos>>();
vi.mock("../../../api/analitica", async (original) => ({
  ...(await original<typeof import("../../../api/analitica")>()),
  apiAnaliticaCodigosEspeciales: () => leer(),
}));

function Arnes({ variablesCargando }: { variablesCargando: boolean }) {
  const lectura = useLecturaDeCodigos(variablesCargando);
  const opciones = opcionesCodigosEspeciales(lectura.estado === "listo" ? lectura.sugeridos : [], []);
  return <CodigosEspeciales opciones={opciones} lectura={lectura} onReleer={lectura.releer} onAlternar={() => undefined} />;
}

const conConteo: CodigoEspecialSugerido = {
  codigo: "98", etiqueta: "No sé", etiquetas: ["No sé"], n_listas: 3,
  por_base: [{ base: "default", n_preguntas: 4, n_con_casos: 2 }],
};
const sinConteo: CodigoEspecialSugerido = { codigo: "98", etiqueta: "No sé", etiquetas: ["No sé"], n_listas: 3 };
const porBase = (c: CodigoEspecialSugerido): CodigosEspecialesLeidos => ({ codigos: [c], conteo: "por_base" });
const sinPreparar = (c: CodigoEspecialSugerido): CodigosEspecialesLeidos => ({ codigos: [c], conteo: "sin_preparar" });

let host: HTMLDivElement;
let root: Root;
const texto = () => host.textContent ?? "";
async function montar(variablesCargando = false) {
  await act(async () => { root.render(<Arnes variablesCargando={variablesCargando} />); });
}
async function esperar() { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); }

beforeEach(() => {
  vi.useFakeTimers();
  leer.mockReset();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("Códigos especiales: la lectura nunca queda sin salida", () => {
  it("pasado el plazo dice que la lectura sigue y por qué tarda", async () => {
    leer.mockReturnValue(new Promise(() => undefined));
    await montar();
    expect(texto()).toContain("Leyendo las preguntas del estudio");
    await act(async () => { vi.advanceTimersByTime(PLAZO_LECTURA_LENTA_MS + 10); });
    expect(texto()).toContain("La lectura de las preguntas sigue en curso");
    expect(texto()).not.toContain("Revisando");
  });

  it("si falla dice la causa y Volver a leer la repite", async () => {
    leer.mockRejectedValueOnce(new Error("Failed to fetch")).mockResolvedValueOnce(porBase(conConteo));
    await montar();
    await esperar();
    expect(texto()).toContain("No se pudieron leer los códigos especiales");
    expect(texto()).toContain("El motor de la app no respondió.");
    const boton = [...host.querySelectorAll("button")].find((b) => b.textContent === "Volver a leer");
    expect(boton).toBeTruthy();
    await act(async () => { boton!.click(); });
    await esperar();
    expect(leer).toHaveBeenCalledTimes(2);
    expect(texto()).toContain("98 No sé");
    expect(texto()).toContain("En 4 preguntas, elegido en 2");
  });

  it("sin conteo lo dice y relee una vez cuando termina la lectura de las variables", async () => {
    leer.mockResolvedValueOnce(sinPreparar(sinConteo)).mockResolvedValueOnce(porBase(conConteo));
    await montar(true);
    await esperar();
    expect(texto()).toContain("Sin conteo por pregunta");
    expect(leer).toHaveBeenCalledTimes(1);
    await montar(false);
    await esperar();
    expect(leer).toHaveBeenCalledTimes(2);
    expect(texto()).not.toContain("Sin conteo por pregunta");
    expect(texto()).toContain("En 4 preguntas, elegido en 2");
  });

  it("la nota sin conteo la decide el motor, no la falta de uso por base", async () => {
    // Con conteo por base, un código sin uso en ninguna base no es "sin conteo".
    leer.mockResolvedValueOnce(porBase(sinConteo));
    await montar(false);
    await esperar();
    expect(texto()).toContain("98 No sé");
    expect(texto()).not.toContain("Sin conteo por pregunta");
    expect(leer).toHaveBeenCalledTimes(1);
  });
});
