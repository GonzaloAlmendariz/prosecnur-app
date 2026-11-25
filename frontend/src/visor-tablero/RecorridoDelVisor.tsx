/**
 * Un recorrido en el visor publicado (ADR 0151, etapa E7 y recorridos por escenas): la lectura y
 * la presentación a pantalla completa, con los mismos componentes de la app
 * (`vista/LecturaPorLaminas`, `vista/Presentacion`) y su escenario (`escenas/Escenario`), que
 * dibuja cada escena completa con las cifras del paquete (`crearUseCargasDeOrigen`): bloques de
 * página, gráficos propios, comparaciones y tarjetas de diferencias guardadas. Lo que el paquete no trae se dice en el
 * lugar del bloque.
 *
 * La escena abierta va en la dirección (`recorridosDelVisor.ts`): al abrir, la lectura baja
 * a ella; al leer, la dirección sigue a la escena que está a la vista; al presentar, a la
 * que se muestra. Al terminar la presentación se vuelve a la lectura en esa escena.
 *
 * Sin vista del expositor ni "Explorar el tablero": la nota no viaja y el lector vuelve al
 * tablero con su propio botón.
 *
 * Al presentar, la sala es la de la app (`vivoDelPaquete.tsx`): el gráfico en foco con su hilo, sus fichas y el menú de
 * esfera, con lo que el paquete trae calculado (`catalogoDelPaquete.ts`). Lo que pediría una cifra nueva no se ofrece o
 * se ve apagado con su causa.
 *
 * No importa `src/api`, `src/lib` ni `src/components`.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { basePredeterminada } from "../features/dashboard/tablero/modelo/bases";
import type { CargaDeBloque } from "../features/dashboard/tablero/modelo/contratoVista";
import type { BasesDeLaVista } from "../features/dashboard/tablero/modelo/contratoVista";
import { CATALOGO } from "../features/dashboard/tablero/modelo/catalogo";
import type { GeoDelTablero } from "../features/dashboard/tablero/modelo/geo";
import { piezasDeLamina } from "../features/dashboard/tablero/modelo/maquetas";
import type { Recorrido, Resultado } from "../features/dashboard/tablero/modelo/tipos";
import { datosDelEstudio } from "../features/dashboard/tablero/vista/datosDelEstudio";
import { LecturaPorLaminas } from "../features/dashboard/tablero/vista/LecturaPorLaminas";
import type { FuenteDeEscenas } from "../features/dashboard/tablero/escenas/fuente";
import { crearUseCargasDeOrigen, useGruposDeOrigen, type OrigenDeEscenas } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { crearUseTarjetaDeOrigen } from "../features/dashboard/tablero/escenas/useTarjetaDeOrigen";
import { Presentacion } from "../features/dashboard/tablero/vista/Presentacion";
import { BarraDelRecorrido } from "../features/dashboard/tablero/envoltura/BarraDelRecorrido";
import { crearCatalogo, escenasConArchivo, type ArchivoDeEscena } from "./catalogoDelPaquete";
import { resultadoDeLaFicha } from "./estudioDelPaquete";
import { nombreDeEnLaSala, preguntasDelPaquete } from "./preguntasDelPaquete";
import { crearVivoDelPaquete } from "./vivoDelPaquete";
import type { ContextoDeLaminas } from "./LaminaDelPaquete";
import { geoDelPaquete, imagenesDelPaquete, rutaDeGeo, type LectorDeArchivos, type PaqueteAbierto } from "./origenPaquete";
import { AVISO_BLOQUE_FUERA_DEL_PAQUETE, claveDeLamina, enunciadosDelIndice, etiquetasDelIndice, FICHA_FUERA_DEL_PAQUETE, fichaDelTablero, type DireccionDelRecorrido } from "./recorridosDelVisor";

export type RecorridoDelVisorProps = {
  paquete: PaqueteAbierto;
  origen: OrigenDeEscenas;
  leer: LectorDeArchivos;
  bases: BasesDeLaVista;
  recorrido: Recorrido;
  /** Escena abierta, desde 0. */
  indice: number;
  presentando: boolean;
  movimientoReducido: boolean;
  /** Casos del estudio de la base predeterminada (los del índice o, en un paquete anterior, los del bloque de conteo); la portada los muestra. Sin ellos, los de la ficha. */
  casos?: number | null;
  alCambiar: (direccion: DireccionDelRecorrido) => void;
  alVolver: () => void;
  /** Avisa si todas las escenas tienen sus cifras (la readiness del visor). */
  alListo?: (listo: boolean) => void;
};

const CARGANDO: CargaDeBloque = { estado: "cargando" };

/**
 * Ficha técnica del estudio para el cierre y la metodología: la de `ficha.json` si el índice la anuncia (contrato
 * E3, 16.1). Un paquete anterior no la trae: entonces la del bloque Ficha técnica del tablero, si tiene uno.
 */
function useFichaDelPaquete(paquete: PaqueteAbierto, origen: OrigenDeEscenas, leer: LectorDeArchivos, recorrido: Recorrido): CargaDeBloque {
  const { tablero } = paquete;
  const rutaDeFicha = paquete.estudio?.ficha ?? null;
  const pide = useMemo(() => recorrido.pasos.some((p) => piezasDeLamina(tablero, p).ficha), [tablero, recorrido]);
  const [carga, setCarga] = useState<CargaDeBloque>(CARGANDO);
  useEffect(() => {
    if (!pide) return undefined;
    const ubicada = rutaDeFicha ? null : fichaDelTablero(tablero);
    if (!rutaDeFicha && !ubicada) {
      setCarga(FICHA_FUERA_DEL_PAQUETE);
      return undefined;
    }
    const control = new AbortController();
    const pedido: Promise<Resultado | null> = rutaDeFicha
      ? leer(rutaDeFicha, control.signal).then(resultadoDeLaFicha)
      : ubicada
        ? origen.resultadosDePagina({ ...ubicada.pagina, bloques: [ubicada.bloque] }, [], control.signal).then((r) => r[ubicada.bloque.id] ?? null)
        : Promise.resolve(null);
    pedido
      .then((resultado) => {
        if (!control.signal.aborted) setCarga({ estado: "listo", resultado });
      })
      .catch((e: unknown) => {
        if (!control.signal.aborted) setCarga({ estado: "error", mensaje: e instanceof Error && e.message ? e.message : "El paquete no respondió." });
      });
    return () => control.abort();
  }, [pide, tablero, origen, leer, rutaDeFicha]);
  return pide ? carga : FICHA_FUERA_DEL_PAQUETE;
}

/** Contornos del mapa, solo si alguna escena ubica cifras en el territorio (cualquiera de sus bloques). */
function useGeoDelRecorrido(paquete: PaqueteAbierto, leer: LectorDeArchivos, recorrido: Recorrido, base: string | null): GeoDelTablero | null | undefined {
  const { tablero, indice } = paquete;
  const pide = useMemo(
    () =>
      recorrido.pasos.some((p) => {
        const x = piezasDeLamina(tablero, p);
        if ([x.a, x.b].some((pieza) => pieza !== null && CATALOGO[pieza.original.tipo].territorio)) return true;
        const ids = new Set(p.escena?.encuadre.bloques.map((b) => b.bloque) ?? []);
        return tablero.paginas.some((pg) => pg.bloques.some((b) => ids.has(b.id) && CATALOGO[b.tipo].territorio)) || recorrido.graficos.some((g) => ids.has(g.id) && CATALOGO[g.tipo].territorio);
      }),
    [tablero, recorrido],
  );
  const [geo, setGeo] = useState<GeoDelTablero | null | undefined>(undefined);
  const ruta = rutaDeGeo(indice, base);
  useEffect(() => {
    if (!pide) return undefined;
    const control = new AbortController();
    geoDelPaquete(leer, control.signal, ruta).then((g) => {
      if (!control.signal.aborted) setGeo(g);
    });
    return () => control.abort();
  }, [pide, leer, ruta]);
  return pide ? geo : null;
}

/**
 * Lo que guardó cada escena del recorrido que trae su archivo (comparaciones y grupos), leído una vez al abrirlo: la sala
 * pregunta con él qué comparaciones viajan. Las lecturas son las del origen (con su caché).
 */
function useArchivosDeEscenas(paquete: PaqueteAbierto, origen: OrigenDeEscenas, recorrido: Recorrido): { escenas: Readonly<Record<string, ArchivoDeEscena>>; esperadas: string[] } {
  const esperadas = useMemo(() => escenasConArchivo(paquete.indice, recorrido.id, recorrido.pasos.map((p) => p.id)), [paquete.indice, recorrido]);
  const [escenas, setEscenas] = useState<Readonly<Record<string, ArchivoDeEscena>>>({});
  useEffect(() => {
    let vigente = true;
    const { comparacionesDeEscena, gruposDeEscena } = origen;
    void Promise.all(
      esperadas.map(async (e): Promise<[string, ArchivoDeEscena]> => {
        const [comparaciones, grupos] = await Promise.all([
          comparacionesDeEscena ? comparacionesDeEscena.call(origen, recorrido.id, e).catch(() => null) : null,
          gruposDeEscena ? gruposDeEscena.call(origen, recorrido.id, e).catch(() => null) : null,
        ]);
        return [e, { comparaciones, grupos }];
      }),
    ).then((pares) => {
      if (vigente) setEscenas(Object.fromEntries(pares));
    });
    return () => {
      vigente = false;
    };
  }, [origen, recorrido.id, esperadas]);
  return useMemo(() => ({ escenas, esperadas }), [escenas, esperadas]);
}

export function RecorridoDelVisor(props: RecorridoDelVisorProps) {
  const { paquete, origen, leer, bases, recorrido, indice, presentando, movimientoReducido, casos = null, alCambiar, alVolver, alListo } = props;
  const { tablero } = paquete;
  const base = bases.activa ?? basePredeterminada(tablero);
  const ficha = useFichaDelPaquete(paquete, origen, leer, recorrido);
  const geo = useGeoDelRecorrido(paquete, leer, recorrido, base);
  const contexto = useMemo(
    (): ContextoDeLaminas => ({
      tablero,
      origen,
      ficha,
      estudio: datosDelEstudio(ficha, casos),
      categorias: etiquetasDelIndice(paquete.indice),
      imagenes: imagenesDelPaquete(paquete.indice, paquete.incrustadas ?? null),
      geo,
      listas: bases.listas?.[base],
      enunciados: enunciadosDelIndice(paquete.indice, base),
      movimientoReducido,
      laminasConAusentes: paquete.laminasConAusentes,
    }),
    [tablero, origen, ficha, casos, base, bases.listas, paquete.indice, paquete.incrustadas, paquete.laminasConAusentes, geo, movimientoReducido],
  );

  // Las escenas con las cifras del paquete: la misma interfaz que la app alimenta con el motor.
  const useCargas = useMemo(() => crearUseCargasDeOrigen(origen, recorrido), [origen, recorrido]);
  // Los grupos de comparar y la vía de cada cruce, del archivo de cada escena: la misma regla que en la app. Las fichas de
  // forma y de grupos no se ofrecen: el publicado muestra lo que guardó cada escena (contrato comparar-guardar-publicar, 2.4).
  const { gruposDe, panelesPublicados } = useGruposDeOrigen(origen, recorrido);
  const reglaAnterior = paquete.reglaAnterior === true;
  const useTarjeta = useMemo(
    () => crearUseTarjetaDeOrigen({ origen, recorrido, tablero, categorias: contexto.categorias, enunciados: contexto.enunciados }),
    [origen, recorrido, tablero, contexto.categorias, contexto.enunciados],
  );
  const fuente = useMemo(
    (): FuenteDeEscenas => ({
      tablero,
      recorrido,
      estudio: contexto.estudio,
      ficha,
      useCargas,
      useTarjeta,
      categorias: contexto.categorias,
      imagenes: contexto.imagenes,
      geo: contexto.geo,
      listas: contexto.listas,
      enunciados: contexto.enunciados,
      avisoSinBloque: AVISO_BLOQUE_FUERA_DEL_PAQUETE,
      conAusentes: (e) => paquete.laminasConAusentes?.has(claveDeLamina(recorrido.id, e.id)) === true,
      ...(reglaAnterior ? { reglaAnterior } : { gruposDe, panelesPublicados }),
    }),
    [tablero, recorrido, contexto, ficha, useCargas, useTarjeta, paquete.laminasConAusentes, reglaAnterior, gruposDe, panelesPublicados],
  );

  // La sala del publicado: el gráfico en foco con lo que el paquete trae calculado.
  const archivos = useArchivosDeEscenas(paquete, origen, recorrido);
  const vivo = useMemo(() => {
    if (reglaAnterior) return null;
    const catalogo = crearCatalogo(tablero, recorrido.id, paquete.indice, archivos.escenas, archivos.esperadas);
    const preguntas = preguntasDelPaquete(tablero, paquete.indice, catalogo, contexto.enunciados, base);
    return crearVivoDelPaquete({ catalogo, preguntas, nombreDe: nombreDeEnLaSala(tablero, preguntas, base), activa: base, useCargas, useTarjeta });
  }, [reglaAnterior, tablero, recorrido.id, paquete.indice, archivos, contexto.enunciados, base, useCargas, useTarjeta]);
  const fuenteDeLaSala = useMemo((): FuenteDeEscenas => (vivo ? { ...fuente, vivo } : fuente), [fuente, vivo]);

  // Readiness: la lectura está lista cuando la escena a la vista tiene sus cifras.
  const [todasListas, setTodasListas] = useState(false);
  useEffect(() => {
    alListo?.(todasListas);
  }, [alListo, todasListas]);

  const dirDe = useCallback(
    (i: number, presentar: boolean): DireccionDelRecorrido => ({ recorrido: recorrido.id, escena: recorrido.pasos[i]?.id ?? null, presentar }),
    [recorrido],
  );

  // Al abrir (y al volver de presentar) la lectura baja a la escena de la dirección. Va en un efecto pasivo: corre
  // después de que la presentación devuelve el foco al botón Presentar, que llevaría la ventana arriba.
  const lectura = useRef<HTMLDivElement>(null);
  const bajarA = useRef<number | null>(indice);
  useEffect(() => {
    if (presentando || bajarA.current === null) return;
    const item = lectura.current?.querySelectorAll<HTMLElement>(".tb-lectura-rec-item")[bajarA.current];
    bajarA.current = null;
    if (item && indice > 0) item.scrollIntoView?.({ block: "start" });
    else if (item) window.scrollTo?.(0, 0);
  }, [presentando, indice]);

  // Al leer, la dirección sigue a la escena que cruza la mitad de la ventana.
  const indiceVigente = useRef(indice);
  indiceVigente.current = indice;
  useEffect(() => {
    const raiz = lectura.current;
    if (presentando || !raiz || typeof IntersectionObserver === "undefined") return undefined;
    const items = [...raiz.querySelectorAll<HTMLElement>(".tb-lectura-rec-item")];
    const obs = new IntersectionObserver(
      (entradas) => {
        const vista = entradas.find((e) => e.isIntersecting);
        const i = vista ? items.indexOf(vista.target as HTMLElement) : -1;
        if (i >= 0 && i !== indiceVigente.current) alCambiar(dirDe(i, false));
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    items.forEach((it) => obs.observe(it));
    return () => obs.disconnect();
  }, [presentando, alCambiar, dirDe]);

  return (
    <div className="tb-env-recorrido-abierto">
      <BarraDelRecorrido alVolver={alVolver} alPresentar={() => alCambiar(dirDe(indice, true))} />
      <div ref={lectura}>
        <LecturaPorLaminas recorrido={recorrido} escenas={fuente} movimientoReducido={movimientoReducido} desde={indice} alListo={setTodasListas} />
      </div>
      {presentando
        ? createPortal(
            <Presentacion
              recorrido={recorrido}
              desde={indice}
              movimientoReducido={movimientoReducido}
              escenas={fuenteDeLaSala}
              alCambiar={(i) => {
                if (i !== indiceVigente.current) alCambiar(dirDe(i, true));
              }}
              alSalir={(i) => {
                bajarA.current = i;
                alCambiar(dirDe(i, false));
              }}
            />,
            document.body,
          )
        : null}
    </div>
  );
}
