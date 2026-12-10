// @vitest-environment happy-dom
// Telefónica › Origen › Casos (ADR 0156): la base del cliente y las rondas contra un fetch simulado según el
// contrato. Lo que vigila: sin la ruta la vista dice que no hay base y no rompe; subir pasa por el upload y
// muestra los problemas con sus filas; quitar nunca ocurre con el primer clic; "Nueva ronda" manda el POST.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarConfigTelefonica } from "../../../api/materialTelefonica";
import { BaseDelCliente } from "./BaseDelCliente";
import { RondasTelefonicas } from "./RondasTelefonicas";

const config = normalizarConfigTelefonica({
  campaign_id: "telefonica.principal",
  llave: "Código de usuario",
  telefonos: 3,
  estratos: ["Región"],
  rondas: [{ numero: 1, estado: "cerrada" }, { numero: 2, estado: "en_curso" }],
  ronda_actual: 2,
});

const RESUMEN = {
  ronda: 2,
  archivo: "Base_clientes_llenada.xlsx",
  filas: 1401,
  muestra: 1001,
  respaldo: 400,
  llave: "Código de usuario",
  telefonos: 3,
  estratos: ["Región"],
  otras_columnas: ["Correo"],
  problemas: [{ tipo: "llave_repetida", filas: [4, 9], detalle: "El código 1023 aparece dos veces." }],
  vista_previa: [
    { "Código de usuario": "1023", Origen: "Muestra", Región: "Lima" },
    { "Código de usuario": "1024", Origen: "Respaldo", Región: "Cusco" },
  ],
};

type Llamada = { url: string; metodo: string; cuerpo: unknown };
let llamadas: Llamada[];
let contenedor: HTMLDivElement;
let raiz: Root;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const almacen = new Map<string, string>();
const simularAlmacen = () => vi.stubGlobal("localStorage", {
  getItem: (k: string) => almacen.get(k) ?? null,
  setItem: (k: string, v: string) => { almacen.set(k, v); },
  removeItem: (k: string) => { almacen.delete(k); },
});

function simularBackend(get: () => Response) {
  llamadas = [];
  simularAlmacen();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const metodo = String(init?.method ?? "GET");
    const cuerpo = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    llamadas.push({ url: String(url), metodo, cuerpo });
    if (String(url).includes("/api/files/upload")) return json({ file_id: "f-1", kind: "telefonica_base_cliente", original_name: "b.xlsx", size: 1, ext: "xlsx" }, 201);
    if (String(url).includes("/rondas")) return json({ ok: true });
    if (metodo === "POST") return json(RESUMEN);
    if (metodo === "DELETE") return json({ ok: true });
    return get();
  }));
}

const esperar = async () => { for (let i = 0; i < 4; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };

const boton = (nombre: string): HTMLButtonElement => {
  const b = [...document.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.textContent?.trim() === nombre);
  if (!b) throw new Error(`Sin botón "${nombre}"`);
  return b;
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const montar = async (ronda = 2) => {
  await act(async () => { raiz.render(<MemoryRouter><BaseDelCliente config={config} ronda={ronda} onEditar={() => undefined} /></MemoryRouter>); });
  await esperar();
};

describe("Telefónica › Base del cliente", () => {
  it("sin la ruta en el backend, la ronda queda sin base con su causa y la vista no rompe", async () => {
    simularBackend(() => new Response(JSON.stringify({ error: "404 - Resource Not Found" }), { status: 404 }));
    await montar();
    expect(contenedor.textContent).toContain("Sin base del cliente");
    expect(contenedor.textContent).toContain("Esta versión de la app aún no lee la base del cliente.");
    expect(contenedor.querySelector(".rec-tel-base-cliente")?.getAttribute("aria-busy")).toBe("false");
    expect(contenedor.textContent).not.toContain("Filas leídas");
  });

  it("subir el Excel pasa por el upload, muestra los casos, los problemas con sus filas y las primeras filas", async () => {
    simularBackend(() => json({ ronda: 2, filas: 0 }));
    await montar();
    const entrada = contenedor.querySelector<HTMLInputElement>("input[type=file]");
    if (!entrada) throw new Error("Sin entrada de archivo");
    Object.defineProperty(entrada, "files", { value: [new File(["x"], "b.xlsx")], configurable: true });
    await act(async () => { entrada.dispatchEvent(new Event("change", { bubbles: true })); });
    await esperar();

    expect(llamadas.some((l) => l.url.includes("/api/files/upload?kind=telefonica_base_cliente"))).toBe(true);
    const post = llamadas.find((l) => l.metodo === "POST" && l.url.endsWith("/telefonica/base-cliente"));
    expect(post?.cuerpo).toEqual({ id: "telefonica.principal", ronda: 2, file_id: "f-1" });
    const texto = contenedor.textContent ?? "";
    expect(texto).toContain("Base_clientes_llenada.xlsx: 1,401 filas leídas, 1,001 de muestra y 400 de respaldo");
    expect(texto).toContain("Llave repetida");
    expect(texto).toContain("El código 1023 aparece dos veces.");
    expect(texto).toContain("Filas 4 y 9");
    expect(texto).toContain("Mostrando 2 de 1,401 filas del Excel, tal como entran al libro de barrido.");
  });

  it("Casos leídos solo repite muestra y respaldo cuando el Excel trae otra cantidad que la declarada", async () => {
    simularBackend(() => json(RESUMEN));
    await act(async () => { raiz.render(<MemoryRouter><BaseDelCliente config={{ ...config, muestra: 1000, backup: 400 }} ronda={2} onEditar={() => undefined} /></MemoryRouter>); });
    await esperar();
    const kv = contenedor.querySelector(".rec-tel-kv")?.textContent ?? "";
    expect(kv).toContain("Casos de muestra1,001 (se declararon 1,000)");
    expect(kv).not.toContain("Respaldo");
  });

  it("sin casos declarados, el primer paso es declararlos y lleva a la llave", async () => {
    simularBackend(() => new Response(JSON.stringify({ error: "404 - Resource Not Found" }), { status: 404 }));
    const editar = vi.fn();
    await act(async () => { raiz.render(<MemoryRouter><BaseDelCliente config={{ ...config, muestra: 0 }} ronda={2} onEditar={editar} /></MemoryRouter>); });
    await esperar();
    const primero = contenedor.querySelector(".rec-tel-paso");
    expect(primero?.textContent).toContain("Declarar los casos");
    act(() => boton("Declarar").click());
    expect(editar).toHaveBeenCalledTimes(1);
    await act(async () => { raiz.render(<MemoryRouter><BaseDelCliente config={{ ...config, muestra: 60, backup: 20, reemplazo: true }} ronda={2} onEditar={editar} /></MemoryRouter>); });
    await esperar();
    expect(contenedor.querySelector(".rec-tel-paso")?.textContent).toContain('60 de muestra y 20 de respaldo, llave "Código de usuario"');
    // Solo muestra: el respaldo declarado no se llama y el paso no lo nombra.
    await act(async () => { raiz.render(<MemoryRouter><BaseDelCliente config={{ ...config, muestra: 60, backup: 20, reemplazo: false }} ronda={2} onEditar={editar} /></MemoryRouter>); });
    await esperar();
    expect(contenedor.querySelector(".rec-tel-paso")?.textContent).toContain('60 de muestra, llave "Código de usuario"');
  });

  it("quitar la base pide confirmación antes del DELETE", async () => {
    simularBackend(() => json(RESUMEN));
    await montar();
    await act(async () => { boton("Quitar la base del cliente").click(); });
    expect(llamadas.some((l) => l.metodo === "DELETE")).toBe(false);
    expect(document.body.textContent).toContain("Se quita Base_clientes_llenada.xlsx de la ronda 2");

    await act(async () => { boton("Quitar la base").click(); });
    await esperar();
    const borrado = llamadas.find((l) => l.metodo === "DELETE");
    expect(borrado?.cuerpo).toEqual({ id: "telefonica.principal", ronda: 2 });
    expect(contenedor.textContent).toContain("Sin base del cliente");
  });

  it("una ronda cerrada se consulta: no se sube ni se quita su base", async () => {
    simularBackend(() => json({ ...RESUMEN, ronda: 1 }));
    await montar(1);
    expect(boton("Subir Excel llenado").disabled).toBe(true);
    expect(() => boton("Quitar la base del cliente")).toThrow();
  });
});

describe("Telefónica › Rondas", () => {
  it("una tarjeta por ronda y Nueva ronda manda el POST y relee la campaña", async () => {
    simularBackend(() => json({}));
    const onNueva = vi.fn();
    const onElegir = vi.fn();
    await act(async () => { raiz.render(<RondasTelefonicas config={config} vista={2} onElegir={onElegir} onNueva={onNueva} />); });
    const tarjetas = contenedor.querySelectorAll(".rec-tel-ronda:not(.is-nueva)");
    expect(tarjetas).toHaveLength(2);
    expect(tarjetas[0].textContent).toContain("Cerrada");
    expect(tarjetas[1].getAttribute("aria-pressed")).toBe("true");

    await act(async () => { (tarjetas[0] as HTMLButtonElement).click(); });
    expect(onElegir).toHaveBeenCalledWith(1);

    await act(async () => { boton("Nueva ronda").click(); });
    await esperar();
    const post = llamadas.find((l) => l.url.includes("/api/recopiladores/campaigns/telefonica/rondas"));
    expect(post?.metodo).toBe("POST");
    expect(post?.cuerpo).toEqual({ id: "telefonica.principal" });
    expect(onNueva).toHaveBeenCalledTimes(1);
  });
});
