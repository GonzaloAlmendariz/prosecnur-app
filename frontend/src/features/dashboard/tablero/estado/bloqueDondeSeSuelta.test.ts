import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import { fijarPosiciones, previaDeMovimiento, previaDeTamano } from "../modelo/operaciones";
import type { Bloque, Tablero } from "../modelo/tipos";
import { PAUSA_DE_GUARDADO_MS } from "./guardadoPorLotes";
import { crearTableroStore } from "./useTableroStore";

/**
 * El bloque queda donde se suelta (checklist del tablero armado a mano, ítem 8; auditoría del editor, E3 y T2). La
 * página solo se compacta con "Acomodar": ni soltar, ni guardar, ni volver a abrir suben un bloque al hueco que tiene
 * encima.
 */

const bloque = (id: string, col: number, fila: number, ancho: number, alto: number): Bloque => ({
  id,
  tipo: "texto",
  posicion: { col, fila, ancho, alto },
  consulta: null,
  aspecto: { texto: id },
  interaccion: {},
  animacion: {},
});

// "Distrito" a la derecha, alto, y "Vivienda actual" a la izquierda, bajo un bloque corto: las filas 7 a 9 de la
// izquierda están libres.
const pagina = () => [bloque("corto", 0, 0, 6, 4), bloque("vivienda", 0, 4, 6, 3), bloque("distrito", 6, 0, 6, 16)];
const documento = (): Tablero => ({
  ...tableroVacio(),
  revision: 2,
  paginas: [{ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: pagina() }],
});

function backend(inicial: Tablero) {
  let doc = inicial;
  return {
    leer: vi.fn(async () => doc),
    guardar: vi.fn(async (d: Tablero) => {
      doc = { ...d, revision: doc.revision + 1 };
      return doc;
    }),
    fuente: vi.fn(async () => ({ base: "principal", bases: ["principal"], bases_estudio: [], por_base: {}, casos: { cuentan: 10, con_peso: 10 }, ponderado: false, variables: [], avisos: [] })),
    vigente: () => doc,
  };
}

const filas = (bloques: readonly Bloque[] | undefined) => Object.fromEntries((bloques ?? []).map((b) => [b.id, b.posicion.fila]));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("el bloque queda donde se suelta", () => {
  it("soltado en la fila 10 con las filas 7 a 9 libres, sigue en la fila 10 tras soltar, tras guardar y tras recargar", async () => {
    const r = backend(documento());
    const store = crearTableroStore(r);
    await store.getState().cargar();
    const antes = store.getState().documento!;

    // Soltar: lo que el lienzo pinta en el último cuadro del arrastre y lo que escribe al soltar.
    const previa = previaDeMovimiento(antes.paginas[0].bloques, ["vivienda"], "vivienda", { col: 0, fila: 10 });
    expect(filas(previa)).toEqual({ corto: 0, vivienda: 10, distrito: 0 });
    store.getState().editar(fijarPosiciones(antes, "p1", previa, "vivienda"));
    expect(filas(store.getState().documento?.paginas[0].bloques)).toEqual({ corto: 0, vivienda: 10, distrito: 0 });

    // Guardar.
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.guardar).toHaveBeenCalledTimes(1);
    expect(filas(r.vigente().paginas[0].bloques)).toEqual({ corto: 0, vivienda: 10, distrito: 0 });

    // Recargar: otro store lee lo guardado y no escribe nada.
    const otro = crearTableroStore(r);
    await otro.getState().cargar();
    expect(filas(otro.getState().documento?.paginas[0].bloques)).toEqual({ corto: 0, vivienda: 10, distrito: 0 });
    expect(otro.getState().estadoDeGuardado).toBe("guardado");
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.guardar).toHaveBeenCalledTimes(1);
  });

  it("redimensionar un bloque que tiene un hueco encima no lo sube", () => {
    const conHueco = pagina().map((b) => (b.id === "vivienda" ? { ...b, posicion: { ...b.posicion, fila: 10 } } : b));
    const previa = previaDeTamano(conHueco, "vivienda", "s", 0, 2);
    expect(previa.find((b) => b.id === "vivienda")?.posicion).toEqual({ col: 0, fila: 10, ancho: 6, alto: 5 });
    expect(filas(previa)).toEqual({ corto: 0, vivienda: 10, distrito: 0 });
  });
});
