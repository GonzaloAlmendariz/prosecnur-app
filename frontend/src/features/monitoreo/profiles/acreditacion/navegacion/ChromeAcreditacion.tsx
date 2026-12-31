import { MonitoreoWorkbenchRail, type MonitoreoWorkbenchRailTab } from "../../../components/MonitoreoWorkbenchRail";
import { ACREDITACION_WORKBENCH_VIEWS } from "../../../core/monitoreoRegistry";
import { TabHeading } from "../../../../../components/TabHeading";
import { chipsDeTexto } from "../../../core/chipsDeTexto";
import { SelectorDeSubvistas } from "../../../core/selectorDeSubvistas/SelectorDeSubvistas";
import { PESTANAS_DE_CONTACTO, subvistasDePestana, type SeccionAcreditacion, type VistaInterna } from "./direccionAcreditacion";
import { antetituloDePestana, catalogoDeSeccion, nombreDePestana } from "./modeloDelRail";
import type { RotuloDePestana } from "./rotuloDePestana";
import "./chromeAcreditacion.css";

function definicionDe(seccion: SeccionAcreditacion) {
  return ACREDITACION_WORKBENCH_VIEWS.find((item) => item.key === seccion) ?? ACREDITACION_WORKBENCH_VIEWS[0];
}

/**
 * Rail de acreditación (G2): a toda altura, solo íconos. El corte lo dice la
 * barra del modo (N7).
 * En Control, una línea separa el grupo Contacto (si el estudio lo declara)
 * del grupo Casos.
 */
export function RailAcreditacion({
  seccion,
  pestana,
  pestanas,
  onCambioPestana,
}: {
  seccion: SeccionAcreditacion;
  pestana: string;
  pestanas: readonly MonitoreoWorkbenchRailTab[];
  onCambioPestana: (pestana: string) => void;
}) {
  const definicion = definicionDe(seccion);
  const conContacto = seccion === "control" && pestanas.some((tab) => PESTANAS_DE_CONTACTO.includes(tab.key));
  return (
    <MonitoreoWorkbenchRail
      pestanaActiva={pestana}
      activeSection={definicion}
      seccionActiva={seccion}
      ariaLabel={`Pestañas de ${definicion.label}`}
      className={`is-acreditacion-nav${conContacto ? " con-contacto" : ""}`}
      iconOnlyTabs
      localTabs={pestanas}
      routeSectionLabel={definicion.label}
      routeShortLabel={definicion.label}
      onCambioPestana={(key) => onCambioPestana(key)}
    />
  );
}

/** Cabecera de pestaña de 44 px con «Sección · Grupo» y, si la pestaña absorbe varias vistas, su selector. */
export function CabeceraAcreditacion({
  seccion,
  pestana,
  activa,
  chips,
  onElegirVista,
}: {
  seccion: SeccionAcreditacion;
  pestana: string;
  activa: VistaInterna;
  chips?: readonly string[];
  onElegirVista: (vista: VistaInterna) => void;
}) {
  const icono = catalogoDeSeccion(seccion).find((tab) => tab.key === pestana)?.icon ?? definicionDe(seccion).icon;
  const opciones = subvistasDePestana(seccion, pestana).map((item) => ({
    clave: item.panel ?? "principal",
    etiqueta: item.etiqueta,
    valor: item.interna,
  }));
  return (
    <TabHeading
      variante="seccion"
      icono={icono}
      eyebrow={antetituloDePestana(seccion, pestana)}
      titulo={nombreDePestana(seccion, pestana)}
      chips={chipsDeTexto(chips)}
      control={(
        <SelectorDeSubvistas
          opciones={opciones}
          esActiva={(vista) => vista.seccion === activa.seccion && vista.pestana === activa.pestana}
          onElegir={onElegirVista}
        />
      )}
    />
  );
}

/** El mismo contenido de la cabecera, para llevarlo dentro de la primera tarjeta (§2a-bis). */
/**
 * Las cuatro listas de casos de Control se parecen; cada una dice para qué es (M11 del mapa de Monitoreo).
 */
const BAJADA_DE_PESTANA: Record<string, string> = {
  "control/resolver": "Respuestas que esperan una decisión y las que no suman al avance.",
  "control/cruce": "Recorrido de las respuestas desde su canal hasta el avance.",
  "control/personas": "Cada persona del padrón con su estado, canal y forma de cruce.",
  "control/respuestas": "Cada envío recibido de las plataformas, cuente o no.",
};

export function rotuloDeAcreditacion({
  seccion,
  pestana,
  activa,
  chips = [],
  onElegirVista,
}: {
  seccion: SeccionAcreditacion;
  pestana: string;
  activa: VistaInterna;
  chips?: readonly string[];
  onElegirVista: (vista: VistaInterna) => void;
}): RotuloDePestana {
  const opciones = subvistasDePestana(seccion, pestana).map((item) => ({
    clave: item.panel ?? "principal",
    etiqueta: item.etiqueta,
    valor: item.interna,
  }));
  return {
    antetitulo: antetituloDePestana(seccion, pestana),
    titulo: nombreDePestana(seccion, pestana),
    bajada: BAJADA_DE_PESTANA[`${seccion}/${pestana}`],
    chips,
    control: opciones.length > 1 ? (
      <SelectorDeSubvistas
        opciones={opciones}
        esActiva={(vista) => vista.seccion === activa.seccion && vista.pestana === activa.pestana}
        onElegir={onElegirVista}
      />
    ) : undefined,
  };
}
