// Plan del estudio › Rendimiento por envío: para un público, una fila por envío del plan o ronda de Mailchimp con
// cuántos lo recibieron, abrieron, hicieron clic y respondieron, y su aporte a la base alcanzable. La barra de aporte
// usa una escala común por público para comparar envíos de un vistazo. Cifras de Monitoreo › Correo; modelo:
// modeloEfectividad.ts.

import { useState } from "react";

import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import type { FuenteDeEfectividad, PublicoDelPlan } from "../../../api/materialPlanDelEstudio";
import { formatoConteo } from "../../../lib/formatoNumero";
import { efectividadDelPlan, type FilaDeEfectividad } from "./modeloEfectividad";

const porcentaje = (n: number) => `${(n * 100).toFixed(1)} %`;

function conTasa(valor: number | null, base: number | null): string {
  if (valor == null) return "Sin dato";
  return base != null && base > 0 ? `${formatoConteo(valor)} (${porcentaje(valor / base)})` : formatoConteo(valor);
}

const fechaDia = (dia: string) => {
  const [a, m, d] = dia.split("-").map(Number);
  return dia ? new Date(a, m - 1, d).toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" }) : "";
};

const COLUMNAS: PulsoTableColumna<FilaDeEfectividad>[] = [
  {
    id: "envio", encabezado: "Envío", ancho: 220,
    celda: (f) => (
      <span className="rec-efe-envio">
        <span className={`rec-efe-marca${f.enPlan ? "" : " is-fuera"}`} aria-hidden>{f.marca}</span>
        <span>
          <strong>{f.rotulo}</strong>
          <small>{fechaDia(f.dia)}{f.partes > 1 ? `, en ${f.partes} partes` : ""}</small>
        </span>
      </span>
    ),
  },
  { id: "recibieron", encabezado: "Recibieron", ancho: 100, tipo: "cifra", celda: (f) => conTasa(f.cifras.recibieron, null) },
  { id: "abrieron", encabezado: "Abrieron", ancho: 130, tipo: "cifra", celda: (f) => conTasa(f.cifras.abrieron, f.cifras.recibieron) },
  { id: "clic", encabezado: "Clic", ancho: 120, tipo: "cifra", celda: (f) => conTasa(f.cifras.clic, f.cifras.recibieron) },
  { id: "respondieron", encabezado: "Respondieron", ancho: 130, tipo: "cifra", celda: (f) => conTasa(f.cifras.respondieron, f.cifras.recibieron) },
  {
    id: "aporte", encabezado: "Aporte a la base", ancho: 180,
    celda: (f) => (
      <span className="rec-efe-aporte">
        <span className="rec-efe-pista" aria-hidden><i style={{ width: `${f.barra}%` }} /></span>
        <span className="rec-efe-aporte-cifra">{f.cifras.aporte == null ? "Sin dato" : porcentaje(f.cifras.aporte)}</span>
      </span>
    ),
  },
];

export function EfectividadPorEnvio({ publicos, fuente }: { publicos: readonly PublicoDelPlan[]; fuente: FuenteDeEfectividad }) {
  const datos = efectividadDelPlan(publicos);
  const [elegido, setElegido] = useState<string>("");
  if (!datos.length) return null;
  const actual = datos.find((d) => d.publico === elegido) ?? datos[0];
  const base = actual.base != null && actual.efectivas != null
    ? `Base alcanzable de ${actual.publico}: ${formatoConteo(actual.base)}; respondieron ${conTasa(actual.efectivas, actual.base)}${actual.atribuidas != null ? `, ${formatoConteo(actual.atribuidas)} atribuidas a un envío` : ""}.`
    : "";
  return (
    <section className="rec-efe" aria-labelledby="rec-efe-titulo">
      <div className="rec-efe-cabeza">
        <h3 id="rec-efe-titulo">Rendimiento por envío</h3>
        {datos.length > 1 ? (
          <GlidingRadioGroup
            value={actual.publico}
            options={datos}
            getOptionValue={(d) => d.publico}
            onValueChange={setElegido}
            className="pulso-segmentado is-compacto"
            aria-label="Público"
          >
            {(d) => d.publico}
          </GlidingRadioGroup>
        ) : null}
      </div>
      {base ? <p className="rec-plan-nota">{base}</p> : null}
      <PulsoTable<FilaDeEfectividad>
        columnas={COLUMNAS}
        filas={actual.filas}
        idDeFila={(f) => f.clave}
        ariaLabel={`Rendimiento por envío de ${actual.publico}`}
        densidad="compacta"
      />
      <p className="rec-plan-nota">
        {fuente === "monitoreo"
          ? "Cifras de Monitoreo › Correo. Abrieron, clic y respondieron se leen sobre los que recibieron ese envío; el aporte es lo que respondieron sobre la base alcanzable del público. Una respuesta se atribuye al envío donde hizo clic o, sin clic, al último que recibió antes de responder."
          : "Monitoreo todavía no cruzó el universo del estudio: sin respuestas atribuidas por envío. Recibieron, abrieron y clic salen del reporte de Mailchimp."}
      </p>
    </section>
  );
}
