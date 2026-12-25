// La lista de campañas: el aterrizaje de Material de campo (ADR 0111 §2 y
// ADR 0155 §1, vista Campañas del prototipo aprobado).
//
// Contrato de Superficie:
// - C1: `material-campo/lista` (intrinsic) es la página; `material-campo/estudio`
//   (intrinsic), el bloque del estudio con sus públicos y su grilla;
//   `material-campo/campanas` (equal), una tarjeta por campaña como miembro;
//   `material-campo/campanas-archivadas` igual, dentro de su `details` cerrado.
// - C2: la grilla iguala el marco de las tarjetas con 1, 2 o 20 campañas; el
//   estado y lo que sigue van al pie de cada una.
// - C3: sin campañas, el vacío está en su propia caja con los tipos.
// - C4: la página es el único dueño del scroll (`layout="document"`).
// - C5: vacío legítimo, el proyecto todavía no prepara material.

import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import type { CampanaMaterial, RegistroDeCampanas, TipoDeCampana } from "../../../api/materialCampanas";
import { TiposDeCampana } from "./DialogoNuevaCampana";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PageFrame } from "../../../components/PageFrame";
import { TabHeading } from "../../../components/TabHeading";
import { PulsoButton, PulsoButtonEnlace } from "../../../components/PulsoButton";
import { Activity, AlertTriangle, CalendarRange, ClipboardCheck, FolderOpen, Layers, Plus, RefreshCw, Route } from "../../../vendor/lucide-react";
import { useNombreOficial } from "../../home/useNombreOficial";
import type { Etapa } from "./etapas";
import type { AccionDeCampana, IdDeAccion } from "./accionesDeCampana";
import type { MiniaturaDeCorreo } from "./miniaturaDeCorreo";
import { campanaPorId, campanasArchivadas, campanasVisibles, cuentaDeCampanas } from "./modeloRegistro";
import { agruparPorPublico, procedenciaDe } from "./rondasDelRegistro";
import { PlanDelEstudio } from "./PlanDelEstudio";
import { SiluetaDeCampanas } from "./SiluetaDeCampanas";
import { TarjetaDeCampana } from "./TarjetaDeCampana";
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
  /** Abre "Importar de otro estudio": guion, catálogos, códigos, fichas y correos de otro `.pulso` (ADR 0167). */
  onTraer?: () => void;
  onReintentar: () => void;
  /**
   * Miniatura real de cada correo, por id de campaña. La tarjeta del prototipo aprobado (ADR 0155 §1) no lleva
   * miniatura: la lista ya no la pinta y el shell puede dejar de pasarla.
   */
  miniaturas?: Record<string, MiniaturaDeCorreo | null>;
  /** El asunto de cada correo, por id de campaña: subtítulo cuando no hay actor (F1). */
  asuntos?: Record<string, string>;
  /** Correo > Seguimiento (todas las campañas de Mailchimp); `null` sin campañas de correo. */
  hrefSeguimiento?: string | null;
  /** Titulares con encuestador de la campaña territorial (asignación de Entrega); `null` si no se leyó. */
  asignadasTerritorial?: number | null;
  /** Cierra de una vez las etapas anteriores al campo de una campaña que ya tiene entrevistas o llamadas. */
  onCerrarEtapas?: (campana: CampanaMaterial, etapas: readonly Etapa[]) => void;
  ocupado?: boolean;
};

/** La readiness de la lista: falsa mientras lee; el vacío se publica como tal. */
export function listoDeLaLista(registro: RegistroDeCampanas | null, carga: Props["carga"]): string | false {
  if (carga === "error") return "vacio:error-campanas";
  if (!registro) return false;
  return campanasVisibles(registro).length ? "material-campo/campanas" : "vacio:sin-campanas";
}

function Grilla({ campanas, grupo, children }: { campanas: readonly CampanaMaterial[]; grupo: string; children: (c: CampanaMaterial) => ReactNode }) {
  return (
    <ul className="rec-lista-grilla" data-qa-geometry-group={grupo} data-qa-geometry-contract="equal" aria-label="Campañas">
      {campanas.map((c) => <li key={c.id}>{children(c)}</li>)}
    </ul>
  );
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

/** Los públicos que tendrá el plan, en el orden de la lista: el de cada correo y el que declara cada otra campaña. */
function publicosDelPlan(campanas: readonly CampanaMaterial[]): string[] {
  const nombres = campanas
    .filter((c) => c.tipo !== "supervision")
    .map((c) => (c.tipo === "correo" ? c.actor : c.relacion?.publico) || "Todo el estudio");
  return [...new Set(nombres)].sort((a, b) => Number(a === "Todo el estudio") - Number(b === "Todo el estudio"));
}

export function ListaDeCampanas({
  registro, carga, error, fuente, aviso, onCerrarAviso, hrefDe, accionesDe, onAccion, onNueva, onFormulariosDeControl, onCanalesPorPublico, onCalendarioDeEnvios, onTraer, onReintentar, asuntos = {},
  hrefSeguimiento = null, asignadasTerritorial = null, onCerrarEtapas, ocupado = false,
}: Props) {
  const navegar = useNavigate();
  const nombreDelEstudio = useNombreOficial();
  const visibles = registro ? campanasVisibles(registro) : [];
  const archivadas = registro ? campanasArchivadas(registro) : [];
  const nombreDe = (id: string) => (registro ? campanaPorId(registro, id)?.name ?? null : null);
  const tarjeta = (c: CampanaMaterial, nivel: 3 | 4 = 3) => (
    <TarjetaDeCampana campana={c} href={hrefDe(c)} acciones={accionesDe(c)} onAccion={onAccion} asunto={asuntos[c.id] ?? null} procedencia={procedenciaDe(c, nombreDe)} asignadas={asignadasTerritorial} nivel={nivel} onCerrarEtapas={onCerrarEtapas} ocupado={ocupado} />
  );
  // Revamp v5 (ADR 0125 §5): en acreditación, un bloque por público con sus rondas en orden.
  const porPublico = agruparPorPublico(visibles);
  const conCorreo = visibles.some((c) => c.tipo === "correo");

  return (
    <PageFrame
      title="Campañas"
      lead="Cada campaña arma el material de un operativo y se lo entrega a Monitoreo. El avance del campo se ve en Monitoreo."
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
                {hrefSeguimiento ? (
                  <PulsoButtonEnlace
                    variant="secondary"
                    size="sm"
                    href={hrefSeguimiento}
                    onClick={(e) => { e.preventDefault(); navegar(hrefSeguimiento); }}
                  >
                    <Activity size={14} aria-hidden /> Seguimiento de correos
                  </PulsoButtonEnlace>
                ) : null}
                {onCalendarioDeEnvios && registro ? (
                  <PulsoButton variant="secondary" size="sm" onClick={onCalendarioDeEnvios} data-retorno="calendario-envios">
                    <CalendarRange size={14} aria-hidden /> Calendario de envíos
                  </PulsoButton>
                ) : null}
                {onCanalesPorPublico && registro ? (
                  <PulsoButton variant="secondary" size="sm" onClick={onCanalesPorPublico} data-retorno="canales-publicos">
                    <Route size={14} aria-hidden /> Canales por público
                  </PulsoButton>
                ) : null}
                {onFormulariosDeControl && registro && visibles.length ? (
                  <PulsoButton variant="secondary" size="sm" onClick={onFormulariosDeControl} data-retorno="formularios-control">
                    <ClipboardCheck size={14} aria-hidden /> Formularios de control
                  </PulsoButton>
                ) : null}
                {onTraer && registro ? (
                  <PulsoButton variant="secondary" size="sm" onClick={onTraer} data-retorno="traer-de-otro-estudio">
                    <FolderOpen size={14} aria-hidden /> Importar de otro estudio
                  </PulsoButton>
                ) : null}
                {/* D8 (checklist visual 2/11): sin campañas el primario es el del vacío; aquí queda secundario. */}
                <PulsoButton variant={registro && !visibles.length ? "secondary" : "primary"} size="sm" onClick={() => onNueva()} disabled={!registro} data-retorno="nueva-campana">
                  <Plus size={14} aria-hidden /> Nueva campaña
                </PulsoButton>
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
          // ADR 0155 §1: la lista agrupa por estudio; en acreditación, dentro, un bloque por público (ADR 0125 §5).
          <section className="rec-lista-estudio" aria-label="Campañas del estudio" data-qa-geometry-group="material-campo/estudio" data-qa-geometry-contract="intrinsic">
            <TituloDelEstudio nombre={nombreDelEstudio} campanas={visibles} />
            {/* Todas las campañas por público en una línea de tiempo (Gonzalo 10-12: vista panorámica). Es una línea
                de envíos: sin una campaña de correo no hay nada que ubicar en ella. */}
            {conCorreo ? <PlanDelEstudio
              publicos={publicosDelPlan(visibles)}
              revision={`${registro.registry_revision ?? ""}-${registro.state_revision ?? ""}`}
              hrefDeId={(id) => { const c = campanaPorId(registro, id); return c ? hrefDe(c) : null; }}
            /> : null}
            {porPublico.grupos.map((g) => (
              <section key={g.publico} className="rec-campanas-publico" aria-label={`Campañas de ${g.publico}`}>
                <h3 className="rec-campanas-publico-titulo">{g.publico}<small>{cuentaDeCampanas(g.campanas.length)}</small></h3>
                <Grilla campanas={g.campanas} grupo={`material-campo/campanas/${g.publico}`}>{(c) => tarjeta(c, 4)}</Grilla>
              </section>
            ))}
            {porPublico.sueltas.length ? (
              <Grilla campanas={porPublico.sueltas} grupo="material-campo/campanas">{(c) => tarjeta(c)}</Grilla>
            ) : null}
          </section>
        ) : (
          <div className="rec-campanas-vacio is-con-tipos" data-qa-geometry-capacity="owned">
            {/* 5 nov 2026 (pulido de UI): el vacío ya muestra los tipos que el estudio admite, con su qué-es, y
                elegir uno abre "Nueva campaña" con ese tipo marcado. Antes era una caja chica con una frase de
                cuatro tipos seguidos y un botón que llevaba a ver esos mismos tipos en el diálogo. */}
            <EstadoVacio
              tamano="normal"
              icono={<Layers size={18} />}
              titulo="Todavía no hay campañas"
              descripcion={onTraer ? "Elige el tipo para empezar o importa lo que ya tiene otro estudio." : "Elige el tipo para empezar."}
            />
            <TiposDeCampana registro={registro} elegido={null} ocupado={false} onElegir={(tipo) => onNueva(tipo)} />
          </div>
        )}

        {archivadas.length ? (
          <details className="rec-campanas-archivadas">
            <summary>Archivadas ({archivadas.length})</summary>
            <Grilla campanas={archivadas} grupo="material-campo/campanas-archivadas">{(c) => tarjeta(c)}</Grilla>
          </details>
        ) : null}
      </div>
    </PageFrame>
  );
}
