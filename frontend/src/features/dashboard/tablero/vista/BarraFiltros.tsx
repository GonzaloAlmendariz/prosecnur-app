/**
 * Barra de filtros del lector (prototipo aprobado, `filtros.js`, `control` y
 * `barraFiltros`; ADR 0151 §7).
 *
 * Un control por filtro declarado, con su forma: fichas, segmentado o
 * desplegable. Hasta dos filtros a la vez si el tablero lo permite; si no, uno
 * (elegir otro reemplaza al anterior). La barra no muestra el número de casos
 * de cada categoría: el ADR lo prohíbe en el visor publicado mientras el
 * armado del paquete no audite las categorías chicas.
 *
 * Una sola fila: el rótulo de cada filtro es corto (`rotulos` del documento o
 * el recorte de `modelo/rotulos.ts`, con el enunciado completo al pasar el
 * puntero) y los controles que no caben pasan a "Más filtros", medidos por
 * layout (prototipo, `F.ajustar`).
 *
 * El filtro activo lo guarda quien monta la barra (la app o el visor). Sin store.
 */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement, type ReactNode } from "react";
import { ChevronDown, Filter, X } from "../../../../vendor/lucide-react";
import { esEnunciado, rotuloCorto, rotulosSinRepetir } from "../modelo/rotulos";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { Filtro, FormaDeCorte } from "../modelo/tipos";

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

type ControlProps = {
  filtro: FiltroDeLaBarra;
  minimo: number;
  rotulo: { corto: string; completo: string | null };
  elegido: string | null;
  bloqueado: boolean;
  elegir: (codigo: string | null) => void;
};

const CAUSA_TOPE = "Hasta dos filtros a la vez";

/** Causa de una categoría que no se puede elegir. */
export function causaNoElegible(minimo: number): string {
  return `Menos de ${minimo} casos: no se puede filtrar por esta categoría`;
}

const elegible = (c: CategoriaDeFiltro) => c.elegible !== false;

function RotuloDelFiltro({ rotulo, id, para }: { rotulo: { corto: string; completo: string | null }; id: string; para?: string }) {
  const { corto, completo } = rotulo;
  const props = { className: "tb-filtro-rot", id, title: completo ?? undefined };
  return para ? (
    <label {...props} htmlFor={para}>
      {corto}
      {completo ? <span className="tb-solo-lector">{`: ${completo}`}</span> : null}
    </label>
  ) : (
    <span {...props}>
      {corto}
      {completo ? <span className="tb-solo-lector">{`: ${completo}`}</span> : null}
    </span>
  );
}

function Segmentado({ filtro, rotulo, minimo, elegido, bloqueado, elegir }: ControlProps) {
  const idRotulo = useId();
  const grupo = useRef<HTMLDivElement>(null);
  const opciones: CategoriaDeFiltro[] = [{ codigo: "", etiqueta: "Todos" }, ...filtro.categorias];
  const actual = Math.max(0, opciones.findIndex((o) => o.codigo === (elegido ?? "")));
  const mover = (e: KeyboardEvent<HTMLButtonElement>) => {
    const paso = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!paso || bloqueado) return;
    e.preventDefault();
    const i = (actual + paso + opciones.length) % opciones.length;
    elegir(opciones[i].codigo || null);
    grupo.current?.querySelectorAll<HTMLButtonElement>("button")[i]?.focus();
  };
  return (
    <div className={`tb-filtro${elegido ? " is-activo" : ""}`} data-forma="segmentado">
      <RotuloDelFiltro rotulo={rotulo} id={idRotulo} />
      <div className="tb-segmentado" role="radiogroup" aria-labelledby={idRotulo} ref={grupo}>
        {opciones.map((o, i) => {
          const marcado = i === actual;
          const noElegible = o.codigo !== "" && !elegible(o);
          const apagado = (bloqueado && o.codigo !== "") || noElegible;
          return (
            <button
              key={o.codigo || "todos"}
              type="button"
              role="radio"
              aria-checked={marcado}
              tabIndex={marcado ? 0 : -1}
              className={[marcado ? "is-activo" : "", noElegible ? "no-elegible" : ""].filter(Boolean).join(" ") || undefined}
              disabled={apagado}
              title={noElegible ? causaNoElegible(minimo) : apagado ? CAUSA_TOPE : undefined}
              onClick={() => elegir(o.codigo || null)}
              onKeyDown={mover}
            >
              {o.etiqueta}
              {noElegible ? <span className="tb-solo-lector">{`, ${causaNoElegible(minimo)}`}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Fichas({ filtro, rotulo, minimo, elegido, bloqueado, elegir }: ControlProps) {
  const idRotulo = useId();
  return (
    <div className={`tb-filtro${elegido ? " is-activo" : ""}`} data-forma="fichas">
      <RotuloDelFiltro rotulo={rotulo} id={idRotulo} />
      <div className="tb-fichas" role="group" aria-labelledby={idRotulo}>
        {filtro.categorias.map((c) => {
          const marcado = elegido === c.codigo;
          const noElegible = !elegible(c) && !marcado;
          const apagado = (bloqueado && !marcado) || noElegible;
          return (
            <button
              key={c.codigo}
              type="button"
              className={`tb-ficha${marcado ? " is-activo" : ""}${noElegible ? " no-elegible" : ""}`}
              aria-pressed={marcado}
              disabled={apagado}
              title={noElegible ? causaNoElegible(minimo) : apagado ? CAUSA_TOPE : undefined}
              onClick={() => elegir(marcado ? null : c.codigo)}
            >
              {c.etiqueta}
              {noElegible ? <span className="tb-solo-lector">{`, ${causaNoElegible(minimo)}`}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Desplegable({ filtro, rotulo, minimo, elegido, bloqueado, elegir }: ControlProps) {
  const id = useId();
  return (
    <div className={`tb-filtro${elegido ? " is-activo" : ""}`} data-forma="desplegable">
      <RotuloDelFiltro rotulo={rotulo} id={`${id}-rot`} para={id} />
      <span className="tb-desplegable">
        <select
          id={id}
          value={elegido ?? ""}
          disabled={bloqueado && !elegido}
          title={bloqueado && !elegido ? CAUSA_TOPE : undefined}
          onChange={(e) => elegir(e.target.value || null)}
        >
          <option value="">Todos</option>
          {filtro.categorias.map((c) => {
            const noElegible = !elegible(c) && c.codigo !== elegido;
            return (
              <option key={c.codigo} value={c.codigo} disabled={noElegible} title={noElegible ? causaNoElegible(minimo) : undefined}>
                {noElegible ? `${c.etiqueta} (menos de ${minimo} casos)` : c.etiqueta}
              </option>
            );
          })}
        </select>
      </span>
    </div>
  );
}

const CONTROLES: Record<FormaDeCorte, (p: ControlProps) => ReactElement> = {
  segmentado: Segmentado,
  fichas: Fichas,
  desplegable: Desplegable,
};

/** Separación entre controles de la fila y lugar que se guarda para "Más filtros", en píxeles. */
const SEPARACION = 22;
const RESERVA_MAS = 132;

/**
 * Qué filtros pasan a "Más filtros": se recorre la fila en orden y, desde el
 * primero que no cabe, el resto. Puro, para poder probarlo sin layout.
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

export function BarraFiltros({ filtros: declarados, activo, cruzarDos, alCambiar, minimo = 5, proteccion = "aviso", resaltado, comparar }: BarraFiltrosProps) {
  const filtros = useMemo(() => filtrosElegibles(declarados, proteccion), [declarados, proteccion]);
  const lleno = cruzarDos && activo.length >= 2;
  const barra = useRef<HTMLDivElement>(null);
  const fila = useRef<HTMLDivElement>(null);
  const marcoMas = useRef<HTMLDivElement>(null);
  const anchos = useRef(new Map<string, number>());
  const [fuera, setFuera] = useState<string[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [alinear, setAlinear] = useState<"izquierda" | "derecha">("izquierda");
  const idPanel = useId();
  const filtrosVigentes = useRef(filtros);
  filtrosVigentes.current = filtros;
  // `clave` resume los filtros: otro arreglo con los mismos filtros no vuelve a medir.
  const clave = filtros.map((f) => `${f.variable}:${f.categorias.length}:${f.forma ?? ""}`).join("|");

  useLayoutEffect(() => {
    const el = fila.current;
    if (!el) return undefined;
    const medir = () => {
      for (const slot of el.querySelectorAll<HTMLElement>("[data-slot]")) {
        if (!slot.hidden && slot.dataset.slot) anchos.current.set(slot.dataset.slot, slot.offsetWidth);
      }
      // Lo que le queda a la fila junto al rótulo "Filtros" y a "Quitar filtros". La ficha de lo resaltado no cuenta:
      // así ningún filtro cambia de sitio ni pasa a "Más filtros" cuando aparece.
      const caja = barra.current;
      const vecinos = caja ? [...caja.children].filter((h): h is HTMLElement => h instanceof HTMLElement && h !== el && !h.classList.contains("tb-resaltado")) : [];
      const libre = caja ? caja.clientWidth - vecinos.reduce((suma, h) => suma + h.offsetWidth + 16, 0) : 0;
      // Sin ficha, la fila ya mide ese ancho: se usa el suyo, que es el que se ve.
      const conFicha = !!caja?.querySelector(":scope > .tb-resaltado");
      const tope = conFicha && libre > 0 ? libre : el.clientWidth;
      const medidos = filtrosVigentes.current.map((f) => ({ variable: f.variable, ancho: anchos.current.get(f.variable) ?? 0 }));
      const nuevos = filtrosFuera(medidos, tope);
      // Ancho de lo que queda a la vista: con él la hoja pone la ficha de lo resaltado al final de la línea si cabe
      // y, si no, en su propia línea (`--tb-filtros-ancho`, `bloques.css`).
      const visibles = medidos.filter((m) => !nuevos.includes(m.variable));
      const ocupado = visibles.reduce((suma, m, k) => suma + m.ancho + (k ? SEPARACION : 0), 0) + (nuevos.length ? RESERVA_MAS : 0);
      caja?.style.setProperty("--tb-filtros-ancho", `${Math.max(0, Math.floor(Math.min(ocupado, tope)))}px`);
      setFuera((previo) => (previo.join("|") === nuevos.join("|") ? previo : nuevos));
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [clave]);

  // El panel abre hacia la derecha del botón y, si no cabe en la ventana, hacia la izquierda.
  useLayoutEffect(() => {
    if (!abierto || !marcoMas.current) return;
    const panel = marcoMas.current.querySelector<HTMLElement>(".tb-filtros-mas-panel");
    const izquierda = marcoMas.current.getBoundingClientRect().left;
    const ancho = panel?.offsetWidth ?? 0;
    setAlinear(izquierda + ancho > window.innerWidth - 16 ? "derecha" : "izquierda");
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return undefined;
    const cerrar = (e: PointerEvent) => {
      if (marcoMas.current && e.target instanceof Node && !marcoMas.current.contains(e.target)) setAbierto(false);
    };
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAbierto(false);
      marcoMas.current?.querySelector<HTMLButtonElement>("button")?.focus();
    };
    document.addEventListener("pointerdown", cerrar);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", cerrar);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  const rotulos = rotulosDeLaBarra(filtros);
  const control = (f: FiltroDeLaBarra) => {
    const elegido = activo.find((a) => a.variable === f.variable)?.codigo ?? null;
    const Control = CONTROLES[formaDe(f)];
    return (
      <Control
        filtro={f}
        minimo={minimo}
        rotulo={rotulos.get(f.variable) ?? rotuloDelFiltro(f)}
        elegido={elegido}
        bloqueado={lleno && elegido === null}
        elegir={(codigo) => alCambiar(siguienteFiltro(activo, f.variable, codigo, cruzarDos))}
      />
    );
  };
  const activosFuera = activo.filter((a) => fuera.includes(a.variable)).length;

  return (
    <div ref={barra} className={`tb-filtros${resaltado ? " con-resaltado" : ""}`} role="group" aria-label="Filtros">
      <span className="tb-filtros-rot">
        <Filter size={14} aria-hidden="true" />
        Filtros
      </span>
      {filtros.length ? (
        <div className="tb-filtros-fila" ref={fila} data-qa-geometry-group="filtros-lector" data-qa-geometry-contract="intrinsic">
          {filtros.map((f) => (
            <div key={f.variable} className="tb-filtros-slot" data-slot={f.variable} hidden={fuera.includes(f.variable)}>
              {control(f)}
            </div>
          ))}
          {fuera.length ? (
            <div className="tb-filtros-mas" ref={marcoMas}>
              <button type="button" className="tb-filtros-mas-boton" aria-expanded={abierto} aria-controls={idPanel} onClick={() => setAbierto((x) => !x)}>
                Más filtros
                {activosFuera ? <b className="tb-filtros-mas-n">{activosFuera}</b> : null}
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              {abierto ? (
                <div className="tb-filtros-mas-panel" id={idPanel} data-alinear={alinear}>
                  {filtros
                    .filter((f) => fuera.includes(f.variable))
                    .map((f) => (
                      <div key={f.variable} className="tb-filtros-mas-fila">
                        {control(f)}
                      </div>
                    ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : (
        <span className="tb-filtros-nada">Sin filtros declarados</span>
      )}
      {comparar}
      {activo.length ? (
        <button type="button" className="tb-filtros-quitar" onClick={() => alCambiar([])}>
          <X size={13} aria-hidden="true" />
          Quitar filtros
        </button>
      ) : null}
      {/* La ficha de lo resaltado va al final: aparece y se va sin mover los filtros. */}
      {resaltado}
    </div>
  );
}
