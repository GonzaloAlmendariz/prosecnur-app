/**
 * Cifras de una escena en la app, pedidas al motor (contrato de escenas, 4.1): cada grupo de carga
 * es una página con un filtro y se resuelve con `useResultados`, que ya pide por id lo guardado y
 * como consulta suelta lo demás (gráficos propios, consultas comparadas, bloques editados), con el
 * fijo de la página en el corte de las sueltas. La caché de `useResultados` evita volver a pedir
 * un bloque que otra escena ya mostró con el mismo filtro.
 *
 * Vive en `estado/` y no en `escenas/` (superficie publicada): importa `useResultados`, que habla con la API, y
 * no entra al visor.
 *
 * `crearUseCargasEnVivo` arma el hook con el documento guardado y los rótulos de quien monta; el
 * hook resultante debe crearse una vez (con `useMemo`) y pasarse como `FuenteDeEscenas.useCargas`.
 *
 * Un grupo con un filtro que el tablero guardado no declara (lo puesto al responder en vivo) no puede pedir sus
 * bloques por id: el motor solo acepta cortes declarados en ellos. Ese grupo pide todo como consulta suelta, con el
 * fijo de la página en el corte (`useResultados`). Lo declarado sigue por id, con la caché del motor.
 *
 * La fuente de la app trae además la capacidad de responder en vivo (`vivo`): el hook `usarVivo` y el componente
 * que Presentar dibuja en lugar del escenario. Nada de eso entra al visor.
 */

import { useMemo, useRef } from "react";

import { useResultados } from "./useResultados";
import { crearUseTarjetaEnVivo } from "./useTarjetasDeEscena";
import { usarVivo } from "./useVivoStore";
import { AtajosDeSala } from "../vista/AtajosDeSala";
import { EscenarioConVivo } from "../vista/EscenarioConVivo";
import { territorioDePagina } from "../modelo/bases";
import type { PedidoResolver } from "../../../../api/dashboardTablero";
import type { Cortes, Filtro, Pagina, Recorrido, RespuestaResolver, Tablero } from "../modelo/tipos";
import type { GrupoDeCarga } from "../escenas/entradas";
import { gruposFueraDelTope, MAX_GRUPOS_DE_CARGA, type CapacidadEnVivo, type CargaDeEscena, type CargasDeGrupos, type FuenteDeEscenas, type UsarCargasDeEscena } from "../escenas/fuente";

type Contexto = {
  tablero: Tablero;
  guardado: Tablero | null;
  rotulo: (variable: string) => string;
  activa?: string | null;
  /** Quién responde `POST /resolver`; por defecto, la API (las pruebas pasan uno propio). */
  resolver?: (pedido: PedidoResolver) => Promise<RespuestaResolver>;
};

const SIN_FILTRO: never[] = [];

/** ¿El motor acepta este filtro en un bloque pedido por id? Cada pregunta declarada y, con dos, cruzar dos. */
export function corteDeclarado(cortes: Cortes | undefined, filtro: readonly Filtro[]): boolean {
  if (!filtro.length) return true;
  if (!cortes) return false;
  const variables = [...new Set(filtro.map((f) => f.variable))];
  if (variables.some((v) => !cortes.variables.includes(v))) return false;
  return variables.length < 2 || cortes.cruzar_dos;
}

/** Un grupo estable mientras no cambie lo que pide (una escena nueva con el mismo grupo no vuelve a pedir). */
function useGrupoEstable(grupo: GrupoDeCarga | undefined): { pagina: Pagina | null; filtro: GrupoDeCarga["filtro"] } {
  const clave = grupo ? JSON.stringify([grupo.clave, grupo.pagina]) : "";
  const memo = useRef<{ clave: string; valor: { pagina: Pagina | null; filtro: GrupoDeCarga["filtro"] } } | null>(null);
  if (!memo.current || memo.current.clave !== clave) {
    memo.current = { clave, valor: grupo ? { pagina: grupo.pagina, filtro: grupo.filtro } : { pagina: null, filtro: SIN_FILTRO } };
  }
  return memo.current.valor;
}

export function crearUseCargasEnVivo(ctx: Contexto): UsarCargasDeEscena {
  const { tablero, guardado, rotulo, activa = null, resolver } = ctx;
  const bases = { documento: tablero, activa };
  return function useCargasEnVivo(grupos: readonly GrupoDeCarga[]): CargasDeGrupos {
    // Número fijo de hooks: una escena pide como mucho `MAX_GRUPOS_DE_CARGA` grupos.
    const g0 = useGrupoEstable(grupos[0]);
    const g1 = useGrupoEstable(grupos[1]);
    const g2 = useGrupoEstable(grupos[2]);
    const g3 = useGrupoEstable(grupos[3]);
    // Un filtro sin declarar (en vivo) no sirve para pedir por id: ese grupo va entero como consulta suelta.
    const de = (g: { filtro: GrupoDeCarga["filtro"] }) => (corteDeclarado(guardado?.cortes, g.filtro) ? guardado : null);
    const r0 = useResultados(g0.pagina, de(g0), g0.filtro, territorioDePagina(tablero, g0.pagina, activa), resolver, rotulo, undefined, bases);
    const r1 = useResultados(g1.pagina, de(g1), g1.filtro, territorioDePagina(tablero, g1.pagina, activa), resolver, rotulo, undefined, bases);
    const r2 = useResultados(g2.pagina, de(g2), g2.filtro, territorioDePagina(tablero, g2.pagina, activa), resolver, rotulo, undefined, bases);
    const r3 = useResultados(g3.pagina, de(g3), g3.filtro, territorioDePagina(tablero, g3.pagina, activa), resolver, rotulo, undefined, bases);
    const claves = grupos.map((g) => g.clave);
    const firma = claves.join("\n");
    return useMemo(() => {
      const porGrupo: Record<string, Record<string, CargaDeEscena>> = {};
      const resultados = [r0, r1, r2, r3];
      firma.split("\n").forEach((clave, i) => {
        if (clave && i < MAX_GRUPOS_DE_CARGA) porGrupo[clave] = resultados[i].cargas;
      });
      Object.assign(porGrupo, gruposFueraDelTope(grupos));
      return { porGrupo, calculando: resultados.some((r) => r.calculando) };
    }, [firma, r0, r1, r2, r3]);
  };
}

export type DatosDeLaFuenteEnVivo = Omit<FuenteDeEscenas, "useCargas" | "useTarjeta" | "recorrido"> & {
  recorrido: Recorrido | null;
  guardado: Tablero | null;
  rotulo: (variable: string) => string;
  activa?: string | null;
  resolver?: Contexto["resolver"];
};

/**
 * La fuente de escenas de la app, lista para `Presentacion`, `LecturaPorLaminas` e `ImpresionDeLaminas`
 * (`escenas={fuente}`): las cifras del motor en vivo y lo que la sección ya sabe del estudio. `null` sin recorrido.
 */
export function useFuenteDeEscenasEnVivo(d: DatosDeLaFuenteEnVivo): FuenteDeEscenas | null {
  const { tablero, guardado, rotulo, activa = null, recorrido, resolver } = d;
  const useCargas = useMemo(() => crearUseCargasEnVivo({ tablero, guardado, rotulo, activa, resolver }), [tablero, guardado, rotulo, activa, resolver]);
  const useTarjeta = useMemo(() => (recorrido ? crearUseTarjetaEnVivo({ tablero, guardado, recorrido, activa, rotulo }) : undefined), [tablero, guardado, recorrido, activa, rotulo]);
  const { estudio, ficha, categorias, imagenes, geo, errorDeGeo, listas, enunciados, avisoSinBloque, conAusentes } = d;
  const vivo = useMemo((): CapacidadEnVivo => ({ usar: usarVivo, Componente: EscenarioConVivo, Atajos: AtajosDeSala, activa }), [activa]);
  return useMemo(
    () => (recorrido ? { tablero, recorrido, estudio, ficha, useCargas, useTarjeta, categorias, imagenes, geo, errorDeGeo, listas, enunciados, avisoSinBloque, conAusentes, vivo } : null),
    [tablero, recorrido, estudio, ficha, useCargas, useTarjeta, categorias, imagenes, geo, errorDeGeo, listas, enunciados, avisoSinBloque, conAusentes, vivo],
  );
}
