// Un bloque de la multiapilada: qué es cada barra, su lista y sus ajustes. Con un solo bloque no hay marco ni cabecera;
// con varios, cada uno se contrae y su cabecera dice qué compara.

import { useId, type ReactNode } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, Split, X } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { BarraExtraBloque } from "../BarraExtraBloque";
import { categoriasDeEscala } from "../top2boxSeleccion";
import { describeScale } from "../multiApiladasScale";
import { textoPlano } from "../textoPlano";
import type { VarWithSource } from "../useVariables";
import VariablePicker from "../VariablePicker";
import { ListaDelBloque } from "./ListaDelBloque";
import {
  datosDeGrupo, datosDePreguntas, datosDeTemas, grupoDeBloque, preguntasDeBloque, preguntasDeOtraEscala, temaNuevo, temasDe,
  tipoDeBloque, titulosDe, type Bloque, type Registro, type TipoBarra,
} from "./modeloBloques";
import { resumenDeBloque } from "./resumenBloque";
import { MiniaturaTipo, SelectorTipoBarra } from "./SelectorTipoBarra";
import type { FuentesMatriz } from "./sugerenciasMatriz";
import { TemasPorPublico } from "./TemasPorPublico";
import { cupoBarras, cupoConOtraPremisa, MAX_BARRAS_MULTIAPILADAS, MOTIVO_TOPE, type ConteoBarras } from "./topeBarras";
import type { ProblemaBloque } from "./validarBloques";

type Props = {
  bloque: Bloque;
  posicion: number;
  total: number;
  /** El bloque vive en una lista: lleva marco, cabecera, título y ajustes propios. */
  enLista: boolean;
  abierto: boolean;
  onAlternar: () => void;
  onTipo: (t: TipoBarra) => void;
  onCambio: (patch: Registro) => void;
  onMover: (d: -1 | 1) => void;
  onQuitar: () => void;
  /** Parte el bloque por escala; ausente si no se puede. */
  onSeparar?: () => void;
  problemas: readonly ProblemaBloque[];
  motivos: Partial<Record<TipoBarra, string>>;
  resolver: (ref: string) => VarWithSource | undefined;
  publicos: readonly string[];
  variables: readonly VarWithSource[];
  matriz: FuentesMatriz;
  conteo: ConteoBarras;
  /** Args del gráfico: de ahí hereda el bloque la columna que no declara. */
  argsGrafico: Registro;
};

export function EditorBloque(props: Props) {
  const { bloque, posicion, total, enLista, abierto, onAlternar, onMover, onQuitar, problemas } = props;
  const id = useId();
  if (!enLista) return <CuerpoDelBloque {...props} />;
  const n = posicion + 1;
  const titulo = typeof bloque.titulo === "string" ? bloque.titulo.trim() : "";
  const pendiente = problemas.length > 0;
  return (
    <section className={`pulso-mapi-bloque${abierto ? " is-abierto" : ""}`} aria-labelledby={`${id}-nombre`}
      data-qa-geometry-member="" data-qa-geometry-group="graficos/mapi-bloque" data-qa-geometry-contract="intrinsic">
      <div className="pulso-mapi-bloque-cabeza">
        <button type="button" className="pulso-mapi-bloque-boton" aria-expanded={abierto} aria-controls={`${id}-cuerpo`} onClick={onAlternar}>
          <MiniaturaTipo tipo={tipoDeBloque(bloque)} />
          <span className="pulso-mapi-bloque-texto">
            <span className="pulso-mapi-bloque-nombre" id={`${id}-nombre`}>{titulo || `Bloque ${n}`}</span>
            <span className="pulso-mapi-bloque-resumen">
              {resumenDeBloque(bloque)}
              {!abierto && pendiente && <span className="pulso-mapi-pendiente"><AlertTriangle size={12} aria-hidden="true" /> Por revisar</span>}
            </span>
          </span>
          <ChevronDown size={16} aria-hidden="true" className="pulso-mapi-chevron" />
        </button>
        <span className="pulso-mapi-acciones">
          {total > 1 && (
            <>
              <PulsoButton variant="icon" tone="quiet" size="sm" aria-label={`Subir el bloque ${n}`} disabled={posicion === 0} onClick={() => onMover(-1)}><ArrowUp aria-hidden="true" /></PulsoButton>
              <PulsoButton variant="icon" tone="quiet" size="sm" aria-label={`Bajar el bloque ${n}`} disabled={posicion === total - 1} onClick={() => onMover(1)}><ArrowDown aria-hidden="true" /></PulsoButton>
              <PulsoButton variant="icon" tone="quiet" size="sm" intent="remove" aria-label={`Quitar el bloque ${n}`} onClick={onQuitar}><X aria-hidden="true" /></PulsoButton>
            </>
          )}
        </span>
      </div>
      {abierto && <div id={`${id}-cuerpo`} className="pulso-mapi-bloque-cuerpo"><CuerpoDelBloque {...props} /></div>}
    </section>
  );
}

function CuerpoDelBloque({ bloque, posicion, enLista, onTipo, onCambio, onSeparar, problemas, motivos, resolver, publicos, variables, matriz, conteo, argsGrafico }: Props) {
  const tipo = tipoDeBloque(bloque);
  const refs = preguntasDeBloque(bloque);
  const grupo = grupoDeBloque(bloque);
  const titulos = titulosDe(bloque.titulos_grupo);
  const ajenas = preguntasDeOtraEscala(bloque, resolver);
  const cupo = cupoBarras(conteo);
  const escala = refs.map(resolver).find((v) => v?.choices?.length);
  const varios = publicos.length > 1;
  return (
    <>
      <SelectorTipoBarra etiqueta={enLista ? `Cada barra del bloque ${posicion + 1}` : "Cada barra"} valor={tipo} onCambiar={onTipo} motivos={motivos} />

      {tipo === "publico" ? (
        <TemasPorPublico
          temas={temasDe(bloque.vars, bloque.titulos_grupo)}
          publicos={publicos} variables={variables} matriz={matriz} nuevoTema={temaNuevo} publicosOpcionales
          cupo={cupo} cupoOtroTema={cupoConOtraPremisa(conteo)} tope={conteo.tope ?? MAX_BARRAS_MULTIAPILADAS}
          onChange={(temas) => onCambio(datosDeTemas(temas))}
        />
      ) : (
        <Campo rotulo={tipo === "grupo" && refs.length <= 1 ? "Pregunta" : "Preguntas"}>
          <ListaDelBloque refs={refs} resolver={resolver} conPublico={varios} otraEscala={ajenas} etiqueta="Preguntas del bloque"
            bloqueo={tipo === "pregunta" && cupo < 1 ? MOTIVO_TOPE : undefined}
            onChange={(r) => onCambio(tipo === "grupo" ? datosDeGrupo(r, grupo, titulos) : datosDePreguntas(r))} />
        </Campo>
      )}
      {tipo === "grupo" && (
        <Campo rotulo="Variable de grupo">
          <VariablePicker value={grupo || null} allowEmpty placeholder="Elegir variable"
            onChange={(g) => onCambio(datosDeGrupo(refs, g ?? "", titulos))} />
        </Campo>
      )}

      {escala && !ajenas.length && (
        <p className="pulso-mapi-escala"><span>Escala</span> {describeScale(escala)}</p>
      )}
      {problemas.length > 0 && (
        <ul className="pulso-mapi-problemas" role="status" aria-label="Pendientes del bloque">
          {problemas.map((p) => (
            <li key={p.mensaje}>
              <span>{p.mensaje}</span>
              {p.tipo === "escala" && onSeparar && (
                <PulsoButton variant="secondary" size="sm" onClick={onSeparar}><Split aria-hidden="true" /> Separar en bloques</PulsoButton>
              )}
            </li>
          ))}
        </ul>
      )}

      {tipo === "grupo" && refs.length > 1 && (
        <details className="pulso-mapi-plegable">
          <summary>Títulos de las preguntas<ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="pulso-mapi-plegable-cuerpo">
            {refs.map((r) => {
              const enunciado = textoPlano(resolver(r)?.label ?? r);
              return (
                <Campo key={r} rotulo={enunciado} comoEtiqueta>
                  <input className="pulso-f6-input" value={titulos[r] ?? ""} placeholder="Enunciado completo"
                    onChange={(e) => onCambio({ titulos_grupo: { ...titulos, [r]: e.target.value } })} />
                </Campo>
              );
            })}
          </div>
        </details>
      )}
      {enLista && (
        <details className="pulso-mapi-plegable">
          <summary>Título, altura y Top Two Box del bloque<ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="pulso-mapi-plegable-cuerpo">
            <Campo rotulo="Título" comoEtiqueta>
              <input className="pulso-f6-input" value={String(bloque.titulo ?? "")} onChange={(e) => onCambio({ titulo: e.target.value })} />
            </Campo>
            <Campo rotulo="Subtítulo" comoEtiqueta>
              <input className="pulso-f6-input" value={String(bloque.subtitulo ?? "")} onChange={(e) => onCambio({ subtitulo: e.target.value })} />
            </Campo>
            <Campo rotulo="Altura frente a los demás bloques" comoEtiqueta>
              <input className="pulso-f6-input" type="number" min={0.1} step={0.1} placeholder="Automática" value={typeof bloque.altura_rel === "number" ? bloque.altura_rel : ""}
                onChange={(e) => onCambio({ altura_rel: e.target.value === "" ? null : Number(e.target.value) })} />
            </Campo>
            <BarraExtraBloque block={bloque} laminaArgs={argsGrafico} categorias={categoriasDeEscala(refs, resolver)} onChange={onCambio} />
          </div>
        </details>
      )}
    </>
  );
}

function Campo({ rotulo, comoEtiqueta = false, children }: { rotulo: string; /** El rótulo nombra el único control de adentro. */ comoEtiqueta?: boolean; children: ReactNode }) {
  const Marco = comoEtiqueta ? "label" : "div";
  return (
    <Marco className="pulso-mapi-campo">
      <span className="pulso-f6-dato-rotulo">{rotulo}</span>
      {children}
    </Marco>
  );
}
