// Paso "Detalle" del filtro por opción (H3, práctica del hogar, 2026-12-08): cada opción de la lista se muestra siempre
// o solo con una respuesta de otra pregunta. Lo usan el diálogo "Nuevo filtro" y el editor al cambiar de forma.

import type { XlsformEditorSheet } from "../../../api/multiIntegrado";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { condicionPorDefecto, preguntasHabilitadoras } from "./candidatasFiltro";
import { CondicionOpcion } from "./CondicionOpcion";
import { opcionesDe } from "./modeloFiltros";
import type { AsignacionOpcion } from "./porOpcion";
import type { PreguntaElegible } from "./SelectorPreguntaFiltro";

type Props = {
  lista: string;
  choices: XlsformEditorSheet;
  candidatas: readonly PreguntaElegible[];
  asignaciones: Record<string, AsignacionOpcion>;
  onCambio: (asignaciones: Record<string, AsignacionOpcion>) => void;
};

export function CondicionesPorOpcion({ lista, choices, candidatas, asignaciones, onCambio }: Props) {
  const opciones = opcionesDe(choices, lista);
  const preguntas = preguntasHabilitadoras(candidatas, [], choices);
  if (!opciones.length) return <p className="xcf-nota">La lista <code>{lista}</code> no tiene opciones en choices.</p>;
  if (!preguntas.length) return <p className="xcf-nota">No hay preguntas de selección antes de esta.</p>;
  const conCondicion = Object.values(asignaciones).some((a) => !!a.pregunta && a.valores.length > 0);
  const alternarSiempre = (codigo: string, siempre: boolean) => {
    const condicion = siempre ? null : condicionPorDefecto(asignaciones, preguntas);
    onCambio({ ...asignaciones, [codigo]: condicion ?? { pregunta: "", valores: [], oculta: !siempre } });
  };

  return (
    <div className="xcf-campo is-ancho">
      <span className="xcf-campo__rot" id="xcf-po-titulo">Condición de cada opción</span>
      <ul className="xcf-po" aria-labelledby="xcf-po-titulo" data-qa-geometry-group="xlsform/filtros-por-opcion" data-qa-geometry-contract="intrinsic">
        {opciones.map((o) => {
          const a = asignaciones[o.codigo];
          const siempre = !a?.pregunta && !a?.oculta;
          return (
            <li key={o.codigo} className="xcf-po__fila" data-qa-geometry-member="">
              <span className="xcf-po__op"><span title={o.etiqueta}>{o.etiqueta}</span> <code>{o.codigo}</code></span>
              <PulsoSwitch size="sm" label="Siempre" ariaLabel={`${o.etiqueta} se muestra siempre`} checked={siempre}
                onCheckedChange={(v) => alternarSiempre(o.codigo, v)} />
              {siempre ? null : (
                <span className="xcf-po__cond">
                  <CondicionOpcion opcion={o.etiqueta} asignacion={a} preguntas={preguntas} editable
                    onCambio={(x) => onCambio({ ...asignaciones, [o.codigo]: x })} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {conCondicion ? null : <span className="xcf-nota">Apaga "Siempre" en las opciones que dependen de una respuesta.</span>}
    </div>
  );
}
