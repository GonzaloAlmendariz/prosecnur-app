// @vitest-environment happy-dom
/**
 * Recorridos y tablero por separado al publicar (ítem 14 del checklist de 2026-11-26): `publicar` en el modelo, los
 * interruptores de Publicación sobre el store real y la entrada a los recorridos de la cabecera, que solo ofrece los
 * que viajan. La API de guardado no responde (el lote queda programado).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EntradaDeRecorridos } from "../envoltura/EntradaDeRecorridos";
import { recorridosConEscenas } from "../envoltura/recorridos";
import { useTableroStore } from "../estado/useTableroStore";
import { normalizarTablero, tableroVacio } from "../modelo/normalizar";
import { incluyeRecorridos, publicarRecorrido, publicarTodosLosRecorridos } from "../modelo/publicarRecorridos";
import type { Paso, Recorrido, Tablero } from "../modelo/tipos";
import { RecorridosAPublicar } from "./RecorridosAPublicar";

vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

const paso = (id: string) => ({ id }) as unknown as Paso;
const recorrido = (id: string, nombre: string, publicar: boolean, escenas = 2): Recorrido => ({
  id, nombre, estilo: "editorial", patron: { logo: "ninguno", estudio: false, fecha: false, numero: true, margen: "normal" },
  publicar, graficos: [], pasos: Array.from({ length: escenas }, (_, i) => paso(`${id}-s${i}`)),
});
const documento = (recorridos: Recorrido[]): Tablero => ({ ...tableroVacio(), recorridos });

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

const interruptores = () => [...host.querySelectorAll<HTMLButtonElement>('[role="switch"]')];
const nombreDe = (b: HTMLElement) => b.getAttribute("aria-label") ?? (b.getAttribute("aria-labelledby") ? document.getElementById(b.getAttribute("aria-labelledby")!)?.textContent : "") ?? "";

describe("publicar en el modelo", () => {
  it("es verdadero por defecto al leer un documento sin la marca y se conserva al leer", () => {
    const leido = normalizarTablero({ ...tableroVacio(), recorridos: [{ id: "r1", nombre: "A", pasos: [] }, { id: "r2", nombre: "B", publicar: false, pasos: [] }] });
    expect(leido.recorridos.map((r) => r.publicar)).toEqual([true, false]);
  });

  it("el interruptor general enciende si alguno viaja y mueve todos", () => {
    const t = documento([recorrido("r1", "A", true), recorrido("r2", "B", false)]);
    expect(incluyeRecorridos(t)).toBe(true);
    expect(incluyeRecorridos(publicarRecorrido(t, "r1", false))).toBe(false);
    expect(publicarTodosLosRecorridos(t, false).recorridos.map((r) => r.publicar)).toEqual([false, false]);
    expect(publicarTodosLosRecorridos(t, true).recorridos.map((r) => r.publicar)).toEqual([true, true]);
    expect(publicarRecorrido(t, "r1", true)).toBe(t);
  });
});

describe("entrada a los recorridos en la cabecera", () => {
  it("sin recorridos que se publiquen no muestra el botón del recorrido", () => {
    const t = documento([recorrido("r1", "Resumen ejecutivo", false, 6)]);
    expect(recorridosConEscenas(t)).toEqual([]);
    act(() => root.render(<EntradaDeRecorridos recorridos={t.recorridos} alAbrir={() => undefined} />));
    expect(host.querySelector(".tb-env-recorridos")).toBeNull();
    expect(host.textContent).not.toContain("Resumen ejecutivo");
  });

  it("con uno que se publica muestra solo ese (discriminante)", () => {
    const t = documento([recorrido("r1", "Resumen ejecutivo", true, 6), recorrido("r2", "Equipo interno", false)]);
    act(() => root.render(<EntradaDeRecorridos recorridos={t.recorridos} alAbrir={() => undefined} />));
    expect(host.querySelectorAll(".tb-env-recorrido")).toHaveLength(1);
    expect(host.textContent).toContain("Resumen ejecutivo");
    expect(host.textContent).toContain("6 escenas");
    expect(host.textContent).not.toContain("Equipo interno");
  });
});

describe("Publicación, sección Recorridos", () => {
  function Seccion() {
    const doc = useTableroStore((s) => s.documento)!;
    return <RecorridosAPublicar tablero={doc} />;
  }
  const sembrar = (t: Tablero) =>
    useTableroStore.setState({ documento: t, guardado: t, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });

  it("un interruptor general y uno por recorrido, que cambian el documento", () => {
    sembrar(documento([recorrido("r1", "Resumen ejecutivo", true), recorrido("r2", "Equipo interno", true)]));
    act(() => root.render(<Seccion />));
    const [general, r1, r2] = interruptores();
    expect(nombreDe(general)).toContain("Incluir recorridos");
    expect(nombreDe(r1)).toBe("Publicar con el tablero: Resumen ejecutivo");
    expect(nombreDe(r2)).toBe("Publicar con el tablero: Equipo interno");
    expect(host.textContent).toContain("2 de 2");
    act(() => r2.click());
    expect(useTableroStore.getState().documento?.recorridos.map((r) => r.publicar)).toEqual([true, false]);
    expect(host.textContent).toContain("1 de 2");
    act(() => interruptores()[0].click());
    expect(useTableroStore.getState().documento?.recorridos.map((r) => r.publicar)).toEqual([false, false]);
    expect(interruptores()[0].getAttribute("aria-checked")).toBe("false");
  });

  it("sin recorridos no se dibuja", () => {
    sembrar(documento([]));
    act(() => root.render(<Seccion />));
    expect(interruptores()).toHaveLength(0);
  });
});
