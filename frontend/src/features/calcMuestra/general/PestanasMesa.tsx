import { useEffect, useRef, type ReactNode } from "react";
import { Check } from "lucide-react";

import { ContextTabRail, type ContextTabRailEstado } from "../../../components/ContextTabRail";
import { Panel } from "../../../components/Panel";
import { TabHeading, type TabHeadingEstado } from "../../../components/TabHeading";
import {
  idPanelMesa,
  idTabMesa,
  pasosDeSeccion,
  type EstadoPestana,
  type PestanaMesa,
} from "./modeloPestanas";
import { useEntradaPorCambio } from "./useEntradaPorCambio";
import "./mesa.css";
import "./movimiento.css";
import "./mesaFranja.css";

const ESTADO_RAIL: Record<Exclude<EstadoPestana, null>, { estado: ContextTabRailEstado; label?: string }> = {
  listo: { estado: "listo" },
  parcial: { estado: "parcial" },
  atencion: { estado: "parcial", label: "Requiere atención" },
};

/**
 * Pestañas de una sección de Muestra general o Barridos por grupo, en una sola
 * mesa como la maqueta: el rail (`ContextTabRail`, tabs reales con roving
 * tabindex) cubre la mesa entera a la izquierda; a la derecha, la cabecera de
 * la pestaña (`TabHeading`), lo que manda sobre la sección (`encima`: en
 * Barridos, el listado de envío y el selector de actor), el indicador de pasos
 * y el cuerpo. El panel es un `tabpanel` nombrado por su tab y declara su
 * grupo de geometría (C1) y su readiness.
 *
 * El estado de cada pestaña llega hecho (`estados`, de `estadoDePestana`): sale
 * de que la superficie tenga su contenido. Antes decía "Listo" en todas (C5).
 */
export function PestanasMesa({
  grupo,
  seccion,
  tituloSeccion,
  pestanas,
  activa,
  onElegir,
  listo,
  estados = {},
  encima = null,
  children,
}: {
  /** Prefijo del grupo de geometría: `general` o `acreditacion`. */
  grupo: "general" | "acreditacion";
  seccion: string;
  tituloSeccion: string;
  pestanas: readonly PestanaMesa[];
  activa: string;
  onElegir: (id: string) => void;
  listo: boolean;
  estados?: Readonly<Record<string, EstadoPestana>>;
  encima?: ReactNode;
  children: ReactNode;
}) {
  const meta = pestanas.find((p) => p.id === activa) ?? pestanas[0];
  const panelRef = useRef<HTMLDivElement>(null);
  const anterior = useRef(activa);
  // Cambiar de pestaña abre la nueva desde arriba: el dueño de scroll es
  // `.cmv2-main` y, sin esto, conservaba el desplazamiento de la anterior.
  useEffect(() => {
    if (anterior.current === activa) return;
    anterior.current = activa;
    const main = panelRef.current?.closest(".cmv2-main");
    if (main && main.scrollTop > 0) main.scrollTop = 0;
  }, [activa]);
  // El cuerpo entra al montar y en cada cambio de pestaña (o de sección), sin
  // re-montarse: sus hijos conservan su estado (E16 · M2).
  const entrada = useEntradaPorCambio(`${seccion}/${meta?.id ?? activa}`);
  if (!meta) return <>{children}</>;
  const estado = estados[meta.id] ?? null;
  const pasos = pasosDeSeccion(pestanas, meta.id, estados);
  return (
    <div className="cmg-pestanas" data-seccion={seccion}>
      <ContextTabRail
        ariaLabel={`Pestañas de ${tituloSeccion}`}
        activeKey={meta.id}
        items={pestanas.map((p) => {
          const e = estados[p.id];
          return {
            key: p.id,
            label: p.label,
            description: p.detail,
            icon: p.icon,
            ...(e ? { estado: ESTADO_RAIL[e].estado, estadoLabel: ESTADO_RAIL[e].label } : {}),
          };
        })}
        panelId={idPanelMesa(seccion)}
        tabId={(key) => idTabMesa(seccion, key)}
        onChange={onElegir}
        className="cmg-pestanas-rail"
      />
      <div
        ref={panelRef}
        id={idPanelMesa(seccion)}
        className="cmg-pestana-panel"
        role="tabpanel"
        aria-labelledby={idTabMesa(seccion, meta.id)}
        data-pestana={meta.id}
        data-audit-ready={listo ? "true" : "false"}
      >
        {/* La cabecera de la pestaña queda FUERA del grupo medido, como en
            aulas: dentro, su padding contaba como capacidad ociosa (2.36 px
            sobre 2 de tolerancia en las 18 pestañas; QA E15). */}
        <TabHeading
          eyebrow={tituloSeccion}
          pestanaN={pestanas.indexOf(meta) + 1}
          pestanaDe={pestanas.length}
          titulo={meta.label}
          icono={meta.icon}
          estado={(estado ?? undefined) as TabHeadingEstado | undefined}
          detalle={meta.detail}
        />
        <div className="cmg-pestana-interior">
          {encima}
          {pasos.length > 1 && <PasosDeSeccion titulo={tituloSeccion} pasos={pasos} />}
          <div
            className="cmg-pestana-cuerpo"
            data-qa-geometry-group={`calc-muestra/${grupo}-pestana-${meta.id}`}
            data-qa-geometry-contract="intrinsic"
            data-entrada={entrada}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Indicador de pasos de la sección (3.5, 4.12): dónde está la pestaña dentro
 * de su sección y cuáles ya tienen su contenido. No navega: elegir pestaña es
 * del rail, y una segunda navegación de la misma dimensión la duplicaría.
 */
function PasosDeSeccion({ titulo, pasos }: { titulo: string; pasos: ReturnType<typeof pasosDeSeccion> }) {
  return (
    <Panel noPadding className="cmg-pasos-marco">
    <ol
      className="cmg-pasos"
      aria-label={`Pasos de ${titulo}`}
      data-qa-geometry-group="calc-muestra/pasos-de-seccion"
      data-qa-geometry-contract="equal"
    >
      {pasos.map((p) => (
        <li
          key={p.id}
          className="cmg-paso"
          data-actual={p.actual || undefined}
          data-hecho={p.hecho || undefined}
          aria-current={p.actual ? "step" : undefined}
          data-qa-geometry-member
        >
          <span className="cmg-paso-numero" aria-hidden="true">
            {p.hecho ? <Check size={12} strokeWidth={3} /> : p.n}
          </span>
          <span className="cmg-paso-rotulo">{p.rotulo}</span>
          {p.hecho && <span className="pulso-sr-only">, hecho</span>}
        </li>
      ))}
    </ol>
    </Panel>
  );
}
