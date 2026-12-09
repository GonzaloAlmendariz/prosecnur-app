import { forwardRef, useCallback, useEffect, useRef, useState, type AnimationEvent, type CSSProperties } from "react";
import { accionVisible } from "./siguienteAccion";
import { useImportEnCurso } from "./importEnCurso";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { ArrowRight, ArrowUpRight, ChartColumn, Minus, MoreHorizontal, TriangleAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { homeModuleVars, type ProsecnurModuleMeta } from "../../lib/modules";
import {
  cambiarTipoDeTransicion,
  conTransicionDeVista,
  nombrarParaTransicion,
} from "../../app/transicionDeVista";
import { cifraRepiteInsignia, type ModuleCardView, type ModuleCardViz } from "./moduleCardModel";
import { CifraQueCuenta } from "../../components/CifraQueCuenta";
import { cifraPrincipal, claveDeCifra, partirFraccion } from "./cifraPrincipal";
import { cifraCambio, registrarCifra, type EntradaDelHome } from "./entradaDelHome";
import { useSalidaDeTarjeta } from "./useSalidaDeTarjeta";
import {
  MISSION_CONTROL_MENU_ITEMS,
  transitionMissionControlMenu,
  type MissionControlMenuAction,
  type MissionControlMenuEvent,
  type MissionControlMenuState,
} from "./missionControlMenu";

/** Un ícono por acción del menú "...". */
const ICONO_DE_ACCION: Record<MissionControlMenuAction, typeof ArrowUpRight> = {
  open: ArrowUpRight,
  "view-progress": ChartColumn,
  remove: Minus,
};

function IconoDeAccion({ accion }: { accion: MissionControlMenuAction }) {
  const Icono = ICONO_DE_ACCION[accion];
  return <Icono className="home-mc-menu-icono" size={14} aria-hidden="true" />;
}

export type {
  ModuleCardFact,
  ModuleCardView,
  ModuleCardViz,
  ModuleProgressStep,
  ModuleStatusState,
} from "./moduleCardModel";

function PhaseView({
  done,
  total,
  labels,
  sub,
  clave,
}: {
  done: number;
  total: number;
  labels: string[];
  sub: string;
  /** Nombre de la cifra en la sesión (`claveDeCifra`): cuenta desde 0 una sola vez. */
  clave?: string;
}) {
  return (
    <span className="home-mc-viz is-phases">
      <span className="home-mc-phasebar">
        <span className="home-mc-phase-track">
          {Array.from({ length: total }).map((_, index) => (
            <span
              key={index}
              className={`home-mc-phase${index < done ? " is-done" : ""}${index === done ? " is-next" : ""}`}
              title={labels[index]}
            />
          ))}
        </span>
        <span className="home-mc-phase-labels">
          {labels.map((label, index) => (
            <span key={label} className={index < done ? "is-done" : ""}>
              {label}
            </span>
          ))}
        </span>
      </span>
      <span className="home-mc-stat">
        <strong><CifraQueCuenta valor={done} alMontar="cuenta" clave={clave} />/{total}</strong>
        <span className="home-mc-stat-label">fases</span>
      </span>
      <span className="home-mc-stat-sub">{sub}</span>
    </span>
  );
}

function ProgressView({
  viz,
  sub,
  clave,
}: {
  viz: Extract<ModuleCardViz, { kind: "progress" }>;
  sub: string;
  clave?: string;
}) {
  const percent = viz.total > 0
    ? Math.min(100, Math.max(0, (viz.current / viz.total) * 100))
    : 0;
  const fraccion = partirFraccion(viz.display);
  return (
    <span className="home-mc-viz is-progress">
      <span className="home-mc-stat-sub">{sub}</span>
      <span className="home-mc-progress-row">
        <span
          className="home-mc-progress-track"
          role="progressbar"
          aria-label={viz.label}
          aria-valuemin={0}
          aria-valuemax={viz.total}
          aria-valuenow={Math.min(viz.current, viz.total)}
        >
          {/* El avance va como escala (--avance, de 0 a 1), no como ancho: crece y cambia sin mover el layout. */}
          <span className="home-mc-progress-fill" style={{ ["--avance" as string]: percent / 100 } as CSSProperties} />
        </span>
        <span className="home-mc-progress-copy">
          {fraccion ? (
            <strong><CifraQueCuenta valor={fraccion.hechas} alMontar="cuenta" clave={clave} />{fraccion.resto}</strong>
          ) : (
            <CifraQueCuenta as="strong" valor={viz.display} alMontar="cuenta" clave={clave} />
          )}
          <span>{viz.label}</span>
        </span>
      </span>
      {viz.steps && (
        <span
          className="home-mc-progress-steps"
          aria-hidden="true"
          data-qa-geometry-group="home-mc-progress-steps"
          data-qa-geometry-contract="intrinsic"
        >
          {viz.steps.map((step) => (
            <span key={step.label} className={`is-${step.state}`}>{step.label}</span>
          ))}
        </span>
      )}
    </span>
  );
}

function StatView({
  value,
  label,
  sub,
  activityFirst,
  clave,
}: {
  value: string;
  label: string;
  sub: string;
  activityFirst: boolean;
  clave?: string;
}) {
  const isWord = /[a-zá-úñ]/i.test(value);
  // Una sola lectura primaria: la cifra manda y la frase de estado es su
  // subtítulo. Antes competían dos bloques del mismo peso, precedidos por un
  // eyebrow "Ahora" que solo gastaba alto (regla 12 del sistema: nada de
  // títulos interiores cuando el contexto ya nombra el bloque).
  // `activityFirst` invierte el orden cuando la cifra no dice nada útil
  // ("Sin cálculo"), pero mantiene la misma estructura.
  return (
    <span className={`home-mc-viz${activityFirst ? " is-activity" : ""}`}>
      <span className={`home-mc-stat${isWord ? " is-text" : ""}`}>
        {/* Un valor sin cifra ("Sin diseño") se pinta tal cual: la cifra que cuenta solo mueve números. */}
        <CifraQueCuenta as="strong" valor={value} alMontar="cuenta" clave={clave} />
        <span className="home-mc-stat-label">{label}</span>
      </span>
      {sub && <span className="home-mc-stat-sub">{sub}</span>}
    </span>
  );
}

export const ModuleStatusCard = forwardRef<
  HTMLDivElement,
  {
    module: ProsecnurModuleMeta;
    view: ModuleCardView;
    index: number;
    onRequestRemove: (slug: string) => void;
    /** Identidad del proyecto (`identidadDelProyecto`): nombra las cifras de la tarjeta en la sesión. */
    proyecto?: string;
    /** Cómo entra el Home: la pulsación de cifra cambiada solo ocurre al volver. */
    entrada?: EntradaDelHome;
    /** Recién agregada con el Home a la vista: entra aunque el Home no se esté presentando. */
    nueva?: boolean;
  }
>(function ModuleStatusCard({ module, view, index, onRequestRemove, proyecto, entrada, nueva = false }, ref) {
  const navigate = useNavigate();
  const Icon = module.icon;
  const cardTitle = module.cardTitle ?? module.shortLabel;
  const kebabRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [menuState, setMenuState] = useState<MissionControlMenuState>({ kind: "closed" });
  const [showProgress, setShowProgress] = useState(false);
  // L31b: el import de plataforma que corre en Carga se ve en la tarjeta de Procesamiento.
  const importando = useImportEnCurso();
  const enCurso = module.slug === "procesamiento" ? importando : null;
  // H2/H4: la cifra principal cuenta con nombre propio en la sesión y, al volver, la tarjeta cuya cifra cambió da
  // una pulsación. La consulta es pura (se puede repetir en el render); el registro va en el efecto.
  const principal = cifraPrincipal(view);
  const claveCifra = proyecto !== undefined && principal ? claveDeCifra(proyecto, module.slug, principal.campo) : undefined;
  const [pulsa, setPulsa] = useState(
    () => entrada === "vuelta" && claveCifra !== undefined && principal !== null && cifraCambio(claveCifra, principal.texto),
  );
  const textoPrincipal = principal?.texto;
  // Mientras pulsa no se registra: si la tarjeta se vuelve a montar (cambia de fila al medir la rejilla), la
  // pulsación sigue pendiente y vuelve a empezar en lugar de perderse.
  useEffect(() => {
    if (!pulsa && claveCifra !== undefined && textoPrincipal !== undefined) registrarCifra(claveCifra, textoPrincipal);
  }, [claveCifra, textoPrincipal, pulsa]);
  // H6: recién agregada entra con su gesto mientras dure; quitada, sale antes de avisar al padre.
  const [entrando, setEntrando] = useState(nueva);
  // Si el módulo vuelve a la lista (tiene trabajo), la tarjeta entra de nuevo en lugar de reaparecer de golpe.
  const salida = useSalidaDeTarjeta(() => onRequestRemove(module.slug), () => setEntrando(true));
  function alTerminarAnimacion(evento: AnimationEvent<HTMLDivElement>) {
    if (evento.target !== evento.currentTarget) return;
    if (evento.animationName === "home-mc-pulso") setPulsa(false);
    else if (evento.animationName === "home-mc-in") setEntrando(false);
    else salida.alTerminarAnimacion(evento);
  }
  // La raíz de la tarjeta: al abrir el módulo, su caja se abre hasta ser la página.
  const tarjetaRef = useRef<HTMLDivElement | null>(null);
  const unirRef = useCallback(
    (nodo: HTMLDivElement | null) => {
      tarjetaRef.current = nodo;
      if (typeof ref === "function") ref(nodo);
      else if (ref) ref.current = nodo;
    },
    [ref],
  );

  function abrirModulo() {
    conTransicionDeVista("abre-modulo", () => navigate(view.action.route), {
      // Estado viejo: solo la tarjeta lleva el nombre. La superficie del Home la
      // contiene, así que no puede llevarlo a la vez.
      antes: () => nombrarParaTransicion(tarjetaRef.current, "pulso-modulo"),
      // Estado nuevo: la superficie del módulo recibe el nombre (regla CSS bajo "-fin").
      despues: () => cambiarTipoDeTransicion("abre-modulo-fin"),
    });
  }

  function applyMenuEvent(event: MissionControlMenuEvent) {
    const transition = transitionMissionControlMenu(menuState, event);
    setMenuState(transition.state);
    if (transition.command?.type === "open") {
      abrirModulo();
    } else if (transition.command?.type === "view-progress") {
      setShowProgress(true);
    } else if (transition.command?.type === "remove") {
      salida.iniciar();
    }
  }

  return (
    <div
      ref={unirRef}
      className={`home-mc-card is-${view.state}`}
      data-tarjeta-modulo={module.slug}
      data-nueva={entrando ? "" : undefined}
      data-pulsa={pulsa ? "" : undefined}
      data-saliendo={salida.saliendo ? "" : undefined}
      onAnimationEnd={alTerminarAnimacion}
      style={{ ...homeModuleVars(module), ["--i" as string]: index } as CSSProperties}
      title={view.summary || undefined}
    >
      <button
        type="button"
        className="home-mc-enter"
        onClick={abrirModulo}
        aria-label={`${view.action.label}: ${module.title}`}
      >
        <span className="home-mc-head">
          <span className="home-mc-head-id">
            <span className="home-mc-badge" aria-hidden="true"><Icon size={17} /></span>
            <span className="home-mc-head-text">
              <strong>{cardTitle}</strong>
              {/* Solo se muestra lo excepcional: una alerta o un módulo sin empezar. "Al día" y "En curso"
                  repetidos en cada tarjeta no dicen nada. M1: la insignia va en la segunda línea, en el sitio de
                  la descripción, para no quitarle ancho al nombre del módulo. */}
              {view.alert || view.state === "pending" ? (
                <span className="home-mc-signals">
                  {view.alert ? (
                    <span className="home-mc-alert" title={`${view.statusLabel}: ${view.alert}`}>
                      <TriangleAlert size={11} strokeWidth={2.6} aria-hidden="true" />
                      {view.alert}
                    </span>
                  ) : (
                    <span className="home-mc-status is-pending">{view.statusLabel}</span>
                  )}
                </span>
              ) : (
                <span className="home-mc-tagline">{view.tagline ?? module.tagline}</span>
              )}
            </span>
          </span>
        </span>

        {view.viz.kind === "phases" && (
          <PhaseView
            done={view.viz.done}
            total={view.viz.total}
            labels={view.viz.labels}
            sub={view.sub}
            clave={claveCifra}
          />
        )}
        {view.viz.kind === "progress" && <ProgressView viz={view.viz} sub={view.sub} clave={claveCifra} />}
        {/* "No aplica" ya lo dice la insignia: el cuerpo deja sólo la causa. */}
        {cifraRepiteInsignia(view) ? (
          <span className="home-mc-viz is-activity">
            <span className="home-mc-stat-sub">{view.sub}</span>
          </span>
        ) : view.viz.kind === "stat" && (
          <StatView
            value={view.viz.value}
            label={view.viz.label}
            sub={view.sub}
            activityFirst={view.emphasis === "activity"}
            clave={claveCifra}
          />
        )}

        {/* Línea de metadatos, no tres mini-stats. Los facts de módulos
            distintos no son comparables entre sí (nadie compara "universo" de
            Monitoreo con "catálogos" de Formularios), así que alinearlos en
            columnas con cifras grandes era ruido: es material de contexto y va
            como pie discreto, al estilo del pie de Finder. El CTA se fue
            porque la tarjeta entera ya es el botón. */}
        {/* El renglón se reserva aunque no haya acción: así todas las tarjetas
            miden lo mismo (contrato `equal` del grupo). */}
        <span
          className={`home-mc-siguiente${enCurso ? " is-importando" : ""}`}
          aria-hidden={enCurso || accionVisible(view.action) ? undefined : true}
        >
          {enCurso ? (
            <>
              <span className="home-mc-import-barra" aria-hidden="true">
                <span style={{ transform: `scaleX(${(enCurso.percent ?? 0) / 100})` }} />
              </span>
              {/* El avance va primero: el nombre de la encuesta suele ser largo y es lo que se trunca. */}
              <span className="home-mc-import-texto" title={`Importando ${enCurso.etiqueta}`}>
                {[
                  `Importando: ${enCurso.fase}`,
                  enCurso.percent != null ? `${enCurso.percent} %` : null,
                  enCurso.otros > 0 ? `${enCurso.otros} más` : null,
                  enCurso.etiqueta,
                ].filter(Boolean).join(", ")}
              </span>
            </>
          ) : accionVisible(view.action) && (
            <>
              <ArrowRight size={12} aria-hidden="true" />
              {accionVisible(view.action)}
            </>
          )}
        </span>

        {view.facts.length > 0 && (
          <span className="home-mc-foot" aria-label={`Datos de ${cardTitle}`}>
            {view.facts.slice(0, 4).map((fact, index) => (
              <span className="home-mc-fact" key={fact.label}>
                {index > 0 && <span className="home-mc-fact-dot" aria-hidden="true" />}
                <strong>{fact.value}</strong>
                <span>{fact.label}</span>
              </span>
            ))}
          </span>
        )}
      </button>

      <Popover.Root
        open={menuState.kind === "menu"}
        onOpenChange={(open) => {
          if (open) {
            setShowProgress(false);
            setMenuState(
              transitionMissionControlMenu(menuState, {
                type: "open",
                slug: module.slug,
              }).state,
            );
          } else if (menuState.kind === "menu") {
            setMenuState(transitionMissionControlMenu(menuState, { type: "escape" }).state);
          }
        }}
      >
        <Popover.Trigger asChild>
          <button
            ref={kebabRef}
            type="button"
            className="home-mc-kebab"
            aria-label={`Opciones de ${cardTitle}`}
            title="Opciones"
          >
            <MoreHorizontal size={16} aria-hidden="true" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          {/* Se abre hacia el costado, fuera de su tarjeta, para no tapar la cifra; si no hay sitio, Radix lo
              voltea al otro lado. */}
          <Popover.Content
            className="home-mc-menu-popover"
            side="right"
            align="start"
            sideOffset={8}
            collisionPadding={12}
          >
            <div className="home-mc-menu-actions" role="menu" aria-label={`Opciones de ${cardTitle}`}>
              {MISSION_CONTROL_MENU_ITEMS.map((item) => (
                <button
                  type="button"
                  role="menuitem"
                  className={item.section === "destructive" ? "is-destructive" : undefined}
                  aria-expanded={item.action === "view-progress" ? showProgress : undefined}
                  onClick={() => applyMenuEvent({ type: "select", action: item.action })}
                  key={item.action}
                >
                  <IconoDeAccion accion={item.action} />
                  {item.label}
                </button>
              ))}
            </div>
            {showProgress && (
              <div className="home-mc-menu-progress" aria-live="polite">
                <span>Avance</span>
                <strong>{view.sub}</strong>
                <small>{view.statusLabel}</small>
                {view.facts.length > 0 && (
                  <dl>
                    {view.facts.slice(0, 4).map((fact) => (
                      <div key={fact.label}>
                        <dt>{fact.label}</dt>
                        <dd>{fact.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      <Dialog.Root
        open={menuState.kind === "confirm-remove"}
        onOpenChange={(open) => {
          if (!open && menuState.kind === "confirm-remove") {
            setMenuState(transitionMissionControlMenu(menuState, { type: "escape" }).state);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="home-confirm-backdrop" />
          <Dialog.Content
            className="home-confirm"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              cancelRef.current?.focus();
            }}
            onCloseAutoFocus={(event) => {
              if (!kebabRef.current?.isConnected) return;
              event.preventDefault();
              kebabRef.current.focus();
            }}
          >
            <Dialog.Title asChild>
              <strong>¿Quitar {cardTitle} del proyecto?</strong>
            </Dialog.Title>
            <Dialog.Description asChild>
              <p>
                El módulo dejará de aparecer en este proyecto. Puedes volver a agregarlo cuando
                quieras; su información no se borra.
              </p>
            </Dialog.Description>
            <div className="home-confirm-actions">
              <Dialog.Close asChild>
                <button ref={cancelRef} type="button" className="pulso-button pulso-button--secondary pulso-button--md">
                  Cancelar
                </button>
              </Dialog.Close>
              <button
                type="button"
                className="home-confirm-remove"
                onClick={() => applyMenuEvent({ type: "confirm-remove" })}
              >
                Quitar del proyecto
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
});
