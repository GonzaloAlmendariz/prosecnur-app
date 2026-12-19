// Salida › Exportar (G14): el PowerPoint y el Word del informe, sin compuertas. Antes de exportar dice cuántas láminas
// salen y cuántas se omiten; al terminar, qué salió, qué se omitió y por qué, y lo que el motor ajustó al dibujar.

import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, FileText, Presentation } from "../../../vendor/lucide-react";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import type { Generacion } from "../../../components/entregables/useGeneracion";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConNivel } from "../../../lib/navegacion/useDireccion";
import { formatoConteo } from "../../../lib/formatoNumero";
import { useAvisosExportacion } from "../avisosExportacion/avisosExportacionStore";
import { agruparAvisos as agruparPorLamina } from "../avisosExportacion/avisosExportacionModel";
import { textoOmitidas } from "./omisionExportacion";
import type { ReactNode } from "react";

export type ExportarSalidaProps = {
  onExportPpt: () => void;
  onExportWord: () => void;
  generacion: Pick<Generacion, "estado" | "cerrar">;
  pieDelFallo?: ReactNode;
  isSharedReport: boolean;
  /** Por qué no se puede exportar ahora (sin láminas, cargando, compartido sin aprobar), o `null`. */
  motivo: string | null;
  /** Sin la base preparada en Analítica no hay informe: el botón lleva allí. */
  prepBlocked: boolean;
  laminas: number;
  /** Láminas que no se dibujan y se omitirán (revisión previa). */
  omitiran: number;
};

const laminasTxt = (n: number) => `${formatoConteo(n)} ${n === 1 ? "lámina" : "láminas"}`;

export function ExportarSalida(p: ExportarSalidaProps) {
  const ocupado = p.generacion.estado.fase === "en_curso";
  const deshabilitado = !!p.motivo || ocupado;
  const salen = Math.max(0, p.laminas - p.omitiran);
  return (
    <div className="pulso-salida-exportar" data-qa-geometry-group="graficos/salida-exportar" data-qa-geometry-contract="intrinsic">
      <Panel title="Exportar el informe" className="pulso-salida-bloque" aria-label="Exportar el informe" data-qa-geometry-member>
        <p className="pulso-salida-nota">
          {p.motivo
            ? p.motivo
            : p.omitiran > 0
              ? `Salen ${laminasTxt(salen)}. ${textoOmitidas(p.omitiran, "se-omite")}: está en la revisión previa.`
              : `Salen las ${laminasTxt(p.laminas)} del informe.`}
        </p>
        {p.prepBlocked ? (
          <div className="pulso-salida-acciones">
            <Link className="pulso-button pulso-button--primary pulso-button--md" to="/analitica">Preparar la base en Analítica</Link>
          </div>
        ) : (
          <div className="pulso-salida-acciones" role="group" aria-label="Formatos del informe">
            <PulsoButton variant="primary" onClick={p.onExportPpt} disabled={deshabilitado}>
              <Presentation size={15} aria-hidden="true" />
              <span>{p.isSharedReport ? "PowerPoint con todas las bases" : "PowerPoint"}</span>
            </PulsoButton>
            {!p.isSharedReport && (
              <PulsoButton variant="secondary" onClick={p.onExportWord} disabled={deshabilitado}>
                <FileText size={15} aria-hidden="true" />
                <span>Word</span>
              </PulsoButton>
            )}
          </div>
        )}
        <ContenedorEntregable estado={p.generacion.estado} forma="bloque" onCerrar={p.generacion.cerrar}
          pie={p.generacion.estado.fase === "fallo" ? p.pieDelFallo : undefined} />
      </Panel>
      <UltimaExportacion />
    </div>
  );
}

function UltimaExportacion() {
  const ultima = useAvisosExportacion((s) => s.ultima);
  const motor = useAvisosExportacion((s) => s.motor);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const ir = (slideId: string) => navigate({ pathname, search: conNivel(searchConNivel(search, "pestana", "laminas"), "foco", slideId) });
  const grupos = agruparPorLamina(motor);
  return (
    <Panel title="Última exportación" className="pulso-salida-bloque" aria-label="Última exportación" data-qa-geometry-member>
      {!ultima ? (
        <p className="pulso-salida-nota">Todavía no se exportó en esta sesión.</p>
      ) : (
        <>
          <p className="pulso-salida-nota">
            {ultima.formato === "word" ? "Word" : "PowerPoint"} con {laminasTxt(ultima.laminas)}.
            {ultima.omitidas.length ? ` ${textoOmitidas(ultima.omitidas.length, "se-omitio")}.` : " No se omitió ninguna."}
          </p>
          {ultima.omitidas.length > 0 && (
            <ol className="pulso-salida-laminas">
              {ultima.omitidas.map((o) => (
                <li key={o.id} className="pulso-salida-lamina">
                  <div className="pulso-salida-lamina-cabeza">
                    <span className="pulso-salida-lamina-numero">{o.posicion}</span>
                    <strong className="pulso-salida-lamina-titulo" title={o.titulo}>{o.titulo}</strong>
                    <PulsoButton variant="icon" aria-label={`Ir a la lámina ${o.posicion}`} title="Ir a la lámina" onClick={() => ir(o.id)}>
                      <ArrowRight aria-hidden="true" />
                    </PulsoButton>
                  </div>
                  <ul className="pulso-salida-puntos">
                    <li className="pulso-salida-punto is-omite">
                      <span className="pulso-salida-punto-tipo">Se omitió</span>
                      <span className="pulso-salida-punto-texto">{o.motivo}</span>
                    </li>
                  </ul>
                </li>
              ))}
            </ol>
          )}
          {grupos.length > 0 && (
            <>
              <h4 className="pulso-salida-subtitulo">Lo que el motor ajustó al dibujar</h4>
              <ul className="pulso-salida-informe">
                {grupos.flatMap((g) => g.detalles.map((d) => (
                  <li key={`${g.clave}-${d}`}>{g.lamina ? `Lámina ${g.lamina}${g.titulo ? `, ${g.titulo}` : ""}: ` : ""}{d}</li>
                )))}
              </ul>
            </>
          )}
        </>
      )}
    </Panel>
  );
}
