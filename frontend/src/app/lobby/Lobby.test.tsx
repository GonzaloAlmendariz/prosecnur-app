// @vitest-environment happy-dom
// El lobby (ADR 0154) pintado en cada estado del prototipo con un `prosecnurApi.projects` falso: primer uso,
// recientes, uno preparándose, uno listo y otro preparando, tres abiertos con el tope, un error y la edición de
// recientes. Abrir, entrar y cerrar pasan sólo por el IPC.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ProyectoAbierto, ProyectosAbiertosApi, RecentProject } from "../../features/project/types";

vi.mock("../carga/RecorridoCarga", () => ({
  RecorridoCarga: () => <div data-testid="recorrido" />,
  SegmentosRecorrido: () => <div data-testid="segmentos" />,
}));

import { Lobby } from "./Lobby";

const AHORA = Date.now();

function abierto(id: string, estado: ProyectoAbierto["estado"], extra: Partial<ProyectoAbierto> = {}): ProyectoAbierto {
  return {
    id,
    path: `/datos/${id}.pulso`,
    nombre: `Proyecto ${id.toUpperCase()}`,
    color: "marino",
    estado,
    port: estado === "abriendo" ? 0 : 8800,
    sid: estado === "abriendo" ? null : `sid-${id}`,
    alojaLobby: false,
    abiertoEn: AHORA - 10_000,
    warmup: {
      estimacion: estado === "preparando" ? { ultima_apertura: { elapsed_ms: 228_000, at: "2026-11-26" } } : null,
      jobId: estado === "preparando" ? "job" : null,
      inicioMs: estado === "preparando" ? AHORA - 9_000 : null,
      progress: estado === "preparando" ? { phase: "running", percent: 30, message: "Preparando consultas de revision" } : null,
      result: null,
    },
    error: null,
    autoEntrar: false,
    ...extra,
  };
}

const RECIENTES: RecentProject[] = [
  { path: "/datos/a.pulso", name: "a", opened_at: new Date(AHORA - 3_600_000).toISOString() },
  { path: "/datos/b.pulso", name: "b", opened_at: new Date(AHORA - 90_000_000).toISOString() },
  { path: "/datos/c.pulso", name: "c", opened_at: new Date(AHORA - 400_000_000).toISOString() },
  { path: "/datos/d.pulso", name: "d", opened_at: new Date(AHORA - 900_000_000).toISOString() },
];

function apiFalsa(lista: ProyectoAbierto[]) {
  const api: ProyectosAbiertosApi = {
    tope: 3,
    list: vi.fn(async () => lista),
    onChange: vi.fn(() => () => undefined),
    open: vi.fn(async () => ({ ok: true as const, id: "x" })),
    create: vi.fn(async () => ({ ok: false as const, code: "E_CANCELADO" as const, message: "" })),
    enter: vi.fn(async () => undefined),
    close: vi.fn(async () => ({ ok: true })),
    current: vi.fn(async () => null),
    showLobby: vi.fn(async () => undefined),
  };
  return api;
}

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

async function pintar(lista: ProyectoAbierto[], recientes: RecentProject[] = RECIENTES) {
  const api = apiFalsa(lista);
  await act(async () => {
    root.render(
      <Lobby
        api={api}
        version="0.11.0"
        recientes={recientes}
        peeks={{}}
        onRecientesCambian={() => undefined}
        onQuitarReciente={vi.fn()}
        comando={null}
      />,
    );
  });
  await act(async () => {
    await Promise.resolve();
  });
  return api;
}

const texto = () => host.textContent ?? "";
const boton = (nombre: string) =>
  Array.from(host.querySelectorAll("button")).find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(nombre));

describe("lobby de proyectos", () => {
  test("primer uso: abrir y crear a la vista y el vacío de recientes", async () => {
    await pintar([], []);
    expect(host.querySelector("[data-boot-gate='sin-proyecto']")).not.toBeNull();
    expect(host.querySelector("h1")?.textContent).toBe("Proyectos");
    expect(boton("Abrir proyecto")?.disabled).toBe(false);
    expect(boton("Crear proyecto")?.disabled).toBe(false);
    expect(texto()).toContain("Sin proyectos recientes");
    expect(texto()).toContain("Los proyectos que abras o crees aparecerán aquí.");
    expect(texto()).not.toContain("Abiertos");
    expect(boton("Editar")).toBeUndefined();
  });

  test("con recientes: cuenta, archivo en monoespaciada y abrir pasa la ruta al IPC", async () => {
    const api = await pintar([]);
    expect(host.querySelector(".lobby-bloque-cab h2")?.textContent).toBe("Recientes4");
    expect(host.querySelectorAll(".lobby-reciente")).toHaveLength(4);
    expect(host.querySelector(".lobby-r-archivo")?.textContent).toBe("a.pulso");
    await act(async () => {
      host.querySelector<HTMLButtonElement>(".lobby-reciente")?.click();
    });
    expect(api.open).toHaveBeenCalledWith("/datos/a.pulso");
  });

  test("uno preparándose: tarjeta desplegada con fase, barra, transcurrido, porcentaje y fases", async () => {
    await pintar([abierto("c", "preparando")]);
    const tarjeta = host.querySelector(".lobby-tarjeta");
    expect(tarjeta?.classList.contains("is-foco")).toBe(true);
    expect(tarjeta?.querySelector("h3")?.textContent).toBe("Preparando consultas de revisión");
    expect(tarjeta?.querySelector("[role='progressbar']")?.getAttribute("aria-valuenow")).toBe("30");
    expect(tarjeta?.textContent).toContain("Transcurrido");
    expect(tarjeta?.textContent).toContain("Apertura anterior");
    expect(tarjeta?.textContent).toContain("3:48");
    expect(tarjeta?.textContent).toContain("30 %");
    expect(tarjeta?.querySelectorAll(".lobby-fase").length).toBeGreaterThan(1);
    // El reciente que ya está abierto lleva su chip.
    expect(texto()).toContain("Abierto");
  });

  test("un proyecto abierto se llama igual en su tarjeta y en recientes", async () => {
    await pintar([abierto("c", "listo", { nombre: "Encuesta de medios institucionales" })]);
    const fila = [...host.querySelectorAll(".lobby-reciente")].find((f) => f.textContent?.includes("c.pulso"));
    expect(fila?.textContent).toContain("Encuesta de medios institucionales");
    expect(host.querySelector(".lobby-tarjeta")?.textContent).toContain("Encuesta de medios institucionales");
  });

  test("uno listo y otro preparando: Entrar sólo en el listo y lleva al IPC", async () => {
    const api = await pintar([abierto("a", "listo"), abierto("b", "preparando")]);
    expect(texto()).toContain("Listo para trabajar");
    const entrar = host.querySelectorAll(".lobby-entrar");
    expect(entrar).toHaveLength(1);
    await act(async () => {
      (entrar[0] as HTMLButtonElement).click();
    });
    expect(api.enter).toHaveBeenCalledWith("a");
    await act(async () => {
      boton("Cerrar Proyecto A")?.click();
    });
    expect(api.close).toHaveBeenCalledWith("a");
  });

  test("tres abiertos: acciones y recientes no abiertos desactivados, la línea del tope y la espera", async () => {
    await pintar([abierto("a", "listo"), abierto("c", "preparando"), abierto("d", "espera")]);
    expect(texto()).toContain("Hay 3 proyectos abiertos. Cierra uno para abrir otro.");
    expect(boton("Abrir proyecto")?.disabled).toBe(true);
    expect(boton("Crear proyecto")?.disabled).toBe(true);
    expect(texto()).toContain("En espera: empieza cuando termine Proyecto C");
    const filas = Array.from(host.querySelectorAll<HTMLButtonElement>(".lobby-reciente"));
    // b no está abierto: desactivado. a, c y d están abiertos: siguen activos.
    expect(filas.map((f) => f.disabled)).toEqual([false, true, false, false]);
    // Con un proyecto preparándose, el de la espera va plegado.
    expect(host.querySelectorAll(".lobby-tarjeta.is-foco")).toHaveLength(1);
  });

  test("abriendo: sin cifra y sin cerrar mientras main abre el archivo", async () => {
    await pintar([abierto("e", "abriendo")]);
    expect(host.querySelector(".lobby-tarjeta h3")?.textContent).toBe("Abriendo el proyecto");
    expect(host.querySelector(".lobby-cifra")).toBeNull();
    expect(boton("Cancelar la apertura de Proyecto E")?.disabled).toBe(true);
  });

  test("error: dice la causa y se puede cerrar", async () => {
    await pintar([abierto("f", "error", { error: "El archivo no es un .pulso válido." })]);
    expect(texto()).toContain("El archivo no es un .pulso válido.");
    expect(boton("Cerrar Proyecto F")).toBeDefined();
    expect(boton("Entrar")).toBeUndefined();
  });

  test("si solo falló la preparación, dice la causa y deja entrar", async () => {
    const api = await pintar([abierto("g", "error", { error: "La preparación no terminó.", motorActivo: true })]);
    expect(texto()).toContain("La preparación no terminó.");
    await act(async () => {
      boton("Entrar")?.click();
    });
    expect(api.enter).toHaveBeenCalledWith("g");
  });

  test("Editar conserva quitar de recientes", async () => {
    await pintar([]);
    await act(async () => {
      boton("Editar")?.click();
    });
    expect(boton("Quitar a de recientes")).toBeDefined();
    expect(host.querySelectorAll("button.lobby-reciente")).toHaveLength(0);
    expect(boton("Listo")).toBeDefined();
  });

  test("abrir con error que no es cancelar lo muestra; cancelar no dice nada", async () => {
    const api = await pintar([]);
    (api.open as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false, code: "E_APERTURA", message: "No se pudo leer el archivo." });
    await act(async () => {
      boton("Abrir proyecto")?.click();
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.querySelector("[role='alert']")?.textContent).toBe("No se pudo leer el archivo.");
  });
});
