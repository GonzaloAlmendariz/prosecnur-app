/**
 * Las fuentes de escenas de un recorrido del paquete: la de la lectura (`fuente`) y la de la sala, con el gráfico en foco
 * y lo que el paquete trae calculado (`fuenteDeLaSala`). La usan la lectura y la presentación del recorrido
 * (`RecorridoDelVisor`) y la sala que se abre desde un bloque de la página (`SalaDesdeLaPagina`).
 *
 * No importa `src/api`, `src/lib` ni `src/components`.
 */

import { useEffect, useMemo, useState } from "react";
import { basePredeterminada } from "../features/dashboard/tablero/modelo/bases";
import type { BasesDeLaVista, CargaDeBloque } from "../features/dashboard/tablero/modelo/contratoVista";
import { CATALOGO } from "../features/dashboard/tablero/modelo/catalogo";
import type { GeoDelTablero } from "../features/dashboard/tablero/modelo/geo";
import { piezasDeLamina } from "../features/dashboard/tablero/modelo/maquetas";
import type { Recorrido, Resultado } from "../features/dashboard/tablero/modelo/tipos";
import { datosDelEstudio } from "../features/dashboard/tablero/vista/datosDelEstudio";
import type { FuenteDeEscenas } from "../features/dashboard/tablero/escenas/fuente";
import { crearUseCargasDeOrigen, useGruposDeOrigen, type OrigenDeEscenas } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { crearUseTarjetaDeOrigen } from "../features/dashboard/tablero/escenas/useTarjetaDeOrigen";
import { crearCatalogo, escenasConArchivo, type ArchivoDeEscena } from "./catalogoDelPaquete";
import { resultadoDeLaFicha } from "./estudioDelPaquete";
import { nombreDeEnLaSala, preguntasDelPaquete } from "./preguntasDelPaquete";
import { crearVivoDelPaquete, type RecuerdoDeLaSala } from "./vivoDelPaquete";
import type { ContextoDeLaminas } from "./LaminaDelPaquete";
import { geoDelPaquete, imagenesDelPaquete, rutaDeGeo, type LectorDeArchivos, type PaqueteAbierto } from "./origenPaquete";
import { AVISO_BLOQUE_FUERA_DEL_PAQUETE, claveDeLamina, enunciadosDelIndice, etiquetasDelIndice, FICHA_FUERA_DEL_PAQUETE, fichaDelTablero } from "./recorridosDelVisor";

export type EntradaDeLasFuentes = {
  paquete: PaqueteAbierto;
  origen: OrigenDeEscenas;
  leer: LectorDeArchivos;
  bases: BasesDeLaVista;
  recorrido: Recorrido;
  movimientoReducido: boolean;
  casos?: number | null;
  /** Lo hecho en la sala que se conserva al cerrarla y volver a abrirla (explorar el tablero y volver). */
  recuerdo?: RecuerdoDeLaSala;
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

export function useFuentesDelRecorrido(props: EntradaDeLasFuentes): { fuente: FuenteDeEscenas; fuenteDeLaSala: FuenteDeEscenas } {
  const { paquete, origen, leer, bases, recorrido, movimientoReducido, casos = null, recuerdo } = props;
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
    return crearVivoDelPaquete({ catalogo, preguntas, nombreDe: nombreDeEnLaSala(tablero, preguntas, base), activa: base, useCargas, useTarjeta, recuerdo });
  }, [reglaAnterior, tablero, recorrido.id, paquete.indice, archivos, contexto.enunciados, base, useCargas, useTarjeta, recuerdo]);
  const fuenteDeLaSala = useMemo((): FuenteDeEscenas => (vivo ? { ...fuente, vivo } : fuente), [fuente, vivo]);

  return { fuente, fuenteDeLaSala };
}
