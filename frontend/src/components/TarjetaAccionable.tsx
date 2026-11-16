import {
  forwardRef,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { Link, type LinkProps } from "react-router-dom";
import "./tarjeta-accionable.css";

/**
 * Tarjeta o fila cuyo bloque entero es la acción.
 *
 * La raíz NO es interactiva (`article`, `li`, `div`): lleva una sola acción
 * principal (`AccionPrincipal`) que se estira sobre toda la caja con un
 * `::after { inset: 0 }`. Así el bloque entero es área de clic y el lector de
 * pantalla oye un solo control con el nombre del destino, sin anidar
 * interactivos. Las acciones secundarias (menú, quitar, enlace externo) van en
 * la ranura `acciones` o llevan la clase `TARJETA_SECUNDARIA`, que las pinta
 * por encima del área estirada; nunca dentro de la acción principal.
 *
 * Hover, presión y foco se pintan en la tarjeta con `:has()`, como hacen
 * `ModuleStatusCard` y `TarjetaDeCampana`. Lo que no tiene acción principal no
 * es una tarjeta accionable y no lleva hover que eleve ni mano.
 */

export type TarjetaAccionableVariante = "tarjeta" | "fila";

export const TARJETA_SECUNDARIA = "pulso-tarjeta-accionable__secundaria";

type RaizProps = HTMLAttributes<HTMLElement> & {
  /** Etiqueta de la raíz; `li` cuando la tarjeta vive en una lista. */
  as?: "article" | "li" | "div" | "section";
  /** `fila` para listas densas: mismo estirado, hover solo de fondo y sin sombra. */
  variante?: TarjetaAccionableVariante;
  /** Elegida o activa: fondo del acento suave. El control principal declara `aria-current` o `aria-pressed`. */
  seleccionada?: boolean;
  /** Sin acción disponible (archivada, bloqueada): sin hover ni mano. */
  deshabilitada?: boolean;
  /** Acciones secundarias, pintadas por encima del área estirada. */
  acciones?: ReactNode;
  children: ReactNode;
};

export function TarjetaAccionable({
  as: Raiz = "article",
  variante = "tarjeta",
  seleccionada = false,
  deshabilitada = false,
  acciones,
  className,
  children,
  ...rest
}: RaizProps) {
  const clases = [
    "pulso-tarjeta-accionable",
    `pulso-tarjeta-accionable--${variante}`,
    seleccionada ? "is-seleccionada" : "",
    deshabilitada ? "is-deshabilitada" : "",
    className ?? "",
  ].filter(Boolean).join(" ");
  return (
    <Raiz className={clases} data-tarjeta-accionable={variante} {...rest}>
      {children}
      {acciones ? <div className="pulso-tarjeta-accionable__acciones">{acciones}</div> : null}
    </Raiz>
  );
}

type PrincipalBoton = ButtonHTMLAttributes<HTMLButtonElement> & { to?: undefined; href?: undefined };
type PrincipalRuta = Omit<LinkProps, "className"> & { className?: string };
type PrincipalExterna = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; to?: undefined };

export type AccionPrincipalProps = PrincipalBoton | PrincipalRuta | PrincipalExterna;

const CLASE_PRINCIPAL = "pulso-tarjeta-accionable__principal";

function clasePrincipal(extra?: string) {
  return extra ? `${CLASE_PRINCIPAL} ${extra}` : CLASE_PRINCIPAL;
}

/**
 * La acción de la tarjeta. Su texto es el nombre accesible (el título de la
 * tarjeta), y su `::after` cubre la tarjeta entera. Con `to` navega dentro de
 * la app, con `href` abre un destino externo y, sin ninguno, es un botón.
 */
export const AccionPrincipal = forwardRef<HTMLButtonElement | HTMLAnchorElement, AccionPrincipalProps>(
  function AccionPrincipal(props, ref) {
    if ("to" in props && props.to !== undefined) {
      const { className, ...rest } = props as PrincipalRuta;
      return <Link ref={ref as Ref<HTMLAnchorElement>} className={clasePrincipal(className)} {...rest} />;
    }
    if ("href" in props && typeof props.href === "string") {
      const { className, ...rest } = props as PrincipalExterna;
      return <a ref={ref as Ref<HTMLAnchorElement>} className={clasePrincipal(className)} {...rest} />;
    }
    const { className, type = "button", ...rest } = props as PrincipalBoton;
    return <button ref={ref as Ref<HTMLButtonElement>} type={type} className={clasePrincipal(className)} {...rest} />;
  },
);
