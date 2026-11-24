// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../../../../../api/core";
import type { ImagenDelTablero } from "../../../../../api/dashboardTablero";
import { useToasterStore } from "../../../../../components/toasterStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { agregarLogos } from "../../modelo/logos";
import type { Tablero } from "../../modelo/tipos";
import { tableroDePrueba } from "../../recorridos/recorridosDePrueba";
import { consecuenciaDeQuitar, LogosDelTablero, textoDeUso } from "./LogosDelTablero";

const api = vi.hoisted(() => ({ subir: vi.fn<(nombre: string, datos: string) => Promise<unknown>>(), listar: vi.fn<() => Promise<unknown>>() }));
vi.mock("../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
  apiTableroSubirImagen: api.subir,
  apiTableroImagenes: api.listar,
}));

const t0 = tableroDePrueba();
const LOGO = t0.identidad.logos[0].id;
const OTRO = "7a2d3b0f-4c8e-4f2b-8d66-3e9f1c8b5f24";
const sinLogos: Tablero = { ...t0, identidad: { ...t0.identidad, logos: [] }, recorridos: [] };
const dosLogos = agregarLogos(t0, [{ id: OTRO, alt: "" }]);
const imagen = (id: string, nombre: string): ImagenDelTablero => ({ id, nombre, ancho: 120, alto: 40, bytes: 900 });
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2];
const archivo = (nombre: string, bytes: number[] = PNG) => new File([new Uint8Array(bytes)], nombre);

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // La dirección de cada miniatura lleva la sesión.
  vi.stubGlobal("localStorage", { getItem: () => "s1", setItem: () => undefined, removeItem: () => undefined });
  api.subir.mockReset();
  api.listar.mockReset().mockResolvedValue([imagen(LOGO, "logo.png"), imagen(OTRO, "aliado.jpg")]);
  useToasterStore.getState().limpiar();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

function Panel() {
  const t = useTableroStore((s) => s.documento)!;
  return <LogosDelTablero tablero={t} />;
}
const asentar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0)); });
async function pintar(t: Tablero) {
  useTableroStore.setState({ documento: t, guardado: t, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
  act(() => root.render(<Panel />));
  await asentar();
}
const doc = () => useTableroStore.getState().documento!;
const pasos = () => useTableroStore.getState().historial.atras.length;
const boton = (nombre: string, donde: ParentNode = document) => [...donde.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.getAttribute("aria-label") === nombre || b.textContent?.trim() === nombre);
const campo = (nombre: string) => [...host.querySelectorAll<HTMLInputElement>("input[type='file']")].find((i) => i.getAttribute("aria-label")?.startsWith(nombre))!;
async function elegirArchivos(input: HTMLInputElement, archivos: File[]) {
  Object.defineProperty(input, "files", { value: archivos, configurable: true });
  act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });
  await asentar();
}

describe("logos en el inspector del tablero", () => {
  it("vacío: lo dice, dice dónde salen y deja subir con el teclado", async () => {
    await pintar(sinLogos);
    expect(host.textContent).toContain("Sin logos. Los que se suban salen en la cabecera del tablero publicado.");
    const input = campo("Subir logo");
    expect(input.disabled).toBe(false);
    expect(host.querySelector(`label[for="${input.id}"]`)?.textContent).toContain("PNG o JPEG, hasta 1 MB");
    // Sin logos no se pregunta nada al motor.
    expect(api.listar).not.toHaveBeenCalled();
  });

  it("subir varios suma los que entraron en un solo paso de deshacer y dice la causa de los demás", async () => {
    api.subir.mockResolvedValueOnce(imagen("n-1", "a.png")).mockRejectedValueOnce(new ApiError("E_TABLERO_IMAGEN", "La imagen mide 8 por 8 px; cada lado va de 16 a 4000 px."));
    await pintar(sinLogos);
    await elegirArchivos(campo("Subir logo"), [archivo("a.png"), archivo("chica.png"), archivo("foto.gif", [71, 73, 70, 56]), archivo("enorme.png", [...PNG, ...new Array<number>(1024 * 1024).fill(0)])]);
    expect(doc().identidad.logos).toEqual([{ id: "n-1", alt: "" }]);
    expect(pasos()).toBe(1);
    // El GIF y el que pesa de más no llegan al motor; el tipo del data URI es el de los bytes.
    expect(api.subir.mock.calls.map((c) => c[0])).toEqual(["a.png", "chica.png"]);
    expect(api.subir.mock.calls[0][1]).toMatch(/^data:image\/png;base64,/);
    const alerta = host.querySelector("[role='alert']")!.textContent!;
    expect(alerta).toContain('"chica.png": La imagen mide 8 por 8 px; cada lado va de 16 a 4000 px.');
    expect(alerta).toContain('"foto.gif": No es PNG ni JPEG.');
    expect(alerta).toContain('"enorme.png": Pesa más de 1 MB.');
    expect(alerta).not.toMatch(/E_TABLERO|data URI/);
  });

  it("mientras sube lo dice y no admite otra subida", async () => {
    let soltar: (i: ImagenDelTablero) => void = () => undefined;
    api.subir.mockReturnValueOnce(new Promise((r) => { soltar = r; }));
    await pintar(sinLogos);
    await elegirArchivos(campo("Subir logo"), [archivo("a.png")]);
    expect(host.textContent).toContain("Subiendo el logo");
    expect(campo("Subir logo").disabled).toBe(true);
    await act(async () => { soltar(imagen("n-1", "a.png")); });
    await asentar();
    expect(host.textContent).not.toContain("Subiendo");
    expect(doc().identidad.logos).toHaveLength(1);
  });

  it("soltar un archivo lo sube; arrastrar otra cosa no activa la zona", async () => {
    api.subir.mockResolvedValue(imagen("n-1", "a.png"));
    await pintar(sinLogos);
    const zona = host.querySelector<HTMLElement>(".tablero-logos")!;
    const evento = (tipo: string, tipos: string[], archivos: File[]) => {
      const e = new Event(tipo, { bubbles: true, cancelable: true });
      Object.defineProperty(e, "dataTransfer", { value: { types: tipos, files: archivos } });
      act(() => { zona.dispatchEvent(e); });
      return e;
    };
    expect(evento("dragover", ["text/plain"], []).defaultPrevented).toBe(false);
    expect(zona.hasAttribute("data-encima")).toBe(false);
    expect(evento("dragover", ["Files"], []).defaultPrevented).toBe(true);
    expect(zona.hasAttribute("data-encima")).toBe(true);
    evento("drop", ["Files"], [archivo("a.png")]);
    await asentar();
    expect(zona.hasAttribute("data-encima")).toBe(false);
    expect(doc().identidad.logos.map((l) => l.id)).toEqual(["n-1"]);
  });

  it("una imagen que ya es un logo no se repite y se dice", async () => {
    api.subir.mockResolvedValue(imagen(LOGO, "logo.png"));
    await pintar(t0);
    await elegirArchivos(campo("Subir logo"), [archivo("logo.png")]);
    expect(doc()).toBe(t0);
    expect(host.querySelector("[role='alert']")?.textContent).toContain("Esa imagen ya está entre los logos.");
  });

  it("ordena con el teclado y el foco sigue en la fila; los extremos salen apagados", async () => {
    await pintar(dosLogos);
    expect(boton("Mover Logo del estudio arriba", host)?.disabled).toBe(true);
    expect(boton("Mover Logo 2 abajo", host)?.disabled).toBe(true);
    act(() => boton("Mover Logo 2 arriba", host)?.click());
    expect(doc().identidad.logos.map((l) => l.id)).toEqual([OTRO, LOGO]);
    expect(pasos()).toBe(1);
    // La fila subió al primer lugar: su botón se apaga y el foco queda en el otro de la misma fila.
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Mover Logo 1 abajo");
  });

  it("quitar uno sin uso es un paso y se puede deshacer desde el aviso", async () => {
    await pintar(dosLogos);
    act(() => boton("Quitar Logo 2", host)?.click());
    expect(doc().identidad.logos.map((l) => l.id)).toEqual([LOGO]);
    expect(pasos()).toBe(1);
    expect(document.activeElement).toBe(campo("Subir logo"));
    useToasterStore.getState().toasts[0].accion?.onSelect();
    expect(doc().identidad.logos.map((l) => l.id)).toEqual([LOGO, OTRO]);
  });

  it("quitar uno que se usa dice dónde antes: cancelar no cambia nada y confirmar es un paso", async () => {
    await pintar(dosLogos);
    act(() => boton("Quitar Logo del estudio", host)?.click());
    expect(doc()).toBe(dosLogos);
    const dialogo = document.querySelector<HTMLElement>("[role='dialog']")!;
    const usos = [...dialogo.querySelectorAll("li")].map((li) => li.textContent);
    expect(usos).toHaveLength(3);
    expect(usos.some((u) => u?.includes("logo de la portada"))).toBe(true);
    expect(dialogo.textContent).toContain('Las escenas pasan a mostrar "Logo 2".');
    act(() => boton("Cancelar", dialogo)?.click());
    expect(doc()).toBe(dosLogos);
    act(() => boton("Quitar Logo del estudio", host)?.click());
    act(() => boton("Quitar el logo", document.querySelector<HTMLElement>("[role='dialog']")!)?.click());
    expect(doc().identidad.logos.map((l) => l.id)).toEqual([OTRO]);
    expect(pasos()).toBe(1);
  });

  it("una imagen que ya no está en el proyecto lo dice y se sube de nuevo en su lugar", async () => {
    api.listar.mockResolvedValue([imagen(OTRO, "aliado.jpg")]);
    api.subir.mockResolvedValue(imagen("n-9", "logo.png"));
    await pintar(dosLogos);
    const fila = host.querySelector<HTMLElement>(".tablero-logo[data-estado='falta']")!;
    expect(fila.textContent).toContain("La imagen ya no está en el proyecto.");
    expect(fila.querySelector("img")).toBeNull();
    await elegirArchivos(campo("Subir de nuevo Logo del estudio"), [archivo("logo.png")]);
    expect(doc().identidad.logos).toEqual([{ id: "n-9", alt: "Logo del estudio" }, { id: OTRO, alt: "" }]);
    expect(pasos()).toBe(1);
    expect(host.querySelector(".tablero-logo[data-estado='falta']")).toBeNull();
  });

  it("si la lista no se pudo leer no se da ninguna imagen por perdida", async () => {
    api.listar.mockRejectedValue(new TypeError("Failed to fetch"));
    await pintar(dosLogos);
    expect(host.querySelectorAll(".tablero-logo[data-estado='falta']")).toHaveLength(0);
    expect(host.querySelectorAll(".tablero-logo img")).toHaveLength(2);
    // Una miniatura que no carga tampoco dice que la imagen se perdió.
    act(() => { host.querySelector(".tablero-logo img")!.dispatchEvent(new Event("error")); });
    expect(host.textContent).toContain("La imagen no se pudo cargar.");
    expect(host.textContent).not.toContain("ya no está en el proyecto");
  });

  it("los textos de uso concuerdan y nunca muestran un identificador", () => {
    expect(textoDeUso({ clase: "escena", id: "e1", recorrido: "Gerencia", numero: 2, titular: "" })).toBe('Recorrido "Gerencia": escena 2');
    expect(textoDeUso({ clase: "bloque", id: "b1", pagina: "" })).toBe('Página "Página sin nombre": un bloque Imagen');
    const uno = { clase: "bloque", id: "b1", pagina: "P" } as const;
    expect(consecuenciaDeQuitar([uno], dosLogos.identidad.logos, OTRO)).toBe("Ahí queda sin imagen.");
    expect(consecuenciaDeQuitar([uno, { ...uno, id: "b2" }], dosLogos.identidad.logos, OTRO)).toBe("En todos esos lugares queda sin imagen.");
    expect(consecuenciaDeQuitar([{ clase: "patron", id: "r", recorrido: "R" }], t0.identidad.logos, LOGO)).toBe("Las escenas quedan sin logo.");
  });
});
