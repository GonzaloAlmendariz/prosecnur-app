import { Fragment } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Mail, Pencil } from "lucide-react";

import { EstadoVacio } from "../../../../../components/EstadoVacio";

import { ROTULO_DEL_CANAL, type Canal } from "./canalesDelPublicoModelo";
import { ICONO_DEL_CANAL } from "./iconoDelCanal";
import "./canalesDelPublico.css";

/**
 * Dónde se cambian los canales de un público (ADR 0161 §3): en Material de campo, sobre la lista de campañas,
 * con el público en foco.
 */
export function hrefCanalesEnMaterial(id: string): string {
  const params = new URLSearchParams({ panel: "canales-publicos" });
  if (id.trim()) params.set("foco", id.trim());
  return `/material-campo?${params.toString()}`;
}

/**
 * Los canales de un público, por ronda (ADR 0125 §5), en solo lectura. Se declaran en Material de campo, que abre
 * una campaña por cada ronda; Monitoreo los lee para saber qué fuentes esperar (decisión de Gonzalo, 10-12).
 * `compacto` es la versión de una celda de tabla: solo los íconos con su número de ronda.
 */
export function CanalesDelPublico({ publico, id, canales, compacto = false }: {
  publico: string;
  /** El id del público en el elenco: la dirección de Material lo pone en foco. */
  id: string;
  canales: Canal[];
  compacto?: boolean;
}) {
  const nombre = publico || "este público";
  const enlace = (
    <Link className="mon-acr-canales-cambiar" to={hrefCanalesEnMaterial(id)} aria-label={compacto ? `Cambiar los canales de ${nombre} en Material de campo` : undefined}>
      <Pencil size={12} aria-hidden="true" /> {compacto ? "Cambiar" : "Cambiar en Material de campo"}
    </Link>
  );
  return (
    <div className={`mon-acr-canales${compacto ? " is-compacto" : ""}`} role="group" aria-label={`Canales de ${nombre}, por ronda`}>
      {canales.length ? (
        <ol className="mon-acr-canales-rondas">
          {canales.map((c, i) => {
            const Icono = ICONO_DEL_CANAL[c.canal];
            return (
              <Fragment key={c.ronda}>
                {i > 0 && !compacto ? <li className="mon-acr-canales-flecha" aria-hidden="true"><ChevronRight size={12} /></li> : null}
                <li className={`mon-acr-canales-ronda is-${c.canal}`} title={`Ronda ${c.ronda}: ${ROTULO_DEL_CANAL[c.canal]}`}>
                  <span className="mon-acr-canales-icono"><Icono size={13} aria-hidden="true" /></span>
                  {compacto
                    ? <span className="mon-acr-canales-numero" aria-label={`Ronda ${c.ronda}, ${ROTULO_DEL_CANAL[c.canal]}`}>{c.ronda}</span>
                    : <span><span className="mon-acr-canales-numero">Ronda {c.ronda}</span> {ROTULO_DEL_CANAL[c.canal]}</span>}
                </li>
              </Fragment>
            );
          })}
        </ol>
      ) : (
        compacto
          ? <span className="mon-acr-canales-nota">Solo correo</span>
          : <EstadoVacio icono={<Mail size={16} />} titulo="Sin canales declarados" descripcion="Material abre solo correo." />
      )}
      {enlace}
    </div>
  );
}
