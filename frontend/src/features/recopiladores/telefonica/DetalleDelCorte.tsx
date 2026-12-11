// El corte elegido en el cronograma: su estado, cuántos casos eligió Monitoreo y por qué entra cada uno, y
// la base del supervisor (Excel o Sheets, como la supervisión de antes). Con el libro aparte, "Generar y subir a
// Drive" (etapa 7) crea la base del corte en la carpeta del estudio; ya en un Sheets, "Abrir en Drive". "Marcar
// casos en Monitoreo" lleva por dirección a Monitoreo, Control › Supervisión.
//
// Contrato de Superficie: miembro del grupo de la pestaña; el resumen y los casos son
// `material-campo/telefonica/supervision/corte` (intrinsic). La tabla es del kit y es dueña de su scroll.

import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { useHref, useNavigate } from "react-router-dom";

import {
  apiTelefonicaSupervisionCasos,
  apiTelefonicaSupervisionExcel,
  apiTelefonicaSupervisionSheets,
  apiTelefonicaSupervisionSheetsDrive,
  type CasoDeSupervision,
  type CasosDelCorte,
  type DondeVaLaBase,
  type EstadoDeCorte,
} from "../../../api/materialTelefonicaSupervision";
import type { SupervisionEnSheets } from "../../../api/materialSupervision";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { EstadoChip } from "../../../components/EstadoChip";
import { Panel } from "../../../components/Panel";
import { PulsoButton, PulsoButtonEnlace } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoTable, PULSO_TABLE_ALTO_FILA, type PulsoTableColumna } from "../../../components/PulsoTable";
import { formatoConteo } from "../../../lib/formatoNumero";
import { serializarDireccion } from "../../../lib/navegacion/direccion";
import { Activity, CalendarDays, ExternalLink, FileSpreadsheet, ShieldCheck, Trash2, UploadCloud } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { direccionElegirCasos, PasosDelCorte, type PasoDelCorte } from "./PasosDelCorte";
import {
  rangoCorto,
  rotuloDelEstado,
  rotuloDeMotivo,
  sePuedeGenerar,
  TONO_DE_ESTADO,
  TONO_DE_MOTIVO,
  tituloDelCorte,
  type CorteConNombre,
} from "./modeloCortes";
import { FalloEnDrive, ResultadoEnDrive, useSubirADrive } from "./SubirADrive";
import { fechaConHora } from "../../../lib/formatoFecha";

/** Monitoreo, Control › Supervisión del perfil telefónico: donde se ven y se marcan los casos. */
export const A_MONITOREO_SUPERVISION = serializarDireccion({ modulo: "monitoreo", modo: "telefonico", seccion: "control", pestana: "supervision" });
/** En el multiactor la supervisión es la sub-vista de Control › Calidad. */
const A_MONITOREO_SUPERVISION_MULTIACTOR = serializarDireccion({ modulo: "monitoreo", modo: "acreditacion", seccion: "control", pestana: "calidad", panel: "supervision" });

const COLUMNAS_DE_CASOS: readonly PulsoTableColumna<CasoDeSupervision>[] = [
  { id: "caso", encabezado: "Caso", ancho: 150, celda: (c) => <b>{c.llave}</b>, valor: (c) => c.llave },
  { id: "operador", encabezado: "Operador", ancho: 200, celda: (c) => c.responsable || "Sin operador", valor: (c) => c.responsable },
  {
    id: "motivo",
    encabezado: "Por qué entra",
    ancho: 360,
    celda: (c) => <EstadoChip label={rotuloDeMotivo(c.motivo, c.detalle)} tone={c.motivo ? TONO_DE_MOTIVO[c.motivo] : "neutral"} />,
    valor: (c) => rotuloDeMotivo(c.motivo, c.detalle),
  },
];

const ACCION_EN_SHEETS = { sembrada: "creada", respetada: "ya existía, sin tocar" } as const;

function mensaje(e: unknown, porDefecto: string): string {
  return e instanceof Error ? e.message.replace(/ · E_[A-Z_]+$/, "") : porDefecto;
}

/** Cambiar las fechas o quitar el corte: solo mientras Monitoreo no eligió sus casos ni se generó su base. */
export type EdicionDelCorte = { ocupado: boolean; onCambiarFechas: () => void; onQuitar: () => void };

type Props = {
  campaignId: string;
  corte: CorteConNombre;
  estado: EstadoDeCorte;
  libro: DondeVaLaBase;
  edicion?: EdicionDelCorte | null;
  /** Multiactor: el público de la campaña telefónica (su supervisión vive en Control › Calidad). */
  publico?: string | null;
};

export function DetalleDelCorte({ campaignId, corte, estado, libro, edicion = null, publico = null }: Props) {
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const navigate = useNavigate();
  const aMonitoreo = publico ? A_MONITOREO_SUPERVISION_MULTIACTOR : A_MONITOREO_SUPERVISION;
  const aElegir = direccionElegirCasos(campaignId, corte.id, publico);
  const hrefMonitoreo = useHref(aMonitoreo);
  const hrefElegir = useHref(aElegir);
  const [casos, setCasos] = useState<CasosDelCorte | null>(null);
  const [errorCasos, setErrorCasos] = useState("");
  const conCasos = (corte.casos ?? 0) > 0;

  useEffect(() => {
    setCasos(null);
    setErrorCasos("");
    if (!conCasos) return undefined;
    let vigente = true;
    apiTelefonicaSupervisionCasos(campaignId, corte.id)
      .then((r) => { if (vigente) setCasos(r); })
      .catch((e: unknown) => { if (vigente) setErrorCasos(mensaje(e, "No se pudieron leer los casos del corte.")); });
    return () => { vigente = false; };
  }, [campaignId, corte.id, conCasos]);

  const gen = useGeneracion({ titulo: `Base del supervisor, ${corte.nombre}`, modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "la" });
  const enCurso = gen.estado.fase === "en_curso";
  const puedeGenerar = sePuedeGenerar(corte, estado);
  const generar = () => { void gen.ejecutar(() => apiTelefonicaSupervisionExcel(campaignId, corte.id)); };
  // Drive solo con el libro aparte: con la base dentro, su pestaña va en el libro de barrido (BaseEnSheets).
  const subir = useCallback(() => apiTelefonicaSupervisionSheetsDrive(campaignId, corte.id), [campaignId, corte.id]);
  const drive = useSubirADrive(subir);
  const conDrive = libro === "aparte";
  const enDrive = drive.hecho?.url || (corte.generada?.tipo === "sheets" ? corte.generada.url : "");

  const irA = (destino: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(destino);
  };

  const m = corte.por_motivo;
  const filas = casos?.casos ?? [];
  const elegidos = corte.casos !== null;
  const generada = estado === "generada" || estado === "subida";
  const cerrado = estado !== "proximo" && estado !== "en_curso";

  const accionesDeLaBase = (
    <>
      {conDrive && enDrive ? (
        <PulsoButtonEnlace variant="secondary" size="sm" href={enDrive} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={14} aria-hidden /> Abrir en Drive
        </PulsoButtonEnlace>
      ) : conDrive ? (
        <PulsoButton
          variant={puedeGenerar && !generada ? "primary" : "secondary"}
          size="sm"
          disabled={!puedeGenerar || drive.ocupado}
          aria-busy={drive.ocupado}
          title={puedeGenerar ? undefined : "La base se genera cuando el corte tiene sus casos"}
          onClick={drive.ejecutar}
        >
          <UploadCloud size={14} aria-hidden /> {drive.ocupado ? "Subiendo a Drive" : "Generar y subir a Drive"}
        </PulsoButton>
      ) : null}
      <PulsoButton
        variant={!conDrive && puedeGenerar && !generada ? "primary" : "secondary"}
        size="sm"
        disabled={!puedeGenerar || enCurso}
        title={puedeGenerar ? undefined : "La base se genera cuando el corte tiene sus casos"}
        onClick={generar}
      >
        <FileSpreadsheet size={14} aria-hidden /> {conDrive ? "Descargar Excel" : "Generar base"}
      </PulsoButton>
    </>
  );

  const pasos: PasoDelCorte[] = [
    {
      titulo: "Fechas",
      estado: "hecho",
      detalle: `Encuestas del ${rangoCorto(corte)}. ${rotuloDelEstado(corte, estado)}.`,
      accion: edicion ? (
        confirmarQuitar ? (
          <div className="rec-sup-editar" role="group" aria-label={`Fechas del ${corte.nombre}`}>
            <PulsoButton variant="danger" confirm size="sm" disabled={edicion.ocupado} onClick={() => { setConfirmarQuitar(false); edicion.onQuitar(); }}>
              <Trash2 size={14} aria-hidden /> Quitar
            </PulsoButton>
            <PulsoButton variant="secondary" size="sm" onClick={() => setConfirmarQuitar(false)}>Cancelar</PulsoButton>
          </div>
        ) : (
          <div className="rec-sup-editar" role="group" aria-label={`Fechas del ${corte.nombre}`}>
            <PulsoButton variant="secondary" size="sm" disabled={edicion.ocupado} onClick={edicion.onCambiarFechas}>
              <CalendarDays size={14} aria-hidden /> Cambiar fechas
            </PulsoButton>
            <PulsoButton variant="ghost" size="sm" disabled={edicion.ocupado} onClick={() => setConfirmarQuitar(true)}>
              <Trash2 size={14} aria-hidden /> Quitar el corte
            </PulsoButton>
          </div>
        )
      ) : undefined,
    },
    {
      titulo: "Casos",
      estado: elegidos ? "hecho" : cerrado ? "ahora" : "despues",
      detalle: elegidos && m
        ? `${formatoConteo(corte.casos ?? 0)} ${corte.casos === 1 ? "caso" : "casos"}: ${formatoConteo(m.sospecha)} ${m.sospecha === 1 ? "sospechoso" : "sospechosos"}, ${formatoConteo(m.marcado)} ${m.marcado === 1 ? "marcado" : "marcados"} y ${formatoConteo(m.sorteo)} al azar.`
        : elegidos
          ? `${formatoConteo(corte.casos ?? 0)} ${corte.casos === 1 ? "caso" : "casos"}.`
          : "Se eligen en Monitoreo con \"Nueva ronda\" sobre este corte: los sospechosos, los marcados, los que elijas a mano y una parte al azar por operador."
            + (cerrado ? "" : " Conviene esperar a que terminen sus encuestas."),
      accion: elegidos ? (
        <PulsoButtonEnlace variant="secondary" size="sm" href={hrefMonitoreo} onClick={irA(aMonitoreo)}>
          <Activity size={14} aria-hidden /> Ver en Monitoreo
        </PulsoButtonEnlace>
      ) : (
        <PulsoButtonEnlace variant={cerrado ? "primary" : "secondary"} size="sm" href={hrefElegir} onClick={irA(aElegir)}>
          <Activity size={14} aria-hidden /> Elegir los casos en Monitoreo
        </PulsoButtonEnlace>
      ),
    },
    {
      titulo: "Base del supervisor",
      estado: generada ? "hecho" : puedeGenerar ? "ahora" : "despues",
      detalle: corte.generada
        ? `Generada ${fechaConHora(corte.generada.en) || corte.generada.en || ""}, ${libro === "dentro" ? "dentro del libro de la ronda" : "en un libro aparte"}.`.replace(" ,", ",")
        : `Un Excel o un Sheets con los casos del corte, ${libro === "dentro" ? "dentro del libro de la ronda" : "en un libro aparte"}.`,
      accion: elegidos ? accionesDeLaBase : undefined,
    },
    {
      titulo: "Resultados",
      estado: generada ? "ahora" : "despues",
      detalle: "El supervisor llena Observaciones, Estatus de la llamada y Veredicto; Monitoreo los lee en su Supervisión al actualizar.",
    },
  ];

  return (
    <Panel
      className="rec-tel-tarjeta rec-sup-panel"
      data-entra="sube"
      data-qa-geometry-member
      title={<><ShieldCheck size={16} aria-hidden /> {tituloDelCorte(corte)}</>}
    >
      <PasosDelCorte pasos={pasos} />
      <div className="rec-sup-corte" data-qa-geometry-group="material-campo/telefonica/supervision/corte" data-qa-geometry-contract="intrinsic">
        <dl className="rec-sup-kv" data-qa-geometry-member>
          <dt>Estado</dt>
          <dd><EstadoChip label={rotuloDelEstado(corte, estado)} tone={TONO_DE_ESTADO[estado]} /></dd>
          <dt>Casos a supervisar</dt>
          <dd>{corte.casos === null ? "Monitoreo los elige al cerrar el corte" : formatoConteo(corte.casos)}</dd>
          {m ? (
            <>
              <dt>Por selección aleatoria</dt>
              <dd>{formatoConteo(m.sorteo)}, entre las efectivas de cada operador</dd>
              <dt>Sospechosos</dt>
              <dd>{formatoConteo(m.sospecha)}, entran siempre</dd>
              <dt>Marcados en Monitoreo</dt>
              <dd>{formatoConteo(m.marcado)}, entran siempre</dd>
            </>
          ) : null}
          <dt>Quién lo definió</dt>
          <dd>{corte.origen === "monitoreo" ? "Lo mandó Monitoreo con sus casos ya elegidos" : "Material, con sus fechas"}</dd>
          <dt>Dónde va la base</dt>
          <dd>{libro === "dentro" ? "Dentro del libro de la ronda" : "En un libro aparte"}</dd>
          {corte.generada ? (
            <>
              <dt>Base generada</dt>
              <dd>{fechaConHora(corte.generada.en) || corte.generada.en || "Sin fecha"}</dd>
            </>
          ) : null}
        </dl>

        <div className="rec-sup-casos" data-qa-geometry-member>
          {conCasos ? (
            <>
              {errorCasos ? <p className="rec-terr-error" role="alert">{errorCasos}</p> : null}
              {casos?.causa ? <p className="rec-terr-nota" role="status">{casos.causa}</p> : null}
              {!casos && !errorCasos ? <p className="rec-terr-nota" role="status">Leyendo los casos del corte</p> : null}
              {casos && !casos.causa ? (
                <PulsoTable
                  columnas={COLUMNAS_DE_CASOS}
                  filas={filas}
                  idDeFila={(c) => c.llave}
                  ariaLabel={`Casos del ${corte.nombre}`}
                  densidad="compacta"
                  altoMaximo={Math.min(520, (filas.length + 1) * PULSO_TABLE_ALTO_FILA.compacta + 40)}
                  vacio="Monitoreo no publicó los casos de este corte."
                />
              ) : null}
              <p className="rec-terr-nota">
                Los casos se eligen en Monitoreo; aquí llegan con su motivo.
              </p>
            </>
          ) : (
            <p className="rec-terr-nota rec-sup-sin-casos">
              Todavía sin casos: se eligen en el paso 2.
            </p>
          )}
        </div>
      </div>

      {drive.fallo ? <FalloEnDrive fallo={drive.fallo} /> : null}
      {drive.hecho ? <ResultadoEnDrive resultado={drive.hecho} /> : null}
      <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
      {puedeGenerar ? <BaseEnSheets campaignId={campaignId} corte={corte} libro={libro} /> : null}
    </Panel>
  );
}

/** La pestaña del corte en el Sheets de supervisión (o en el del barrido, con la base dentro del libro). */
function BaseEnSheets({ campaignId, corte, libro }: { campaignId: string; corte: CorteConNombre; libro: DondeVaLaBase }) {
  const [enlace, setEnlace] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState<SupervisionEnSheets | null>(null);
  const construir = () => {
    setOcupado(true);
    setError("");
    apiTelefonicaSupervisionSheets(campaignId, corte.id, libro === "dentro" ? "" : enlace)
      .then(setHecho)
      .catch((e: unknown) => setError(mensaje(e, "No se pudo construir la base en el Sheets.")))
      .finally(() => setOcupado(false));
  };
  return (
    <div className="rec-sup-sheets">
      <div className="rec-terr-fila">
        {libro === "aparte" ? (
          <PulsoInput
            size="sm"
            aria-label="Enlace del Sheets de supervisión"
            placeholder="Vacío: el que ya está guardado"
            value={enlace}
            onChange={(e) => setEnlace(e.target.value)}
            disabled={ocupado}
          />
        ) : null}
        <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={construir}>
          {ocupado ? "Construyendo" : libro === "dentro" ? "Construir en el Sheets del barrido" : "Construir en el Sheets"}
        </PulsoButton>
      </div>
      {hecho ? (
        <div className="rec-terr-nota" role="status">
          <ul className="rec-tel-lista">
            {hecho.hojas.map((h) => (
              <li key={h.hoja}>
                {h.hoja}: {ACCION_EN_SHEETS[h.accion]}{h.accion === "sembrada" && h.filas ? ` (${formatoConteo(h.filas)} ${h.filas === 1 ? "fila" : "filas"})` : ""}
              </li>
            ))}
          </ul>
          <a href={hecho.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} aria-hidden /> Abrir el Sheets</a>
        </div>
      ) : null}
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </div>
  );
}
