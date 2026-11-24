/**
 * La tarjeta de diferencias guardada en una escena, leída de un `OrigenDeEscenas` (el paquete del tablero publicado,
 * `diferencias~<escena>.json`; contrato E3, 21.3 y 21.5). Aquí no se calcula ni se pide nada al motor.
 *
 * - La tarjeta está calculada para el estado guardado de la escena: con otro filtro a la vista no se muestran sus cifras
 *   ("No disponible con este filtro"), porque serían de otra base que los gráficos de al lado.
 * - Sin su archivo, o con uno que no es de esa comparación, la tarjeta dice que el tablero publicado no la trae.
 * - Las fichas se ven con sus nombres y no cambian el grupo.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useMemo, useState } from "react";
import { rotuloPropioDelFiltro } from "../modelo/bases";
import type { EtiquetasDeCategorias } from "../modelo/contratoVista";
import { rotuloCorto } from "../modelo/rotulos";
import type { CargaDeTarjeta, TarjetaDibujable, TarjetaParaDibujar } from "../modelo/tarjetaDeDiferencias";
import { fichasDeLaEscena, mismaComparacion, mismoFiltro, opcionDeLaEscena, pedidoDeLaEscena, type NombresDeLaTarjeta, type PedidoDeTarjeta } from "../modelo/tarjetaGuardada";
import type { Escena, Recorrido, Tablero } from "../modelo/tipos";
import type { UsarTarjetaDeEscena } from "./fuente";
import type { OrigenDeEscenas } from "./useCargasDeOrigen";

export type ContextoDeTarjetaPublicada = {
  origen: OrigenDeEscenas;
  recorrido: Recorrido;
  tablero: Tablero;
  categorias?: EtiquetasDeCategorias;
  enunciados?: Readonly<Record<string, string>>;
};

/** ¿La tarjeta leída es la de esta comparación? Un archivo de otra no se dibuja. */
export const esDeLaComparacion = (t: TarjetaDibujable, p: PedidoDeTarjeta): boolean =>
  t.variable === p.variable && t.codigo === p.codigo && (t.modo === "total" ? p.por === "total" : t.por === p.por) && (t.otra ?? null) === p.otra;

type Lectura = { clave: string; carga: CargaDeTarjeta; tarjeta: TarjetaDibujable | null };

const SIN_PUBLICAR: CargaDeTarjeta = { estado: "no_publicada" };
const SIN_ESTE_FILTRO: CargaDeTarjeta = { estado: "no_publicada", causa: "filtro" };

export function crearUseTarjetaDeOrigen({ origen, recorrido, tablero, categorias, enunciados }: ContextoDeTarjetaPublicada): UsarTarjetaDeEscena {
  const nombres: NombresDeLaTarjeta = {
    pregunta: (v) => rotuloPropioDelFiltro(tablero, v) ?? (enunciados?.[v] ? rotuloCorto(enunciados[v]) : ""),
    opcion: (v, codigo) => categorias?.[v]?.[codigo] ?? null,
    grupos: () => tablero.cortes.variables,
    opciones: () => [],
  };
  return function useTarjetaPublicada(escena: Escena): TarjetaParaDibujar | null {
    const pedido = useMemo(() => pedidoDeLaEscena(escena), [escena]);
    // El estado guardado es el de la escena del documento publicado; la que se dibuja puede traer otro filtro.
    const guardada = useMemo(() => {
      const e = recorrido.pasos.find((p) => p.id === escena.id)?.escena ?? null;
      return e ? pedidoDeLaEscena(e) : null;
    }, [escena.id, recorrido]);
    const conOtroFiltro = pedido !== null && guardada !== null && mismaComparacion(pedido, guardada) && !mismoFiltro(pedido, guardada);
    const legible = pedido !== null && guardada !== null && mismaComparacion(pedido, guardada) && !conOtroFiltro && !!origen.diferenciasDeEscena;
    const clave = legible ? escena.id : "";
    const [lectura, setLectura] = useState<Lectura | null>(null);
    useEffect(() => {
      if (!clave || !origen.diferenciasDeEscena) return undefined;
      let vigente = true;
      const ponerLectura = (carga: CargaDeTarjeta, tarjeta: TarjetaDibujable | null) => {
        if (vigente) setLectura({ clave, carga, tarjeta });
      };
      origen.diferenciasDeEscena(recorrido.id, clave).then(
        (t) => ponerLectura(t ? { estado: "listo" } : SIN_PUBLICAR, t),
        (e: unknown) => ponerLectura({ estado: "error", causa: e instanceof Error && e.message ? e.message : "El origen de los datos no respondió." }, null),
      );
      return () => {
        vigente = false;
      };
    }, [clave, origen, recorrido]);
    return useMemo(() => {
      const d = escena.estado.diferencias;
      if (!pedido || !d) return null;
      const leida = legible && lectura && lectura.clave === clave ? lectura : null;
      const ajena = leida?.tarjeta ? !esDeLaComparacion(leida.tarjeta, pedido) : false;
      const tarjeta = ajena ? null : (leida?.tarjeta ?? null);
      const carga: CargaDeTarjeta = conOtroFiltro ? SIN_ESTE_FILTRO : !legible || ajena ? SIN_PUBLICAR : (leida?.carga ?? { estado: "cargando" });
      return { tarjeta, carga, fichas: fichasDeLaEscena(d, nombres, tarjeta), opcion: opcionDeLaEscena(d, nombres, tarjeta) };
    }, [escena, pedido, conOtroFiltro, legible, lectura, clave, nombres]);
  };
}
