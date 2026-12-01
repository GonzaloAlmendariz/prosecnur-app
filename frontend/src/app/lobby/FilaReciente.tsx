import { useMemo, type CSSProperties } from "react";
import { ChevronRight, FileText, X } from "lucide-react";
import { fondoDeProyecto } from "../../lib/coloresDeProyecto";
import { IsotipoTrenza } from "../marca/IsotipoTrenza";
import type { BootManifestPeekItem } from "../../api/bootClient";
import { formatRelativeDate } from "../../components/RecentProjectCard";
import { projectModuleLights } from "./lucesDeModulos";
import { nombreDeArchivo } from "./lecturaProyecto";

/**
 * Un proyecto reciente en el lobby (versión 2 del prototipo aprobado): recuadro con ícono, el nombre del proyecto
 * (project_name del manifest o el del archivo), el archivo en monoespaciada, la fecha y la cápsula con los módulos
 * que tienen datos. El tipo de estudio no viaja en el manifest, así que no se escribe.
 */
export function FilaReciente({
  path,
  nombreGuardado,
  nombreVigente,
  openedAt,
  peek,
  color,
  abierto,
  desactivada,
  editando,
  onAbrir,
  onQuitar,
}: {
  path: string;
  nombreGuardado: string;
  /** El nombre del proyecto si está abierto (el declarado en la Ficha); manda sobre el del manifest. */
  nombreVigente?: string | null;
  openedAt?: string | null;
  peek?: BootManifestPeekItem;
  /** Clave del color del proyecto; sin ella (archivo ilegible) va el ícono de archivo. */
  color?: string | null;
  abierto: boolean;
  desactivada: boolean;
  editando: boolean;
  onAbrir: () => void;
  onQuitar: () => void;
}) {
  const titulo = nombreVigente?.trim() || peek?.project_name?.trim() || nombreGuardado || nombreDeArchivo(path).replace(/\.pulso$/i, "");
  const archivo = nombreDeArchivo(path);
  const fecha = useMemo(() => formatRelativeDate(openedAt), [openedAt]);
  const luces = useMemo(() => projectModuleLights(peek), [peek]);

  const cuerpo = (
    <>
      {color || peek?.readable ? (
        <span className="lobby-r-tile is-iso" aria-hidden="true"><IsotipoTrenza fondo={fondoDeProyecto(color)} size={40} /></span>
      ) : (
        <span className="lobby-r-tile" aria-hidden="true"><FileText size={18} strokeWidth={1.8} /></span>
      )}
      <span className="lobby-r-txt">
        <b>
          <span>{titulo}</span>
          {abierto ? <span className="lobby-abierto-chip">Abierto</span> : null}
        </b>
        <span className="lobby-r-sub">
          <span className="lobby-r-archivo">{archivo}</span>
        </span>
      </span>
      <span className="lobby-r-der">
        {fecha ? <time dateTime={openedAt ?? undefined}>{fecha}</time> : null}
        {luces.length ? (
          <span className="lobby-luces" role="img" aria-label={`Módulos con datos: ${luces.map((l) => l.label).join(", ")}`}>
            {luces.map((luz) => (
              <span key={luz.slug} style={{ "--t": luz.accent } as CSSProperties} title={luz.label}>
                <luz.Icon size={13} strokeWidth={2} aria-hidden="true" />
              </span>
            ))}
          </span>
        ) : null}
      </span>
    </>
  );

  if (editando) {
    return (
      <div className="lobby-reciente-fila is-editando" role="listitem" title={path} data-qa-geometry-member="lobby-recientes">
        {cuerpo}
        <button
          type="button"
          className="lobby-icono-btn lobby-r-quitar"
          onClick={onQuitar}
          aria-label={`Quitar ${titulo} de recientes`}
          title="Quitar de recientes"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div role="listitem" className="lobby-reciente-item" data-qa-geometry-member="lobby-recientes">
      <button type="button" className="lobby-reciente" onClick={onAbrir} disabled={desactivada} title={path}>
        {cuerpo}
        <span className="lobby-r-ir" aria-hidden="true"><ChevronRight size={16} /></span>
      </button>
    </div>
  );
}
