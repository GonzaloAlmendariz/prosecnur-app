/**
 * Las fichas de un gráfico comparado junto a "Comparar por" (diseño de comparar gráficos, 3.2 y 3.4; prototipo
 * `navegador.js` y `ver-como.js`, capturas `02-barras-sexo`, `05-ver-*` y `05-grupos`): la de la forma ("Barras
 * pegadas") y la de los grupos ("2 grupos", "12 de 16 grupos"). Cada una es un botón entero que abre su menú debajo,
 * a tamaño de interfaz, con el material de los menús de la sala (`opcion/menu.css`).
 *
 * - Forma: cada forma de la lista con su miniatura y su nombre; la automática lo dice; la que se ve, marcada; las que
 *   no se pueden, apagadas con su causa a la vista. Elegir una cierra el menú y el gráfico cambia con la animación.
 * - Grupos: casillas de todos los grupos en el orden del cuestionario, con sus casos; el menú sigue abierto al marcar.
 *
 * Teclado: flechas arriba y abajo, Inicio y Fin recorren; Intro y Espacio eligen; Esc cierra y devuelve el foco a la
 * ficha; Tab cierra. Las teclas no llegan a la presentación.
 *
 * Lo montan la capacidad en vivo de la app y Armar, que escribe lo elegido en la entrada (el visor no lo usa). Sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BarChartHorizontal, Check, ChevronDown, Users } from "../../../../../vendor/lucide-react";
import type { FormaDeComparar } from "../../escenas/formaComparada";
import { ControlDeReparto } from "../../bloques/comparado/reparto/ControlDeReparto";
import { colocarMenu, type Rect } from "../opcion/colocacion";
import { ContextoDeFormas } from "./formasEnVivo";
import { motivoDelReparto } from "./repartoDeLaSala";
import {
  alternarGrupo,
  eleccionConForma,
  eleccionConGrupos,
  formaLlena,
  formasDeLaLista,
  gruposDeLaLista,
  gruposLlenos,
  hayFichaDeForma,
  reservaDeLaForma,
  textoDeLaForma,
  textoDeLosGrupos,
  type EleccionDeForma,
  type OfertaDeForma,
} from "./modeloDeForma";
import "../opcion/menu.css";
import "./fichas.css";

// --- Miniaturas (prototipo, `ver-como.js`, `MINI`) -----------------------------------------------------------------

const b = (x: number, y: number, w: number, h: number, o = 1, k = `${x}-${y}`) => <rect key={k} x={x} y={y} width={w} height={h} rx="1" opacity={o} />;
const c = (x: number, y: number, r: number, o = 1) => <circle key={`c${x}-${y}`} cx={x} cy={y} r={r} opacity={o} />;
const l = (d: string, o = 1) => <path key={d} d={d} fill="none" stroke="currentColor" strokeWidth="2" opacity={o} strokeLinejoin="round" />;
const anillo = (x: number, r: number) => (
  <g key={`a${x}`}>
    <circle cx={x} cy="13" r={r} fill="none" stroke="currentColor" strokeWidth="3.4" opacity=".35" />
    <path d={`M${x} ${13 - r}A${r} ${r} 0 0 1 ${x} ${13 + r}`} fill="none" stroke="currentColor" strokeWidth="3.4" />
  </g>
);
const CALOR = [0.25, 0.9, 0.5, 0.35, 0.7, 0.4, 0.85, 0.3, 0.5, 0.65, 0.25, 0.9];
const rejilla = [0, 1, 2].flatMap((i) => [0, 1, 2, 3].map((j) => b(5 + j * 9, 3 + i * 7, 8, 6, CALOR[i * 4 + j], `r${i}${j}`)));

const MINIATURAS: Readonly<Partial<Record<FormaDeComparar, ReactNode>>> = {
  donas: [anillo(12, 6.5), anillo(32, 6.5)],
  pegadas: [b(4, 4, 30, 4), b(4, 8.6, 18, 4, 0.45), b(4, 15, 20, 4), b(4, 19.6, 27, 4, 0.45)],
  puntos: [b(4, 6, 36, 1, 0.35), c(16, 6.5, 3), c(30, 6.5, 3, 0.5), b(4, 18, 36, 1, 0.35, "p2"), c(22, 18.5, 3), c(33, 18.5, 3, 0.5)],
  apiladas: [3, 10, 17].flatMap((y, i) => [b(4, y, 12 - i * 2, 5.5), b(17 - i * 2, y, 12 + i, 5.5, 0.55), b(30 - i, y, 10 + i, 5.5, 0.28)]),
  calor: rejilla,
  calorGirado: rejilla,
  tabla: [b(4, 4, 36, 2), b(4, 10, 36, 1, 0.4), b(4, 15, 36, 1, 0.4), b(4, 20, 36, 1, 0.4), b(28, 8, 2, 14, 0.3)],
  cifras: [
    <text key="a" x="12" y="19" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor">
      51
    </text>,
    <text key="b" x="33" y="19" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor">
      38
    </text>,
  ],
  lista: [b(4, 3, 30, 3.4), b(4, 9, 21, 3.4), b(4, 15, 26, 3.4), b(4, 21, 16, 3.4), b(24, 1, 1.4, 25, 0.5)],
  superpuestas: [l("M4 18 14 12 26 15 40 6"), l("M4 12 14 17 26 9 40 14", 0.45)],
  paneles: [b(4, 4, 16, 18, 0.4), b(24, 4, 16, 18, 0.8)],
  emparejados: [c(10, 8, 3), c(26, 18, 3, 0.5), l("M10 8 26 18", 0.4)],
};

/** La miniatura de una forma (también la usa el menú de esfera en "Ver como"). */
export function Miniatura({ forma }: { forma: FormaDeComparar }) {
  return (
    <svg className="tb-ficha-mini" viewBox="0 0 44 26" aria-hidden="true" focusable="false">
      {MINIATURAS[forma] ?? MINIATURAS.pegadas}
    </svg>
  );
}

// --- Menú de una ficha ------------------------------------------------------------------------------------------------

type ItemDelMenu = { clave: string; texto: string; detalle: string | null; causa: string | null; marcado: boolean; forma?: FormaDeComparar };

type MenuDeFichaProps = {
  ancla: HTMLElement;
  titulo: string;
  items: readonly ItemDelMenu[];
  /** Casillas: el menú sigue abierto al marcar. */
  multiple: boolean;
  alElegir: (clave: string) => void;
  /** `devolverFoco`: Esc o elegir en un menú de una sola opción; un Tab o un clic fuera, no. */
  alCerrar: (devolverFoco: boolean) => void;
};

const rectDe = (e: Element): Rect => {
  const r = e.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
};

function MenuDeFicha({ ancla, titulo, items, multiple, alElegir, alCerrar }: MenuDeFichaProps) {
  const menu = useRef<HTMLDivElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const [lugar, setLugar] = useState<{ x: number; y: number; lado: string; flecha: number } | null>(null);
  const [desplaza, setDesplaza] = useState(false);
  const marco = ancla.closest<HTMLElement>(".tb-esc-marco");
  const cerrarRef = useRef(alCerrar);
  cerrarRef.current = alCerrar;

  useLayoutEffect(() => {
    const m = menu.current;
    const p = panel.current;
    if (!m || !p || !marco) return;
    p.style.maxHeight = "";
    const limite = rectDe(marco);
    const k = colocarMenu(rectDe(ancla), limite, m.offsetWidth, p.offsetHeight, null);
    if (k.altoMaximo !== null) p.style.maxHeight = `${k.altoMaximo}px`;
    setLugar({ x: k.x - limite.left, y: k.y - limite.top, lado: k.lado, flecha: k.flecha });
    setDesplaza(p.scrollHeight > p.clientHeight + 1);
  }, [ancla, marco, items.length]);

  // Colocado, el foco va a la marcada (o a la primera); en un menú que sigue abierto, se queda donde estaba.
  const colocado = lugar !== null;
  useLayoutEffect(() => {
    if (!colocado) return;
    const botones = [...(panel.current?.querySelectorAll<HTMLElement>("[data-nav]") ?? [])];
    (botones.find((x) => x.getAttribute("aria-checked") === "true") ?? botones[0])?.focus({ preventScroll: false });
  }, [colocado]);

  // Un clic fuera del menú y de su ficha lo cierra.
  useEffect(() => {
    const fuera = (e: PointerEvent) => {
      const t = e.target instanceof Node ? e.target : null;
      if (t && (menu.current?.contains(t) || ancla.contains(t))) return;
      cerrarRef.current(false);
    };
    document.addEventListener("pointerdown", fuera, true);
    return () => document.removeEventListener("pointerdown", fuera, true);
  }, [ancla]);

  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const botones = [...(panel.current?.querySelectorAll<HTMLElement>("[data-nav]") ?? [])];
    const i = botones.findIndex((x) => x === document.activeElement);
    const ir = (j: number) => botones[((j % botones.length) + botones.length) % botones.length]?.focus();
    let atendida = true;
    if (e.key === "ArrowDown") ir(i + 1);
    else if (e.key === "ArrowUp") ir(i - 1);
    else if (e.key === "Home") ir(0);
    else if (e.key === "End") ir(-1);
    else if (e.key === "Escape") alCerrar(true);
    else if (e.key === "Tab") {
      atendida = false;
      alCerrar(false);
    } else atendida = false;
    if (atendida) e.preventDefault();
    // Las teclas del menú no llegan a la presentación (ni Esc, ni las flechas, ni Espacio).
    e.stopPropagation();
  };

  if (!marco) return null;
  return createPortal(
    <div
      ref={menu}
      className="tb-menu tb-ficha-menu"
      role="menu"
      aria-label={titulo}
      aria-orientation="vertical"
      data-lado={lugar?.lado ?? "abajo"}
      style={{ left: `${lugar?.x ?? -9999}px`, top: `${lugar?.y ?? -9999}px`, visibility: lugar ? undefined : "hidden" }}
      onKeyDown={tecla}
    >
      <i className="tb-menu-flecha" aria-hidden="true" style={lugar?.lado === "derecha" || lugar?.lado === "izquierda" ? { top: `${lugar.flecha}px` } : { left: `${lugar?.flecha ?? 20}px` }} />
      <div ref={panel} className={`tb-menu-panel${desplaza ? " is-desplaza" : ""}`}>
        <div className="tb-menu-grupo">
          {items.map((it) => {
            const apagada = it.causa !== null;
            const linea = apagada ? it.causa : it.detalle;
            return (
              <button
                key={it.clave}
                type="button"
                className="tb-menu-item tb-ficha-item"
                role={multiple ? "menuitemcheckbox" : "menuitemradio"}
                aria-checked={it.marcado}
                aria-disabled={apagada || undefined}
                data-nav=""
                tabIndex={-1}
                onClick={() => {
                  if (apagada) return;
                  alElegir(it.clave);
                  if (!multiple) alCerrar(true);
                }}
              >
                {it.forma ? <Miniatura forma={it.forma} /> : null}
                <span className="tb-ficha-item-txt">
                  <span className="tb-menu-txt">{it.texto}</span>
                  {linea ? <small className={apagada ? "tb-ficha-item-causa" : "tb-ficha-item-detalle"}>{linea}</small> : null}
                </span>
                {it.marcado ? <Check size={15} aria-hidden="true" className="tb-menu-ico is-elegida" /> : <i className="tb-ficha-item-hueco" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    marco,
  );
}

// --- Las fichas -------------------------------------------------------------------------------------------------------

type FichaProps = { oferta: OfertaDeForma; eleccion: EleccionDeForma | null; elegir: (e: EleccionDeForma | null) => void };

function Ficha({ clave, texto, reserva, llena, icono, menu }: { clave: string; texto: string; reserva?: string; llena: boolean; icono: ReactNode; menu: (ancla: HTMLElement, cerrar: (foco: boolean) => void) => ReactNode }) {
  const boton = useRef<HTMLButtonElement | null>(null);
  const [abierta, setAbierta] = useState(false);
  const cerrar = (foco: boolean) => {
    setAbierta(false);
    if (foco) boton.current?.focus({ preventScroll: true });
  };
  return (
    <>
      <button
        ref={boton}
        type="button"
        className="tb-esc-cond"
        data-ficha={clave}
        data-llena={llena ? "" : undefined}
        aria-label={texto}
        aria-haspopup="menu"
        aria-expanded={abierta}
        title={texto}
        onClick={() => setAbierta((a) => !a)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" || abierta) return;
          e.preventDefault();
          e.stopPropagation();
          setAbierta(true);
        }}
      >
        {icono}
        <span className="tb-esc-cond-txt" data-reserva={reserva}>
          {texto}
        </span>
        <ChevronDown aria-hidden="true" className="is-fin" />
      </button>
      {abierta && boton.current ? menu(boton.current, cerrar) : null}
    </>
  );
}

export function FichaDeForma({ oferta, eleccion, elegir }: FichaProps) {
  if (!hayFichaDeForma(oferta)) return null;
  const lista = formasDeLaLista(oferta);
  return (
    <Ficha
      clave="forma"
      texto={textoDeLaForma(oferta)}
      reserva={reservaDeLaForma(oferta)}
      llena={formaLlena(oferta)}
      icono={<BarChartHorizontal aria-hidden="true" />}
      menu={(ancla, cerrar) => (
        <MenuDeFicha
          ancla={ancla}
          titulo="Ver como"
          multiple={false}
          items={lista.map((f) => ({ clave: f.forma, texto: f.nombre, detalle: f.automatica ? "Automática" : null, causa: f.causa, marcado: f.marcada, forma: f.forma }))}
          alElegir={(k) => {
            const f = lista.find((x) => x.forma === k);
            if (f) elegir(eleccionConForma(eleccion, oferta.variable, f));
          }}
          alCerrar={cerrar}
        />
      )}
    />
  );
}

export function FichaDeGrupos({ oferta, eleccion, elegir }: FichaProps) {
  if (oferta.grupos.length < 2) return null;
  return (
    <Ficha
      clave="grupos"
      texto={textoDeLosGrupos(oferta)}
      llena={gruposLlenos(oferta)}
      icono={<Users aria-hidden="true" />}
      menu={(ancla, cerrar) => (
        <MenuDeFicha
          ancla={ancla}
          titulo="Grupos"
          multiple
          items={gruposDeLaLista(oferta).map((g) => ({ clave: g.codigo, texto: g.etiqueta, detalle: g.detalle, causa: g.causa, marcado: g.marcado }))}
          alElegir={(cod) => elegir(eleccionConGrupos(eleccion, oferta.variable, alternarGrupo(oferta, cod)))}
          alCerrar={cerrar}
        />
      )}
    />
  );
}

/** Las dos fichas de un gráfico comparado, con lo que comparte el escenario en vivo. `null` fuera de él. */
export function FichasDeComparado({ clave }: { clave: string | null }) {
  const formas = useContext(ContextoDeFormas);
  const oferta = clave ? formas?.ofertas[clave] : undefined;
  if (!formas || !oferta || !clave) return null;
  const e = formas.elecciones[clave];
  const eleccion = e && e.variable === oferta.variable ? e : null;
  const elegir = (x: EleccionDeForma | null) => formas.elegir(clave, x);
  return (
    <>
      <FichaDeForma oferta={oferta} eleccion={eleccion} elegir={elegir} />
      <FichaDeGrupos oferta={oferta} eleccion={eleccion} elegir={elegir} />
    </>
  );
}

/**
 * El control de tres pasos del reparto (Gráfico, Ambos, Tabla) del gráfico comparado en foco, al final de la fila de
 * fichas. Solo si la sala lleva el reparto en su paso; donde el gráfico no tiene tabla al lado, apagado con su causa.
 */
export function RepartoDeComparado({ clave }: { clave: string | null }) {
  const formas = useContext(ContextoDeFormas);
  const oferta = clave ? formas?.ofertas[clave] : undefined;
  const reparto = formas?.reparto ?? null;
  if (!oferta || !reparto) return null;
  return <ControlDeReparto pedido={reparto.pedido ?? "ambos"} alElegir={reparto.elegir} motivo={motivoDelReparto(oferta)} />;
}

/** La clave del gráfico en foco cuyas fichas van en la fila del foco: el primero comparado. */
export function useClaveEnFoco(): string | null {
  const formas = useContext(ContextoDeFormas);
  if (!formas?.foco) return null;
  return formas.foco.find((k) => formas.ofertas[k] !== undefined) ?? null;
}
