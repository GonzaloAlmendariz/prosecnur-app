/**
 * Barra de filtros del lector (prototipo aprobado, `filtros.js`, `control` y
 * `barraFiltros`; ADR 0151 §7).
 *
 * Un control por filtro declarado. Hasta dos filtros a la vez si el tablero lo permite; si no, uno
 * (elegir otro reemplaza al anterior). Un filtro admite varias opciones a la vez, que se suman ("Arequipa o Puno"),
 * hasta su tope (`opcionesALaVez`, `modelo/opcionesALaVez.ts`); con tope 1 es un grupo de radios como antes. Reducida,
 * cada filtro puesto lleva su botón para quitarlo. La barra no muestra el número de casos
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
 * Si elegir un filtro saca otro que estaba puesto, una línea bajo la barra dice cuál volvió a "Todos" y por qué, con un
 * botón que lo devuelve; se va con el siguiente cambio de filtros.
 *
 * El filtro activo lo guarda quien monta la barra (la app o el visor). Sin store.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Filter, X } from "../../../../vendor/lucide-react";
import { alternarOpcion, agruparFiltro, codigosElegidos, filtrosReemplazados, mismoFiltro, textoDeOpciones } from "../modelo/filtroConVarias";
import { CAUSA_SE_USA_SOLO, causaDelTopeDeOpciones } from "../modelo/opcionesALaVez";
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
  /**
   * Cuántas opciones a la vez admite cada filtro (`modelo/opcionesALaVez.ts`; en el publicado, el índice del paquete).
   * Sin él, o sin la variable, una sola.
   */
  opcionesALaVez?: Readonly<Record<string, number>>;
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

/**
 * Filtro activo después de elegir `codigo` en `variable` (`null` quita ese filtro), con una opción por filtro: elegir
 * otra la reemplaza. Para varias, `alternarOpcion` (`modelo/filtroConVarias.ts`).
 */
export function siguienteFiltro(activo: FiltroActivo, variable: string, codigo: string | null, cruzarDos: boolean): Filtro[] {
  const otros = activo.filter((f) => f.variable !== variable).map((f) => ({ variable: f.variable, codigo: f.codigo }));
  const nuevos = codigo === null ? otros : [...otros, { variable, codigo }];
  return agruparFiltro(nuevos).slice(-(cruzarDos ? 2 : 1)).flatMap((g) => g.codigos.map((c) => ({ variable: g.variable, codigo: c })));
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
  /** Opciones elegidas (vacío es "Todos"). Una cadena o `null`, la forma de una sola opción. */
  elegido: string | null | readonly string[];
  bloqueado: boolean;
  /** Por qué está bloqueado (en el puntero de cada opción); por omisión, el tope de dos filtros. */
  causaDelBloqueo?: string;
  /** `codigo` pulsado (`null` es "Todos"). Con `tope` mayor que 1, quien monta suma o suelta la opción. */
  elegir: (codigo: string | null) => void;
  /** Opciones a la vez que admite el filtro; 1 sin el campo. */
  tope?: number;
  /** Quita el filtro (el botón de la barra reducida). Sin él, no hay botón. */
  quitar?: () => void;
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
export function ControlDelFiltro({ filtro, rotulo, minimo, elegido, bloqueado, causaDelBloqueo = CAUSA_TOPE, elegir, tope = 1, quitar }: ControlProps) {
  const idRotulo = useId();
  const elegidas: readonly string[] = elegido === null ? [] : typeof elegido === "string" ? [elegido] : elegido;
  const una = elegidas[0] ?? null;
  // Varias: con tope mayor que 1, o si ya llegaron varias (un estado guardado): así se pueden soltar.
  const varias = tope > 1 || elegidas.length > 1;
  const lleno = elegidas.length >= tope;
  const opciones: OpcionPlegable[] = [
    { valor: "", etiqueta: "Todos" },
    ...filtro.categorias.map((c) => {
      const marcada = elegidas.includes(c.codigo);
      const noElegible = !elegible(c) && !marcada;
      // Con varias, una opción más no se suma sobre el tope del filtro; reemplazar no aplica (se suelta la marcada y se
      // marca otra).
      const sobreElTope = varias && !marcada && elegidas.length > 0 && lleno;
      const apagada = (bloqueado && !marcada) || noElegible || sobreElTope;
      const causa = noElegible
        ? causaNoElegible(minimo)
        : bloqueado && !marcada
          ? causaDelBloqueo
          : sobreElTope
            ? causaDelTopeDeOpciones(tope)
            : null;
      return { valor: c.codigo, etiqueta: c.etiqueta, apagada, tachada: noElegible, causa };
    }),
  ];
  const etiquetaDe = (codigo: string) => filtro.categorias.find((c) => c.codigo === codigo)?.etiqueta ?? codigo;
  const resumen = textoDeOpciones(elegidas.map(etiquetaDe));
  return (
    <div className={`tb-filtro${elegidas.length ? " is-activo" : ""}`} data-forma={formaDe(filtro)} data-varias={varias || undefined} data-pieza="">
      <RotuloDelFiltro rotulo={rotulo} id={idRotulo} />
      <OpcionesPlegables
        idRotulo={idRotulo}
        opciones={opciones}
        elegida={una ?? ""}
        alElegir={(v) => elegir(v || null)}
        varias={varias ? { marcadas: elegidas, resumen } : undefined}
      />
      {quitar && elegidas.length ? (
        <button type="button" className="tb-filtro-quitar" aria-label={`Quitar el filtro ${rotulo.corto}: ${resumen}`} title="Quitar este filtro" onClick={quitar}>
          <X size={13} aria-hidden="true" />
        </button>
      ) : null}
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

/** "Público pasó a Todos. Este tablero admite un filtro a la vez", con el botón que devuelve el filtro reemplazado. */
function NotaDelReemplazo({ nota, filtros, rotulo, cruzarDos, alVolver }: { nota: { antes: FiltroActivo; despues: FiltroActivo } | null; filtros: readonly FiltroDeLaBarra[]; rotulo: (v: string) => string; cruzarDos: boolean; alVolver: (f: FiltroActivo) => void }) {
  const fuera = nota ? filtrosReemplazados(nota.antes, nota.despues) : [];
  const etiqueta = (v: string, c: string) => filtros.find((f) => f.variable === v)?.categorias.find((x) => x.codigo === c)?.etiqueta ?? c;
  return (
    // La región está siempre: un lector de pantalla anuncia lo que entra en ella, no una que aparece ya con texto.
    <div className="tb-filtros-reemplazo" role="status" data-exportar="no">
      {nota && fuera.length ? (
        <>
          <span>{`${fuera.map((g) => rotulo(g.variable)).join(" y ")} ${fuera.length === 1 ? "pasó" : "pasaron"} a Todos. ${cruzarDos ? CAUSA_REEMPLAZO_CON_DOS : CAUSA_REEMPLAZO}.`}</span>
          <button type="button" className="tb-filtros-volver" onClick={() => alVolver(nota.antes)}>
            {`Volver a ${textoDeOpciones(fuera.flatMap((g) => g.codigos.map((c) => etiqueta(g.variable, c))))}`}
          </button>
        </>
      ) : null}
    </div>
  );
}

export const CAUSA_REEMPLAZO = "Este tablero admite un filtro a la vez";
export const CAUSA_REEMPLAZO_CON_DOS = "Un filtro con varias opciones se usa solo";

export function BarraFiltros({ filtros: declarados, activo, cruzarDos, alCambiar, minimo = 5, proteccion = "aviso", resaltado, comparar, opcionesALaVez }: BarraFiltrosProps) {
  const [reemplazo, setReemplazo] = useState<{ antes: FiltroActivo; despues: FiltroActivo } | null>(null);
  const filtros = useMemo(() => filtrosElegibles(declarados, proteccion), [declarados, proteccion]);
  const grupos = agruparFiltro(activo);
  const lleno = cruzarDos && grupos.length >= 2;
  // Con protección estricta, una opción por filtro (la suma dejaría despejar una cifra oculta por resta).
  const topeDe = (v: string) => (proteccion === "estricta" ? 1 : Math.max(1, opcionesALaVez?.[v] ?? 1));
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
  const clave = `${filtros.map((f) => `${f.variable}:${f.categorias.length}:${f.forma ?? ""}`).join("|")}#${activo.map((a) => `${a.variable}=${a.codigo}`).join("|")}#${ampliada}`;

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
  const elegir = (variable: string, codigo: string | null, tope: number) => {
    const despues = alternarOpcion(activo, variable, codigo, { cruzarDos, tope });
    setReemplazo(codigo !== null && filtrosReemplazados(activo, despues, variable).length ? { antes: activo, despues } : null);
    alCambiar(despues);
  };
  // Vale mientras el filtro sea el que dejó el reemplazo: otro cambio, también desde fuera de la barra, la retira.
  const nota = reemplazo && mismoFiltro(reemplazo.despues, activo) ? reemplazo : null;
  const activosFuera = grupos.filter((a) => fuera.includes(a.variable)).length;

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
              const elegidas = codigosElegidos(activo, f.variable);
              const tope = topeDe(f.variable);
              // Un filtro con varias opciones se usa solo (los estados del publicado): con varias en otro, este espera; con
              // otro filtro elegido, este va de a una opción y elegir otra la reemplaza, como antes.
              const otraConVarias = grupos.some((g) => g.variable !== f.variable && g.codigos.length > 1);
              const conOtro = grupos.some((g) => g.variable !== f.variable);
              return (
                <div key={f.variable} className="tb-filtros-slot" data-slot={f.variable} data-fuera={fuera.includes(f.variable) || undefined}>
                  <ControlDelFiltro
                    filtro={f}
                    minimo={minimo}
                    rotulo={rotulos.get(f.variable) ?? rotuloDelFiltro(f)}
                    elegido={elegidas}
                    bloqueado={(lleno && elegidas.length === 0) || (otraConVarias && elegidas.length === 0)}
                    causaDelBloqueo={otraConVarias ? CAUSA_SE_USA_SOLO : CAUSA_TOPE}
                    tope={conOtro ? 1 : tope}
                    elegir={(codigo) => elegir(f.variable, codigo, conOtro ? 1 : tope)}
                    quitar={ampliada ? undefined : () => alCambiar(alternarOpcion(activo, f.variable, null, { cruzarDos, tope }))}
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
      <NotaDelReemplazo nota={nota} filtros={filtros} rotulo={(v) => rotulos.get(v)?.corto ?? v} cruzarDos={cruzarDos} alVolver={alCambiar} />
    </BarraAmpliada.Provider>
  );
}
