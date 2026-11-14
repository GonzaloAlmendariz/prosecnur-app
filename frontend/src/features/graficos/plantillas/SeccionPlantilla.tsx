// Una sección del cuestionario en la pestaña Plantillas: el interruptor de la sección, su conteo y, al abrirla, sus
// preguntas con el gráfico de cada una. La apertura anima `grid-template-rows` de 0fr a 1fr con los tokens de
// movimiento (plantillas.css); cerrada, la lista queda oculta para el foco y el lector de pantalla.

import { ChevronRight } from "../../../vendor/lucide-react";
import type { GraficoPorPregunta, PreguntaDelInforme, SeccionDelInforme } from "../../../api/graficosEstructura";
import { Panel } from "../../../components/Panel";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ROTULO_GRAFICO, conteo, estadoSeccion, laminasDeSeccion } from "./modeloPlantillas";

export function SeccionPlantilla({ seccion: s, visibles, abierta, onAbrir, onIncluirSeccion, onIncluirPregunta, onGrafico }: {
  seccion: SeccionDelInforme;
  visibles: readonly PreguntaDelInforme[];
  abierta: boolean;
  onAbrir: () => void;
  onIncluirSeccion: () => void;
  onIncluirPregunta: (q: PreguntaDelInforme, dentro: boolean) => void;
  onGrafico: (q: PreguntaDelInforme, grafico: GraficoPorPregunta) => void;
}) {
  const estado = estadoSeccion(s);
  const dentro = s.preguntas.filter((q) => q.dentro).length;
  const laminas = laminasDeSeccion(s);
  const idLista = `plantillas-seccion-${s.titulo.replace(/\W+/g, "-")}`;
  return (
    <li className="pulso-plantillas-seccion" data-estado={estado} data-abierta={abierta ? "si" : "no"}>
      <Panel noPadding variant={estado === "ninguna" ? "subtle" : "content"} aria-label={s.titulo}>
        <div className="pulso-plantillas-seccion-cabeza">
          <PulsoSwitch size="sm" ariaLabel={`Incluir la sección ${s.titulo}`} checked={estado !== "ninguna"} onCheckedChange={onIncluirSeccion} />
          <button type="button" className="pulso-plantillas-seccion-abrir" aria-expanded={abierta} aria-controls={idLista} onClick={onAbrir}>
            <span className="pulso-plantillas-seccion-texto">
              <strong>{s.titulo}</strong>
              <small>{formatoConteo(dentro)} de {conteo(s.preguntas.length, "pregunta", "preguntas")}</small>
            </span>
            <span className="pulso-plantillas-seccion-laminas">{laminas > 0 ? conteo(laminas, "lámina", "láminas") : "Fuera del informe"}</span>
            <ChevronRight size={16} aria-hidden="true" className="pulso-plantillas-seccion-chevron" />
          </button>
        </div>
        <div className="pulso-plantillas-seccion-cuerpo" id={idLista}>
          <div className="pulso-plantillas-seccion-interior">
            <ul className="pulso-plantillas-preguntas" data-qa-geometry-group="graficos/plantillas-preguntas" data-qa-geometry-contract="intrinsic">
              {visibles.map((q) => (
                <li key={q.ref} className="pulso-plantillas-pregunta" data-dentro={q.dentro ? "si" : "no"}>
                  <PulsoSwitch size="sm" ariaLabel={`Incluir ${q.etiqueta}`} checked={q.dentro} onCheckedChange={(v) => onIncluirPregunta(q, v)} />
                  <span className="pulso-plantillas-pregunta-texto">
                    {q.etiqueta}
                    {q.porRegistro && <small>Por miembro o registro</small>}
                  </span>
                  <span className="pulso-plantillas-tipo">{q.tipo}</span>
                  {q.graficosPosibles.length < 2 ? (
                    <span className="pulso-plantillas-grafico-unico">{ROTULO_GRAFICO[q.grafico]}</span>
                  ) : (
                    <PulsoSelect
                      size="sm"
                      ariaLabel={`Gráfico de ${q.etiqueta}`}
                      value={q.grafico}
                      disabled={!q.dentro}
                      onValueChange={(v) => onGrafico(q, v as GraficoPorPregunta)}
                      options={q.graficosPosibles.map((g) => ({ value: g, label: ROTULO_GRAFICO[g] }))}
                    />
                  )}
                  <span className="pulso-plantillas-pregunta-laminas">{q.dentro ? conteo(q.laminas, "lámina", "láminas") : "Fuera"}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Panel>
    </li>
  );
}
