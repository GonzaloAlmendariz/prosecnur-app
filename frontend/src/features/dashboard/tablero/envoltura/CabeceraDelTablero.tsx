/**
 * Cabecera del tablero que ve el lector (prototipo aprobado, versión 18, `22-v18-lec-hab-*`; `v14-lector.css`,
 * `.tb-mov-cab`): logos, título, subtítulo y casos a la izquierda; las acciones a la derecha; debajo, lo que quien
 * monta ponga. La dibujan igual la Vista previa de la app y el tablero publicado: lo único que cambia es lo que cada
 * uno pasa en `acciones` y el nivel del título (la app ya tiene su `h1`).
 *
 * En una ventana baja (`envoltura.css`, cabecera compacta, R18) todo va en una fila: logos chicos, el título en una
 * línea recortado por palabras completas (`recortePorPalabras`) con su texto entero para el lector de pantalla y en
 * el `title`, el subtítulo y los casos en una línea, y las acciones en sus íconos con su nombre accesible.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CalendarRange, Users } from "../../../../vendor/lucide-react";
import { recortePorPalabras } from "./recortePorPalabras";
import "./envoltura.css";
import { LogoDelEstudio } from "../lector/publicado/logos/LogoDelEstudio";

export type LogoDeLaCabecera = { id: string; src: string; alt: string };

export type CabeceraDelTableroProps = {
  titulo: string;
  /** 1 en el tablero publicado (es la página entera); 2 en la app, bajo el `h1` del módulo. */
  nivel: 1 | 2;
  subtitulo?: string | null;
  /** Con un filtro, sus casos ("641 casos con el filtro..."). Sin filtro no se pasa: los casos del estudio van en la
   *  ficha técnica y al pie de cada gráfico (Gonzalo, 2026-12-18). `null` mientras no se sabe. */
  casos?: string | null;
  /** "Elaborado por" y "Por encargo de" (`identidad`), como en la portada de los informes. */
  elaboradoPor?: string | null;
  encargo?: string | null;
  /** "Campo: 3 al 21 de noviembre de 2026", junto a los casos. `null` si el estudio no declara su ventana de campo. */
  campo?: string | null;
  logos?: readonly LogoDeLaCabecera[];
  acciones?: ReactNode;
  /** Los filtros activos (`FichasDeFiltros`), bajo los casos. */
  filtros?: ReactNode;
  /** Bajo la franja del título. */
  debajo?: ReactNode;
};

/** Ancho de un texto con la letra del elemento, en px (un lienzo: no toca el diseño). */
function medidorDe(el: HTMLElement): ((t: string) => number) | null {
  const g = typeof document !== "undefined" ? document.createElement("canvas").getContext?.("2d") : null;
  if (!g) return null;
  const c = getComputedStyle(el);
  g.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
  return (t) => g.measureText(t).width;
}

/**
 * El título: entero o, cuando la hoja lo pide en una línea (`white-space: nowrap` en la cabecera compacta) y no cabe,
 * recortado por palabras. Se vuelve a medir cuando cambia su ancho.
 */
function TituloDelTablero({ titulo, nivel }: { titulo: string; nivel: 1 | 2 }) {
  const Titulo = nivel === 1 ? "h1" : "h2";
  const ref = useRef<HTMLHeadingElement>(null);
  const [corto, setCorto] = useState<string | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const medir = () => {
      if (getComputedStyle(el).whiteSpace !== "nowrap") {
        setCorto(null);
        return;
      }
      const ancho = el.clientWidth;
      const medidor = medidorDe(el);
      if (!medidor || ancho <= 0) {
        setCorto(null);
        return;
      }
      const r = recortePorPalabras(titulo, (t) => medidor(t) <= ancho);
      setCorto(r === titulo.replace(/\s+/g, " ").trim() ? null : r);
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [titulo]);
  return (
    <Titulo ref={ref} className="tb-env-titulo" title={corto ? titulo : undefined}>
      {corto ? (
        <>
          <span aria-hidden="true">{corto}</span>
          <span className="tb-env-oculto">{titulo}</span>
        </>
      ) : (
        titulo
      )}
    </Titulo>
  );
}

export function CabeceraDelTablero({ titulo, nivel, subtitulo = null, casos = null, campo = null, elaboradoPor = null, encargo = null, logos = [], acciones, filtros, debajo }: CabeceraDelTableroProps) {
  const conAutoria = !!(elaboradoPor || encargo);
  // Los casos aparecen al filtrar: en la línea de la autoría no agregan un renglón y la página no baja.
  const lineaDeCasos = casos ? (
    <span className="tb-env-casos">
      <Users size={14} aria-hidden="true" />
      <span>{casos}</span>
    </span>
  ) : null;
  return (
    <header className="tb-env-cab">
      <div className="tb-env-cab-sup">
        {logos.length ? (
          <div className="tb-env-logos">
            {logos.map((l) => (
              <LogoDelEstudio key={l.id} src={l.src} alt={l.alt} />
            ))}
          </div>
        ) : null}
        <div className="tb-env-textos">
          {titulo ? <TituloDelTablero titulo={titulo} nivel={nivel} /> : null}
          {subtitulo ? (
            <p className="tb-env-subtitulo" title={subtitulo}>
              {subtitulo}
            </p>
          ) : null}
          {conAutoria ? (
            <p className="tb-env-autoria">
              {elaboradoPor ? (
                <span>
                  Elaborado por <strong>{elaboradoPor}</strong>
                </span>
              ) : null}
              {encargo ? (
                <span>
                  Por encargo de <strong>{encargo}</strong>
                </span>
              ) : null}
              {lineaDeCasos}
            </p>
          ) : null}
          {(casos && !conAutoria) || campo ? (
            <p className="tb-env-meta">
              {conAutoria ? null : lineaDeCasos}
              {campo ? (
                <span className="tb-env-campo">
                  <CalendarRange size={14} aria-hidden="true" />
                  <span>{campo}</span>
                </span>
              ) : null}
            </p>
          ) : null}
          {filtros}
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
