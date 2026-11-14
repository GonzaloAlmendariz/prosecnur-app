// @vitest-environment happy-dom
/**
 * El teclado de la lista de respuestas en tarjetas, montada entera (`RespuestasCodificador`): Enter sobre
 * una fila sin nada elegido la elige y abre la lista de códigos (antes no hacía nada), el foco va a la
 * fila y no al contenedor, y la ayuda de teclas no ocupa una línea a la vista.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { RespuestasResponse } from "../../../api/codificacion";
import { useVistaCodificar } from "../tabla/vistaCodificarStore";
import { useFiltroRespuestas } from "./filtroRespuestasStore";
import type { MarcoDeCodificar } from "./marcoDeCodificar";

const api = vi.hoisted(() => ({ respuestas: vi.fn(), grupos: vi.fn(), sugerencias: vi.fn() }));
vi.mock("../../../api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/client")>()),
  apiCodifRespuestas: api.respuestas,
  apiCodifGrupos: api.grupos,
}));
vi.mock("../../../api/codificacion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/codificacion")>()),
  apiCodifSugerenciasSeccion: api.sugerencias,
}));

const { RespuestasCodificador } = await import("../RespuestasCodificador");

const marco: MarcoDeCodificar = ({ columnas }) => <div>{columnas}</div>;
const RESPUESTAS = ["menos colas", "mejor trato", "mas sillas"];

function carga(): RespuestasResponse {
  return {
    ok: true,
    parent: "p3",
    col_efectiva: "p3_otro",
    tipo: "select_one",
    modo_so: "",
    respuestas: RESPUESTAS.map((clave, i) => ({ texto_normalizado: clave, texto: clave, variantes: 1, frecuencia: 3 - i, uuids: [`c${i}`] })),
    grupos: [],
    opciones_existentes: [
      { codigo: "1", etiqueta: "Trato del personal" },
      { codigo: "2", etiqueta: "Tiempos de espera" },
    ],
    sm_otros: null,
  };
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useVistaCodificar.setState(useVistaCodificar.getInitialState());
  useVistaCodificar.setState({ vista: "tarjetas" });
  useFiltroRespuestas.setState({ filtro: "todas" });
  api.respuestas.mockReset().mockResolvedValue(carga());
  api.grupos.mockReset().mockResolvedValue({ ok: true });
  api.sugerencias.mockReset();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function montar() {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <RespuestasCodificador parent="p3" marco={marco} cabeceraDePregunta={() => <header>p3</header>} />
      </MemoryRouter>,
    );
  });
}

const fila = (clave: string) => {
  const b = host.querySelector<HTMLButtonElement>(`[data-fila-respuesta="${clave}"]`);
  if (!b) throw new Error(`sin la fila "${clave}"`);
  return b;
};

function enter(sobre: HTMLElement) {
  const evento = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
  act(() => {
    sobre.dispatchEvent(evento);
  });
  return evento;
}

describe("Codificar en tarjetas: el teclado de la lista", () => {
  test("Enter sobre una fila sin nada elegido la elige y abre la lista de códigos", async () => {
    await montar();
    const primera = fila("menos colas");
    act(() => primera.focus());
    const evento = enter(primera);

    expect(evento.defaultPrevented).toBe(true);
    expect(primera.getAttribute("aria-pressed")).toBe("true");
    const campo = host.querySelector<HTMLInputElement>('input[role="combobox"]');
    expect(campo).not.toBeNull();
    expect(document.activeElement).toBe(campo);
    expect(campo?.getAttribute("aria-expanded")).toBe("true");
    expect(document.querySelector('[role="listbox"]')?.textContent).toContain("Trato del personal");
  });

  test("el tabulador entra a una fila, no al marco de la lista", async () => {
    await montar();
    const tabulables = Array.from(host.querySelectorAll<HTMLElement>(".pulso-cc-lista [tabindex]")).filter((e) => e.tabIndex >= 0);
    expect(tabulables.length).toBeGreaterThan(0);
    expect(tabulables.every((e) => e.hasAttribute("data-fila-respuesta") || e.closest(".pulso-cc-fila"))).toBe(true);
    expect(host.querySelector(".pulso-cc-lista-marco")?.getAttribute("tabindex")).toBeNull();
  });

  test("las teclas quedan para el lector de pantalla y no ocupan una línea a la vista", async () => {
    await montar();
    const ayudaId = host.querySelector(".pulso-cc-filas")?.getAttribute("aria-describedby");
    const ayuda = ayudaId ? document.getElementById(ayudaId) : null;
    expect(ayuda?.classList.contains("pulso-sr-only")).toBe(true);
    expect(ayuda?.textContent).toContain("Enter");
  });
});
