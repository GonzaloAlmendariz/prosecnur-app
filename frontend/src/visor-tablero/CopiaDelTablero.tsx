/**
 * Versión para papel del tablero publicado: todas las páginas, con los filtros que el lector tiene puestos. Cada
 * página lee sus cifras y sus contornos del paquete, igual que en pantalla; la hoja la arma `ImpresionDelTablero`.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { OrigenDeEscenas } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { baseDePagina } from "../features/dashboard/tablero/modelo/bases";
import type { FiltroActivo } from "../features/dashboard/tablero/modelo/contratoVista";
import type { Pagina } from "../features/dashboard/tablero/modelo/tipos";
import { conModoDeTema } from "../features/dashboard/tablero/lector/publicado/temaDelTablero";
import { ImpresionDelTablero, type FiltroImpreso } from "../features/dashboard/tablero/vista/ImpresionDelTablero";
import { paginaLista, PaginaRender, useCargasDeOrigen } from "../features/dashboard/tablero/vista/PaginaRender";
import type { basesDelPaquete, LectorDeArchivos, PaqueteAbierto } from "./origenPaquete";
import { useGeosDeLaPagina } from "./useGeosDeLaPagina";

type Comun = {
  paquete: PaqueteAbierto;
  origen: OrigenDeEscenas;
  leer: LectorDeArchivos;
  bases: ReturnType<typeof basesDelPaquete>;
  imagenes: Record<string, string>;
  filtro: FiltroActivo;
  categorias: Record<string, Record<string, string>>;
};

const nada = () => {};

function PaginaDeLaCopia({ paquete, origen, leer, bases, imagenes, filtro, categorias, pagina, alListo }: Comun & { pagina: Pagina; alListo: (id: string) => void }) {
  const basePagina = baseDePagina(paquete.tablero, pagina, bases.activa);
  const { leerGeo, geo, basesDeLaPagina, listos } = useGeosDeLaPagina({ paquete, leer, pagina, bases, basePagina });
  const cargas = useCargasDeOrigen(origen, pagina, filtro);
  const lista = listos && paginaLista(pagina, cargas);
  useEffect(() => {
    if (lista) alListo(pagina.id);
  }, [lista, alListo, pagina.id]);
  return (
    <PaginaRender
      tablero={paquete.tablero}
      pagina={pagina}
      cargas={cargas}
      filtro={filtro}
      columnas={6}
      modo="lector"
      movimientoReducido
      resaltado={null}
      alResaltar={nada}
      alCambiarFiltro={nada}
      categorias={categorias}
      imagenes={imagenes}
      geo={leerGeo ? geo : null}
      listas={bases.listas?.[basePagina]}
      bases={basesDeLaPagina}
      altoDelContenido
    />
  );
}

export function CopiaDelTablero({ titulo, filtros, alTerminar, ...comun }: Comun & { titulo: string; filtros: readonly FiltroImpreso[]; alTerminar: () => void }) {
  const { tablero } = comun.paquete;
  const paginas = useMemo(() => tablero.paginas.filter((p) => p.bloques.length > 0), [tablero]);
  const [listas, setListas] = useState<ReadonlySet<string>>(() => new Set());
  const alListo = useCallback((id: string) => setListas((antes) => (antes.has(id) ? antes : new Set(antes).add(id))), []);
  return (
    <ImpresionDelTablero
      titulo={titulo}
      filtros={filtros}
      // El papel es blanco: un tablero oscuro se imprime con sus colores claros.
      tema={conModoDeTema(tablero.tema, "claro")}
      paginas={paginas.map((p) => ({ id: p.id, nombre: p.nombre, contenido: <PaginaDeLaCopia {...comun} pagina={p} alListo={alListo} /> }))}
      lista={paginas.every((p) => listas.has(p.id))}
      alTerminar={alTerminar}
    />
  );
}
