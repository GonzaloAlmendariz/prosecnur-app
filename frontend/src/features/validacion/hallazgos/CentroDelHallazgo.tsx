/**
 * La columna central de Hallazgos (prototipo `HALL[k]`, `vistas.js:172`): el
 * título de la regla con su cuenta, el segmentado "Casos / Distribución" (o
 * "Distribución / Solo casos" en un rango), la cabecera del hallazgo y la
 * evidencia según su tipo (con las pautas de revisión antes): la tabla de casos, los dos sentidos de un salto, la
 * distribución con el límite o los pares de respuestas casi iguales.
 *
 * Con la mesa angosta la cabecera lleva además el paso por la cola
 * (`navegador`). Al cambiar de hallazgo el contenido entra de nuevo, sube 4 px
 * y aparece (160 ms; sin desplazamiento con movimiento reducido), y el cuerpo
 * vuelve arriba.
 *
 * El segmentado solo aparece si hay una pregunta numérica que dibujar. Si los
 * casos no cargan, el error queda en este contenedor con su causa y lo que no
 * cambió (prototipo `validacion-hallazgos-error`).
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../components/PulsoButton";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { ErrorBlock } from "../../../components/States";
import { causaDelError, identificadorDelError } from "../../../components/errorPresentation";
import { RefreshCw } from "../../../vendor/lucide-react";
import { Segmentado } from "../reglas/panel/Segmentado";
import { conteo } from "./modeloHallazgos";
import { partirTitulo } from "./tituloDelHallazgo";

export type ModoDelCentro = "casos" | "distribucion";

export function CentroDelHallazgo({
  titulo,
  n,
  unidad,
  distribuible,
  modo,
  onModo,
  rango,
  cabecera,
  pautas,
  estado,
  mensajeError,
  onReintentar,
  onSiguiente,
  ocupado,
  clave,
  navegador,
  children,
}: {
  titulo: string;
  n: number;
  unidad: "casos" | "respuestas";
  /** Hay una pregunta numérica que dibujar. */
  distribuible: boolean;
  modo: ModoDelCentro;
  onModo: (m: ModoDelCentro) => void;
  /** En un rango la distribución va primero ("Distribución / Solo casos"). */
  rango: boolean;
  cabecera: ReactNode;
  /** Pautas de revisión del tipo de hallazgo (ítem 27); van entre la frase y la evidencia. */
  pautas?: ReactNode;
  estado: "cargando" | "error" | "lista";
  mensajeError?: string;
  onReintentar: () => void;
  /** Pasar al siguiente hallazgo por decidir; sin otro, no se ofrece. */
  onSiguiente?: () => void;
  ocupado: boolean;
  /** El hallazgo abierto: al cambiar, el contenido entra de nuevo y el cuerpo vuelve arriba. */
  clave?: string;
  /** El paso por la cola con la mesa angosta (`NavegadorDeCola`). */
  navegador?: ReactNode;
  children: ReactNode;
}) {
  const contenido = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const cuerpo = contenido.current?.closest(".pulso-panel-de-mesa-cuerpo");
    if (cuerpo) cuerpo.scrollTop = 0;
  }, [clave]);
  const partes = partirTitulo(titulo);
  const opciones = rango
    ? [{ valor: "distribucion" as const, rotulo: "Distribución" }, { valor: "casos" as const, rotulo: "Solo casos" }]
    : [{ valor: "casos" as const, rotulo: "Casos" }, { valor: "distribucion" as const, rotulo: "Distribución" }];
  return (
    <PanelDeMesa
      zona="hallazgo"
      // Un título largo va en un renglón con la mesa angosta y entero en su `title` (X5, H1);
      // cede el comienzo y no la cola con cifras, que es lo que lo distingue (QA 5, H15).
      titulo={(
        <span className="pulso-hz-titulo" title={titulo} data-con-cola={partes.cola ? "" : undefined}>
          <span className="pulso-hz-titulo-cabeza">{partes.cabeza}</span>
          {partes.cola ? <span className="pulso-hz-titulo-cola">{` ${partes.cola}`}</span> : null}
        </span>
      )}
      etiquetaCuerpo="Casos del hallazgo"
      conteo={conteo(n, unidad === "respuestas" ? "respuesta" : "caso", unidad)}
      ocupado={ocupado}
      acciones={distribuible && estado === "lista" || navegador ? (
        <>
          {distribuible && estado === "lista" ? (
            <Segmentado<ModoDelCentro> etiqueta="Vista del hallazgo" valor={modo} opciones={opciones} onCambio={onModo} />
          ) : null}
          {navegador}
        </>
      ) : undefined}
    >
      {estado === "error" ? (
        <div className="pulso-hz-error">
          <ErrorBlock
            label="No se pudieron cargar los casos de este hallazgo"
            causa={mensajeError ? causaDelError(mensajeError) : undefined}
            queda="La cola y las decisiones ya guardadas no cambiaron."
            identificador={mensajeError ? identificadorDelError(mensajeError) : undefined}
            acciones={(
              <>
                <PulsoButton variant="primary" size="lg" onClick={onReintentar}>
                  <RefreshCw size={14} aria-hidden="true" />
                  Reintentar
                </PulsoButton>
                {onSiguiente ? (
                  <PulsoButton variant="secondary" size="lg" onClick={onSiguiente}>Pasar al siguiente hallazgo</PulsoButton>
                ) : null}
              </>
            )}
          />
        </div>
      ) : (
        <div key={clave} ref={contenido} className="pulso-hz-contenido">
          {cabecera}
          {pautas}
          {estado === "cargando" ? <CargaDeBloque label="Leyendo los casos del hallazgo" /> : children}
        </div>
      )}
    </PanelDeMesa>
  );
}
