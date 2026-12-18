// @vitest-environment happy-dom
/**
 * Dashboard y recorridos son dos entregables (decisión de Gonzalo, 2026-12-18): Publicación ofrece cada recorrido
 * aparte, en carpeta comprimida o en archivo HTML, y lanza el armado con su id. `publicar` sigue en el modelo para no
 * tocar los documentos guardados. La API de lanzar no responde (el trabajo queda en curso).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EntradaDeRecorridos } from "../envoltura/EntradaDeRecorridos";
import { recorridosConEscenas } from "../envoltura/recorridos";
import { useTableroStore } from "../estado/useTableroStore";
import { normalizarTablero, tableroVacio } from "../modelo/normalizar";
import type { Paso, Recorrido, Tablero } from "../modelo/tipos";
import { RecorridosAPublicar } from "./RecorridosAPublicar";

vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
  apiTableroPaqueteLanzar: vi.fn(() => new Promise(() => undefined)),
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

  it("cada recorrido con sus dos formatos, que lanzan el armado de ese recorrido solo", async () => {
    const { apiTableroPaqueteLanzar } = await import("../../../../api/dashboardTablero");
    sembrar(documento([recorrido("r1", "Resumen ejecutivo", true), recorrido("r2", "Equipo interno", false, 0)]));
    act(() => root.render(<Seccion />));
    expect(interruptores()).toHaveLength(0);
    expect(host.textContent).toContain("El dashboard publicado no los lleva");
    const botones = [...host.querySelectorAll<HTMLButtonElement>(".tablero-publicacion-recorrido-acciones button")];
    expect(botones.map((b) => b.textContent?.trim())).toEqual(["Carpeta o zip", "Archivo HTML", "Carpeta o zip", "Archivo HTML"]);
    // Sin escenas no hay nada que publicar (discriminante: el primero sí se puede).
    expect(botones[0].disabled).toBe(false);
    expect(botones[2].disabled).toBe(true);
    await act(async () => botones[0].click());
    expect(apiTableroPaqueteLanzar).toHaveBeenCalledWith("zip", "r1");
  });

  it("sin página de lectura el archivo HTML se apaga con su causa", () => {
    sembrar(documento([recorrido("r1", "Resumen ejecutivo", true)]));
    function ConCausa() {
      const doc = useTableroStore((s) => s.documento)!;
      return <RecorridosAPublicar tablero={doc} causaDelHtml="Falta la página de lectura" />;
    }
    act(() => root.render(<ConCausa />));
    const [zip, html] = [...host.querySelectorAll<HTMLButtonElement>(".tablero-publicacion-recorrido-acciones button")];
    expect(zip.disabled).toBe(false);
    expect(html.disabled).toBe(true);
  });

  it("sin recorridos no se dibuja", () => {
    sembrar(documento([]));
    act(() => root.render(<Seccion />));
    expect(host.querySelector(".tablero-publicacion-recorridos-publicar")).toBeNull();
  });
});
