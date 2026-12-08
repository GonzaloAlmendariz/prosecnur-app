// Contenido de una sección en su ficha: cada elemento directo con su tipo, su número, su texto y sus marcas; elegir uno
// lo abre. Recorrido del 2026-12-08: el número es el de la cabecera de cada pregunta (antes contaba también los campos
// automáticos), la cuenta dice qué hay ("8 preguntas y 1 cálculo", no "9 elementos") y un `${x}` en el texto se lee
// [Texto de la pregunta], como en la Estructura y Probar.

import { useMemo } from "react";
import { Eye } from "../../../../vendor/lucide-react";
import { elementosDeSeccion } from "../ContenidoSeccion";
import { textoPreguntaPlano, type LectorReferencias } from "../../helpers/markdownPregunta";
import { TypeIcon } from "../../kit";
import type { BuilderStructure } from "../../types";
import { numerosDePreguntas, resumenDeContenido } from "./modeloFicha";

export function ContenidoFicha({ structure, filaSeccion, onSelectRow }: {
  structure: BuilderStructure | null;
  filaSeccion: number;
  onSelectRow: (rowIndex: number) => void;
}) {
  const elementos = elementosDeSeccion(structure, filaSeccion);
  const numeros = numerosDePreguntas(structure);
  const lector = useMemo<LectorReferencias>(() => {
    const etiquetas = new Map((structure?.outline ?? []).map((n) => [n.name, n.label]));
    return { etiquetaDe: (name) => etiquetas.get(name) };
  }, [structure]);
  return (
    <section className="xfcs" aria-label="Contenido de la sección">
      <header className="xfcs__cab">
        <span className="xfcs__tit">Contenido</span>
        <span className="xfcs__n">{resumenDeContenido(elementos)}</span>
      </header>
      {elementos.length ? (
        <ol className="xfcs__lista" data-qa-geometry-group="xlsform/seccion-contenido" data-qa-geometry-contract="intrinsic">
          {elementos.map((n) => {
            const esSeccion = n.kind === "section" || n.kind === "repeat";
            const texto = textoPreguntaPlano(n.label || n.name, lector) || n.name;
            return (
              <li key={n.rowIndex} data-qa-geometry-member="">
                <button type="button" className="xfcs__fila" onClick={() => onSelectRow(n.rowIndex)}>
                  <TypeIcon baseType={esSeccion ? "begin_group" : n.typeInfo.base} size={14} />
                  <span className="xfcs__num">{numeros.get(n.rowIndex) ?? ""}</span>
                  <span className="xfcs__txt" title={texto}>{texto}</span>
                  <span className="xfcs__marcas">
                    {n.relevant.trim() ? <span className="xfcs__cond" title="Aparece solo si se cumple su condición"><Eye size={12} aria-hidden="true" /></span> : null}
                    {n.required ? <span className="xfcs__obl" title="Obligatoria">*</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="xfcs__vacio">La sección está vacía. Agrega preguntas con el botón + del esquema o incluye la siguiente.</p>
      )}
    </section>
  );
}
