/**
 * Menú de una opción en Presentar (diseño del menú de una opción; prototipo aprobado, `menu-opcion.js`, capturas
 * `navaja/01` a `03`, `07b` y `09a`): se abre pegado a la opción pulsada, con una flecha hacia ella, y ofrece lo que se
 * puede hacer con esa respuesta (`modeloDelMenu.ts`). Va a tamaño de interfaz, no a escala de lámina.
 *
 * Menú (`menu`) con sus acciones (`menuitem`; las fichas de grupo y "Con el total", `menuitemradio`): las flechas las
 * recorren, Intro o Espacio eligen, la flecha a la derecha abre una lista y la de la izquierda vuelve; Esc cierra la
 * lista y después el menú (quien lo monta devuelve el foco a la opción); Tab lo cierra. Una acción que no aplica se ve
 * apagada y dice su causa debajo (en una ficha, al pasar el puntero y en su nombre accesible).
 *
 * Solo dibuja: el modelo y lo que hace cada acción los da quien lo monta. No pide nada al motor.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components` (lo monta la capacidad en vivo de la
 * app; el visor no lo carga).
 */

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeftRight, BarChartHorizontal, Bookmark, Check, ChevronLeft, ChevronRight, Filter, GitCompare, Maximize2, PencilLine, Sigma, Users, X } from "../../../../../vendor/lucide-react";
import { colocarMenu, type Rect } from "./colocacion";
import type { AccionDelMenu, HechoDelMenu, IconoDelMenu, ModeloDelMenu, SubmenuDelMenu } from "./modeloDelMenu";
import "./menu.css";

type Icono = typeof ArrowLeftRight;
const ICONOS: Readonly<Record<IconoDelMenu, Icono>> = {
  foco: Maximize2,
  comparar: ArrowLeftRight,
  total: Sigma,
  otra: GitCompare,
  filtro: Filter,
  resaltar: PencilLine,
  grafico: BarChartHorizontal,
  base: Users,
  guardar: Bookmark,
  quitar: X,
};

export type MenuDeOpcionProps = {
  modelo: ModeloDelMenu;
  /** La opción pulsada, el escenario y el contenedor del menú, en píxeles de pantalla. */
  ancla: Rect;
  limite: Rect;
  contenedor: Rect;
  /** Dónde se pulsó; con el teclado, `null`. */
  punto: { x: number; y: number } | null;
  alElegir: (h: HechoDelMenu) => void;
  /** Cierra el menú; `devolverFoco` pide volver a la opción (Esc), no un Tab. */
  alCerrar: (devolverFoco: boolean) => void;
  /**
   * Las acciones llevan su número y las teclas 1 a 9 eligen la de ese número (la lista de "Comparar por", prototipo de
   * comparar, "Comparación, 1 a 9"). Con el menú abierto, el número no es el de una escena.
   */
  numerado?: boolean;
};

export const VOLVER_AL_MENU = "Volver al menú";

const navegables = (raiz: HTMLElement | null): HTMLElement[] => (raiz ? [...raiz.querySelectorAll<HTMLElement>("[data-nav]")] : []);

export function MenuDeOpcion({ modelo, ancla, limite, contenedor, punto, alElegir, alCerrar, numerado = false }: MenuDeOpcionProps) {
  const id = useId();
  const menu = useRef<HTMLDivElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const [sub, setSub] = useState<{ clave: string; sub: SubmenuDelMenu } | null>(null);
  const [lugar, setLugar] = useState<{ lado: string; x: number; y: number; altoMaximo: number | null; flecha: number } | null>(null);
  const [desplaza, setDesplaza] = useState(false);
  const foco = useRef<number>(0);

  // El lugar se mide con el menú ya dibujado (ancho y alto por layout) y cada vez que cambia lo que muestra.
  useLayoutEffect(() => {
    const m = menu.current;
    const p = panel.current;
    if (!m || !p) return;
    p.style.maxHeight = "";
    const c = colocarMenu(ancla, limite, m.offsetWidth, p.offsetHeight, punto);
    if (c.altoMaximo !== null) p.style.maxHeight = `${c.altoMaximo}px`;
    setLugar({ lado: c.lado, x: c.x - contenedor.left, y: c.y - contenedor.top, altoMaximo: c.altoMaximo, flecha: c.flecha });
    setDesplaza(p.scrollHeight > p.clientHeight + 1);
    // ancla, limite y contenedor llegan nuevos en cada dibujo de quien monta: se mide por sus números.
  }, [sub, modelo, ancla.left, ancla.top, ancla.right, ancla.bottom, limite.left, limite.top, limite.right, limite.bottom, contenedor.left, contenedor.top, punto?.x, punto?.y]);

  // Al abrir y al cambiar de lista, el foco a la primera acción (en una lista, a la primera opción). Hasta tener su lugar
  // el menú está oculto y un navegador no da el foco a algo oculto: se enfoca ya colocado.
  const colocado = lugar !== null;
  useLayoutEffect(() => {
    if (!colocado) return;
    const l = navegables(panel.current);
    const i = sub && l.length > 1 ? 1 : 0;
    foco.current = i;
    l[i]?.focus({ preventScroll: true });
  }, [sub, colocado]);

  const enfocar = (i: number) => {
    const l = navegables(panel.current);
    if (!l.length) return;
    const k = ((i % l.length) + l.length) % l.length;
    foco.current = k;
    l[k].focus({ preventScroll: true });
  };
  const actual = () => navegables(panel.current).findIndex((n) => n === document.activeElement);

  /** Las acciones de la lista en su orden, las que llevan número con `numerado`. */
  const numeradas = modelo.grupos.filter((g) => g.clave !== "quitar").flatMap((g) => g.acciones);
  const elegir = (a: AccionDelMenu) => {
    if (a.causa !== null && !a.pulsada) return;
    if (a.sub) {
      setSub({ clave: a.clave, sub: a.sub });
      return;
    }
    if (a.hecho) alElegir(a.hecho);
  };

  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = actual();
    const activo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const enFicha = activo?.dataset.ficha === "si";
    let atendida = true;
    if (e.key === "ArrowDown") enfocar(i + 1);
    else if (e.key === "ArrowUp") enfocar(i - 1);
    else if (e.key === "ArrowRight" && enFicha) enfocar(i + 1);
    else if (e.key === "ArrowLeft" && enFicha) enfocar(i - 1);
    else if (e.key === "ArrowLeft" && sub) setSub(null);
    else if (e.key === "ArrowRight" && activo?.getAttribute("aria-haspopup") === "menu") activo.click();
    else if (numerado && !sub && /^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const a = numeradas[Number(e.key) - 1];
      if (a) elegir(a);
    } else if (e.key === "Home") enfocar(0);
    else if (e.key === "End") enfocar(-1);
    else if (e.key === "Escape") {
      if (sub) setSub(null);
      else alCerrar(true);
    } else if (e.key === "Tab") {
      atendida = false;
      alCerrar(false);
    } else atendida = false;
    if (atendida) e.preventDefault();
    // Las teclas del menú no llegan a la presentación (ni Esc, ni las flechas, ni Espacio).
    e.stopPropagation();
  };

  const boton = (a: AccionDelMenu, clase: "tb-menu-item" | "tb-menu-ficha", yaDicha: string | null = null) => {
    const apagada = a.causa !== null && !a.pulsada;
    const numero = numerado && !sub && clase === "tb-menu-item" ? numeradas.indexOf(a) + 1 : 0;
    const Icono = a.icono ? ICONOS[a.icono] : null;
    const radio = a.pulsada !== undefined;
    return (
      <button
        key={a.clave}
        type="button"
        className={clase}
        role={radio ? "menuitemradio" : "menuitem"}
        aria-checked={radio ? Boolean(a.pulsada) : undefined}
        aria-disabled={apagada || undefined}
        aria-haspopup={a.sub ? "menu" : undefined}
        title={a.causa ?? undefined}
        data-nav=""
        data-ficha={clase === "tb-menu-ficha" ? "si" : undefined}
        aria-keyshortcuts={numero > 0 && numero <= 9 ? String(numero) : undefined}
        tabIndex={-1}
        onClick={() => elegir(a)}
      >
        {Icono ? <Icono size={15} aria-hidden="true" className="tb-menu-ico" /> : null}
        <span className="tb-menu-txt">{a.texto}</span>
        {apagada && a.causa ? <span className={clase === "tb-menu-item" && a.causa !== yaDicha ? "tb-menu-causa" : "tb-solo-lector"}>{clase === "tb-menu-item" && a.causa !== yaDicha ? a.causa : `, ${a.causa}`}</span> : null}
        {a.pulsada && clase === "tb-menu-item" ? <Check size={14} aria-hidden="true" className="tb-menu-ico is-elegida" /> : null}
        {a.sub && !apagada ? <ChevronRight size={14} aria-hidden="true" className="tb-menu-ico is-fin" /> : null}
        {numero > 0 && numero <= 9 ? <kbd className="tb-menu-num" aria-hidden="true">{numero}</kbd> : null}
      </button>
    );
  };

  const c = modelo.cabecera;
  return (
    <div
      ref={menu}
      className="tb-menu"
      role="menu"
      aria-label={c.titulo}
      aria-orientation="vertical"
      data-lado={lugar?.lado ?? "abajo"}
      style={{ left: `${lugar?.x ?? -9999}px`, top: `${lugar?.y ?? -9999}px`, visibility: lugar ? undefined : "hidden" }}
      onKeyDown={tecla}
    >
      <i
        className="tb-menu-flecha"
        aria-hidden="true"
        style={lugar?.lado === "derecha" || lugar?.lado === "izquierda" ? { top: `${lugar.flecha}px` } : { left: `${lugar?.flecha ?? 20}px` }}
      />
      <div ref={panel} className={`tb-menu-panel${desplaza ? " is-desplaza" : ""}`}>
        {sub ? (
          <>
            <div className="tb-menu-cab is-sub">
              <button type="button" className="tb-menu-volver" aria-label={VOLVER_AL_MENU} data-nav="" tabIndex={-1} onClick={() => setSub(null)}>
                <ChevronLeft size={15} aria-hidden="true" />
              </button>
              <div className="tb-menu-cab-txt">
                <b>{sub.sub.titulo}</b>
                <span>{c.titulo}</span>
              </div>
            </div>
            <div className="tb-menu-grupo" role="group" aria-label={sub.sub.titulo}>
              {(sub.sub.acciones ?? []).map((a) => boton(a, "tb-menu-item"))}
              {sub.sub.datos ? (
                <dl className="tb-menu-datos">
                  {sub.sub.datos.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <div className="tb-menu-cab" id={`${id}-cab`}>
              <div className="tb-menu-cab-txt">
                <b>{c.titulo}</b>
                {c.detalle ? <span>{c.detalle}</span> : null}
                {c.extra ? <span>{c.extra}</span> : null}
              </div>
              {c.valor ? <span className="tb-menu-cab-valor">{c.valor}</span> : null}
            </div>
            {modelo.grupos.map((g) => (
              <div key={g.clave} className={`tb-menu-grupo${g.principal ? " is-principal" : ""}`} role="group" aria-label={g.rotulo}>
                {g.rotulo ? (
                  <p className="tb-menu-rotulo" aria-hidden="true">
                    {g.principal ? <ArrowLeftRight size={14} aria-hidden="true" /> : null}
                    {g.rotulo}
                  </p>
                ) : null}
                {g.fichas?.length ? <div className="tb-menu-fichas">{g.fichas.map((a) => boton(a, "tb-menu-ficha"))}</div> : null}
                {g.aviso ? <p className="tb-menu-aviso">{g.aviso}</p> : null}
                {g.acciones.map((a) => boton(a, "tb-menu-item", g.aviso ?? null))}
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
