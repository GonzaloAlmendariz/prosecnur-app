import { pedirConfirmacion } from "../../../../../components/ConfirmarAccion";
import { pedirActualizar } from "../../../sync/pedirActualizar";
import { useEffect, useState } from "react";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { Loader2, Save } from "../../../../../vendor/lucide-react";
import { apiMonitoreoSource } from "../../../../../api/monitoreo";
import type { MonitoreoSource, MonitoreoState } from "../../../../../api/client";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { sourcePayloadFromExisting } from "../fuentes/payloadDeFuente";
import { coberturaDe, estadoDelCodigo } from "./codigoDePersonaModel";
import { formatoConteo } from "../../../../../lib/formatoNumero";

const ROTULO_DE_ORIGEN = {
  declarada: "Declarada",
  detectada: "Detectada automáticamente",
  sugerida: "Sugerida por el nombre",
  ninguna: "",
} as const;

/**
 * Insumos › Llave y filtros: en cada fuente de respuestas, la pregunta que trae
 * el código de la persona. Se sugiere por nombre o etiqueta (proGres,
 * CodPulso, código), el equipo confirma y se guarda en la fuente
 * (`declared_person_code_var`) por el mismo guardado que usa la página, con
 * una confirmación que dice el efecto. Al guardar se pide Actualizar
 * (`pedirActualizar`) para que el cruce se vea recalculado.
 */
export function CodigoDeLaPersona({
  fuente,
  state,
  cruce,
  onStateChange,
}: {
  fuente: MonitoreoSource;
  state: MonitoreoState | null | undefined;
  /** Cómo cruzan hoy las efectivas, para mostrar el efecto. */
  cruce: { cruzan: number; total: number };
  onStateChange?: (state: MonitoreoState) => void;
}) {
  const stats = state?.source_metadata?.variables_by_source?.[fuente.id] ?? [];
  const estado = estadoDelCodigo(fuente, stats);
  const [elegida, setElegida] = useState(estado.actual);
  const [envio, setEnvio] = useState<{ guardando: boolean; error: string; hecho: boolean }>({ guardando: false, error: "", hecho: false });
  useEffect(() => setElegida(estado.actual), [estado.actual]);
  const opcion = estado.opciones.find((item) => item.nombre === elegida);
  const cambia = elegida !== String(fuente.declared_person_code_var ?? "");

  const confirmar = async () => {
    if (!elegida) return;
    const anterior = String(fuente.declared_person_code_var ?? "");
    const ok = await pedirConfirmacion({
      titulo: "Confirmar la pregunta con el código",
      causa: `${anterior && anterior !== elegida ? `Las respuestas dejan de cruzarse por ${anterior} y pasan a cruzarse` : "Las respuestas de la encuesta se cruzan con la base"} por ${opcion?.etiqueta || elegida}. El cruce se recalcula al guardar; no cambia nada en la plataforma.`,
      accion: "Confirmar",
      tono: anterior && anterior !== elegida ? "aviso" : "modulo",
      icono: anterior && anterior !== elegida ? "reemplazar" : undefined,
    });
    if (!ok) return;
    setEnvio({ guardando: true, error: "", hecho: false });
    try {
      const result = await apiMonitoreoSource(sourcePayloadFromExisting(fuente, {
        declared_person_code_var: elegida,
        declared_person_code_label: opcion?.etiqueta || elegida,
      }));
      onStateChange?.(result.state);
      setEnvio({ guardando: false, error: "", hecho: true });
      // El cruce se ve recalculado sin tener que buscar Actualizar en la barra: es lo que dice el diálogo.
      pedirActualizar();
    } catch (error) {
      setEnvio({ guardando: false, error: (error as Error).message, hecho: false });
    }
  };

  return (
    <section className="mon-ctl-panel mon-codigo-persona" aria-label={`Pregunta con el código de la persona en ${fuente.label || fuente.id}`}>
      <header className="mon-insumos-cabecera">
        <strong>Pregunta con el código de la persona</strong>
        {ROTULO_DE_ORIGEN[estado.origen] ? <EstadoChip label={ROTULO_DE_ORIGEN[estado.origen]} tone={estado.origen === "declarada" ? "success" : "neutral"} /> : null}
        <button
          type="button"
          className="mon-insumos-boton is-primario"
          disabled={!elegida || (!cambia && estado.origen === "declarada") || envio.guardando}
          onClick={() => { void confirmar(); }}
        >
          {envio.guardando ? <Loader2 size={14} className="pulso-spin" /> : <Save size={14} />}
          <span>{envio.guardando ? "Guardando…" : "Confirmar pregunta"}</span>
        </button>
      </header>
      <div className="mon-codigo-persona-cuerpo">
        <span className="mon-ctl-antetitulo">{fuente.label || fuente.id}</span>
        {estado.opciones.length ? (
          <select
            value={elegida}
            onChange={(event) => setElegida(event.currentTarget.value)}
            aria-label={`Pregunta con el código de la persona en ${fuente.label || fuente.id}`}
          >
            {elegida ? null : <option value="">Elige la pregunta</option>}
            {elegida && !estado.opciones.some((item) => item.nombre === elegida) ? <option value={elegida}>{elegida}</option> : null}
            {estado.opciones.map((item) => (
              <option key={item.nombre} value={item.nombre}>
                {item.etiqueta ? `${item.etiqueta} (${item.nombre})` : item.nombre}
              </option>
            ))}
          </select>
        ) : (
          <NotaDelModo tono="neutro">La fuente todavía no trae preguntas; actualiza para leerlas.</NotaDelModo>
        )}
        {opcion ? (
          <p className="mon-codigo-persona-detalle">
            {opcion.ejemplos.length ? <>Ejemplos: <b>{opcion.ejemplos.join(", ")}</b>. </> : null}
            {coberturaDe(opcion)}
          </p>
        ) : null}
        <p className="mon-codigo-persona-detalle">
          Hoy cruzan {formatoConteo(cruce.cruzan)} de {formatoConteo(cruce.total)} envíos válidos.
          {envio.hecho ? " Pregunta guardada: el cruce se está recalculando." : cambia && elegida ? " Al confirmar, el cruce se recalcula." : ""}
        </p>
        {envio.error ? <NotaDelModo tono="error" estado>{envio.error}</NotaDelModo> : null}
      </div>
    </section>
  );
}
