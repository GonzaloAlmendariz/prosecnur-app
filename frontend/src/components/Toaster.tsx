import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { detalleParaSoporte, sinReferencia } from "../api/detalleParaSoporte";
import { AlertTriangle, CheckCheck, Info, X, XCircle } from "../vendor/lucide-react";
import { CopiarDetalleParaSoporte } from "./CopiarDetalleParaSoporte";
import { useToasterStore, type Toast, type TonoToast } from "./toasterStore";
import "./toaster.css";

const ICONO: Record<TonoToast, typeof Info> = {
  info: Info,
  exito: CheckCheck,
  aviso: AlertTriangle,
  error: XCircle,
};

/**
 * Tope de la salida si `animationend` no llega (pestaña oculta, animación
 * anulada por movimiento reducido): la animación dura 150 ms en toaster.css.
 */
const SALIDA_RESPALDO_MS = 320;

/**
 * Reacomodo de la pila cuando un aviso se va o llega otro: lee los tokens de
 * movimiento de la casa y usa su valor actual como respaldo si no se resuelven.
 */
function tokensDeReacomodo(): { duracion: number; curva: string } {
  const raiz = getComputedStyle(document.documentElement);
  const duracion = Number.parseFloat(raiz.getPropertyValue("--motion-dur-base"));
  const curva = raiz.getPropertyValue("--motion-ease-out").trim();
  return {
    duracion: Number.isFinite(duracion) && duracion > 0 ? duracion : 220,
    curva: curva || "cubic-bezier(0.23, 1, 0.32, 1)",
  };
}

type Entrada = { toast: Toast; saliendo: boolean };

/**
 * Lo que se pinta: los avisos vivos del store y los que ya salieron del store
 * pero siguen en pantalla mientras corre su animación de salida. Los nuevos van
 * primero (el store los antepone) y el que se va conserva su lugar.
 */
function fusionar(anterior: Entrada[], actuales: Toast[]): Entrada[] {
  const vivos = new Map(actuales.map((t) => [t.id, t]));
  const yaEstaban = new Set(anterior.map((e) => e.toast.id));
  const nuevos = actuales.filter((t) => !yaEstaban.has(t.id)).map((t) => ({ toast: t, saliendo: false }));
  const conservados = anterior.map((e) => {
    const vivo = vivos.get(e.toast.id);
    return vivo ? { toast: vivo, saliendo: false } : { toast: e.toast, saliendo: true };
  });
  return [...nuevos, ...conservados];
}

/**
 * Host único del deck de toasts (ADR 0047).
 *
 * Se monta una sola vez en `Layout.tsx`, junto a los demás hosts globales. No
 * expone props ni Provider: quien quiera emitir importa `toast` del store.
 *
 * Accesibilidad: el contenedor es `aria-live="polite"` para que un lector de
 * pantalla anuncie sin interrumpir; los errores suben a `assertive` porque sí
 * interrumpen. Ningún toast roba el foco — aparecer no debe sacar al usuario de
 * donde está escribiendo.
 */
export function Toaster() {
  const toasts = useToasterStore((s) => s.toasts);
  const [visto, setVisto] = useState(toasts);
  const [entradas, setEntradas] = useState<Entrada[]>(() => fusionar([], toasts));
  if (visto !== toasts) {
    setVisto(toasts);
    setEntradas(fusionar(entradas, toasts));
  }

  const retirar = (id: string) =>
    setEntradas((actual) => actual.filter((e) => !(e.toast.id === id && e.saliendo)));

  const contenedorRef = useRef<HTMLDivElement | null>(null);
  const tarjetas = useRef(new Map<string, HTMLDivElement>());
  const desdeAbajo = useRef(new Map<string, number>());

  // Reacomodo (FLIP): el deck está anclado abajo, así que la distancia de cada
  // tarjeta al borde inferior del contenedor es su posición en pantalla. Si
  // cambió desde el último cuadro, la tarjeta arranca donde estaba y se desliza
  // a su lugar en vez de saltar.
  useLayoutEffect(() => {
    const contenedor = contenedorRef.current;
    const previas = desdeAbajo.current;
    const siguientes = new Map<string, number>();
    if (!contenedor) {
      desdeAbajo.current = siguientes;
      return;
    }
    const reducido =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const alto = contenedor.offsetHeight;
    let tokens: { duracion: number; curva: string } | null = null;
    for (const [id, el] of tarjetas.current) {
      const ahora = alto - el.offsetTop;
      siguientes.set(id, ahora);
      const antes = previas.get(id);
      if (antes === undefined || antes === ahora || reducido || typeof el.animate !== "function") continue;
      tokens ??= tokensDeReacomodo();
      el.animate([{ transform: `translateY(${ahora - antes}px)` }, { transform: "none" }], {
        duration: tokens.duracion,
        easing: tokens.curva,
        composite: "add",
      });
    }
    desdeAbajo.current = siguientes;
  });

  if (entradas.length === 0) return null;

  const registrar = (id: string) => (el: HTMLDivElement | null) => {
    if (el) tarjetas.current.set(id, el);
    else tarjetas.current.delete(id);
  };

  const pintar = (lista: Entrada[]) =>
    lista.map((e) => (
      <ToastCard
        key={e.toast.id}
        toast={e.toast}
        saliendo={e.saliendo}
        alSalir={retirar}
        tarjetaRef={registrar(e.toast.id)}
      />
    ));

  return (
    <div className="pulso-toaster" data-toast-count={toasts.length} ref={contenedorRef}>
      <div className="pulso-toaster-deck" role="status" aria-live="polite" aria-atomic="false">
        {pintar(entradas.filter((e) => e.toast.tono !== "error"))}
      </div>
      <div className="pulso-toaster-deck" role="alert" aria-live="assertive" aria-atomic="false">
        {pintar(entradas.filter((e) => e.toast.tono === "error"))}
      </div>
    </div>
  );
}

function ToastCard({
  toast: t,
  saliendo,
  alSalir,
  tarjetaRef,
}: {
  toast: Toast;
  saliendo: boolean;
  alSalir: (id: string) => void;
  tarjetaRef: (el: HTMLDivElement | null) => void;
}) {
  const cerrar = useToasterStore((s) => s.cerrar);
  const Icono = ICONO[t.tono];
  // El cierre automático se pausa mientras el puntero o el foco están en el
  // aviso, y al soltarlo sigue con el tiempo que le quedaba.
  const [pausado, setPausado] = useState(false);
  const restante = useRef(t.duracion);

  useEffect(() => {
    if (t.duracion <= 0 || pausado || saliendo) return;
    const inicio = Date.now();
    const id = window.setTimeout(() => cerrar(t.id), Math.max(0, restante.current));
    return () => {
      window.clearTimeout(id);
      restante.current -= Date.now() - inicio;
    };
  }, [t.id, t.duracion, pausado, saliendo, cerrar]);

  useEffect(() => {
    if (!saliendo) return;
    const id = window.setTimeout(() => alSalir(t.id), SALIDA_RESPALDO_MS);
    return () => window.clearTimeout(id);
  }, [saliendo, t.id, alSalir]);

  const texto = `${t.mensaje} ${t.detalle ?? ""}`;
  const paraSoporte = t.accion ? null : detalleParaSoporte(texto);

  return (
    <div
      ref={tarjetaRef}
      className={`pulso-toast is-${t.tono}`}
      data-state={saliendo ? "closed" : "open"}
      aria-hidden={saliendo || undefined}
      onAnimationEnd={(event) => {
        if (saliendo && event.target === event.currentTarget) alSalir(t.id);
      }}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={(event) => {
        const destino = event.relatedTarget;
        if (!(destino instanceof Node && event.currentTarget.contains(destino))) setPausado(false);
      }}
      // Escape cierra el toast que tiene el foco dentro, sin capturarlo cuando
      // el usuario está en otra parte de la pantalla.
      onKeyDown={(event) => {
        if (event.key === "Escape" && !saliendo) {
          event.stopPropagation();
          cerrar(t.id);
        }
      }}
    >
      <span className="pulso-toast-icono" aria-hidden="true">
        <Icono size={16} />
      </span>
      <span className="pulso-toast-cuerpo">
        <strong>{sinReferencia(t.mensaje)}</strong>
        {t.detalle && <small>{sinReferencia(t.detalle)}</small>}
        {paraSoporte !== null && <CopiarDetalleParaSoporte error={texto} />}
      </span>
      {t.accion && (
        <button
          type="button"
          className="pulso-toast-accion"
          tabIndex={saliendo ? -1 : undefined}
          onClick={() => {
            t.accion?.onSelect();
            cerrar(t.id);
          }}
        >
          {t.accion.label}
        </button>
      )}
      <button
        type="button"
        className="pulso-toast-cerrar"
        tabIndex={saliendo ? -1 : undefined}
        onClick={() => cerrar(t.id)}
        aria-label={`Cerrar aviso: ${t.mensaje}`}
      >
        <X size={14} />
      </button>
    </div>
  );
}
