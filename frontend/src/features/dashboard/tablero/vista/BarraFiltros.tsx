/**
 * Barra de filtros del lector (prototipo aprobado, `filtros.js`, `control` y
 * `barraFiltros`; ADR 0151 §7).
 *
 * Un control por filtro declarado. Hasta dos filtros a la vez si el tablero lo permite; si no, uno
 * (elegir otro reemplaza al anterior). La barra no muestra el número de casos
 * de cada categoría: el ADR lo prohíbe en el visor publicado mientras el
 * armado del paquete no audite las categorías chicas.
 *
 * Reducida, la barra es una línea: cada filtro con su rótulo corto (`rotulos`
 * del documento o el recorte de `modelo/rotulos.ts`, con el enunciado completo
 * al pasar el puntero) y su opción elegida; los que no caben, medidos por
 * layout, quedan detrás de "N filtros más". El botón "Filtros" la amplía: una
 * fila por filtro con todas sus opciones a la vista, abiertas como el selector
 * de capas de Hojas de ruta (`OpcionesPlegables`, `useAmpliarBarra`). "Comparar
 * por" va en la misma barra, con la misma forma (`CompararPor`).
 *
 * El filtro activo lo guarda quien monta la barra (la app o el visor). Sin store.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Filter, X } from "../../../../vendor/lucide-react";
import { esEnunciado, rotuloCorto, rotulosSinRepetir } from "../modelo/rotulos";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { Filtro, FormaDeCorte } from "../modelo/tipos";
import { BarraAmpliada, OpcionesPlegables, type OpcionPlegable } from "./OpcionesPlegables";
import { useAmpliarBarra } from "./useAmpliarBarra";
import "./barraFiltros.css";

/**
 * Una categoría de un filtro. `elegible: false` cuando tiene menos casos que el
 * mínimo de supresión: no se puede elegir, porque todo se vería sin cifra, y se
 * ve apagada con su causa. Sin el campo (el visor no conoce los casos), se puede.
 */
export type CategoriaDeFiltro = { codigo: string; etiqueta: string; elegible?: boolean };

/** Un filtro declarado tal como lo ve el lector. */
export type FiltroDeLaBarra = {
  variable: string;
  /** Rótulo corto (`rotulos` del documento). Si llega el enunciado de la pregunta, se recorta. */
  rotulo: string;
  /** Enunciado completo, para el puntero y la descripción accesible. */
  enunciado?: string;
  /** Forma declarada (`cortes.formas`); sin ella, la de partida según cuántas categorías tiene. */
  forma?: FormaDeCorte;
  categorias: CategoriaDeFiltro[];
};

export type BarraFiltrosProps = {
  filtros: FiltroDeLaBarra[];
  /** Mínimo de supresión del documento, para decir la causa de una categoría que no se puede elegir. */
  minimo?: number;
  activo: FiltroActivo;
  /** `cortes.cruzar_dos` del documento. */
  cruzarDos: boolean;
  alCambiar: (f: FiltroActivo) => void;
  /**
   * `proteccion` del documento (sección 11). En modo aviso, el de partida, una
   * categoría con pocos casos se puede elegir: solo el modo estricto la apaga.
   */
  proteccion?: "aviso" | "estricta";
  /**
   * Ficha de lo que el lector fijó con un clic (`FichaDelResaltado`), justo después del rótulo "Filtros"
   * (prototipo `22-v18-lec-hab-resaltado`). Con ella la fila de filtros puede bajar a su propia línea en
   * lugar de mandar todos los filtros a "Más filtros".
   */
  resaltado?: ReactNode;
  /** "Comparar por" del lector (`CompararPor.tsx`), después de los filtros y antes de "Quitar filtros". */
  comparar?: ReactNode;
};

/** Filtros tal como se pueden elegir: fuera del modo estricto ninguna categoría queda apagada. */
export function filtrosElegibles(filtros: FiltroDeLaBarra[], proteccion: "aviso" | "estricta"): FiltroDeLaBarra[] {
  if (proteccion === "estricta") return filtros;
  return filtros.map((f) => (f.categorias.some((c) => c.elegible === false) ? { ...f, categorias: f.categorias.map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta })) } : f));
}

/** Forma de partida: segmentado con hasta tres categorías, fichas con cuatro y desplegable con cinco o más. */
export function formaDe(filtro: FiltroDeLaBarra): FormaDeCorte {
  if (filtro.forma) return filtro.forma;
  const n = filtro.categorias.length;
  return n <= 3 ? "segmentado" : n <= 4 ? "fichas" : "desplegable";
}

/** Filtro activo después de elegir `codigo` en `variable` (`null` quita ese filtro). */
export function siguienteFiltro(activo: FiltroActivo, variable: string, codigo: string | null, cruzarDos: boolean): Filtro[] {
  const otros = activo.filter((f) => f.variable !== variable).map((f) => ({ variable: f.variable, codigo: f.codigo }));
  const nuevos = codigo === null ? otros : [...otros, { variable, codigo }];
  return nuevos.slice(-(cruzarDos ? 2 : 1));
}

/** Rótulo a la vista y enunciado completo de un filtro. */
export function rotuloDelFiltro(f: FiltroDeLaBarra): { corto: string; completo: string | null } {
  const corto = esEnunciado(f.rotulo) ? rotuloCorto(f.rotulo) : f.rotulo;
  const completo = f.enunciado && f.enunciado !== corto ? f.enunciado : corto !== f.rotulo ? f.rotulo : null;
  return { corto, completo };
}

/**
 * Rótulos de todos los filtros de la barra, sin repetidos: dos preguntas
 * distintas nunca comparten rótulo (QA E1, hallazgo 4). Los que coinciden se
 * alargan hasta distinguirse (`modelo/rotulos.ts`, `rotulosSinRepetir`).
 */
export function rotulosDeLaBarra(filtros: readonly FiltroDeLaBarra[]): Map<string, { corto: string; completo: string | null }> {
  const cortos = rotulosSinRepetir(
    filtros.map((f) => ({
      clave: f.variable,
      propio: esEnunciado(f.rotulo) ? null : f.rotulo,
      enunciado: esEnunciado(f.rotulo) ? f.rotulo : (f.enunciado ?? f.rotulo),
    })),
  );
  const out = new Map<string, { corto: string; completo: string | null }>();
  for (const f of filtros) {
    const corto = cortos.get(f.variable) ?? rotuloDelFiltro(f).corto;
    const largo = f.enunciado ?? (esEnunciado(f.rotulo) ? f.rotulo : null);
    out.set(f.variable, { corto, completo: largo && largo !== corto ? largo : null });
  }
  return out;
}

export type ControlProps = {
  filtro: FiltroDeLaBarra;
  minimo: number;
  rotulo: { corto: string; completo: string | null };
  elegido: string | null;
  bloqueado: boolean;
  elegir: (codigo: string | null) => void;
};

export const CAUSA_TOPE = "Hasta dos filtros a la vez";

/** Causa de una categoría que no se puede elegir. */
export function causaNoElegible(minimo: number): string {
  return `Menos de ${minimo} casos: categoría no disponible como filtro`;
}

const elegible = (c: CategoriaDeFiltro) => c.elegible !== false;

function RotuloDelFiltro({ rotulo, id }: { rotulo: { corto: string; completo: string | null }; id: string }) {
  const { corto, completo } = rotulo;
  return (
    <span className="tb-filtro-rot" id={id} title={completo ?? undefined}>
      {corto}
      {completo ? <span className="tb-solo-lector">{`: ${completo}`}</span> : null}
    </span>
  );
}

/**
 * Un filtro: su rótulo y sus opciones ("Todos" y las categorías) en un grupo plegable. La forma declarada
 * (`segmentado`, `fichas` o `desplegable`) queda en `data-forma`: reducida, todas se ven igual, con la opción elegida;
 * ampliada, todas muestran sus opciones a la vista.
 */
export function ControlDelFiltro({ filtro, rotulo, minimo, elegido, bloqueado, elegir }: ControlProps) {
  const idRotulo = useId();
  const opciones: OpcionPlegable[] = [
    { valor: "", etiqueta: "Todos" },
    ...filtro.categorias.map((c) => {
      const marcada = elegido === c.codigo;
      const noElegible = !elegible(c) && !marcada;
      const apagada = (bloqueado && !marcada) || noElegible;
      return { valor: c.codigo, etiqueta: c.etiqueta, apagada, tachada: noElegible, causa: noElegible ? causaNoElegible(minimo) : apagada ? CAUSA_TOPE : null };
    }),
  ];
  return (
    <div className={`tb-filtro${elegido ? " is-activo" : ""}`} data-forma={formaDe(filtro)} data-pieza="">
      <RotuloDelFiltro rotulo={rotulo} id={idRotulo} />
      <OpcionesPlegables idRotulo={idRotulo} opciones={opciones} elegida={elegido ?? ""} alElegir={(v) => elegir(v || null)} />
    </div>
  );
}

/** Separación entre controles de la fila y lugar que se guarda para "N filtros más", en píxeles. */
const SEPARACION = 20;
const RESERVA_MAS = 132;
/** Algo más que lo que dura el cierre de la barra (`useAmpliarBarra`, 460 ms). */
const ESPERA_AL_REDUCIR_MS = 500;

/**
 * Qué filtros quedan fuera de la barra reducida: se recorre la fila en orden y, desde el primero que no cabe, el
 * resto. Ampliada, se ven todos. Puro, para poder probarlo sin layout.
 */
export function filtrosFuera(anchos: readonly { variable: string; ancho: number }[], disponible: number): string[] {
  const total = anchos.reduce((s, a, i) => s + a.ancho + (i ? SEPARACION : 0), 0);
  if (disponible <= 0 || total <= disponible) return [];
  let usado = 0;
  const limite = disponible - RESERVA_MAS;
  for (let i = 0; i < anchos.length; i += 1) {
    const siguiente = usado + (i ? SEPARACION : 0) + anchos[i].ancho;
    if (siguiente > limite) return anchos.slice(i).map((a) => a.variable);
    usado = siguiente;
  }
  return [];
}

/** Texto del botón que amplía la barra cuando hay filtros fuera: "1 filtro más", "2 filtros más". */
export function textoFiltrosMas(n: number): string {
  return n === 1 ? "1 filtro más" : `${n} filtros más`;
}

export function BarraFiltros({ filtros: declarados, activo, cruzarDos, alCambiar, minimo = 5, proteccion = "aviso", resaltado, comparar }: BarraFiltrosProps) {
  const filtros = useMemo(() => filtrosElegibles(declarados, proteccion), [declarados, proteccion]);
  const lleno = cruzarDos && activo.length >= 2;
  const barra = useRef<HTMLDivElement>(null);
  const fila = useRef<HTMLDivElement>(null);
  const anchos = useRef(new Map<string, number>());
  const [fuera, setFuera] = useState<string[]>([]);
  const [ampliada, setAmpliada] = useState(false);
  const fotografiar = useAmpliarBarra(barra, ampliada);
  const idFila = useId();
  const filtrosVigentes = useRef(filtros);
  filtrosVigentes.current = filtros;
  const ampliadaVigente = useRef(ampliada);
  ampliadaVigente.current = ampliada;
  const cambiar = useCallback(
    (x: boolean) => {
      if (x === ampliadaVigente.current) return;
      fotografiar();
      setAmpliada(x);
    },
    [fotografiar],
  );
  const contexto = useMemo(() => ({ ampliada, ampliar: () => cambiar(true) }), [ampliada, cambiar]);
  // `clave` resume los filtros y lo elegido (reducida, cada filtro mide lo que mide su opción elegida).
  const clave = `${filtros.map((f) => `${f.variable}:${f.categorias.length}:${f.forma ?? ""}`).join("|")}#${activo.map((a) => `${a.variable}=${a.codigo}`).join("|")}`;

  useLayoutEffect(() => {
    const el = fila.current;
    if (!el) return undefined;
    let espera: number | undefined;
    const medir = () => {
      // Ampliada, cada filtro ocupa su fila: no se mide. Se vuelve a medir al reducirla.
      if (ampliadaVigente.current) return;
      // Recién reducida, las opciones todavía se están cerrando (`useAmpliarBarra` deja el alto fijo mientras dura):
      // medida a medio camino, cada filtro parecía tan ancho como la fila y todos pasaban a "N filtros más". Se mide
      // cuando termina.
      if (barra.current?.style.height) {
        window.clearTimeout(espera);
        espera = window.setTimeout(medir, ESPERA_AL_REDUCIR_MS);
        return;
      }
      for (const slot of el.querySelectorAll<HTMLElement>("[data-slot]")) {
        if (slot.dataset.fuera === undefined && slot.dataset.slot) anchos.current.set(slot.dataset.slot, slot.offsetWidth);
      }
      // Lo que le queda a la fila junto a "Comparar por". La ficha de lo resaltado no cuenta: así ningún filtro
      // cambia de sitio ni sale de la barra cuando aparece.
      const comparar = el.querySelector<HTMLElement>(":scope > .tb-filtros-comparar");
      const tope = el.clientWidth - (comparar && comparar.offsetWidth ? comparar.offsetWidth + SEPARACION : 0);
      const medidos = filtrosVigentes.current.map((f) => ({ variable: f.variable, ancho: anchos.current.get(f.variable) ?? 0 }));
      const nuevos = filtrosFuera(medidos, tope);
      // Ancho de lo que queda a la vista: con él la hoja pone la ficha de lo resaltado al final de la línea si cabe
      // y, si no, en su propia línea (`--tb-filtros-ancho`, `bloques.css`).
      const visibles = medidos.filter((m) => !nuevos.includes(m.variable));
      const ocupado = visibles.reduce((suma, m, k) => suma + m.ancho + (k ? SEPARACION : 0), 0) + (nuevos.length ? RESERVA_MAS : 0) + (el.clientWidth - tope);
      barra.current?.style.setProperty("--tb-filtros-ancho", `${Math.max(0, Math.floor(Math.min(ocupado, el.clientWidth)))}px`);
      setFuera((previo) => (previo.join("|") === nuevos.join("|") ? previo : nuevos));
    };
    medir();
    if (typeof ResizeObserver === "undefined") return () => window.clearTimeout(espera);
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => {
      window.clearTimeout(espera);
      obs.disconnect();
    };
  }, [clave, ampliada]);

  // Escape reduce la barra y deja el foco en su botón.
  useEffect(() => {
    if (!ampliada) return undefined;
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || !barra.current?.contains(document.activeElement)) return;
      cambiar(false);
      barra.current.querySelector<HTMLButtonElement>(".tb-filtros-ampliar")?.focus();
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [ampliada, cambiar]);

  const rotulos = rotulosDeLaBarra(filtros);
  const activosFuera = activo.filter((a) => fuera.includes(a.variable)).length;

  return (
    <BarraAmpliada.Provider value={contexto}>
      <div ref={barra} className={`tb-filtros${resaltado ? " con-resaltado" : ""}`} data-ampliada={ampliada || undefined} role="group" aria-label="Filtros">
        <button type="button" className="tb-filtros-ampliar" aria-expanded={ampliada} aria-controls={idFila} onClick={() => cambiar(!ampliada)}>
          <Filter size={14} aria-hidden="true" />
          Filtros
          <ChevronDown className="tb-filtros-ampliar-flecha" size={14} aria-hidden="true" />
        </button>
        {filtros.length ? (
          <div className="tb-filtros-fila" id={idFila} ref={fila} data-qa-geometry-group="filtros-lector" data-qa-geometry-contract="intrinsic">
            {filtros.map((f) => {
              const elegido = activo.find((a) => a.variable === f.variable)?.codigo ?? null;
              return (
                <div key={f.variable} className="tb-filtros-slot" data-slot={f.variable} data-fuera={fuera.includes(f.variable) || undefined}>
                  <ControlDelFiltro
                    filtro={f}
                    minimo={minimo}
                    rotulo={rotulos.get(f.variable) ?? rotuloDelFiltro(f)}
                    elegido={elegido}
                    bloqueado={lleno && elegido === null}
                    elegir={(codigo) => alCambiar(siguienteFiltro(activo, f.variable, codigo, cruzarDos))}
                  />
                </div>
              );
            })}
            {fuera.length && !ampliada ? (
              <button type="button" className={`tb-filtros-mas-boton${activosFuera ? " is-activo" : ""}`} aria-expanded={false} aria-controls={idFila} onClick={() => cambiar(true)}>
                {textoFiltrosMas(fuera.length)}
              </button>
            ) : null}
            {comparar ? (
              <div className="tb-filtros-comparar" data-pieza="">
                {comparar}
              </div>
            ) : null}
          </div>
        ) : (
          <span className="tb-filtros-nada">Sin filtros declarados</span>
        )}
        {activo.length ? (
          <button type="button" className="tb-filtros-quitar" onClick={() => alCambiar([])}>
            <X size={13} aria-hidden="true" />
            Quitar filtros
          </button>
        ) : null}
        {/* La ficha de lo resaltado va al final: aparece y se va sin mover los filtros. */}
        {resaltado}
      </div>
    </BarraAmpliada.Provider>
  );
}
