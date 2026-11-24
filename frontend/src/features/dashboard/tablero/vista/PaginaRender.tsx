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
 * fila (C2: los pares de fila comparten alto): el contenido habitual nunca se
 * recorta. Un bloque más alto que su contenido lo centra y le da aire, y solo
 * pasado un tope duro su cuerpo se desplaza con el título y el pie fijos
 * (`bloques/bloques.css`). El dueño del scroll de la página es quien la monta.
 *
 * Sin store.
 */

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import "../bloques/animacion/animacion.css";
import { componenteDe } from "../bloques/registro";
import { EstadoVacio } from "../bloques/estados";
import { CATALOGO } from "../modelo/catalogo";
import {
  contextosDePagina,
  type CargaDeBloque,
  type FiltroActivo,
  type OrigenDeResultados,
  type PaginaRenderProps,
} from "../modelo/contratoVista";
import { claveDeCorte } from "../modelo/corteDeBloque";
import { igualarFilas, ordenDeLectura, reflujo } from "../modelo/rejilla";
import { escalonDe, sentidoDeCambio } from "../modelo/movimiento";
import type { Bloque, Pagina } from "../modelo/tipos";

const CARGANDO: CargaDeBloque = { estado: "cargando" };

/** Alto mínimo de cada tipo en una columna (teléfono). */
const altoMinimo = (b: Bloque) => CATALOGO[b.tipo].minAlto;

export function PaginaRender(props: PaginaRenderProps) {
  const { pagina, cargas, columnas, modo, movimientoReducido, resaltado, alResaltar, bloqueEnFoco } = props;
  const contextoDe = useMemo(
    () =>
      contextosDePagina({
        tablero: props.tablero,
        filtro: props.filtro,
        modo,
        movimientoReducido,
        pagina,
        categorias: props.categorias,
        imagenes: props.imagenes,
        entregarImagen: props.entregarImagen,
        geo: props.geo,
        errorDeGeo: props.errorDeGeo,
        listas: props.listas,
        bases: props.bases,
      }),
    [props.tablero, props.filtro, modo, movimientoReducido, pagina, props.categorias, props.imagenes, props.entregarImagen, props.geo, props.errorDeGeo, props.listas, props.bases],
  );
  // Las filas cierran: los bloques de una fila se estiran al más alto y, en 6 columnas, el que queda solo ocupa la
  // fila entera (`modelo/rejilla.ts`). En una columna cada bloque mide lo suyo.
  const bloques = useMemo(() => {
    const puestos = reflujo(pagina.bloques, columnas, altoMinimo);
    return ordenDeLectura(columnas === 1 ? puestos : igualarFilas(puestos));
  }, [pagina.bloques, columnas]);
  // Cambio de página (diseño, sección 6): la rejilla entra con un fundido de 12 px en el sentido de la navegación,
  // y los bloques de la página nueva entran escalonados. La primera página no se desplaza.
  const paginaAnterior = useRef<string | null>(null);
  const cambio = useRef<{ id: string; sentido: -1 | 0 | 1 }>({ id: pagina.id, sentido: 0 });
  if (cambio.current.id !== pagina.id) {
    cambio.current = { id: pagina.id, sentido: sentidoDeCambio(props.tablero.paginas.map((x) => x.id), paginaAnterior.current, pagina.id) };
  }
  useEffect(() => {
    paginaAnterior.current = pagina.id;
  }, [pagina.id]);
  const sentido = cambio.current.sentido;
  return (
    <div
      className="tb-pagina"
      data-columnas={columnas}
      data-modo={modo}
      data-movimiento={movimientoReducido ? "reducido" : undefined}
    >
      {bloques.length ? (
        <div
          key={pagina.id}
          className="tb-rejilla"
          data-cambio={sentido !== 0 ? "si" : undefined}
          style={{ "--tb-columnas": columnas, "--tb-dx": `${sentido * 12}px` } as CSSProperties}
          data-qa-geometry-group={`pagina-${pagina.id}`}
          data-qa-geometry-contract="intrinsic"
          data-qa-geometry-capacity="owned"
        >
          {bloques.map((b, i) => {
            const Componente = componenteDe(b.tipo);
            const p = b.posicion;
            const carga = cargas[b.id] ?? CARGANDO;
            return (
              <div
                key={b.id}
                className={`tb-celda${bloqueEnFoco === b.id ? " is-foco" : ""}`}
                data-bloque={b.id}
                // La cifra a la vista es la del filtro anterior: la hoja atenúa el bloque hasta que llega la nueva.
                data-espera={carga.estado === "listo" && carga.esperando ? "si" : undefined}
                style={
                  {
                    gridColumn: `${p.col + 1} / span ${p.ancho}`,
                    gridRow: `${p.fila + 1} / span ${p.alto}`,
                    "--i": escalonDe(i),
                  } as CSSProperties
                }
              >
                <Componente
                  bloque={b}
                  carga={carga}
                  contexto={contextoDe(b)}
                  resaltado={props.resaltados ? props.resaltados[b.id] ?? null : resaltado}
                  alResaltar={alResaltar}
                  alCambiarFiltro={props.alCambiarFiltro}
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
    // Lo que ya se ve queda marcado como en espera hasta que llega lo del filtro nuevo.
    setCargas((previas) => {
      const listas = Object.entries(previas).filter(([, c]) => c.estado === "listo" && !c.esperando);
      if (!listas.length) return previas;
      return { ...previas, ...Object.fromEntries(listas.map(([id, c]) => [id, { ...c, esperando: true }])) };
    });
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
