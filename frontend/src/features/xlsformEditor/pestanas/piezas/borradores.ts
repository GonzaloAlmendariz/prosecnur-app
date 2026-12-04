// Borradores del armador por piezas (2026-12-04). La fila solo se escribe cuando la regla queda completa; lo que se
// estaba armando a medias vivía en el componente y se perdía al cambiar de pestaña. Aquí queda, por pregunta y campo,
// junto con la regla que tenía la fila en ese momento: al volver se retoma solo si la fila no cambió por fuera.
// Estado UI efímero, no se persiste. También guarda desde qué restricción se abrió un cálculo, para volver a ella.
import { create } from "zustand";
import type { BuilderStructure } from "../../types";
import type { Nodo, Restriccion } from "./tipos";

/**
 * Lo que se estaba armando, el formulario donde se armó y la regla que tenía la fila en ese momento. El formulario
 * evita que el borrador de una pregunta se retome en otro formulario que tiene una pregunta con el mismo nombre.
 */
export type Borrador<T> = { formulario: string; guardada: string; valor: T };

/**
 * Identidad del formulario abierto: la raíz de la instancia (settings name) o, si no la tiene, los nombres de sus filas
 * con nombre. Agregar o quitar una fila en un formulario sin raíz cambia la identidad y el borrador no se retoma.
 */
export function formularioDe(structure: BuilderStructure | null, raiz?: string | null): string {
  const r = raiz?.trim();
  if (r) return `raiz:${r}`;
  return `filas:${(structure?.outline ?? []).map((n) => n.name).filter(Boolean).join(",")}`;
}

/** La restricción desde la que se abrió un cálculo con "Abrir en Cálculos". */
export type Origen = { pregunta: string; calculo: string };

type EstadoBorradores = {
  restricciones: Record<string, Borrador<Restriccion>>;
  calculos: Record<string, Borrador<Nodo | null>>;
  origen: Origen | null;
  guardarRestriccion: (pregunta: string, formulario: string, guardada: string, valor: Restriccion) => void;
  guardarCalculo: (pregunta: string, formulario: string, guardada: string, valor: Nodo | null) => void;
  descartar: (campo: "constraint" | "calculation", pregunta: string) => void;
  fijarOrigen: (origen: Origen | null) => void;
};

const sin = <T,>(mapa: Record<string, T>, clave: string): Record<string, T> => {
  if (!(clave in mapa)) return mapa;
  const resto = { ...mapa };
  delete resto[clave];
  return resto;
};

export const useBorradores = create<EstadoBorradores>((set) => ({
  restricciones: {},
  calculos: {},
  origen: null,
  guardarRestriccion: (pregunta, formulario, guardada, valor) => set((s) => ({ restricciones: { ...s.restricciones, [pregunta]: { formulario, guardada, valor } } })),
  guardarCalculo: (pregunta, formulario, guardada, valor) => set((s) => ({ calculos: { ...s.calculos, [pregunta]: { formulario, guardada, valor } } })),
  descartar: (campo, pregunta) => set((s) => (campo === "constraint"
    ? { restricciones: sin(s.restricciones, pregunta) }
    : { calculos: sin(s.calculos, pregunta) })),
  fijarOrigen: (origen) => set({ origen }),
}));

/**
 * El borrador se retoma solo en el mismo formulario y si la fila guarda la misma regla que cuando se armó; si cambió
 * por fuera, no vale. Sin `formulario` (las pestañas, que solo deciden si abren el editor) se mira solo la regla.
 */
export function retomable<T>(borrador: Borrador<T> | undefined, guardada: string, formulario?: string): borrador is Borrador<T> {
  return !!borrador && borrador.guardada === guardada && (formulario === undefined || borrador.formulario === formulario);
}

/** Hay un borrador vigente para esa pregunta y campo (la pestaña abre el editor en vez de la lectura). */
export function hayBorrador(campo: "constraint" | "calculation", pregunta: string, guardada: string): boolean {
  const s = useBorradores.getState();
  const g = guardada.trim();
  return campo === "constraint" ? retomable(s.restricciones[pregunta], g) : retomable(s.calculos[pregunta], g);
}
