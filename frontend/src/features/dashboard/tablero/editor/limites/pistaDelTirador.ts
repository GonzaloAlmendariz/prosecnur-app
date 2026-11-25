/**
 * La pista del tirador de tamaño: la frase de la tabla de capacidad ("La dona necesita más espacio.") que acompaña a
 * la medida del bloque. La escriben el tirador (`useRedimensionar`, mientras dura el gesto) y Mayús con flechas
 * (`accionesDelEditor`, un momento después de cada paso); la dibuja el lienzo junto a la medida, fuera del bloque, a
 * escala de pantalla, sin tapar su contenido (`zoom/CapaDePantalla.tsx`).
 *
 * Aquí está también la frase de un bloque ya guardado fuera de su límite (`limiteGuardado`), que el lienzo dibuja al
 * pie del bloque con el paso a su alternativa.
 */

import { create } from "zustand";

import { dibujoPorCapacidad } from "../../bloques/capacidadDelBloque";
import { veredicto, veredictoDeResumen, veredictoDeTamano } from "../../modelo/capacidadDeTipos";
import { resumenDe } from "../../modelo/catalogo";
import type { CargaDeBloque } from "../../modelo/contratoVista";
import type { Bloque, TipoBloque } from "../../modelo/tipos";

/** Cuánto queda a la vista la medida tras un paso con el teclado. */
export const PISTA_DEL_TECLADO_MS = 1800;

export type PistaVigente = {
  id: string;
  /** La frase; `null` si el tamaño cabe y solo se ve la medida. */
  pista: string | null;
  origen: "puntero" | "teclado";
};

type EstadoDePista = { vigente: PistaVigente | null };

export const usePistaDelTirador = create<EstadoDePista>(() => ({ vigente: null }));

let temporizador: ReturnType<typeof setTimeout> | null = null;

function limpiarTemporizador(): void {
  if (temporizador !== null) clearTimeout(temporizador);
  temporizador = null;
}

/** Escribe la pista del bloque durante el gesto del puntero, o la borra con `null`. */
export function mostrarPista(id: string, pista: string | null): void {
  const actual = usePistaDelTirador.getState().vigente;
  if (pista) {
    limpiarTemporizador();
    usePistaDelTirador.setState({ vigente: { id, pista, origen: "puntero" } });
  } else if (actual?.id === id && actual.origen === "puntero") {
    usePistaDelTirador.setState({ vigente: null });
  }
}

/** Tras un paso con Mayús y flechas: la medida (y la frase, si la hay) quedan a la vista un momento. */
export function mostrarPistaDelTeclado(id: string, pista: string | null): void {
  limpiarTemporizador();
  usePistaDelTirador.setState({ vigente: { id, pista, origen: "teclado" } });
  temporizador = setTimeout(() => {
    temporizador = null;
    const actual = usePistaDelTirador.getState().vigente;
    if (actual?.id === id && actual.origen === "teclado") usePistaDelTirador.setState({ vigente: null });
  }, PISTA_DEL_TECLADO_MS);
}

/** Lo que se escribió para el bloque, para las pruebas. */
export function pistaEscrita(id: string): string | null {
  const v = usePistaDelTirador.getState().vigente;
  return v?.id === id ? v.pista : null;
}

// --- Un bloque guardado fuera de su límite (E31) ------------------------------------------------------------------

export type LimiteGuardado = {
  /** La frase de la tabla; `null` si el bloque ya la dice en su subtítulo (por cantidad, `bloques/capacidadDelBloque`). */
  texto: string | null;
  /** El tipo al que puede pasar, si en ese tamaño y con esas cifras sí cabe. */
  alternativa: TipoBloque | null;
};

/**
 * Lo que dice el editor de un bloque guardado fuera de su límite, que no se cambia solo: por tamaño (más chico que el
 * mínimo de su tipo; el bloque se sigue dibujando) o por cantidad (más opciones de las que su tipo dibuja; el bloque
 * ya se dibuja como su alternativa y lo dice). `null` si el bloque está dentro de sus límites.
 */
export function limiteGuardado(bloque: Bloque, carga: CargaDeBloque): LimiteGuardado | null {
  const celda = { ancho: bloque.posicion.ancho, alto: bloque.posicion.alto };
  // Un gráfico de resumen se mide con sus propios límites; lo que pasa por cantidad lo dice el bloque al dibujarse.
  const resumen = resumenDe(bloque);
  if (resumen) {
    const v = veredictoDeResumen(resumen, celda);
    return v.cabe ? null : { texto: v.causa, alternativa: v.alternativa && veredicto(v.alternativa, celda).cabe ? v.alternativa : null };
  }
  const porTamano = veredictoDeTamano(bloque.tipo, celda);
  if (!porTamano.cabe) {
    const otra = porTamano.alternativa;
    return { texto: porTamano.causa, alternativa: otra && veredicto(otra, celda).cabe ? otra : null };
  }
  const dibujo = dibujoPorCapacidad({ bloque, carga });
  return dibujo?.tipo ? { texto: null, alternativa: dibujo.tipo } : null;
}
