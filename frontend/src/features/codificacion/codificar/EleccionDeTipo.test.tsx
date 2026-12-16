// @vitest-environment happy-dom
/**
 * "Única" o "Múltiple" en la cabecera de una abierta. Fija el cableado de punta a punta en el front: la
 * elección se guarda en el motor, con "Múltiple" la mesa suma un segundo código a la misma respuesta (y lo
 * manda así al guardado), y no se puede volver a "Única" mientras alguna respuesta tenga dos códigos.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Grupo, RespuestasResponse } from "../../../api/codificacion";
import { useVistaCodificar } from "../tabla/vistaCodificarStore";
import { useFiltroRespuestas } from "./filtroRespuestasStore";
import type { MarcoDeCodificar } from "./marcoDeCodificar";
import { EleccionDeTipoSegmentado } from "./EleccionDeTipo";

const api = vi.hoisted(() => ({ respuestas: vi.fn(), grupos: vi.fn(), varios: vi.fn() }));
vi.mock("../../../api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/client")>()),
  apiCodifRespuestas: api.respuestas,
  apiCodifGrupos: api.grupos,
  apiCodifVariosCodigos: api.varios,
}));

// Sin formulario con módulos: la mesa de una abierta no espera la propuesta de módulo.
vi.mock("../useSugerenciasModulo", () => ({ useSugerenciasModulo: () => ({ fase: "sin_modulos" }) }));

const { RespuestasCodificador } = await import("../RespuestasCodificador");

const marco: MarcoDeCodificar = ({ acciones, columnas }) => (
  <div>
    <div className="prueba-acciones">{acciones}</div>
    {columnas}
  </div>
);

function carga(varios: boolean, grupos: Grupo[] = []): RespuestasResponse {
  return {
    ok: true,
    parent: "p35",
    col_efectiva: "p35",
    tipo: "text",
    modo_so: "",
    respuestas: [
      { texto_normalizado: "mas tecnologia y practicas", texto: "Más tecnología y prácticas", variantes: 1, frecuencia: 3, uuids: [] },
      { texto_normalizado: "solo practicas", texto: "Solo prácticas", variantes: 1, frecuencia: 2, uuids: [] },
    ],
    grupos,
    opciones_existentes: [],
    sm_otros: null,
    varios_codigos: varios,
  };
}

const codigo = (id: string, cod: string, etiqueta: string, respuestas: string[]): Grupo => ({ id, codigo: cod, etiqueta, respuestas, origen: "nuevo" });

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  useVistaCodificar.setState(useVistaCodificar.getInitialState());
  useFiltroRespuestas.setState({ filtro: "todas" });
  api.respuestas.mockReset();
  api.grupos.mockReset().mockResolvedValue({ ok: true });
  api.varios.mockReset().mockResolvedValue({ ok: true });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

async function montar(varios: boolean, grupos: Grupo[] = []) {
  api.respuestas.mockResolvedValue(carga(varios, grupos));
  await act(async () => {
    root.render(
      <MemoryRouter>
      <RespuestasCodificador
        parent="p35"
        marco={marco}
        cabeceraDePregunta={(_g, _a, eleccion) => (eleccion ? <div className="prueba-cabecera"><EleccionDeTipoSegmentado eleccion={eleccion} /></div> : null)}
      />
      </MemoryRouter>,
    );
  });
}

const opcion = (rotulo: string) => {
  const boton = Array.from(host.querySelectorAll<HTMLButtonElement>('.prueba-cabecera [role="radio"]')).find((r) => r.textContent === rotulo);
  if (!boton) throw new Error(`sin opción "${rotulo}"`);
  return boton;
};
const vistaTabla = () => {
  const boton = Array.from(host.querySelectorAll<HTMLButtonElement>('.prueba-acciones [role="radio"]')).find((r) => r.textContent === "Tabla");
  act(() => boton?.click());
};
const campo = () => {
  const input = host.querySelector<HTMLInputElement>('input[role="combobox"]');
  if (!input) throw new Error("sin campo");
  return input;
};
function escribir(valor: string) {
  const input = campo();
  const fijar = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  act(() => {
    fijar?.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
function tecla(key: string, extra: KeyboardEventInit = {}) {
  act(() => {
    campo().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...extra }));
  });
}
async function guardado(): Promise<Record<string, string[]>> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2100);
  });
  const llamadas = api.grupos.mock.calls;
  const grupos = llamadas[llamadas.length - 1]?.[1] as Grupo[] | undefined;
  return Object.fromEntries((grupos ?? []).map((g) => [g.codigo, g.respuestas]));
}

describe("Única o Múltiple en una abierta", () => {
  test("una abierta arranca en Única y la elección solo aparece en preguntas de texto", async () => {
    await montar(false, [codigo("g1", "1", "Tecnología", []), codigo("g2", "2", "Prácticas", [])]);
    expect(opcion("Única").getAttribute("aria-checked")).toBe("true");
    vistaTabla();
    expect(host.querySelector(".pulso-ct-teclas")?.textContent).not.toContain("Mayús");
  });

  test("elegir Múltiple se guarda en el motor y deja sumar dos códigos a la misma respuesta", async () => {
    await montar(false, [codigo("g1", "1", "Tecnología", []), codigo("g2", "2", "Prácticas", [])]);
    await act(async () => {
      opcion("Múltiple").click();
    });
    expect(api.varios).toHaveBeenCalledWith("p35", true);
    expect(opcion("Múltiple").getAttribute("aria-checked")).toBe("true");
    vistaTabla();
    expect(host.querySelector(".pulso-ct-teclas")?.textContent).toContain("Mayús");
    escribir("1");
    tecla("Enter", { shiftKey: true });
    escribir("2");
    tecla("Enter", { shiftKey: true });
    expect(await guardado()).toEqual({ "1": ["mas tecnologia y practicas"], "2": ["mas tecnologia y practicas"] });
  });

  test("con una respuesta en dos códigos no se puede volver a Única, y dice por qué", async () => {
    const dos = "mas tecnologia y practicas";
    await montar(true, [codigo("g1", "1", "Tecnología", [dos]), codigo("g2", "2", "Prácticas", [dos])]);
    const unica = opcion("Única");
    expect(unica.disabled).toBe(true);
    expect(unica.title).toBe("1 respuesta tiene varios códigos: deja uno en cada una para volver a única");
  });

  test("con casos de una matriz importada dice Múltiple aunque no se haya elegido, y no deja volver a Única", async () => {
    const conCaso: Grupo = { ...codigo("g1", "1", "Tecnología", []), matrix_cases: [{ id_caso: "c1", respuesta: "", codigo: "1", etiqueta: "", obs: "" }] };
    await montar(false, [conCaso, codigo("g2", "2", "Prácticas", [])]);
    expect(opcion("Múltiple").getAttribute("aria-checked")).toBe("true");
    expect(opcion("Única").disabled).toBe(true);
    expect(opcion("Única").title).toBe("Los códigos vienen por persona de la matriz importada: salen como selección múltiple");
  });

  test("si el motor no guarda la elección, vuelve a la anterior", async () => {
    api.varios.mockRejectedValueOnce(new Error("sin conexión"));
    await montar(false);
    await act(async () => {
      opcion("Múltiple").click();
    });
    expect(opcion("Única").getAttribute("aria-checked")).toBe("true");
  });
});
