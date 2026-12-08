/**
 * La esfera sobre un gráfico en foco o en dos gráficos, en la app (prototipo aprobado, `acciones.js`, `abrirEsfera`): la
 * abre un toque en un vacío del gráfico o Intro, arma sus herramientas con lo que el foco sabe hacer
 * (`accionesDeLaEsfera.ts`), la coloca en la sala (`lugarEnLaSala.ts`) y la cierra.
 *
 * Para "Ver como", "Reparto" y "Resaltar el mayor" escucha a la fuente sin cambiarla: lo que cada gráfico comparado dice
 * de sí (`formas.informar`) y las cifras que el escenario ya pidió (`useCargas`, la misma caché, sin pedir nada nuevo).
 * "Ordenar" pregunta a `escenas/ordenEnVivo.ts` con las preguntas de la sala (una lista ordinal no se ordena).
 * "Diferencias" abre la tarjeta de la opción mayor (o de la resaltada) como el menú de una opción; en el tablero
 * publicado se apaga con su causa: la tarjeta de otra opción pediría cifras que no viajan.
 *
 * Las herramientas van en cinco grupos fijos (`accionesDeLaEsfera.ts`). Los grupos de una comparación se marcan uno tras
 * otro con la esfera abierta: cada vez que la elección cambia, el menú vuelve a leer lo marcado (`version`).
 */

import { useCallback, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { resolverEscena, type EntradaResuelta } from "../../escenas/entradas";
import type { FormaDeComparar } from "../../escenas/formaComparada";
import { opcionesDeLaFuente, type CargaDeEscena, type ControlDelVivo, type FuenteDeEscenas, type UsarCargasDeEscena } from "../../escenas/fuente";
import { motivoSinOrdenarEnLaEscena } from "../../escenas/ordenEnVivo";
import type { PreguntaEnVivo } from "../../modelo/consultasEnVivo";
import { POR_EL_TOTAL } from "../../modelo/tarjetaDeDiferencias";
import type { Resultado } from "../../modelo/tipos";
import { Miniatura } from "../fichas/FichasDeComparado";
import { condicionesDeLasFichas } from "../fichas/modeloDeFichas";
import type { OfertaDeForma } from "../fichas/modeloDeForma";
import { motivoDelReparto } from "../fichas/repartoDeLaSala";
import { SEGUNDO_TOQUE_MS } from "../gestos";
import { accionesDeLaEsfera, CAUSA_CIFRAS_EN_CAMINO, CAUSA_SIN_MAYOR, mayorDelGrafico, type DiferenciasDeLaEsfera, type MayorDelGrafico, type RepartoDeLaEsfera } from "./accionesDeLaEsfera";
import { apartarLeyendas } from "./leyendaAUnLado";
import { cajaDeLaSala, cajaDelGrafico, lugarDe, obstaculosDeLaSala } from "./lugarEnLaSala";
import { MenuDeEsfera } from "./MenuDeEsfera";
import { despejado, type Caja } from "./posicionDeLaEsfera";
import type { AccionDeEsfera, AperturaDeEsfera, MotivoDeCierre } from "./tiposDeLaEsfera";

export const TITULO_DE_LA_ESFERA = "Herramientas del gráfico";
export const CAUSA_DIFERENCIAS_PUBLICADO = "Las diferencias de una opción no vienen en el tablero publicado.";
export const CAUSA_DIFERENCIAS_GUARDADA = "La tarjeta de diferencias de la escena ya está a la vista.";
export const CAUSA_DIFERENCIAS_EN_DOS = "Con dos gráficos no cabe la tarjeta.";

type Abierta = { apertura: AperturaDeEsfera; acciones: readonly AccionDeEsfera[]; origen: Element | null; desde: number; clave: string | null };

export type EsferaDelFoco = {
  /** La fuente que se le da al escenario: la misma, escuchada. */
  fuente: FuenteDeEscenas;
  abierta: () => boolean;
  /** Se abrió hace menos que un doble toque: otro toque fuera de ella es el segundo de un doble toque. */
  recienAbierta: () => boolean;
  /**
   * Abre sobre el gráfico `clave` en `punto` (con el teclado, `null`: el sitio más despejado). `false` si no pudo.
   * `nivel`: la herramienta de primer nivel cuyo segundo nivel se abre de entrada ("comparar", con la tecla C).
   */
  abrir: (clave: string | null, punto: { x: number; y: number } | null, origen: Element | null, nivel?: string) => boolean;
  /** La cierra sin movimiento (otra escena, otro tamaño de ventana). */
  cerrar: () => void;
  nodo: ReactNode;
};

export function useEsferaDelFoco({
  control,
  fuente,
  sala,
  indice,
  movimientoReducido,
  guardar,
  antesDeAbrir,
  preguntas = null,
  conDiferencias = false,
}: {
  control: MutableRefObject<ControlDelVivo>;
  fuente: FuenteDeEscenas;
  sala: HTMLElement | null;
  indice: number;
  movimientoReducido: boolean;
  /** Guardar como escena, con su nombre; `null` en el tablero publicado, que no guarda. */
  guardar: { rotulo: string; hacer: () => void } | null;
  /** Cierra lo demás que esté abierto (el menú de una opción, la lista de una ficha). */
  antesDeAbrir: () => void;
  /** Las preguntas de la sala: con ellas "Ordenar" sabe si una lista es ordinal. */
  preguntas?: ReadonlyMap<string, PreguntaEnVivo> | null;
  /** La sala abre la tarjeta de diferencias de una opción (la app; el tablero publicado, no). */
  conDiferencias?: boolean;
}): EsferaDelFoco {
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const abiertaRef = useRef(abierta);
  abiertaRef.current = abierta;
  const ofertas = useRef(new Map<string, OfertaDeForma>());
  const cargas = useRef(new Map<string, Readonly<Record<string, CargaDeEscena>>>());
  const guardarRef = useRef(guardar);
  guardarRef.current = guardar;

  // La fuente escuchada: lo que dice cada gráfico comparado y las cifras que ya llegaron.
  const oida = useMemo((): FuenteDeEscenas => {
    const usar = fuente.useCargas;
    const useCargas: UsarCargasDeEscena = (grupos) => {
      const r = usar(grupos);
      for (const [g, porBloque] of Object.entries(r.porGrupo)) cargas.current.set(g, porBloque);
      return r;
    };
    const formas = fuente.formas;
    return {
      ...fuente,
      useCargas,
      ...(formas
        ? {
            formas: {
              ...formas,
              informar: (clave: string, oferta: OfertaDeForma | null) => {
                formas.informar?.(clave, oferta);
                if (oferta) ofertas.current.set(clave, oferta);
                else ofertas.current.delete(clave);
              },
            },
          }
        : {}),
    };
  }, [fuente]);

  /** La entrada resuelta del gráfico `clave` en la escena que se ve. */
  const entradaDe = (k: ControlDelVivo, clave: string): EntradaResuelta | null => {
    const viva = k.escenas[Math.max(0, Math.min(k.escenas.length - 1, indice))];
    if (!viva) return null;
    return resolverEscena(k.fuente.tablero, k.fuente.recorrido, viva, opcionesDeLaFuente(k.fuente)).entradas.find((x) => x.clave === clave) ?? null;
  };

  /** El resultado del gráfico (comparado, el de su total) ya llegado, o la causa de que no esté. */
  const resultadoDe = (e: EntradaResuelta): Resultado | { causa: string } => {
    const lugar = e.comparado ? (e.total ?? null) : e.carga;
    if (!lugar) return { causa: CAUSA_SIN_MAYOR };
    const carga = cargas.current.get(lugar.grupo)?.[lugar.bloque];
    if (!carga || carga.estado === "cargando" || (carga.estado === "listo" && carga.esperando)) return { causa: CAUSA_CIFRAS_EN_CAMINO };
    if (carga.estado !== "listo" || !carga.resultado) return { causa: CAUSA_SIN_MAYOR };
    return carga.resultado;
  };

  // La regla de la cifra de la app (`mayorDelGrafico`), sobre lo que el gráfico ya tiene: nada se pide ni se calcula.
  const mayorDe = (k: ControlDelVivo, e: EntradaResuelta | null): MayorDelGrafico => {
    if (!e) return { causa: CAUSA_SIN_MAYOR };
    const r = resultadoDe(e);
    if ("causa" in r) return r;
    const bloque = e.comparado ? e.original : (e.vista ?? e.original);
    return mayorDelGrafico(r, bloque, e.entrada.bloque, { minimo: k.fuente.tablero.minimo_casos, listas: k.fuente.listas }, e.comparado);
  };

  // La tarjeta de diferencias de la opción resaltada o de la mayor, como la abre el menú de una opción (con el total).
  const diferenciasDe = (k: ControlDelVivo, e: EntradaResuelta | null, mayor: MayorDelGrafico, slot: Element | null): DiferenciasDeLaEsfera => {
    if (k.opcionDeLaTarjeta !== null) return { abierta: true, causa: null, hacer: () => control.current.cerrarTarjeta() };
    if (!conDiferencias) return { abierta: false, causa: k.escenas[indice]?.estado.diferencias ? CAUSA_DIFERENCIAS_GUARDADA : CAUSA_DIFERENCIAS_PUBLICADO, hacer: null };
    if (k.exploracion.nivel === "dos") return { abierta: false, causa: CAUSA_DIFERENCIAS_EN_DOS, hacer: null };
    if (!e || !slot) return { abierta: false, causa: CAUSA_SIN_MAYOR, hacer: null };
    const resaltada = condicionesDeLasFichas(k.exploracion.fichas)?.resaltada ?? null;
    const opcion = resaltada && resaltada.bloque === e.entrada.bloque ? resaltada : "causa" in mayor ? null : mayor.resaltada;
    if (!opcion) return { abierta: false, causa: "causa" in mayor ? mayor.causa : CAUSA_SIN_MAYOR, hacer: null };
    const r = resultadoDe(e);
    if ("causa" in r) return { abierta: false, causa: r.causa, hacer: null };
    const celda = r.celdas.find((x) => x.codigo === opcion.codigo && x.segmento_codigo === null) ?? null;
    const marca = slot.querySelector(`[data-ancla="${opcion.codigo.replace(/["\\]/g, "\\$&")}"]`) ?? slot;
    return {
      abierta: false,
      causa: null,
      hacer: () => {
        const c = control.current;
        c.alOpcion({ bloque: e.entrada.bloque, lado: e.entrada.lado, categoria: { variable: opcion.variable, codigo: opcion.codigo }, celda, resultado: r, elemento: marca, punto: null });
        c.elegirDelMenu({ tipo: "tarjeta", por: POR_EL_TOTAL, otra: null });
      },
    };
  };

  /** La elección de forma y grupos del gráfico `clave` en este momento, si es de la pregunta con que se compara. */
  const eleccionDe = (clave: string, variable: string) => {
    const x = control.current.fuente.formas?.elecciones[clave];
    return x && x.variable === variable ? x : null;
  };

  const abrir: EsferaDelFoco["abrir"] = (claveTocada, punto, origen, nivel) => {
    const k = control.current;
    const x = k.exploracion;
    if (!sala || !x.foco || (x.nivel !== "foco" && x.nivel !== "dos")) return false;
    const clave = claveTocada && x.foco.claves.includes(claveTocada) ? claveTocada : (x.foco.claves[0] ?? null);
    const caja = cajaDeLaSala(sala);
    if (!caja) return false;
    const obstaculos = obstaculosDeLaSala(sala);
    const capa = sala.querySelector(".tb-pres-lamina.is-escena .tb-esc-capa:not(.is-saliendo)");
    const slot = clave ? capa?.querySelector(`[data-esc-clave="${clave.replace(/["\\]/g, "\\$&")}"]`) : null;
    const zona = cajaDelGrafico(slot ?? null);
    const p = punto ?? (zona ? despejado(zona, obstaculos, 60) : null);
    if (!p) return false;
    antesDeAbrir();
    const oferta = clave ? ofertas.current.get(clave) : undefined;
    const formas = k.fuente.formas;
    const e = clave && formas ? formas.elecciones[clave] : undefined;
    const entrada = clave ? entradaDe(k, clave) : null;
    const mayor = mayorDe(k, entrada);
    const viva = k.escenas[Math.max(0, Math.min(k.escenas.length - 1, indice))];
    const condiciones = condicionesDeLasFichas(x.fichas);
    const reparto: RepartoDeLaEsfera | null = oferta && condiciones
      ? {
          pedido: condiciones.reparto ?? null,
          motivo: motivoDelReparto(oferta),
          elegir: (r) => {
            const c = condicionesDeLasFichas(control.current.exploracion.fichas);
            if (c) control.current.exploracion.hacer({ tipo: "estado", estado: { ...c, reparto: r } });
          },
        }
      : null;
    const acciones = accionesDeLaEsfera({
      nivel: x.nivel,
      fichas: x.fichas,
      hacer: (h) => control.current.exploracion.hacer(h),
      forma:
        oferta && formas && clave
          ? {
              oferta,
              eleccion: e && e.variable === oferta.variable ? e : null,
              elegir: (el) => control.current.fuente.formas?.elegir(clave, el),
              ahora: () => eleccionDe(clave, oferta.variable),
              ...(formas.causaDe ? { causaDe: (el) => control.current.fuente.formas?.causaDe?.(clave, el) ?? null } : {}),
            }
          : null,
      mayor,
      clave,
      comparaLaEscena: k.escenas[Math.max(0, Math.min(k.escenas.length - 1, indice))]?.estado.comparar ?? null,
      causaSinOrdenar: entrada && viva ? motivoSinOrdenarEnLaEscena({ tablero: k.fuente.tablero, ...(preguntas ? { preguntas } : {}) }, { recorrido: k.fuente.recorrido }, entrada.entrada.bloque) : CAUSA_SIN_MAYOR,
      reparto,
      diferencias: diferenciasDe(k, entrada, mayor, slot ?? null),
      unSolo: x.nivel === "dos" && clave ? () => control.current.exploracion.enfocar(clave) : null,
      escenaCompleta: () => control.current.exploracion.escenaCompleta(),
      guardar: guardarRef.current ? { rotulo: guardarRef.current.rotulo, hacer: () => guardarRef.current?.hacer(), causa: k.causaSinGuardar } : null,
      lugarDe: (l) => lugarDe(sala, clave, l),
    });
    setAbierta({
      apertura: { x: p.x, y: p.y, caja, obstaculos, titulo: TITULO_DE_LA_ESFERA, tactil: sala.hasAttribute("data-tactil"), teclado: punto === null, ...(nivel ? { nivel } : {}) },
      acciones,
      origen,
      desde: performance.now(),
      clave,
    });
    return true;
  };

  const alCerrar = (motivo: MotivoDeCierre) => {
    const a = abiertaRef.current;
    setAbierta(null);
    // El segundo toque de un doble toque cae en la esfera recién abierta: es la escena completa, como antes.
    if (motivo === "esfera" && a && performance.now() - a.desde < SEGUNDO_TOQUE_MS) {
      control.current.exploracion.escenaCompleta();
      return;
    }
    const o = a?.origen;
    if ((motivo === "esc" || motivo === "esfera") && (o instanceof HTMLElement || o instanceof SVGElement) && o.isConnected) o.focus({ preventScroll: true });
  };

  // Mientras la lista está abierta, la leyenda que su panel tapa se corre a un lado; al cerrarse, vuelve (opción c).
  const devolverLeyendas = useRef<(() => void) | null>(null);
  const alPanel = useCallback(
    (panel: Caja | null) => {
      devolverLeyendas.current?.();
      devolverLeyendas.current = panel && sala ? apartarLeyendas(sala, panel) : null;
    },
    [sala],
  );

  // Lo marcado en la esfera abierta: la forma y los grupos elegidos para su gráfico en este momento.
  const elegida = abierta?.clave ? control.current.fuente.formas?.elecciones[abierta.clave] : undefined;
  const version = elegida ? `${elegida.variable}|${elegida.forma ?? ""}|${elegida.grupos?.join(",") ?? ""}` : "";

  const nodo =
    abierta && sala
      ? createPortal(
          <MenuDeEsfera
            key={abierta.desde}
            apertura={abierta.apertura}
            acciones={abierta.acciones}
            movimientoReducido={movimientoReducido}
            alCerrar={alCerrar}
            miniatura={(m) => <Miniatura forma={m as FormaDeComparar} />}
            version={version}
            alPanel={alPanel}
          />,
          sala,
        )
      : null;

  return {
    fuente: oida,
    abierta: () => abiertaRef.current !== null,
    recienAbierta: () => abiertaRef.current !== null && performance.now() - abiertaRef.current.desde < SEGUNDO_TOQUE_MS,
    abrir,
    cerrar: () => setAbierta(null),
    nodo,
  };
}
