// @vitest-environment happy-dom
/**
 * La cabecera de las respuestas de Codificar: con el filtro "Por codificar" la píldora dice cuántas faltan
 * ("0 por codificar", antes un "0" suelto junto a "57 de 57 respuestas con código"); el avance va dentro de
 * la cabecera de la pregunta; y en tabla la barra del buscador no repite el orden de la cabecera de la tabla
 * ni carga el guardado, que pasa a la cabecera del contenedor.
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Grupo, RespuestasResponse } from "../../api/codificacion";
import { useFiltroRespuestas } from "./codificar/filtroRespuestasStore";
import type { MarcoDeCodificar } from "./codificar/marcoDeCodificar";
import { useVistaCodificar } from "./tabla/vistaCodificarStore";

const api = vi.hoisted(() => ({ respuestas: vi.fn(), grupos: vi.fn(), sugerencias: vi.fn() }));
vi.mock("../../api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/client")>()),
  apiCodifRespuestas: api.respuestas,
  apiCodifGrupos: api.grupos,
}));
vi.mock("../../api/codificacion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/codificacion")>()),
  apiCodifSugerenciasSeccion: api.sugerencias,
}));

const { RespuestasCodificador } = await import("./RespuestasCodificador");

const marco: MarcoDeCodificar = ({ columnas }) => <div>{columnas}</div>;
const RESPUESTAS = ["menos colas", "mejor trato", "mas sillas"];

function carga(grupos: Grupo[]): RespuestasResponse {
  return {
    ok: true,
    parent: "p3",
    col_efectiva: "p3_otro",
    tipo: "select_one",
    modo_so: "",
    respuestas: RESPUESTAS.map((clave, i) => ({ texto_normalizado: clave, texto: clave, variantes: 1, frecuencia: 3 - i, uuids: [`c${i}`] })),
    grupos,
    opciones_existentes: [{ codigo: "1", etiqueta: "Trato del personal" }],
    sm_otros: null,
  };
}
const TODAS_CON_CODIGO: Grupo[] = [{ id: "g1", codigo: "1", etiqueta: "Trato del personal", respuestas: [...RESPUESTAS], origen: "existente" }];

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useVistaCodificar.setState(useVistaCodificar.getInitialState());
  api.respuestas.mockReset();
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

async function montar(grupos: Grupo[], cabecera: (g: readonly Grupo[], avance: ReactNode) => ReactNode = (_g, avance) => <header className="prueba-pregunta">{avance}</header>) {
  api.respuestas.mockResolvedValue(carga(grupos));
  await act(async () => {
    root.render(
      <MemoryRouter>
        <RespuestasCodificador parent="p3" marco={marco} cabeceraDePregunta={cabecera} />
      </MemoryRouter>,
    );
  });
}

const pildora = () => host.querySelector(".pulso-panel-de-mesa--respuestas .pulso-panel-de-mesa-conteo")?.textContent;

describe("Codificar: la cabecera de las respuestas", () => {
  test('con "Por codificar" la píldora dice cuántas faltan, también cuando no falta ninguna', async () => {
    useFiltroRespuestas.setState({ filtro: "sin-codigo" });
    await montar([]);
    expect(pildora()).toBe("3 por codificar");
    act(() => root.unmount());
    root = createRoot(host);
    await montar(TODAS_CON_CODIGO);
    expect(pildora()).toBe("0 por codificar");
  });

  test('con "Todas" la píldora cuenta las respuestas a la vista', async () => {
    useFiltroRespuestas.setState({ filtro: "todas" });
    await montar(TODAS_CON_CODIGO);
    expect(pildora()).toBe("3");
  });

  test("el avance va dentro de la cabecera de la pregunta, y suelto si no hay cabecera", async () => {
    useFiltroRespuestas.setState({ filtro: "todas" });
    await montar([]);
    expect(host.querySelector('.prueba-pregunta [role="progressbar"]')).not.toBeNull();
    act(() => root.unmount());
    root = createRoot(host);
    await montar([], () => null);
    expect(host.querySelector('.pulso-cc-avance-suelto [role="progressbar"]')).not.toBeNull();
  });

  test("en tabla, el buscador no repite el orden y el guardado va en la cabecera del contenedor", async () => {
    useFiltroRespuestas.setState({ filtro: "todas" });
    useVistaCodificar.setState({ vista: "tabla" });
    await montar([]);
    expect(host.querySelector('[aria-label="Orden de las respuestas"]')).toBeNull();
    const busca = host.querySelector(".pulso-cc-busca");
    expect(busca?.querySelector('[role="status"]')).toBeNull();
    expect(busca?.textContent).toContain("Agrupar parecidas");
    const cabecera = host.querySelector(".pulso-panel-de-mesa--respuestas .pulso-panel-header");
    expect(cabecera?.querySelector('[role="status"]')?.getAttribute("aria-label")).toBe("Sin cambios");
    expect(cabecera?.querySelector('button[aria-label^="Deshacer"]')).not.toBeNull();
  });
});
