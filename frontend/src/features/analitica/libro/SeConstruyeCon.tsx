// "Se construye con" (prototipo, Analítica › Entrega): de qué depende el
// entregable y dónde se cambia cada cosa. Solo lo que la app sabe hoy: la versión
// de la base, los casos que cuentan, las variables incluidas en Variables y las
// listas con orden propio. Cada dependencia es una línea con su enlace a la
// pestaña donde se decide; la versión de la base no repite aquí su selector
// (Datos listos, Original y Codificada, Plantilla), que vive en Variables (H25).

import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { useSession } from "../../../lib/SessionContext";
import { conNivel } from "../../../lib/navegacion/direccion";
import { Workflow } from "../../../vendor/lucide-react";

export type Dependencia = {
  clave: string;
  titulo: string;
  detalle: ReactNode;
  /** La pestaña de Analítica donde se cambia. */
  pestana?: string;
};

/** La clave de la dependencia "Versión de la base". */
export const CLAVE_DE_VERSION = "base";

/** La versión que se analiza, con el nombre de su fase. */
export function versionDeLaBase(analiticaFuente: string | null | undefined): "Codificada" | "Cargada" {
  return analiticaFuente?.startsWith("adaptados") ? "Codificada" : "Cargada";
}

/** "Versión de la base" en una línea, con el enlace a Variables, donde se elige. */
export function dependenciaDeVersion(analiticaFuente: string | null | undefined): Dependencia {
  return { clave: CLAVE_DE_VERSION, titulo: "Versión de la base", detalle: versionDeLaBase(analiticaFuente), pestana: "datos" };
}

/**
 * Las dependencias tal como se dibujan: la de la versión siempre en una línea,
 * aunque quien llama pase el selector del módulo como detalle.
 */
export function dependenciasEnUnaLinea(dependencias: readonly Dependencia[], analiticaFuente: string | null | undefined): Dependencia[] {
  return dependencias.map((d) => (d.clave === CLAVE_DE_VERSION ? dependenciaDeVersion(analiticaFuente) : d));
}

/** La misma dirección con otra pestaña de Analítica, sin el foco ni el panel de esta. */
function aPestana(search: string, pestana: string): string {
  return conNivel(conNivel(conNivel(search, "pestana", pestana), "foco", null), "panel", null);
}

export function SeConstruyeCon({ dependencias }: { dependencias: readonly Dependencia[] }) {
  const location = useLocation();
  const { state } = useSession();
  const lineas = dependenciasEnUnaLinea(dependencias, state?.analitica_fuente);
  return (
    <PanelDeMesa zona="dependencias" titulo="Se construye con" icono={<Workflow size={16} aria-hidden="true" />}>
      <ul className="libro-deps">
        {lineas.map((d) => (
          <li key={d.clave}>
            <span className="libro-deps-punto" aria-hidden="true" />
            <div>
              <b>{d.titulo}</b>
              {typeof d.detalle === "string" ? <span>{d.detalle}</span> : <div className="libro-deps-control">{d.detalle}</div>}
            </div>
            {d.pestana ? (
              <Link className="libro-deps-ir" to={{ pathname: location.pathname, search: aPestana(location.search, d.pestana) }} aria-label={`Abrir ${d.titulo}`}>
                Abrir
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </PanelDeMesa>
  );
}
