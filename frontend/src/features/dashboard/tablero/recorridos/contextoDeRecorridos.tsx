/**
 * Lo que todas las láminas del editor de Recorridos comparten: el documento, lo guardado
 * (decide qué bloques usan la caché de R), la ficha del estudio, los rótulos y las
 * imágenes, los contornos del mapa y la revisión de los recorridos. Lo provee
 * `SeccionRecorridos`; las miniaturas, el escenario y la presentación lo leen.
 */

import { createContext, useContext, type ReactNode } from "react";

import type { CargaDeBloque, EtiquetasDeCategorias, ListasDePreguntas } from "../modelo/contratoVista";
import type { GeoDelTablero } from "../modelo/geo";
import type { RevisionDeRecorridos } from "../modelo/revisionDeRecorridos";
import type { RotulosDeBase, Tablero, VariableDeFuente } from "../modelo/tipos";
import type { DatosDelEstudio } from "../vista/Lamina";
import type { DatosParaProponer } from "./laminasDePartida";

export type ContextoDeRecorridos = {
  tablero: Tablero;
  guardado: Tablero | null;
  estudio: DatosDelEstudio;
  ficha: CargaDeBloque;
  categorias: EtiquetasDeCategorias | undefined;
  imagenes: Readonly<Record<string, string>>;
  geo: GeoDelTablero | null | undefined;
  errorDeGeo: string | undefined;
  listas: ListasDePreguntas | undefined;
  movimientoReducido: boolean;
  /** Nombre corto de una pregunta, como en la barra de filtros. */
  rotulo: (variable: string) => string;
  datos: DatosParaProponer;
  /** Enunciado de cada pregunta de la fuente, por nombre. */
  enunciados: Readonly<Record<string, string>>;
  revision: RevisionDeRecorridos;
  /** Preguntas de la fuente por nombre (el armado elige con ellas la pregunta de un gráfico propio). */
  variables?: ReadonlyMap<string, VariableDeFuente>;
  /** Rótulos cortos de la base activa. */
  rotulos?: RotulosDeBase;
  /** Base activa del tablero. */
  activa?: string | null;
};

const Contexto = createContext<ContextoDeRecorridos | null>(null);

export function ProveedorDeRecorridos({ valor, children }: { valor: ContextoDeRecorridos; children: ReactNode }) {
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useContextoDeRecorridos(): ContextoDeRecorridos {
  const c = useContext(Contexto);
  if (!c) throw new Error("Las escenas del editor se montan dentro de SeccionRecorridos.");
  return c;
}
