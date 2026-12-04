// Desplegables propios (port de `lista()`, `multiple()`, `abrirMenu`, `abrirMulti`, `situar` y del teclado del
// prototipo): el disparador es la píldora de la pieza; la lista se abre desde él, lo sigue al desplazarse y cabe en la
// pantalla. La de varias marca y desmarca sin cerrarse y se cierra con "Listo".
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "../../../../../vendor/lucide-react";
import type { Ruta } from "../tipos";
import { claveDe } from "./arbol";
import { useLienzo } from "./contexto";
import { elegidasCompletas, glifo, resumenVarias, tonoTipo, type Opcion } from "./opciones";

export function TipoIcono({ tipo }: { tipo: string }) {
  return <span className="tipo" style={{ "--t": tonoTipo(tipo) } as CSSProperties} aria-hidden="true">{glifo(tipo)}</span>;
}

/** Ubica el menú junto a su botón: abajo si cabe, arriba si hay más lugar, con alto máximo si no cabe entero. */
export function situar(m: HTMLElement, btn: HTMLElement): void {
  const r = btn.getBoundingClientRect();
  const libreAbajo = window.innerHeight - r.bottom - 14, libreArriba = r.top - 14;
  m.style.maxHeight = "";
  const alto = m.scrollHeight;
  m.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8))}px`;
  const arriba = libreAbajo < alto && libreArriba > libreAbajo;
  const cabe = Math.min(alto, arriba ? libreArriba : libreAbajo);
  if (cabe < alto) { m.style.maxHeight = `${Math.max(140, cabe)}px`; m.style.overflowY = "auto"; }
  const h = Math.min(alto, Math.max(140, cabe));
  m.style.top = `${arriba ? r.top - h - 6 : r.bottom + 6}px`;
  m.style.transformOrigin = arriba ? "bottom left" : "top left";
}

/** Cierra con un clic afuera y sigue a su botón al desplazarse; se cierra si el botón sale de la vista. */
export function useCapaAnclada(capa: RefObject<HTMLElement | null>, ancla: RefObject<HTMLElement | null>, cerrar: () => void, ubicar: (m: HTMLElement, b: HTMLElement) => void) {
  useEffect(() => {
    const fuera = (e: MouseEvent) => {
      const t = e.target as Node;
      if (capa.current?.contains(t) || ancla.current?.contains(t)) return;
      cerrar();
    };
    const desplazar = (e: Event) => {
      const m = capa.current, b = ancla.current;
      if (!m || e.target === m || (e.target instanceof Node && m.contains(e.target))) return;
      if (!b || !b.isConnected) return cerrar();
      const r = b.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return cerrar();
      ubicar(m, b);
    };
    document.addEventListener("mousedown", fuera);
    window.addEventListener("scroll", desplazar, true);
    return () => { document.removeEventListener("mousedown", fuera); window.removeEventListener("scroll", desplazar, true); };
  }, [capa, ancla, cerrar, ubicar]);
}

type PropsMenu = {
  ancla: RefObject<HTMLButtonElement | null>;
  etiqueta: string;
  opciones: Opcion[];
  elegidas: string[];
  varias: boolean;
  onElegir: (valor: string) => void;
  onCerrar: (volver: boolean) => void;
};

function MenuOpciones({ ancla, etiqueta, opciones, elegidas, varias, onElegir, onCerrar }: PropsMenu) {
  const id = useId();
  const capa = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const [activo, setActivo] = useState(() => Math.max(0, opciones.findIndex((o) => elegidas.includes(o.valor))));
  const ancho = varias || opciones.some((o) => o.pregunta || o.rotulo.length > 22);
  const cerrarSinVolver = useRef(() => onCerrar(false));
  cerrarSinVolver.current = () => onCerrar(false);
  const cerrar = useRef(() => cerrarSinVolver.current()).current;
  useCapaAnclada(capa, ancla, cerrar, situar);
  useLayoutEffect(() => {
    const m = capa.current, b = ancla.current;
    if (!m || !b) return;
    if (!varias) m.style.minWidth = `${Math.max(160, b.getBoundingClientRect().width)}px`;
    situar(m, b);
    lista.current?.focus();
  }, [ancla, varias]);
  useEffect(() => {
    const el = lista.current?.querySelectorAll<HTMLElement>("[role=option]")[activo];
    el?.scrollIntoView?.({ block: "nearest" });
  }, [activo]);
  const marcar = (i: number) => setActivo(opciones.length ? (i + opciones.length) % opciones.length : 0);
  const teclado = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); marcar(activo + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); marcar(activo - 1); }
    else if (e.key === "Home") { e.preventDefault(); marcar(0); }
    else if (e.key === "End") { e.preventDefault(); marcar(opciones.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); const o = opciones[activo]; if (o) onElegir(o.valor); }
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); onCerrar(true); }
    else if (e.key.length === 1) {
      const empieza = (o: Opcion) => o.rotulo.toLowerCase().startsWith(e.key.toLowerCase());
      const j = opciones.findIndex((o, i) => i > activo && empieza(o));
      const k = j >= 0 ? j : opciones.findIndex(empieza);
      if (k >= 0) marcar(k);
    }
  };
  const items = opciones.map((o, i) => {
    const sel = elegidas.includes(o.valor);
    const cls = [varias ? "op--multi" : "", o.pregunta ? "op--preg" : "", i === activo ? "activo" : ""].filter(Boolean).join(" ");
    return (
      <div key={o.valor} role="option" id={`${id}-op-${i}`} aria-selected={sel} className={cls || undefined}
        onMouseDown={(e) => e.preventDefault()} onClick={() => onElegir(o.valor)}>
        {varias && <span className="caja" aria-hidden="true">{sel && <Check size={12} strokeWidth={2.5} />}</span>}
        {o.pregunta && <TipoIcono tipo={o.pregunta.tipo} />}
        <span className="op__txt"><span>{o.rotulo}</span>{o.pregunta ? <small>{o.pregunta.nombre}</small> : varias ? <small>{o.valor}</small> : null}</span>
      </div>
    );
  });
  const listbox = (
    <div ref={lista} role="listbox" tabIndex={-1} aria-label={etiqueta} aria-multiselectable={varias || undefined}
      aria-activedescendant={opciones.length ? `${id}-op-${activo}` : undefined} onKeyDown={teclado}
      className={varias ? "multi__lista" : undefined}>
      {items}
    </div>
  );
  return createPortal(
    <div className="armador-capa armador-ambito">
      <div ref={capa} className={`menu${varias ? " menu--multi" : ""}${ancho ? " menu--ancho" : ""}`}>
        {listbox}
        {varias && (
          <div className="multi__pie">
            <span>{elegidas.length} {elegidas.length === 1 ? "elegida" : "elegidas"}</span>
            <button type="button" className="btn btn--listo" onClick={() => onCerrar(true)}>Listo</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

type PropsLista = { ruta: Ruta; campo: string; opciones: Opcion[]; valor: string | null | undefined; etiqueta: string };

/** Selector simple: el disparador muestra lo elegido (una pregunta, con su ícono y su enunciado). */
export function Lista({ ruta, campo, opciones, valor, etiqueta }: PropsLista) {
  const L = useLienzo();
  const btn = useRef<HTMLButtonElement>(null);
  const clave = claveDe([...ruta, campo]);
  const abierto = L.menu === clave;
  const o = opciones.find((x) => x.valor === valor);
  const actual = o?.rotulo ?? "Elegir";
  const largo = actual.length > 22 ? " dd--largo" : "";
  const alternar = () => { if (!L.soloLectura) L.acciones.abrirMenu(abierto ? null : clave); };
  const cerrar = (volver: boolean) => { L.acciones.abrirMenu(null); if (volver) btn.current?.focus(); };
  const comun = {
    ref: btn, type: "button" as const, "data-dd": clave, "aria-haspopup": "listbox" as const, "aria-expanded": abierto,
    "aria-label": `${etiqueta}: ${actual}`, onClick: alternar,
    onKeyDown: (e: KeyboardEvent) => { if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !abierto) { e.preventDefault(); alternar(); } },
  };
  return (
    <>
      {o?.pregunta ? (
        <button {...comun} className={`dd dd--preg ficha-preg${largo}`} style={{ "--t": tonoTipo(o.pregunta.tipo) } as CSSProperties} title={o.pregunta.nombre}>
          <TipoIcono tipo={o.pregunta.tipo} /><span className="dd__txt">{actual}</span><ChevronDown aria-hidden="true" />
        </button>
      ) : (
        <button {...comun} className={`dd${largo}`}>
          <span className="dd__txt">{actual}</span><ChevronDown aria-hidden="true" />
        </button>
      )}
      {abierto && (
        <MenuOpciones ancla={btn} etiqueta={etiqueta} opciones={opciones} elegidas={valor ? [valor] : []} varias={false}
          onElegir={(v) => { L.acciones.elegirOpcion(ruta, campo, v); cerrar(true); }} onCerrar={cerrar} />
      )}
    </>
  );
}

type PropsMultiple = { ruta: Ruta; campo: string; opciones: Opcion[]; valores: string[]; etiqueta: string; union: string };

/** Selector de varias: casilla por opción; la lista no se cierra al marcar. */
export function Multiple({ ruta, campo, opciones, valores, etiqueta, union }: PropsMultiple) {
  const L = useLienzo();
  const btn = useRef<HTMLButtonElement>(null);
  const sesion = useRef(0);
  const clave = claveDe([...ruta, campo]);
  const abierto = L.menu === clave;
  const preg = campo === "ps" || !!opciones[0]?.pregunta;
  const texto = resumenVarias(opciones, valores, union, preg ? "Elegir preguntas" : "Elegir opciones");
  const completo = elegidasCompletas(opciones, valores, union) || texto;
  const alternar = () => {
    if (L.soloLectura) return;
    if (!abierto) sesion.current += 1;
    L.acciones.abrirMenu(abierto ? null : clave);
  };
  const cerrar = (volver: boolean) => { L.acciones.abrirMenu(null); if (volver) btn.current?.focus(); };
  const marcar = (v: string) => {
    const siguiente = valores.includes(v) ? valores.filter((x) => x !== v) : [...valores, v];
    L.acciones.poner([...ruta, campo], siguiente, `varias:${clave}:${sesion.current}`);
  };
  return (
    <>
      <button ref={btn} type="button" className={`dd dd--multi${preg ? " dd--preg-multi" : ""}`} data-multi={clave}
        aria-haspopup="listbox" aria-expanded={abierto} aria-label={`${etiqueta}: ${completo}`} title={completo !== texto ? completo : undefined} onClick={alternar}
        onKeyDown={(e) => { if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !abierto) { e.preventDefault(); alternar(); } }}>
        {preg && valores.length > 0 && <span className="multi__n">{valores.length}</span>}
        <span className="dd__txt">{texto}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      {abierto && (
        <MenuOpciones ancla={btn} etiqueta={etiqueta} opciones={opciones} elegidas={valores} varias onElegir={marcar} onCerrar={cerrar} />
      )}
    </>
  );
}
