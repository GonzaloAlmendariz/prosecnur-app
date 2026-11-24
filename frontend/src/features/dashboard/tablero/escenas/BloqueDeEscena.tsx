/**
 * Un bloque en su lugar de la escena: el componente real del tablero, vuelto a dibujar a la caja de
 * su composición con la presentación de lámina (letra mayor, sin controles del tablero). Nunca se
 * amplía como imagen: crece hasta llenar su caja entre la escala mayor de su lugar y la menor legible, y queda
 * centrado (`ajuste.ts`); lo que con la menor no cabe se dice ("y 4 más"), sin cortar una fila.
 *
 * En una escena de varios bloques cada uno lleva su rótulo; en una comparación, el de su lado.
 * Un bloque que la escena no puede comparar lo dice. Lo que no está (bloque borrado, cifras que el
 * tablero publicado no trae) se dice dentro de su caja (C3).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { Maximize2 as Maximize } from "../../../../vendor/lucide-react";
import { modoDeCruce } from "../bloques/Cruce";
import { EstadoVacio } from "../bloques/estados";
import { gruposConCasos } from "../bloques/gruposSinCasos";
import { opcionesDe } from "../bloques/indicador";
import { componenteDe } from "../bloques/registro";
import { formaComparada, type FormaComparada } from "./formaComparada";
import type { CargaDeBloque, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import type { Bloque, Celda } from "../modelo/tipos";
import type { EntradaResuelta } from "./entradas";
import type { CargaDeEscena, OpcionDeEscena } from "./fuente";
import { avisoNoPublicado } from "./fuente";
import type { LugarDeBloque } from "./reparto";

export type BloqueDeEscenaProps = {
  entrada: EntradaResuelta;
  lugar: LugarDeBloque;
  carga: CargaDeEscena;
  contexto: ContextoDeBloque | null;
  /** Rótulo sobre el bloque (varios bloques o comparación). */
  rotulo: string | null;
  /** Nota bajo el rótulo: por qué no se compara. */
  nota: string | null;
  /** Lugar de anotaciones (`a`, `b`): `Anotaciones` mide dentro de él. */
  claveDeAnotacion?: "a" | "b";
  avisoSinBloque: { titulo: string; detalle: string };
  /** Códigos de sus filas en el orden en que se quedan si no caben todas (`ajuste.ts`). */
  prioridad?: readonly string[];
  /** No se ve en esta capa (sigue en la escena siguiente y vuela en la otra). */
  oculto?: boolean;
  /**
   * Responder en vivo: clic, toque, Intro, Espacio, la tecla de menú o Mayús+F10 en una opción del gráfico. La opción
   * la dice el propio bloque al pasar el puntero o el foco por ella (`alResaltar`, el mismo camino que el clic del
   * lector publicado), con su celda.
   */
  alOpcion?: (opcion: OpcionDeEscena) => void;
  /** Responder en vivo: la opción marcada en este gráfico (la del menú abierto, la de la tarjeta o la resaltada). */
  marca?: Resaltado;
  /** Responder en vivo: la respuesta pedida espera las cifras de este gráfico (la señal se ve sobre él). */
  esperando?: boolean;
  /** Presentar en la app: pone este gráfico en foco (con su botón); sin esto, el gráfico no se puede enfocar. */
  alFoco?: () => void;
  /** El gráfico se puede poner en foco, o ya lo está (los gestos lo reconocen por él). */
  enfocable?: boolean;
  /** Nombre del gráfico, para el botón "Foco". */
  nombre?: string;
  /** Forma común de los gráficos comparados de la escena (`formaDeLaEscena`); sin ella, la que cabe en su lugar. */
  formaComun?: FormaComparada | null;
};

const CLASE_DE_FORMA = { cifra: " is-cifra", cifras: " is-tres", burbujas: " is-mapa" } as const;

/** La forma que cabe en su lugar con todas sus opciones y todos sus grupos; `null` si no es un gráfico comparado listo. */
export function formaQueCabe(vista: Bloque | null, carga: CargaDeEscena, lugar: Pick<LugarDeBloque, "h">): FormaComparada | null {
  if (!vista || vista.tipo !== "cruce" || vista.aspecto.modo_cruce !== "agrupadas" || carga.estado !== "listo" || !carga.resultado) return null;
  // Los grupos sin casos no ocupan barras (`gruposSinCasos.ts`): la forma se elige con los que tienen.
  return formaComparada(gruposConCasos(carga.resultado).con.length, opcionesDe(carga.resultado).length, lugar.h);
}

/**
 * Un gráfico comparado (barras agrupadas por opción) en la forma que cabe en su lugar con todas sus opciones y todos
 * sus grupos (`formaComparada.ts`): con muchos grupos, o si las barras no caben, el mapa de calor de opción por grupo.
 * Con `comun`, la forma de toda la escena.
 */
export function vistaComparada(vista: Bloque, carga: CargaDeEscena, lugar: Pick<LugarDeBloque, "h">, comun: FormaComparada | null = null): Bloque {
  const propia = formaQueCabe(vista, carga, lugar);
  if (!propia) return vista;
  const forma = comun ?? propia;
  return forma === "agrupadas" ? vista : { ...vista, aspecto: { ...vista.aspecto, modo_cruce: forma } };
}

/** Solo las partes de las preguntas del tramo de una escala (se eligen, no se calculan). */
function cargaDelTramo(carga: CargaDeBloque, vista: Bloque, original: Bloque): CargaDeBloque {
  if (carga.estado !== "listo" || !carga.resultado || vista.tipo !== "escala" || vista === original) return carga;
  const propias = new Set(vista.consulta?.variables ?? []);
  if (propias.size === (original.consulta?.variables.length ?? 0) || !carga.resultado.partes.length) return carga;
  return { ...carga, resultado: { ...carga.resultado, partes: carga.resultado.partes.filter((p) => propias.has(p.clave)) } };
}

export function BloqueDeEscena({ entrada, lugar, carga, contexto, rotulo, nota, claveDeAnotacion, avisoSinBloque, oculto, prioridad, alOpcion, marca = null, esperando = false, formaComun = null, alFoco, enfocable = alFoco !== undefined, nombre = "" }: BloqueDeEscenaProps) {
  // La opción bajo el puntero o con el foco, con su celda. El clic llega de la marca del gráfico (que tiene su propio foco
  // y responde a Intro y Espacio), así que se escucha en el lugar del bloque y no lo vuelve un control.
  const encima = useRef<{ r: NonNullable<Resaltado>; celda: Celda | null } | null>(null);
  const lugarDelBloque = useRef<HTMLDivElement | null>(null);
  const alOpcionRef = useRef(alOpcion);
  alOpcionRef.current = alOpcion;
  const cargaRef = useRef(carga);
  cargaRef.current = carga;
  const conOpcion = alOpcion !== undefined;
  const idDelBloque = entrada.entrada.bloque;
  const ladoDelBloque = entrada.entrada.lado;
  useEffect(() => {
    const el = lugarDelBloque.current;
    if (!el || !conOpcion) return undefined;
    // Cada opción que se enfoca abre un menú: lo dice a quien navega con el teclado.
    el.querySelectorAll('[data-marca="si"][tabindex]').forEach((m) => m.setAttribute("aria-haspopup", "menu"));
    const alClic = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      const m = t?.closest('[data-marca="si"]');
      if (!m) return;
      // La marca tocada dice su opción (`detalleDelBloque.tsx`, al bajar el puntero): con un toque el puntero ya salió de ella.
      const antes = encima.current;
      encima.current = null;
      m.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: -1 }));
      const r = encima.current ?? antes;
      encima.current = antes;
      if (!r) return;
      const c = cargaRef.current;
      // Un clic que dispara el teclado (Intro, Espacio) no tiene punto: la flecha del menú apunta al centro.
      const punto = e.detail === 0 ? null : { x: e.clientX, y: e.clientY };
      alOpcionRef.current?.({ bloque: idDelBloque, lado: ladoDelBloque, categoria: r.r, celda: r.celda, resultado: c.estado === "listo" ? c.resultado : null, elemento: m, punto });
    };
    // La tecla de menú y Mayús+F10 abren el menú de la opción enfocada, como Intro.
    const alTeclear = (e: KeyboardEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t?.closest('[data-marca="si"]') || !(e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey))) return;
      e.preventDefault();
      t.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    };
    el.addEventListener("click", alClic);
    el.addEventListener("keydown", alTeclear);
    return () => {
      el.removeEventListener("click", alClic);
      el.removeEventListener("keydown", alTeclear);
    };
  });
  const estilo: CSSProperties = { left: `${lugar.x}px`, top: `${lugar.y}px`, width: `${lugar.w}px`, height: `${lugar.h}px` };
  const forma = entrada.comparado ? "" : entrada.entrada.forma ? CLASE_DE_FORMA[entrada.entrada.forma] : "";
  const comun = {
    "data-esc-clave": entrada.clave,
    "data-oculto": oculto ? "" : undefined,
    "data-tenue": lugar.tenue ? "" : undefined,
    "data-principal": lugar.principal ? "" : undefined,
    "data-clave": claveDeAnotacion,
    style: estilo,
  };
  const cabeza = rotulo || nota ? (
    <span className="tb-esc-bloque-cab">
      {rotulo ? <span className="tb-esc-rot">{rotulo}</span> : null}
      {nota ? <span className="tb-esc-nota">{nota}</span> : null}
    </span>
  ) : null;
  const { vista, original } = entrada;
  // En la vista general, un bloque que la escena no lista marca su lugar con su nombre, atenuado.
  if (lugar.tenue) {
    return (
      <div className="tb-esc-bloque tb-lam-slot is-lugar" {...comun}>
        {cabeza}
      </div>
    );
  }
  if (!vista || !original || !contexto || carga.estado === "no_publicado") {
    const aviso = carga.estado === "no_publicado" ? avisoNoPublicado(carga) : avisoSinBloque;
    return (
      <div className="tb-esc-bloque tb-lam-slot is-vacio" {...comun}>
        {cabeza}
        <EstadoVacio titulo={aviso.titulo} detalle={aviso.detalle} />
      </div>
    );
  }
  const dibujo = entrada.comparado ? vistaComparada(vista, carga, lugar, formaComun) : vista;
  const Componente = componenteDe(dibujo.tipo);
  // Un filtro sobre la pregunta del propio bloque no lo parte: el bloque muestra el total y marca esa opción (una
  // dona la destaca y atenúa las demás, como las barras con la opción elegida).
  const preguntas = vista.consulta?.variables ?? [];
  const propio = entrada.filtro.find((f) => preguntas.length === 1 && preguntas[0] === f.variable) ?? null;
  const alResaltar = alOpcion
    ? (r: Resaltado, celda?: Celda) => {
        encima.current = r ? { r, celda: celda ?? null } : null;
      }
    : undefined;
  return (
    <div
      className={`tb-esc-bloque tb-lam-slot is-grafico${forma}${alOpcion ? " is-vivo" : ""}${enfocable ? " is-enfocable" : ""}`}
      {...comun}
      data-alto={lugar.h}
      data-zoom-max={lugar.zoom}
      data-zoom-min={lugar.zoomMin}
      data-zoom-preferido={lugar.zoomPreferido}
      data-prioridad={prioridad?.length ? JSON.stringify(prioridad) : undefined}
      data-forma-comparada={entrada.comparado && dibujo.tipo === "cruce" ? modoDeCruce(dibujo) : undefined}
      data-esperando={esperando ? "" : undefined}
      aria-busy={esperando || undefined}
      ref={lugarDelBloque}
    >
      {alFoco ? (
        <span className="tb-esc-foco-caja">
          <button type="button" className="tb-esc-foco" aria-label={`Foco: ${nombre}`} title="Foco (Z)" onClick={alFoco}>
            <Maximize aria-hidden="true" />
            Foco
          </button>
        </span>
      ) : null}
      {cabeza}
      <div className="tb-lam-bloque" data-tipo={dibujo.tipo} style={{ "--lam-zoom": lugar.zoom } as CSSProperties}>
        <Componente bloque={dibujo} carga={cargaDelTramo(carga, dibujo, original)} contexto={contexto} resaltado={marca ?? (propio ? { variable: propio.variable, codigo: propio.codigo } : null)} alResaltar={alResaltar} />
      </div>
      {esperando ? <span className="tb-esc-espera" aria-hidden="true" /> : null}
    </div>
  );
}
