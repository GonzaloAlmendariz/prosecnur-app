/**
 * **El globo de ayuda del kit**, sobre `@radix-ui/react-tooltip`.
 *
 * Reemplaza al `title=` nativo en los controles de solo ícono: el del sistema
 * tarda más de un segundo, no tiene estilo y no puede mostrar el atajo. Este
 * sale a los 450 ms, y al pasar de un control vecino a otro el siguiente sale
 * al instante (`skipDelayDuration`), sin animación, como un relevo.
 *
 * - `texto` es obligatorio; vacío, el disparador se devuelve sin envolver.
 * - `children` es UN elemento enfocable: Radix le pasa sus props con `asChild`.
 *   El disparador conserva su `aria-label`; Radix le añade `aria-describedby`
 *   mientras el globo está abierto. Donde se adopte, el control pierde su
 *   `title=` para no decir lo mismo dos veces.
 * - Con el foco abre solo si el foco es visible (teclado). Un foco puesto por
 *   código, como el autofoco de un diálogo o el foco que vuelve al disparador
 *   al cerrarlo, no saca el globo.
 * - Escape nunca se queda en el globo: lo cierra y sigue hasta la superficie
 *   de abajo (ver `useEscapeQueAtraviesa`).
 * - En pantallas táctiles no aparece: Radix ya lo evita.
 *
 * El aspecto y el movimiento viven en `kit-tooltip.css`.
 */
import * as RadixTooltip from "@radix-ui/react-tooltip";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type FocusEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import "./kit-tooltip.css";

/** Lo que tarda el primer globo y la ventana en que el vecino sale sin espera. */
export const RETARDO_TOOLTIP_MS = 450;
export const RELEVO_TOOLTIP_MS = 300;

export type LadoTooltip = "top" | "right" | "bottom" | "left";
export type AlineadoTooltip = "start" | "center" | "end";

export type TooltipProps = {
  /** La ayuda, en sustantivo directo: "Deshacer", "Cerrar propuesta". */
  texto: string;
  /** Nombre de lo que se define, sobre el texto. Lo usa el vocabulario (Termino.tsx). */
  titulo?: string;
  /** Tecla o combinación que hace lo mismo, dibujada como tecla: "⌘Z", "Esc". */
  atajo?: string;
  lado?: LadoTooltip;
  alineado?: AlineadoTooltip;
  /** Un solo elemento enfocable. */
  children: ReactElement;
};

/** Marca que hay un proveedor arriba; sin él, cada globo trae el suyo. */
const HayProveedor = createContext(false);

/**
 * Proveedor único, montado en la raíz de la app (App.tsx). Comparte el
 * retardo entre todos los globos: es lo que permite el relevo entre vecinos.
 */
export function ProveedorDeTooltips({ children }: { children: ReactNode }) {
  return (
    <RadixTooltip.Provider
      delayDuration={RETARDO_TOOLTIP_MS}
      skipDelayDuration={RELEVO_TOOLTIP_MS}
      disableHoverableContent
    >
      <HayProveedor.Provider value={true}>{children}</HayProveedor.Provider>
    </RadixTooltip.Provider>
  );
}

/** Foco por teclado sí; foco puesto por código o por el puntero, no. */
function focoVisible(elemento: Element): boolean {
  try {
    return elemento.matches(":focus-visible");
  } catch {
    // Un motor sin `:focus-visible` no debe dejar al teclado sin ayuda.
    return true;
  }
}

function evitarFocoInvisible(evento: FocusEvent<HTMLElement>) {
  // Radix compone sus manejadores y no abre si el evento llega con
  // `defaultPrevented`; cancelar un `focus` no tiene otro efecto.
  if (!focoVisible(evento.currentTarget)) evento.preventDefault();
}

/**
 * Radix monta el globo como una capa descartable: con el globo abierto es la
 * capa de arriba y se come el Escape, así que en un diálogo cuyo botón de
 * cerrar enseña su globo el primer Escape cerraba el globo y no el diálogo.
 * Aquí el Escape se oye antes que Radix (fase de captura en `window`, que va
 * antes que `document`) y el globo se desmonta en el acto, sin salida
 * animada; la capa desaparece con él y el mismo Escape llega a la superficie.
 */
function useEscapeQueAtraviesa(abierto: boolean, alEscape: () => void) {
  useEffect(() => {
    if (!abierto) return undefined;
    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") flushSync(alEscape);
    };
    window.addEventListener("keydown", alTeclear, true);
    return () => window.removeEventListener("keydown", alTeclear, true);
  }, [abierto, alEscape]);
}

export function Tooltip({ texto, titulo, atajo, lado = "bottom", alineado = "center", children }: TooltipProps) {
  const hayProveedor = useContext(HayProveedor);
  const [abierto, setAbierto] = useState(false);
  // `desmontado`: el globo se quitó con Escape y no debe pasar por la salida animada.
  const [desmontado, setDesmontado] = useState(false);
  const alCambiar = useCallback((siguiente: boolean) => {
    if (siguiente) setDesmontado(false);
    setAbierto(siguiente);
  }, []);
  const alEscape = useCallback(() => {
    setDesmontado(true);
    setAbierto(false);
  }, []);
  useEscapeQueAtraviesa(abierto, alEscape);

  if (!texto.trim()) return children;

  const globo = (
    <RadixTooltip.Root open={abierto} onOpenChange={alCambiar}>
      <RadixTooltip.Trigger asChild onFocus={evitarFocoInvisible}>
        {children}
      </RadixTooltip.Trigger>
      {desmontado ? null : (
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            className="pulso-tooltip"
            side={lado}
            align={alineado}
            sideOffset={6}
            collisionPadding={8}
          >
            <span className="pulso-tooltip-texto">
              {titulo ? <strong className="pulso-tooltip-titulo">{titulo}</strong> : null}
              {texto}
            </span>
            {atajo ? <kbd className="pulso-tooltip-atajo">{atajo}</kbd> : null}
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      )}
    </RadixTooltip.Root>
  );

  if (hayProveedor) return globo;
  // Fuera de la raíz (un test, una isla montada aparte) Radix exige su
  // proveedor: se monta uno local con los mismos tiempos.
  return <ProveedorDeTooltips>{globo}</ProveedorDeTooltips>;
}
