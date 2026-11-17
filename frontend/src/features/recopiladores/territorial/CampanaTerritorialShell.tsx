// La campaña territorial abierta (ADR 0118 §1 y §4): Unidades, Catálogo,
// Paquetes y Entrega sobre la foto de la muestra que envió Hojas de ruta.
//
// La dirección ya llega canónica (`redirecciones.ts` la reescribe): aquí sólo
// se lee y se escribe con `searchDeCampanas`. Las secciones son navegación de
// ruta (SectionPillbar, `aria-current`); las pestañas de una sección con dos o
// más van en el rail de la casa, con su relación tab/tabpanel.
//
// Contrato de Superficie: el panel activo es `material-campo/territorial/<sección>`
// (intrinsic) y es el único dueño del scroll (`.rec-tab-panel`, No Scroll Jail).

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { CampanaMaterial } from "../../../api/materialCampanas";
import { apiMaterialTerritorialAsignacion, apiMaterialTerritorialEstadoDeclarado, type AsignacionTerritorial } from "../../../api/materialTerritorial";
import { AdaptiveSplitView } from "../../../components/AdaptiveSplitView";
import { ChipDeEntrada } from "../campanas/ChipDeEntrada";
import { ContextTabRail, type ContextTabRailItem } from "../../../components/ContextTabRail";
import { ModuleCommandBar } from "../../../components/ModuleCommandBar";
import { useDensidadDelChrome } from "../useDensidadDelChrome";
import { PageFrame } from "../../../components/PageFrame";
import { SectionPillbar } from "../../../components/SectionPillbar";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import { RefreshCw } from "../../../vendor/lucide-react";
import { searchDeCampanas } from "../campanas/direccionDeCampanas";
import { CatalogoTerritorial, esPestanaDeCatalogo } from "./CatalogoTerritorial";
import { EntregaTerritorial } from "./EntregaTerritorial";
import { PESTANAS_TERRITORIALES, SECCIONES_TERRITORIALES, resolverSeccionTerritorial, type SeccionTerritorial } from "./navegacionTerritorial";
import { fechaDelEnvio } from "./modeloUnidades";
import { resumenDelEnvio } from "./modeloCuotas";
import { PaquetesTerritoriales } from "./PaquetesTerritoriales";
import { PaquetesDeCuotas } from "./PaquetesDeCuotas";
import { recorridoTerritorial } from "./recorridoTerritorial";
import { revisarUnidades } from "./revisionUnidades";
import { UnidadesTerritoriales } from "./UnidadesTerritoriales";
import { ZonasDeCuotas } from "./ZonasDeCuotas";
import { useCampanaTerritorial } from "./useCampanaTerritorial";
import "../styles/recopiladores-shell.css";
import "./territorial.css";
import { LoadingBlock } from "../../../components/States";

const COPIA: Record<SeccionTerritorial, { title: string; lead: string }> = {
  unidades: { title: "Unidades", lead: "Las UMP titulares y sus reemplazos, tal como las envió Hojas de ruta." },
  catalogo: { title: "Catálogo", lead: "Las piezas que se imprimen: la ficha de cada UMP, la hoja de cada zona y el papel que campo llena." },
  paquetes: { title: "Paquetes", lead: "El ZIP de fichas por distrito, el Excel operativo, las hojas de campo y los reemplazos puntuales." },
  entrega: { title: "Entrega", lead: "Cómo se reparte el campo: jornadas por encuestador y día, con su hoja del día." },
};

type Props = {
  campana: CampanaMaterial;
  /** Volver a la lista, nombre y menú de la campaña (zona de contexto de la barra). */
  cabecera?: ReactNode;
};

/** Esperas en ms antes de cada reintento de la lectura de la asignación. */
const REINTENTOS_ASIGNACION = [1500, 3000, 6000] as const;

export function CampanaTerritorialShell({ campana, cabecera = null }: Props) {
  const densidadChrome = useDensidadDelChrome();
  const location = useLocation();
  const navigate = useNavigate();
  const direccion = useDireccion();
  const { seccion, pestana } = resolverSeccionTerritorial(direccion?.seccion, direccion?.pestana);
  const datos = useCampanaTerritorial(campana.id);
  const { unidades, sinFuente, hojas, carga, error, recargar } = datos;
  // M4: «no alcanza» se mide en visitas con la respuesta y la ocupación del estudio, como en Selección.
  const ss = hojas?.integrated_config.sample_size;
  const supuestos = useMemo(() => (ss ? { respuesta: ss.response_rate, ocupacion: ss.ocupacion ?? 1 } : undefined), [ss]);
  // El recorrido de la barra: rutas por revisar (Unidades) y titulares o zonas sin encuestador (Entrega).
  // La lectura se distingue del cero: al abrir un proyecto la primera lectura podía fallar y la barra decía
  // "Asignadas 0 de 100" con la asignación guardada (demo de Lima, 16/11/2026). Mientras no se lee no hay cifra,
  // y una lectura fallida se reintenta tres veces antes de avisar.
  const [asignacion, setAsignacion] = useState<AsignacionTerritorial | null>(null);
  const [lecturaAsignacion, setLecturaAsignacion] = useState<"leyendo" | "lista" | "fallo">("leyendo");
  const [estadoDeCampo, setEstadoDeCampo] = useState<ReadonlyMap<string, string>>(() => new Map());
  useEffect(() => {
    let vigente = true;
    let espera: ReturnType<typeof setTimeout> | null = null;
    // Generación de lectura: una respuesta o un reintento de una lectura anterior (p. ej. tras guardar) se descarta.
    let generacion = 0;
    if (!unidades) { setAsignacion(null); setLecturaAsignacion("leyendo"); return undefined; }
    const leer = (intento = 0, gen = ++generacion) => {
      if (espera) { clearTimeout(espera); espera = null; }
      apiMaterialTerritorialAsignacion(campana.id)
        .then((a) => {
          if (!vigente || gen !== generacion) return;
          setAsignacion(a);
          setLecturaAsignacion("lista");
          // C7: el Estado que declaró campo viaja con la asignación guardada; si no se puede leer, la columna no sale.
          apiMaterialTerritorialEstadoDeclarado(campana.id).then((m) => { if (vigente && gen === generacion) setEstadoDeCampo(m); }).catch(() => { if (vigente && gen === generacion) setEstadoDeCampo(new Map()); });
        })
        .catch(() => {
          if (!vigente || gen !== generacion) return;
          if (intento < REINTENTOS_ASIGNACION.length) { espera = setTimeout(() => leer(intento + 1, gen), REINTENTOS_ASIGNACION[intento]); return; }
          setAsignacion(null);
          setLecturaAsignacion("fallo");
        });
    };
    const releer = () => leer();
    leer();
    window.addEventListener("pulso:material-asignacion-guardada", releer);
    return () => {
      vigente = false;
      if (espera) clearTimeout(espera);
      window.removeEventListener("pulso:material-asignacion-guardada", releer);
    };
  }, [campana.id, unidades]);
  const distritos = useMemo(() => revisarUnidades(unidades?.units ?? [], supuestos).distritos, [unidades, supuestos]);
  const recorrido = recorridoTerritorial(unidades, distritos, asignacion);
  const encuestadorDe = useMemo(() => {
    const nombres = new Map((asignacion?.equipo ?? []).map((e) => [e.codigo, e.nombre]));
    return new Map((asignacion?.asignacion ?? []).filter((a) => a.codigo).map((a) => {
      const nombre = nombres.get(a.codigo);
      return [a.id_manzana, nombre ? `${nombre} (${a.codigo})` : a.codigo] as const;
    }));
  }, [asignacion]);
  const enviadaEl = fechaDelEnvio(unidades?.enviado_at);

  const hrefDe = useCallback((s: SeccionTerritorial, p: string, extra: { panel?: string; foco?: string } = {}) => (
    `${location.pathname}${searchDeCampanas(location.search, { modo: "territorial", campana: campana.id, seccion: s, pestana: p, ...extra })}`
  ), [campana.id, location.pathname, location.search]);

  const irAPestana = useCallback((p: string) => navigate(hrefDe(seccion, p)), [hrefDe, navigate, seccion]);

  const pestanas = SECCIONES_TERRITORIALES.find((s) => s.id === seccion)?.tabs ?? [];
  const conRail = pestanas.length > 1;
  const rail: readonly ContextTabRailItem<string>[] = pestanas.map((t) => ({ key: t.id, label: t.label, icon: t.icon }));
  const copia = COPIA[seccion];
  const cargando = carga === "cargando";

  const panel = (
    <section
      key={seccion}
      id={conRail ? `rec-terr-panel-${pestana}` : undefined}
      className="rec-tab-panel rec-terr"
      role={conRail ? "tabpanel" : undefined}
      aria-labelledby={conRail ? `rec-terr-tab-${pestana}` : undefined}
      aria-busy={cargando}
      data-qa-geometry-group={`material-campo/territorial/${seccion}`}
      data-qa-geometry-contract="intrinsic"
    >
      {cargando && !hojas ? (
        <LoadingBlock label="Leyendo la muestra enviada…" />
      ) : null}
      {!cargando && seccion === "unidades" && unidades?.kind === "cuotas" ? (
        <ZonasDeCuotas
          campaignId={campana.id}
          unidades={unidades}
          foco={direccion?.foco ?? null}
          onFoco={(foco) => navigate(hrefDe("unidades", "lista", { foco }), { replace: true })}
          asignacion={asignacion}
        />
      ) : null}
      {!cargando && seccion === "unidades" && unidades?.kind !== "cuotas" ? (
        <UnidadesTerritoriales
          unidades={unidades}
          sinFuente={sinFuente}
          foco={direccion?.foco ?? null}
          hrefDeFoco={(foco) => hrefDe("unidades", "lista", { foco })}
          hrefDeHoja={(foco) => hrefDe("unidades", "lista", { foco, panel: "hoja" })}
          hrefDeReemplazo={(foco) => hrefDe("paquetes", PESTANAS_TERRITORIALES.paquetes[0], { foco })}
          hrefSinFoco={hrefDe("unidades", "lista")}
          supuestos={supuestos}
          encuestadorDe={lecturaAsignacion === "lista" ? encuestadorDe : null}
          estadoDeCampo={estadoDeCampo}
        />
      ) : null}
      {!cargando && seccion === "catalogo" ? (
        <CatalogoTerritorial pestana={esPestanaDeCatalogo(pestana) ? pestana : "fichas"} campaignId={campana.id} unidades={unidades} hojas={hojas} />
      ) : null}
      {!cargando && seccion === "paquetes" && unidades?.kind === "cuotas" ? (
        <PaquetesDeCuotas campaignId={campana.id} unidades={unidades} hrefZonas={hrefDe("unidades", "lista")} />
      ) : null}
      {!cargando && seccion === "paquetes" && unidades?.kind !== "cuotas" ? (
        <PaquetesTerritoriales campaignId={campana.id} unidades={unidades} hojas={hojas} onRecargar={recargar} focoInicial={direccion?.foco ?? null} />
      ) : null}
      {!cargando && seccion === "entrega" ? (
        <EntregaTerritorial unidades={unidades} hrefDeUmp={(foco) => hrefDe("unidades", "lista", { foco })} />
      ) : null}
    </section>
  );

  return (
    <PageFrame
      title={copia.title}
      lead={copia.lead}
      layout="workbench"
      scrollOwner="panels"
      bodyMode="fill"
      headerMode="sr-only"
      resetScrollKey={`territorial/${seccion}/${pestana}`}
      auditReady={cargando ? false : `material-campo/territorial/${seccion}/${pestana}`}
      className="rec-page"
      chrome={(
        <ModuleCommandBar
          densidad={densidadChrome}
          modulo="material-campo"
          contexto={(
            <>
              {cabecera}
              {unidades ? (
                <ChipDeEntrada
                  origen="hojas"
                  dato={enviadaEl ?? undefined}
                  aviso={unidades.stale}
                  detalle={unidades.stale
                    ? "Hojas de ruta volvió a sortear: reenvía la muestra antes de imprimir o asignar"
                    : unidades.kind === "cuotas" && unidades.declarado
                      ? resumenDelEnvio(unidades)
                    : unidades.kind === "cuotas"
                      ? `${unidades.n_zonas.toLocaleString("es-PE")} zonas y ${unidades.n_entrevistas.toLocaleString("es-PE")} entrevistas`
                      : `${unidades.n_titulares.toLocaleString("es-PE")} titulares y ${unidades.n_reemplazos.toLocaleString("es-PE")} reemplazos`}
                />
              ) : cargando ? (
                // Mientras se lee la muestra no se sabe si hay envío: un "sin envío" de aviso sería falso.
                <ChipDeEntrada origen="hojas" detalle="Leyendo la muestra enviada" dato="leyendo" />
              ) : (
                <ChipDeEntrada origen="hojas" aviso detalle="Hojas de ruta todavía no envía la muestra" dato="sin envío" />
              )}
            </>
          )}
          secciones={(
            <SectionPillbar
              modulo="material-campo"
              ariaLabel="Secciones de la campaña territorial"
              seccionActiva={seccion}
              className="rec-section-selector"
              items={SECCIONES_TERRITORIALES.map((s) => {
                const id = s.id as SeccionTerritorial;
                // Entrega sólo cuenta lo que falta asignar con la asignación ya leída: antes salía "225" en amarillo
                // mientras llegaba, con las 225 asignadas (demo nacional, 17/11/2026).
                const pendientes = id === "unidades" ? recorrido.porRevisar : id === "entrega" && lecturaAsignacion === "lista" ? recorrido.sinAsignar : 0;
                const label = (unidades && s.labelsPorVariante?.[unidades.kind]) || s.label;
                return { id, label, href: hrefDe(id, PESTANAS_TERRITORIALES[id][0]), pendientes };
              })}
            />
          )}
          acciones={[{
            id: "refresh",
            label: "Actualizar",
            icon: RefreshCw,
            onSelect: () => { void recargar(); },
            kind: "ghost",
            rank: 2,
            busy: cargando,
          }]}
          slotDeEstado
          estado={unidades && recorrido.total && lecturaAsignacion === "fallo" ? [{
            id: "territorial-entrega",
            label: "Asignación sin leer",
            tone: "warn",
            detail: "No se pudo leer la asignación de encuestadores; Actualizar la vuelve a pedir",
          }] : unidades && recorrido.total && lecturaAsignacion === "lista" ? [{
            id: "territorial-entrega",
            label: `${unidades.kind === "cuotas" ? (unidades.fichas.length ? "Fichas asignadas" : "Zonas cubiertas") : "Asignadas"} ${recorrido.asignadas.toLocaleString("es-PE")} de ${recorrido.total.toLocaleString("es-PE")}`,
            tone: unidades.stale ? "danger" : recorrido.sinAsignar ? "warn" : "success",
            detail: "Lo que Monitoreo lee de esta campaña: la asignación de encuestadores, en Control › Equipo",
          }] : []}
          ariaLabel="Controles de la campaña territorial"
        />
      )}
      notices={error ? <div className="rec-notice is-error" role="alert">{error}</div> : null}
    >
      <div className={`rec-workbench${conRail ? " rec-workbench--rail" : ""}`}>
        {conRail ? (
          <AdaptiveSplitView
            ariaLabel={`Mesa de ${copia.title}`}
            railLabel={`Pestañas de ${copia.title}`}
            className="rec-workbench-split pulso-context-tab-layout"
            rail={(
              <ContextTabRail
                ariaLabel={`Pestañas de ${copia.title}`}
                activeKey={pestana}
                items={rail}
                panelId={(key) => `rec-terr-panel-${key}`}
                tabId={(key) => `rec-terr-tab-${key}`}
                onChange={irAPestana}
              />
            )}
          >
            {panel}
          </AdaptiveSplitView>
        ) : panel}
      </div>
    </PageFrame>
  );
}
