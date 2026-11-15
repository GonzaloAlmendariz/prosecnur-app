// W8 del rediseño (2026-10-15): Previsualizar el Word real. Genera el documento con el mismo job que Exportar y lo pasa
// por el visor (`/api/graficos/word/visor`), que devuelve sus páginas como imágenes. Es la última versión generada, no
// una vista en vivo: tarda lo mismo que exportar. Panel direccionable (`?panel=previa-word`); al abrirse sin páginas,
// genera. P1 de la segunda pasada (2026-11-14): monta el Dialog del kit (capa modal sobre la barra del informe, entrada
// y salida animadas, foco de vuelta) y el cuerpo sale de `cuerpoPreviaWord`, que no deja ninguna fase en blanco.

import { useEffect, useId, useState } from "react";
import { apiGraficosWord } from "../../../api/graficos";
import type { JobProgress as ProgresoDeJob } from "../../../api/jobs";
import { apiGraficosWordVisor, normalizarVisorWord } from "../../../api/graficosRecursos";
import { Dialog } from "../../../components/Dialog";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { JobProgress } from "../../../components/JobProgress";
import { PulsoButton } from "../../../components/PulsoButton";
import { ErrorBlock, LoadingBlock } from "../../../components/States";
import { formatoConteo } from "../../../lib/formatoNumero";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { FileText, FileWarning, RotateCcw } from "../../../vendor/lucide-react";
import { buildGraficosConfigFromStore } from "../configSnapshot";
import { motivoSinVistaPrevia } from "../estilo/disponibilidadEstilo";
import { useEstiloUi } from "../estilo/estiloUiStore";
import { PANEL_PREVIA_WORD } from "../panelesGraficos";
import { usePlanStore } from "../store";
import { causaSinPrevia, cuerpoPreviaWord, MENSAJE_SIN_PAGINAS, senalDeProgreso, type SenalDeProgreso } from "./modeloPreviaWord";

type WordExportado = { file_id?: string };
const mensajeDe = (e: unknown) => (e instanceof Error && e.message ? e.message : "No se pudo generar el Word.");

/** Botón de la cabecera y el panel. `prepOk`: la analítica está lista (sin ella no hay Word que generar). */
export function PreviaWord({ prepOk }: { prepOk: boolean }) {
  const panel = usePanelDireccionable(PANEL_PREVIA_WORD);
  const idMotivo = useId();
  const laminas = usePlanStore((s) => s.plan.slides.length);
  const vista = useEstiloUi((s) => s.vistaPrevia);
  const setVista = useEstiloUi((s) => s.setVistaPrevia);
  const ocupado = vista.fase === "exportando" || vista.fase === "convirtiendo";
  const motivo = motivoSinVistaPrevia({ prepOk, laminas, ocupado: false });
  const cuerpo = cuerpoPreviaWord({
    fase: vista.fase, jobId: vista.jobId, paginas: vista.paginas.length, mensaje: vista.mensaje, causa: causaSinPrevia(prepOk, laminas),
  });
  // X1 (H14): el pie del progreso solo muestra lo que dice algo más que su rótulo; la señal es del job que la mandó.
  const [progreso, setProgreso] = useState<{ jobId: string; senal: SenalDeProgreso } | null>(null);
  const senal = progreso && progreso.jobId === vista.jobId ? progreso.senal : senalDeProgreso(null);
  const alProgresar = (jobId: string) => (p: ProgresoDeJob | null) => setProgreso({ jobId, senal: senalDeProgreso(p) });

  const generar = async () => {
    setVista({ fase: "exportando", jobId: null, mensaje: "" });
    try {
      const config = buildGraficosConfigFromStore();
      const job = await apiGraficosWord(config.plan, config.presets, config.w_presets, config);
      setVista({ jobId: job.job_id });
    } catch (error) {
      setVista({ fase: "error", jobId: null, mensaje: mensajeDe(error) });
    }
  };
  const convertir = async (data: WordExportado) => {
    setVista({ fase: "convirtiendo", jobId: null });
    try {
      const job = await apiGraficosWordVisor(typeof data.file_id === "string" && data.file_id ? data.file_id : undefined);
      setVista({ jobId: job.job_id });
    } catch (error) {
      setVista({ fase: "error", jobId: null, mensaje: mensajeDe(error) });
    }
  };
  const mostrar = (raw: unknown) => {
    const visor = normalizarVisorWord(raw);
    setVista({ fase: "lista", jobId: null, paginas: visor.paginas, exportado: visor.exportado,
      mensaje: visor.paginas.length ? "" : MENSAJE_SIN_PAGINAS });
  };
  const fallo = (m: string) => setVista({ fase: "error", jobId: null, mensaje: m || "No se pudo generar el Word." });
  const cancelado = () => setVista({ fase: "inactiva", jobId: null });

  // Abrir sin páginas genera; con páginas, muestra las últimas (y deja volver a generar).
  useEffect(() => {
    if (panel.abierto && vista.fase === "inactiva" && !motivo) void generar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel.abierto]);

  // Volver a generar: en el pie con las páginas a la vista; en el error, dentro del bloque que dice la causa.
  const regenerar = !motivo && (vista.fase === "lista" || vista.fase === "error") ? (
    <PulsoButton variant="secondary" size="sm" onClick={() => void generar()}><RotateCcw size={14} aria-hidden="true" />Volver a generar</PulsoButton>
  ) : undefined;

  return (
    <>
      {/* X11 (b1): aria-disabled y no disabled, para que el botón siga enfocable y su causa se lea al pasar el puntero
          (title) y con lector de pantalla (aria-describedby). */}
      <PulsoButton
        variant="secondary"
        size="sm"
        onClick={() => { if (!motivo) panel.abrir(); }}
        aria-disabled={motivo ? true : undefined}
        aria-describedby={motivo ? idMotivo : undefined}
        title={motivo ?? undefined}
      >
        Previsualizar
      </PulsoButton>
      {motivo ? <span id={idMotivo} className="pulso-sr-only">{motivo}</span> : null}
      <Dialog
        panel={PANEL_PREVIA_WORD}
        size="lg"
        alto="fijo"
        className="pulso-f6-pw"
        bodyClassName="pulso-f6-pw-cuerpo"
        icon={<FileText size={18} aria-hidden="true" />}
        title="Vista previa del Word"
        subtitle="Última versión generada, con sus cifras. Tarda lo mismo que exportar."
        closeLabel="Cerrar la vista previa"
        footer={cuerpo.tipo === "error" ? undefined : regenerar}
        footerStatus={cuerpo.tipo === "paginas" ? `${formatoConteo(vista.paginas.length)} ${vista.paginas.length === 1 ? "página" : "páginas"}` : undefined}
      >
        <div className="pulso-f6-pw-estado" data-qa-surface="graficos/f6-previa-word" data-estado={cuerpo.tipo}>
          {cuerpo.tipo === "sin-previa" && (
            <EstadoVacio tamano="normal" icono={<FileWarning size={20} />} titulo={cuerpo.titulo} descripcion={motivo} />
          )}
          {cuerpo.tipo === "esperando" && <LoadingBlock label="Preparando el documento" />}
          {/* Sin páginas anteriores, el progreso va al centro del cuerpo, donde estaba la espera; con ellas, encima. */}
          {(cuerpo.tipo === "generando" || cuerpo.tipo === "convirtiendo") && (
            <div
              className={`pulso-f6-pw-progreso${vista.paginas.length > 0 ? "" : " is-solo"}`}
              data-porcentaje={senal.porcentaje ? "si" : "no"}
              data-mensaje={senal.mensaje ? "si" : "no"}
            >
              {cuerpo.tipo === "generando"
                ? <JobProgress<WordExportado> label="Generando el Word" jobId={cuerpo.jobId} onDone={(d) => void convertir(d)} onError={fallo} onCancelled={cancelado} onProgress={alProgresar(cuerpo.jobId)} />
                : <JobProgress<unknown> label="Preparando las páginas" jobId={cuerpo.jobId} onDone={mostrar} onError={fallo} onCancelled={cancelado} onProgress={alProgresar(cuerpo.jobId)} />}
            </div>
          )}
          {cuerpo.tipo === "error" && (
            <ErrorBlock label="No se pudo generar la vista previa" detail={cuerpo.mensaje} acciones={regenerar} />
          )}
          {cuerpo.tipo === "sin-paginas" && (
            <EstadoVacio tamano="normal" icono={<FileWarning size={20} />} titulo="Documento sin páginas" descripcion={cuerpo.mensaje} />
          )}
          {/* Mientras regenera, las páginas anteriores siguen a la vista, atenuadas, debajo del progreso. */}
          {!motivo && vista.paginas.length > 0 && (cuerpo.tipo === "paginas" || ocupado) && (
            <div className={`pulso-f6-pw-paginas${ocupado ? " is-vieja" : ""}`} data-qa-geometry-group="graficos/f6-pw-paginas" data-qa-geometry-contract="equal">
              {vista.paginas.map((src, i) => (
                <figure key={i} className="pulso-f6-pw-pagina" data-qa-geometry-member>
                  <img src={src} alt={`Página ${i + 1} del Word`} loading="lazy" />
                  <figcaption>{i + 1}</figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
