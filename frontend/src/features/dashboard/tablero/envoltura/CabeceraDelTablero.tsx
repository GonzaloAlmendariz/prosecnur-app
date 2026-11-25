/**
 * Cabecera del tablero que ve el lector (prototipo aprobado, versión 18, `22-v18-lec-hab-*`; `v14-lector.css`,
 * `.tb-mov-cab`): logos, título, subtítulo y casos a la izquierda; las acciones a la derecha; debajo, lo que quien
 * monta ponga (la entrada a los recorridos). La dibujan igual la Vista previa de la app y el tablero publicado: lo
 * único que cambia es lo que cada uno pasa en `acciones` y el nivel del título (la app ya tiene su `h1`).
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import type { ReactNode } from "react";
import { Users } from "../../../../vendor/lucide-react";
import "./envoltura.css";

export type LogoDeLaCabecera = { id: string; src: string; alt: string };

export type CabeceraDelTableroProps = {
  titulo: string;
  /** 1 en el tablero publicado (es la página entera); 2 en la app, bajo el `h1` del módulo. */
  nivel: 1 | 2;
  subtitulo?: string | null;
  /** "1,283 casos en el estudio" y, con un filtro, sus casos. `null` mientras no se sabe. */
  casos?: string | null;
  logos?: readonly LogoDeLaCabecera[];
  acciones?: ReactNode;
  /** Bajo la franja del título: la entrada a los recorridos. */
  debajo?: ReactNode;
};

export function CabeceraDelTablero({ titulo, nivel, subtitulo = null, casos = null, logos = [], acciones, debajo }: CabeceraDelTableroProps) {
  const Titulo = nivel === 1 ? "h1" : "h2";
  return (
    <header className="tb-env-cab">
      <div className="tb-env-cab-sup">
        {logos.length ? (
          <div className="tb-env-logos">
            {logos.map((l) => (
              <img key={l.id} src={l.src} alt={l.alt} />
            ))}
          </div>
        ) : null}
        <div className="tb-env-textos">
          {titulo ? <Titulo className="tb-env-titulo">{titulo}</Titulo> : null}
          {subtitulo ? <p className="tb-env-subtitulo">{subtitulo}</p> : null}
          {casos ? (
            <p className="tb-env-meta">
              <span className="tb-env-casos">
                <Users size={14} aria-hidden="true" />
                <span>{casos}</span>
              </span>
            </p>
          ) : null}
        </div>
        {acciones ? <div className="tb-env-acciones">{acciones}</div> : null}
      </div>
      {debajo}
    </header>
  );
}

/** Los logos de la cabecera tal como están en pantalla, para dibujarlos arriba de la imagen de la página. */
export function logosEnPantalla(raiz: ParentNode | null | undefined): HTMLImageElement[] {
  return [...(raiz?.querySelectorAll<HTMLImageElement>(".tb-env-logos img") ?? [])];
}
