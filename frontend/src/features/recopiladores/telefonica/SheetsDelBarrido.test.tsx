// @vitest-environment happy-dom
// Salida a campo › Entrega al equipo, el Sheets del barrido, contra un fetch simulado según el contrato del backend
// (router_telefonica_drive.R). Lo que vigila: crear manda la campaña y si van los casos, muestra la carpeta y relee la
// campaña; cada error dice su causa y ofrece lo que lo resuelve; pegar un enlace propio sigue disponible.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarConfigTelefonica, normalizarResumenBaseDeBarrido, type ResumenBaseDeBarrido } from "../../../api/materialTelefonica";
import { normalizarSupervisionEnDrive } from "../../../api/materialTelefonicaSupervision";
import { SheetsDelBarrido } from "./SheetsDelBarrido";

type Llamada = { url: string; metodo: string; cuerpo: unknown };
let llamadas: Llamada[];
let contenedor: HTMLDivElement;
let raiz: Root;
let ubicacion = "";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const RESPUESTA_DRIVE = {
  ok: true, campaign_id: "telefonica.principal", spreadsheet_id: ["lib-1"], url: ["https://docs.google.com/spreadsheets/d/lib-1/edit"],
  hojas: [{ hoja: "Barrido", accion: "sembrada", filas: [120] }, { hoja: "Información", accion: "respetada", filas: 0 }],
  columnas: ["Cod pulso"], sin_sensibles: {}, pestana: ["Barrido"], creado: [true],
  carpeta: { id: "car-1", nombre: "Estudio Demo", url: "https://drive.google.com/drive/folders/car-1" }, avisos: {},
};

const almacen = new Map<string, string>();

function simularBackend(drive: () => Response) {
  llamadas = [];
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => almacen.get(k) ?? null,
    setItem: (k: string, v: string) => { almacen.set(k, v); },
    removeItem: (k: string) => { almacen.delete(k); },
  });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const metodo = String(init?.method ?? "GET");
    const cuerpo = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    llamadas.push({ url: String(url), metodo, cuerpo });
    if (String(url).includes("/telefonica/sheets/drive")) return drive();
    return json({ disponible: false, motivo: "Sin selección" });
  }));
}

const esperar = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };

const boton = (nombre: string): HTMLButtonElement => {
  const b = [...contenedor.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.textContent?.trim() === nombre);
  if (!b) throw new Error(`Sin botón "${nombre}"`);
  return b;
};

function Ubicacion() {
  const l = useLocation();
  ubicacion = `${l.pathname}${l.search}`;
  return null;
}

const CON_CASOS: ResumenBaseDeBarrido = normalizarResumenBaseDeBarrido({ disponible: true, casos: 120, muestra: 120, respaldo: 0, responsables: 2 });

const montar = async (barrido: Record<string, unknown> = {}, onCambio = () => undefined, resumen: ResumenBaseDeBarrido | null = CON_CASOS) => {
  const config = normalizarConfigTelefonica({ campaign_id: "telefonica.principal", llave: "Código", muestra: 120, backup: 0, telefonos: 2, barrido });
  await act(async () => {
    raiz.render(
      <MemoryRouter initialEntries={["/material-campo?seccion=material&pestana=libro"]}>
        <Ubicacion />
        <SheetsDelBarrido config={config} campaignId="telefonica.principal" resumen={resumen} onCambio={onCambio} />
      </MemoryRouter>,
    );
  });
  await esperar();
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

describe("Sheets del barrido › Crear en Drive", () => {
  it("sin libro, el primario genera: manda la campaña, muestra la carpeta y relee la campaña", async () => {
    simularBackend(() => json(RESPUESTA_DRIVE));
    const onCambio = vi.fn();
    await montar({}, onCambio);
    expect(contenedor.textContent).not.toContain("Abrir el Sheets");
    // Pegar un enlace propio sigue disponible, en segundo lugar.
    const enlace = () => contenedor.querySelector('input[aria-label="Enlace del Sheets del barrido"]');
    expect(enlace()).toBeNull();
    await act(async () => { boton("Usar un Sheets propio").click(); });
    expect(enlace()).not.toBeNull();

    await act(async () => { boton("Crear en Drive").click(); });
    await esperar();
    const post = llamadas.find((l) => l.url.includes("/telefonica/sheets/drive"));
    expect(post?.metodo).toBe("POST");
    expect(post?.cuerpo).toEqual({ id: "telefonica.principal", con_casos: false });
    expect(onCambio).toHaveBeenCalledTimes(1);
    const carpeta = [...contenedor.querySelectorAll("a")].find((a) => a.textContent?.includes('Carpeta "Estudio Demo" en Drive'));
    expect(carpeta?.getAttribute("href")).toBe("https://drive.google.com/drive/folders/car-1");
    expect(contenedor.textContent).toContain("Barrido: creada (120 filas)");
    expect(contenedor.textContent).toContain("Información: ya existía, sin tocar");
  });

  it("los casos van solo si el analista lo marca, y sin casos el interruptor queda apagado con la causa", async () => {
    simularBackend(() => json(RESPUESTA_DRIVE));
    await montar();
    const interruptor = () => contenedor.querySelector<HTMLButtonElement>('[role="switch"]');
    expect(contenedor.textContent).toContain("La hoja se crea sin casos");
    await act(async () => { interruptor()?.click(); });
    expect(contenedor.textContent).toContain("120 filas con el código, el nombre, los teléfonos y el operador de cada caso");
    await act(async () => { boton("Crear en Drive").click(); });
    await esperar();
    expect(llamadas.find((l) => l.url.includes("/telefonica/sheets/drive"))?.cuerpo).toEqual({ id: "telefonica.principal", con_casos: true });

    await montar({}, () => undefined, normalizarResumenBaseDeBarrido({ disponible: false, motivo: "Faltan los casos del barrido." }));
    expect(interruptor()?.disabled).toBe(true);
    expect(interruptor()?.getAttribute("aria-checked")).toBe("false");
    expect(contenedor.textContent).toContain("Faltan los casos del barrido.");
  });

  it("con el Sheets ya creado: abrirlo o crear las pestañas que falten", async () => {
    simularBackend(() => json(RESPUESTA_DRIVE));
    await montar({ construido: true, url: "https://docs.google.com/spreadsheets/d/lib-1/edit", pestana: "Barrido", monitoreo_lo_toma: "material" });
    const abrir = [...contenedor.querySelectorAll("a")].find((a) => a.textContent?.includes("Abrir el Sheets"));
    expect(abrir?.getAttribute("href")).toBe("https://docs.google.com/spreadsheets/d/lib-1/edit");
    expect(boton("Crear las pestañas que falten")).toBeTruthy();
  });

  it("si el Sheets quedó atrás de la base, dice en qué y la pestaña nueva puede llevar los casos", async () => {
    simularBackend(() => json(RESPUESTA_DRIVE));
    const creado = { construido: true, url: "https://docs.google.com/spreadsheets/d/lib-1/edit", pestana: "Barrido" };
    await montar(creado);
    expect(contenedor.querySelector('[role="switch"]')).toBeNull();
    await montar({ ...creado, diferencia: { columnas: "Sede", otra_base: [false] } });
    expect(contenedor.textContent).toContain('No tiene la columna "Sede".');
    await act(async () => { contenedor.querySelector<HTMLButtonElement>('[role="switch"]')?.click(); });
    await act(async () => { boton("Crear las pestañas que falten").click(); });
    await esperar();
    expect(llamadas.find((l) => l.url.includes("/telefonica/sheets/drive"))?.cuerpo).toEqual({ id: "telefonica.principal", con_casos: true });
  });

  it("E_DRIVE_SCOPE muestra el mensaje del backend y Reconectar Google abre Conexiones", async () => {
    simularBackend(() => json({ error: { code: "E_DRIVE_SCOPE", message: "La conexión con Google no tiene permiso de Drive: reconecta Google para autorizar la subida de archivos." } }, 409));
    await montar();
    await act(async () => { boton("Crear en Drive").click(); });
    await esperar();
    const alerta = contenedor.querySelector(".rec-tel-drive-fallo");
    expect(alerta?.textContent).toContain("La conexión con Google no tiene permiso de Drive");
    expect(alerta?.textContent).not.toContain("E_DRIVE_SCOPE");
    await act(async () => { boton("Reconectar Google").click(); });
    expect(ubicacion).toContain("panel=configuracion");
    expect(ubicacion).toContain("foco=connections");
  });

  it("sin nombre del estudio en la Ficha, lo dice y enlaza la Ficha; un fallo de Google dice su causa", async () => {
    simularBackend(() => json({ error: { code: "E_COLLECTION_TELEFONICA_DRIVE_SIN_ESTUDIO", message: "Falta el nombre del estudio en la Ficha del estudio: la carpeta de Drive lleva ese nombre." } }, 422));
    await montar();
    await act(async () => { boton("Crear en Drive").click(); });
    await esperar();
    const ficha = [...contenedor.querySelectorAll("a")].find((a) => a.textContent?.includes("Abrir la Ficha del estudio"));
    expect(ficha?.getAttribute("href")).toBe("/?panel=estudio");
    expect(contenedor.querySelector(".rec-tel-drive-fallo")?.textContent).toContain("Falta el nombre del estudio");
  });

  it("un fallo de Google (502) dice qué no se pudo hacer y la respuesta de Google", async () => {
    simularBackend(() => json({ error: { code: "E_COLLECTION_TELEFONICA_DRIVE", message: "Google Sheets respondió HTTP 500: backendError" } }, 502));
    await montar();
    await act(async () => { boton("Crear en Drive").click(); });
    await esperar();
    expect(contenedor.querySelector(".rec-tel-drive-fallo")?.textContent).toBe("No se pudo subir a Drive. Google Sheets respondió HTTP 500: backendError");
  });
});

describe("normalización de la respuesta de Drive", () => {
  it("la base de un corte sin campos de Drive (backend anterior) se lee como una siembra sin carpeta", () => {
    const r = normalizarSupervisionEnDrive({ url: "https://docs.google.com/spreadsheets/d/s/edit", pestana: "Corte I", hojas: { hoja: "Corte I", accion: "sembrada", filas: 4 } });
    expect(r).toEqual({ url: "https://docs.google.com/spreadsheets/d/s/edit", pestana: "Corte I", hojas: [{ hoja: "Corte I", accion: "sembrada", filas: 4 }], creado: false, carpeta: null, avisos: [] });
  });

  it("un aviso de Google llega como texto suelto", () => {
    const r = normalizarSupervisionEnDrive({ url: "https://x", creado: [true], carpeta: { id: "c" }, avisos: "Quedó la pestaña vacía" });
    expect(r.carpeta).toEqual({ id: "c", nombre: "", url: "https://drive.google.com/drive/folders/c" });
    expect(r.avisos).toEqual(["Quedó la pestaña vacía"]);
  });
});
