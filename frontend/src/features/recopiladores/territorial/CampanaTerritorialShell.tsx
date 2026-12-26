// La campaña territorial abierta (ADR 0118 §1 y §4, ADR 0161): Preparación, Revisión,
// Salida a campo, Seguimiento y Cierre sobre la foto de la muestra que envió Hojas de
// ruta, con las pestañas del envío por UMP o por cuotas (por cuotas no hay Seguimiento).
//
// La dirección llega canónica para el juego completo (`redirecciones.ts` la
// reescribe); con el envío leído, `ajustarAlEnvio` la lleva a la pestaña de su
// variante y la URL se reescribe con `replace`. Las secciones son navegación de
// ruta (SectionPillbar, `aria-current`); las pestañas de una sección con dos o
// más van en el rail de la casa, con su relación tab/tabpanel.
//
// Contrato de Superficie: el panel activo es `material-campo/territorial/<sección>/<pestaña>`
// (intrinsic) y es el único dueño del scroll (`.rec-tab-panel`, No Scroll Jail).

import type { ChipDeEntradaProps } from "../campanas/ChipDeEntrada";
import type { ChromeStatusChip } from "../../../components/ModuleCommandBar";
import { CabeceraDeMaterial } from "../CabeceraDeMaterial";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { CampanaMaterial } from "../../../api/materialCampanas";
import { apiMaterialTerritorialAsignacion, apiMaterialTerritorialEstadoDeclarado, type AsignacionTerritorial } from "../../../api/materialTerritorial";
import { AdaptiveSplitView } from "../../../components/AdaptiveSplitView";
import { BarraDeCampana } from "../campanas/BarraDeCampana";
import { ContextTabRail, type ContextTabRailItem } from "../../../components/ContextTabRail";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PageFrame } from "../../../components/PageFrame";
import { SeccionesDeCampana } from "../campanas/SeccionesDeCampana";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import { searchDeCampanas } from "../campanas/direccionDeCampanas";
import { CatalogoTerritorial, type PestanaDeCatalogo } from "./CatalogoTerritorial";
import { EntregaTerritorial } from "./EntregaTerritorial";
import { CodigosDeLaCampana } from "./TablaDeCodigos";
import { CredencialesYCarta } from "./CredencialesYCarta";
import { EsperaDeImpresos, olvidarSiCambiaElEnvio } from "./VistaImpresa";
import { HojaDeConteoPorZona } from "./HojaDeConteoPorZona";
import { MaterialDeUnaUmp } from "./MaterialDeUnaUmp";
import { PESTANAS_TERRITORIALES, SECCIONES_TERRITORIALES, ajustarAlEnvio, entradasDelRail, pestanasDeLaSeccion, resolverSeccionTerritorial, type SeccionTerritorial } from "./navegacionTerritorial";
import { fechaDelEnvio } from "./modeloUnidades";
import { resumenDelEnvio } from "./modeloCuotas";
import { PaquetesTerritoriales } from "./PaquetesTerritoriales";
import { ReemplazosPuntuales } from "./ReemplazosPuntuales";
import { PaquetesDeCuotas } from "./PaquetesDeCuotas";
import { recorridoTerritorial } from "./recorridoTerritorial";
import { revisarUnidades } from "./revisionUnidades";
import { UnidadesTerritoriales, VacioSinFuente } from "./UnidadesTerritoriales";
import { ZonasDeCuotas } from "./ZonasDeCuotas";
import { useCampanaTerritorial } from "./useCampanaTerritorial";
import "../styles/recopiladores-shell.css";
import "./territorial.css";
import { LoadingBlock } from "../../../components/States";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Eye } from "../../../vendor/lucide-react";
import { MuestraRuralDeCampana } from "./MuestraRuralDeCampana";
import "../styles/botonesPlanos.css";

const COPIA: Record<SeccionTerritorial, { title: string; lead: string }> = {
  preparacion: { title: "Preparación", lead: "La muestra que envió Hojas de ruta y las piezas que se imprimen: ficha de cada UMP, hoja de cada zona y el papel que campo llena." },
  revision: { title: "Revisión", lead: "El material que campo lleva, revisado antes de imprimir." },
  salida: { title: "Salida a campo", lead: "El paquete para imprimir y quién lleva cada UMP." },
  seguimiento: { title: "Seguimiento", lead: "Reemplazos puntuales para las titulares que fallaron en campo." },
  cierre: { title: "Cierre", lead: "Lo que recibe Monitoreo." },
};

/** La pestaña de Material que dibuja `CatalogoTerritorial`, con el nombre que usa por dentro. */
const PIEZA_DE_CATALOGO: Readonly<Record<string, PestanaDeCatalogo>> = {
  ficha: "fichas",
  zona: "zonas",
  ruteo: "ruteo",
  consolidados: "consolidados",
};

type Props = {
  campana: CampanaMaterial;
  /** Volver a la lista, nombre y menú de la campaña (migas de BarraDeCampana). */
  cabecera?: ReactNode;
};

/** Esperas en ms antes de cada reintento de la lectura de la asignación. */
const REINTENTOS_ASIGNACION = [1500, 3000, 6000] as const;

export function CampanaTerritorialShell({ campana, cabecera = null }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const direccion = useDireccion();
  const datos = useCampanaTerritorial(campana.id);
  const { unidades, ponerUnidades, sinFuente, hojas, carga, error, recargar } = datos;
  const envio = unidades?.kind ?? null;
  const { seccion, pestana } = ajustarAlEnvio(resolverSeccionTerritorial(direccion?.seccion, direccion?.pestana), envio);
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
  // Antes de que las vistas impresas pidan sus caras: tras un reenvío, las guardadas son de otra muestra.
  if (unidades) olvidarSiCambiaElEnvio(unidades.enviado_at);
  // La asignación sólo se pasa ya leída: mientras se lee o si falla, las maquetas dejan encuestador y supervisores en blanco.
  const asignacionLeida = lecturaAsignacion === "lista" ? asignacion : null;

  const hrefDe = useCallback((s: SeccionTerritorial, p: string, extra: { panel?: string; foco?: string } = {}) => (
    `${location.pathname}${searchDeCampanas(location.search, { modo: "territorial", campana: campana.id, seccion: s, pestana: p, ...extra })}`
  ), [campana.id, location.pathname, location.search]);

  const irAPestana = useCallback((p: string) => navigate(hrefDe(seccion, p)), [hrefDe, navigate, seccion]);

  // Con el envío leído, una pestaña de la otra variante (un enlace a Ficha por UMP en una muestra por cuotas)
  // se reescribe a su equivalente; nunca queda escrita en la URL.
  const panelDeLaUrl = direccion?.panel ?? undefined;
  const focoDeLaUrl = direccion?.foco ?? undefined;
  useEffect(() => {
    if (!envio || (direccion?.seccion === seccion && direccion?.pestana === pestana)) return;
    navigate(hrefDe(seccion, pestana, { panel: panelDeLaUrl, foco: focoDeLaUrl }), { replace: true });
  }, [direccion?.pestana, direccion?.seccion, envio, focoDeLaUrl, hrefDe, navigate, panelDeLaUrl, pestana, seccion]);

  const primeraDe = (s: SeccionTerritorial) => pestanasDeLaSeccion(s, envio)[0]?.id ?? PESTANAS_TERRITORIALES[s][0];
  // Al releer se conservan las pestañas del último envío; en la primera lectura van las comunes y la abierta.
  const ultimoEnvio = useRef<{ campana: string; envio: typeof envio }>({ campana: campana.id, envio });
  if (envio || ultimoEnvio.current.campana !== campana.id) ultimoEnvio.current = { campana: campana.id, envio };
  const envioDelRiel = envio ?? (carga === "cargando" ? ultimoEnvio.current.envio : null);
  const pestanas = pestanasDeLaSeccion(seccion, envioDelRiel)
    .filter((t) => envioDelRiel || carga !== "cargando" || !t.variantes || t.id === pestana);
  const conRail = pestanas.length > 0;
  // Las hojas que se imprimen por UMP van en una sola entrada del rail y se eligen en su cabecera.
  const entradas = entradasDelRail(pestanas);
  const entrada = entradas.find((e) => e.pestanas.includes(pestana));
  const claveDelRail = entrada?.key ?? pestana;
  const hermanas = entrada && entrada.pestanas.length > 1 ? pestanas.filter((t) => entrada.pestanas.includes(t.id)) : [];
  const rail: readonly ContextTabRailItem<string>[] = entradas.map((e) => ({ key: e.key, label: e.label, icon: e.icon }));
  const copia = COPIA[seccion];
  const cargando = carga === "cargando";

  // Origen y entrega de la campaña: van en la cabecera de la primera pestaña de cada sección (09-12).
  const origenDeCampana: ChipDeEntradaProps | null = unidades ? {
            origen: "hojas",
            dato: enviadaEl ?? undefined,
            aviso: unidades.stale,
            detalle: unidades.stale
              ? "Hojas de ruta rehízo la selección aleatoria: reenvía la muestra antes de imprimir o asignar"
              : unidades.kind === "cuotas" && unidades.declarado
                ? resumenDelEnvio(unidades)
              : unidades.kind === "cuotas"
                ? `${unidades.n_zonas.toLocaleString("es-PE")} zonas y ${unidades.n_entrevistas.toLocaleString("es-PE")} entrevistas`
                : `${unidades.n_titulares.toLocaleString("es-PE")} titulares y ${unidades.n_reemplazos.toLocaleString("es-PE")} reemplazos`,
          } : cargando
            // Mientras se lee la muestra no se sabe si hay envío: un "sin envío" de aviso sería falso.
            ? { origen: "hojas", detalle: "Leyendo la muestra enviada", dato: "leyendo" }
            : { origen: "hojas", aviso: true, detalle: "Hojas de ruta todavía no envía la muestra", dato: "sin envío" };
  const entregaDeCampana: ChromeStatusChip[] = unidades && recorrido.total && lecturaAsignacion === "fallo" ? [{
            id: "territorial-entrega",
            label: "Asignación sin leer",
            tone: "warn",
            detail: "No se pudo leer la asignación de encuestadores; Actualizar la vuelve a pedir",
          }] : unidades && recorrido.total && lecturaAsignacion === "lista" ? [{
            id: "territorial-entrega",
            label: `${unidades.kind === "cuotas" ? (unidades.fichas.length ? "Fichas asignadas" : "Zonas cubiertas") : "Asignadas"} ${recorrido.asignadas.toLocaleString("es-PE")} de ${recorrido.total.toLocaleString("es-PE")}`,
            tone: unidades.stale ? "danger" : recorrido.sinAsignar ? "warn" : "success",
            detail: "Lo que Monitoreo lee de esta campaña: la asignación de encuestadores, en Control › Equipo",
          }] : [];

  const panel = (
    <section
      key={seccion}
      id={conRail ? `rec-terr-panel-${claveDelRail}` : undefined}
      className="rec-tab-panel rec-terr"
      role={conRail ? "tabpanel" : undefined}
      aria-labelledby={conRail ? `rec-terr-tab-${claveDelRail}` : undefined}
      aria-busy={cargando}
      data-qa-geometry-group={`material-campo/territorial/${seccion}/${pestana}`}
      data-qa-geometry-contract="intrinsic"
    >
      <CabeceraDeMaterial modo="territorial" seccion={seccion} pestana={pestana} variante={unidades?.kind ?? null} primera={pestana === primeraDe(seccion)} origen={origenDeCampana} entrega={entregaDeCampana}
        control={hermanas.length ? (
          <GlidingRadioGroup value={pestana} options={hermanas} getOptionValue={(t) => t.id} onValueChange={irAPestana} className="rec-terr-opciones" aria-label="Hoja de campo">
            {(t) => <span>{t.label}</span>}
          </GlidingRadioGroup>
        ) : undefined}
      />
      <EsperaDeImpresos.Provider value={lecturaAsignacion === "leyendo"}>
      {cargando && !hojas ? (
        <LoadingBlock label="Leyendo la muestra enviada" />
      ) : null}
      {!cargando && pestana === "zonas" && unidades?.kind === "cuotas" ? (
        <ZonasDeCuotas
          campaignId={campana.id}
          unidades={unidades}
          foco={direccion?.foco ?? null}
          onFoco={(foco) => navigate(hrefDe("preparacion", "zonas", { foco }), { replace: true })}
          asignacion={asignacion}
        />
      ) : null}
      {!cargando && pestana === "manzanas" ? (
        <UnidadesTerritoriales
          campaignId={campana.id}
          unidades={unidades}
          onUnidades={ponerUnidades}
          sinFuente={sinFuente}
          foco={direccion?.foco ?? null}
          hrefDeFoco={(foco) => hrefDe("preparacion", "manzanas", { foco })}
          hrefDeHoja={(foco) => hrefDe("preparacion", "manzanas", { foco, panel: "hoja" })}
          hrefDeReemplazo={(foco) => hrefDe("seguimiento", "reemplazos", { foco })}
          hrefSinFoco={hrefDe("preparacion", "manzanas")}
          supuestos={supuestos}
          encuestadorDe={lecturaAsignacion === "lista" ? encuestadorDe : null}
          lecturaEncuestador={lecturaAsignacion}
          estadoDeCampo={estadoDeCampo}
        />
      ) : null}
      {!cargando && (pestana === "manzanas" || pestana === "zonas") && unidades?.muestra_rural.length ? <MuestraRuralDeCampana distritos={unidades.muestra_rural} /> : null}
      {!cargando && PIEZA_DE_CATALOGO[pestana] ? (
        <CatalogoTerritorial pestana={PIEZA_DE_CATALOGO[pestana]} campaignId={campana.id} unidades={unidades} hojas={hojas} asignacion={asignacionLeida} />
      ) : null}
      {/* Etapa 10: la hoja de conteo de la zona elegida, con la dimensión que va en columnas y sus PDF. */}
      {!cargando && pestana === "conteo" && !unidades ? (
        <div className="rec-terr-seccion" data-qa-geometry-capacity="owned"><VacioSinFuente mensaje={null} /></div>
      ) : null}
      {!cargando && pestana === "conteo" && unidades?.kind === "cuotas" ? (
        <div className="rec-terr-seccion">
          <HojaDeConteoPorZona campaignId={campana.id} unidades={unidades} asignacion={asignacionLeida} />
        </div>
      ) : null}
      {/* Etapa 10: todos los códigos con Tipo y "Se usa", y los resultados propios. */}
      {!cargando && pestana === "codigos" ? (
        <div className="rec-terr-seccion">
          <CodigosDeLaCampana campaignId={campana.id} />
        </div>
      ) : null}
      {/* Tanda 2 (09-12): las credenciales del equipo y la carta de presentación, como salen impresas. */}
      {!cargando && pestana === "credenciales" ? (
        <div className="rec-terr-seccion">
          <CredencialesYCarta campaignId={campana.id} asignacion={asignacionLeida} />
        </div>
      ) : null}
      {!cargando && seccion === "revision" && !unidades ? (
        <div className="rec-terr-seccion" data-qa-geometry-capacity="owned"><VacioSinFuente mensaje={null} /></div>
      ) : null}
      {!cargando && seccion === "revision" && unidades?.kind === "cuotas" ? (
        <PaquetesDeCuotas campaignId={campana.id} unidades={unidades} hrefZonas={hrefDe("preparacion", "zonas")} hrefHoja={hrefDe("preparacion", "conteo")} asignacion={asignacionLeida} />
      ) : null}
      {/* Etapa 9: el juego de una UMP en miniatura (ficha, ruteo y consolidados), con sus PDF. */}
      {!cargando && seccion === "revision" && unidades && unidades.kind !== "cuotas" ? (
        <div className="rec-terr-seccion">
          {unidades.units.length ? (
            <MaterialDeUnaUmp campaignId={campana.id} unidades={unidades} asignacion={asignacionLeida} hrefPaquetes={hrefDe("salida", "paquetes")} />
          ) : (
            <EstadoVacio icono={<Eye size={18} />} titulo="La muestra enviada no trae UMP" descripcion="Vuelve a enviarla desde Hojas de ruta." />
          )}
        </div>
      ) : null}
      {!cargando && pestana === "paquetes" ? (
        <PaquetesTerritoriales campaignId={campana.id} unidades={unidades} hojas={hojas} onRecargar={recargar} hrefPlan={hrefDe("salida", "plan")} />
      ) : null}
      {/* Sin `cargando`: releer la muestra tras entregar o quitar un reemplazo no desmonta el resultado a la vista. */}
      {pestana === "reemplazos" && (unidades || !cargando) ? (
        <ReemplazosPuntuales campaignId={campana.id} unidades={unidades} hojas={hojas} onRecargar={recargar} focoInicial={direccion?.foco ?? null} estadoDeCampo={estadoDeCampo} hrefPlan={hrefDe("salida", "plan")} />
      ) : null}
      {!cargando && (pestana === "plan" || pestana === "traspaso") ? (
        <EntregaTerritorial unidades={unidades} vista={pestana} estadoDeCampo={estadoDeCampo} hrefDeUmp={(foco) => hrefDe("preparacion", envio === "cuotas" ? "zonas" : "manzanas", { foco })} />
      ) : null}
      </EsperaDeImpresos.Provider>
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
        <BarraDeCampana
          tipo="territorial"
          etapa={seccion}
          cabecera={cabecera}
          secciones={(
            <SeccionesDeCampana
              modulo="material-campo"
              ariaLabel="Secciones de la campaña territorial"
              seccionActiva={seccion}
              className="rec-section-selector"
              items={SECCIONES_TERRITORIALES.filter((s) => pestanasDeLaSeccion(s.id as SeccionTerritorial, envio).length > 0).map((s) => {
                const id = s.id as SeccionTerritorial;
                // Salida a campo sólo cuenta lo que falta asignar con la asignación ya leída: antes salía "225" en
                // amarillo mientras llegaba, con las 225 asignadas (demo nacional, 17/11/2026).
                const pendientes = id === "preparacion" ? recorrido.porRevisar : id === "salida" && lecturaAsignacion === "lista" ? recorrido.sinAsignar : 0;
                return { id, label: s.label, href: hrefDe(id, primeraDe(id)), pendientes };
              })}
            />
          )}
          onActualizar={() => { void recargar(); }}
          actualizando={cargando}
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
                showLabels
                ariaLabel={`Pestañas de ${copia.title}`}
                activeKey={claveDelRail}
                items={rail}
                panelId={(key) => `rec-terr-panel-${key}`}
                tabId={(key) => `rec-terr-tab-${key}`}
                onChange={(key) => irAPestana(entradas.find((e) => e.key === key)?.pestanas[0] ?? key)}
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
