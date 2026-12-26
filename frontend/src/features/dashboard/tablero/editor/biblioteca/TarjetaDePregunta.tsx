/**
 * Una pregunta de la biblioteca (prototipo aprobado, `editor.js`, `listaVariables`): su tipo en un ícono y una línea
 * fina de texto con el color de su tipo (tokens `--tipo-*`, sin píldora rellena), la marca de filtro del tablero, el
 * enunciado y la distribución de sus respuestas, cada pregunta en su tarjeta con borde.
 *
 * La tarjeta entera es el control: un clic o Enter la elige, sin tocar la página (decisión I6). La elegida muestra el
 * botón "Agregar a la página", que añade su bloque al final de la página; arrastrada va al lienzo o a una casilla del
 * inspector. El asa de la derecha es solo la señal de que se arrastra. Una pregunta que ya está en la página o en otra
 * página del tablero lo dice y se puede agregar otra vez.
 *
 * Para ayudar a escogerla, junto al tipo va el gráfico con que nace, el nivel de una pregunta territorial (con su
 * acción de mapa, `AccionDeMapa`) y la marca de recodificada.
 */

import { memo, useCallback, useEffect, useId } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { AccionPrincipal, TARJETA_SECUNDARIA, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { ArrowRight, Check, Filter, GripVertical, MapPin, Plus, Shuffle } from "../../../../../vendor/lucide-react";
import { NOMBRE_DE_PREGUNTA } from "../../modelo/catalogo";
import { NOMBRE_DEL_NIVEL } from "../../modelo/geo";
import type { NivelTerritorio, TipoPregunta, VariableDeFuente } from "../../modelo/tipos";
import { useArrastreDePregunta } from "../arrastre/ArrastreDePreguntas";
import { IconoDeTipo } from "../controles/IconoDeTipo";
import { AccionDeMapa } from "./AccionDeMapa";
import { rotuloSinMarcaDeRecodificada } from "./clasesDePregunta";
import { useBibliotecaStore } from "./useBibliotecaStore";
import { distribucionDe, textoDeDistribucion } from "./distribucion";
import type { DistribucionLeida } from "./distribuciones";
import { MiniDistribucion } from "./MiniDistribucion";

/** Familia de color de cada tipo de pregunta: una opción y escala comparten la suya, como en el resto de la app. */
export const TONO_DEL_TIPO: Record<TipoPregunta, "so" | "sm" | "int"> = { unica: "so", escala: "so", multiple: "sm", numerica: "int", orden: "sm" };

export type TarjetaDePreguntaProps = {
  pregunta: VariableDeFuente;
  /** El rótulo del documento o, sin él, el enunciado. */
  rotulo: string;
  /** Es filtro del tablero. */
  filtro: boolean;
  /** Ya está en la página abierta. */
  enLaPagina: boolean;
  /** Nombre de la otra página del tablero que ya la usa, si no está en la abierta. */
  enOtraPagina?: string | null;
  /** Nombre del gráfico con que nace al añadirla. */
  grafico?: string;
  /** Nivel del mapa si la pregunta es territorial. */
  nivel?: NivelTerritorio | null;
  /** Es la pregunta territorial que el estudio declaró en Datos: su mapa se puede añadir ya. */
  declarada?: boolean;
  /** Es una recodificada de Codificación. */
  recodificada?: boolean;
  /** La pregunta original de una recodificada: no tiene tarjeta propia y se añade desde esta. */
  original?: VariableDeFuente | null;
  /** La original ya está en la página abierta. */
  originalEnLaPagina?: boolean;
  leida: DistribucionLeida | undefined;
  /** Color de una opción de una pregunta: el mismo para todas las tarjetas, así la tarjeta no se repinta por él. */
  colorDe?: (variable: string, codigo: string | null) => string | null;
  alAnadir: (v: VariableDeFuente) => void;
  /** Añade el mapa de la pregunta declarada o prepara el paso a Datos, Territorio. Sin él, la tarjeta no ofrece el mapa. */
  alMapa?: (v: VariableDeFuente, nivel: NivelTerritorio, declarada: boolean) => void;
};

/** Con `memo`: una biblioteca de cientos de preguntas solo vuelve a pintar la tarjeta que cambió. */
export const TarjetaDePregunta = memo(TarjetaDePreguntaSinMemo);

function TarjetaDePreguntaSinMemo({
  pregunta: v,
  rotulo,
  filtro,
  enLaPagina,
  enOtraPagina = null,
  grafico,
  nivel = null,
  declarada = false,
  recodificada = false,
  original = null,
  originalEnLaPagina = false,
  leida,
  colorDe: colorDeLaPregunta,
  alAnadir,
  alMapa,
}: TarjetaDePreguntaProps) {
  const variable = v.variable;
  const colorDe = useCallback((codigo: string | null) => colorDeLaPregunta?.(variable, codigo) ?? null, [colorDeLaPregunta, variable]);
  const arrastre = useArrastreDePregunta({ variable: v.variable, rotulo, tipo: v.tipo });
  const idDetalle = useId();
  // Solo la tarjeta que entra o sale de la elección se vuelve a pintar.
  const elegida = useBibliotecaStore((s) => s.elegida === variable);
  // Escape suelta la elegida, como otro clic sobre ella: el botón "Agregar a la página" se va.
  useEffect(() => {
    if (!elegida) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) useBibliotecaStore.getState().elegir(null);
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [elegida]);
  const enunciado = v.etiqueta.trim();
  // La marca de recodificada va aparte: el rótulo a la vista no la repite. El nombre accesible sí lleva el rótulo entero.
  const visible = recodificada ? rotuloSinMarcaDeRecodificada(rotulo) : rotulo;
  const conEnunciado = enunciado !== "" && enunciado !== visible;
  const d = leida?.estado === "lista" ? distribucionDe(v.tipo, leida.resultado) : null;
  const detalle = [
    NOMBRE_DE_PREGUNTA[v.tipo],
    grafico ? `Se añade como ${grafico}` : null,
    nivel ? `Territorial, ${NOMBRE_DEL_NIVEL[nivel].toLowerCase()}` : null,
    recodificada ? "Recodificada" : null,
    filtro ? "Filtro del tablero" : null,
    enLaPagina ? "Ya está en la página" : enOtraPagina ? `Ya está en ${enOtraPagina}` : null,
    originalEnLaPagina ? "La original ya está en la página" : null,
    d ? textoDeDistribucion(d) : null,
  ]
    .filter(Boolean)
    .join(". ");
  return (
    <TarjetaAccionable
      as="li"
      variante="tarjeta"
      seleccionada={elegida}
      className={`tablero-bib-pregunta${arrastre.arrastrando ? " is-arrastrando" : ""}`}
      data-tipo={v.tipo}
      data-variable={v.variable}
      data-en-pagina={enLaPagina ? "si" : undefined}
      data-en-tablero={enLaPagina || enOtraPagina ? "si" : undefined}
      data-territorial={nivel ?? undefined}
      data-recodificada={recodificada ? "si" : undefined}
      data-qa-geometry-member
    >
      <span className="tablero-bib-pregunta-cuerpo">
      <AccionPrincipal
        ref={arrastre.ref}
        {...arrastre.listeners}
        className="tablero-accion tablero-bib-pregunta-accion"
        onClick={() => useBibliotecaStore.getState().elegir(variable)}
        aria-label={rotulo}
        aria-pressed={elegida}
        aria-describedby={idDetalle}
        title={enunciado || undefined}
      >
        <span className="tablero-bib-pregunta-rot">{visible}</span>
      </AccionPrincipal>
      {conEnunciado ? (
        <span className="tablero-bib-pregunta-enun">{enunciado}</span>
      ) : null}
      <MiniDistribucion tipo={v.tipo} leida={leida} colorDe={colorDe} className="tablero-bib-pregunta-dist" />
      {nivel && alMapa ? <AccionDeMapa accion={declarada ? "anadir" : "armar"} rotulo={rotulo} alElegir={() => alMapa(v, nivel, declarada)} /> : null}
      {/* Pie de propiedades: a la izquierda lo que la pregunta es (tipo, gráfico, nivel, recodificada) y a la derecha
          su estado en el tablero (filtro, en la página). Lo dice el botón en su descripción: las marcas son para quien ve. */}
      <span className="tablero-bib-pregunta-pie" aria-hidden="true">
        <span className="tablero-bib-pregunta-marcas">
          <span className="tablero-bib-tipo" data-tono={TONO_DEL_TIPO[v.tipo]}>
            <IconoDeTipo tipo={v.tipo} />
            {NOMBRE_DE_PREGUNTA[v.tipo]}
          </span>
          {grafico ? (
            <span className="tablero-bib-grafico">
              <ArrowRight size={10} aria-hidden="true" />
              {grafico}
            </span>
          ) : null}
          {nivel ? (
            <span className="tablero-bib-territorial">
              <MapPin size={11} aria-hidden="true" />
              {NOMBRE_DEL_NIVEL[nivel]}
            </span>
          ) : null}
          {recodificada ? (
            <span className="tablero-bib-recodificada">
              <Shuffle size={11} aria-hidden="true" />
              Recodificada
            </span>
          ) : null}
        </span>
        {filtro || enLaPagina || enOtraPagina || originalEnLaPagina ? (
          <span className="tablero-bib-pregunta-estado">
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
            ) : enOtraPagina ? (
              <span className="tablero-bib-enpagina" title={`En ${enOtraPagina}`}>
                <Check size={11} aria-hidden="true" />
                En el tablero
              </span>
            ) : null}
            {originalEnLaPagina ? (
              <span className="tablero-bib-enpagina">
                <Check size={11} aria-hidden="true" />
                Original en la página
              </span>
            ) : null}
          </span>
        ) : null}
      </span>
      {elegida ? (
        <span className="tablero-bib-pregunta-agregar">
          <PulsoButton
            variant="primary"
            size="sm"
            className={TARJETA_SECUNDARIA}
            aria-label={`Agregar a la página: ${rotulo}`}
            onClick={() => {
              alAnadir(v);
              useBibliotecaStore.getState().elegir(null);
            }}
          >
            <Plus size={14} aria-hidden="true" />
            Agregar a la página
          </PulsoButton>
          {original ? (
            <PulsoButton
              variant="ghost"
              size="sm"
              className={TARJETA_SECUNDARIA}
              aria-label={`Agregar la pregunta original: ${visible}`}
              title="Con las respuestas antes de recodificar"
              onClick={() => {
                alAnadir(original);
                useBibliotecaStore.getState().elegir(null);
              }}
            >
              Agregar la original
            </PulsoButton>
          ) : null}
        </span>
      ) : null}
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
