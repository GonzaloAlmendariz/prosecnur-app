import type { CSSProperties } from "react";
import { textoDeMinutos, type Pista } from "./carrilesDeHorario";
import "./pistaDeHorario.css";

/**
 * La pista de horario de una jornada (ver `carrilesDeHorario.ts`). Cada marca es
 * un botón que elige su formulario. En la reproducción, la marca que aún no
 * llegó va en gris y la que llega pasa a su color con un pulso; nunca se
 * vuelve transparente.
 *
 * API: `<PistaDeHorario pista colorDe numeroDe tituloDe estadoDe elegido onElegir />`.
 * `colorDe` devuelve un color CSS (`var(--pulso-…)`).
 */

export type EstadoDeMarca = "normal" | "espera" | "nueva";

const ALTO_DE_CARRIL = 28;

/**
 * La hora del borde se alinea hacia adentro: centrada sobre su marca, la del
 * extremo derecho ("18:00") se salía de la pista y la del izquierdo, del panel.
 */
export function claseDeHora(x: number): string | undefined {
  if (x <= 4) return "is-inicio";
  if (x >= 96) return "is-fin";
  return undefined;
}

export function PistaDeHorario({
  pista,
  colorDe,
  numeroDe,
  tituloDe,
  estadoDe = () => "normal",
  elegido = null,
  onElegir,
  etiqueta,
}: {
  pista: Pista;
  colorDe: (id: string) => string;
  numeroDe: (id: string) => number | string;
  tituloDe: (id: string) => string;
  estadoDe?: (id: string) => EstadoDeMarca;
  elegido?: string | null;
  onElegir?: (id: string) => void;
  etiqueta: string;
}) {
  if (!pista.marcas.length) return <p className="mon-pista-vacia">Sin hora de envío</p>;
  return (
    <div className="mon-pista" role="group" aria-label={etiqueta}>
      <div className="mon-pista-eje" aria-hidden="true">
        {pista.horas.map((hora) => <span key={hora.segundos} className={claseDeHora(hora.x)} style={{ left: `${hora.x}%` }}>{hora.rotulo}</span>)}
      </div>
      <div className="mon-pista-carriles" style={{ height: pista.carriles * ALTO_DE_CARRIL + 6 }}>
        {pista.pausas.map((pausa) => (
          <span key={pausa.x0} className="mon-pista-pausa" style={{ left: `${pausa.x0}%`, width: `${pausa.ancho}%` }}>
            {pausa.ancho > 12 ? `pausa de ${textoDeMinutos(pausa.minutos)}` : ""}
          </span>
        ))}
        {pista.marcas.map((marca) => {
          const estado = estadoDe(marca.id);
          const estilo = {
            left: `${marca.x0}%`,
            width: `${marca.ancho}%`,
            top: 4 + marca.carril * ALTO_DE_CARRIL,
            "--mon-pista-tono": colorDe(marca.id),
          } as CSSProperties;
          return (
            <button
              key={marca.id}
              type="button"
              data-estilo-propio
              className={`mon-pista-marca${estado === "espera" ? " is-espera" : estado === "nueva" ? " is-nueva" : ""}`}
              aria-pressed={elegido === marca.id}
              title={tituloDe(marca.id)}
              aria-label={tituloDe(marca.id)}
              style={estilo}
              onClick={onElegir ? () => onElegir(marca.id) : undefined}
            >
              {numeroDe(marca.id)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
