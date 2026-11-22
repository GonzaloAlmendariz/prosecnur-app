/**
 * Casilla de un rol del gráfico en el inspector (Pregunta, Comparar por, Filtro):
 * un ícono, el nombre del rol, su valor legible en una línea (el enunciado
 * completo va en `title`) y, a la derecha, el botón que lo elige. Los tres roles
 * van juntos, arriba del panel, para que se lea de un vistazo qué muestra el
 * gráfico, por qué se compara y a quién se limita.
 *
 * Una casilla que no aplica al tipo de gráfico se ve apagada y dice su causa en
 * lugar del valor. Lo que depende del rol (la lista de preguntas, la categoría
 * del filtro) va debajo, dentro de la misma casilla.
 */

import type { ReactNode } from "react";
import type { LucideIcon } from "../../../../../vendor/lucide-react";
import { useCasillaQueRecibe } from "../arrastre/ArrastreDePreguntas";
import type { SoltarEnCasilla } from "../arrastre/modeloArrastre";

export type CasillaProps = {
  icono: LucideIcon;
  nombre: string;
  /** Valor elegido; sin valor se muestra `vacio`. */
  valor?: string | null;
  /** Texto completo del valor, para `title`. */
  titulo?: string;
  /** Lo que dice la casilla sin valor ("Sin elegir", "Sin filtro"). */
  vacio: string;
  /** Causa por la que el rol no aplica a este tipo de gráfico: la casilla sale apagada. */
  causa?: string | null;
  /** El control que elige el valor (el desplegable con buscador, en forma de botón). */
  accion?: ReactNode;
  /** La casilla recibe una pregunta arrastrada desde la biblioteca: las opciones y la acción de su desplegable. */
  soltar?: SoltarEnCasilla;
  children?: ReactNode;
};

export function Casilla({ icono: Icono, nombre, valor, titulo, vacio, causa, accion, soltar, children }: CasillaProps) {
  const apagada = Boolean(causa);
  const recibe = useCasillaQueRecibe(nombre, apagada ? undefined : soltar);
  return (
    <section ref={recibe.ref} className={`tablero-rol${recibe.encima ? " is-destino" : recibe.espera ? " is-espera" : ""}`} data-estado={apagada ? "apagada" : valor ? "con-valor" : "vacia"} aria-label={nombre} data-qa-geometry-member>
      <span className="tablero-rol-icono" aria-hidden="true">
        <Icono size={15} strokeWidth={1.75} />
      </span>
      <span className="tablero-rol-textos">
        <span className="tablero-rol-nombre">{nombre}</span>
        <span className="tablero-rol-valor" title={apagada ? undefined : titulo}>
          {apagada ? causa : valor || vacio}
        </span>
      </span>
      {accion && !apagada ? <span className="tablero-rol-accion">{accion}</span> : null}
      {children && !apagada ? <div className="tablero-rol-extra">{children}</div> : null}
    </section>
  );
}
