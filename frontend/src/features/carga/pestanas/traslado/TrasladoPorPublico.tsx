import { useCallback, useEffect, useMemo, useState } from "react";
import {
  apiCargaAcreditacionBatchPreview,
  apiCargaAcreditacionBatchPromote,
  apiCargaProcessingIntake,
  apiCargaProcessingIntakeSave,
  type CargaMonitoreoHandoffStatus,
  type EstudioPayload,
  type ProcessingIntakePayload,
  type PublicoDelTraslado,
} from "../../../../api/client";
import { AbrirEnModulo } from "../../../../components/AbrirEnModulo";
import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { pedirConfirmacionDeCarga } from "../ConfirmarAccionDeCarga";
import { MarcoDelTraslado } from "./MarcoDelTraslado";
import {
  asignacionesDelTraslado,
  faltaVinculo,
  formularioPropuesto,
  formulariosAsignables,
  publicosTrasladables,
  resumenDeExcluidas,
} from "./trasladoModelo";

const mensajeDe = (causa: unknown) => (causa instanceof Error ? causa.message : "No se pudieron crear las bases.");

/** Traslado del estudio multiactor: una fila por público y un botón que crea todas sus bases juntas. */
export function TrasladoPorPublico({ sessionId, estado, onCreadas }: {
  sessionId: string | null;
  estado: CargaMonitoreoHandoffStatus;
  onCreadas: (estudio: EstudioPayload) => void | Promise<void>;
}) {
  const publicos = useMemo(() => estado.publicos ?? [], [estado.publicos]);
  const [plan, setPlan] = useState<ProcessingIntakePayload | null>(null);
  const [formularios, setFormularios] = useState<Record<string, string>>({});
  const [problemas, setProblemas] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  const leerPlan = useCallback(async () => {
    const leido = await apiCargaProcessingIntake();
    const asignables = formulariosAsignables(leido.revisions);
    setPlan(leido);
    setFormularios(Object.fromEntries(publicos.map((p) => [
      p.actor_key, formularioPropuesto(p, asignables, leido.intake.entries),
    ])));
  }, [publicos]);

  useEffect(() => {
    let vivo = true;
    setPlan(null);
    setProblemas({});
    setError("");
    leerPlan().catch((causa) => { if (vivo) setError(mensajeDe(causa)); });
    return () => { vivo = false; };
  }, [leerPlan, sessionId]);

  const asignables = formulariosAsignables(plan?.revisions ?? []);
  const trasladables = publicosTrasladables(publicos);
  const sinVinculo = trasladables.filter((p) => faltaVinculo(p, formularios[p.actor_key]));
  const listos = trasladables.filter((p) => formularios[p.actor_key] && !sinVinculo.includes(p));
  const efectivas = publicos.reduce((n, p) => n + p.efectivas, 0);
  const respuestas = publicos.reduce((n, p) => n + p.respuestas, 0);
  const sinFormulario = trasladables.length - listos.length - sinVinculo.length;

  async function crear() {
    if (!plan) return;
    setOcupado(true);
    setError("");
    setAviso("");
    setProblemas({});
    try {
      setPlan(await apiCargaProcessingIntakeSave({
        expected_revision: plan.intake.revision,
        entries: asignacionesDelTraslado(listos, formularios, plan, () => crypto.randomUUID()),
      }));
      const previa = await apiCargaAcreditacionBatchPreview();
      if (previa.already_materialized) {
        setAviso("Las bases ya tienen las respuestas de este corte.");
        return;
      }
      const conProblema = previa.entries.filter((e) => e.blocking_reasons.length || !e.compatibility.ok);
      if (conProblema.length) {
        setProblemas(Object.fromEntries(conProblema.map((e) => [e.actor_key, e.compatibility.missing_columns.length
          ? `Al formulario le faltan respuestas de: ${e.compatibility.missing_columns.slice(0, 4).join(", ")}${e.compatibility.missing_columns.length > 4 ? ` y ${e.compatibility.missing_columns.length - 4} más` : ""}`
          : e.blocking_reasons[0]?.message ?? e.compatibility.message])));
        setError("No se creó ninguna base. Corrige los públicos señalados o elige otro formulario.");
        return;
      }
      if (previa.replacement_required && !(await pedirConfirmacionDeCarga({
        titulo: "Reemplazar las bases de los públicos",
        causa: `Las bases que ya existen toman las ${formatoConteo(previa.totals.selected)} efectivas de este corte.`,
        accion: "Reemplazar las bases",
        icono: "reemplazar",
      }))) return;
      const resultado = await apiCargaAcreditacionBatchPromote(previa.pins, previa.replacement_required);
      await onCreadas(resultado.estudio);
      setAviso(resultado.base_names.length === 1 ? "Se creó 1 base." : `Se crearon ${resultado.base_names.length} bases.`);
    } catch (causa) {
      setError(mensajeDe(causa));
      await leerPlan().catch(() => undefined);
    } finally {
      setOcupado(false);
    }
  }

  const columnas: readonly PulsoTableColumna<PublicoDelTraslado>[] = [
    {
      id: "publico",
      encabezado: "Público",
      ancho: 190,
      celda: (p) => (
        <div className="carga-traslado-publico">
          <strong>{p.actor}</strong>
          {problemas[p.actor_key] ? <small role="alert">{problemas[p.actor_key]}</small>
            : sinVinculo.includes(p) ? <small>Formulario sin vincular a su encuesta</small> : null}
        </div>
      ),
    },
    { id: "canales", encabezado: "Canales", ancho: 150, celda: (p) => (p.canales.length ? p.canales.join(" y ") : "Sin canal") },
    { id: "efectivas", encabezado: "Efectivas", ancho: 90, tipo: "cifra", celda: (p) => formatoConteo(p.efectivas) },
    {
      id: "formulario",
      encabezado: "Formulario",
      ancho: 280,
      celda: (p) => {
        if (p.actor_key === "sin_actor") return "Se declara en Monitoreo, Insumos";
        if (!p.efectivas) return "Sin efectivas para trasladar";
        return (
          <PulsoSelect
            size="sm"
            ariaLabel={`Formulario de ${p.actor}`}
            value={formularios[p.actor_key] ?? ""}
            onValueChange={(revision) => setFormularios((previos) => ({ ...previos, [p.actor_key]: revision }))}
            options={asignables.map((r) => ({ value: r.revision_id, label: r.form_name || "Formulario" }))}
            placeholder="Elige el formulario"
            disabled={ocupado || !asignables.length}
          />
        );
      },
    },
  ];

  return (
    <MarcoDelTraslado
      corte={estado.corte}
      titulo="Bases por público"
      entran={efectivas}
      total={respuestas}
      pie={(
        <>
          <span>{resumenDeExcluidas(publicos)}</span>
          {plan && sinFormulario > 0 && asignables.length > 0 ? (
            <span>{sinFormulario === 1 ? "Falta el formulario de 1 público." : `Falta el formulario de ${sinFormulario} públicos.`}</span>
          ) : null}
        </>
      )}
      acciones={(
        <PulsoButton variant="primary" disabled={ocupado || !listos.length} onClick={() => void crear()}>
          {ocupado ? "Creando las bases" : listos.length === 1 ? "Crear 1 base" : `Crear ${listos.length} bases`}
        </PulsoButton>
      )}
    >
      <PulsoTable columnas={columnas} filas={publicos} idDeFila={(p) => p.actor_key} ariaLabel="Públicos del corte" vacio="El corte no tiene respuestas." />
      {plan && !asignables.length ? (
        <Alert kind="warn" acciones={<AbrirEnModulo modulo="editor-xlsform" />}>
          No hay un formulario publicado en el proyecto. Las bases se arman con la versión publicada.
        </Alert>
      ) : null}
      {sinVinculo.length ? (
        <Alert kind="warn" acciones={<AbrirEnModulo modulo="editor-xlsform" />}>
          {`${sinVinculo.length === 1 ? "1 público respondió" : `${sinVinculo.length} públicos respondieron`} en SurveyMonkey y su formulario no está vinculado a esa encuesta. Impórtala en Formularios desde SurveyMonkey y publica la versión.`}
        </Alert>
      ) : null}
      {error ? <Alert kind="error">{error}</Alert> : null}
      {aviso ? <Alert kind="info">{aviso}</Alert> : null}
    </MarcoDelTraslado>
  );
}
