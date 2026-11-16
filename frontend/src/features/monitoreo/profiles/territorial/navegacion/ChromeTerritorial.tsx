import { MonitoreoWorkbenchRail, type MonitoreoWorkbenchRailTab } from "../../../components/MonitoreoWorkbenchRail";
import { TERRITORIAL_SECCIONES_PUBLICAS } from "../../../core/monitoreoRegistry";
import { RotuloEnLinea } from "./RotuloDePestana";
import { antetituloDePestana } from "./modeloDelRail";
import { subvistasDePestana, type DireccionTerritorial, type SeccionTerritorial } from "./direccionTerritorial";
// Las clases de la cabecera de pestaña (`mon-tel-cabecera`, `mon-tel-chip`,
// `mon-tel-subvistas`) son el lenguaje común que estrenó Telefónico; se usan
// tal cual para que los dos modos no diverjan.
import "../../telefonico/navegacion/chromeTelefonico.css";
import "./chromeTerritorial.css";

function definicionDe(seccion: SeccionTerritorial) {
  return TERRITORIAL_SECCIONES_PUBLICAS.find((item) => item.key === seccion) ?? TERRITORIAL_SECCIONES_PUBLICAS[0];
}

/**
 * Rail de pestañas del territorial: a toda altura, sólo íconos, con divisores
 * entre los grupos de Control y el corte al pie.
 */
export function RailTerritorial({
  seccion,
  pestana,
  pestanas,
  corte,
  onCambioPestana,
}: {
  seccion: SeccionTerritorial;
  pestana: string;
  pestanas: readonly MonitoreoWorkbenchRailTab[];
  corte: string;
  onCambioPestana: (pestana: string) => void;
}) {
  const definicion = definicionDe(seccion);
  return (
    <MonitoreoWorkbenchRail
      pestanaActiva={pestana}
      activeSection={definicion}
      seccionActiva={seccion}
      ariaLabel={`Pestañas de ${definicion.label}`}
      className={`is-territorial is-seccion-${seccion}`}
      iconOnlyTabs
      localTabs={pestanas}
      routeSectionLabel={definicion.label}
      routeShortLabel={definicion.label}
      statusAriaLabel="Corte del monitoreo"
      statusItems={[{ label: "Corte", value: corte || "Sin actualización", ready: Boolean(corte) }]}
      onCambioPestana={(key) => onCambioPestana(key)}
    />
  );
}

/**
 * Cabecera de las subvistas que no pintan su propio rótulo (Avance › Distritos,
 * Metas › Manzanas). Es el mismo `RotuloEnLinea` que las pestañas propias: sin
 * ícono, con el conmutador junto al título. Antes era el TabHeading de sección
 * con ícono y el conmutador al extremo derecho, y la cabecera cambiaba de forma
 * al pasar de Resumen a Distritos (M3, 16 nov 2026). Los chips de contexto, si
 * llegan, van a continuación.
 */
export function CabeceraTerritorial({
  direccion,
  pestanas,
  chips = [],
  onSubvista,
}: {
  direccion: DireccionTerritorial;
  pestanas: readonly MonitoreoWorkbenchRailTab[];
  chips?: readonly string[];
  onSubvista: (panel: string | null) => void;
}) {
  const definicion = definicionDe(direccion.seccion);
  const actual = pestanas.find((item) => item.key === direccion.pestana);
  return (
    <div className="mon-ter-cabecera">
      <RotuloEnLinea
        antetitulo={antetituloDePestana(direccion.seccion, direccion.pestana)}
        titulo={actual?.label ?? definicion.label}
        subvistas={subvistasDePestana(direccion.seccion, direccion.pestana, direccion.panel)}
        panel={direccion.panel}
        onSubvista={onSubvista}
      />
      {chips.map((chip) => <span key={chip} className="mon-tel-chip">{chip}</span>)}
    </div>
  );
}
