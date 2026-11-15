import type { ReactNode } from "react";
import { Users } from "lucide-react";

import type { CalcMuestraEstudio, CalcMuestraWorkspace } from "../../../api/calcMuestra";
import { TabHeading } from "../../../components/TabHeading";
import { safeNumber, type ComponentePatch } from "../sharedCore";
import { AccionCalcular } from "./AccionCalcular";
import { ActoresAcreditacion } from "./ActoresAcreditacion";
import { MarcoAcreditacion } from "./MarcoAcreditacion";
import { MetaAcreditacion } from "./MetaAcreditacion";
import { RepartoAcreditacion } from "./RepartoAcreditacion";
import { CruceEntrePublicos } from "./CruceEntrePublicos";
import { railAcreditacion, SECCIONES_ACREDITACION } from "./railAcreditacion";
import { estadoMesaAcreditacion } from "./bandaDisenoModelo";
import { ContextoReporte } from "./ContextoReporte";
import { CabeceraAcreditacion } from "./CabeceraAcreditacion";
import { FichaEstudio } from "./FichaEstudio";
import {
  contenidoDeBarridos,
  estadoDeSeccionBarridos,
  idTituloSeccionBarridos,
  pestanaPorDefectoActor,
  type ContenidoDeBarridos,
  type SeccionConCabeceraBarridos,
} from "./modeloPestanas";
import { PropuestaEscenarios } from "./PropuestaEscenarios";
import { ResultadosComponentes } from "./ResultadosComponentes";
import { encabezadoDeSeccion, hayResultado, MODO_ETIQUETA } from "./secciones";
import { SalidaReporte, type ReporteEstudio } from "./SalidaReporte";
import { SeleccionActores } from "./SeleccionActores";
import { useActorEnFoco } from "./useActorEnFoco";
import { useDisenoVigente } from "./useDisenoVigente";
import { usePestanaMesa } from "./usePestanaMesa";
import "./mesa.css";
import "./escala.css";
import "./secciones-acreditacion.css";
import { Panel } from "../../../components/Panel";

const SECCIONES: readonly string[] = SECCIONES_ACREDITACION;

/**
 * Acreditación (modo `acreditacion`): Actores, Marco, Meta, Contexto, Selección
 * y Resultados, en el orden del trabajo. Arriba, fuera de la mesa: la franja de tres cifras del estudio y la
 * barra "Siguiente" (4.1); Marco no las monta.
 */
export function MesaAcreditacion({
  estudio,
  workspace,
  activeSection,
  onTitulo,
  onContexto,
  onWorkspace,
  onComponente,
  onCalcular,
  calculando,
  reporte,
  onCambiarTipo,
}: {
  estudio: CalcMuestraEstudio;
  workspace: CalcMuestraWorkspace;
  activeSection: string;
  onTitulo: (titulo: string) => void;
  onContexto: (campo: "cliente" | "tipo_cliente" | "descripcion_libre", valor: string) => void;
  onWorkspace: (workspace: CalcMuestraWorkspace) => void;
  onComponente: (id: string, patch: ComponentePatch) => void;
  onCalcular: () => void;
  calculando: boolean;
  reporte: ReporteEstudio;
  onCambiarTipo: () => void;
}) {
  const selectedSection = SECCIONES.includes(activeSection) ? activeSection : "actores";
  const { cargado, marcos, corridas } = useDisenoVigente();
  const estado = estadoMesaAcreditacion({ componentes: estudio.componentes, corridas, marcos, cargado });
  // La pestaña de Selección es la misma que resuelve `SeleccionActores` (la
  // dirección manda); la cabecera la necesita para no enlazar consigo misma.
  const { activo } = useActorEnFoco(estudio.componentes);
  const { activa: pestana } = usePestanaMesa(
    "acreditacion",
    selectedSection,
    pestanaPorDefectoActor(Boolean(activo && marcos[activo.id])),
  );
  // Ningún botón hijo le pasa su evento a `calcular`: la página lo leería
  // como el estudio a calcular y fallaría antes de pedir nada.
  const calcular = () => onCalcular();
  // El chip de cada sección sin pestañas sale de su contenido (D12, C5).
  const contenido = contenidoDeBarridos({
    componentes: estudio.componentes,
    titulo: estudio.titulo ?? "",
    institucion: estudio.contexto?.cliente ?? "",
    fuente: workspace.fuente_marco ?? "",
    alcance: estudio.contexto?.descripcion_libre ?? "",
  });
  // Marco es su propia mesa: la cabecera es la del actor en foco y sus pasos (no hay dos cabeceras apiladas).
  if (selectedSection === "marco") {
    return (
      <div className="cmv2-desk cmg-mesa cmmp-mesa" data-seccion="marco" data-audit-ready="true" id="cmv2-section-acreditacion-marco">
        <MarcoAcreditacion componentes={estudio.componentes} onComponente={onComponente} />
      </div>
    );
  }
  return (
    <div className="cmv2-desk cmg-mesa" data-seccion={selectedSection}>
      <CabeceraAcreditacion
        seccion={selectedSection}
        pestana={pestana || null}
        estado={estado}
        componentes={estudio.componentes}
        corridas={corridas}
        marcos={marcos}
      />
      <div className="cmv2-university-workbench" data-active-section={selectedSection}>
        {selectedSection === "actores" && (
          <SeccionConCabecera seccion="actores" contenido={contenido} grupo="calc-muestra/acreditacion-marco-actores">
            <ActoresAcreditacion componentes={estudio.componentes} onComponente={onComponente} />
          </SeccionConCabecera>
        )}
        {selectedSection === "meta" && (
          <SeccionConCabecera seccion="meta" contenido={contenido} grupo="calc-muestra/acreditacion-meta">
            <MetaAcreditacion componentes={estudio.componentes} onComponente={onComponente} />
            {/* Calcular vive donde se fija la meta (E15 · P4). */}
            <AccionCalcular
              calculado={hayResultado(estudio.componentes)}
              calculando={calculando}
              onCalcular={calcular}
              nota="Calcula el n de cada actor con su población, su canal y su meta."
              motivo={estudio.componentes.some((c) => safeNumber(c.marco?.marco_validado, 0) > 0) ? null : "Carga el marco de al menos un actor."}
            />
            <PropuestaEscenarios componentes={estudio.componentes} workspace={workspace} onWorkspace={onWorkspace} />
            <CruceEntrePublicos componentes={estudio.componentes} />
            <RepartoAcreditacion componentes={estudio.componentes} workspace={workspace} onWorkspace={onWorkspace} />
          </SeccionConCabecera>
        )}
        {selectedSection === "contexto" && (
          <SeccionConCabecera seccion="contexto" contenido={contenido} grupo="calc-muestra/acreditacion-contexto" auditReady>
            <div
              className="cmg-contexto-grid"
              data-qa-geometry-group="calc-muestra/acreditacion-contexto-columnas"
              data-qa-geometry-contract="intrinsic"
            >
              <div className="cmg-contexto-ficha" data-qa-geometry-member>
                <FichaEstudio variante="acreditacion" estudio={estudio} workspace={workspace} onTitulo={onTitulo} onContexto={onContexto} onWorkspace={onWorkspace} onCambiarTipo={onCambiarTipo} />
              </div>
              <ContextoReporte estudio={estudio} workspace={workspace} componentes={estudio.componentes} />
            </div>
          </SeccionConCabecera>
        )}
        {selectedSection === "seleccion" && <SeleccionActores componentes={estudio.componentes} />}
        {selectedSection === "resultados" && (
          <section
            id="cmv2-section-acreditacion-resultados"
            className="cmv2-tab-panel"
            aria-labelledby="cmg-seccion-titulo"
            data-audit-ready="true"
            data-qa-geometry-group="calc-muestra/acreditacion-resultados"
            data-qa-geometry-contract="intrinsic"
          >
            <ResultadosComponentes modo="acreditacion" componentes={estudio.componentes} calculando={calculando} onCalcular={calcular} />
            <Panel className="cmg-salida-acreditacion" aria-label="Reporte del diseño" data-qa-geometry-member>
              <SalidaReporte reporte={reporte} />
            </Panel>
          </section>
        )}
      </div>
    </div>
  );
}

/**
 * Sección sin pestañas de Barridos por grupo (D12): la cabecera de la maqueta
 * (antetítulo del modo, nombre de la sección y su estado) sobre el cuerpo, en
 * un solo marco (el `Panel` del kit) como la mesa con rail. La cabecera queda fuera del grupo de
 * geometría, como en `PestanasMesa`: dentro, su padding contaba como capacidad.
 */
function SeccionConCabecera({
  seccion,
  contenido,
  grupo,
  auditReady = false,
  children,
}: {
  seccion: SeccionConCabeceraBarridos;
  contenido: ContenidoDeBarridos;
  grupo: string;
  auditReady?: boolean;
  children: ReactNode;
}) {
  const { titulo, linea } = encabezadoDeSeccion("acreditacion", seccion);
  const icono = railAcreditacion().find((s) => s.id === seccion)?.icon ?? Users;
  const estado = estadoDeSeccionBarridos(seccion, contenido);
  // Sólo Contexto declara readiness, y siempre "true": sus datos llegan con el estudio. Las otras dos no la declaraban.
  const readiness = auditReady ? { "data-audit-ready": "true" } : {};
  return (
    <Panel
      noPadding
      id={`cmv2-section-acreditacion-${seccion}`}
      className="cmv2-tab-panel cmg-seccion-marco"
      aria-labelledby={idTituloSeccionBarridos(seccion)}
      {...readiness}
    >
      <TabHeading
        eyebrow={MODO_ETIQUETA.acreditacion}
        titulo={titulo}
        tituloId={idTituloSeccionBarridos(seccion)}
        icono={icono}
        estado={estado ?? undefined}
        detalle={linea}
      />
      <div className="cmg-seccion-interior" data-qa-geometry-group={grupo} data-qa-geometry-contract="intrinsic">
        {children}
      </div>
    </Panel>
  );
}
