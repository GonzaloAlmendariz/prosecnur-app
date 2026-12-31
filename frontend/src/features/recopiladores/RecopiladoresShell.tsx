import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ChipDeEntradaProps } from "./campanas/ChipDeEntrada";
import { mensajeDeError } from "../../components/errorPresentation";
import type { ChromeStatusChip } from "../../components/ModuleCommandBar";
import { CabeceraDeMaterial } from "./CabeceraDeMaterial";
import { useLocation, useNavigate } from "react-router-dom";

import { apiRecopiladoresState, type CollectionArtifactReceipt, type CollectionStatePayload } from "../../api/recopiladores";
import { AdaptiveSplitView } from "../../components/AdaptiveSplitView";
import { ContextTabRail, type ContextTabRailItem } from "../../components/ContextTabRail";
import { PageFrame } from "../../components/PageFrame";
import { SeccionesDeCampana } from "./campanas/SeccionesDeCampana";
import { PROSECNUR_MODULES } from "../../lib/modules";
import { AccessSection } from "./AccessSection";
import { CatalogoTipos } from "./catalogo/CatalogoTipos";
import { DeliverySection } from "./DeliverySection";
import { PlantillasDelEquipo } from "./PlantillasDelEquipo";
import { EditorDeMaterial } from "./editor/EditorDeMaterial";
import { MaterialsSection } from "./MaterialsSection";
import { OrigenSection } from "./OrigenSection";
import { PlanSection } from "./PlanSection";
import { FichasDelLote } from "./aulas/FichasDelLote";
import {
  PESTANAS_POR_SECCION,
  esDireccionCanonica,
  resolverDireccion,
  type RecopiladoresPestana,
  type RecopiladoresSeccion,
} from "./navegacion";
import { deploymentStatusLabel } from "./providerRules";
import { BarraDeCampana } from "./campanas/BarraDeCampana";
import { origenDelPlan } from "./vacioSinPlan";
import { AulasFueraDeSeguimiento } from "./aulas/AulasFueraDeSeguimiento";
import { TIPO_DE_UNIDAD } from "./tipoDeUnidad";
import { useProjectModules } from "../project/ProjectModulesContext";
import "./styles/recopiladores-shell.css";
import { LoadingBlock } from "../../components/States";
import { unidadesConAcceso } from "./aulas/coberturaDeAccesos";
import "./styles/botonesPlanos.css";

const MODULE = PROSECNUR_MODULES.find((item) => item.slug === "material-campo")!;
/** El juego de secciones del modo aulas (ADR 0111 §3): la campaña de aulas abierta. */
const SECCIONES_AULAS = MODULE.modos?.find((modo) => modo.id === "aulas")?.sections ?? [];

/**
 * Qué hace cada sección, en el idioma de quien la usa.
 *
 * Los cuatro subtítulos hablaban en lenguaje de implementación —«inspecciona un
 * target existente y prepara accesos sin crear recursos remotos», «renderiza con
 * el compilador autoritativo del backend», «cierra el deployment con un recibo
 * idempotente»—. Quien prepara una salida a campo no sabe qué es un recibo
 * idempotente, y el módulo entero se lee como si no fuera para él.
 *
 * Las garantías técnicas que decían no se pierden, se dicen en castellano: que
 * Accesos no toca nada en la plataforma, y que la entrega se puede repetir sin
 * duplicar lo entregado.
 *
 * El referente es Cálculo de cursos-horario, cuyos subtítulos son «Cuotas y
 * cursos-horario necesarios» o «nombre, cliente y alcance»: el dominio, no la
 * arquitectura. Ver `docs/qa/roles-del-operativo-de-aulas-2026-08-22.md`.
 */
export { TIPO_DE_UNIDAD } from "./tipoDeUnidad";

const SECTION_COPY: Record<RecopiladoresSeccion, { title: string; lead: string }> = {
  preparacion: {
    title: "Preparación",
    lead: "Las aulas que entran a campo, el enlace por el que responde cada aula, que se prepara sin tocar nada en la plataforma, y la ficha que se imprime y se lleva al aula.",
  },
  revision: {
    title: "Revisión",
    lead: "Las fichas de todas las unidades, revisadas antes de imprimir.",
  },
  salida: {
    title: "Salida a campo",
    lead: "Las fichas agrupadas para el reparto en campo y las plantillas del equipo.",
  },
  seguimiento: {
    title: "Seguimiento",
    lead: "Las aulas que se agregan a mano cuando la campaña ya está en campo.",
  },
  cierre: {
    title: "Cierre",
    // R6 del mapa de responsabilidades (2 nov 2026): qué se entrega, de dónde salen las metas y quién sigue.
    lead: "Entrega el registro que campo llena al inicio (aulas, accesos y fichas) y deja constancia de qué se entregó. Repetirla no duplica nada. Las metas salen de Cálculo de muestra y el seguimiento lo hace Monitoreo.",
  },
};

function searchFor(
  current: string,
  section: RecopiladoresSeccion,
  tab: RecopiladoresPestana,
) {
  const params = new URLSearchParams(current);
  params.set("seccion", section);
  params.set("pestana", tab);
  return `?${params.toString()}`;
}

type Props = {
  /**
   * La cabecera de la campaña abierta —volver a la lista, su nombre y su
   * menú—. Vive en la zona de contexto de la barra, antes de las cifras.
   */
  cabecera?: ReactNode;
};

/** La campaña de aulas abierta: sus cinco secciones (ADR 0155 §1, ADR 0111 §3). */
export function RecopiladoresShell({ cabecera = null }: Props = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { overview, addedSlugs } = useProjectModules();
  // De dónde sale la lista de unidades: el destino del vacío de Unidades.
  const origen = useMemo(
    () => origenDelPlan({ modoDelCalculo: overview?.facts.calc.mode, macroFamilia: overview?.facts.calc.macro_familia, modulos: addedSlugs }),
    [overview?.facts.calc.mode, overview?.facts.calc.macro_familia, addedSlugs],
  );
  const irA = useCallback((to: string) => navigate(to), [navigate]);
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const direction = resolverDireccion(params.get("seccion"), params.get("pestana"), params.get("panel"));
  const [payload, setPayload] = useState<CollectionStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  // Una sección puede seguir cargando lo suyo cuando el shell ya tiene el plan.
  // `auditReady` prometía que la vista era juzgable y no lo era: el QA visual de
  // Materiales llevaba midiendo su esqueleto de carga —124 px de vacío y el
  // texto «Leyendo plantilla semántica…»— en cada corrida.
  const [seccionCargando, setSeccionCargando] = useState(false);
  const [error, setError] = useState("");
  const [latestArtifact, setLatestArtifact] = useState<CollectionArtifactReceipt | null>(null);
  const [sinCambios, setSinCambios] = useState(false);

  // Vara V3: el motor ya declara `noop` cuando una mutación no cambió nada
  // —guardar un plan idéntico, preparar un deployment que ya estaba— y ese
  // campo llegaba tipado y normalizado hasta acá sin que nadie lo leyera.
  // Guardar y que no pase nada se veía igual que guardar.
  //
  // Va sólo en este embudo, que es por donde pasan las cuatro mutaciones. El
  // GET también devuelve `noop: true` —leer nunca cambia nada— así que leerlo
  // en la carga mostraría el aviso siempre.
  const aplicarMutacion = useCallback((next: CollectionStatePayload) => {
    setPayload(next);
    setSinCambios(next.noop === true);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    setSinCambios(false);
    try {
      setPayload(await apiRecopiladoresState());
    } catch (cause) {
      setError(mensajeDeError(cause, "No se pudo leer Material de campo."));
    } finally {
      setLoading(false);
    }
  }, []);

  // `refresh()` alterna `loading`, y `!loading` desmonta la sección activa
  // (abajo). Para un refresco que dispara la sección misma —terminó un
  // render de Materiales, no cambió de proyecto— desmontarla le borra su
  // propio estado (jobId, renderResult, instancias) a mitad de mostrar el
  // resultado. `refreshSilent` actualiza `payload` sin tocar `loading`.
  const refreshSilent = useCallback(async () => {
    try {
      setPayload(await apiRecopiladoresState());
    } catch (cause) {
      setError(mensajeDeError(cause, "No se pudo leer Material de campo."));
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    const onSession = () => {
      setPayload(null);
      setLatestArtifact(null);
      void refresh();
    };
    window.addEventListener("pulso:session-changed", onSession);
    return () => window.removeEventListener("pulso:session-changed", onSession);
  }, [refresh]);

  useEffect(() => {
    if (esDireccionCanonica(params.get("seccion"), params.get("pestana"), params.get("panel"))) return;
    navigate(
      `${location.pathname}${searchFor(location.search, direction.seccion, direction.pestana)}`,
      { replace: true },
    );
  }, [direction.pestana, direction.seccion, location.pathname, location.search, navigate, params]);

  const selectTab = (tab: RecopiladoresPestana) => {
    navigate(`${location.pathname}${searchFor(location.search, direction.seccion, tab)}`);
  };

  const activeMeta = SECCIONES_AULAS.find((section) => section.id === direction.seccion);
  const tabs = activeMeta?.tabs ?? [];
  const conRail = tabs.length > 0;
  const railItems: readonly ContextTabRailItem<RecopiladoresPestana>[] = tabs.map((tab) => ({
    key: tab.id as RecopiladoresPestana,
    label: tab.label,
    icon: tab.icon,
  }));
  const copy = SECTION_COPY[direction.seccion];
  const state = payload?.state ?? null;
  // «sin deployment» es la palabra del motor para «los accesos todavía no están
  // preparados». En la barra de un módulo que usa quien sale a campo, no dice
  // nada.
  // Mientras se lee el estado no se sabe si hay plan: "sin plan de recolección" sería falso (checklist 12-08, B4).
  const status = state?.deployment?.status
    ?? (state?.plan ? "accesos sin preparar" : loading ? "leyendo" : "sin lista de aulas");

  /**
   * Qué pasos del recorrido ya están dados.
   *
   * Las cuatro secciones **son** una secuencia —el plan entra, se preparan los
   * accesos, se generan los materiales y se entrega— y el selector las pintaba
   * como cuatro botones intercambiables. Quien abre el módulo a mitad de trabajo
   * no sabía qué falta para poder salir a campo.
   *
   * Es el patrón «estás aquí» de Cálculo de cursos-horario, cuyo recorrido marca
   * el paso en curso con un badge. Aquí basta con un punto: el selector es
   * navegación y no debe convertirse en un panel.
   */
  // Preparación está hecha cuando hay lista y cada aula de la base tiene acceso, con la misma comprobación que
  // la fila y Canales (M43). Un material renderizado deja su recibo: es la prueba de que existe algo que
  // llevar, no de que se haya elegido una plantilla (ADR 0108, E1). Seguimiento no se da por hecho: dura lo
  // que dura el campo.
  const accesosListos = (() => {
    const unidades = state?.plan?.units ?? [];
    const titulares = unidades.filter((u) => (u.role ?? "") === "titular");
    const base = titulares.length ? titulares : unidades;
    const con = unidadesConAcceso(state?.deployment);
    return base.length > 0 && base.every((u) => con.has(u.unit_id));
  })();
  const pasosHechos: Record<RecopiladoresSeccion, boolean> = {
    preparacion: Boolean(state?.plan?.units?.length) && accesosListos,
    revision: Boolean(state?.artifact_receipts?.length),
    salida: Boolean(state?.artifact_receipts?.length),
    seguimiento: false,
    cierre: Boolean(payload?.handoff ?? state?.deployment?.handoff),
  };
  // **El rail de secciones compartido, sin numeral.** Material de campo
  // dibujaba su propio `<ol>` de píldoras con número (1 Unidades, 2 Accesos…)
  // y estado «hecho / es lo siguiente», cuando el resto de los módulos ya usaba
  // `SectionPillbar` limpio: «ahora las secciones ya no vienen numeradas en
  // ningún módulo» (Gonzalo, 2026-10-16). El componente es navegación —cada
  // sección es un enlace con `aria-current="page"`— y su dirección es la
  // canónica de siempre (`?seccion=…&pestana=…`).
  //
  // De la señal de avance queda `done`, que el componente admite como marca no
  // numérica; «es lo siguiente» no tiene sitio en él y se retira.
  const sectionSelector = (
    <SeccionesDeCampana
      modulo="material-campo"
      ariaLabel="Secciones de Material de campo"
      seccionActiva={direction.seccion}
      className="rec-section-selector"
      items={SECCIONES_AULAS.map((section) => {
        const id = section.id as RecopiladoresSeccion;
        return {
          id,
          label: section.label,
          href: `${location.pathname}${searchFor(location.search, id, PESTANAS_POR_SECCION[id][0] as RecopiladoresPestana)}`,
          lista: pasosHechos[id],
        };
      })}
    />
  );

  // Origen y entrega de la campaña: van en la cabecera de la primera pestaña de cada sección (09-12).
  // El chip dice de dónde entra el plan (la selección aleatoria de Cálculo de muestra o el plan de Monitoreo)
  // y cuántos cursos-horario hay que visitar: titulares, no filas del plan con reemplazos y adicionales.
  const origenDeCampana: ChipDeEntradaProps | null = state?.plan ? {
            origen: state.plan.source_ref?.module === "monitoreo" ? "monitoreo" : "calculo",
            dato: `${(state.plan.units.filter((u) => (u.role ?? "") === "titular").length || state.plan.units.length).toLocaleString("es-PE")} ${state.plan.unit_type ? (TIPO_DE_UNIDAD[state.plan.unit_type] ?? state.plan.unit_type).toLocaleLowerCase("es-PE") : "unidades"}`,
            aviso: payload?.source_vigente?.desfasado === true,
            detalle: payload?.source_vigente?.desfasado
              ? "La selección cambió desde que se cargó la lista: revisa Origen de la lista"
              : "Cursos-horario titulares, cargados desde la selección",
          } : null;
  const entregaDeCampana: ChromeStatusChip[] = [{
            id: "deployment-status",
            label: status === "handed_off" ? "Entregada a Monitoreo" : deploymentStatusLabel(status),
            tone: status === "handed_off" ? "success" : status === "stale" ? "danger" : "neutral",
            detail: "Lo que Monitoreo lee de esta campaña: la entrega de aulas, en Insumos › Fuentes",
          }];

  const panel = (
    <section
      key={direction.seccion}
      id={tabs.length > 1 ? `rec-tab-panel-${direction.pestana}` : undefined}
      className="rec-tab-panel"
      role={tabs.length > 1 ? "tabpanel" : undefined}
      aria-labelledby={tabs.length > 1 ? `rec-tab-${direction.pestana}` : undefined}
      data-qa-geometry-group={`material-campo/aulas/${direction.seccion}/${direction.pestana}`}
      data-qa-geometry-contract="intrinsic"
    >
      {/* Cada pestaña abre con su cabecera, salvo el editor, que es lienzo a todo el alto (igual que el correo). */}
      {direction.pestana === "editor" ? null : (
        <CabeceraDeMaterial modo="aulas" seccion={direction.seccion} pestana={direction.pestana} origen={origenDeCampana} entrega={entregaDeCampana} />
      )}
      {loading && !state ? (
        <LoadingBlock label="Leyendo el estado del despliegue" />
      ) : null}
      {sinCambios ? (
        <div
          data-testid="recopiladores-sin-cambios"
          role="status"
          className="rec-sin-cambios"
          data-qa-geometry-capacity="owned"
        >
          No había nada que guardar: lo que enviaste es igual a lo que ya estaba.
        </div>
      ) : null}
      {!loading && direction.pestana === "fuente" && state?.plan ? (
        <OrigenSection payload={payload} onState={aplicarMutacion} onCargando={setSeccionCargando} />
      ) : null}
      {/* Una campaña nueva abre en Origen: sin lista no hay nada que comparar, y se ofrece cargarla ahí mismo. */}
      {!loading && (direction.pestana === "cursos" || (direction.pestana === "fuente" && !state?.plan)) ? (
        <PlanSection payload={payload} onState={aplicarMutacion} origen={origen} onIr={irA} onCargando={setSeccionCargando} />
      ) : null}
      {!loading && (direction.pestana === "canales" || direction.pestana === "vinculacion") ? (
        <AccessSection payload={payload} activeTab={direction.pestana} onState={aplicarMutacion} onIr={irA} onVerVinculacion={() => selectTab("vinculacion")} />
      ) : null}
      {!loading && direction.pestana === "tipos" ? (
        <CatalogoTipos
          payload={payload}
          onStateRefresh={refreshSilent}
          onCargando={setSeccionCargando}
          onIr={irA}
        />
      ) : null}
      {!loading && direction.pestana === "editor" ? (
        <EditorDeMaterial
          payload={payload}
          onStateRefresh={refreshSilent}
          onCargando={setSeccionCargando}
          onIr={irA}
        />
      ) : null}
      {/* Prototipo v42: la galería del lote con las miniaturas que dibuja el motor, paginada de 8 en 8. */}
      {!loading && direction.pestana === "fichas" ? (
        <FichasDelLote
          payload={payload}
          onIr={irA}
          onIrAPaquetes={() => navigate(`${location.pathname}${searchFor(location.search, "salida", "paquetes")}`)}
        />
      ) : null}
      {!loading && (direction.pestana === "paquetes" || direction.pestana === "pendientes") ? (
        <MaterialsSection
          key={direction.pestana}
          payload={payload}
          activeTab={direction.pestana}
          onStateRefresh={refreshSilent}
          onArtifact={setLatestArtifact}
          onCargando={setSeccionCargando}
          onIr={irA}
        />
      ) : null}
      {!loading && direction.pestana === "traspaso" ? (
        <DeliverySection payload={payload} latestArtifact={latestArtifact} onState={aplicarMutacion} onIr={irA} onIrAAccesos={() => navigate(`${location.pathname}${searchFor(location.search, "preparacion", "canales")}`)} />
      ) : null}
      {!loading && direction.pestana === "plantillas" ? <PlantillasDelEquipo /> : null}
      {!loading && direction.pestana === "fuera" ? <AulasFueraDeSeguimiento payload={payload} onState={aplicarMutacion} /> : null}
    </section>
  );

  return (
    <PageFrame
      title={copy.title}
      lead={copy.lead}
      layout="workbench"
      scrollOwner="panels"
      bodyMode="fill"
      headerMode="sr-only"
      resetScrollKey={`${direction.seccion}/${direction.pestana}`}
      auditReady={loading || seccionCargando ? false : `material-campo/aulas/${direction.seccion}/${direction.pestana}`}
      className="rec-page"
      chrome={(
        <BarraDeCampana
          tipo="aulas"
          etapa={direction.seccion}
          cabecera={cabecera}
          secciones={sectionSelector}
          onActualizar={() => { void refresh(); }}
          actualizando={loading}
          ariaLabel="Controles de Material de campo"
        />
      )}
      notices={error ? <div className="rec-notice is-error" role="alert">{error}</div> : null}
    >
      <div className={`rec-workbench${conRail ? " rec-workbench--rail" : ""}`}>
        {conRail ? (
          // **El rail de la casa, no píldoras propias.** Toda sección con dos o
          // más pestañas las lleva en el rail de íconos compartido, igual que
          // Carga, Gráficos y Cálculo de muestra. Una sección de una sola
          // pestaña no dibuja rail: un ítem no es una elección.
          <AdaptiveSplitView
            ariaLabel={`Mesa de ${copy.title}`}
            railLabel={`Pestañas de ${copy.title}`}
            className="rec-workbench-split pulso-context-tab-layout"
            rail={(
              <ContextTabRail
                showLabels
                ariaLabel={`Pestañas de ${copy.title}`}
                activeKey={direction.pestana}
                items={railItems}
                panelId={(key) => `rec-tab-panel-${key}`}
                tabId={(key) => `rec-tab-${key}`}
                onChange={selectTab}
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
