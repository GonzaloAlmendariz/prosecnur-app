/**
 * Una pregunta de la biblioteca (prototipo aprobado, `editor.js`, `listaVariables`): su tipo en un ícono y una línea
 * fina de texto con el color de su tipo (tokens `--tipo-*`, sin píldora rellena), la marca de filtro del tablero, el
 * enunciado y la distribución de sus respuestas. Sin recuadro propio: la biblioteca ya es su marco.
 *
 * La tarjeta entera es el control: un clic o Enter añade el bloque de la pregunta al final de la página, y
 * arrastrada va al lienzo o a una casilla del inspector. El asa de la derecha es solo la señal de que se arrastra.
 * Una pregunta que ya está en la página lo dice y se puede añadir otra vez.
 */

import { memo, useCallback, useId } from "react";
import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { Check, Filter, GripVertical } from "../../../../../vendor/lucide-react";
import { NOMBRE_DE_PREGUNTA } from "../../modelo/catalogo";
import type { TipoPregunta, VariableDeFuente } from "../../modelo/tipos";
import { useArrastreDePregunta } from "../arrastre/ArrastreDePreguntas";
import { IconoDeTipo } from "../controles/IconoDeTipo";
import { distribucionDe, textoDeDistribucion } from "./distribucion";
import type { DistribucionLeida } from "./distribuciones";
import { MiniDistribucion } from "./MiniDistribucion";

/** Familia de color de cada tipo de pregunta: una opción y escala comparten la suya, como en el resto de la app. */
export const TONO_DEL_TIPO: Record<TipoPregunta, "so" | "sm" | "int"> = { unica: "so", escala: "so", multiple: "sm", numerica: "int" };

export type TarjetaDePreguntaProps = {
  pregunta: VariableDeFuente;
  /** El rótulo del documento o, sin él, el enunciado. */
  rotulo: string;
  /** Es filtro del tablero. */
  filtro: boolean;
  /** Ya está en la página abierta. */
  enLaPagina: boolean;
  leida: DistribucionLeida | undefined;
  /** Color de una opción de una pregunta: el mismo para todas las tarjetas, así la tarjeta no se repinta por él. */
  colorDe?: (variable: string, codigo: string | null) => string | null;
  alAnadir: (v: VariableDeFuente) => void;
};

/** Con `memo`: una biblioteca de cientos de preguntas solo vuelve a pintar la tarjeta que cambió. */
export const TarjetaDePregunta = memo(TarjetaDePreguntaSinMemo);

function TarjetaDePreguntaSinMemo({ pregunta: v, rotulo, filtro, enLaPagina, leida, colorDe: colorDeLaPregunta, alAnadir }: TarjetaDePreguntaProps) {
  const variable = v.variable;
  const colorDe = useCallback((codigo: string | null) => colorDeLaPregunta?.(variable, codigo) ?? null, [colorDeLaPregunta, variable]);
  const arrastre = useArrastreDePregunta({ variable: v.variable, rotulo, tipo: v.tipo });
  const idDetalle = useId();
  const enunciado = v.etiqueta.trim();
  const conEnunciado = enunciado !== "" && enunciado !== rotulo;
  const d = leida?.estado === "lista" ? distribucionDe(v.tipo, leida.resultado) : null;
  const detalle = [NOMBRE_DE_PREGUNTA[v.tipo], filtro ? "Filtro del tablero" : null, enLaPagina ? "Ya está en la página" : null, d ? textoDeDistribucion(d) : null].filter(Boolean).join(". ");
  return (
    <TarjetaAccionable
      as="li"
      variante="fila"
      className={`tablero-bib-pregunta${arrastre.arrastrando ? " is-arrastrando" : ""}`}
      data-tipo={v.tipo}
      data-en-pagina={enLaPagina ? "si" : undefined}
      data-qa-geometry-member
    >
      <span className="tablero-bib-pregunta-cuerpo">
      {/* Lo dice el botón en su descripción: las marcas son para quien ve. */}
      <span className="tablero-bib-pregunta-marcas" aria-hidden="true">
        <span className="tablero-bib-tipo" data-tono={TONO_DEL_TIPO[v.tipo]}>
          <IconoDeTipo tipo={v.tipo} />
          {NOMBRE_DE_PREGUNTA[v.tipo]}
        </span>
        {filtro ? (
          <span className="tablero-bib-filtro">
            <Filter size={11} aria-hidden="true" />
            Filtro
          </span>
        ) : null}
        {enLaPagina ? (
          <span className="tablero-bib-enpagina">
            <Check size={11} aria-hidden="true" />
            En la página
          </span>
        ) : null}
      </span>
      <AccionPrincipal
        ref={arrastre.ref}
        {...arrastre.listeners}
        className="tablero-accion tablero-bib-pregunta-accion"
        onClick={() => alAnadir(v)}
        aria-label={`Añadir ${rotulo}`}
        aria-describedby={idDetalle}
        title={enunciado || undefined}
      >
        <span className="tablero-bib-pregunta-rot">{rotulo}</span>
      </AccionPrincipal>
      {conEnunciado ? (
        <span className="tablero-bib-pregunta-enun">{enunciado}</span>
      ) : null}
      <MiniDistribucion tipo={v.tipo} leida={leida} colorDe={colorDe} className="tablero-bib-pregunta-dist" />
      </span>
      <span className="tablero-bib-asa" aria-hidden="true">
        <GripVertical size={14} />
      </span>
      <span id={idDetalle} className="pulso-sr-only">
        {detalle}
      </span>
    </TarjetaAccionable>
  );
}
