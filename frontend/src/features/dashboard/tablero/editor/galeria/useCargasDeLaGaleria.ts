/**
 * Las cifras con que se dibujan las miniaturas del panel de tipos. Se piden con el mismo camino que las del lienzo
 * (`useResultados`), sobre una página que solo existe aquí: el bloque seleccionado visto con cada tipo. Lo que el
 * lienzo ya tiene sale de su caché; lo demás va en un solo pedido al abrir el panel. Nada se calcula aquí.
 */

import { useMemo } from "react";

import { useBasesDeLaVista } from "../../estado/useBases";
import { useResultados } from "../../estado/useResultados";
import { useTableroStore } from "../../estado/useTableroStore";
import { baseDePagina, capasDe } from "../../modelo/bases";
import { contextoDeBloque, type CargaDeBloque, type ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, Pagina, TipoBloque, TipoPregunta } from "../../modelo/tipos";
import { bloquesQueSePiden, candidatosDe, type Candidato } from "./candidatos";

const SIN_FILTRO: readonly never[] = [];
const ESPERA: CargaDeBloque = { estado: "cargando" };

export type MiniaturaLista = { candidato: Candidato; carga: CargaDeBloque | null };

export type CargasDeLaGaleria = {
  /** Por tipo: el bloque con ese tipo y sus cifras (`null` si ese tipo no pide cifras para su miniatura). */
  porTipo: ReadonlyMap<TipoBloque, MiniaturaLista>;
  contexto: ContextoDeBloque | null;
};

export function useCargasDeLaGaleria(bloque: Bloque, tipos: readonly TipoBloque[], pregunta: TipoPregunta | null, activo: boolean): CargasDeLaGaleria {
  const documento = useTableroStore((s) => s.documento);
  const guardado = useTableroStore((s) => s.guardado);
  const bases = useBasesDeLaVista(documento);
  const pagina = useMemo(() => documento?.paginas.find((p) => p.bloques.some((b) => b.id === bloque.id)) ?? null, [documento, bloque.id]);
  const clave = tipos.join("|");
  const candidatos = useMemo(() => candidatosDe(bloque, clave ? (clave.split("|") as TipoBloque[]) : [], pregunta), [bloque, clave, pregunta]);
  const sintetica = useMemo<Pagina | null>(() => (activo && pagina ? { ...pagina, bloques: bloquesQueSePiden(candidatos) } : null), [activo, pagina, candidatos]);
  const territorio = useMemo(() => (documento && pagina ? capasDe(documento, baseDePagina(documento, pagina, bases.activa)).territorio : null), [documento, pagina, bases.activa]);
  const delPedido = useMemo(() => ({ documento, activa: bases.activa }), [documento, bases.activa]);
  const { cargas } = useResultados(sintetica, guardado, SIN_FILTRO, territorio, undefined, undefined, undefined, delPedido);
  const contexto = useMemo(
    () => (documento && pagina ? contextoDeBloque({ tablero: documento, filtro: SIN_FILTRO, modo: "editor", movimientoReducido: true, pagina, bloque, bases }) : null),
    [documento, pagina, bloque, bases],
  );
  const porTipo = useMemo(() => {
    const m = new Map<TipoBloque, MiniaturaLista>();
    for (const c of candidatos) m.set(c.tipo, { candidato: c, carga: c.pedido ? (cargas[c.pedido] ?? ESPERA) : null });
    return m;
  }, [candidatos, cargas]);
  return { porTipo, contexto };
}
