// @vitest-environment happy-dom
// Chip de proyectos dentro de un proyecto (ADR 0154): el nombre de esta ventana, el avance del que se prepara o
// cuántos más hay; el menú con su estado, Entrar en los listos, abrir otro e ir al selector; y el aviso cuando otro
// pasa a listo.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ProyectoAbierto, ProyectosAbiertosApi } from "../types";
import type { UseProjectReturn } from "../useProject";
import { ProyectosAbiertosMenu } from "../ProyectosAbiertosMenu";

const AHORA = Date.now();

function abierto(id: string, estado: ProyectoAbierto["estado"], percent = 0): ProyectoAbierto {
  return {
    id,
    path: `/datos/${id}.pulso`,
    nombre: `Proyecto ${id.toUpperCase()}`,
    color: "marino",
    estado,
    port: 8800,
    sid: `sid-${id}`,
    alojaLobby: id === "a",
    abiertoEn: AHORA - 20_000,
    warmup: {
      estimacion: null,
      jobId: "j",
      inicioMs: AHORA - 10_000,
      progress: estado === "preparando" ? { phase: "running", percent, message: "Preparando consultas de revision" } : null,
      result: null,
    },
    error: null,
    autoEntrar: false,
  };
}

function proyecto(estado: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): UseProjectReturn {
  return {
    status: { has_project: true, path: "/datos/a.pulso", name: "Proyecto A", dirty: false, last_saved_at: null, ...estado },
    busy: false,
    guardando: false,
    error: "",
    ...extra,
  } as unknown as UseProjectReturn;
}

let host: HTMLDivElement;
let root: Root;
let emitir: (l: ProyectoAbierto[]) => void = () => undefined;

function apiFalsa(lista: ProyectoAbierto[]): ProyectosAbiertosApi {
  return {
    tope: 3,
    list: vi.fn(async () => lista),
    onChange: vi.fn((cb: (l: ProyectoAbierto[]) => void) => {
      emitir = cb;
      return () => undefined;
    }),
    open: vi.fn(async () => ({ ok: true as const, id: "z" })),
    create: vi.fn(async () => ({ ok: true as const, id: "z" })),
    enter: vi.fn(async () => undefined),
    close: vi.fn(async () => ({ ok: true })),
    current: vi.fn(async () => lista[0] ?? null),
    showLobby: vi.fn(async () => undefined),
  };
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

async function pintar(lista: ProyectoAbierto[], onOpenProjectViewer = vi.fn(), estado: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  const api = apiFalsa(lista);
  await act(async () => {
    root.render(<ProyectosAbiertosMenu api={api} project={proyecto(estado, extra)} onOpenProjectViewer={onOpenProjectViewer} />);
  });
  await act(async () => {
    await Promise.resolve();
  });
  return api;
}

const chip = () => host.querySelector<HTMLButtonElement>(".proy-chip");

async function abrirMenu() {
  await act(async () => {
    chip()?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }));
    chip()?.click();
  });
  return document.querySelector(".proy-menu");
}

describe("chip de proyectos", () => {
  test("con otro preparándose muestra su anillo y su porcentaje", async () => {
    await pintar([abierto("a", "listo"), abierto("b", "preparando", 42)]);
    expect(chip()?.textContent).toContain("Proyecto A");
    expect(host.querySelector(".proy-anillo")).not.toBeNull();
    expect(host.querySelector(".proy-chip-otros")?.textContent).toBe("42 %");
  });

  test("sin preparación en curso dice cuántos más hay abiertos", async () => {
    await pintar([abierto("a", "listo"), abierto("b", "listo"), abierto("c", "espera")]);
    expect(host.querySelector(".proy-chip-otros")?.textContent).toBe("+2");
  });

  test("con cambios: chip ámbar, \"sin guardar\" y el motivo en el nombre accesible, como el indicador anterior", async () => {
    await pintar([abierto("a", "listo")], vi.fn(), {
      dirty: true,
      dirty_reasons: [{ motivo: "monitoreo_config", veces: 1, primera: "2026-12-01T10:00:00Z", ultima: "2026-12-01T10:00:00Z" }],
    });
    expect(chip()?.className).toContain("is-dirty");
    const estado = host.querySelector(".proy-chip-estado.is-dirty");
    expect(estado?.textContent).toContain("Sin guardar en el archivo");
    expect(estado?.getAttribute("aria-label")).toMatch(/Cambios sin guardar: /);
  });

  test("guardado: chip verde y cuánto hace del último guardado", async () => {
    await pintar([abierto("a", "listo")], vi.fn(), { dirty: false, last_saved_at: new Date(Date.now() - 5 * 60_000).toISOString() });
    expect(chip()?.className).toContain("is-saved");
    expect(host.querySelector(".proy-chip-estado.is-saved")?.textContent).not.toBe("");
    expect(host.querySelector(".proy-chip-estado.is-dirty")).toBeNull();
  });

  test("mientras guarda dice \"guardando\" aunque siga con cambios (⌘S no parece ignorado)", async () => {
    await pintar([abierto("a", "listo")], vi.fn(), { dirty: true }, { guardando: true });
    expect(host.querySelector(".proy-chip-estado.is-guardando")?.textContent).toContain("Guardando");
    expect(host.querySelector(".proy-chip-estado.is-dirty")).toBeNull();
  });

  test("si guardar falló lo dice, con el motivo", async () => {
    await pintar([abierto("a", "listo")], vi.fn(), { dirty: true }, { error: "No se pudo escribir el archivo." });
    const estado = host.querySelector(".proy-chip-estado.is-error");
    expect(estado?.textContent).toContain("No se guardó");
    expect(estado?.getAttribute("title")).toBe("No se pudo escribir el archivo.");
  });

  test("solo, no agrega nada al nombre", async () => {
    await pintar([abierto("a", "listo")]);
    expect(host.querySelector(".proy-chip-otros")).toBeNull();
  });

  test("el menú lista el estado de cada uno; Entrar en los listos; abrir otro e ir al selector", async () => {
    const ver = vi.fn();
    const api = await pintar([abierto("a", "listo"), abierto("b", "listo"), abierto("c", "preparando", 30)], ver);
    const menu = await abrirMenu();
    expect(menu).not.toBeNull();
    expect(menu?.textContent).toContain("Proyectos abiertos");
    expect(menu?.textContent).toContain("Este proyecto");
    expect(menu?.textContent).toContain("Listo");
    expect(menu?.textContent).toContain("Preparando consultas de revisión, 30 %");
    // Tope alcanzado: abrir otro se desactiva.
    const abrirOtro = Array.from(menu?.querySelectorAll("button") ?? []).find((b) => b.textContent?.includes("Abrir otro proyecto"));
    expect(abrirOtro?.disabled).toBe(true);
    await act(async () => {
      menu?.querySelector<HTMLButtonElement>("[aria-label='Entrar a Proyecto B']")?.click();
    });
    expect(api.enter).toHaveBeenCalledWith("b");

    const menu2 = await abrirMenu();
    await act(async () => {
      Array.from(menu2?.querySelectorAll("button") ?? []).find((b) => b.textContent?.includes("Ir al selector de proyectos"))?.click();
    });
    expect(api.showLobby).toHaveBeenCalled();

    const menu3 = await abrirMenu();
    await act(async () => {
      menu3?.querySelector<HTMLButtonElement>(".proy-fila.is-activo")?.click();
    });
    expect(ver).toHaveBeenCalled();
  });

  test("el aviso aparece cuando otro pasa a listo y Entrar lleva a él", async () => {
    const api = await pintar([abierto("a", "listo"), abierto("b", "preparando", 90)]);
    expect(document.querySelector(".proy-aviso")).toBeNull();
    await act(async () => {
      emitir([abierto("a", "listo"), abierto("b", "listo")]);
    });
    const aviso = document.querySelector(".proy-aviso");
    expect(aviso?.textContent).toContain("Proyecto B está listo.");
    await act(async () => {
      aviso?.querySelector<HTMLButtonElement>(".proy-entrar")?.click();
    });
    expect(api.enter).toHaveBeenCalledWith("b");
    expect(document.querySelector(".proy-aviso")).toBeNull();
  });

  test("el aviso se va solo a los 10 s, salvo mientras se usa (foco encima)", async () => {
    vi.useFakeTimers();
    try {
      await pintar([abierto("a", "listo"), abierto("b", "preparando", 90)]);
      await act(async () => {
        emitir([abierto("a", "listo"), abierto("b", "listo")]);
      });
      const entrar = document.querySelector<HTMLButtonElement>(".proy-aviso .proy-entrar");
      expect(entrar).not.toBeNull();
      await act(async () => {
        // happy-dom no emite focusin con focus(); React escucha focusin para onFocus.
        entrar?.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      });
      await act(async () => {
        vi.advanceTimersByTime(15_000);
      });
      expect(document.querySelector(".proy-aviso"), "con el foco encima no se va").not.toBeNull();
      await act(async () => {
        entrar?.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      });
      await act(async () => {
        vi.advanceTimersByTime(10_000);
      });
      expect(document.querySelector(".proy-aviso")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
