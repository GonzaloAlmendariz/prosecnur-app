// Material de campo > Correo > Entrega > Cronograma del estudio (ADR 0155 §5): los envíos de todas las campañas
// del estudio. Una fila por envío, con los públicos a los que llega, y una columna por día con envío: la marca dice
// si va a todos los públicos o si su fecha ya pasó sin que conste. "Descargar Excel" baja las mismas filas en el
// formato de semanas que se manda al cliente.
//
// Contrato de Superficie: C1, el panel declara su grupo intrínseco; C2, las filas de envío comparten alto; C3, sin
// envíos el vacío vive en su caja (EstadoVacio); C4, la grilla es dueña de su desplazamiento horizontal cuando los
// días no caben y el panel de la pestaña es el de scroll vertical. Las celdas de día son un dibujo y van exentas.

import { useCallback, useEffect, useState, type CSSProperties } from "react";

import { apiMaterialCorreoCronograma, apiMaterialCorreoCronogramaExcel, type CronogramaDeEnvios as Cronograma } from "../../../api/materialCorreoCronograma";
import { mensajeDeError } from "../../../components/errorPresentation";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteoDe } from "../../../lib/formatoNumero";
import { AlertTriangle, CalendarDays, Download, Table2 } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { hoyIso } from "../telefonica/modeloCortes";
import { CalendarioAcademico } from "./CalendarioAcademico";
import { fechasConEvento, nombresEnFecha } from "./modeloCalendario";
import { detalleDeLaMarca, diasConEnvio, marcaDeLaFila, marcasUsadas, ROTULO_DE_MARCA } from "./modeloCronograma";
import "./cronograma.css";

type Lectura = { fase: "leyendo" } | { fase: "error"; causa: string } | { fase: "lista"; cronograma: Cronograma };

type Props = { onListo?: (listo: boolean) => void };

export function CronogramaDeEnvios({ onListo }: Props) {
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const gen = useGeneracion({ titulo: "Cronograma de envíos", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "el" });

  const leer = useCallback(async () => {
    try {
      setLectura({ fase: "lista", cronograma: await apiMaterialCorreoCronograma() });
    } catch (e) {
      setLectura({ fase: "error", causa: mensajeDeError(e, "No se pudo leer el cronograma.") });
    }
  }, []);
  useEffect(() => { void leer(); }, [leer]);
  useEffect(() => { onListo?.(lectura.fase !== "leyendo"); }, [lectura.fase, onListo]);
  useEffect(() => () => onListo?.(false), [onListo]);

  const cronograma = lectura.fase === "lista" ? lectura.cronograma : null;
  const hayDias = Boolean(cronograma?.dias.length);

  const descargar = (
    <PulsoButton
      variant="primary"
      size="sm"
      disabled={!hayDias || gen.estado.fase === "en_curso"}
      onClick={() => { void gen.ejecutar(() => apiMaterialCorreoCronogramaExcel()); }}
    >
      <Download size={14} aria-hidden /> Descargar Excel
    </PulsoButton>
  );

  return (
    <Panel
      className="rec-env"
      title={<><CalendarDays size={16} aria-hidden /> Cronograma de envíos</>}
      actions={descargar}
      data-qa-geometry-group="material-campo/correo/entrega/cronograma"
      data-qa-geometry-contract="intrinsic"
    >
      {lectura.fase === "leyendo" ? <p className="rec-env-estado" role="status">Leyendo el cronograma</p> : null}
      {lectura.fase === "error" ? (
        <div className="rec-vacio-sin-plan" data-qa-geometry-capacity="owned">
          <EstadoVacio tamano="normal" icono={<AlertTriangle size={20} aria-hidden />} titulo="No se pudo leer el cronograma" descripcion={lectura.causa} />
        </div>
      ) : null}
      {cronograma ? <Contenido cronograma={cronograma} /> : null}
      {/* Tras guardar se relee el cronograma entero: los avisos ("Falta el calendario", "cae en un feriado") salen de ahí. */}
      {cronograma ? <CalendarioAcademico calendario={cronograma.calendario_academico} onGuardado={(c) => { if (c) setLectura({ fase: "lista", cronograma: { ...cronograma, calendario_academico: c } }); void leer(); }} /> : null}
      <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
    </Panel>
  );
}

function Contenido({ cronograma, hoy = hoyIso() }: { cronograma: Cronograma; hoy?: string }) {
  const { resumen } = cronograma;
  if (!cronograma.dias.length) {
    const sinFecha = resumen.envios > 0;
    return (
      <div className="rec-vacio-sin-plan" data-qa-geometry-capacity="owned">
        <EstadoVacio
          tamano="normal"
          icono={<Table2 size={20} aria-hidden />}
          titulo={sinFecha ? "Ningún envío tiene fecha" : "Sin envíos"}
          descripcion={sinFecha
            ? `${formatoConteoDe(resumen.envios, "envío")} sin fecha prevista. La fecha se pone en Envíos, dentro del editor de cada campaña.`
            : "El estudio no tiene campañas de correo. Se crean desde la lista de campañas."}
        />
      </div>
    );
  }
  const dias = diasConEnvio(cronograma);
  const leyenda = marcasUsadas(cronograma);
  const eventos = cronograma.calendario_academico.eventos;
  const conEvento = fechasConEvento(dias.map((d) => d.fecha), eventos);
  const estilo = { "--rec-env-dias": dias.length } as CSSProperties;
  // El backend ya incluye el aviso del calendario entre sus avisos; se muestra una sola vez.
  const aviso = cronograma.calendario_academico.disponible ? null : cronograma.calendario_academico.aviso;
  const avisos = aviso && !cronograma.avisos.includes(aviso) ? [...cronograma.avisos, aviso] : cronograma.avisos;
  return (
    <>
      <p className="rec-env-resumen">
        {[
          formatoConteoDe(resumen.campanas, "campaña"),
          formatoConteoDe(resumen.invitaciones, "invitación", "invitaciones"),
          formatoConteoDe(resumen.recordatorios, "recordatorio"),
        ].join(", ")}
      </p>
      <div className="rec-env-grilla" style={estilo} role="group" aria-label="Cronograma de envíos">
        <div className="rec-cro-fila rec-env-dias" aria-hidden data-qa-geometry-exento="cabecera de días">
          <span className="rec-env-esquina">Envío</span>
          {dias.map((d, i) => (
            <span key={d.fecha} className={claseDelDia(d, conEvento, hoy)} title={conEvento.has(d.fecha) ? `${d.fecha}, ${nombresEnFecha(d.fecha, eventos)}` : d.fecha}>
              <span>{i === 0 || dias[i - 1].fecha.slice(0, 7) !== d.fecha.slice(0, 7) ? mesDe(d.fecha) : ""}</span>
              <span>{d.letra}</span>
              <span>{d.dia}</span>
            </span>
          ))}
        </div>
        <div data-qa-geometry-group="material-campo/correo/entrega/cronograma/filas" data-qa-geometry-contract="equal">
          {cronograma.filas.map((f, n) => {
            const marca = marcaDeLaFila(f);
            const detalle = detalleDeLaMarca(f);
            return (
              <div key={`${f.fecha ?? "sin-fecha"}-${f.nombre}-${n}`} className="rec-cro-fila rec-env-actividad" data-qa-geometry-member>
                <span className="rec-env-nombre">
                  <b title={f.nombre}>{f.nombre}</b>
                  <span title={f.publicos_rotulo}>{f.publicos_rotulo}</span>
                </span>
                {dias.map((d) => (
                  <span key={d.fecha} className={`rec-env-dia ${claseDelDia(d, conEvento, hoy)}`.trim()} aria-hidden data-qa-geometry-exento="celdas de día">
                    {marca && d.fecha === f.fecha ? <span className="rec-env-marca" data-marca={marca} title={`${d.fecha}, ${detalle}`} /> : null}
                  </span>
                ))}
                {marca ? null : <span className="rec-env-sin-fecha">Sin fecha prevista</span>}
                <span className="pulso-sr-only">{f.fecha ? `${f.fecha}, ${detalle}` : detalle}</span>
              </div>
            );
          })}
        </div>
      </div>
      {leyenda.length || conEvento.size ? (
        <ul className="rec-env-leyenda" aria-label="Marcas del cronograma">
          {leyenda.map((t) => (
            <li key={t}><span className="rec-env-muestra" data-marca={t} aria-hidden />{ROTULO_DE_MARCA[t]}</li>
          ))}
          {conEvento.size ? <li><span className="rec-env-muestra rec-env-muestra-evento" aria-hidden />Fecha del calendario académico</li> : null}
        </ul>
      ) : null}
      {avisos.map((t) => <p key={t} className="rec-env-aviso">{t}</p>)}
    </>
  );
}

/** "nov" de una fecha AAAA-MM-DD. */
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const mesDe = (fecha: string) => MESES[Number(fecha.slice(5, 7)) - 1] ?? "";

/** Fin de semana, fecha del calendario académico y hoy: la misma clase en la cabecera y en cada fila. */
function claseDelDia(d: { fecha: string; fin_de_semana: boolean }, conEvento: ReadonlySet<string>, hoy: string): string {
  return [d.fin_de_semana ? "is-fin" : "", conEvento.has(d.fecha) ? "is-evento" : "", d.fecha === hoy ? "is-hoy" : ""].filter(Boolean).join(" ");
}
