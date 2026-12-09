/**
 * Un bloque en el lienzo de Diseño: el bloque publicado (`bloques/registro`) dentro
 * de una celda que se selecciona, se arrastra y se redimensiona (prototipo,
 * `#tb-panel-pagina > .tb-bloque`).
 *
 * - La celda es el control: un botón de alternar (`aria-pressed` = seleccionado) con
 *   la descripción de dnd-kit para moverlo con el teclado. El contenido del bloque
 *   queda inerte: en el editor no se lee ni se pulsa, se mueve.
 * - Clic selecciona; Mayús o Cmd o Ctrl con clic suma o quita. Doble clic o Enter
 *   editan el título; clic derecho, la tecla de menú o Mayús F10 abren el menú.
 * - Con un solo bloque seleccionado aparecen sus ocho asas.
 * - La medida de un gesto y el aviso de un bloque guardado fuera de su límite no van
 *   dentro de la celda: los dibuja el lienzo en su capa de pantalla, a la letra de la
 *   interfaz y sin tapar el contenido (`zoom/CapaDePantalla.tsx`). La celda los nombra
 *   con `aria-describedby` y se marca con `data-fuera-de-limite`.
 * - Si alguna escena lo muestra, lleva su marca de escenas (`EscenasDelBloque`), vecina de la celda en la rejilla. Al
 *   cambiar su tipo o su pregunta, Diseño avisa en cuántas escenas se ve el cambio (`guion/useAvisoDeBloqueCitado`).
 * - Al llegar desde "Ver en la página" (Armar) se lleva a la vista dentro del lienzo y late una vez.
 * - Mientras llegan las cifras de otra pregunta, la celda sigue con el dibujo anterior, atenuado y sin esqueleto, y con
 *   su marco (la reserva del aviso de límite es la de ese dibujo); al llegar, ese dibujo se transforma en el nuevo
 *   (`galeria/continuidadDeTipo.ts`, `transformarAlLlegar`), también si un límite lo dibuja con otro tipo (una dona de 6
 *   opciones pasa a barras).
 * - Mientras se vuelven a calcular las cifras del mismo dibujo, la celda se atenúa igual (`data-recalculando`).
 */

import { useDraggable } from "@dnd-kit/core";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent as EventoDeTeclado, type MouseEvent as EventoDeRaton } from "react";

import { conModificador } from "../../../../lib/teclado";
import { componenteDe } from "../bloques/registro";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { ASAS, type Asa } from "../modelo/operaciones";
import { mismoBloque, mismoDibujo } from "../modelo/estables";
import type { Bloque } from "../modelo/tipos";
import type { Marca } from "../escenas/partir";
import { EscenasDelBloque } from "./EscenasDelBloque";
import { marcasDeLaCelda, transformarAlLlegar } from "./galeria/continuidadDeTipo";
import { desplazamientoParaCentrar, tomarLlegada, useLlegadaAlBloque } from "./guion/llegadaAlBloque";
import { useAvisoDeBloqueCitado } from "./guion/useAvisoDeBloqueCitado";
import type { PropsDeAsa } from "./useRedimensionar";

export type BloqueEditableProps = {
  bloque: Bloque;
  carga: CargaDeBloque;
  contexto: ContextoDeBloque;
  /** Título que ve el analista (para el nombre accesible y los avisos). */
  titulo: string;
  seleccionado: boolean;
  /** Único seleccionado: muestra las asas. */
  conAsas: boolean;
  /** Es el bloque que se arrastra: queda como hueco atenuado donde caería. */
  origen: boolean;
  /** Se mueve con el que se arrastra (selección múltiple). */
  enGrupo: boolean;
  /** Se está redimensionando: el lienzo dibuja su medida debajo. */
  redimensionando: boolean;
  /** Id del aviso de límite que describe al bloque (E31), si está guardado fuera de su límite. */
  descritoPor?: string;
  /** Está guardado fuera de su límite, diga o no una frase. */
  fueraDeLimite?: boolean;
  /** Su título se está escribiendo en sitio: el título dibujado se oculta bajo el campo. */
  editandoTitulo: boolean;
  registrar: (id: string, el: HTMLElement | null) => void;
  /** Estable entre renders del lienzo: resuelve el gesto al usarse. */
  propsDeAsa: (id: string, asa: Asa) => PropsDeAsa;
  alSeleccionar: (id: string, sumar: boolean) => void;
  alEnfocar: (id: string) => void;
  alMenu: (id: string, lugar: { x: number; y: number } | DOMRect) => void;
  alEditarTitulo: (id: string) => void;
  /** Un clic que llega justo después de soltar un arrastre no cambia la selección. */
  ignorarClic: () => boolean;
};

/** El contenido del bloque no recibe foco ni lo anuncia el lector: en el editor la celda es el control. */
function inerte(el: HTMLDivElement | null) {
  el?.setAttribute("inert", "");
}

/** Lo que dura el latido de llegada: dos vueltas de `--motion-dur-slow` (420 ms) y un margen. */
const LATIDO_MS = 1000;

/**
 * Llegada desde "Ver en la página": si el bloque es el pedido, se centra en el área del lienzo (sin mover el cuerpo del
 * módulo) cuando la escala ya se asentó, y late una vez. Se toma al montar (la llegada desde Armar abre Diseño de
 * nuevo) o, con el bloque ya montado, cuando se pide para él ("N sin terminar" en la barra del lienzo).
 */
function useLlegada(id: string, nodo: { current: HTMLDivElement | null }, movimientoReducido: boolean): boolean {
  const [latiendo, setLatiendo] = useState(false);
  const pedida = useLlegadaAlBloque((s) => (s.llegada?.bloque === id ? s.llegada.vez : null));
  useEffect(() => {
    if (pedida === null) return undefined;
    let cuadro = 0;
    let fin = 0;
    // Dos cuadros: el lienzo mide su área y fija la escala antes de que se mida el bloque. Se toma recién ahí: el modo
    // estricto monta, desmonta y vuelve a montar, y una llegada tomada en el primer montaje se perdería.
    cuadro = window.requestAnimationFrame(() => {
      cuadro = window.requestAnimationFrame(() => {
        if (!tomarLlegada(id)) return;
        const el = nodo.current;
        const area = el?.closest<HTMLElement>(".tablero-lienzo-area");
        if (el && area) {
          const a = area.getBoundingClientRect();
          const c = el.getBoundingClientRect();
          const top = desplazamientoParaCentrar({ scrollTop: area.scrollTop, clientHeight: area.clientHeight, scrollHeight: area.scrollHeight, top: a.top }, { top: c.top, height: c.height });
          area.scrollTo({ top, behavior: movimientoReducido ? "auto" : "smooth" });
        }
        setLatiendo(true);
        fin = window.setTimeout(() => setLatiendo(false), LATIDO_MS);
      });
    });
    return () => {
      window.cancelAnimationFrame(cuadro);
      window.clearTimeout(fin);
    };
  }, [id, nodo, movimientoReducido, pedida]);
  return latiendo;
}

/** Lo último que la celda dibujó con sus cifras: se queda a la vista mientras llegan las de otra pregunta. */
type Dibujado = { bloque: Bloque; carga: CargaDeBloque };

/**
 * El dibujo de la celda: el del bloque o, mientras llegan las cifras de otra pregunta, el anterior. Al llegar, el anterior
 * se transforma en el nuevo; las marcas de partida se leen mientras espera, cuando la celda todavía lo muestra.
 */
export function useDibujoQueEspera(bloque: Bloque, carga: CargaDeBloque, nodo: { current: HTMLDivElement | null }): Dibujado & { esperando: boolean } {
  const retenido = useRef<Dibujado | null>(null);
  const esperando = carga.estado === "cargando" && retenido.current !== null;
  const dibujo = esperando && retenido.current ? retenido.current : { bloque, carga };
  if (carga.estado === "listo") retenido.current = { bloque, carga };
  else if (carga.estado !== "cargando") retenido.current = null;
  const partida = useRef<Marca[] | null>(null);
  const estaba = useRef(false);
  useLayoutEffect(() => {
    if (esperando) {
      if (!estaba.current) partida.current = marcasDeLaCelda(nodo.current);
      estaba.current = true;
      return;
    }
    if (!estaba.current) return;
    estaba.current = false;
    const A = partida.current;
    partida.current = null;
    if (A && nodo.current && carga.estado === "listo") transformarAlLlegar(nodo.current, A);
  }, [esperando, carga.estado, nodo]);
  return { ...dibujo, esperando };
}

/**
 * Si la celda reserva al pie el lugar del aviso de límite (`data-fuera-de-limite`): la del dibujo que muestra. Mientras
 * llegan las cifras de otra pregunta muestra el dibujo anterior, y la reserva del bloque nuevo lo apretaba (QA de cierre del
 * 2026-11-26: de 6 opciones a la dona, el cuerpo cedía alto, cuatro filas quedaban fuera de él y la base del pie caía sobre
 * la segunda). La reserva cambia cuando entra el dibujo nuevo, en el mismo cuadro.
 */
export function useMarcoDelDibujo(fueraDeLimite: boolean, esperando: boolean): boolean {
  const delDibujo = useRef(fueraDeLimite);
  if (!esperando) delDibujo.current = fueraDeLimite;
  return esperando ? delDibujo.current : fueraDeLimite;
}

/** Las mismas props para la celda: el bloque por sus partes (un gesto arma objetos nuevos) y lo demás por identidad. */
function mismasProps(a: BloqueEditableProps, b: BloqueEditableProps): boolean {
  const claves = Object.keys(a) as (keyof BloqueEditableProps)[];
  if (claves.length !== Object.keys(b).length) return false;
  for (const k of claves) {
    if (k === "bloque") {
      if (!mismoBloque(a.bloque, b.bloque)) return false;
    } else if (!Object.is(a[k], b[k])) return false;
  }
  return true;
}

/**
 * Con `memo`: seleccionar, mover o retitular un bloque vuelve a dibujar ese bloque, no todos. El lienzo le pasa
 * manejadores estables y el contexto de antes cuando no cambió.
 */
export const BloqueEditable = memo(BloqueEditableSinMemo, mismasProps);

function BloqueEditableSinMemo(props: BloqueEditableProps) {
  const { bloque, carga: cargaDelBloque, contexto, titulo, seleccionado, conAsas, origen, enGrupo, redimensionando, registrar } = props;
  const { setNodeRef, listeners, attributes } = useDraggable({ id: bloque.id, attributes: { roleDescription: "bloque" } });
  const nodo = useRef<HTMLDivElement | null>(null);
  const { bloque: dibujado, carga, esperando } = useDibujoQueEspera(bloque, cargaDelBloque, nodo);
  const fueraDeLimite = useMarcoDelDibujo(props.fueraDeLimite === true, esperando);
  // El mismo dibujo con cifras que se están volviendo a calcular (otro filtro fijo, otra base, otro mínimo de casos).
  const recalculando = carga.estado === "listo" && carga.esperando === true;
  // El gráfico recibe el bloque de antes si solo cambió de lugar: moverlo, o ceder ante un vecino, no lo vuelve a dibujar.
  const paraDibujar = useRef(dibujado);
  if (!mismoDibujo(paraDibujar.current, dibujado)) paraDibujar.current = dibujado;
  const Componente = componenteDe(dibujado.tipo);
  const p = bloque.posicion;
  const latiendo = useLlegada(bloque.id, nodo, contexto.movimientoReducido);
  useAvisoDeBloqueCitado(bloque);

  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      nodo.current = el;
      setNodeRef(el);
      registrar(bloque.id, el);
    },
    [setNodeRef, registrar, bloque.id],
  );

  const alClic = (e: EventoDeRaton<HTMLDivElement>) => {
    if (props.ignorarClic()) return;
    props.alSeleccionar(bloque.id, e.shiftKey || conModificador(e));
  };

  const alMenuContextual = (e: EventoDeRaton<HTMLDivElement>) => {
    e.preventDefault();
    if (!seleccionado) props.alSeleccionar(bloque.id, false);
    props.alMenu(bloque.id, { x: e.clientX, y: e.clientY });
  };

  const alTeclear = (e: EventoDeTeclado<HTMLDivElement>) => {
    if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
      e.preventDefault();
      if (!seleccionado) props.alSeleccionar(bloque.id, false);
      props.alMenu(bloque.id, e.currentTarget.getBoundingClientRect());
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !conModificador(e)) {
      e.preventDefault();
      props.alEditarTitulo(bloque.id);
      return;
    }
    listeners?.onKeyDown?.(e);
  };

  const clases = [
    "tablero-celda",
    seleccionado ? "is-seleccionada" : "",
    origen ? "is-origen" : "",
    enGrupo ? "is-en-grupo" : "",
    redimensionando ? "is-redimensionando" : "",
    props.editandoTitulo ? "is-editando-titulo" : "",
    latiendo ? "is-llegada" : "",
  ].filter(Boolean).join(" ");

  return (
    <>
    <div
      ref={ref}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-pressed={seleccionado}
      aria-label={titulo}
      aria-describedby={[attributes["aria-describedby"], props.descritoPor].filter(Boolean).join(" ") || undefined}
      className={clases}
      data-bloque={bloque.id}
      data-fuera-de-limite={fueraDeLimite ? "" : undefined}
      data-esperando={esperando ? "" : undefined}
      data-recalculando={recalculando ? "" : undefined}
      aria-busy={esperando || recalculando || undefined}
      style={{ gridColumn: `${p.col + 1} / span ${p.ancho}`, gridRow: `${p.fila + 1} / span ${p.alto}` } as CSSProperties}
      onClick={alClic}
      onDoubleClick={(e) => {
        e.preventDefault();
        props.alEditarTitulo(bloque.id);
      }}
      onContextMenu={alMenuContextual}
      onKeyDown={alTeclear}
      onFocus={(e) => {
        if (e.target === e.currentTarget && e.currentTarget.matches(":focus-visible")) props.alEnfocar(bloque.id);
      }}
    >
      <div ref={inerte} className="tablero-celda-contenido">
        <Componente bloque={paraDibujar.current} carga={carga} contexto={contexto} resaltado={null} />
      </div>
      {conAsas && !origen ? (
        // Las ocho asas comparten caja de agarre (C2); el dibujo, más chico, va centrado sobre el trazo del marco.
        <span className="tablero-asas" aria-hidden="true" data-qa-geometry-group="tablero/lienzo/asas" data-qa-geometry-contract="equal">
          {ASAS.map((asa) => <span key={asa} className="tablero-asa" data-asa={asa} data-qa-geometry-member {...props.propsDeAsa(bloque.id, asa)} />)}
        </span>
      ) : null}
    </div>
    <EscenasDelBloque bloque={bloque} />
    </>
  );
}
