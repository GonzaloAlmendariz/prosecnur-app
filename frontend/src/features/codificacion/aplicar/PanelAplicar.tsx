// Un panel de Aplicar: el mismo marco con contenido, mientras carga y si falla la
// lectura (C2). Los dos de la pantalla (preguntas y detalle) llegan al borde inferior
// y el vacío queda dentro.
//
// La cabecera del panel es de una sola línea: el título cede con elipsis (lo dice
// entero su `title`) y las acciones conservan su ancho. A 1024 "Actualizar" y el
// conmutador de Códigos y Respuestas bajaban a una segunda línea y le quitaban alto
// a las filas.

import type { ComponentPropsWithoutRef, ReactNode } from "react";

import { Panel } from "../../../components/Panel";
import { Skeleton } from "../../../components/Skeleton";
import { Tags } from "../../../vendor/lucide-react";
import "./aplicar.css";

type Props = {
  /** Cuál de los dos paneles es: decide su clase y, con ella, su columna. */
  variante: "preguntas" | "detalle";
  /** El título; mientras carga el detalle, su silueta. */
  titulo: ReactNode;
  /** Ícono de la tesela de la cabecera. */
  icono: ReactNode;
  /** Acciones de la cabecera. */
  acciones?: ReactNode;
  /** El cuerpo es un solo estado (error): va centrado en el alto libre. */
  soloEstado?: boolean;
  children: ReactNode;
} & Omit<ComponentPropsWithoutRef<"section">, "title" | "className" | "children">;

export function PanelAplicar({ variante, titulo, icono, acciones, soloEstado = false, children, ...resto }: Props) {
  return (
    <Panel
      {...resto}
      noPadding
      className={`pulso-aplicar-panel pulso-aplicar-panel--${variante}`}
      data-solo-estado={soloEstado ? "" : undefined}
      title={
        <>
          <span className="pulso-aplicar-tesela" aria-hidden="true">
            {icono}
          </span>
          <span className="pulso-aplicar-panel-titulo" title={typeof titulo === "string" ? titulo : undefined}>
            {titulo}
          </span>
        </>
      }
      actions={acciones}
    >
      {children}
    </Panel>
  );
}

/** Filas fantasma de la lista y de la tabla de códigos: las de una codificación corriente. */
const FILAS_DE_PREGUNTAS = 5;
const FILAS_DE_CODIGOS = 9;

/**
 * Aplicar mientras llega el plan (H15): la franja y los dos paneles en su sitio, con la silueta de lo que
 * traen. Ninguna cifra se escribe hasta tenerla y la única señal en movimiento es el brillo de la silueta.
 * No escribe `data-audit-ready`: esa marca es de la vista con datos.
 */
export function CargaDeAplicar({ tituloDePreguntas, iconoDePreguntas, rotulo }: {
  tituloDePreguntas: string;
  iconoDePreguntas: ReactNode;
  /** Lo que anuncia el lector de pantalla. */
  rotulo: string;
}) {
  return (
    <>
      {/* La franja con sus dos grupos: lo que se agrega (tres cifras) y lo que no entra todavía. */}
      <div className="pulso-franja-recorrido pulso-aplicar-carga-franja" aria-hidden="true">
        <div className="pulso-franja-fila">
          <div className="pulso-franja-grupo">
            <Skeleton forma="texto" ancho="8rem" alto={10} />
            <span className="pulso-aplicar-carga-cifras">
              <Skeleton forma="texto" ancho="6.5rem" alto={20} />
              <Skeleton forma="texto" ancho="8rem" alto={20} />
              <Skeleton forma="texto" ancho="10rem" alto={20} />
            </span>
          </div>
          <div className="pulso-franja-grupo" data-aparte="">
            <Skeleton forma="texto" ancho="7rem" alto={10} />
            <Skeleton forma="texto" ancho="5.5rem" alto={20} />
          </div>
        </div>
        {/* El pie: el aviso y, a la derecha, el alto de "Ver qué cambia" para que la franja no crezca al llegar. */}
        <div className="pulso-franja-pie">
          <Skeleton forma="texto" ancho="14rem" />
          <Skeleton forma="texto" ancho="6.5rem" alto={28} className="pulso-aplicar-carga-accion pulso-skeleton--pastilla" />
        </div>
      </div>

      <div className="pulso-aplicar-mesa" data-con-detalle="" data-cargando="">
        <PanelAplicar variante="preguntas" titulo={tituloDePreguntas} icono={iconoDePreguntas}>
          <div className="pulso-aplicar-cuerpo">
            <span className="pulso-sr-only" role="status" aria-busy="true">
              {rotulo}
            </span>
            <ul className="pulso-aplicar-carga-lista" aria-hidden="true">
              {Array.from({ length: FILAS_DE_PREGUNTAS }, (_, i) => (
                <li key={i} className="pulso-aplicar-carga-fila">
                  <span className="pulso-aplicar-carga-pregunta">
                    <Skeleton forma="texto" ancho={i % 2 ? "72%" : "88%"} alto={22} className="pulso-skeleton--pastilla" />
                    <Skeleton forma="texto" ancho="9rem" alto={10} />
                  </span>
                  <span className="pulso-aplicar-carga-cifras-fila">
                    <Skeleton forma="texto" ancho="7rem" alto={12} />
                    <Skeleton forma="texto" ancho="9rem" alto={10} />
                  </span>
                  <Skeleton forma="texto" ancho="12rem" alto={12} className="pulso-aplicar-carga-campo" />
                </li>
              ))}
            </ul>
          </div>
        </PanelAplicar>

        <PanelAplicar
          variante="detalle"
          titulo={<Skeleton forma="titulo" ancho="16rem" />}
          icono={<Tags size={16} />}
          // El conmutador de Códigos y Respuestas: su alto es el de la cabecera con datos.
          acciones={<Skeleton forma="texto" ancho="9.5rem" alto={33} className="pulso-skeleton--pastilla" />}
          aria-hidden="true"
        >
          <div className="pulso-aplicar-detalle-cab">
            <Skeleton forma="texto" ancho="60%" alto={22} className="pulso-skeleton--pastilla" />
            <span className="pulso-aplicar-carga-cambio">
              <Skeleton forma="card" alto="4.5rem" />
              <Skeleton forma="card" alto="4.5rem" />
            </span>
          </div>
          <div className="pulso-aplicar-carga-tabla">
            {Array.from({ length: FILAS_DE_CODIGOS }, (_, i) => (
              <Skeleton key={i} forma="fila" alto={30} />
            ))}
          </div>
        </PanelAplicar>
      </div>
    </>
  );
}
