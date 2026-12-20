// Menú «Exportar ▾» del informe (PowerPoint y Word). Extraído de GraficosHeader (F6.1, parte 2) para que lo usen tanto
// la barra del Editor anterior como la barra de la pestaña Láminas, con el mismo comportamiento.
//
// La espera y el resultado van en el contenedor de entregables, en forma «anclada» (ADR 0133, fase 4): al elegir
// un formato el menú se cierra y el contenedor queda colgado del disparador con la fase del job y «Cancelar»; el
// resultado se ve ahí mismo sin reabrir el menú. Sin diálogo de guardado: el archivo ya quedó en
// `Entregables\<Módulo>` o se descargó; «Guardar como…» vive en «Más» del contenedor.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ChevronDown, ClipboardList, Database, Download, FileText, Presentation } from "../../vendor/lucide-react";
import type { EdicionInforme } from "../../api/graficosDatosInforme";
import { PulsoButton } from "../../components/PulsoButton";
import { ContenedorEntregable } from "../../components/entregables/ContenedorEntregable";
import type { Generacion } from "../../components/entregables/useGeneracion";
import { ColoresPendientesAviso, ID_COLORES_PENDIENTES, useColoresPendientes } from "./estilo/ColoresPendientesAviso";
import { puedeGenerarInforme } from "./exportarInformeRegla";
import { useDatosInformeUi } from "./laminas/datosInforme/store";
import { usePanelDireccionable } from "../../lib/navegacion/paneles";
import { PANEL_DATOS_INFORME } from "./panelesGraficos";
import "./laminas/datosInforme/datosInforme.css";
import "./kitEnLaBarra.css";
import "./salida/salida.css";

export type ExportarInformeMenuProps = {
  /** Sin `edicion`, el informe completo; con ella (G13), el mismo plan sobre los datos de esa edición. */
  onExportPpt: (edicion?: EdicionInforme) => void;
  onExportWord: (edicion?: EdicionInforme) => void;
  /** La exportación en curso o su resultado (`useGeneracion` de GraficosPage). */
  generacion: Pick<Generacion, "estado" | "cerrar">;
  /** Acción extra al pie del contenedor cuando la exportación falla (p. ej. ir a la lámina que la detuvo). */
  pieDelFallo?: ReactNode;
  /** Hay algo que exportar (G14: los errores del plan ya no apagan el botón; sus láminas se omiten). */
  canExportFinal: boolean;
  /** Por qué no se puede exportar (`motivoSinExportar`); sin él, un texto general. */
  motivoSinExportar?: string | null;
  isSharedReport: boolean;
  prepBlocked: boolean;
  /** Láminas que no se dibujan y se omitirán al exportar (revisión previa de Salida). */
  omitiran?: number;
  /** Dirección de la revisión previa en Salida, para "Ver la revisión". */
  hrefRevision?: string;
  /** En Salida la espera y el resultado se ven en su propio bloque: el contenedor anclado no se repite. */
  sinAnclado?: boolean;
};

export function ExportarInformeMenu({
  onExportPpt, onExportWord, generacion, pieDelFallo, canExportFinal, motivoSinExportar, isSharedReport, prepBlocked,
  omitiran = 0, hrefRevision, sinAnclado = false,
}: ExportarInformeMenuProps) {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const exportBusy = generacion.estado.fase === "en_curso";
  const navigate = useNavigate();
  // G14: los colores que faltan salen con los de la paleta; el aviso queda con su arreglo en un clic (exportarInformeRegla.ts).
  const { pendientes: coloresPendientes, completar: completarColores } = useColoresPendientes();
  const puedeGenerar = puedeGenerarInforme({ planSinErrores: canExportFinal, coloresPendientes: coloresPendientes.length });
  // G13: las ediciones guardadas se ofrecen aparte; el informe compartido no las tiene.
  const ediciones = useDatosInformeUi((s) => s.ediciones);
  const datosPanel = usePanelDireccionable(PANEL_DATOS_INFORME);
  const conDatosInforme = !isSharedReport;
  const idPorEdicion = useId();

  useEffect(() => {
    if (exportMenuOpen && conDatosInforme) void useDatosInformeUi.getState().cargar();
  }, [exportMenuOpen, conDatosInforme]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    function onDocMouseDown(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) setExportMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setExportMenuOpen(false);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [exportMenuOpen]);

  function elegir(exportar: () => void) {
    setExportMenuOpen(false);
    generacion.cerrar();
    exportar();
  }

  return (
    <>
          {prepBlocked ? (
            <Link
              to="/analitica"
              className="pulso-primary pulso-gv2-pill-button pulso-gv2-pill-button--primary pulso-gv2-export-menu-trigger pulso-gv2-prepare-trigger"
              title="Preparar la base en Analítica"
            >
              <Database size={13} />
              <span>Preparar</span>
              <ArrowRight size={13} />
            </Link>
          ) : (
            <div className="pulso-gv2-export-menu" ref={exportMenuRef}>
              <PulsoButton
                variant="primary"
                className="pulso-gv2-export-menu-trigger"
                onClick={() => setExportMenuOpen((v) => !v)}
                disabled={!canExportFinal || exportBusy}
                // Mientras exporta, el disparador solo se deshabilita: conserva rótulo y forma (a ≤1180 px el
                // `:disabled` sin exportación se compacta a ícono, editor-v2.css).
                data-exportando={exportBusy ? "true" : undefined}
                aria-haspopup="dialog"
                aria-expanded={exportMenuOpen}
                title={!canExportFinal ? (motivoSinExportar ?? "El informe todavía no se puede exportar.")
                  : isSharedReport ? "Exportar el informe compartido en PowerPoint" : "Exportar el reporte en PowerPoint o Word"}
              >
                <Download size={14} aria-hidden="true" />
                <span>Exportar</span>
                <ChevronDown size={14} aria-hidden="true" />
              </PulsoButton>

              {exportMenuOpen && (
                <div className="pulso-gv2-export-menu-popover" role="dialog" aria-label="Exportar informe">
                  <div className="pulso-gv2-export-menu-head">
                    <span className="pulso-gv2-export-menu-mark" aria-hidden="true">
                      <Download size={15} />
                    </span>
                    <div>
                      <strong>{isSharedReport ? "Exportar informe compartido" : "Exportar informe"}</strong>
                      {/* Las dos opciones ya dicen qué sale; sólo el compartido aclara que junta todas las bases. */}
                      {isSharedReport && <span>Un PowerPoint con todas las bases</span>}
                    </div>
                  </div>

                  {/* G14: nada de esto apaga las acciones; dice qué sale distinto y deja el arreglo a mano. */}
                  {omitiran > 0 && (
                    <p className="pulso-gv2-export-menu-omite" role="status">
                      <span>{omitiran === 1 ? "1 lámina no se dibuja y se omite." : `${omitiran} láminas no se dibujan y se omiten.`}</span>
                      {hrefRevision && (
                        <PulsoButton variant="secondary" size="sm" onClick={() => { setExportMenuOpen(false); navigate(hrefRevision); }}>
                          Ver la revisión previa
                        </PulsoButton>
                      )}
                    </p>
                  )}
                  <ColoresPendientesAviso compacto pendientes={coloresPendientes} onCompletar={completarColores} onVer={() => setExportMenuOpen(false)} />

                  <div className="pulso-gv2-export-menu-actions">
                    <button
                      type="button"
                      onClick={() => elegir(() => onExportPpt())}
                      disabled={!puedeGenerar || exportBusy}
                      aria-describedby={coloresPendientes.length ? ID_COLORES_PENDIENTES : undefined}
                    >
                      <span className="pulso-gv2-export-menu-action-icon" aria-hidden="true">
                        <Presentation size={14} />
                      </span>
                      <span>
                        <strong>PowerPoint</strong>
                        <small>PPTX editable</small>
                      </span>
                    </button>
                    {!isSharedReport && <button
                      type="button"
                      onClick={() => elegir(() => onExportWord())}
                      disabled={!puedeGenerar || exportBusy}
                      aria-describedby={coloresPendientes.length ? ID_COLORES_PENDIENTES : undefined}
                    >
                      <span className="pulso-gv2-export-menu-action-icon" aria-hidden="true">
                        <FileText size={14} />
                      </span>
                      <span>
                        <strong>Word</strong>
                        <small>DOCX narrativo</small>
                      </span>
                    </button>}
                  </div>

                  {conDatosInforme && ediciones.length > 0 && (
                    <section className="pulso-datos-informe-menu" aria-labelledby={idPorEdicion}>
                      <div className="pulso-gv2-export-menu-divider" aria-hidden="true" />
                      <h3 id={idPorEdicion} className="pulso-datos-informe-menu-titulo">Por edición</h3>
                      <ul className="pulso-datos-informe-menu-lista">
                        {ediciones.map((e) => (
                          <li key={e.id} className="pulso-datos-informe-menu-fila">
                            <span>{e.rotulo}</span>
                            <PulsoButton variant="secondary" size="sm" disabled={!puedeGenerar || exportBusy}
                              aria-label={`PowerPoint de ${e.rotulo}`} onClick={() => elegir(() => onExportPpt(e))}>
                              <Presentation size={13} aria-hidden="true" /> PowerPoint
                            </PulsoButton>
                            <PulsoButton variant="secondary" size="sm" disabled={!puedeGenerar || exportBusy}
                              aria-label={`Word de ${e.rotulo}`} onClick={() => elegir(() => onExportWord(e))}>
                              <FileText size={13} aria-hidden="true" /> Word
                            </PulsoButton>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {conDatosInforme && (
                    <div className="pulso-datos-informe-menu">
                      <div className="pulso-gv2-export-menu-divider" aria-hidden="true" />
                      <PulsoButton variant="secondary" size="sm" data-pulso-abre-panel={PANEL_DATOS_INFORME.id}
                        onClick={() => { setExportMenuOpen(false); datosPanel.abrir(); }}>
                        <ClipboardList size={13} aria-hidden="true" /> Datos del informe
                      </PulsoButton>
                    </div>
                  )}
                </div>
              )}

              {!sinAnclado && <ContenedorEntregable
                estado={generacion.estado}
                forma="anclada"
                onCerrar={generacion.cerrar}
                pie={generacion.estado.fase === "fallo" ? pieDelFallo : undefined}
              />}
            </div>
          )}

    </>
  );
}
