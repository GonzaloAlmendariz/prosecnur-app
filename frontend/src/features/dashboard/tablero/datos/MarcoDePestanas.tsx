/**
 * Marco de las pestañas de Datos y de Publicación: el riel de íconos a la izquierda (`ContextTabRail`, ADR 0042),
 * igual que Formularios, Material de campo, Monitoreo y Procesamiento, y a la derecha la pestaña abierta con su
 * cabecera (`TabHeading` de sección) y su contenido. El marco ocupa el alto del cuerpo y desplaza su panel, no la
 * página (`scrollOwner="panels"` en `TableroModulo`).
 *
 * Las pestañas son reales (tablist y tabpanel) y viven en la dirección (`pestana=`): el riel solo pide la pestaña.
 */

import type { ReactNode } from "react";

import { AdaptiveSplitView } from "../../../../components/AdaptiveSplitView";
import { ContextTabRail, type ContextTabRailItem } from "../../../../components/ContextTabRail";
import { TabHeading, type TabHeadingChip } from "../../../../components/TabHeading";
import type { LucideIcon } from "../../../../vendor/lucide-react";
import "./marco.css";

export type PestanaDelMarco<K extends string> = { id: K; label: string; icon: LucideIcon; badge?: string };

export type MarcoDePestanasProps<K extends string> = {
  /** `datos` o `publicacion`: prefijo de los ids y del grupo geométrico. */
  seccion: string;
  /** Nombre de la sección, antetítulo de la cabecera ("Datos"). */
  titulo: string;
  pestanas: readonly PestanaDelMarco<K>[];
  activa: K;
  onPestana: (id: K) => void;
  /** Control que manda sobre toda la sección (la base que se configura). */
  control?: ReactNode;
  chips?: readonly TabHeadingChip[];
  /** Lo que va fuera del panel (un diálogo). */
  fuera?: ReactNode;
  children: ReactNode;
};

export function idDelPanel(seccion: string): string {
  return `tablero-${seccion}-panel`;
}

export function idDePestana(seccion: string, id: string): string {
  return `tablero-${seccion}-${id}`;
}

export function MarcoDePestanas<K extends string>({ seccion, titulo, pestanas, activa, onPestana, control, chips, fuera, children }: MarcoDePestanasProps<K>) {
  const actual = pestanas.find((p) => p.id === activa) ?? pestanas[0];
  const items: ContextTabRailItem<K>[] = pestanas.map((p) => ({ key: p.id, label: p.label, icon: p.icon, ...(p.badge ? { badge: p.badge } : {}) }));
  return (
    <>
      <AdaptiveSplitView
        ariaLabel={titulo}
        railLabel={`Pestañas de ${titulo}`}
        className="tablero-marco-rail pulso-context-tab-layout"
        rail={(
          <ContextTabRail
            ariaLabel={`Pestañas de ${titulo}`}
            activeKey={actual.id}
            items={items}
            panelId={idDelPanel(seccion)}
            tabId={(k) => idDePestana(seccion, k)}
            onChange={onPestana}
          />
        )}
      >
        <section
          id={idDelPanel(seccion)}
          role="tabpanel"
          aria-labelledby={idDePestana(seccion, actual.id)}
          className="tablero-marco-panel"
          data-pestana={actual.id}
        >
          <TabHeading variante="seccion" eyebrow={titulo} titulo={actual.label} icono={actual.icon} control={control} chips={chips} />
          {/* Una pestaña nueva monta su cuerpo de nuevo: entra con un fundido corto y empieza desde arriba, no en el
              desplazamiento que tenía la anterior. */}
          <div
            key={actual.id}
            data-entra="aparece"
            className="tablero-marco-cuerpo tablero-datos-cuerpo"
            data-qa-geometry-group={`tablero/${seccion}/${actual.id}`}
            data-qa-geometry-contract="intrinsic"
          >
            {children}
          </div>
        </section>
      </AdaptiveSplitView>
      {fuera}
    </>
  );
}
