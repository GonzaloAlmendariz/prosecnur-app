/**
 * Lo que el editor dibuja sobre la página y que no es de la página: la regla de 12 columnas, las guías, la separación
 * pareja, la medida del gesto con su pista y los avisos de un bloque guardado fuera de su límite (prototipo, `regla`,
 * `guias`, `.tb-hueco` y `.tb-maq-sep`; auditoría del editor, E12 y E31).
 *
 * La página se ve a escala; esta capa no. Recibe los rectángulos en píxeles de la página (con las filas fijas salen de
 * las posiciones, sin medir el DOM) y los lleva a la pantalla con la escala, así la letra y los trazos miden lo mismo
 * a 56 que a 100 %. Solo los avisos reciben el puntero.
 *
 * El aviso no tapa el dibujo: el bloque que lo lleva reserva su alto al pie (`capa.css`). Mientras una celda espera las
 * cifras de otra pregunta muestra el dibujo anterior (`BloqueEditable`); su aviso, que ya habla del bloque nuevo, se
 * guarda hasta que llegan.
 */

import { useLayoutEffect, useRef } from "react";

import { PulsoButton } from "../../../../../components/PulsoButton";
import { TABLERO_COLUMNAS, type TipoBloque } from "../../modelo/tipos";
import { escalarRect, separacionesDe, type Pasos, type Rect } from "../geometriaLienzo";
import { Guias } from "../Guias";
import "../limites/pista.css";
import "./capa.css";

export type GestoEnPantalla = {
  /** El bloque que se mueve o cambia de tamaño, o el hueco donde caerá la pregunta, en píxeles de la página. */
  rect: Rect;
  otros: readonly Rect[];
  /** "8 × 10". */
  medida: string;
  pista: string | null;
  /** `hueco`: la medida va dentro del hueco vacío; `tamano`: debajo del bloque, sin tapar su contenido. */
  forma: "hueco" | "tamano";
  /** Regla, guías y separación: solo con el puntero. */
  conGuias: boolean;
};

export type AvisoEnPantalla = {
  id: string;
  /** Para `aria-describedby` de la celda. */
  avisoId: string;
  rect: Rect;
  /** La frase de la tabla; `null` cuando el bloque ya la dice en su subtítulo. */
  texto: string | null;
  alternativa: { tipo: TipoBloque; rotulo: string } | null;
};

export type CapaDePantallaProps = {
  escala: number;
  /** Pasos de la página (sin escala). */
  pasos: Pasos;
  gesto: GestoEnPantalla | null;
  avisos: readonly AvisoEnPantalla[];
  alPasar: (id: string, tipo: TipoBloque) => void;
};

const px = (v: number) => `${Math.round(v * 10) / 10}px`;

/** Guarda el aviso de cada celda que espera las cifras de otra pregunta (`data-esperando`, `BloqueEditable`). */
function useAvisosEnEspera(capa: { current: HTMLDivElement | null }): void {
  useLayoutEffect(() => {
    const raiz = capa.current;
    // El lienzo: el primer contenedor de la capa que tiene las celdas de la página.
    let lienzo = raiz?.parentElement ?? null;
    while (lienzo && !lienzo.querySelector(".tablero-celda")) lienzo = lienzo.parentElement;
    if (!raiz || !lienzo) return;
    raiz.querySelectorAll<HTMLElement>(".tablero-aviso-limite[data-bloque]").forEach((el) => {
      const celda = lienzo.querySelector(`.tablero-celda[data-bloque="${CSS.escape(el.dataset.bloque ?? "")}"]`);
      el.hidden = celda?.hasAttribute("data-esperando") ?? false;
    });
  });
}

export function CapaDePantalla({ escala, pasos, gesto, avisos, alPasar }: CapaDePantallaProps) {
  const capa = useRef<HTMLDivElement | null>(null);
  useAvisosEnEspera(capa);
  if (!gesto && !avisos.length) return null;
  const s = escala;
  return (
    <div className="tablero-capa-pantalla" ref={capa}>
      {gesto?.conGuias ? <ReglaYGuias gesto={gesto} pasos={pasos} escala={s} /> : null}
      {gesto ? <MedidaDelGesto gesto={gesto} escala={s} /> : null}
      {avisos.map((a) => {
        const r = escalarRect(a.rect, s);
        return (
          <div key={a.id} className="tablero-aviso-limite" data-bloque={a.id} style={{ left: px(r.left), top: px(r.top + r.height), maxWidth: px(r.width) }}>
            {a.texto ? <span id={a.avisoId} title={a.texto}>{a.texto}</span> : null}
            {a.alternativa ? (
              <PulsoButton variant="secondary" size="sm" onClick={() => a.alternativa && alPasar(a.id, a.alternativa.tipo)}>
                {`Pasar a ${a.alternativa.rotulo}`}
              </PulsoButton>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function ReglaYGuias({ gesto, pasos, escala }: { gesto: GestoEnPantalla; pasos: Pasos; escala: number }) {
  const separaciones = separacionesDe(gesto.rect, gesto.otros);
  const col = (pasos.col - pasos.separacion) * escala;
  return (
    <>
      <div className="tablero-regla" aria-hidden="true">
        {Array.from({ length: TABLERO_COLUMNAS }, (_, i) => (
          <span key={i} style={{ left: px(i * pasos.col * escala), width: px(col) }}>
            {i + 1}
          </span>
        ))}
      </div>
      <Guias activo={escalarRect(gesto.rect, escala)} otros={gesto.otros.map((o) => escalarRect(o, escala))} />
      {separaciones.map((m) => (
        <i
          key={`${m.eje}${m.x}:${m.y}`}
          className={`tablero-separacion is-${m.eje}`}
          aria-hidden="true"
          data-medida={`${m.medida} px`}
          style={m.eje === "x"
            ? { left: px(m.x * escala), top: px(m.y * escala), width: px(m.largo * escala) }
            : { left: px(m.x * escala), top: px(m.y * escala), height: px(m.largo * escala) }}
        />
      ))}
    </>
  );
}

/** La medida del gesto con su pista. Dentro del hueco, que está vacío; al cambiar de tamaño, debajo del bloque. */
function MedidaDelGesto({ gesto, escala }: { gesto: GestoEnPantalla; escala: number }) {
  const r = escalarRect(gesto.rect, escala);
  const dentro = gesto.forma === "hueco";
  // Debajo del bloque, la ficha va centrada bajo él; una pista más ancha que el bloque sobresale por igual a los lados.
  const estilo = dentro
    ? { left: px(r.left + r.width), top: px(r.top + r.height) }
    : { left: px(r.left), top: px(r.top + r.height), width: px(r.width) };
  return (
    <div className={`tablero-medida${dentro ? " is-dentro" : " is-debajo"}${gesto.pista ? " con-pista" : ""}`} style={estilo} aria-hidden="true">
      <span className="tablero-medida-ficha">
        <b>{gesto.medida}</b>
        {gesto.pista ? <span>{gesto.pista}</span> : null}
      </span>
    </div>
  );
}
