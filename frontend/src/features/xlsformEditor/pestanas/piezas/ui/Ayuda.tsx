// Ayuda por pieza (port de `abrirAyuda`, `ayAnimar`, `ayDatos` y `ubicarAyuda`): ventana junto a la paleta con el
// nombre, el hueco en que encaja, qué hace, un ejemplo que se arma paso a paso (el hueco late antes de recibir su
// pieza), la lectura en llano y una tabla con datos de ejemplo. Explica, no inserta: no hay botón para usar el
// ejemplo (brújula). Con movimiento reducido se muestra el estado final.
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { ApiModelo, ClavePieza, ContextoArmador, ModoArmador, Nodo, Ruta } from "../tipos";
import { claveDe } from "./arbol";
import { ACCIONES_INERTES, LienzoContexto, quieto, type Lienzo } from "./contexto";
import { useCapaAnclada } from "./Desplegable";
import { opcionesDeLista, preguntaDe } from "./opciones";
import { Pieza } from "./Pieza";
import { useSiluetas } from "./useSiluetas";

type Props = {
  modelo: ApiModelo;
  ctx: ContextoArmador;
  k: ClavePieza;
  ancla: HTMLButtonElement | null;
  paleta: RefObject<HTMLElement | null>;
  onCerrar: (volver: boolean) => void;
};

/** Ventana a la izquierda de la paleta si cabe; si no, junto a su botón. Siempre dentro de la pantalla. */
function ubicarAyuda(m: HTMLElement, btn: HTMLElement, paleta: HTMLElement | null) {
  m.style.maxHeight = `${window.innerHeight - 16}px`;
  const r = btn.getBoundingClientRect(), pal = (paleta ?? btn).getBoundingClientRect();
  const w = m.offsetWidth, h = m.offsetHeight;
  const izq = pal.left - w - 12 >= 8 ? pal.left - w - 12 : Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
  m.style.left = `${izq}px`;
  m.style.top = `${Math.max(8, Math.min(r.top - 20, window.innerHeight - h - 8))}px`;
}

const CLAVES_MARCA = (c: string) => `[data-camino="${c}"], [data-hueco="${c}"], [data-dd="${c}"], [data-multi="${c}"]`;

export function Ayuda({ modelo, ctx, k, ancla, paleta, onCerrar }: Props) {
  const a = modelo.AYUDA[k];
  const sp = modelo.PIEZAS[k];
  const modo = ctx.modo;
  const otro: ModoArmador = modo === "restriccion" ? "calculo" : "restriccion";
  const modoEj: ModoArmador = a?.ejemplo[modo] ? modo : otro;
  const fin = useMemo<Nodo | null>(() => a?.ejemplo[modoEj]?.(ctx) ?? null, [a, modoEj, ctx]);
  const pasos = useMemo(() => (fin ? modelo.pasosEjemplo(fin) : []), [fin, modelo]);
  const [turno, setTurno] = useState(0);
  const [paso, setPaso] = useState(() => (quieto() ? pasos.length - 1 : -1));
  const [listo, setListo] = useState(() => quieto());
  const capa = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLDivElement>(null);
  const anclaRef = useRef<HTMLButtonElement | null>(ancla);
  anclaRef.current = ancla;
  const ubicar = useRef((m: HTMLElement, b: HTMLElement) => ubicarAyuda(m, b, paleta.current)).current;
  const onCerrarRef = useRef(onCerrar);
  onCerrarRef.current = onCerrar;
  const cerrar = useRef(() => onCerrarRef.current(false)).current;
  useCapaAnclada(capa, anclaRef, cerrar, ubicar);
  useSiluetas(capa);

  // El ejemplo se arma paso a paso; cada paso marca la pieza que entra y, antes del siguiente, el hueco que la recibe late.
  useEffect(() => {
    if (quieto()) { setPaso(pasos.length - 1); setListo(true); return; }
    setPaso(-1); setListo(false);
    const timers: number[] = [];
    let i = 0;
    const siguiente = () => {
      setPaso(i);
      i++;
      if (i >= pasos.length) { timers.push(window.setTimeout(() => setListo(true), 450)); return; }
      const antes = pasos[i].antes;
      timers.push(window.setTimeout(() => marcar(antes, "ayuda--late"), 520));
      timers.push(window.setTimeout(siguiente, 950));
    };
    timers.push(window.setTimeout(siguiente, 180));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [pasos, turno]);

  const marcar = (ruta: Ruta | null, clase: string) => {
    const lz = lienzo.current;
    if (!ruta || !lz) return;
    const el = lz.querySelector(CLAVES_MARCA(claveDe(["__ay", ...ruta]))) ?? (ruta[0] === "eq" ? lz.querySelector(".eqv__fila") : null);
    el?.classList.add(clase);
  };
  useLayoutEffect(() => {
    if (paso < 0 || quieto()) return;
    marcar(pasos[paso]?.nuevo ?? null, "ayuda--entra");
    if (paso === 0) lienzo.current?.firstElementChild?.classList.add("ayuda--entra");
  }, [paso, pasos]);
  useLayoutEffect(() => {
    lienzo.current?.setAttribute("inert", "");
    const m = capa.current;
    if (m && ancla) ubicarAyuda(m, ancla, paleta.current);
  });
  useEffect(() => { capa.current?.focus(); }, []);

  const nodo = paso >= 0 ? pasos[paso]?.nodo ?? fin : listo ? fin : null;
  const nombre = k === "resp" && modo === "restriccion" ? "la respuesta" : sp?.nombre ?? k;
  const lectura: Lienzo = {
    modelo, ctx, modo, raices: { __ay: nodo }, sel: null, nuevo: null, menu: null, saliendo: null, soloLectura: true, acciones: ACCIONES_INERTES,
  };
  if (!a || !sp) return null;
  return createPortal(
    <div className="armador-capa armador-ambito">
      <div ref={capa} className="menu menu--ayuda" role="dialog" aria-label={`Ayuda: ${nombre}`} tabIndex={-1}
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onCerrar(true); } }}>
        <div className="ayuda__cab">
          <h4>{nombre}</h4>
          <span className={`ayuda__forma ayuda__forma--${sp.forma}`}>Encaja en un hueco de {sp.forma === "condicion" ? "condición" : "valor"}</span>
        </div>
        <p className="ayuda__txt">{a.descripcion}</p>
        <div className="ayuda__escena">
          <div className="ayuda__lienzo" ref={lienzo}>
            {nodo && (
              <LienzoContexto.Provider value={lectura}>
                <Pieza nodo={nodo} ruta={["__ay"]} />
              </LienzoContexto.Provider>
            )}
          </div>
        </div>
        <p className="ayuda__lee" hidden={!listo}>Se lee: {fin ? modelo.leer(fin, ctx) : ""}</p>
        <div className="ayuda__fin" hidden={!listo}>{fin && <TablaDatos modelo={modelo} ctx={ctx} fin={fin} datos={a.datos?.[modoEj]} />}</div>
        <div className="ayuda__pie">
          <button type="button" className="btn btn--deshacer" onClick={() => setTurno((t) => t + 1)}>Ver de nuevo</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function TablaDatos({ modelo, ctx, fin, datos }: { modelo: ApiModelo; ctx: ContextoArmador; fin: Nodo; datos: Record<string, string | string[]> | undefined }) {
  const idTitulo = useId();
  if (!datos) return null;
  let r: ReturnType<ApiModelo["probar"]>;
  try { r = modelo.probar(fin, ctx, datos); } catch { r = undefined; }
  if (r === undefined || (typeof r === "number" && Number.isNaN(r))) return null;
  const restriccion = ctx.modo === "restriccion";
  const res = typeof r === "boolean" ? (restriccion ? (r ? "Se acepta" : "No se acepta") : (r ? "Se cumple" : "No se cumple")) : String(r);
  const rotuloDe = (k: string, v: string) => {
    const p = k === "." ? (restriccion ? ctx.actual : undefined) : preguntaDe(ctx, k);
    return opcionesDeLista(ctx, p).find((o) => o.valor === v)?.rotulo ?? v;
  };
  return (
    // Pares pregunta y respuesta: una lista de definiciones, no una tabla con columnas.
    <div role="group" aria-labelledby={idTitulo}>
      <p className="ayuda__datos-tit" id={idTitulo}>Ejemplo con datos</p>
      <dl className="ayuda__datos">
        {Object.entries(datos).map(([k, v]) => {
          const valores = Array.isArray(v) ? v : [v];
          const texto = valores.filter((x) => x !== "").map((x) => rotuloDe(k, x)).join(", ");
          return (
            <Fragment key={k}>
              <dt>{k === "." ? "La respuesta" : preguntaDe(ctx, k)?.enunciado ?? k}</dt>
              <dd>{texto === "" ? <span className="ayuda__vacio">vacía</span> : texto}</dd>
            </Fragment>
          );
        })}
        <dt className="ayuda__res">{restriccion ? "Resultado" : "El resultado es"}</dt>
        <dd className="ayuda__res">{res}</dd>
      </dl>
    </div>
  );
}
