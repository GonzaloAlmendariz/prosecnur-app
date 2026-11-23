import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import type { Pagina, Tablero } from "../modelo/tipos";
import { PAUSA_DE_GUARDADO_MS } from "./guardadoPorLotes";
import { crearTableroStore } from "./useTableroStore";

const pagina: Pagina = { id: "p_panorama", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [] };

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
    fuente: vi.fn(async () => ({ base: "principal", bases: ["principal"], bases_estudio: [], por_base: {}, casos: { cuentan: 10, con_peso: 10 }, ponderado: false, variables: [], avisos: [] })),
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

  it("un documento con huecos se abre compactado como lo deja el lienzo, se guarda una vez y no deja paso de deshacer", async () => {
    // La cifra ocupa tres columnas de la primera fila; el bloque de la derecha se guardó debajo, con un hueco encima.
    const bloque = (id: string, col: number, fila: number, ancho: number, alto: number) => ({ id, tipo: "texto" as const, posicion: { col, fila, ancho, alto }, consulta: null, aspecto: { texto: id }, interaccion: {}, animacion: {} });
    const conHuecos = { ...tableroVacio(), revision: 5, paginas: [{ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [bloque("cifra", 0, 0, 3, 3), bloque("izq", 0, 3, 6, 6), bloque("der", 6, 3, 6, 6)] }] };
    const r = backend(conHuecos);
    const store = crearTableroStore(r);
    await store.getState().cargar();
    const posiciones = () => store.getState().documento?.paginas[0].bloques.map((b) => [b.id, b.posicion.col, b.posicion.fila]);
    expect(posiciones()).toEqual([["cifra", 0, 0], ["izq", 0, 3], ["der", 6, 0]]);
    expect(store.getState().estadoDeGuardado).toBe("pendiente");
    expect(store.getState().historial.atras).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.guardar).toHaveBeenCalledTimes(1);
    expect(store.getState().estadoDeGuardado).toBe("guardado");
    // Ya compacto: volver a abrirlo no escribe nada.
    await store.getState().volverACargar();
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.guardar).toHaveBeenCalledTimes(1);
    expect(posiciones()).toEqual([["cifra", 0, 0], ["izq", 0, 3], ["der", 6, 0]]);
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

  it("un tablero sin páginas recibe la primera, vacía, sin paso de deshacer", async () => {
    const r = backend();
    const store = crearTableroStore(r);
    await store.getState().cargar();
    const primera = store.getState().crearPrimeraPagina();
    expect(primera).not.toBeNull();
    expect(store.getState().documento?.paginas).toEqual([{ id: primera, nombre: "Página 1", icono: "", base_datos: null, filtro: null, bloques: [] }]);
    expect(store.getState().historial.atras, "crear la primera página no se deshace").toHaveLength(0);
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.guardar).toHaveBeenCalledTimes(1);
    expect(store.getState().estadoDeGuardado).toBe("guardado");
  });

  it("con páginas, crearPrimeraPagina no añade otra y devuelve la que ya estaba", async () => {
    const r = backend({ ...tableroVacio(), paginas: [pagina] });
    const store = crearTableroStore(r);
    await store.getState().cargar();
    expect(store.getState().crearPrimeraPagina()).toBe("p_panorama");
    expect(store.getState().documento?.paginas).toHaveLength(1);
    expect(store.getState().estadoDeGuardado).toBe("guardado");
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
