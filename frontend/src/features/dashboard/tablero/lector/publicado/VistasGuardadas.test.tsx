// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Pagina, Vista } from "../../modelo/tipos";
import { describirVista, nombreLibre, nombreSugerido, vistaNueva, VistasGuardadas, type VistasGuardadasProps } from "./VistasGuardadas";

const paginas: Pagina[] = [
  { id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [] },
  { id: "p2", nombre: "Actitudes", icono: "", base_datos: null, filtro: null, bloques: [] },
];
const vistas: Vista[] = [{ id: "v1", nombre: "Mujeres", pagina: "p1", filtro: [{ variable: "E2_sex", codigo: "2" }] }];
const enPalabras = (f: { variable: string; codigo: string }) => (f.variable === "E2_sex" ? "Sexo: Mujer" : `${f.variable}: ${f.codigo}`);

describe("vistas guardadas: modelo", () => {
  it("propone un nombre con la página y las categorías, sin repetir", () => {
    expect(nombreSugerido("Panorama", ["Mujer", "Secundaria"])).toBe("Panorama: Mujer y Secundaria");
    expect(nombreSugerido("Panorama", [])).toBe("Panorama");
    expect(nombreLibre("Panorama", ["Panorama", "Panorama 2"])).toBe("Panorama 3");
    expect(nombreLibre("  ", [])).toBe("Vista");
  });

  it("guarda la página y los filtros, con id y nombre libres", () => {
    const v = vistaNueva(vistas, "Mujeres", "p2", [{ variable: "M3_edu", codigo: "3" }]);
    expect(v).toEqual({ id: "v2", nombre: "Mujeres 2", pagina: "p2", filtro: [{ variable: "M3_edu", codigo: "3" }] });
  });

  it("describe la vista con su página y su filtro en palabras", () => {
    expect(describirVista(vistas[0], paginas, enPalabras)).toBe("Panorama, con Sexo: Mujer");
    expect(describirVista({ ...vistas[0], pagina: "px", filtro: [] }, paginas, enPalabras)).toBe("Página retirada");
  });
});

describe("vistas guardadas: panel", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  const pintar = (extra: Partial<VistasGuardadasProps> = {}) => {
    const props: VistasGuardadasProps = {
      vistas, paginas, abierto: true, onAbierto: vi.fn(), sugerido: "Panorama: Mujer", puedeGuardar: true,
      onGuardar: vi.fn(), onAbrir: vi.fn(), onQuitar: vi.fn(), enlaceDe: (v) => `http://x/tablero?pestana=${v?.pagina ?? "p1"}`, filtroEnPalabras: enPalabras, ...extra,
    };
    act(() => root.render(<VistasGuardadas {...props} />));
    return props;
  };

  it("el botón declara el desplegable, sin rol de diálogo", () => {
    pintar();
    const boton = host.querySelector("button[aria-expanded]");
    expect(boton?.getAttribute("aria-expanded")).toBe("true");
    expect(host.querySelector(`#${CSS.escape(boton?.getAttribute("aria-controls") ?? "")}`)).not.toBeNull();
    expect(host.querySelector("[role='dialog']")).toBeNull();
  });

  it("guarda con el nombre escrito, abre y quita una vista", () => {
    const p = pintar();
    const form = host.querySelector("form");
    act(() => form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(p.onGuardar).toHaveBeenCalledWith("Panorama: Mujer");
    act(() => (host.querySelector(".tb-vista-abrir") as HTMLButtonElement).click());
    expect(p.onAbrir).toHaveBeenCalledWith(vistas[0]);
    act(() => (host.querySelector("[aria-label='Quitar Mujeres']") as HTMLButtonElement).click());
    expect(p.onQuitar).toHaveBeenCalledWith(vistas[0]);
  });

  it("copia el enlace con la función que le dan y lo dice", async () => {
    const copiar = vi.fn(async () => undefined);
    pintar({ copiar });
    await act(async () => (host.querySelector("[aria-label='Copiar el enlace de Mujeres']") as HTMLButtonElement).click());
    expect(copiar).toHaveBeenCalledWith("http://x/tablero?pestana=p1");
    expect(host.querySelector(".tb-vistas-aviso")?.textContent).toBe("Enlace copiado");
  });

  it("si no pudo copiar, o no hay con qué, muestra el enlace para copiarlo a mano", async () => {
    pintar({ copiar: vi.fn(async () => { throw new Error("sin permiso"); }) });
    await act(async () => (host.querySelector("[aria-label='Copiar el enlace de Mujeres']") as HTMLButtonElement).click());
    expect((host.querySelector(".tb-vistas-aviso input") as HTMLInputElement).value).toBe("http://x/tablero?pestana=p1");
    pintar({ copiar: undefined });
    act(() => (host.querySelector("[aria-label='Copiar el enlace de Mujeres']") as HTMLButtonElement).click());
    expect((host.querySelector(".tb-vistas-aviso input") as HTMLInputElement).value).toBe("http://x/tablero?pestana=p1");
  });

  it("en el visor no hay formulario: se copia el enlace de lo que se ve", () => {
    pintar({ puedeGuardar: false, onQuitar: undefined });
    expect(host.querySelector("form")).toBeNull();
    expect(host.textContent).toContain("Copiar el enlace de esta vista");
    expect(host.querySelector("[aria-label='Quitar Mujeres']")).toBeNull();
  });

  it("Esc cierra el panel", () => {
    const p = pintar();
    act(() => host.querySelector("input")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(p.onAbierto).toHaveBeenCalledWith(false);
  });
});
