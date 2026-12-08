// Controles numéricos visuales (port de `cifra()`, `rangoVisual()`, `puntos()` y de los decimales de "redondear"):
// sin flechas nativas. La cifra se arrastra de lado a lado, se escribe con un clic y responde a las flechas.
// Una cifra sin escribir (las piezas nacen así) es un campo vacío, listo para teclear: no muestra 0 ni marca puntos ni
// decimales, y cuenta como por completar hasta que el analista la escribe.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { Ruta } from "../tipos";
import { claveDe, nodoEn, type Raices } from "./arbol";
import { useLienzo } from "./contexto";

type PropsCifra = { ruta: Ruta; valor: number | string | undefined; etiqueta: string; min?: number; max?: number };

const acotar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** La cifra escrita, o null si el campo está vacío. */
export function cifraEscrita(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor !== "string" || valor.trim() === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

/**
 * Cantidad de la pieza en `ruta` (su campo `n`) leída del árbol: la frase de la pieza pasa un valor de respaldo, que
 * solo se usa si la pieza no está en el lienzo.
 */
function cantidadEn(raices: Raices, ruta: Ruta, respaldo: number): number | null {
  const nodo = nodoEn(raices, ruta);
  return nodo ? cifraEscrita(nodo.n) : respaldo;
}

export function Cifra({ ruta, valor, etiqueta, min = -1e9, max = 1e9 }: PropsCifra) {
  const L = useLienzo();
  const [editando, setEditando] = useState(false);
  const arr = useRef<{ x: number; v: number; movio: boolean; grupo: string } | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const span = useRef<HTMLSpanElement>(null);
  const volverFoco = useRef(false);
  const clave = claveDe(ruta);
  const escrita = cifraEscrita(valor);
  const v = escrita ?? 0;
  useEffect(() => {
    if (!volverFoco.current || !span.current) return;
    volverFoco.current = false;
    span.current.focus();
  });
  const fijar = (n: number, grupo: string, entero = false) => {
    const r = acotar(entero ? Math.round(n) : Math.round(n * 1000) / 1000, min, max);
    if (escrita === null || r !== v) L.acciones.poner(ruta, r, grupo);
  };
  if (editando || escrita === null) {
    const terminar = (el: HTMLInputElement, ok: boolean, foco: boolean) => {
      setEditando(false);
      const n = Number(el.value.replace(",", ".").replace("−", "-"));
      if (ok && el.value.trim() !== "" && Number.isFinite(n)) {
        volverFoco.current = foco;
        fijar(n, `cifra:${clave}:escrita`);
      } else if (escrita === null) {
        // Lo que no es una cifra no queda a la vista como si estuviera escrito: el campo vuelve a vacío.
        el.value = "";
      }
    };
    return (
      <input className="cifra editando" inputMode="decimal"
        defaultValue={escrita === null ? "" : String(valor)} aria-label={etiqueta} autoFocus={editando} data-cifra={clave}
        readOnly={L.soloLectura} onFocus={(e) => e.currentTarget.select()} onBlur={(e) => terminar(e.currentTarget, true, false)}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); terminar(e.currentTarget, true, true); }
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            if (escrita === null) { e.currentTarget.value = ""; e.currentTarget.blur(); } else setEditando(false);
          }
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
    <span ref={span} className={`cifra${arrastrando ? " arrastrando" : ""}`} role="spinbutton" tabIndex={0} data-cifra={clave}
      aria-valuenow={v} aria-valuemin={min > -1e9 ? min : undefined} aria-valuemax={max < 1e9 ? max : undefined}
      aria-label={etiqueta} title="Arrastrar de lado a lado o escribir"
      onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={arriba} onKeyDown={teclado}>
      {String(valor)}
    </span>
  );
}

/**
 * Extremos de la barra para un intervalo: desde 0 si el mínimo no es negativo, y hasta el máximo más un margen de 15 %
 * del ancho del intervalo (al menos 1). Así las manijas quedan cerca de los extremos y se leen como los dos números
 * de la frase (hallazgo 35, 2026-12-08: "entre 1 y 20" dejaba la manija derecha al 67 % de una pista de 0 a 30, sin
 * escala a la vista). Con un mínimo negativo y un máximo positivo la barra es simétrica, para que el cero quede al
 * centro. Durante un arrastre la escala queda fija; al soltar se recalcula y deja lugar para seguir.
 */
export function escalaRango(lo: number, hi: number): { min: number; max: number } {
  const a = Math.min(lo, hi);
  const b = Math.max(lo, hi);
  const margen = Math.max(1, Math.round((b - a) * 0.15));
  if (a < 0 && b > 0) {
    const lado = Math.max(-a, b) + margen;
    return { min: -lado, max: lado };
  }
  return { min: a >= 0 ? 0 : a - margen, max: b + margen };
}

/** Posición de un valor en la barra, en porcentaje y siempre dentro de ella. */
export const posicionEnRango = (v: number, e: { min: number; max: number }): number =>
  acotar(((v - e.min) / (e.max - e.min)) * 100, 0, 100);

/** Barra de rango con dos manijas: dibuja el intervalo que se acepta. */
export function Rango({ ruta, lo, hi }: { ruta: Ruta; lo: number; hi: number }) {
  const L = useLienzo();
  // Sin los dos extremos escritos no hay intervalo que dibujar: en su lugar va la "y" de la frase (la frase ya la trae
  // para el lector de pantalla), y la barra aparece cuando los dos extremos tienen cifra.
  const nodo = nodoEn(L.raices, ruta);
  const vacia = !!nodo && (cifraEscrita(nodo.lo?.v) === null || cifraEscrita(nodo.hi?.v) === null);
  // Durante un arrastre la escala queda fija: si cambiara con el valor, la manija se correría bajo el puntero.
  const fijo = useRef<{ escala: { min: number; max: number }; grupo: string } | null>(null);
  const [activa, setActiva] = useState(false);
  const escala = fijo.current?.escala ?? escalaRango(lo, hi);
  // Cada manija solo se acota contra la otra: un mínimo negativo se conserva.
  const mover = (m: "lo" | "hi", v: number, grupo: string) => {
    if (m === "lo") L.acciones.poner([...ruta, "lo", "v"], Math.min(v, hi), grupo);
    else L.acciones.poner([...ruta, "hi", "v"], Math.max(v, lo), grupo);
  };
  const manija = (m: "lo" | "hi", valor: number) => (
    <span className="rango__mango" role="slider" tabIndex={0} data-m={m} aria-label={m === "lo" ? "Desde" : "Hasta"}
      aria-valuemin={escala.min} aria-valuemax={escala.max} aria-valuenow={valor}
      onPointerDown={(e) => {
        if (L.soloLectura) return;
        e.preventDefault();
        fijo.current = { escala, grupo: `rango:${claveDe(ruta)}:${Date.now()}` };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        e.currentTarget.focus();
        setActiva(true);
      }}
      onPointerMove={(e) => {
        const f = fijo.current, caja = e.currentTarget.parentElement?.getBoundingClientRect();
        if (!f || !caja || !caja.width) return;
        const t = acotar((e.clientX - caja.left) / caja.width, 0, 1);
        mover(m, Math.round(f.escala.min + t * (f.escala.max - f.escala.min)), f.grupo);
      }}
      onPointerUp={() => { fijo.current = null; setActiva(false); }}
      onKeyDown={(e) => {
        if (L.soloLectura) return;
        const paso = e.shiftKey ? 10 : 1;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); mover(m, valor + paso, `rango:${claveDe(ruta)}:teclas`); }
        if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); mover(m, valor - paso, `rango:${claveDe(ruta)}:teclas`); }
      }} />
  );
  if (vacia) return <span aria-hidden="true">y</span>;
  const estilo = { "--a": `${posicionEnRango(lo, escala)}%`, "--b": `${posicionEnRango(hi, escala)}%` } as CSSProperties;
  // La barra es un solo control: pista, tramo y manijas son su dibujo, no superficies (contrato de superficie, C1).
  return (
    <span className={`rango${activa ? " activa" : ""}`} data-rango={claveDe(ruta)} style={estilo} data-qa-geometry-exento="manijas de la barra de rango">
      <span className="rango__pista" />
      <span className="rango__tramo" />
      {manija("lo", lo)}
      {manija("hi", hi)}
    </span>
  );
}

/** Puntos, uno por opción de la lista: se elige cuántas con un clic. Sin cantidad escrita, ninguno lleno. */
export function Puntos({ ruta, n, total }: { ruta: Ruta; n: number; total: number }) {
  const L = useLienzo();
  const cuantas = cantidadEn(L.raices, ruta, n);
  const clave = claveDe([...ruta, "n"]);
  return (
    <>
      <span className="puntos" role="radiogroup" aria-label="Cantidad de opciones">
        {Array.from({ length: total }, (_, j) => j + 1).map((i) => (
          <button key={i} type="button" role="radio" className={`punto${cuantas !== null && i <= cuantas ? " lleno" : ""}`}
            aria-checked={i === cuantas} data-cifra={i === 1 ? clave : undefined}
            aria-label={`${i} ${i === 1 ? "opción" : "opciones"}`} onClick={() => L.acciones.poner([...ruta, "n"], i)} />
        ))}
      </span>
      <span>{cuantas === null ? "opciones" : `${cuantas} ${cuantas === 1 ? "opción" : "opciones"}`}</span>
    </>
  );
}

/** Decimales de "redondear": 0, 1 o 2, en un segmentado. Sin cantidad escrita, ninguno marcado. */
export function Decimales({ ruta, n }: { ruta: Ruta; n: number }) {
  const L = useLienzo();
  const d = cantidadEn(L.raices, ruta, n);
  const clave = claveDe([...ruta, "n"]);
  return (
    <span className="tramo">
      <span>a</span>
      <span className="segm segm--mini" role="group" aria-label="Decimales">
        {[0, 1, 2].map((x) => (
          <button key={x} type="button" aria-pressed={d === x} data-cifra={x === 0 ? clave : undefined}
            onClick={() => L.acciones.poner([...ruta, "n"], x)}>{x}</button>
        ))}
      </span>
      <span>{d === 1 ? "decimal" : "decimales"}</span>
    </span>
  );
}

// Marcador de un texto libre vacío, por el campo que llena: dice qué va, sin sugerir un valor (brújula del armador).
const MARCADOR: Record<string, string> = { v: "texto", t: "texto", sep: "separador", col: "columna", tabla: "tabla", clave: "clave" };
const NOMBRE_CAMPO: Record<string, string> = { sep: "Separador", col: "Columna", tabla: "Tabla", clave: "Clave" };

/** Texto libre de una pieza ("un texto", el separador de "juntar", la tabla externa). */
export function TextoLibre({ ruta, valor, etiqueta, clase = "txt" }: { ruta: Ruta; valor: string; etiqueta: string; clase?: string }) {
  const L = useLienzo();
  const campo = String(ruta[ruta.length - 1] ?? "");
  // La frase de la pieza pasa "Texto" para todos sus campos; el de la tabla externa se nombra por el suyo.
  const nombre = etiqueta === "Texto" ? NOMBRE_CAMPO[campo] ?? etiqueta : etiqueta;
  return (
    <input className={clase} value={valor} aria-label={nombre} placeholder={MARCADOR[campo]} readOnly={L.soloLectura}
      data-texto={claveDe(ruta)} onChange={(e) => L.acciones.poner(ruta, e.target.value, `texto:${claveDe(ruta)}`)} />
  );
}
