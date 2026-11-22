/**
 * Una lámina de un recorrido con las cifras del paquete: cada lugar de la maqueta
 * (`piezasDeLamina`) se lee como un bloque de su página con el filtro del paso, del mismo
 * archivo que leería el tablero con ese filtro (`origenDelPaquete`). La dibuja
 * `vista/Lamina`, la misma de la app; aquí no se calcula ninguna cifra.
 *
 * Un lugar cuyo bloque el paquete no trae lo dice con su causa (`AVISO_BLOQUE_FUERA_DEL_PAQUETE`); uno que se
 * publicó sin bloque, también (`AVISO_LAMINA_SIN_BLOQUE`).
 *
 * No importa `src/api`, `src/lib` ni `src/components`.
 */

import { useEffect, useMemo, useRef } from "react";
import type { CargaDeBloque, EtiquetasDeCategorias, ListasDePreguntas, OrigenDeResultados } from "../features/dashboard/tablero/modelo/contratoVista";
import type { GeoDelTablero } from "../features/dashboard/tablero/modelo/geo";
import { piezasDeLamina, type PiezaDeLamina } from "../features/dashboard/tablero/modelo/maquetas";
import type { Filtro, Pagina, Recorrido, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { Lamina, type DatosDelEstudio, type ModoDeLamina } from "../features/dashboard/tablero/vista/Lamina";
import { useCargasDeOrigen } from "../features/dashboard/tablero/vista/PaginaRender";
import { AVISO_BLOQUE_FUERA_DEL_PAQUETE, AVISO_LAMINA_SIN_BLOQUE, claveDeLamina } from "./recorridosDelVisor";

/** Lo que todas las láminas del visor comparten. */
export type ContextoDeLaminas = {
  tablero: Tablero;
  origen: OrigenDeResultados;
  ficha: CargaDeBloque;
  estudio: DatosDelEstudio;
  categorias: EtiquetasDeCategorias;
  imagenes: Readonly<Record<string, string>>;
  geo: GeoDelTablero | null | undefined;
  listas?: ListasDePreguntas;
  enunciados: Readonly<Record<string, string>>;
  movimientoReducido: boolean;
  /** Láminas que citaban un bloque que el paquete no trae (`claveDeLamina`). */
  laminasConAusentes?: ReadonlySet<string>;
};

const SIN_FILTRO: Filtro[] = [];
const PAGINA_VACIA: Pagina = { id: "", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [] };
const CARGANDO: CargaDeBloque = { estado: "cargando" };

/** Página de una sola pieza (la de su bloque, con su filtro fijo, y solo ese bloque), estable mientras la pieza no cambie. */
function usePaginaDe(pieza: PiezaDeLamina | null): { pagina: Pagina; filtro: Filtro[] } {
  const clave = pieza ? JSON.stringify([pieza.pagina.id, pieza.pagina.filtro, pieza.original.id, pieza.filtro]) : "";
  const memo = useRef<{ clave: string; valor: { pagina: Pagina; filtro: Filtro[] } } | null>(null);
  if (!memo.current || memo.current.clave !== clave) {
    memo.current = {
      clave,
      valor: pieza ? { pagina: { ...pieza.pagina, bloques: [pieza.original] }, filtro: pieza.filtro } : { pagina: PAGINA_VACIA, filtro: SIN_FILTRO },
    };
  }
  return memo.current.valor;
}

export type LaminaDelPaqueteProps = {
  contexto: ContextoDeLaminas;
  recorrido: Recorrido;
  indice: number;
  modo: ModoDeLamina;
  hasta?: number;
  /** Avisa si la lámina ya tiene todas sus cifras (la readiness del visor). */
  alListo?: (indice: number, listo: boolean) => void;
};

export function LaminaDelPaquete({ contexto, recorrido, indice, modo, hasta, alListo }: LaminaDelPaqueteProps) {
  const { tablero, origen, ficha } = contexto;
  const paso = recorrido.pasos[indice];
  const piezas = useMemo(() => piezasDeLamina(tablero, paso), [tablero, paso]);
  const a = usePaginaDe(piezas.a);
  const b = usePaginaDe(piezas.b);
  const ca = useCargasDeOrigen(origen, a.pagina, a.filtro);
  const cb = useCargasDeOrigen(origen, b.pagina, b.filtro);
  const cargas = useMemo(() => {
    const out: Record<string, CargaDeBloque> = {};
    if (piezas.a) out.a = ca[piezas.a.original.id] ?? CARGANDO;
    if (piezas.b) out.b = cb[piezas.b.original.id] ?? CARGANDO;
    if (piezas.ficha) out.ficha = ficha;
    return out;
  }, [piezas, ca, cb, ficha]);
  const listo = Object.values(cargas).every((c) => c.estado !== "cargando");
  useEffect(() => {
    alListo?.(indice, listo);
  }, [alListo, indice, listo]);
  return (
    <Lamina
      tablero={tablero}
      recorrido={recorrido}
      paso={paso}
      indice={indice}
      cargas={cargas}
      estudio={contexto.estudio}
      modo={modo}
      movimientoReducido={contexto.movimientoReducido}
      categorias={contexto.categorias}
      imagenes={contexto.imagenes}
      geo={contexto.geo}
      listas={contexto.listas}
      enunciados={contexto.enunciados}
      hasta={hasta}
      avisoSinBloque={contexto.laminasConAusentes?.has(claveDeLamina(recorrido.id, paso.id)) ? AVISO_BLOQUE_FUERA_DEL_PAQUETE : AVISO_LAMINA_SIN_BLOQUE}
    />
  );
}
