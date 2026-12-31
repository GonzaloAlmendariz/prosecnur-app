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

/** Un Excel con otros nombres: hay que confirmar el uso de sus columnas. */
const POR_CONFIRMAR = {
  archivo: "b.xlsx", filas: 1401, preguntar: true, telefonos_max: 4,
  propuesta: [
    { columna: "Expediente", uso: "llave", motivo: "Sin vacíos ni repetidos", ejemplos: ["1023", "1024"] },
    { columna: "Celular", uso: "telefono", motivo: "Números de teléfono", ejemplos: "987654321" },
    { columna: "DNI", uso: "ninguno", motivo: "Dato personal: no va al libro de los operadores", ejemplos: ["40000001"] },
  ],
};

type Llamada = { url: string; metodo: string; cuerpo: unknown };
let llamadas: Llamada[];
let columnas: Record<string, unknown>;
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
  columnas = { preguntar: false, propuesta: POR_CONFIRMAR.propuesta };
  simularAlmacen();
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const metodo = String(init?.method ?? "GET");
    const cuerpo = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    llamadas.push({ url: String(url), metodo, cuerpo });
    if (String(url).includes("/api/files/upload")) return json({ file_id: "f-1", kind: "telefonica_base_cliente", original_name: "b.xlsx", size: 1, ext: "xlsx" }, 201);
    if (String(url).includes("/rondas")) return json({ ok: true });
    if (String(url).endsWith("/base-cliente/columnas")) return json(columnas);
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
  await act(async () => { raiz.render(<MemoryRouter><BaseDelCliente config={config} ronda={ronda} /></MemoryRouter>); });
  await esperar();
};

const elegirExcel = async () => {
  const entrada = contenedor.querySelector<HTMLInputElement>("input[type=file]");
  if (!entrada) throw new Error("Sin entrada de archivo");
  Object.defineProperty(entrada, "files", { value: [new File(["x"], "b.xlsx")], configurable: true });
  await act(async () => { entrada.dispatchEvent(new Event("change", { bubbles: true })); });
  await esperar();
};

describe("Telefónica › Base del cliente", () => {
  it("sin la ruta en el backend, la ronda queda sin base con su causa y la vista no rompe", async () => {
    simularBackend(() => new Response(JSON.stringify({ error: "404 - Resource Not Found" }), { status: 404 }));
    await montar();
    expect(contenedor.textContent).toContain("Excel con los contactos del cliente");
    expect(contenedor.textContent).toContain("Esta versión de la app aún no lee la base del cliente.");
    expect(contenedor.querySelector(".rec-tel-base-cliente")?.getAttribute("aria-busy")).toBe("false");
    expect(contenedor.textContent).not.toContain("Filas leídas");
  });

  it("las columnas unidas en el nombre se muestran como nombre y no como Sin uso", async () => {
    simularBackend(() => json({
      ...RESUMEN, otras_columnas: ["Apellidos", "Nombres", "Correo"],
      columnas_emparejadas: [{ columna: "Nombre", del_excel: "Apellidos + Nombres" }],
      vista_previa: [{ "Código de usuario": "1023", Nombre: "Rojas Flores Carmen" }],
    }));
    await montar();
    const dato = (rotulo: string) => [...contenedor.querySelectorAll("dt")].find((x) => x.textContent === rotulo)?.nextElementSibling;
    expect(dato("Nombre")?.querySelectorAll("span, li").length).toBeGreaterThanOrEqual(2);
    expect(dato("Sin uso")?.textContent).toBe("Correo");
  });

  it("subir el Excel pasa por el upload, muestra los casos, los problemas con sus filas y las primeras filas", async () => {
    simularBackend(() => json({ ronda: 2, filas: 0 }));
    await montar();
    await elegirExcel();

    expect(llamadas.some((l) => l.url.includes("/api/files/upload?kind=telefonica_base_cliente"))).toBe(true);
    const post = llamadas.find((l) => l.metodo === "POST" && l.url.endsWith("/telefonica/base-cliente"));
    expect(post?.cuerpo).toEqual({ id: "telefonica.principal", ronda: 2, file_id: "f-1" });
    const texto = contenedor.textContent ?? "";
    expect(texto).toContain("1,401: 1,001 de muestra y 400 de respaldo");
    expect(texto).toContain("Código repetido");
    expect(texto).toContain("El código 1023 aparece dos veces.");
    expect(texto).toContain("Filas 4 y 9");
    expect(texto).toContain("Mostrando 2 de 1,401 filas del Excel, tal como entran al libro de barrido.");
  });

  it("un Excel con otros nombres se confirma columna por columna y viaja con sus usos", async () => {
    simularBackend(() => json({ ronda: 2, filas: 0 }));
    columnas = POR_CONFIRMAR;
    await montar();
    await elegirExcel();
    const dialogo = document.querySelector("[role=dialog]");
    expect(dialogo?.textContent).toContain("b.xlsx: 1,401 filas y 3 columnas");
    expect(dialogo?.textContent).toContain("Dato personal: no va al libro de los operadores");
    expect(llamadas.some((l) => l.url.endsWith("/telefonica/base-cliente") && l.metodo === "POST")).toBe(false);
    await act(async () => { boton("Leer la base").click(); });
    await esperar();
    const post = llamadas.find((l) => l.metodo === "POST" && l.url.endsWith("/telefonica/base-cliente"));
    expect(post?.cuerpo).toEqual({ id: "telefonica.principal", ronda: 2, file_id: "f-1", usos: { Expediente: "llave", Celular: "telefono", DNI: "ninguno" } });
    expect(document.querySelector("[role=dialog]")).toBeNull();
    expect(contenedor.textContent).toContain("Filas leídas");
  });

  it("con una hoja por público se elige la hoja, y esa es la que se lee", async () => {
    simularBackend(() => json({ ronda: 2, filas: 0 }));
    columnas = { ...POR_CONFIRMAR, hoja: "Docentes", hojas: ["Docentes", "Estudiantes"], avisos: ["El encabezado está en la fila 4."] };
    await montar();
    await elegirExcel();
    const dialogo = () => document.querySelector("[role=dialog]")?.textContent ?? "";
    expect(dialogo()).toContain("Hoja con la base");
    expect(dialogo()).toContain("El encabezado está en la fila 4.");
    await act(async () => { boton("Leer la base").click(); });
    await esperar();
    expect(llamadas.find((l) => l.metodo === "POST" && l.url.endsWith("/telefonica/base-cliente"))?.cuerpo).toMatchObject({ hoja: "Docentes" });
  });

  it("corregir columnas trabaja sobre la base leída, sin archivo", async () => {
    simularBackend(() => json(RESUMEN));
    columnas = POR_CONFIRMAR;
    await montar();
    await act(async () => { boton("Corregir columnas").click(); });
    await esperar();
    await act(async () => { boton("Guardar columnas").click(); });
    await esperar();
    expect(llamadas.some((l) => l.url.includes("/api/files/upload"))).toBe(false);
    const post = llamadas.find((l) => l.metodo === "POST" && l.url.endsWith("/telefonica/base-cliente"));
    expect(post?.cuerpo).toMatchObject({ ronda: 2, usos: { DNI: "ninguno" } });
    expect(post?.cuerpo).not.toHaveProperty("file_id");
  });

  it("si se declararon otras cantidades a mano, se dice y se pueden tomar las de la base", async () => {
    simularBackend(() => json(RESUMEN));
    const guardar = vi.fn();
    const pintar = async (muestra: number) => {
      await act(async () => { raiz.render(<MemoryRouter><BaseDelCliente config={{ ...config, muestra, backup: 400 }} ronda={2} guardar={guardar} /></MemoryRouter>); });
      await esperar();
    };
    await pintar(1001);
    expect(contenedor.textContent).not.toContain("La campaña declara");
    await pintar(1000);
    expect(contenedor.textContent).toContain("La campaña declara 1,000 de muestra y 400 de respaldo.");
    await act(async () => { boton("Usar las cantidades de la base").click(); });
    expect(guardar).toHaveBeenCalledWith({ muestra: 1001, backup: 400 });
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
    expect(contenedor.textContent).toContain("Excel con los contactos del cliente");
  });

  it("una ronda cerrada se consulta: no se sube ni se quita su base", async () => {
    simularBackend(() => json({ ...RESUMEN, ronda: 1 }));
    await montar(1);
    expect(boton("Reemplazar el Excel").disabled).toBe(true);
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
