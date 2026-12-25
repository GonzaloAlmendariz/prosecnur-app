// Un bloque de la multiapilada: qué es cada barra, su lista y sus ajustes.

import type { ReactNode } from "react";
import { ChevronDown, Split } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { BarraExtraBloque } from "../BarraExtraBloque";
import { categoriasDeEscala } from "../top2boxSeleccion";
import { textoPlano } from "../textoPlano";
import { parseVarRef, type VarWithSource } from "../useVariables";
import VariablePicker from "../VariablePicker";
import { InterruptoresDeGrupos } from "../laminas/cruce/InterruptoresDeGrupos";
import { gruposDelBloque, gruposExcluidos } from "../laminas/cruce/modeloGrupos";
import { useBarrasDibujadas } from "../laminas/editorGrafico/graficoEnEdicion";
import { ListaDelBloque } from "./ListaDelBloque";
import {
  datosDeGrupo, datosDePreguntas, datosDeTemas, grupoDeBloque, preguntasDeBloque, preguntasDeOtraEscala, temaNuevo, temasDe,
  tipoDeBloque, titulosDe, type Bloque, type Registro, type TipoBarra,
} from "./modeloBloques";
import { SelectorTipoBarra } from "./SelectorTipoBarra";
import type { FuentesMatriz } from "./sugerenciasMatriz";
import { TemasPorPublico } from "./TemasPorPublico";
import { cupoBarras, cupoConOtraPremisa, MAX_BARRAS_MULTIAPILADAS, MOTIVO_TOPE, type ConteoBarras } from "./topeBarras";
import type { ProblemaBloque } from "./validarBloques";

type Props = {
  bloque: Bloque;
  posicion: number;
  /** El bloque vive en una lista: lleva título y ajustes propios. */
  enLista: boolean;
  onTipo: (t: TipoBarra) => void;
  onCambio: (patch: Registro) => void;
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
  /** Con la división por grupos en un solo bloque: guarda los grupos excluidos. */
  onExcluirGrupos?: (excluidos: string[]) => void;
};

export function EditorBloque({ bloque, posicion, enLista, onTipo, onCambio, onSeparar, problemas, motivos, resolver, publicos, variables, matriz, conteo, argsGrafico, onExcluirGrupos }: Props) {
  const tipo = tipoDeBloque(bloque);
  const refs = preguntasDeBloque(bloque);
  const grupo = grupoDeBloque(bloque);
  const titulos = titulosDe(bloque.titulos_grupo);
  const ajenas = preguntasDeOtraEscala(bloque, resolver);
  const cupo = cupoBarras(conteo);
  const varios = publicos.length > 1;
  // La pregunta de otra escala ya lo dice en su fila: aquí va solo si se puede separar.
  const pendientes = problemas.filter((p) => p.tipo !== "escala" || onSeparar);
  const barras = useBarrasDibujadas();
  return (
    <>
      <div className="pulso-mapi-decisiones">
        <SelectorTipoBarra etiqueta={enLista ? `Cada barra del bloque ${posicion + 1}` : "Cada barra"} valor={tipo} onCambiar={onTipo} motivos={motivos} conMotivo={posicion === 0} />
        {tipo === "grupo" && (
          <Campo rotulo="Variable de grupo">
            <VariablePicker value={grupo || null} allowEmpty placeholder="Elegir variable" fuenteInicial={parseVarRef(refs[0] ?? "").source ?? undefined}
              onChange={(g) => onCambio(datosDeGrupo(refs, g ?? "", titulos))} />
          </Campo>
        )}
      </div>

      {tipo === "publico" ? (
        <TemasPorPublico
          temas={temasDe(bloque.vars, bloque.titulos_grupo)}
          publicos={publicos} variables={variables} matriz={matriz} nuevoTema={temaNuevo} unidad="enunciado" bloque={posicion}
          cupo={cupo} cupoOtroTema={cupoConOtraPremisa(conteo)} tope={conteo.tope ?? MAX_BARRAS_MULTIAPILADAS}
          onChange={(temas) => onCambio(datosDeTemas(temas))}
        />
      ) : (
        <ListaDelBloque refs={refs} resolver={resolver} conPublico={varios} otraEscala={ajenas} etiqueta="Preguntas del bloque"
          bloque={posicion} porGrupos={tipo === "grupo"} bloqueo={tipo === "pregunta" && cupo < 1 ? MOTIVO_TOPE : undefined}
          onChange={(r) => onCambio(tipo === "grupo" ? datosDeGrupo(r, grupo, titulos) : datosDePreguntas(r))} />
      )}
      {tipo === "grupo" && grupo && refs.length > 0 && (
        <InterruptoresDeGrupos grupos={gruposDelBloque(barras, posicion, refs)} excluidos={onExcluirGrupos ? gruposExcluidos(argsGrafico.excluir_grupos) : []} onCambiar={onExcluirGrupos} />
      )}
      {pendientes.length > 0 && (
        <ul className="pulso-mapi-problemas" role="status" aria-label="Pendientes del bloque">
          {pendientes.map((p) => (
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
