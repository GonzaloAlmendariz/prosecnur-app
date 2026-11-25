/**
 * Una sección del cuestionario en la biblioteca: su nombre con cuántas preguntas lista, el botón que añade a la
 * página las que faltan y sus tarjetas. La cabecera queda pegada arriba mientras se recorre la sección y pliega la
 * lista. Las distribuciones de sus preguntas se piden cuando la sección entra a la vista.
 */

import { useEffect, useId, useRef } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { ChevronDown, ListPlus } from "../../../../../vendor/lucide-react";
import type { VariableDeFuente } from "../../modelo/tipos";
import { claveDeDistribucion, pedirDistribuciones, useDistribucionesStore } from "./distribuciones";
import { rotuloDeAnadirSeccion, type GrupoDePreguntas, type SeccionALaPagina } from "./modeloBiblioteca";
import { TarjetaDePregunta } from "./TarjetaDePregunta";
import { useBibliotecaStore } from "./useBibliotecaStore";

export type SeccionDePreguntasProps = {
  grupo: GrupoDePreguntas;
  /** Qué entra a la página al añadir la sección; `null` si no se sabe qué página está abierta. */
  seccion: SeccionALaPagina | null;
  /** La búsqueda abre todas las secciones: lo que coincide se ve. */
  buscando: boolean;
  /** Base en la que se piden las distribuciones; `null` en un estudio de una sola base. */
  base: string | null;
  rotuloDe: (v: VariableDeFuente) => string;
  esFiltro: (variable: string) => boolean;
  enLaPagina: ReadonlySet<string> | null;
  colorDe: (variable: string, codigo: string | null) => string | null;
  alAnadir: (v: VariableDeFuente) => void;
  alAnadirSeccion: (s: SeccionALaPagina) => void;
};

export function SeccionDePreguntas({ grupo, seccion, buscando, base, rotuloDe, esFiltro, enLaPagina, colorDe, alAnadir, alAnadirSeccion }: SeccionDePreguntasProps) {
  const clave = grupo.id || "sin";
  const plegada = useBibliotecaStore((s) => s.plegadas[clave] === true) && !buscando;
  const leidas = useDistribucionesStore((s) => s.leidas);
  const raiz = useRef<HTMLElement | null>(null);
  const idLista = useId();
  const n = grupo.preguntas.length;
  const rotuloDeAnadir = seccion ? rotuloDeAnadirSeccion(seccion, n) : "";

  // Las cifras de la sección se piden al verla: una biblioteca de cientos de preguntas no las pide todas al abrir.
  const preguntas = grupo.preguntas;
  useEffect(() => {
    const el = raiz.current;
    if (!el || plegada || typeof IntersectionObserver === "undefined") return undefined;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        pedirDistribuciones(base, preguntas.map((v) => ({ variable: v.variable, tipo: v.tipo })));
        observador.disconnect();
      },
      { rootMargin: "240px 0px" },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, [base, preguntas, plegada]);

  return (
    <section ref={raiz} className="tablero-bib-grupo" aria-label={grupo.seccion} data-plegada={plegada ? "si" : undefined} data-qa-geometry-member>
      <div className="tablero-bib-grupo-cab">
        <h4 className="tablero-bib-grupo-tit">
          <button
            type="button"
            className="tablero-bib-grupo-plegar"
            aria-expanded={!plegada}
            aria-controls={idLista}
            disabled={buscando}
            onClick={() => useBibliotecaStore.getState().alternar(clave)}
          >
            <ChevronDown className="tablero-bib-grupo-flecha" size={14} aria-hidden="true" />
            <span className="tablero-bib-grupo-nombre">{grupo.seccion}</span>
          </button>
          <small>{n}</small>
        </h4>
        {seccion && n > 1 ? (
          <PulsoButton variant="ghost" size="sm" className="tablero-bib-grupo-anadir" disabled={!seccion.entran.length} aria-label={`${rotuloDeAnadir}, sección ${grupo.seccion}`} onClick={() => alAnadirSeccion(seccion)}>
            <ListPlus size={14} aria-hidden="true" />
            {rotuloDeAnadir}
          </PulsoButton>
        ) : null}
      </div>
      <ul id={idLista} className="tablero-bib-lista" hidden={plegada} data-qa-geometry-group={`tablero/biblioteca/${clave}`} data-qa-geometry-contract="intrinsic">
        {plegada
          ? null
          : grupo.preguntas.map((v) => (
              <TarjetaDePregunta
                key={v.variable}
                pregunta={v}
                rotulo={rotuloDe(v)}
                filtro={esFiltro(v.variable)}
                enLaPagina={enLaPagina?.has(v.variable) ?? false}
                leida={leidas[claveDeDistribucion(base, v.variable)]}
                colorDe={(codigo) => colorDe(v.variable, codigo)}
                alAnadir={alAnadir}
              />
            ))}
      </ul>
    </section>
  );
}
