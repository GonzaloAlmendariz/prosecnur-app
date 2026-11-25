/**
 * La esfera sobre un gráfico en foco o en dos gráficos, en la app (prototipo aprobado, `acciones.js`, `abrirEsfera`): la
 * abre un toque en un vacío del gráfico o Intro, arma sus herramientas con lo que el foco sabe hacer
 * (`accionesDeLaEsfera.ts`), la coloca en la sala (`lugarEnLaSala.ts`) y la cierra.
 *
 * Para "Ver como" y "Resaltar el mayor" escucha a la fuente sin cambiarla: lo que cada gráfico comparado dice de sí
 * (`formas.informar`) y las cifras que el escenario ya pidió (`useCargas`, la misma caché, sin pedir nada nuevo).
 *
 * Recuerda la última herramienta usada mientras dura la presentación y la ofrece primera.
 */

import { useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { resolverEscena } from "../../escenas/entradas";
import type { FormaDeComparar } from "../../escenas/formaComparada";
import { opcionesDeLaFuente, type CargaDeEscena, type ControlDelVivo, type FuenteDeEscenas, type UsarCargasDeEscena } from "../../escenas/fuente";
import { Miniatura } from "../fichas/FichasDeComparado";
import type { OfertaDeForma } from "../fichas/modeloDeForma";
import { SEGUNDO_TOQUE_MS } from "../gestos";
import { accionesDeLaEsfera, CAUSA_CIFRAS_EN_CAMINO, CAUSA_SIN_MAYOR, CAUSA_UNA_RESPUESTA, mayorDelResultado, opcionesDelResultado, type MayorDelGrafico } from "./accionesDeLaEsfera";
import { cajaDeLaSala, cajaDelGrafico, lugarDe, obstaculosDeLaSala } from "./lugarEnLaSala";
import { MenuDeEsfera } from "./MenuDeEsfera";
import { despejado } from "./posicionDeLaEsfera";
import type { AccionDeEsfera, AperturaDeEsfera, MotivoDeCierre } from "./tiposDeLaEsfera";

export const TITULO_DE_LA_ESFERA = "Herramientas del gráfico";

/** Medidas que dicen opciones de una pregunta (las que tienen una mayor). */
const CON_OPCIONES = new Set(["frecuencia", "multiple"]);

type Abierta = { apertura: AperturaDeEsfera; acciones: readonly AccionDeEsfera[]; origen: Element | null; desde: number };

export type EsferaDelFoco = {
  /** La fuente que se le da al escenario: la misma, escuchada. */
  fuente: FuenteDeEscenas;
  abierta: () => boolean;
  /** Se abrió hace menos que un doble toque: otro toque fuera de ella es el segundo de un doble toque. */
  recienAbierta: () => boolean;
  /** Abre sobre el gráfico `clave` en `punto` (con el teclado, `null`: el sitio más despejado). `false` si no pudo. */
  abrir: (clave: string | null, punto: { x: number; y: number } | null, origen: Element | null) => boolean;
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
}: {
  control: MutableRefObject<ControlDelVivo>;
  fuente: FuenteDeEscenas;
  sala: HTMLElement | null;
  indice: number;
  movimientoReducido: boolean;
  guardar: () => void;
  /** Cierra lo demás que esté abierto (el menú de una opción, la lista de una ficha). */
  antesDeAbrir: () => void;
}): EsferaDelFoco {
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const abiertaRef = useRef(abierta);
  abiertaRef.current = abierta;
  const ultima = useRef<string | null>(null);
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

  const mayorDe = (k: ControlDelVivo, clave: string): MayorDelGrafico => {
    const viva = k.escenas[Math.max(0, Math.min(k.escenas.length - 1, indice))];
    if (!viva) return { causa: CAUSA_SIN_MAYOR };
    const e = resolverEscena(k.fuente.tablero, k.fuente.recorrido, viva, opcionesDeLaFuente(k.fuente)).entradas.find((x) => x.clave === clave);
    if (!e) return { causa: CAUSA_SIN_MAYOR };
    const lugar = e.comparado ? (e.total ?? null) : e.carga;
    if (!lugar) return { causa: CAUSA_SIN_MAYOR };
    const carga = cargas.current.get(lugar.grupo)?.[lugar.bloque];
    if (!carga || carga.estado === "cargando" || (carga.estado === "listo" && carga.esperando)) return { causa: CAUSA_CIFRAS_EN_CAMINO };
    if (carga.estado !== "listo" || !carga.resultado || !CON_OPCIONES.has(carga.resultado.medida)) return { causa: CAUSA_SIN_MAYOR };
    if (opcionesDelResultado(carga.resultado) < 2) return { causa: CAUSA_UNA_RESPUESTA };
    const m = mayorDelResultado(carga.resultado);
    const variable = carga.resultado.variables[0];
    if (!m || m.codigo === null || !variable) return { causa: CAUSA_SIN_MAYOR };
    return { resaltada: { bloque: e.entrada.bloque, variable, codigo: m.codigo }, etiqueta: m.etiqueta };
  };

  const abrir: EsferaDelFoco["abrir"] = (claveTocada, punto, origen) => {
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
    const acciones = accionesDeLaEsfera({
      nivel: x.nivel,
      fichas: x.fichas,
      hacer: (h) => control.current.exploracion.hacer(h),
      forma: oferta && formas && clave ? { oferta, eleccion: e && e.variable === oferta.variable ? e : null, elegir: (el) => formas.elegir(clave, el) } : null,
      mayor: clave ? mayorDe(k, clave) : { causa: CAUSA_SIN_MAYOR },
      unSolo: x.nivel === "dos" && clave ? () => control.current.exploracion.enfocar(clave) : null,
      escenaCompleta: () => control.current.exploracion.escenaCompleta(),
      guardar: { hacer: () => guardarRef.current(), causa: k.causaSinGuardar },
      lugarDe: (l) => lugarDe(sala, clave, l),
      ultima: ultima.current,
    });
    setAbierta({
      apertura: { x: p.x, y: p.y, caja, obstaculos, titulo: TITULO_DE_LA_ESFERA, tactil: sala.hasAttribute("data-tactil") },
      acciones,
      origen,
      desde: performance.now(),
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
            alUsar={(id) => {
              ultima.current = id;
            }}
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
