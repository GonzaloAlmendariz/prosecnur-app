// Qué se compara con qué: el texto de la pregunta, las respuestas que suman y las opciones en cada medición.

import type { PreguntaElegible, VistaMediciones } from "../../../../api/graficosMediciones";
import { PulsoButton } from "../../../../components/PulsoButton";
import { enumerar } from "../../../../lib/enumerar";
import { codigosDeCorte, tieneCifras } from "./modeloMediciones";
import { ROTULO_ACTUAL } from "./textosMediciones";

const citar = (r: readonly string[]) => `${r.length === 1 ? "respuesta" : "respuestas"}: ` + enumerar(r.map((x) => `"${x}"`));

export function TextosPorMedicion({ vista, pregunta, actual, onDetalle }: {
  vista: VistaMediciones; pregunta: VistaMediciones["preguntas"][number]; actual: PreguntaElegible; onDetalle: (id: string) => void;
}) {
  const codigos = codigosDeCorte(pregunta.corte);
  const suman = codigos.map((k) => actual.opciones.find((o) => o.codigo === k)?.rotulo ?? k);
  const escala = (n: number) => `${n} opciones`;
  return (
    <div className="pulso-mediciones-comparadas">
      <h4>Pregunta en cada medición</h4>
      <dl>
        {vista.anteriores.filter((m) => tieneCifras(m, pregunta.id)).flatMap((m) => {
          const d = m.detalles[pregunta.id];
          const entonces = codigos.map((k) => d?.respuestas?.[k]).filter((x): x is string => !!x);
          const datos = [d?.opciones ? escala(d.opciones) : "", entonces.length ? citar(entonces) : "", d?.ponderada ? "ponderada" : ""].filter(Boolean);
          return [
            <dt key={`${m.id}-n`}>{m.rotulo}</dt>,
            <dd key={m.id}>
              {d?.texto || (d?.opciones ? "Texto sin registrar" : (
                <PulsoButton variant="link" size="sm" className="pulso-mediciones-registrar" onClick={() => onDetalle(m.id)}>Registrar el texto y las opciones</PulsoButton>
              ))}
              {datos.length > 0 && <small>{datos.join(", ")}</small>}
            </dd>,
          ];
        })}
        <dt>{vista.rotulo_actual || ROTULO_ACTUAL}</dt>
        <dd>{actual.rotulo}<small>{[escala(actual.opciones.filter((o) => o.sustantiva).length), suman.length ? citar(suman) : "", actual.ponderada ? "ponderada" : ""].filter(Boolean).join(", ")}</small></dd>
      </dl>
    </div>
  );
}
