// La portada de Material de campo: qué falta en el estudio y cómo está cada campaña (ADR 0166; antes, la lista de
// tarjetas del ADR 0155 §1).
//
// Contrato de Superficie:
// - C1: `material-campo/lista` (intrinsic) es la página; `material-campo/estudio` (intrinsic), el bloque del estudio
//   con sus pendientes, sus campañas y su calendario; las listas de campañas son grupos `equal`.
// - C2: las columnas son las mismas con 1, 2 o 20 campañas.
// - C3: sin campañas, el vacío está en su propia caja con los tipos.
// - C4: la página es el único dueño del scroll (`layout="document"`).
// - C5: vacío legítimo, el proyecto todavía no prepara material.

import { Link } from "react-router-dom";

import type { CampanaMaterial, RegistroDeCampanas, TipoDeCampana } from "../../../api/materialCampanas";
import { EnviarLaMuestra, soloFaltaLaMuestra, TiposDeCampana } from "./DialogoNuevaCampana";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PageFrame } from "../../../components/PageFrame";
import { TabHeading } from "../../../components/TabHeading";
import { PulsoButton } from "../../../components/PulsoButton";
import { AlertTriangle, ClipboardCheck, FolderOpen, Layers, Plus, RefreshCw } from "../../../vendor/lucide-react";
import { useNombreOficial } from "../../home/useNombreOficial";
import type { AccionDeCampana, IdDeAccion } from "./accionesDeCampana";
import { campanasArchivadas, campanasVisibles, cuentaDeCampanas } from "./modeloRegistro";
import { EstudioDeCampanas, type CierreDeEtapas } from "./EstudioDeCampanas";
import { PreparacionDeCampanas } from "./PreparacionDeCampanas";
import { SiluetaDeCampanas } from "./SiluetaDeCampanas";
import type { FuenteDelRegistro } from "./useRegistroDeCampanas";
import "./campanas.css";
import "./listaDeCampanas.css";
import "../correos/correosIconos.css";
import "../styles/botonesPlanos.css";

/** `alAbrir` deja lista la vista de destino antes de navegar (p. ej. el tipo preelegido del diálogo de nueva campaña). */
export type AvisoDeLaLista = { tono: "ok" | "error"; texto: string; enlace?: { href: string; texto: string; alAbrir?: () => void } };

type Props = {
  registro: RegistroDeCampanas | null;
  carga: "cargando" | "lista" | "error";
  error: string;
  fuente: FuenteDelRegistro | null;
  aviso: AvisoDeLaLista | null;
  onCerrarAviso: () => void;
  hrefDe: (campana: CampanaMaterial) => string;
  accionesDe: (campana: CampanaMaterial) => readonly AccionDeCampana[];
  onAccion: (accion: IdDeAccion, campana: CampanaMaterial) => void;
  /** Abre "Nueva campaña"; con un tipo, el diálogo llega con ese tipo elegido (vacío de la lista). */
  onNueva: (tipo?: TipoDeCampana) => void;
  /** Abre "Formularios de control": qué formulario de control se aplica en cada campaña. */
  onFormulariosDeControl?: () => void;
  /** Estudio multiactor: abre los canales de cada público por ronda (ADR 0161 §3). */
  onCanalesPorPublico?: () => void;
  /** Con campañas de correo: abre el calendario de envíos del estudio (ADR 0161 §2). */
  onCalendarioDeEnvios?: () => void;
  onReintentar: () => void;
  /** El asunto de cada correo, por id de campaña: subtítulo cuando no hay actor (F1). */
  asuntos?: Record<string, string>;
  /** Correo > Seguimiento (todas las campañas de Mailchimp); `null` sin campañas de correo. */
  hrefSeguimiento?: string | null;
  /** Cierra las etapas anteriores al campo de las campañas que ya tienen entrevistas, llamadas o respuestas. */
  onCerrarEtapas?: (cierres: readonly CierreDeEtapas[]) => void;
  /** Abre "Importar de otro estudio"; sin ella, el botón no se pinta. */
  onTraer?: () => void;
  ocupado?: boolean;
};

/** La readiness de la lista: falsa mientras lee; el vacío se publica como tal. */
export function listoDeLaLista(registro: RegistroDeCampanas | null, carga: Props["carga"]): string | false {
  if (carga === "error") return "vacio:error-campanas";
  if (!registro) return false;
  return campanasVisibles(registro).length ? "material-campo/campanas" : "vacio:sin-campanas";
}

/** El encabezado del estudio: su nombre de la Ficha y cuántas campañas tiene. Sin la Ficha leída, sólo la cuenta. */
function TituloDelEstudio({ nombre, campanas }: { nombre: string | undefined; campanas: readonly CampanaMaterial[] }) {
  return (
    <h2 className="rec-lista-estudio-titulo">
      <Layers size={15} aria-hidden />
      {nombre === undefined ? null : <span>{nombre || "Sin nombre en la Ficha del estudio"}</span>}
      <small>{cuentaDeCampanas(campanas.length)}</small>
    </h2>
  );
}

export function ListaDeCampanas({
  registro, carga, error, fuente, aviso, onCerrarAviso, hrefDe, accionesDe, onAccion, onNueva, onFormulariosDeControl, onCanalesPorPublico, onCalendarioDeEnvios, onReintentar, asuntos = {},
  hrefSeguimiento = null, onCerrarEtapas, onTraer, ocupado = false,
}: Props) {
  const nombreDelEstudio = useNombreOficial();
  const visibles = registro ? campanasVisibles(registro) : [];
  const archivadas = registro ? campanasArchivadas(registro) : [];
  return (
    <PageFrame
      title="Campañas"
      lead="Cada campaña le da a su muestra el material con su acceso, el responsable y la fecha, y se lo entrega a Monitoreo."
      layout="document"
      scrollOwner="page"
      headerMode="sr-only"
      auditReady={listoDeLaLista(registro, carga)}
      className="rec-page rec-campanas-pagina"
    >
      {/* Cabecera, grilla (o vacío) y archivadas: secciones independientes apiladas. */}
      <div className="rec-campanas rec-lista" data-qa-geometry-group="material-campo/lista" data-qa-geometry-contract="intrinsic">
        {/* Un solo encabezado de página: qué es y la acción que la llena. */}
        {/* Cabecera de pestaña del kit, como las campañas abiertas (auditoría M11 y M46): el título con la letra de
            las demás cabeceras y las acciones a la derecha. */}
        <header className="rec-campanas-cabeza">
          <TabHeading
            eyebrow="Material de campo"
            titulo="Campañas"
            icono={Layers}
            control={(
              <span className="rec-campanas-cabeza-acciones">
                {onTraer && registro ? (
                  <PulsoButton variant="secondary" size="sm" onClick={onTraer} data-retorno="traer-de-otro-estudio">
                    <FolderOpen size={14} aria-hidden /> Importar de otro estudio
                  </PulsoButton>
                ) : null}
                {onFormulariosDeControl && registro && visibles.length ? (
                  <PulsoButton variant="secondary" size="sm" onClick={onFormulariosDeControl} data-retorno="formularios-control">
                    <ClipboardCheck size={14} aria-hidden /> Formularios de control
                  </PulsoButton>
                ) : null}
                {/* Sin campañas, los tipos del vacío ya crean la primera. Con campañas, lo que toca hacer está en Pendientes:
                    crear otra es una acción más. */}
                {!registro || visibles.length ? (
                  <PulsoButton variant="secondary" size="sm" onClick={() => onNueva()} disabled={!registro} data-retorno="nueva-campana">
                    <Plus size={14} aria-hidden /> Nueva campaña
                  </PulsoButton>
                ) : null}
              </span>
            )}
          />
          {registro && fuente === "derivada" ? (
            <p className="rec-campanas-nota" role="status">
              {cuentaDeCampanas(visibles.length)} leídas de lo que el proyecto ya tiene: esta versión del backend no registra campañas.
            </p>
          ) : null}
        </header>

        {aviso ? (
          <p className={`rec-campanas-aviso${aviso.tono === "error" ? " is-error" : ""}`} role={aviso.tono === "error" ? "alert" : "status"}>
            <span>{aviso.texto}</span>
            {aviso.enlace ? <Link to={aviso.enlace.href} onClick={aviso.enlace.alAbrir}>{aviso.enlace.texto}</Link> : null}
            <PulsoButton variant="ghost" size="sm" onClick={onCerrarAviso}>Entendido</PulsoButton>
          </p>
        ) : null}

        {carga === "error" ? (
          <div className="rec-campanas-vacio" data-qa-geometry-capacity="owned">
            <EstadoVacio
              tamano="normal"
              icono={<AlertTriangle size={18} />}
              titulo="No se pudo leer la lista de campañas"
              descripcion={error}
              accion={<PulsoButton variant="secondary" size="sm" onClick={onReintentar}><RefreshCw size={14} aria-hidden /> Reintentar</PulsoButton>}
            />
          </div>
        ) : !registro ? (
          <SiluetaDeCampanas />
        ) : visibles.length ? (
          <section className="rec-lista-estudio" aria-label="Campañas del estudio" data-qa-geometry-group="material-campo/estudio" data-qa-geometry-contract="intrinsic">
            <TituloDelEstudio nombre={nombreDelEstudio} campanas={visibles} />
            <EstudioDeCampanas
              registro={registro}
              visibles={visibles}
              hrefDe={hrefDe}
              accionesDe={accionesDe}
              onAccion={onAccion}
              asuntos={asuntos}
              onCerrarEtapas={onCerrarEtapas}
              onCalendarioDeEnvios={onCalendarioDeEnvios}
              onCanalesPorPublico={onCanalesPorPublico}
              hrefSeguimiento={hrefSeguimiento}
              ocupado={ocupado}
            />
          </section>
        ) : soloFaltaLaMuestra(registro) ? (
          <div className="rec-campanas-vacio is-con-tipos" data-qa-geometry-capacity="owned">
            <EstadoVacio
              tamano="normal"
              icono={<Layers size={18} />}
              titulo="Todavía no hay campañas"
              descripcion="La campaña territorial se crea al enviar la muestra."
              accion={<EnviarLaMuestra />}
            />
          </div>
        ) : (
          <div className="rec-campanas-vacio is-con-tipos" data-qa-geometry-capacity="owned">
            {/* 5 nov 2026 (pulido de UI): el vacío ya muestra los tipos que el estudio admite, con su qué-es, y
                elegir uno abre "Nueva campaña" con ese tipo marcado. Antes era una caja chica con una frase de
                cuatro tipos seguidos y un botón que llevaba a ver esos mismos tipos en el diálogo. */}
            <EstadoVacio
              tamano="normal"
              icono={<Layers size={18} />}
              titulo="Todavía no hay campañas"
              descripcion="Elige el tipo para empezar."
            />
            <TiposDeCampana registro={registro} ocupado={false} onElegir={(tipo) => onNueva(tipo)} />
          </div>
        )}

        {archivadas.length ? (
          <details className="rec-campanas-archivadas">
            <summary>Archivadas ({archivadas.length})</summary>
            <PreparacionDeCampanas
              grupos={[{ publico: null, campanas: archivadas }]} grupo="material-campo/campanas-archivadas" preparaciones={null} leyendo={false}
              hrefDe={hrefDe} accionesDe={accionesDe} onAccion={onAccion} asuntos={asuntos} procedenciaDe={() => null}
            />
          </details>
        ) : null}
      </div>
    </PageFrame>
  );
}
