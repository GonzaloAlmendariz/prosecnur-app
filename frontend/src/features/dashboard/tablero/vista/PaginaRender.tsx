/**
 * Una página del tablero: su rejilla y sus bloques (diseño, sección 2: "un solo
 * componente, dos orígenes de datos"). La comparten la Vista previa de la app y
 * el visor publicado.
 *
 * `PaginaRender` pinta las cargas que recibe (`PaginaRenderProps`). Quien monta
 * la página decide de dónde salen: `useCargasDeOrigen` las pide a un
 * `OrigenDeResultados` (R en vivo o los archivos del paquete) y conserva las
 * del filtro anterior mientras llegan las nuevas, para que un bloque no pase
 * por la espera en cada cambio de filtro.
 *
 * Rejilla CSS de 12, 6 o 1 columnas. Cada bloque ocupa las filas de su
 * posición como mínimo y crece si su contenido lo pide, junto con los de su
 * fila (C2: los pares de fila comparten alto). Sin scroll interno (No Scroll
 * Jail): la página es tan alta como sus bloques y el dueño del scroll es quien
 * la monta.
 *
 * Sin store.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { componenteDe } from "../bloques/registro";
import { EstadoVacio } from "../bloques/estados";
import { CATALOGO } from "../modelo/catalogo";
import {
  contextoDeBloque,
  type CargaDeBloque,
  type FiltroActivo,
  type OrigenDeResultados,
  type PaginaRenderProps,
} from "../modelo/contratoVista";
import { claveDeCorte } from "../modelo/corteDeBloque";
import { ordenDeLectura, reflujo } from "../modelo/rejilla";
import type { Bloque, Pagina } from "../modelo/tipos";

const CARGANDO: CargaDeBloque = { estado: "cargando" };

/** Alto mínimo de cada tipo en una columna (teléfono). */
const altoMinimo = (b: Bloque) => CATALOGO[b.tipo].minAlto;

export function PaginaRender(props: PaginaRenderProps) {
  const { pagina, cargas, columnas, modo, movimientoReducido, resaltado, alResaltar, bloqueEnFoco } = props;
  const contexto = useMemo(
    () => contextoDeBloque({ tablero: props.tablero, filtro: props.filtro, modo, movimientoReducido, pagina }),
    [props.tablero, props.filtro, modo, movimientoReducido, pagina],
  );
  const bloques = useMemo(() => ordenDeLectura(reflujo(pagina.bloques, columnas, altoMinimo)), [pagina.bloques, columnas]);
  return (
    <div
      className="tb-pagina"
      data-columnas={columnas}
      data-modo={modo}
      data-movimiento={movimientoReducido ? "reducido" : undefined}
    >
      {bloques.length ? (
        <div
          className="tb-rejilla"
          style={{ "--tb-columnas": columnas } as CSSProperties}
          data-qa-geometry-group={`pagina-${pagina.id}`}
          data-qa-geometry-contract="intrinsic"
          data-qa-geometry-capacity="owned"
        >
          {bloques.map((b, i) => {
            const Componente = componenteDe(b.tipo);
            const p = b.posicion;
            return (
              <div
                key={b.id}
                className={`tb-celda${bloqueEnFoco === b.id ? " is-foco" : ""}`}
                data-bloque={b.id}
                style={
                  {
                    gridColumn: `${p.col + 1} / span ${p.ancho}`,
                    gridRow: `${p.fila + 1} / span ${p.alto}`,
                    "--i": Math.min(i, 3),
                  } as CSSProperties
                }
              >
                <Componente
                  bloque={b}
                  carga={cargas[b.id] ?? CARGANDO}
                  contexto={contexto}
                  resaltado={resaltado}
                  alResaltar={alResaltar}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="tb-rejilla is-vacia">
          <EstadoVacio titulo="Página sin bloques" />
        </div>
      )}
    </div>
  );
}

/** ¿Todas las cargas de la página llegaron (con resultado o con error)? */
export function paginaLista(pagina: Pagina, cargas: Readonly<Record<string, CargaDeBloque>>): boolean {
  return pagina.bloques.every((b) => (cargas[b.id] ?? CARGANDO).estado !== "cargando");
}

/**
 * Cargas de una página pedidas a un origen. Con cada filtro nuevo pide otra vez
 * y conserva las anteriores hasta que llegan; un pedido que quedó viejo se
 * cancela. Un error del origen llega a cada bloque con su mensaje.
 */
export function useCargasDeOrigen(origen: OrigenDeResultados, pagina: Pagina, filtro: FiltroActivo): Record<string, CargaDeBloque> {
  const [cargas, setCargas] = useState<Record<string, CargaDeBloque>>({});
  // `clave` resume el filtro: un arreglo nuevo con los mismos filtros no vuelve a pedir.
  const clave = claveDeCorte(filtro);
  const filtroVigente = useRef(filtro);
  filtroVigente.current = filtro;
  useEffect(() => {
    const control = new AbortController();
    origen
      .resultadosDePagina(pagina, filtroVigente.current, control.signal)
      .then((resultados) => {
        if (control.signal.aborted) return;
        const listas: Record<string, CargaDeBloque> = {};
        for (const b of pagina.bloques) listas[b.id] = { estado: "listo", resultado: resultados[b.id] ?? null };
        setCargas(listas);
      })
      .catch((e: unknown) => {
        if (control.signal.aborted) return;
        const mensaje = e instanceof Error && e.message ? e.message : "El origen de los datos no respondió.";
        const conError: Record<string, CargaDeBloque> = {};
        for (const b of pagina.bloques) conError[b.id] = { estado: "error", mensaje };
        setCargas(conError);
      });
    return () => control.abort();
  }, [origen, pagina, clave]);
  return cargas;
}
