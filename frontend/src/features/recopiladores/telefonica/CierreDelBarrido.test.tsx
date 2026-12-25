// @vitest-environment happy-dom
// Cierre › Traspaso, "Exportar cierre" contra un fetch simulado: manda la campaña, dice cuántos casos salieron y qué
// falta en el libro, muestra la causa de un fallo y no se ofrece sin libro de barrido.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarConfigTelefonica } from "../../../api/materialTelefonica";
import { normalizarCierreTelefonico } from "../../../api/materialTelefonicaCierre";
import { CierreDelBarrido, lineasDelCierre } from "./CierreDelBarrido";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const RESPUESTA = {
  ok: true, file_id: ["f-1"], filename: "Cierre.xlsx", casos: [1200], sin_llamar: 30, sin_status: 1, sin_llave: 2, fechas_ilegibles: 0,
  guardado_en: "/proyecto/Entregables/Cierre.xlsx",
};

let contenedor: HTMLDivElement;
let raiz: Root;
let pedidos: Array<{ url: string; cuerpo: unknown }>;

const montar = async (construido: boolean, respuesta: () => Response) => {
  pedidos = [];
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    pedidos.push({ url: String(url), cuerpo: typeof init?.body === "string" ? JSON.parse(init.body) : null });
    return respuesta();
  }));
  const config = normalizarConfigTelefonica({
    campaign_id: "telefonica.principal", llave: "Llave",
    barrido: construido ? { construido: true, url: "https://docs.google.com/spreadsheets/d/lib-1/edit", pestana: "Barrido" } : {},
  });
  await act(async () => { raiz.render(<CierreDelBarrido config={config} />); });
};
const boton = () => {
  const b = [...contenedor.querySelectorAll("button")].find((x) => x.textContent?.trim() === "Exportar cierre");
  if (!b) throw new Error("Sin botón");
  return b;
};
const pulsar = async () => {
  await act(async () => { boton().click(); });
  for (let i = 0; i < 5; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
});
afterEach(async () => {
  await act(async () => { raiz.unmount(); });
  contenedor.remove();
  vi.unstubAllGlobals();
});

describe("Telefónica › Cierre del barrido", () => {
  it("exporta la campaña y dice cuántos casos salieron y qué falta en el libro", async () => {
    await montar(true, () => json(RESPUESTA));
    await pulsar();
    const post = pedidos.filter((p) => p.url.includes("/telefonica/cierre"));
    expect(post).toHaveLength(1);
    expect(post[0].cuerpo).toEqual({ id: "telefonica.principal" });
    expect(contenedor.textContent).toContain("1,200 casos, 30 sin llamar.");
    expect(contenedor.textContent).toContain("1 caso tiene intentos o fecha y no status");
    expect(contenedor.textContent).toContain("2 filas con datos no tienen código");
  });

  it("un fallo muestra la causa y ningún conteo", async () => {
    const causa = "El código \"A-1\" está en más de una fila del libro de barrido.";
    await montar(true, () => json({ error: { code: "E_COLLECTION_TELEFONICA_CIERRE_LLAVE_REPETIDA", message: causa } }, 422));
    await pulsar();
    expect(contenedor.textContent).toContain(causa);
    expect(contenedor.textContent).not.toContain("sin llamar");
  });

  it("sin libro de barrido el botón no se ofrece y dice por qué", async () => {
    await montar(false, () => json({}));
    expect(boton().disabled).toBe(true);
    expect(contenedor.textContent).toContain("no tiene su libro de barrido");
  });

  it("sin datos que falten solo dice los casos", () => {
    expect(lineasDelCierre(normalizarCierreTelefonico({ file_id: "f", casos: 1 }))).toEqual(["1 caso, 0 sin llamar."]);
    expect(() => normalizarCierreTelefonico({})).toThrow();
  });
});
