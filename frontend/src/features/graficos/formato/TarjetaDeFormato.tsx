// La tarjeta de un formato (revamp "formato del informe", escenas 1 y 2 del prototipo): portada, lámina y sección del
// formato dibujadas con LaminaDeFormato, y debajo sus colores, su letra y su base. La usan el detalle de Plantillas y la
// cabecera de la pestaña Formato. `pie` va debajo de los colores: Plantillas pone ahí las idas a donde se editan. `acciones` va junto al título
// (la pestaña Formato pone ahí el botón que abre las piezas del formato).

import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { Panel } from "../../../components/Panel";
import { formatoConteo } from "../../../lib/formatoNumero";
import { LaminaDeFormato, type TextosLamina } from "./LaminaDeFormato";
import { useEjemploDelEstudio } from "./useEjemploDelEstudio";
import { coloresDeTarjeta, textoBase, type AparienciaFormato } from "./modeloFormato";
import "./formato.css";

const TIRA = [
  { tipo: "portada", rotulo: "Portada" },
  { tipo: "grafico", rotulo: "Lámina" },
  { tipo: "seccion", rotulo: "Sección" },
] as const;

type Props = { f: AparienciaFormato; textos?: TextosLamina; className?: string; pie?: ReactNode; acciones?: ReactNode } & Omit<ComponentPropsWithoutRef<"section">, "title" | "className" | "children">;

export function TarjetaDeFormato({ f, textos, className, pie, acciones, ...rest }: Props) {
  const colores = coloresDeTarjeta(f);
  // Los datos del estudio; lo que el padre ya sabe (Plantillas lee el nombre y las secciones) manda.
  const ejemplo = { ...useEjemploDelEstudio(), ...textos };
  const textoDeBase = ejemplo.pregunta ? textoBase(f, formatoConteo(ejemplo.pregunta.n))
    : f.lamina.base.lugar === "pie-der" ? "sobre el pie, a la derecha" : "abajo a la izquierda";
  return (
    <Panel
      className={["pulso-formato-tarjeta", className].filter(Boolean).join(" ")}
      title={`Formato ${f.nombre}`}
      actions={f.origen === "propio" || acciones ? (
        <>
          {f.origen === "propio" ? <span className="pulso-formato-sello">Guardado</span> : null}
          {acciones}
        </>
      ) : undefined}
      data-formato-tarjeta={f.id}
      {...rest}
    >
      <ul
        className="pulso-formato-tira"
        aria-label={`Láminas del formato ${f.nombre}`}
        data-qa-geometry-group="graficos/formato-tira"
        data-qa-geometry-contract="equal"
      >
        {TIRA.map(({ tipo, rotulo }) => (
          <li key={tipo} className="pulso-formato-tira-pieza" data-qa-geometry-member>
            <figure>
              <LaminaDeFormato f={f} tipo={tipo} textos={ejemplo} />
              <figcaption>{rotulo}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <dl className="pulso-formato-datos" data-qa-geometry-group="graficos/formato-datos" data-qa-geometry-contract="intrinsic">
        <div className="pulso-formato-dato" data-qa-geometry-member>
          <dt className="pulso-sr-only">Colores</dt>
          <dd className="pulso-formato-colores">
            {colores.map((c) => <i key={c} style={{ background: c }} aria-hidden="true" />)}
            <span className="pulso-sr-only">{`${formatoConteo(colores.length)} ${colores.length === 1 ? "color" : "colores"}`}</span>
          </dd>
        </div>
        <div className="pulso-formato-dato" data-qa-geometry-member>
          <dt>Letra</dt>
          <dd>{f.letra}</dd>
        </div>
        {/* El texto de la base con la n real de una pregunta del estudio; sin ella, dónde va la base. Si el texto ya
            empieza por "Base" ("Base: 617"), el rótulo queda solo para el lector de pantalla: se leía "Base Base: 617". */}
        <div className="pulso-formato-dato" data-qa-geometry-member>
          <dt className={/^Base\b/.test(textoDeBase) ? "pulso-sr-only" : undefined}>Base</dt>
          <dd>{textoDeBase}</dd>
        </div>
      </dl>
      {pie}
    </Panel>
  );
}
