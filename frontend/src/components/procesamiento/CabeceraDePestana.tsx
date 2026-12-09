// La cabecera de una pestaña de Procesamiento como contenedor (ADR 0142, plan de
// fidelidad de Validación, V0; `tabHeading` del prototipo): la tesela con el
// ícono de la pestaña, el antetítulo del módulo, el título, el estado dicho en
// palabra al lado, la tira de cifras y las acciones al extremo derecho.
//
// Se monta sobre el TabHeading del kit, que pone la tesela, el antetítulo y el
// `h2`; el estado, las cifras y las acciones van en su control. La hoja
// reacomoda esas piezas en una rejilla (`display: contents` en la copia y en el
// control) para que el estado quede en la línea del título sin un segundo
// marcado de cabecera. El `h2` es solo el nombre de la pestaña: el estado va
// fuera, como en TabHeading.
//
// El marco no deriva de los datos (C2): mide lo mismo con cero, dos o cuatro
// cifras. Las que no caben se recogen a un menú (`CifrasDePestana`).

import { useLayoutEffect, useState, type ReactNode } from "react";

import { Panel } from "../Panel";
import { TabHeading, densidadPorAncho, type TabHeadingDensidad } from "../TabHeading";
import type { LucideIcon } from "../../vendor/lucide-react";
import { CifrasDePestana, type CifraDePestana } from "./CifrasDePestana";
import "./mesa-procesamiento.css";

/**
 * El tono del punto del estado. `neutro` es un estado sin juicio ("Sin
 * auditar" antes de tener reglas); `listo`, conforme; `parcial` y `atencion`,
 * algo por hacer; `bloqueado`, no se puede seguir.
 */
export type TonoDeEstadoDePestana = "listo" | "parcial" | "atencion" | "bloqueado" | "neutro";

export type EstadoDePestana = {
  tono: TonoDeEstadoDePestana;
  /** En palabra: "Por decidir", "Cerrada el 6 nov", "Sin auditar". */
  texto: string;
};

export type CabeceraDePestanaProps = {
  /** La sección del módulo a la que pertenece la pestaña: "Validación". */
  seccion: string;
  titulo: string;
  /** El mismo ícono que la pestaña activa del riel. */
  icono: LucideIcon;
  estado?: EstadoDePestana | null;
  cifras?: readonly CifraDePestana[];
  /** Nombre del grupo de cifras; por defecto "Cifras de <título>". */
  ariaCifras?: string;
  /** El hueco declarado de las cifras que faltan, con su causa. Ver `CifrasDePestana`. */
  cifrasPendientes?: string;
  /** Botones de la pestaña: la acción principal y, si hay, la secundaria. */
  acciones?: ReactNode;
  /**
   * Lo que identifica lo que se trabaja (el informe de Gráficos: su nombre, alcance y formato). Va en el hueco entre
   * el título y las cifras, que cede primero: el nombre se corta antes que las cifras o las acciones (R30).
   */
  centro?: ReactNode;
  /** Solo para el QA o un anclaje de layout. */
  className?: string;
};

/** El ancho de la cabecera manda cuántas cifras quedan sueltas. Sin medida (servidor, prueba) es `normal`. */
function useDensidad(conAcciones: boolean, firmaCifras: string): [(nodo: HTMLDivElement | null) => void, TabHeadingDensidad] {
  const [nodo, setNodo] = useState<HTMLDivElement | null>(null);
  const [densidad, setDensidad] = useState<TabHeadingDensidad>("normal");
  // El ancho medido: el segundo efecto vuelve a mirar la tira con cada ancho nuevo aunque la densidad no cambie.
  const [ancho, setAncho] = useState(0);
  useLayoutEffect(() => {
    if (!nodo || typeof ResizeObserver === "undefined") return undefined;
    // Solo un cambio de ancho reinicia la densidad: si bajar un paso cambia el alto de la cabecera, el observador no
    // debe volver a "normal" y entrar en vaivén con el segundo efecto (verificador, R24).
    let ultimoAncho = -1;
    const medir = () => {
      const ancho = Math.round(nodo.getBoundingClientRect().width);
      if (ancho <= 0 || ancho === ultimoAncho) return;
      ultimoAncho = ancho;
      setAncho(ancho);
      setDensidad(densidadPorAncho(ancho, conAcciones));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(nodo);
    return () => observador.disconnect();
  }, [nodo, conAcciones]);
  // R24 (2026-12-09): los umbrales suponen acciones de un par de botones. Con acciones anchas (la barra del informe de
  // Gráficos) la tira de cifras quedaba más angosta que su texto y la última cifra se montaba sobre las acciones. Si
  // la tira no cabe, la densidad baja un paso y la cifra de menor rango pasa al menú; al cambiar el ancho se vuelve a
  // partir del umbral.
  useLayoutEffect(() => {
    if (!nodo || densidad === "tight") return;
    const tira = nodo.querySelector<HTMLElement>(".pulso-cifras-pestana");
    if (tira && tiraDesborda(tira)) setDensidad(densidad === "normal" ? "compact" : "tight");
  }, [nodo, densidad, firmaCifras, ancho]);
  return [setNodo, densidad];
}

/** La tira de cifras pide más ancho del que la rejilla le da (cada cifra va en una línea, sin cortes). */
export function tiraDesborda(tira: Pick<HTMLElement, "scrollWidth" | "clientWidth">): boolean {
  return tira.scrollWidth > tira.clientWidth + 1;
}

export function CabeceraDePestana({
  seccion,
  titulo,
  icono,
  estado,
  cifras = [],
  ariaCifras,
  cifrasPendientes,
  acciones,
  centro,
  className,
}: CabeceraDePestanaProps) {
  const conAcciones = acciones !== undefined && acciones !== null && acciones !== false;
  const [medir, densidad] = useDensidad(conAcciones, cifras.map((c) => `${c.clave}:${c.valor}:${c.base ?? ""}`).join("|"));

  return (
    <div ref={medir} className={["pulso-cabecera-pestana", className].filter(Boolean).join(" ")}>
      <Panel noPadding className="pulso-cabecera-pestana-panel">
        <TabHeading
          eyebrow={seccion}
          titulo={titulo}
          icono={icono}
          densidad="normal"
          control={(
            <div className="pulso-cabecera-pestana-control">
              {estado ? (
                <span className="pulso-cabecera-pestana-estado" data-tono={estado.tono}>
                  {estado.texto}
                </span>
              ) : null}
              {centro ? <div className="pulso-cabecera-pestana-centro">{centro}</div> : null}
              <CifrasDePestana
                cifras={cifras}
                ariaLabel={ariaCifras ?? `Cifras de ${titulo}`}
                densidad={densidad}
                pendientes={cifrasPendientes}
              />
              {conAcciones ? <div className="pulso-cabecera-pestana-acciones">{acciones}</div> : null}
            </div>
          )}
        />
      </Panel>
    </div>
  );
}
