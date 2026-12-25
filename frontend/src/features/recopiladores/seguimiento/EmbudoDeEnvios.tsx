// Material de campo > Correo > Seguimiento de una campaña: el embudo de cada envío (propuesta M4 del diagnóstico del
// correo, 2026-12-10). Una fila por envío del plan de la campaña con cuántos lo recibieron, abrieron, hicieron clic y
// respondieron, cada paso como barra sobre los que recibieron. Cifras de Monitoreo › Correo, las mismas de
// "Rendimiento por envío" del Plan del estudio; modelo: modeloEmbudoDeEnvios.ts.
//
// Contrato de Superficie: C1, panel intrínseco "Embudo por envío"; C2, cada envío ocupa una fila de alto fijo con
// cuatro pasos de ancho igual; C3, sin cifras el vacío dice por qué y vive en el panel; C4, en ventanas angostas los
// pasos bajan a dos columnas.

import { useEffect, useState } from "react";

import { apiPlanDelEstudio, type PlanDelEstudio } from "../../../api/materialPlanDelEstudio";
import { Panel } from "../../../components/Panel";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Filter } from "../../../vendor/lucide-react";
import { embudoDeLaCampana, type EmbudoDelEnvio } from "./modeloEmbudoDeEnvios";
import "./embudoDeEnvios.css";

const porcentaje = (n: number) => `${(n * 100).toFixed(1)} %`;

const fechaDia = (dia: string) => {
  if (!dia) return "Sin fecha";
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" });
};

function FilaDelEnvio({ e }: { e: EmbudoDelEnvio }) {
  const estado = e.salio ? `Salió el ${fechaDia(e.dia)}` : `Sale el ${fechaDia(e.dia)}`;
  return (
    <li className="rec-embudo-fila">
      <div className="rec-embudo-envio">
        <strong>{e.rotulo}</strong>
        <small>{e.dia ? estado : "Sin fecha"}</small>
      </div>
      {e.pasos[0].personas == null ? (
        <p className="rec-embudo-sin">
          {e.sinCifras ? "Salió, pero Monitoreo todavía no leyó sus cifras." : "Todavía no salió."}
        </p>
      ) : (
        <ol className="rec-embudo-pasos" aria-label={`Embudo de ${e.rotulo}`}>
          {e.pasos.map((p) => (
            <li key={p.clave} className={`rec-embudo-paso is-${p.clave}`}>
              <span className="rec-embudo-rotulo">{p.rotulo}</span>
              <span className="rec-embudo-pista" aria-hidden><i style={{ width: `${Math.round((p.tasa ?? 0) * 100)}%` }} /></span>
              <span className="rec-embudo-cifra">
                {p.personas == null ? "Sin dato" : formatoConteo(p.personas)}
                {p.clave !== "recibieron" && p.tasa != null ? <small> ({porcentaje(p.tasa)})</small> : null}
              </span>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}

export function EmbudoDeEnvios({ campanaId }: { campanaId: string }) {
  const [plan, setPlan] = useState<PlanDelEstudio | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    apiPlanDelEstudio(ctrl.signal).then(setPlan, (err: unknown) => {
      if ((err as { name?: string })?.name !== "AbortError") setError(true);
    });
    return () => ctrl.abort();
  }, [campanaId]);

  if (error) return null;
  if (!plan) return null;
  const embudo = embudoDeLaCampana(plan, campanaId);
  if (!embudo || !embudo.envios.length) return null;
  const nota = !embudo.conCifras
    ? embudo.fuente === "sin_lectura"
      ? "Las cifras salen de la lectura de Mailchimp en Monitoreo › Control › Correo, que todavía no se hizo."
      : "Ningún envío de esta campaña tiene cifras leídas todavía."
    : embudo.fuente === "monitoreo"
      ? "Abrieron, hicieron clic y respondieron se leen sobre los que recibieron ese envío. Una respuesta se atribuye al envío donde hizo clic o, sin clic, al último que recibió antes de responder."
      : "Monitoreo todavía no cruzó el universo del estudio: sin respuestas por envío. Recibieron, abrieron y clic salen del reporte de Mailchimp.";
  return (
    <Panel
      className="rec-embudo"
      aria-label="Embudo por envío"
      title={<><Filter size={16} aria-hidden /> Embudo por envío</>}
      data-qa-geometry-member
    >
      {embudo.conCifras ? (
        <ul className="rec-embudo-lista">
          {embudo.envios.map((e) => <FilaDelEnvio key={e.sendId} e={e} />)}
        </ul>
      ) : null}
      <p className="rec-embudo-nota">{nota}</p>
    </Panel>
  );
}
