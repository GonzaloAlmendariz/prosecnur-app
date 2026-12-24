// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { CopiaRecuperada } from "../../api/bootClient";
import type { ProyectoAbierto } from "../../features/project/types";

const COPIA: CopiaRecuperada = {
  id: "copia_1",
  nombre: "Estudio de prueba",
  ruta: "/datos/a.pulso",
  ruta_copia: "/app/recuperacion/copia_1.pulso",
  hora_copia: "2026-12-10T15:41:00",
  archivo_existe: true,
  hora_archivo: "2026-12-10T14:10:00",
  motivos: [{ motivo: "monitoreo_config", veces: 2 }, { motivo: "codif_por_base", veces: 1 }, { motivo: "algo", veces: 1 }],
};
let copias: CopiaRecuperada[] = [];
const descartar = vi.fn(async () => { copias = []; return { ok: true as const }; });
vi.mock("../../api/bootClient", () => ({
  bootApiCopiasRecuperadas: vi.fn(async () => copias),
  bootApiDescartarCopia: (...a: unknown[]) => descartar(...(a as [])),
}));

import { TrabajoRecuperado } from "./TrabajoRecuperado";

let host: HTMLDivElement;
let root: Root;
const abrir = vi.fn();
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  copias = [COPIA];
  abrir.mockClear();
  descartar.mockClear();
});
afterEach(() => { act(() => root.unmount()); host.remove(); });

async function pintar(abiertos: Partial<ProyectoAbierto>[] = [], lleno = false) {
  await act(async () => { root.render(<TrabajoRecuperado abiertos={abiertos as ProyectoAbierto[]} lleno={lleno} onAbrir={abrir} />); });
}
const boton = (nombre: string) => Array.from(host.querySelectorAll("button")).find((b) => b.textContent === nombre);
const pulsar = (nombre: string) => act(async () => { boton(nombre)!.click(); });

describe("Trabajo recuperado", () => {
  test("sin copias no dice nada", async () => {
    copias = [];
    await pintar();
    expect(host.textContent).toBe("");
  });

  test("la copia y el archivo con su hora, y las áreas con cambios", async () => {
    await pintar();
    const filas = Array.from(host.querySelectorAll("[data-version]")).map((f) => Array.from(f.children).map((c) => c.textContent));
    expect(filas).toEqual([
      ["Copia recuperada", "jue 10 dic, 15:41", "Monitoreo, Codificación"],
      ["Archivo guardado", "jue 10 dic, 14:10", "Último guardado"],
    ]);
  });

  test("la persona elige cuál abrir", async () => {
    await pintar();
    await pulsar("Abrir la copia recuperada");
    await pulsar("Abrir el archivo guardado");
    expect(abrir.mock.calls).toEqual([[COPIA.ruta_copia], [COPIA.ruta]]);
  });

  test("con el proyecto abierto o el cupo lleno no se abre la copia", async () => {
    await pintar([{ path: "/datos/A.pulso", estado: "listo" }]);
    expect(boton("Abrir la copia recuperada")!.disabled).toBe(true);
    expect(boton("Abrir el archivo guardado")).toBeUndefined();
    expect(host.textContent).toContain("Cierra el proyecto para abrir su copia.");
    await pintar([], true);
    expect(boton("Abrir la copia recuperada")!.disabled).toBe(true);
  });

  test("descartar pide confirmación", async () => {
    await pintar();
    await pulsar("Descartar");
    expect(descartar).not.toHaveBeenCalled();
    await pulsar("Descartar la copia");
    expect(descartar).toHaveBeenCalledWith("copia_1");
    expect(host.textContent).toBe("");
  });

  test("si el archivo ya no está, solo se ofrece la copia", async () => {
    copias = [{ ...COPIA, archivo_existe: false, hora_archivo: null }];
    await pintar();
    expect(boton("Abrir el archivo guardado")).toBeUndefined();
    expect(host.textContent).toContain("El archivo ya no está en su carpeta");
  });
});
