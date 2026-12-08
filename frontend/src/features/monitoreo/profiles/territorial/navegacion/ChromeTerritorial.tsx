import { useEffect } from "react";
import { MonitoreoWorkbenchRail, type MonitoreoWorkbenchRailTab } from "../../../components/MonitoreoWorkbenchRail";
import { TERRITORIAL_SECCIONES_PUBLICAS } from "../../../core/monitoreoRegistry";
import { RotuloEnLinea } from "./RotuloDePestana";
import { antetituloDePestana, bordesConMas, opcionesParaLlevarALaVista } from "./modeloDelRail";
import { subvistasDePestana, type DireccionTerritorial, type SeccionTerritorial } from "./direccionTerritorial";
// Las clases de la cabecera de pestaña (`mon-tel-cabecera`, `mon-tel-chip`,
// `mon-tel-subvistas`) son el lenguaje común que estrenó Telefónico; se usan
// tal cual para que los dos modos no diverjan.
import "../../telefonico/navegacion/chromeTelefonico.css";
import "./chromeTerritorial.css";

function definicionDe(seccion: SeccionTerritorial) {
  return TERRITORIAL_SECCIONES_PUBLICAS.find((item) => item.key === seccion) ?? TERRITORIAL_SECCIONES_PUBLICAS[0];
}

function movimientoReducido(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** El id que el rail compartido da a cada pestaña (`MonitoreoWorkbenchRail`). */
function idDePestana(seccion: SeccionTerritorial, pestana: string): string {
  return `monitoreo-${seccion}-tab-${pestana}`;
}

/**
 * W10 (16 nov 2026): a 1024x600 la lista de Control mide 432 px de 378 y la
 * pestaña activa quedaba medio cortada contra el borde. Al montar y al cambiar
 * de pestaña el rail la lleva a la vista; y marca en la lista el borde que
 * corta pestañas (`data-mas-arriba`, `data-mas-abajo`), que la hoja funde.
 */
function useRailALaVista(seccion: SeccionTerritorial, pestana: string, cuantas: number) {
  // `cuantas` también: Ocurrencias y Reportes UMP entran al rail cuando llega el
  // estado, empujan dos puestos las de abajo y Conciliación quedaba fuera de la
  // vista a 1024x600 aunque estuviera activa.
  useEffect(() => {
    document.getElementById(idDePestana(seccion, pestana))?.scrollIntoView(opcionesParaLlevarALaVista(movimientoReducido()));
  }, [seccion, pestana, cuantas]);

  useEffect(() => {
    const lista = document.getElementById(idDePestana(seccion, pestana))?.closest<HTMLElement>(".pulso-context-tab-list");
    if (!lista) return undefined;
    const medir = () => {
      const bordes = bordesConMas(lista);
      lista.toggleAttribute("data-mas-arriba", bordes.arriba);
      lista.toggleAttribute("data-mas-abajo", bordes.abajo);
    };
    medir();
    lista.addEventListener("scroll", medir, { passive: true });
    const observador = typeof ResizeObserver === "function" ? new ResizeObserver(medir) : null;
    observador?.observe(lista);
    return () => {
      lista.removeEventListener("scroll", medir);
      observador?.disconnect();
    };
  }, [seccion, pestana, cuantas]);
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
  useRailALaVista(seccion, pestana, pestanas.length);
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
