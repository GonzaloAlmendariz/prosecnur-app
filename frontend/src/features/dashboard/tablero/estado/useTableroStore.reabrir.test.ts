import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiTableroFuente, apiTableroGuardar, apiTableroLeer, apiTableroPlantilla } from "../../../../api/dashboardTablero";
import { tableroVacio } from "../modelo/normalizar";
import type { Tablero } from "../modelo/tipos";
import { PAUSA_DE_GUARDADO_MS } from "./guardadoPorLotes";
import { crearTableroStore } from "./useTableroStore";

/**
 * Guardar y reabrir, por el cliente de verdad (`api/dashboardTablero.ts`): el store
 * guarda por la API, se descarta entero y otro store lo vuelve a leer. Lo de abajo
 * es un R de mentira que guarda el JSON tal cual llega y lo devuelve como lo haría
 * la ruta (con `null` y la revisión subida). Que el documento viaje en el `.pulso`
 * lo prueba R por su lado (state.rds).
 */

const fetchMock = vi.hoisted(() => vi.fn<(input: string, init?: RequestInit) => Promise<Response>>());

vi.mock("../../../../api/core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../../api/core")>()),
  apiFetch: fetchMock,
  headers: (extra: Record<string, string> = {}) => extra,
}));

function servidor() {
  let guardado: unknown = { ...tableroVacio() };
  let revision = 0;
  fetchMock.mockImplementation(async (url, init) => {
    const responde = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (url === "/api/dashboard/tablero" && (init?.method ?? "GET") === "GET") {
      return responde({ ok: true, documento: guardado });
    }
    if (url === "/api/dashboard/tablero" && init?.method === "PUT") {
      const cuerpo = JSON.parse(String(init.body)) as { documento: Record<string, unknown>; expected_revision: number };
      if (cuerpo.expected_revision !== revision) {
        return responde({ error: { code: "E_TABLERO_REVISION", message: "Cambió.", details: { current_revision: revision } } }, 409);
      }
      revision += 1;
      guardado = { ...cuerpo.documento, revision };
      return responde({ ok: true, documento: guardado });
    }
    return responde({ error: { code: "E_NOT_FOUND", message: url } }, 404);
  });
}

const deps = { leer: apiTableroLeer, guardar: apiTableroGuardar, plantilla: apiTableroPlantilla, fuente: apiTableroFuente };

beforeEach(() => {
  fetchMock.mockReset();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("guardar y reabrir el tablero", () => {
  it("lo que el store guardó por la API vuelve igual en un store nuevo", async () => {
    servidor();
    const antes = crearTableroStore(deps);
    await antes.getState().cargar();
    const editado: Tablero = {
      ...antes.getState().documento!,
      identidad: { titulo: "Encuesta de convivencia", subtitulo: "", logos: [] },
      tema: { modo: "claro", fondo: null },
      cortes: { variables: ["sexo"], cruzar_dos: false, formas: { sexo: "segmentado" } },
      paginas: [
        {
          id: "panorama",
          nombre: "Panorama",
          icono: "",
          base_datos: null,
          filtro: null,
          bloques: [
            {
              id: "casos",
              tipo: "cifra",
              posicion: { col: 0, fila: 0, ancho: 3, alto: 2 },
              consulta: { medida: "conteo", variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
              aspecto: { titulo: "Casos", formato: { decimales: 0, condicional: null } },
              interaccion: {},
              animacion: {},
            },
          ],
        },
      ],
    };
    antes.getState().editar(editado);
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(antes.getState().estadoDeGuardado).toBe("guardado");
    antes.getState().reiniciar();
    expect(antes.getState().documento).toBeNull();

    const despues = crearTableroStore(deps);
    await despues.getState().cargar();
    expect(despues.getState().documento).toEqual({ ...editado, revision: 1 });
    expect(despues.getState().guardado?.revision).toBe(1);
  });
});
