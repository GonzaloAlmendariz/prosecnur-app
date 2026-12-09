/**
 * El caso completo (prototipo `panelCaso`, `vistas.js:206`; dirección
 * `panel=caso&foco=<id_caso>`): quién respondió, cuándo y en cuánto tiempo,
 * en qué hallazgos aparece y sus respuestas por sección, con la que falla
 * resaltada, la vacía por salto dicha como tal y el código especial con su
 * rótulo (M4). Las flechas pasan por los casos del hallazgo abierto.
 *
 * El panel es el del kit (`Sideover`): la línea de quién y cuándo va bajo el
 * título y las flechas en la banda bajo la cabecera, porque la cabecera del kit
 * no lleva acciones propias. Por defecto enseña las secciones con preguntas de
 * sus hallazgos; "Ver todas las secciones" enseña las demás.
 *
 * V-05 de la segunda pasada: el título no salta al cargar (usa el contexto que
 * la tabla ya tenía o un esqueleto), el panel lleva a la vista la pregunta del
 * hallazgo abierto en la mesa y la resalta, y los hallazgos del caso son chips
 * que llevan a la pregunta de cada uno (`modeloPanelCaso`).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Table2 } from "../../../vendor/lucide-react";
import { Sideover } from "../../../components/Sideover";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { ErrorBlock } from "../../../components/States";
import { causaDelError, identificadorDelError } from "../../../components/errorPresentation";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Skeleton } from "../../../components/Skeleton";
import { formatoConteo } from "../../../lib/formatoNumero";
import type { ContextoDeCaso, VariableDelCaso } from "../../../api/validacionAuditoria";
import type { LimpiezaDecision } from "../types";
import { respondidasDeSeccion, seccionesDelHallazgo, valorDeRespuesta } from "./modeloHallazgos";
import { ROTULO_DE_ESTADO, cabeceraDelPanelCaso, chipsDelCaso, hallazgoResaltado, preguntaAEnfocar } from "./modeloPanelCaso";
import { useCaso } from "./useCaso";
import { CorreccionDeCatalogo } from "./CorreccionDeCatalogo";
import { correccionesGuardadas } from "./correccionDelCaso";

function etiquetaDeOrigen(v: VariableDelCaso): string | null {
  if (v.origen === "calculada") return "Calculada";
  if (v.origen === "metadato") return "Del dispositivo";
  return null;
}

export function PanelCaso({
  abierto,
  idCaso,
  idHallazgo = null,
  conocido = null,
  casos,
  rotuloDeLosCasos = "casos del hallazgo",
  pendientes,
  decisiones,
  baseNombre,
  onIr,
  onCerrar,
  onVerEnRespuestas,
  onCorregida,
}: {
  abierto: boolean;
  idCaso: string | null;
  /** El hallazgo abierto en la mesa: el panel lleva a la vista su pregunta. */
  idHallazgo?: string | null;
  /** Lo que la tabla de casos ya sabe del caso (número de encuesta, quién): el título no espera a la lectura. */
  conocido?: ContextoDeCaso | null;
  /** Los casos del hallazgo abierto, en su orden: las flechas los recorren. */
  casos: readonly string[];
  /** Cómo se nombran esos casos en el recorrido: "casos del hallazgo" o, desde la lectura por caso, "casos de la tabla". */
  rotuloDeLosCasos?: string;
  /** Si cada regla de la cola está por decidir, por su id. */
  pendientes: ReadonlyMap<string, boolean>;
  /** Las decisiones guardadas: la ficha dice lo que el caso ya tiene corregido. */
  decisiones: readonly LimpiezaDecision[];
  baseNombre: string | null;
  onIr: (id: string) => void;
  onCerrar: () => void;
  onVerEnRespuestas: () => void;
  /** Después de registrar una corrección de catálogo: vuelve a leer la cola. */
  onCorregida?: () => void;
}) {
  const lectura = useCaso(abierto ? idCaso : null, baseNombre);
  const [todas, setTodas] = useState(false);
  const caso = lectura.fase === "lista" ? lectura.caso : null;
  const cabecera = cabeceraDelPanelCaso(idCaso, caso, conocido);
  // El hallazgo elegido en los chips vale para el caso en que se eligió.
  const [elegido, setElegido] = useState<{ caso: string; regla: string } | null>(null);
  const resaltado = caso ? hallazgoResaltado(caso.hallazgos, idHallazgo, elegido?.caso === caso.id_caso ? elegido.regla : null) : null;
  const delResaltado = useMemo(
    () => new Set(caso?.hallazgos.find((h) => h.id_regla === resaltado)?.variables.map((v) => v.variable) ?? []),
    [caso, resaltado],
  );
  const foco = caso ? preguntaAEnfocar(caso, resaltado) : null;
  const chips = caso ? chipsDelCaso(caso.hallazgos, idCaso, pendientes, decisiones) : [];

  // Lleva a la vista la pregunta del hallazgo resaltado: al leer el caso (sin
  // animación) y al elegir otro chip (suave, salvo con movimiento reducido).
  // Releer el mismo caso después de una corrección no mueve la vista.
  const cuerpo = useRef<HTMLDivElement>(null);
  const suave = useRef(false);
  // Cada pulsación de un chip, también la del que ya está activo, vuelve a llevar a su pregunta.
  const [pulsos, setPulsos] = useState(0);
  const variableFoco = foco?.variable ?? null;
  const idLeido = caso?.id_caso ?? null;
  useEffect(() => {
    if (!idLeido || !variableFoco) return;
    const fila = cuerpo.current?.querySelector<HTMLElement>(`[data-variable="${CSS.escape(variableFoco)}"]`);
    const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    fila?.scrollIntoView?.({ block: "center", behavior: suave.current && !reducido ? "smooth" : "auto" });
    suave.current = false;
  }, [idLeido, variableFoco, pulsos]);
  const i = idCaso ? casos.indexOf(idCaso) : -1;
  const anterior = i > 0 ? casos[i - 1] : null;
  const siguiente = i >= 0 && i < casos.length - 1 ? casos[i + 1] : null;

  // Las preguntas de sus hallazgos, con el tono de su clase (la inconsistencia gana).
  const tonoDe = useMemo(() => {
    const tonos = new Map<string, "inconsistencia" | "revisar">();
    for (const h of caso?.hallazgos ?? []) {
      for (const v of h.variables) {
        if (tonos.get(v.variable) !== "inconsistencia") tonos.set(v.variable, h.clase === "caso_a_revisar" ? "revisar" : "inconsistencia");
      }
    }
    return tonos;
  }, [caso]);
  const delHallazgo = useMemo(() => new Set(tonoDe.keys()), [tonoDe]);
  const secciones = caso ? (todas ? caso.secciones : seccionesDelHallazgo(caso.secciones, delHallazgo)) : [];
  const muestraTodas = !caso || secciones.length === caso.secciones.length;
  // Lo que la base trae hoy en cada columna del caso, para decir "de RINAC a Rimac".
  const valorActual = (columna: string): string | null => {
    for (const s of caso?.secciones ?? []) {
      const v = s.variables.find((x) => x.variable === columna);
      if (v) return valorDeRespuesta(v);
    }
    return null;
  };

  return (
    <Sideover
      open={abierto}
      onOpenChange={(a) => { if (!a) onCerrar(); }}
      className="pulso-hz-caso"
      // B7: sin caso elegido el panel mide su aviso, no la ventana entera.
      alto={lectura.fase === "inactiva" ? "contenido" : "ventana"}
      title={cabecera.titulo ?? (
        <span className="pulso-hz-caso-titulo-cargando">
          <span className="pulso-sr-only">Leyendo el caso</span>
          <Skeleton forma="titulo" ancho={132} />
        </span>
      )}
      subtitle={cabecera.subtitulo ?? (cabecera.titulo === null ? <Skeleton forma="texto" ancho={220} /> : undefined)}
      closeLabel="Cerrar el caso"
      stepper={casos.length > 1 && i >= 0 ? (
        <div className="pulso-hz-caso-nav">
          <PulsoButton variant="icon" size="sm" aria-label="Caso anterior" disabled={!anterior} onClick={() => anterior && onIr(anterior)}>
            <ChevronLeft size={15} aria-hidden="true" />
          </PulsoButton>
          <span>{formatoConteo(i + 1)} de {formatoConteo(casos.length)} {rotuloDeLosCasos}</span>
          <PulsoButton variant="icon" size="sm" aria-label="Caso siguiente" disabled={!siguiente} onClick={() => siguiente && onIr(siguiente)}>
            <ChevronRight size={15} aria-hidden="true" />
          </PulsoButton>
        </div>
      ) : undefined}
      footerStatus={caso && caso.secciones.length ? (
        <span>
          Se muestran {formatoConteo(secciones.length)} de {formatoConteo(caso.secciones.length)} {caso.secciones.length === 1 ? "sección" : "secciones"}.
        </span>
      ) : undefined}
      footer={(
        <>
          {caso && !muestraTodas ? (
            <PulsoButton variant="secondary" size="lg" onClick={() => setTodas(true)}>Ver todas las secciones</PulsoButton>
          ) : null}
          <PulsoButton variant="secondary" size="lg" onClick={onVerEnRespuestas}>
            <Table2 size={14} aria-hidden="true" />
            Ver en Respuestas
          </PulsoButton>
        </>
      )}
    >
      <div ref={cuerpo} className="pulso-hz-caso-cuerpo">
        {/* P14 (2026-12-08): abierto sin caso (un enlace sin `foco`) el panel quedaba en blanco (C3). */}
        {lectura.fase === "inactiva" ? (
          <EstadoVacio tamano="normal" icono={<Table2 size={18} />} titulo="Sin caso elegido"
            descripcion="Un caso se abre desde la tabla de casos de un hallazgo." />
        ) : null}
        {lectura.fase === "cargando" ? (
          <>
            <CargaDeBloque label="Leyendo el caso" />
            <div className="pulso-hz-caso-esqueleto" aria-hidden="true">
              <Skeleton forma="card" alto={92} />
              <Skeleton forma="card" alto={320} />
            </div>
          </>
        ) : null}
        {lectura.fase === "error" ? (
          <ErrorBlock
            label="No se pudo leer el caso"
            causa={causaDelError(lectura.mensaje)}
            queda="Las decisiones guardadas no cambiaron."
            identificador={identificadorDelError(lectura.mensaje)}
            acciones={<PulsoButton variant="primary" onClick={lectura.reintentar}>Reintentar</PulsoButton>}
          />
        ) : null}
        {caso ? (
          <>
            {caso.avisos.map((a) => (
              <p key={a.codigo} className="pulso-hz-aviso" data-tono="aviso">{a.texto}</p>
            ))}
            {chips.length ? (
              <Panel noPadding className="pulso-hz-caso-caja" title={`Aparece en ${chips.length === 1 ? "1 hallazgo" : `${formatoConteo(chips.length)} hallazgos`}`}>
                <div className="pulso-hz-en-hallazgos" role="group" aria-label="Hallazgos del caso">
                  {chips.map((c) => (
                    <ChipSeleccion
                      key={c.id}
                      className="pulso-hz-chip-hallazgo"
                      etiqueta={c.nombre}
                      envuelve
                      activo={c.id === resaltado}
                      icono={<i className="pulso-hz-chip-clase" data-clase={c.clase} />}
                      cifra={ROTULO_DE_ESTADO[c.estado]}
                      title={`${c.nombre}. Llevar a su pregunta`}
                      onAlternar={() => {
                        if (!caso) return;
                        suave.current = true;
                        setElegido({ caso: caso.id_caso, regla: c.id });
                        setPulsos((n) => n + 1);
                      }}
                    />
                  ))}
                </div>
              </Panel>
            ) : null}
            {idCaso ? caso.hallazgos.filter((h) => h.roles && Object.keys(h.roles).length > 0).map((h) => (
              <CorreccionDeCatalogo
                key={`correccion-${h.id_regla}-${idCaso}`}
                hallazgo={h}
                idCaso={idCaso}
                baseNombre={baseNombre}
                guardadas={correccionesGuardadas(decisiones, h.id_regla, idCaso)}
                valorActual={valorActual}
                onGuardada={() => {
                  lectura.releer();
                  onCorregida?.();
                }}
              />
            )) : null}
            {!caso.instrumento_leido ? (
              <p className="pulso-hz-aviso" data-tono="aviso">El formulario no se pudo leer: el caso no se puede mostrar por secciones.</p>
            ) : null}
            {secciones.map((s, k) => (
              <Panel
                key={`${s.seccion ?? "sin-seccion"}-${k}`}
                noPadding
                className="pulso-hz-caso-caja"
                title={s.etiqueta ?? s.seccion ?? "Fuera de una sección"}
                actions={<span className="pulso-hz-caso-respondidas">{respondidasDeSeccion(s)}</span>}
              >
                <dl className="pulso-hz-respuestas">
                  {s.variables.map((v) => {
                    const tono = tonoDe.get(v.variable);
                    const origen = etiquetaDeOrigen(v);
                    return (
                      <div
                        key={v.variable}
                        data-variable={v.variable}
                        data-falla={tono}
                        data-actual={delResaltado.has(v.variable) ? "" : undefined}
                        data-estado={v.estado ?? undefined}
                      >
                        <dt>
                          <code>{v.variable}</code>
                          <span>{v.etiqueta ?? v.variable}</span>
                          {origen ? <small className="pulso-hz-origen-respuesta">{origen}</small> : null}
                        </dt>
                        <dd>
                          {tono ? <b className="pulso-hz-falla" data-tono={tono}>{valorDeRespuesta(v)}</b> : valorDeRespuesta(v)}
                          {v.fuera_de_opciones ? <small className="pulso-hz-nota-valor">Fuera de las opciones</small> : null}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </Panel>
            ))}
          </>
        ) : null}
      </div>
    </Sideover>
  );
}
