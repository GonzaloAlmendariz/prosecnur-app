import {
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { useKitDeVidrio, useSuperficieDeVidrio } from "../lib/vidrio/contexto";
import { ArrowRight } from "../vendor/lucide-react";
import { Tooltip } from "./Tooltip";
import "./kit-buttons.css";
import "./kit-boton-quieto.css";

export type PulsoButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "icon"
  | "link";

/** `accion`: 32 px para la acción de cuerpo (tarjeta, vacío, pie de panel); `md` (28) sigue siendo el de las barras. */
export type PulsoButtonSize = "sm" | "md" | "accion" | "lg";

type NativeButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label"
> & {
  /**
   * Globo de ayuda del kit (`Tooltip`) en lugar del `title=` nativo. Sin
   * `ayuda` el botón no se envuelve; con ella, un `title` que llegue se
   * descarta para no repetir la misma ayuda dos veces.
   */
  ayuda?: string;
  /** Atajo que se dibuja como tecla junto a la ayuda ("⌘Z", "Esc"). Solo con `ayuda`. */
  atajo?: string;
};

type NavCapable = {
  /**
   * K4 — acción de navegación: el texto nombra el DESTINO («Abrir Cuotas»,
   * «Ver avance») y el botón añade la flecha de lucide, que se desplaza 2 px
   * al hover. «Ir» suelto y «→» tipeado no existen.
   */
  nav?: boolean;
};

type StandardPulsoButtonProps = NativeButtonProps & NavCapable & {
  variant: "primary" | "secondary" | "ghost" | "link";
  size?: PulsoButtonSize;
  "aria-label"?: string;
};

type DangerPulsoButtonProps = NativeButtonProps & {
  variant: "danger";
  /**
   * D13 — `danger` es CONTORNO en el rojo vivo `--pulso-danger-solid`
   * (distinto del carmesí de Monitoreo) y va con ícono. `confirm` lo vuelve
   * RELLENO SÓLIDO y se reserva al botón FINAL de confirmación de una acción
   * destructiva (el «Eliminar» del diálogo, no el que lo abre).
   */
  confirm?: boolean;
  size?: PulsoButtonSize;
  "aria-label"?: string;
};

type IconPulsoButtonProps = NativeButtonProps & {
  variant: "icon";
  size?: PulsoButtonSize;
  /**
   * K2 — `remove` para las «×» de quitar: la caja hairline enrojece SOLO al
   * hover. Sale como `data-intent="remove"`.
   */
  intent?: "remove";
  /**
   * Tono del botón de ícono. **Por defecto `quiet`** (W3, `pulso-button--quiet`,
   * kit-boton-quieto.css): sin borde ni sombra en reposo, `--pulso-surface-3`
   * al hover, 28 px a la vista y 32 al puntero, radio `--pulso-control-radius`
   * y un único anillo de foco (`--mov-foco`). Ícono de 16 px en `md`, 14 en
   * `sm` (filas densas). Es el botón de ícono de barras, cabeceras y filas; la
   * X de cerrar es `BotonCerrar`, que lo usa por dentro.
   *
   * `framed` (`pulso-button--framed`) le devuelve la caja hairline: sólo para
   * el ícono que convive con botones secundarios enmarcados (una barra de
   * comandos, el − / + de un paso a paso).
   */
  tone?: "quiet" | "framed";
  "aria-label": string;
};

export type PulsoButtonProps =
  | StandardPulsoButtonProps
  | DangerPulsoButtonProps
  | IconPulsoButtonProps;

/**
 * **El botón del kit.** Variantes y reglas (spec §4 K2–K4, D13):
 *
 * - `primary` · `secondary` · `ghost`: acento del módulo.
 * - `danger`: contorno rojo vivo + ícono; `confirm` = relleno sólido, solo en
 *   el paso final de confirmación.
 * - `icon` (K2): sin caja en reposo por defecto (`tone="quiet"`, W3); la caja
 *   aparece al hover. `tone="framed"` le devuelve la caja hairline para
 *   convivir con secundarios enmarcados. `intent="remove"` enrojece solo al
 *   hover. Exige `aria-label`.
 * - `link` (K3): botón de texto SIN subrayado, 28 px, que gana caja al hover;
 *   dos vecinos se separan con un filete fino sólo dentro de `.pulso-enlaces`.
 *   Dentro de prosa (`p`) vuelve al subrayado al hover.
 * - `nav` (K4, en primary/secondary/ghost/link): flecha `ArrowRight` tras el
 *   destino.
 */
type Pistas = {
  variant: PulsoButtonVariant;
  size: PulsoButtonSize;
  nav: boolean;
  confirm: boolean;
  tone?: "quiet" | "framed";
  className?: string;
};

/** Las clases del kit para una variante: las comparten el botón y el enlace (`PulsoButtonEnlace`). */
function clasesDelKit({ variant, size, nav, confirm, tone, className }: Pistas): string {
  const quiet = variant === "icon" && tone !== "framed";
  const framed = variant === "icon" && tone === "framed";
  return [
    "pulso-button",
    `pulso-button--${variant}`,
    `pulso-button--${size}`,
    confirm ? "pulso-button--danger-confirm" : null,
    quiet ? "pulso-button--quiet" : null,
    framed ? "pulso-button--framed" : null,
    nav ? "pulso-button--nav" : null,
    className,
  ].filter(Boolean).join(" ");
}

function FlechaNav({ size }: { size: PulsoButtonSize }) {
  return (
    <ArrowRight
      size={size === "sm" ? 13 : 14}
      className="pulso-button-nav-arrow"
      aria-hidden="true"
    />
  );
}

export function PulsoButton(props: PulsoButtonProps & { ref?: Ref<HTMLButtonElement> }) {
  const {
    ref,
    variant,
    size = "md",
    type = "button",
    className,
    children,
    ...rest
  } = props;
  const {
    nav: _nav,
    confirm: _confirm,
    intent: _intent,
    tone: _tone,
    ayuda,
    atajo,
    ...buttonProps
  } = rest as typeof rest & { nav?: boolean; confirm?: boolean; intent?: "remove"; tone?: "quiet" | "framed" };
  const nav = props.variant !== "icon" && props.variant !== "danger" && props.nav === true;
  const confirm = props.variant === "danger" && props.confirm === true;
  const intent = props.variant === "icon" ? props.intent : undefined;
  const tone = props.variant === "icon" ? props.tone : undefined;

  const conAyuda = Boolean(ayuda?.trim());
  // Con ayuda, el `title` nativo se descarta: el globo ya la dice. Sin ella,
  // el marcado queda idéntico al de siempre (mismo orden de atributos).
  const nativas = conAyuda ? { ...buttonProps, title: undefined } : buttonProps;
  // Prueba de vidrio (solo dentro de ZonaVidrio): primario y secundario pasan a GlassButton mientras
  // haya superficies libres. Los demás (ícono, fantasma, enlace, peligro) quedan como están.
  const kitDeVidrio = useKitDeVidrio();
  const conVidrio = useSuperficieDeVidrio(kitDeVidrio !== null && (variant === "primary" || variant === "secondary"));
  const boton = kitDeVidrio && conVidrio ? (
    <kitDeVidrio.Boton
      principal={variant === "primary"}
      tamano={size === "lg" ? "barra" : "control"}
      className={className}
      ref={ref}
      type={type}
      nativas={nativas}
    >
      {children}
      {nav ? <FlechaNav size={size} /> : null}
    </kitDeVidrio.Boton>
  ) : (
    <button
      {...nativas}
      ref={ref}
      type={type}
      data-intent={intent}
      className={clasesDelKit({ variant, size, nav, confirm, tone, className })}
    >
      {children}
      {nav ? <FlechaNav size={size} /> : null}
    </button>
  );
  if (!ayuda || !conAyuda) return boton;
  return (
    <Tooltip texto={ayuda} atajo={atajo}>
      {boton}
    </Tooltip>
  );
}

type NativeAnchorProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "aria-label" | "href" | "children">;

export type PulsoButtonEnlaceProps = NativeAnchorProps & {
  /** Destino del enlace: una descarga (`downloadUrl(...)`) o una ruta externa. */
  href: string;
  variant: Exclude<PulsoButtonVariant, "danger">;
  size?: PulsoButtonSize;
  /** Del botón de ícono: por defecto quieto, `framed` con caja (igual que PulsoButton). */
  tone?: "quiet" | "framed";
  /** K4: flecha tras el destino (no en `icon`). */
  nav?: boolean;
  children: ReactNode;
} & (
  | { variant: "icon"; "aria-label": string }
  | { variant: Exclude<PulsoButtonVariant, "danger" | "icon">; "aria-label"?: string }
);

/**
 * **La variante enlace de PulsoButton** (W3): la misma piel del kit sobre un
 * `<a href>` de verdad, para una descarga o una ruta externa (clic medio,
 * «Guardar enlace como…», `download`, `target`). Mismas variantes, tamaños y
 * tono que el botón (salvo `danger`, que es una acción y no un destino); el
 * ícono exige `aria-label`. Nadie copia a mano las clases `pulso-button…`
 * sobre un `<a>`.
 */
export function PulsoButtonEnlace({
  variant, size = "md", tone, nav = false, className, children, ref, ...anchorProps
}: PulsoButtonEnlaceProps & { ref?: Ref<HTMLAnchorElement> }) {
  const conFlecha = variant !== "icon" && nav;
  return (
    <a
      {...anchorProps}
      ref={ref}
      className={clasesDelKit({
        variant,
        size,
        nav: conFlecha,
        confirm: false,
        tone: variant === "icon" ? tone : undefined,
        className,
      })}
    >
      {children}
      {conFlecha ? <FlechaNav size={size} /> : null}
    </a>
  );
}
