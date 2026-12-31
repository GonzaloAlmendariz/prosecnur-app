/**
 * Capa de presentación de una escena (contrato de escenas, 1.5; prototipo aprobado,
 * `escenario.js`, `piezasDe`): lo que el recorrido añade a los bloques.
 *
 * - En la columna de texto (junto al gráfico) o en la franja al pie: el texto de apoyo, la cifra
 *   destacada (`numero` o `pictograma`), la cita y la imagen sin caja.
 * - En la capa libre, en fracciones del área segura: la imagen con caja y las formas (solo los
 *   colores del estilo: acento, texto y tenue).
 *
 * La cifra destacada es una celda del resultado que el motor publica, con el filtro de la escena
 * y sin la comparación: se dibuja con el componente Cifra del tablero, que ya aplica el mínimo de
 * casos y dice la base. Una suma de opciones solo puede ser una agrupación declarada (su código es
 * el de la agrupación). El pictograma pinta el porcentaje publicado redondeado; no calcula nada.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useRef, type CSSProperties, type ReactNode } from "react";
import { useValoresQueViajan } from "../bloques/animacion/useValoresQueViajan";
import "../bloques/animacion/animacion.css";
import { decimalesDeLaCifra, vistaDeCelda } from "../bloques/Cifra";
import { celdaDeLaOpcion, nombreDeLaOpcion, opcionDeLaCifra } from "../bloques/opcionDeLaCifra";
import { componenteDe } from "../bloques/registro";
import type { CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import type { ElementoCita, ElementoDeEscena, ElementoForma, ElementoImagen } from "../modelo/tipos";
import type { CifraResuelta } from "./entradas";
import type { CargaDeEscena } from "./fuente";
import { AREA_SEGURA, type Caja } from "./reparto";
// La capa libre también se dibuja sobre la lámina de una escena con clase, fuera del escenario: trae su hoja.
import "./escenario.css";

export type CifraConCarga = Omit<CifraResuelta, "carga"> & { carga: CargaDeEscena | null; contexto: ContextoDeBloque | null };

/** Pieza de la columna o de la franja, en orden. */
export type PiezaDeTexto =
  | { tipo: "apoyo"; texto: string }
  | { tipo: "cifra"; cifra: CifraConCarga }
  | { tipo: "cita"; elemento: ElementoCita }
  | { tipo: "imagen"; elemento: ElementoImagen };

/**
 * Retardo de cada cuadro que cambia, en fracción del ritmo del recorrido: del valor anterior al nuevo, uno tras otro,
 * los que se encienden de menor a mayor y los que se apagan de mayor a menor. Los que no cambian no esperan.
 */
export function retardosDelPictograma(antes: number, ahora: number): Map<number, number> {
  const cambian = Math.abs(ahora - antes);
  const salida = new Map<number, number>();
  for (let k = 0; k < cambian; k += 1) {
    const i = ahora > antes ? antes + k : antes - 1 - k;
    salida.set(i, cambian > 1 ? (0.6 * k) / (cambian - 1) : 0);
  }
  return salida;
}

/**
 * Pictograma de 100 cuadros: el porcentaje publicado redondeado. Con otro filtro, los cuadros que cambian se encienden o
 * apagan del valor anterior al nuevo y la cifra cuenta en el mismo tiempo (`animacion.css`, `--tb-mov-dur`).
 */
function Pictograma({ id, proporcion, cifra, formatear, nombre, rotulo, base, reducido }: { id: string; proporcion: number; cifra: string; formatear: (n: number) => string; nombre: string; rotulo: string; base: string; reducido: boolean }) {
  const llenos = Math.max(0, Math.min(100, Math.round(proporcion * 100)));
  const figura = useRef<HTMLElement>(null);
  // Los retardos del último cambio se quedan hasta el siguiente: otro pintado sin cambio no los borra a medio camino.
  const cambio = useRef({ llenos, retardos: new Map<number, number>() });
  if (cambio.current.llenos !== llenos) cambio.current = { llenos, retardos: retardosDelPictograma(cambio.current.llenos, llenos) };
  const retardos = cambio.current.retardos;
  const viaje = useValoresQueViajan([["cifra", proporcion]], reducido, figura);
  const enCurso = viaje.enCurso ? viaje.valores.get("cifra") : undefined;
  return (
    <figure ref={figura} className="tb-esc-picto" data-elemento={id}>
      <div className="tb-esc-picto-rejilla" role="img" aria-label={nombre}>
        {Array.from({ length: 100 }, (_, i) => {
          const r = retardos.get(i);
          return <i key={i} className={i < llenos ? "is-lleno" : undefined} style={r ? ({ "--tb-picto-paso": r.toFixed(3) } as CSSProperties) : undefined} />;
        })}
      </div>
      <figcaption>
        <b aria-label={enCurso !== undefined ? cifra : undefined}>{enCurso !== undefined ? formatear(enCurso) : cifra}</b>
        <span>{rotulo}</span>
        {base ? <small>{base}</small> : null}
      </figcaption>
    </figure>
  );
}

function CifraDestacada({ cifra }: { cifra: CifraConCarga }) {
  const { elemento, bloque, carga, contexto } = cifra;
  if (!bloque || !contexto || !carga || carga.estado === "no_publicado") return null;
  const c: CargaDeBloque = carga;
  const texto = elemento.texto.trim();
  if (elemento.vista === "pictograma" && c.estado === "listo" && c.resultado) {
    const r = c.resultado;
    // La opción fija de la cifra (sin código, la más frecuente del total sin filtro) necesita el filtro de la página y
    // las listas: sin ellos, una escena con el filtro fijo de su página se quedaba sin cifra.
    const opcion = opcionDeLaCifra(bloque, r, contexto);
    const celda = celdaDeLaOpcion(r, opcion);
    const nombre = opcion.tipo === "de_grupo" ? nombreDeLaOpcion(opcion, r, null) : celda?.etiqueta;
    const vista = vistaDeCelda(celda, r, decimalesDeLaCifra(bloque, r), contexto);
    if (vista.tipo === "cifra" && vista.proporcion !== null) {
      return (
        <Pictograma
          id={elemento.id}
          proporcion={vista.proporcion}
          cifra={vista.texto}
          formatear={vista.formatear}
          nombre={`${vista.texto}${nombre ? `, ${nombre}` : ""}`}
          rotulo={texto || nombre || ""}
          base={vista.base}
          reducido={contexto.movimientoReducido}
        />
      );
    }
  }
  const Componente = componenteDe(bloque.tipo);
  return (
    <div className={`tb-esc-cifra tb-lam-slot ${bloque.tipo === "fila_cifras" ? "is-tres" : "is-cifra is-chica"}`} data-elemento={elemento.id}>
      <div className="tb-lam-bloque" data-tipo={bloque.tipo}>
        <Componente bloque={bloque} carga={c} contexto={contexto} resaltado={null} />
      </div>
      {texto ? <span className="tb-esc-cifra-txt">{texto}</span> : null}
    </div>
  );
}

/** ¿La cita tiene texto? Sin él no se dibuja fuera de la edición. */
export const citaConTexto = (el: Pick<ElementoCita, "texto">): boolean => el.texto.trim() !== "";

/** Lo que muestra una cita recién añadida mientras se edita, hasta que se escribe. */
export const SITIO_DE_CITA = "Escribe la cita";

function Cita({ elemento, edicion }: { elemento: ElementoCita; edicion: boolean }) {
  if (!citaConTexto(elemento)) {
    if (!edicion) return null;
    return (
      <figure className="tb-esc-cita is-vacia" data-elemento={elemento.id}>
        <blockquote>{SITIO_DE_CITA}</blockquote>
      </figure>
    );
  }
  return (
    <figure className="tb-esc-cita" data-elemento={elemento.id}>
      <blockquote>{`"${elemento.texto.trim()}"`}</blockquote>
      {elemento.autor.trim() ? <figcaption>{elemento.autor.trim()}</figcaption> : null}
    </figure>
  );
}

function ImagenSuelta({ elemento, src }: { elemento: ElementoImagen; src: string | undefined }) {
  if (!src) return null;
  return (
    <figure className="tb-esc-imagen" data-elemento={elemento.id}>
      <img src={src} alt={elemento.alt || ""} />
    </figure>
  );
}

export function PiezasDeTexto({ piezas, imagenes, edicion = false }: { piezas: readonly PiezaDeTexto[]; imagenes?: Readonly<Record<string, string>>; edicion?: boolean }): ReactNode {
  return piezas.map((p, i) => {
    switch (p.tipo) {
      case "apoyo":
        return (
          <p key={`apoyo-${i}`} className="tb-esc-apoyo">
            {p.texto}
          </p>
        );
      case "cifra":
        return <CifraDestacada key={p.cifra.elemento.id} cifra={p.cifra} />;
      case "cita":
        return <Cita key={p.elemento.id} elemento={p.elemento} edicion={edicion} />;
      case "imagen":
        return <ImagenSuelta key={p.elemento.id} elemento={p.elemento} src={imagenes?.[p.elemento.imagen]} />;
    }
  });
}

/** Caja de la capa libre en píxeles de la escena. */
export function cajaEnEscena(c: { x: number; y: number; ancho: number; alto: number }): Caja {
  return { x: AREA_SEGURA.x + c.x * AREA_SEGURA.w, y: AREA_SEGURA.y + c.y * AREA_SEGURA.h, w: c.ancho * AREA_SEGURA.w, h: c.alto * AREA_SEGURA.h };
}

const colorDe = (c: ElementoForma["color"]): string => (c === "acento" ? "var(--lam-acento)" : c === "texto" ? "var(--lam-tinta)" : "var(--lam-tenue)");

function Forma({ elemento }: { elemento: ElementoForma }) {
  const c = cajaEnEscena(elemento.caja);
  const color = colorDe(elemento.color);
  const trazo = { stroke: color, strokeWidth: 3, fill: "none", vectorEffect: "non-scaling-stroke" } as const;
  const medio = c.y + c.h / 2;
  let dibujo: ReactNode;
  if (elemento.figura === "rectangulo") dibujo = <rect x={c.x} y={c.y} width={c.w} height={c.h} rx={8} {...trazo} />;
  else if (elemento.figura === "elipse") dibujo = <ellipse cx={c.x + c.w / 2} cy={medio} rx={c.w / 2} ry={c.h / 2} {...trazo} />;
  else if (elemento.figura === "linea") dibujo = <line x1={c.x} y1={medio} x2={c.x + c.w} y2={medio} {...trazo} />;
  else {
    const punta = Math.min(16, c.w / 3);
    dibujo = (
      <g>
        <line x1={c.x} y1={medio} x2={c.x + c.w - 2} y2={medio} {...trazo} />
        <path d={`M${c.x + c.w - punta} ${medio - punta * 0.6} L${c.x + c.w} ${medio} L${c.x + c.w - punta} ${medio + punta * 0.6}`} {...trazo} strokeLinejoin="round" />
      </g>
    );
  }
  return (
    <g data-elemento={elemento.id} data-figura={elemento.figura}>
      {dibujo}
    </g>
  );
}

/**
 * La capa libre de una escena: las formas y las imágenes con caja, en su orden. Una imagen sin caja va con el texto.
 * En la lámina de clase "imagen" la primera imagen es la de la maqueta (`laminaDeEscena`): no se dibuja dos veces.
 */
export function libresDeLaEscena(
  elementos: readonly ElementoDeEscena[],
  { sinLaDeLaMaqueta = false }: { sinLaDeLaMaqueta?: boolean } = {},
): { formas: ElementoForma[]; imagenes: ElementoImagen[] } {
  const formas: ElementoForma[] = [];
  const imagenes: ElementoImagen[] = [];
  const deLaMaqueta = sinLaDeLaMaqueta ? elementos.find((el) => el.tipo === "imagen") : undefined;
  for (const el of elementos) {
    if (el.tipo === "forma") formas.push(el);
    else if (el.tipo === "imagen" && el.caja !== null && el !== deLaMaqueta) imagenes.push(el);
  }
  return { formas, imagenes };
}

/** Imagen y formas en su caja del área segura. */
export function CapaLibre({ formas, imagenes, src }: { formas: readonly ElementoForma[]; imagenes: readonly ElementoImagen[]; src?: Readonly<Record<string, string>> }) {
  if (!formas.length && !imagenes.length) return null;
  return (
    <div className="tb-esc-libre" aria-hidden={formas.length && !imagenes.length ? true : undefined}>
      {formas.length ? (
        <svg className="tb-esc-formas" viewBox="0 0 1280 720" aria-hidden="true" focusable="false">
          {formas.map((f) => (
            <Forma key={f.id} elemento={f} />
          ))}
        </svg>
      ) : null}
      {imagenes.map((im) => {
        const s = src?.[im.imagen];
        if (!s || !im.caja) return null;
        const c = cajaEnEscena(im.caja);
        const estilo: CSSProperties = { left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px`, height: `${c.h}px` };
        return <img key={im.id} className="tb-esc-libre-img" src={s} alt={im.alt || ""} style={estilo} data-elemento={im.id} />;
      })}
    </div>
  );
}
