/**
 * Los estados de la mesa de Hallazgos que no son un hallazgo abierto
 * (prototipo `hallVacio` y los moldes de carga, `vistas.js:1147-1216`):
 *
 *  - `EsqueletoDeHallazgos`: las tres columnas con su silueta mientras se lee
 *    la cola; la carga de bloque retiene la marca de la pestaña.
 *  - `EstadoDeLaMesa`: la superficie única sin hallazgo que abrir (sin plan,
 *    sin auditar, auditando la primera vez, sin reglas evaluadas o sin
 *    hallazgos): la banda de estado con su acción o el avance, y "Reglas por
 *    auditar" (reglas y activas por familia) o "Reglas auditadas" (reglas y
 *    casos), con su total y "Ver las reglas".
 *  - `AuditoriaEnCurso`: el avance de una auditoría en la cabecera, mientras
 *    debajo sigue el resultado anterior.
 *  - `DecisionVacia`: la columna "Decisión" sin hallazgo elegido, sin nada que
 *    decidir o sin casos a la vista.
 */
import type { ReactNode } from "react";
import { CheckCircle2, Inbox, ListChecks } from "../../../vendor/lucide-react";
import { BarraDeAvance } from "../../../components/BarraDeAvance";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../components/PulsoButton";
import { Skeleton } from "../../../components/Skeleton";
import { formatoConteo, formatoDecimal } from "../../../lib/formatoNumero";
import type { CatalogoCompleto } from "../../../api/validacionCatalogo";
import { filasDeRevision } from "./modeloHallazgos";
import { lineaDeEspera } from "./atajosDeHallazgos";

function Filas({ n, alto }: { n: number; alto?: number }) {
  return (
    <div className="pulso-hz-esqueleto">
      {Array.from({ length: n }, (_, i) => <Skeleton key={i} forma="fila" alto={alto} />)}
    </div>
  );
}

export function EsqueletoDeHallazgos() {
  return (
    <>
      <PanelDeMesa zona="cola" titulo="Cola" icono={<Inbox size={15} />} ocupado>
        <div className="pulso-hz-filtro">
          <Skeleton forma="fila" alto={32} />
          <Skeleton forma="texto" ancho="60%" />
        </div>
        <Filas n={6} alto={44} />
      </PanelDeMesa>
      <PanelDeMesa zona="hallazgo" titulo="Hallazgo" etiquetaCuerpo="Hallazgo" ocupado>
        {/* La marca de "todavía no" de la pestaña: se va con la cola o con su error. */}
        <CargaDeBloque label="Leyendo la cola de hallazgos" />
        <div className="pulso-hz-esqueleto pulso-hz-esqueleto--cabecera">
          <Skeleton forma="card" alto={96} />
          <Skeleton forma="kpi" alto={96} />
        </div>
        <Filas n={7} />
      </PanelDeMesa>
      <PanelDeMesa zona="decision" titulo="Decisión" ocupado>
        <div className="pulso-hz-esqueleto">
          <Skeleton forma="texto" ancho="40%" />
          <Skeleton forma="fila" alto={36} />
          <Skeleton forma="texto" ancho="34%" />
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} forma="card" alto={54} />)}
        </div>
      </PanelDeMesa>
    </>
  );
}

/** La auditoría en curso: lo que hace, su avance (o la barra que recorre si no se mide) y "Cancelar". */
export type AuditoriaEnCursoProps = {
  /** "Revisando 94 reglas sobre 1,283 casos." (`lineaDeAuditoria`). */
  linea: string;
  /** El mensaje del trabajo y el tiempo transcurrido (`franjaDeAuditoria`). */
  detalle: string | null;
  porcentaje: number | null;
  onCancelar: () => void;
};

function BarraDeLaAuditoria({ porcentaje }: { porcentaje: number | null }) {
  return porcentaje === null
    ? <BarraDeAvance indeterminada etiqueta="Avance de la auditoría" />
    : <BarraDeAvance valor={Math.round(porcentaje)} total={100} etiqueta="Avance de la auditoría" />;
}

/**
 * La auditoría en curso en la cabecera de la pestaña, en lugar de "Volver a
 * auditar", cuando debajo sigue el resultado anterior (V-06): no empuja la
 * mesa como la franja de trabajo y es la única señal de espera.
 */
export function AuditoriaEnCurso({ linea, detalle, porcentaje, onCancelar, nota }: AuditoriaEnCursoProps & { nota: string | null }) {
  return (
    <div className="pulso-hz-auditando" role="status" title={[linea, detalle, nota].filter(Boolean).join(" ")}>
      <span className="pulso-hz-auditando-texto">
        <b>Auditando la base</b>
        {porcentaje !== null ? <em>{formatoDecimal(porcentaje, 0)} %</em> : null}
      </span>
      <BarraDeLaAuditoria porcentaje={porcentaje} />
      <PulsoButton variant="secondary" size="sm" onClick={onCancelar}>Cancelar</PulsoButton>
    </div>
  );
}

/** Lo que dice la superficie única cuando no hay un hallazgo que abrir. */
export type EstadoDeLaMesaProps = {
  icono: ReactNode;
  titulo: string;
  descripcion: string;
  /** La acción principal ("Auditar", "Ir a Cierre"). */
  accion?: ReactNode;
  /** Con una auditoría en curso, la banda muestra su avance en lugar del título. */
  auditoria?: AuditoriaEnCursoProps | null;
  /** `undefined` mientras llega; `null` si no se pudo leer. */
  catalogo: CatalogoCompleto | null | undefined;
  auditada: boolean;
  /** Reglas que evaluó la última auditoría (`n_reglas_evaluadas`); `null` sin auditoría. */
  aplicadas?: number | null;
  onVerReglas: () => void;
  /** Lleva a Reglas con la familia "Sin evaluar" elegida. */
  onVerSinEvaluar?: () => void;
  /** Sin plan de reglas no hay tabla que mostrar: la banda dice la causa y lleva a Reglas (X11, b2). */
  sinPlan?: boolean;
};

/**
 * La mesa sin hallazgo que abrir (V-06 de la segunda pasada): antes de
 * auditar, mientras se audita la primera vez, sin plan, sin reglas evaluadas o
 * sin hallazgos. Una sola superficie a todo el ancho con la banda de estado
 * (qué pasa, qué sigue y su acción, o el avance de la auditoría en el mismo
 * sitio) y las reglas por familia debajo. Antes eran tres columnas, dos de
 * ellas vacías, y "Auditar" figuraba dos veces.
 */
export function EstadoDeLaMesa({
  icono,
  titulo,
  descripcion,
  accion,
  auditoria = null,
  catalogo,
  auditada,
  aplicadas = null,
  onVerReglas,
  onVerSinEvaluar,
  sinPlan = false,
}: EstadoDeLaMesaProps) {
  const tituloTabla = auditada ? "Reglas auditadas" : "Reglas por auditar";
  let tabla: ReactNode;
  let nota: ReactNode = null;
  if (sinPlan) {
    tabla = null;
  } else if (catalogo === undefined) {
    tabla = <CargaDeBloque label="Leyendo el catálogo de reglas" />;
  } else if (catalogo === null || catalogo.familias.length === 0) {
    tabla = (
      <p className="pulso-hz-nota pulso-hz-nota--tabla">
        {catalogo === null ? "No se pudo leer el catálogo de reglas; las reglas se ven en Reglas." : "El plan no tiene reglas."}
      </p>
    );
  } else {
    const { filas, total } = filasDeRevision(catalogo, auditada ? "casos" : "activas");
    const segunda = auditada ? "Casos" : "Activas";
    tabla = (
      <div
        className="pulso-hz-tabla pulso-hz-tabla--familias"
        role="table"
        aria-label={tituloTabla}
        aria-rowcount={filas.length + 2}
        data-qa-geometry-group="validacion/hallazgos-familias"
        data-qa-geometry-contract="intrinsic"
      >
        <div className="pulso-hz-tabla-fila pulso-hz-tabla-cabecera" role="row">
          <span role="columnheader">Origen</span>
          <span role="columnheader">Familia</span>
          <span role="columnheader" data-tipo="cifra">En el plan</span>
          <span role="columnheader" data-tipo="cifra">{segunda}</span>
        </div>
        {[...filas, total].map((f) => (
          <div key={f.clave} className="pulso-hz-tabla-fila" role="row" data-total={f.clave === "total" ? "" : undefined}>
            <span role="cell">{f.origen}</span>
            <span role="cell">{f.familia}</span>
            <span role="cell" data-tipo="cifra">{formatoConteo(f.reglas)}</span>
            <span role="cell" data-tipo="cifra">{f.segunda === null ? "Sin dato" : formatoConteo(f.segunda)}</span>
          </div>
        ))}
      </div>
    );
    // Dos conjuntos distintos: las reglas del plan (esta tabla) y las que la auditoría aplicó (la cabecera).
    if (auditada && aplicadas !== null && aplicadas !== total.reglas) {
      const sinEvaluar = catalogo.n_sin_evaluar ?? 0;
      nota = (
        <p className="pulso-hz-nota pulso-hz-nota--tabla">
          La última auditoría aplicó {formatoConteo(aplicadas)} de las {formatoConteo(total.reglas)} reglas del plan.
          {sinEvaluar > 0 && onVerSinEvaluar ? (
            <>
              {" "}
              <PulsoButton variant="link" size="sm" onClick={onVerSinEvaluar}>
                {sinEvaluar === 1 ? "Ver la regla sin evaluar" : `Ver las ${formatoConteo(sinEvaluar)} reglas sin evaluar`}
              </PulsoButton>
            </>
          ) : " Las demás están desactivadas o quedaron sin evaluar."}
        </p>
      );
    }
  }
  return (
    <PanelDeMesa
      zona="estado"
      titulo={tituloTabla}
      icono={<ListChecks size={15} />}
      acciones={sinPlan ? undefined : (
        <PulsoButton variant="secondary" size="sm" onClick={onVerReglas}>
          <ListChecks size={14} aria-hidden="true" />
          Ver las reglas
        </PulsoButton>
      )}
    >
      <section className="pulso-hz-banda" data-auditando={auditoria ? "" : undefined} aria-live="polite">
        <span className="pulso-hz-banda-tesela" aria-hidden="true">{icono}</span>
        {auditoria ? (
          <>
            <div className="pulso-hz-banda-texto">
              <h3>Auditando la base</h3>
              <p>{auditoria.linea}{auditoria.detalle ? ` ${auditoria.detalle}` : ""}</p>
              <div className="pulso-hz-banda-avance">
                <BarraDeLaAuditoria porcentaje={auditoria.porcentaje} />
                {auditoria.porcentaje !== null ? <em>{formatoDecimal(auditoria.porcentaje, 0)} %</em> : null}
              </div>
            </div>
            <div className="pulso-hz-banda-accion">
              <PulsoButton variant="secondary" size="lg" onClick={auditoria.onCancelar}>Cancelar</PulsoButton>
            </div>
          </>
        ) : (
          <>
            <div className="pulso-hz-banda-texto">
              <h3>{titulo}</h3>
              <p>{descripcion}</p>
            </div>
            {accion ? <div className="pulso-hz-banda-accion">{accion}</div> : null}
          </>
        )}
      </section>
      {tabla}
      {nota}
    </PanelDeMesa>
  );
}

export function DecisionVacia({ titulo, descripcion, accion }: { titulo: string; descripcion: string; accion?: ReactNode }) {
  return (
    <PanelDeMesa zona="decision" titulo="Decisión">
      <div className="pulso-hz-vacio">
        <EstadoVacio
          tamano="normal"
          icono={titulo === "Sin casos a la vista" ? <Inbox size={20} /> : <CheckCircle2 size={20} />}
          titulo={titulo}
          descripcion={descripcion}
          accion={accion}
        />
      </div>
    </PanelDeMesa>
  );
}

/**
 * La Decisión mientras llegan los casos del hallazgo: sus opciones dependen de
 * ellos (el salto de una sección ofrece otras que el salto de una pregunta), así
 * que no se muestran las de un hallazgo genérico antes de tenerlos.
 */
/** La Decisión mientras se leen los casos; si se pulsó una cifra, dice qué tratamiento se elegirá (H11). */
export function DecisionEnCarga({ cifraEnEspera = null }: { cifraEnEspera?: number | null } = {}) {
  return (
    <PanelDeMesa zona="decision" titulo="Decisión" ocupado>
      <CargaDeBloque label="Leyendo los casos del hallazgo" />
      <p className="pulso-hz-cifra-espera" role="status">{cifraEnEspera !== null ? lineaDeEspera(cifraEnEspera) : null}</p>
      <div className="pulso-hz-esqueleto">
        <Skeleton forma="texto" ancho="40%" />
        <Skeleton forma="fila" alto={36} />
        <Skeleton forma="texto" ancho="34%" />
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} forma="card" alto={54} />)}
      </div>
    </PanelDeMesa>
  );
}
