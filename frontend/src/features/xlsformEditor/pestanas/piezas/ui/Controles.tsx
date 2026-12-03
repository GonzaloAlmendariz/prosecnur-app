// Controles numéricos visuales (port de `cifra()`, `rangoVisual()`, `puntos()` y de los decimales de "redondear"):
// sin flechas nativas. La cifra se arrastra de lado a lado, se escribe con un clic y responde a las flechas.
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { Ruta } from "../tipos";
import { claveDe } from "./arbol";
import { useLienzo } from "./contexto";

type PropsCifra = { ruta: Ruta; valor: number | string | undefined; etiqueta: string; min?: number; max?: number };

const acotar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function Cifra({ ruta, valor, etiqueta, min = -1e9, max = 1e9 }: PropsCifra) {
  const L = useLienzo();
  const [editando, setEditando] = useState(false);
  const arr = useRef<{ x: number; v: number; movio: boolean; grupo: string } | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const clave = claveDe(ruta);
  const v = Number(valor ?? 0);
  const fijar = (n: number, grupo: string, entero = false) => {
    const r = acotar(entero ? Math.round(n) : Math.round(n * 1000) / 1000, min, max);
    if (r !== v) L.acciones.poner(ruta, r, grupo);
  };
  if (editando) {
    const terminar = (el: HTMLInputElement, ok: boolean) => {
      setEditando(false);
      const n = Number(el.value.replace(",", ".").replace("−", "-"));
      if (ok && el.value.trim() !== "" && Number.isFinite(n)) fijar(n, `cifra:${clave}:escrita`);
    };
    return (
      <input className="cifra editando" inputMode="decimal" defaultValue={String(valor ?? "")} aria-label={etiqueta} autoFocus
        onFocus={(e) => e.currentTarget.select()} onBlur={(e) => terminar(e.currentTarget, true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); terminar(e.currentTarget, true); }
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setEditando(false); }
        }} />
    );
  }
  const abajo = (e: PointerEvent<HTMLSpanElement>) => {
    if (L.soloLectura) return;
    arr.current = { x: e.clientX, v, movio: false, grupo: `cifra:${clave}:${Date.now()}` };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const mueve = (e: PointerEvent<HTMLSpanElement>) => {
    const a = arr.current;
    if (!a) return;
    const dx = e.clientX - a.x;
    if (Math.abs(dx) > 3) { a.movio = true; setArrastrando(true); fijar(a.v + Math.round(dx / 6), a.grupo, true); }
  };
  const arriba = () => {
    const a = arr.current;
    arr.current = null;
    setArrastrando(false);
    if (a && !a.movio) setEditando(true);
  };
  const teclado = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (L.soloLectura) return;
    const paso = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowUp" || e.key === "ArrowRight") { e.preventDefault(); fijar(v + paso, `cifra:${clave}:teclas`); }
    if (e.key === "ArrowDown" || e.key === "ArrowLeft") { e.preventDefault(); fijar(v - paso, `cifra:${clave}:teclas`); }
    if (e.key === "Enter") { e.preventDefault(); setEditando(true); }
  };
  return (
    <span className={`cifra${arrastrando ? " arrastrando" : ""}`} role="spinbutton" tabIndex={0} data-cifra={clave}
      aria-valuenow={v} aria-valuemin={min > -1e9 ? min : undefined} aria-valuemax={max < 1e9 ? max : undefined}
      aria-label={etiqueta} title="Arrastrar de lado a lado o escribir"
      onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={arriba} onKeyDown={teclado}>
      {String(valor ?? 0)}
    </span>
  );
}

/** Escala de la barra: el próximo número redondo por encima de 1.25 veces el máximo. */
export const escalaDe = (hi: number): number => {
  const t = Math.max(10, hi * 1.25);
  const p = 10 ** Math.floor(Math.log10(t));
  return Math.ceil(t / p) * p;
};

/** Barra de rango con dos manijas: dibuja el intervalo que se acepta. */
export function Rango({ ruta, lo, hi }: { ruta: Ruta; lo: number; hi: number }) {
  const L = useLienzo();
  const fijo = useRef<{ tope: number; grupo: string } | null>(null);
  const [activa, setActiva] = useState(false);
  const tope = fijo.current?.tope ?? escalaDe(Math.max(lo, hi));
  const mover = (m: "lo" | "hi", v: number, grupo: string) => {
    if (m === "lo") L.acciones.poner([...ruta, "lo", "v"], Math.min(Math.max(0, v), hi), grupo);
    else L.acciones.poner([...ruta, "hi", "v"], Math.max(v, lo), grupo);
  };
  const manija = (m: "lo" | "hi", valor: number) => (
    <span className="rango__mango" role="slider" tabIndex={0} data-m={m} aria-label={m === "lo" ? "Desde" : "Hasta"}
      aria-valuemin={0} aria-valuemax={tope} aria-valuenow={valor}
      onPointerDown={(e) => {
        if (L.soloLectura) return;
        e.preventDefault();
        fijo.current = { tope, grupo: `rango:${claveDe(ruta)}:${Date.now()}` };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        e.currentTarget.focus();
        setActiva(true);
      }}
      onPointerMove={(e) => {
        const f = fijo.current, caja = e.currentTarget.parentElement?.getBoundingClientRect();
        if (!f || !caja || !caja.width) return;
        mover(m, Math.round(acotar((e.clientX - caja.left) / caja.width, 0, 1) * f.tope), f.grupo);
      }}
      onPointerUp={() => { fijo.current = null; setActiva(false); }}
      onKeyDown={(e) => {
        if (L.soloLectura) return;
        const paso = e.shiftKey ? 10 : 1;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); mover(m, valor + paso, `rango:${claveDe(ruta)}:teclas`); }
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); mover(m, Math.max(0, valor - paso), `rango:${claveDe(ruta)}:teclas`); }
      }} />
  );
  const estilo = { "--a": `${Math.min(100, (lo / tope) * 100)}%`, "--b": `${Math.min(100, (hi / tope) * 100)}%` } as CSSProperties;
  return (
    <span className={`rango${activa ? " activa" : ""}`} data-rango={claveDe(ruta)} style={estilo}>
      <span className="rango__pista" />
      <span className="rango__tramo" />
      {manija("lo", lo)}
      {manija("hi", hi)}
    </span>
  );
}

/** Puntos, uno por opción de la lista: se elige cuántas con un clic. */
export function Puntos({ ruta, n, total }: { ruta: Ruta; n: number; total: number }) {
  const L = useLienzo();
  return (
    <>
      <span className="puntos" role="radiogroup" aria-label="Cantidad de opciones">
        {Array.from({ length: total }, (_, j) => j + 1).map((i) => (
          <button key={i} type="button" role="radio" className={`punto${i <= n ? " lleno" : ""}`} aria-checked={i === n}
            aria-label={`${i} ${i === 1 ? "opción" : "opciones"}`} onClick={() => L.acciones.poner([...ruta, "n"], i)} />
        ))}
      </span>
      <span>{n} {n === 1 ? "opción" : "opciones"}</span>
    </>
  );
}

/** Decimales de "redondear": 0, 1 o 2, en un segmentado. */
export function Decimales({ ruta, n }: { ruta: Ruta; n: number }) {
  const L = useLienzo();
  return (
    <span className="tramo">
      <span>a</span>
      <span className="segm segm--mini" role="group" aria-label="Decimales">
        {[0, 1, 2].map((d) => (
          <button key={d} type="button" aria-pressed={n === d} onClick={() => L.acciones.poner([...ruta, "n"], d)}>{d}</button>
        ))}
      </span>
      <span>{n === 1 ? "decimal" : "decimales"}</span>
    </span>
  );
}

/** Texto libre de una pieza ("un texto", el separador de "juntar", la tabla externa). */
export function TextoLibre({ ruta, valor, etiqueta, clase = "txt" }: { ruta: Ruta; valor: string; etiqueta: string; clase?: string }) {
  const L = useLienzo();
  return (
    <input className={clase} value={valor} aria-label={etiqueta} readOnly={L.soloLectura}
      onChange={(e) => L.acciones.poner(ruta, e.target.value, `texto:${claveDe(ruta)}`)} />
  );
}
