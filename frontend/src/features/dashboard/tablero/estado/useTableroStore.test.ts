import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import type { Pagina, Tablero } from "../modelo/tipos";
import { PAUSA_DE_GUARDADO_MS } from "./guardadoPorLotes";
import { crearTableroStore } from "./useTableroStore";

const pagina: Pagina = { id: "p_panorama", nombre: "Panorama", icono: "", filtro: null, bloques: [] };

/** R de mentira, con su revisión vigente y un documento guardado. */
function backend(inicial: Tablero = tableroVacio()) {
  let doc = inicial;
  const conflicto = () => Object.assign(new Error("El tablero cambió desde que lo abriste."), { code: "E_TABLERO_REVISION" });
  return {
    leer: vi.fn(async () => doc),
    guardar: vi.fn(async (d: Tablero, esperada: number) => {
      if (esperada !== doc.revision) throw conflicto();
      doc = { ...d, revision: doc.revision + 1 };
      return doc;
    }),
    plantilla: vi.fn(async () => ({
      documento: { ...tableroVacio(), revision: doc.revision, paginas: [pagina] },
      avisos: [{ codigo: "sin_filtros", mensaje: "Ninguna pregunta de una opción sirve como filtro de partida." }],
    })),
    fuente: vi.fn(async () => ({ base: "principal", bases: ["principal"], casos: { cuentan: 10, con_peso: 10 }, ponderado: false, variables: [], avisos: [] })),
    porFuera: (d: Tablero) => { doc = { ...d, revision: doc.revision + 1 }; },
    vigente: () => doc,
  };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useTableroStore", () => {
  it("cargar trae el documento y lo da por guardado", async () => {
    const r = backend({ ...tableroVacio(), revision: 3 });
    const store = crearTableroStore(r);
    await store.getState().cargar();
    expect(store.getState()).toMatchObject({ carga: "listo", estadoDeGuardado: "guardado" });
    expect(store.getState().guardado?.revision).toBe(3);
  });

  it("editar marca pendiente, guarda tras la pausa con la revisión vigente y sube la revisión", async () => {
    const r = backend({ ...tableroVacio(), revision: 3 });
    const store = crearTableroStore(r);
    await store.getState().cargar();
    const editado = { ...store.getState().documento!, identidad: { titulo: "Nuevo", subtitulo: "", logos: [] } };
    store.getState().editar(editado);
    expect(store.getState().estadoDeGuardado).toBe("pendiente");
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.guardar).toHaveBeenCalledWith(editado, 3);
    expect(store.getState()).toMatchObject({ estadoDeGuardado: "guardado" });
    expect(store.getState().guardado?.revision).toBe(4);
    expect(store.getState().documento?.identidad.titulo).toBe("Nuevo");
  });

  it("un 409 se muestra como conflicto, frena la edición y volver a cargar trae lo de R", async () => {
    const r = backend({ ...tableroVacio(), revision: 1 });
    const store = crearTableroStore(r);
    await store.getState().cargar();
    r.porFuera({ ...r.vigente(), identidad: { titulo: "De otra ventana", subtitulo: "", logos: [] } });
    store.getState().editar({ ...store.getState().documento!, identidad: { titulo: "Mío", subtitulo: "", logos: [] } });
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(store.getState().estadoDeGuardado).toBe("conflicto");
    store.getState().editar({ ...store.getState().documento!, identidad: { titulo: "Otro", subtitulo: "", logos: [] } });
    expect(store.getState().documento?.identidad.titulo, "con conflicto no se sigue editando encima").toBe("Mío");
    await store.getState().volverACargar();
    expect(store.getState()).toMatchObject({ estadoDeGuardado: "guardado", carga: "listo" });
    expect(store.getState().documento?.identidad.titulo).toBe("De otra ventana");
    expect(store.getState().guardado?.revision).toBe(2);
  });

  it("crearDesdePlantilla arma, guarda de inmediato y devuelve la primera página", async () => {
    const r = backend();
    const store = crearTableroStore(r);
    await store.getState().cargar();
    const primera = await store.getState().crearDesdePlantilla("panorama");
    expect(r.plantilla).toHaveBeenCalledWith("panorama");
    expect(r.guardar).toHaveBeenCalledTimes(1);
    expect(primera).toBe("p_panorama");
    expect(store.getState().guardado?.revision).toBe(1);
    expect(store.getState().creando).toBe(false);
    expect(store.getState().avisosDePlantilla).toEqual(["Ninguna pregunta de una opción sirve como filtro de partida."]);
  });

  it("un tablero armado desde una plantilla nace con la regla de partida (aviso), aunque la plantilla traiga otra", async () => {
    const r = backend();
    r.plantilla.mockResolvedValueOnce({
      documento: { ...tableroVacio(), proteccion: "estricta", paginas: [{ id: "p_panorama", nombre: "Panorama", icono: "", filtro: null, bloques: [] }] },
      avisos: [],
    });
    const store = crearTableroStore(r);
    await store.getState().cargar();
    await store.getState().crearDesdePlantilla("panorama");
    expect(r.guardar.mock.calls[0][0].proteccion).toBe("aviso");
    expect(store.getState().documento?.proteccion).toBe("aviso");
  });

  it("crearArmadoAutomatico junta las plantillas pedidas, guarda una sola vez y suma sus avisos", async () => {
    const r = backend();
    const store = crearTableroStore(r);
    await store.getState().cargar();
    const primera = await store.getState().crearArmadoAutomatico(["panorama", "preguntas"]);
    expect(r.plantilla.mock.calls.map((c: unknown[]) => c[0])).toEqual(["panorama", "preguntas"]);
    expect(r.guardar).toHaveBeenCalledTimes(1);
    expect(primera).toBe("p_panorama");
    expect(store.getState().documento?.paginas.map((p) => p.id)).toEqual(["p_panorama", "p_panorama-2"]);
    expect(store.getState().avisosDePlantilla).toEqual(["Ninguna pregunta de una opción sirve como filtro de partida."]);
    expect(store.getState().creando).toBe(false);
  });

  it("un estudio sin base preparada (409 E_TABLERO_SIN_BASE) queda marcado para su estado propio", async () => {
    const r = backend();
    r.fuente.mockRejectedValueOnce(Object.assign(new Error("El estudio todavía no tiene base analítica preparada."), { code: "E_TABLERO_SIN_BASE" }));
    const store = crearTableroStore(r);
    await store.getState().cargarFuente();
    expect(store.getState()).toMatchObject({ cargaDeFuente: "error", sinBase: true });
  });

  it("un fallo de lectura queda con su causa, sin documento", async () => {
    const r = backend();
    r.leer.mockRejectedValueOnce(new Error("El tablero no tiene de dónde calcular."));
    const store = crearTableroStore(r);
    await store.getState().cargar();
    expect(store.getState()).toMatchObject({ carga: "error", errorDeCarga: "El tablero no tiene de dónde calcular.", documento: null });
  });
});
