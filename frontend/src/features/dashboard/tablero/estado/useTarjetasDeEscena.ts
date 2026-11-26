/**
 * La tarjeta de diferencias guardada en una escena, en la app (contrato E3, 21.5): la pide al motor con la misma
 * consulta que la tarjeta en vivo (`POST /api/dashboard/tablero/diferencias`), la proyecta con `tarjetaDibujable` y la
 * guarda en caché. La rejilla, Armar, Leer, la impresión y Presentar piden lo mismo una sola vez.
 *
 * - El motor toma del bloque la base y los filtros fijos, y los lee del documento guardado: mientras el gráfico de la
 *   tarjeta no esté guardado tal como se ve, la tarjeta espera (el tablero se guarda solo); si el guardado falló, lo dice.
 * - La clave lleva lo que decide la cifra: la firma del documento guardado, el bloque, la comparación y el corte. Editar
 *   el titular de una escena no vuelve a pedirla; cambiar el bloque o su página, sí.
 * - La caché se vacía con los mismos avisos que las cifras de los bloques (`olvidarResultados`) y al salir del módulo
 *   (la regla de diferencias se cambia en Gráficos).
 *
 * Vive en `estado/`: el visor publicado no lo carga.
 */

import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { apiTableroDiferencias } from "../../../../api/dashboardTableroDiferencias";
import type { UsarTarjetaDeEscena } from "../escenas/fuente";
import { baseDeBloque, baseDePagina, rotuloPropioDelFiltro } from "../modelo/bases";
import { preguntasEnVivo, type ContextoEnVivo, type PreguntaEnVivo } from "../modelo/consultasEnVivo";
import { graficoTraidoDeDiseno } from "./graficoTraido";
import { tarjetaDibujable, type CargaDeTarjeta, type TarjetaDibujable, type TarjetaParaDibujar } from "../modelo/tarjetaDeDiferencias";
import { fichasDeLaEscena, opcionDeLaEscena, pedidoDeLaEscena, type NombresDeLaTarjeta, type PedidoDeTarjeta } from "../modelo/tarjetaGuardada";
import type { Escena, Recorrido, Tablero } from "../modelo/tipos";
import { causaDelGrupo, gruposDeComparar, variablesDelCorte } from "../vista/opcion/modeloDelMenu";
import { causaDeLaTarjeta, registrarAnomalias, type PedirDiferencias } from "./useDiferencias";
import { firmaDeCalculo } from "./claveDeCifras";
import { epocaDeResultados } from "./useResultados";
import { useTableroStore } from "./useTableroStore";

/** Lo que dice la tarjeta de un gráfico que el tablero no pudo guardar. */
export const CAUSA_SIN_GUARDAR = "El tablero no se pudo guardar: la tarjeta se calcula con el gráfico guardado.";

// --- Caché ------------------------------------------------------------------------------------------

type Entrada = { estado: "cargando" } | { estado: "listo"; tarjeta: TarjetaDibujable } | { estado: "error"; error: unknown };

const CACHE = new Map<string, Entrada>();
const TOPE = 120;
const atentos = new Set<() => void>();
const avisar = () => {
  for (const f of [...atentos]) f();
};
const suscribir = (f: () => void) => {
  atentos.add(f);
  return () => {
    atentos.delete(f);
  };
};

function poner(clave: string, e: Entrada): void {
  CACHE.delete(clave);
  CACHE.set(clave, e);
  while (CACHE.size > TOPE) {
    const vieja = CACHE.keys().next().value;
    if (vieja === undefined) break;
    CACHE.delete(vieja);
  }
  avisar();
}

/** Al salir del módulo: la regla de diferencias puede ser otra al volver. */
export function olvidarTarjetas(): void {
  CACHE.clear();
  avisar();
}

const DESARROLLO = typeof import.meta !== "undefined" && import.meta.env?.DEV === true;

function pedirUnaVez(clave: string, pedido: PedidoDeTarjeta, pedir: PedirDiferencias): void {
  const e = CACHE.get(clave);
  if (e && e.estado !== "error") return;
  const enCamino: Entrada = { estado: "cargando" };
  poner(clave, enCamino);
  // Una respuesta que llega después de olvidar la caché no se guarda: su lugar ya no es el que la pidió.
  const vigente = () => CACHE.get(clave) === enCamino;
  pedir(pedido, {}).then(
    (r) => {
      if (!vigente()) return;
      registrarAnomalias(r, DESARROLLO);
      poner(clave, { estado: "listo", tarjeta: tarjetaDibujable(r) });
    },
    (error: unknown) => {
      if (vigente()) poner(clave, { estado: "error", error });
    },
  );
}

// --- Qué se pide ------------------------------------------------------------------------------------

type Documento = Pick<Tablero, "paginas" | "recorridos" | "bases">;

/** Lo que el motor toma del bloque: su consulta, su base y el filtro de su página; `null` si no está en el documento. */
function loDelBloque(t: Documento & Tablero, id: string, activa: string | null): string | null {
  for (const p of t.paginas) {
    const b = p.bloques.find((x) => x.id === id);
    if (b) return JSON.stringify([b.consulta, baseDeBloque(t, p, b, activa) ?? baseDePagina(t, p, activa), p.filtro]);
  }
  for (const r of t.recorridos) {
    const g = r.graficos.find((x) => x.id === id);
    if (g) return JSON.stringify([g.consulta]);
  }
  return null;
}

/** La clave de la tarjeta, o `null` si el gráfico todavía no está guardado tal como se ve. */
export function claveDeLaTarjeta(pedido: PedidoDeTarjeta, tablero: Tablero, guardado: Tablero | null, activa: string | null): string | null {
  const delGuardado = guardado ? loDelBloque(guardado, pedido.bloque, activa) : null;
  if (delGuardado === null || delGuardado !== loDelBloque(tablero, pedido.bloque, activa)) return null;
  return JSON.stringify([
    epocaDeResultados(),
    firmaDeCalculo(guardado),
    delGuardado,
    pedido.bloque,
    pedido.variable,
    pedido.codigo,
    pedido.por,
    pedido.otra,
    pedido.corte.map((f) => `${f.variable}=${f.codigo}`),
  ]);
}

/** La tarjeta en vivo ya calculada pasa a ser la de la escena guardada: no se vuelve a pedir lo mismo. */
export function sembrarTarjeta(clave: string | null, tarjeta: TarjetaDibujable | null): void {
  if (clave && tarjeta && !CACHE.has(clave)) poner(clave, { estado: "listo", tarjeta });
}

// --- Hook -------------------------------------------------------------------------------------------

export type ContextoDeTarjetas = {
  tablero: Tablero;
  guardado: Tablero | null;
  recorrido: Recorrido;
  activa: string | null;
  rotulo: (variable: string) => string;
  pedir?: PedirDiferencias;
};

const SIN_VARIABLES: never[] = [];
const CARGANDO: CargaDeTarjeta = { estado: "cargando" };

export function crearUseTarjetaEnVivo(c: ContextoDeTarjetas): UsarTarjetaDeEscena {
  const { tablero, guardado, recorrido, activa, rotulo, pedir = apiTableroDiferencias } = c;
  return function useTarjetaDeLaEscena(escena: Escena): TarjetaParaDibujar | null {
    const variables = useTableroStore((s) => s.fuente?.variables) ?? SIN_VARIABLES;
    const falloAlGuardar = useTableroStore((s) => s.estadoDeGuardado === "error" || s.estadoDeGuardado === "conflicto");
    const pedido = useMemo(() => pedidoDeLaEscena(escena), [escena]);
    // La época entra por la clave: al vaciarse las cifras, la tarjeta se vuelve a pedir.
    const leer = useCallback(() => (pedido ? claveDeLaTarjeta(pedido, tablero, guardado, activa) : null), [pedido, tablero, guardado, activa]);
    const clave = useSyncExternalStore(suscribir, leer, leer);
    const leerEntrada = useCallback(() => (clave ? CACHE.get(clave) : undefined), [clave]);
    const entrada = useSyncExternalStore(suscribir, leerEntrada, leerEntrada);
    useEffect(() => {
      if (clave && pedido) pedirUnaVez(clave, pedido, pedir);
    }, [clave, pedido, pedir]);

    // Mientras llega la misma comparación con otro filtro (puesto en vivo), se queda la anterior, atenuada.
    const comparacion = pedido ? JSON.stringify([pedido.bloque, escena.estado.diferencias?.lado ?? null, pedido.variable, pedido.codigo, pedido.por, pedido.otra]) : null;
    const anterior = useRef<{ comparacion: string; tarjeta: TarjetaDibujable } | null>(null);
    const tarjetaDeAhora = entrada?.estado === "listo" ? entrada.tarjeta : null;
    const tarjeta = tarjetaDeAhora ?? (entrada?.estado !== "error" && anterior.current && anterior.current.comparacion === comparacion ? anterior.current.tarjeta : null);
    useEffect(() => {
      if (tarjetaDeAhora && comparacion) anterior.current = { comparacion, tarjeta: tarjetaDeAhora };
    }, [tarjetaDeAhora, comparacion]);

    return useMemo(() => {
      const d = escena.estado.diferencias;
      if (!pedido || !d) return null;
      const preguntas = new Map<string, PreguntaEnVivo>(preguntasEnVivo(variables, (v) => rotuloPropioDelFiltro(tablero, v, activa) ?? "").map((p) => [p.variable, p]));
      const ctx: ContextoEnVivo = { tablero, recorrido, activa, preguntas, nombreDe: () => "", traer: graficoTraidoDeDiseno };
      const corte = variablesDelCorte(ctx, { escena, recorrido }, d.bloque, d.lado);
      const nombres: NombresDeLaTarjeta = {
        pregunta: (v) => preguntas.get(v)?.nombre ?? rotulo(v),
        opcion: (v, codigo) => preguntas.get(v)?.opciones.find((o) => o.codigo === codigo)?.etiqueta ?? null,
        grupos: (propia) => gruposDeComparar(ctx, propia, null),
        opciones: (v) => preguntas.get(v)?.opciones ?? [],
        causa: (por) => causaDelGrupo(corte, d.variable, por),
      };
      const carga: CargaDeTarjeta =
        clave === null ? (falloAlGuardar ? { estado: "error", causa: CAUSA_SIN_GUARDAR } : CARGANDO) : entrada?.estado === "listo" ? { estado: "listo" } : entrada?.estado === "error" ? { estado: "error", causa: causaDeLaTarjeta(entrada.error, rotulo) } : CARGANDO;
      return { tarjeta, carga, fichas: fichasDeLaEscena(d, nombres, tarjeta), opcion: opcionDeLaEscena(d, nombres, tarjeta) };
    }, [escena, pedido, variables, clave, entrada, tarjeta, falloAlGuardar, tablero, recorrido, activa, rotulo]);
  };
}
