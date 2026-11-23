/**
 * Cifras de una escena leídas de un `OrigenDeResultados` (el paquete del tablero publicado): cada
 * grupo de bloques de página se lee como una página con su filtro, del mismo archivo que leería el
 * tablero con ese filtro (`useCargasDeOrigen` de `vista/PaginaRender`). Aquí no se calcula nada.
 *
 * Los gráficos propios y las comparaciones todavía no se leen del paquete (`datos/_recorridos/`):
 * esos grupos vuelven como `no_publicado` y cada bloque lo dice en su lugar, sin romper la escena.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useMemo, useRef } from "react";

import type { CargaDeBloque, OrigenDeResultados } from "../modelo/contratoVista";
import type { Filtro, Pagina } from "../modelo/tipos";
import { useCargasDeOrigen } from "../vista/PaginaRender";
import type { GrupoDeCarga } from "./entradas";
import { gruposFueraDelTope, MAX_GRUPOS_DE_CARGA, type CargaDeEscena, type CargasDeGrupos, type UsarCargasDeEscena } from "./fuente";

const PAGINA_VACIA: Pagina = { id: "", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [] };
const SIN_FILTRO: Filtro[] = [];
const NO_PUBLICADO: CargaDeEscena = { estado: "no_publicado" };

/** ¿El origen trae este grupo? Por ahora, solo los bloques de página sin comparar. */
export const grupoLegible = (g: GrupoDeCarga): boolean => !g.propio && !g.comparado;

function useGrupoEstable(grupo: GrupoDeCarga | undefined): { pagina: Pagina; filtro: Filtro[] } {
  const legible = grupo && grupoLegible(grupo) ? grupo : undefined;
  const clave = legible ? JSON.stringify([legible.clave, legible.pagina]) : "";
  const memo = useRef<{ clave: string; valor: { pagina: Pagina; filtro: Filtro[] } } | null>(null);
  if (!memo.current || memo.current.clave !== clave) {
    memo.current = { clave, valor: legible ? { pagina: legible.pagina, filtro: legible.filtro } : { pagina: PAGINA_VACIA, filtro: SIN_FILTRO } };
  }
  return memo.current.valor;
}

export function crearUseCargasDeOrigen(origen: OrigenDeResultados): UsarCargasDeEscena {
  return function useCargasDelPaquete(grupos: readonly GrupoDeCarga[]): CargasDeGrupos {
    const g0 = useGrupoEstable(grupos[0]);
    const g1 = useGrupoEstable(grupos[1]);
    const g2 = useGrupoEstable(grupos[2]);
    const g3 = useGrupoEstable(grupos[3]);
    const c0 = useCargasDeOrigen(origen, g0.pagina, g0.filtro);
    const c1 = useCargasDeOrigen(origen, g1.pagina, g1.filtro);
    const c2 = useCargasDeOrigen(origen, g2.pagina, g2.filtro);
    const c3 = useCargasDeOrigen(origen, g3.pagina, g3.filtro);
    const firma = grupos.map((g) => [grupoLegible(g) ? "l" : "n", g.clave, g.pagina.bloques.map((b) => b.id).join("\t")].join("\u0001")).join("\n");
    return useMemo(() => {
      const porGrupo: Record<string, Record<string, CargaDeEscena>> = {};
      const leidas: Readonly<Record<string, CargaDeBloque>>[] = [c0, c1, c2, c3];
      let calculando = false;
      for (const [i, linea] of firma.split("\n").entries()) {
        if (!linea || i >= MAX_GRUPOS_DE_CARGA) continue;
        const [legible, clave, ids] = linea.split("\u0001");
        const out: Record<string, CargaDeEscena> = {};
        for (const id of ids ? ids.split("\t") : []) {
          const c = legible === "l" ? leidas[i][id] : NO_PUBLICADO;
          // Un bloque que el origen todavía no respondió sigue cargando.
          out[id] = c ?? { estado: "cargando" };
          if (!c) calculando = true;
        }
        porGrupo[clave] = out;
      }
      Object.assign(porGrupo, gruposFueraDelTope(grupos));
      return { porGrupo, calculando };
    }, [firma, c0, c1, c2, c3]);
  };
}
