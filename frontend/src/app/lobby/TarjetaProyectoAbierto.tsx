import { useRef, type CSSProperties } from "react";
import { AlertTriangle, ArrowRight, Check, Clock, Loader2, Minus, X } from "lucide-react";
import type { ProyectoAbierto } from "../../features/project/types";
import { IsotipoCarga } from "../marca/IsotipoCarga";
import { fondoDeProyecto } from "../../lib/coloresDeProyecto";
import { formatReloj, normalizarEstimacionWarmup } from "../warmupTiempo";
import type { WarmupDisplayStep } from "./interpretarWarmup";
import type { LecturaProyecto } from "./lecturaProyecto";

/** El porcentaje de una tarjeta no retrocede mientras el proyecto se prepara (igual que la pantalla de carga). */
function usePorcentajeQueNoRetrocede(id: string, valor: number) {
  const maximo = useRef<{ id: string; valor: number }>({ id, valor });
  if (maximo.current.id !== id) maximo.current = { id, valor };
  if (valor > maximo.current.valor) maximo.current.valor = valor;
  return maximo.current.valor;
}

/** La carpeta del .pulso, como en el prototipo: el nombre del proyecto ya está arriba. */
function carpetaDe(ruta: string): string {
  const normal = ruta.replace(/\\/g, "/");
  const corte = normal.lastIndexOf("/");
  return corte > 0 ? ruta.slice(0, corte) : ruta;
}

function IconoFase({ status }: { status: WarmupDisplayStep["status"] }) {
  if (status === "ready") return <Check size={11} strokeWidth={3} aria-hidden="true" />;
  if (status === "running") return <Loader2 size={11} strokeWidth={2.6} className="pulso-carga-fase-giro" aria-hidden="true" />;
  if (status === "skipped") return <Minus size={11} strokeWidth={2.6} aria-hidden="true" />;
  if (status === "timeout" || status === "error") return <AlertTriangle size={11} strokeWidth={2.4} aria-hidden="true" />;
  return null;
}

/** Barra fina de la tarjeta plegada y del menú de proyectos: la fase y su porcentaje. */
export function MiniAvance({ lectura }: { lectura: LecturaProyecto }) {
  return (
    <span className="lobby-mini">
      <span className="lobby-mini-pista" aria-hidden="true">
        <i style={{ transform: `scaleX(${lectura.porcentaje / 100})` }} />
      </span>
      <span className="lobby-t-sub">{lectura.titular}, {lectura.porcentaje} %</span>
    </span>
  );
}

/**
 * Tarjeta de un proyecto abierto en el lobby (ADR 0154, regla 6). Listo: "Entrar" y cerrar. En espera: el nombre del
 * que va antes. El que se prepara se despliega con la fase en curso, la barra, el reloj y la lista de fases; los
 * demás que se abren o preparan se ven plegados con su barra pequeña.
 */
export function TarjetaProyectoAbierto({
  proyecto,
  lectura,
  desplegada,
  textoEspera,
  bloqueada,
  onEntrar,
  onGuardar,
  onCerrar,
}: {
  proyecto: ProyectoAbierto;
  lectura: LecturaProyecto;
  desplegada: boolean;
  textoEspera: string;
  bloqueada?: boolean;
  onEntrar: () => void;
  /** Ausente con un shell que no guarda desde el selector. */
  onGuardar?: () => void;
  onCerrar: () => void;
}) {
  const porcentaje = usePorcentajeQueNoRetrocede(proyecto.id, lectura.porcentaje);
  const anteriorMs = normalizarEstimacionWarmup(proyecto.warmup?.estimacion).totalMs;
  const { estado, nombre } = proyecto;
  const medido = estado !== "abriendo" && porcentaje > 0;

  let sub: JSX.Element;
  let derecha: JSX.Element;
  if (proyecto.guardando) {
    sub = <span className="lobby-t-sub" role="status">Guardando</span>;
    derecha = <Loader2 size={16} className="pulso-carga-fase-giro" aria-hidden="true" />;
  } else if (estado === "listo") {
    sub = proyecto.sinGuardar
      ? <span className="lobby-t-sub is-ambar">Cambios sin guardar</span>
      : <span className="lobby-t-sub is-verde">Listo para trabajar</span>;
    derecha = (
      <>
        {proyecto.sinGuardar && onGuardar ? (
          <button type="button" className="lobby-guardar" onClick={onGuardar} disabled={bloqueada} aria-label={`Guardar ${nombre}`}>
            Guardar
          </button>
        ) : null}
        <button type="button" className="lobby-entrar" onClick={onEntrar} disabled={bloqueada}>
          Entrar <ArrowRight size={15} aria-hidden="true" />
        </button>
        <button type="button" className="lobby-icono-btn" onClick={onCerrar} aria-label={`Cerrar ${nombre}`} title="Cerrar proyecto">
          <X size={16} aria-hidden="true" />
        </button>
      </>
    );
  } else if (estado === "espera") {
    sub = <span className="lobby-t-sub">{textoEspera}</span>;
    derecha = (
      <button type="button" className="lobby-icono-btn" onClick={onCerrar} aria-label={`Quitar ${nombre} de la espera`} title="Quitar de la espera">
        <X size={16} aria-hidden="true" />
      </button>
    );
  } else if (estado === "error") {
    sub = <span className="lobby-t-sub is-error" title={proyecto.error ?? undefined}>{proyecto.error || "No se pudo preparar el proyecto"}</span>;
    derecha = (
      <>
        {proyecto.motorActivo ? (
          <button type="button" className="lobby-entrar" onClick={onEntrar} disabled={bloqueada}>
            Entrar <ArrowRight size={15} aria-hidden="true" />
          </button>
        ) : null}
        <button type="button" className="lobby-icono-btn" onClick={onCerrar} aria-label={`Cerrar ${nombre}`} title="Cerrar proyecto">
          <X size={16} aria-hidden="true" />
        </button>
      </>
    );
  } else {
    sub = desplegada
      ? <span className="lobby-t-sub lobby-t-ruta" title={proyecto.path}>{`\u200E${carpetaDe(proyecto.path)}\u200E`}</span>
      : estado === "abriendo"
        ? <span className="lobby-t-sub">{lectura.titular}</span>
        : <MiniAvance lectura={{ ...lectura, porcentaje }} />;
    // Main no cierra un proyecto mientras abre el archivo (devuelve ok:false): el botón espera a que termine.
    derecha = (
      <button
        type="button"
        className="lobby-icono-btn"
        onClick={onCerrar}
        disabled={estado === "abriendo"}
        aria-label={`Cancelar la apertura de ${nombre}`}
        title="Cancelar apertura"
      >
        <X size={16} aria-hidden="true" />
      </button>
    );
  }

  const isotipo =
    estado === "espera" ? (
      <span className="lobby-t-iso is-espera" aria-hidden="true"><Clock size={18} /></span>
    ) : estado === "error" ? (
      <span className="lobby-t-iso is-error" aria-hidden="true"><AlertTriangle size={18} /></span>
    ) : (
      <span className="lobby-t-iso" aria-hidden="true">
        {/* Gira mientras abre o prepara; quieto cuando está listo. */}
        <IsotipoCarga fondo={fondoDeProyecto(proyecto.color)} detenido={estado === "listo"} />
      </span>
    );

  return (
    <article
      className={`lobby-tarjeta${desplegada ? " is-foco" : ""}`}
      data-proyecto-id={proyecto.id}
      data-estado={estado}
      data-qa-geometry-member="lobby-abiertos"
      aria-label={nombre}
    >
      <div className="lobby-t-fila">
        {isotipo}
        <span className="lobby-t-txt">
          <span className="lobby-t-nombre"><b title={nombre}>{nombre}</b></span>
          {sub}
        </span>
        <span className="lobby-t-der">{derecha}</span>
      </div>
      {desplegada ? (
        <div className="lobby-t-detalle">
          <h3 aria-live="polite">{lectura.titular}</h3>
          <div
            className={`lobby-barra${medido ? "" : " is-indeterminada"}`}
            role="progressbar"
            aria-label={`Avance de ${nombre}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={medido ? porcentaje : undefined}
          >
            <i style={medido ? ({ transform: `scaleX(${porcentaje / 100})` } as CSSProperties) : undefined} />
          </div>
          <div className="lobby-lectura">
            <dl>
              <div>
                <dt>Transcurrido</dt>
                <dd>{formatReloj(lectura.transcurridoMs)}</dd>
              </div>
              {anteriorMs !== null ? (
                <div>
                  <dt>Apertura anterior</dt>
                  <dd>{formatReloj(anteriorMs)}</dd>
                </div>
              ) : null}
            </dl>
            {medido ? <span className="lobby-cifra">{porcentaje} %</span> : null}
          </div>
          {lectura.fases.length ? (
            <ol className="lobby-fases" aria-label="Fases">
              {lectura.fases.map((fase) => (
                <li className={`lobby-fase is-${fase.status}`} key={fase.id}>
                  <span className="lobby-fase-ic" aria-hidden="true"><IconoFase status={fase.status} /></span>
                  <strong>{fase.label}</strong>
                  <small>{fase.status === "pending" ? "" : fase.detail ?? ""}</small>
                </li>
              ))}
            </ol>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
