// Colores pendientes (G14, antes P8): si algún gráfico que pinta cada respuesta con su color tiene respuestas sin color,
// se dice cuáles; la exportación sigue y esas respuestas salen con los colores de la paleta. "Completar todo" lo arregla en un clic (reutiliza los colores que ya se
// usan y, si no hay, la marca); "Ver" lleva a la lámina. Deshacer lo revierte en un paso.

import { useLocation, useNavigate } from "react-router-dom";
import { PulsoButton } from "../../../components/PulsoButton";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConNivel } from "../../../lib/navegacion/useDireccion";
import { useSession } from "../../../lib/SessionContext";
import { useGraficosReportScope } from "../reportScope";
import { usePlanStore } from "../store";
import { coloresPendientes, conColoresCompletados, laminasConColoresPendientes, type ColorPendiente } from "./coloresPendientes";
import { usePaletasRespuestas } from "./usePaletasRespuestas";
import "./coloresPendientes.css";
import { MOTIVO_COLORES_PENDIENTES } from "../exportarInformeRegla";

export function useColoresPendientes(): { pendientes: ColorPendiente[]; completar: () => void } {
  const slides = usePlanStore((s) => s.plan.slides);
  const paletas = usePlanStore((s) => s.paletas);
  const setPaletas = usePlanStore((s) => s.setPaletas);
  const scope = useGraficosReportScope(useLocation().search);
  const baseActiva = useSession().state?.active_base;
  const { listas, filas } = usePaletasRespuestas();
  const pendientes = listas ? coloresPendientes(slides, filas, baseActiva, scope) : [];
  return { pendientes, completar: () => { if (listas) setPaletas(conColoresCompletados(pendientes, listas, paletas)); } };
}

const MAX_VISIBLES = 4;
/** Lo citan los botones deshabilitados del menú "Exportar" (`aria-describedby`). */
export const ID_COLORES_PENDIENTES = "graficos-colores-pendientes";

/** `compacto` (menú "Exportar"): sólo la cuenta, el efecto y el arreglo; la lista por gráfico está en Salida. */
export function ColoresPendientesAviso({ pendientes, onCompletar, onVer, compacto = false }: { pendientes: readonly ColorPendiente[]; onCompletar: () => void; onVer?: () => void; compacto?: boolean }) {
  const navigate = useNavigate();
  const loc = useLocation();
  if (!pendientes.length) return null;
  const laminas = laminasConColoresPendientes(pendientes);
  const ver = (slideId: string) => {
    onVer?.();
    navigate({ pathname: loc.pathname, search: conNivel(searchConNivel(loc.search, "pestana", "laminas"), "foco", slideId) });
  };
  return (
    <div className="pulso-cp" id={ID_COLORES_PENDIENTES} role="status">
      <div className="pulso-cp-cabecera">
        <strong>Faltan colores en {laminas === 1 ? "1 lámina" : `${laminas} láminas`}</strong>
        <span>{MOTIVO_COLORES_PENDIENTES.charAt(0).toUpperCase() + MOTIVO_COLORES_PENDIENTES.slice(1)}.</span>
      </div>
      {!compacto && <ul className="pulso-cp-lista">
        {pendientes.slice(0, MAX_VISIBLES).map((p) => (
          <li key={`${p.slideId}:${p.slot}:${p.fila.id}`}>
            <span className="pulso-cp-barra" aria-hidden="true">
              {p.fila.opciones.map((o) => <span key={o} className={p.fila.colores[o] ? undefined : "is-vacio"} style={p.fila.colores[o] ? { background: p.fila.colores[o] } : undefined} />)}
            </span>
            <span className="pulso-cp-texto">
              <span>Lámina {p.numero}: {p.pregunta}</span>
              <small>{p.fila.faltan === 1 ? "Falta 1 color" : `Faltan ${p.fila.faltan} colores`} en "{p.fila.nombre}"</small>
            </span>
            <button type="button" className="pulso-cp-ver" onClick={() => ver(p.slideId)}>Ver</button>
          </li>
        ))}
      </ul>}
      {/* La lista cuenta gráficos (una lámina puede tener varios); el encabezado, láminas. */}
      {!compacto && pendientes.length > MAX_VISIBLES ? <p className="pulso-cp-mas">y {pendientes.length - MAX_VISIBLES === 1 ? "1 gráfico más" : `${pendientes.length - MAX_VISIBLES} gráficos más`}</p> : null}
      <PulsoButton variant={compacto ? "secondary" : "primary"} size="sm" onClick={onCompletar}>Completar todos los colores</PulsoButton>
    </div>
  );
}
