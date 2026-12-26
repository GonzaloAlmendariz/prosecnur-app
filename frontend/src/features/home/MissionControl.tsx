import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PROSECNUR_PRIMARY_ACTIVE_MODULES } from "../../lib/modules";
import type { ProjectOverview } from "../../api/client";
import { ModuleStatusCard } from "./ModuleStatusCard";
import { ModulosQueNoAplican, PendientesDelEstudio } from "./PendientesDelEstudio";
import { noAplica } from "./modeloPendientes";
import { HomeHero } from "./HomeHero";
import { buildModuleCardView, type ProcState } from "./moduleCardModel";
import type { DisposicionRejilla } from "./disposicionRejilla";
import { consultarEntrada, identidadDelProyecto, registrarEntrada, type EntradaDelHome } from "./entradaDelHome";
import "./home-movimiento.css";

export type { ProcState } from "./moduleCardModel";

/** Los módulos del proyecto que el Home muestra como tarjeta, en el orden del manifiesto. */
export function modulosDelHome(addedSlugs: string[]) {
  return PROSECNUR_PRIMARY_ACTIVE_MODULES.filter((module) => addedSlugs.includes(module.slug));
}

export function vistasDelHome(addedSlugs: string[], overview: ProjectOverview, proc: ProcState) {
  return modulosDelHome(addedSlugs).map((module) => ({ module, view: buildModuleCardView(module, overview, proc) }));
}

/** Cuántas tarjetas se reparten en filas: un módulo que no aplica va en una línea. */
export function tarjetasDelHome(addedSlugs: string[], overview: ProjectOverview | null, proc: ProcState): number {
  return overview ? vistasDelHome(addedSlugs, overview, proc).filter(({ view }) => !noAplica(view)).length : 0;
}

export function MissionControl({
  overview,
  proc,
  addedSlugs,
  onRemoveModule,
  nombreOficial,
  disposicion,
}: {
  /** El nombre de la Ficha (`undefined` mientras se lee, `""` si no está declarado). */
  nombreOficial?: string;
  overview: ProjectOverview;
  proc: ProcState;
  addedSlugs: string[];
  onRemoveModule: (slug: string) => void;
  /** Reparto en filas, medido por el Home (`useDisposicionRejilla`). */
  disposicion: DisposicionRejilla;
}) {
  const modulos = vistasDelHome(addedSlugs, overview, proc);
  const cards = modulos.filter(({ view }) => !noAplica(view));

  // H1: la primera vez que se monta el Home de este proyecto en la sesión, la pantalla se presenta; al volver, no.
  // Un módulo que no estaba en la lista anterior (agregado con el Home a la vista) entra con su gesto (H6). Se
  // compara por módulo y no por montaje: una tarjeta que cambia de fila se vuelve a montar sin ser nueva.
  const proyecto = identidadDelProyecto(overview.project);
  const [montaje, setMontaje] = useState<{ proyecto: string; entrada: EntradaDelHome }>(() => ({
    proyecto,
    entrada: consultarEntrada(proyecto),
  }));
  let entrada = montaje.entrada;
  if (montaje.proyecto !== proyecto) {
    entrada = consultarEntrada(proyecto);
    setMontaje({ proyecto, entrada });
  }
  useEffect(() => {
    registrarEntrada(proyecto);
  }, [proyecto]);
  const modulosPrevios = useRef<Set<string> | null>(null);
  const previos = modulosPrevios.current ?? new Set(addedSlugs);

  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevRects = useRef<Map<string, DOMRect>>(new Map());
  const addedKey = addedSlugs.join(",");

  useLayoutEffect(() => {
    const nextRects = new Map<string, DOMRect>();
    cardRefs.current.forEach((element, slug) => {
      nextRects.set(slug, element.getBoundingClientRect());
    });
    const reduce =
      typeof window !== "undefined" &&
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (!reduce) {
      cardRefs.current.forEach((element, slug) => {
        const previous = prevRects.current.get(slug);
        const next = nextRects.get(slug);
        if (!previous || !next) return;
        const dx = previous.left - next.left;
        const dy = previous.top - next.top;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        element.style.transform = `translate(${dx}px, ${dy}px)`;
        element.style.transition = "none";
        requestAnimationFrame(() => {
          element.style.transform = "";
          element.style.transition = "transform var(--motion-dur-slow) var(--motion-ease-drawer)";
          const clear = () => {
            element.style.transition = "";
            element.removeEventListener("transitionend", clear);
          };
          element.addEventListener("transitionend", clear);
        });
      });
    }
    prevRects.current = nextRects;
    modulosPrevios.current = new Set(addedKey ? addedKey.split(",") : []);
  }, [addedKey]);

  // Las filas se reparten entre las tarjetas en orden; la última puede llevar menos y repartir todo el ancho.
  const filas: Array<typeof cards> = [];
  let desde = 0;
  for (const enFila of disposicion.filas) {
    filas.push(cards.slice(desde, desde + enFila));
    desde += enFila;
  }
  if (desde < cards.length) filas.push(cards.slice(desde));
  const columnas = disposicion.columnas;
  let indice = 0;

  return (
    <section
      className="home-mission"
      aria-label="Estado del proyecto"
      data-audit-ready="home"
      data-entrada={entrada}
      style={{ ["--home-filas" as string]: Math.max(1, filas.length) }}
    >
      {/* 5 nov 2026: la cabecera del estudio (nombre, meta y "desde tu última apertura") en la fila que antes
          ocupaba sólo la franja. El chip del topbar dice qué ARCHIVO está abierto; la cabecera, qué ESTUDIO. */}
      <HomeHero overview={overview} nombreOficial={nombreOficial} />
      <PendientesDelEstudio modulos={modulos} overview={overview} proyecto={proyecto} />

      {/* M1, 18 nov 2026: cada fila es su propio grupo `equal` (sus tarjetas comparten alto y ancho) y las filas
          forman otro grupo `equal` entre sí. Una última fila con menos tarjetas reparte todo el ancho: se declara
          aparte porque sus tarjetas son más anchas que las de arriba. */}
      <div
        className="home-mission-grid"
        data-qa-geometry-group="home-module-filas"
        data-qa-geometry-contract="equal"
        data-filas={filas.length}
        data-density={cards.length <= 3 ? "spacious" : cards.length <= 6 ? "balanced" : "dense"}
      >
        {filas.map((fila, numero) => {
          const repartida = fila.length !== columnas;
          return (
            <div
              key={numero}
              className={`home-mission-fila${repartida ? " is-repartida" : ""}`}
              data-qa-geometry-group={repartida ? "home-module-cards-ultima" : "home-module-cards"}
              data-qa-geometry-contract="equal"
              style={{ ["--home-fila-cols" as string]: fila.length }}
            >
              {fila.map(({ module, view }) => {
                const index = indice;
                indice += 1;
                return (
                  <ModuleStatusCard
                    key={module.slug}
                    ref={(element) => {
                      if (element) cardRefs.current.set(module.slug, element);
                      else cardRefs.current.delete(module.slug);
                    }}
                    module={module}
                    view={view}
                    index={index}
                    onRequestRemove={onRemoveModule}
                    proyecto={proyecto}
                    entrada={entrada}
                    nueva={entrada === "vuelta" && !previos.has(module.slug)}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
      <ModulosQueNoAplican modulos={modulos.filter(({ view }) => noAplica(view))} onQuitar={onRemoveModule} />
    </section>
  );
}
