/**
 * Asistente "Agregar estudio anterior" (ADR 0146 punto 10 y D-6 a): sube el
 * mismo libro agregado por curso-horario que se usa hoy, con Nombre y Año, en
 * cuatro pasos: Archivo, Hoja, Columnas y Revisión.
 *
 * El borrador vive aquí mientras el asistente está abierto (estado efímero);
 * lo que se registra lo guarda el motor con POST /historico/estudios.
 */
import { useEffect, useId, useRef, useState } from "react";
import { RadioDeTarjeta } from "../../../../components/RadioDeTarjeta";
import {
  apiCalcMuestraAsistenciaRequisitos,
  apiCalcMuestraMarcoInspeccionarArchivo,
  type CalcMuestraAsistenciaRequisito,
} from "../../../../api/calcMuestra";
import {
  apiCalcMuestraHistoricoAgregar,
  CalcMuestraHistoricoError,
  type CalcMuestraHistoricoMutacion,
} from "../../../../api/calcMuestraHistorico";
import { apiUpload } from "../../../../api/estudio";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { PulsoInput } from "../../../../components/PulsoInput";
import { StageStepper } from "../../../../components/StageStepper";
import { formatoConteoDe, SIN_CIFRA } from "../../../../lib/formatoNumero";
import { FileUp } from "../../../../vendor/lucide-react";
import {
  BORRADOR_VACIO,
  PASOS_ASISTENTE,
  anioSugerido,
  faltaParaAvanzar,
  hojaSugerida,
  leerAnio,
  nombreSugerido,
  requisitosEnHoja,
  textoErrorAgregar,
  type BorradorEstudio,
  type PasoAsistente,
  type RequisitoLeido,
} from "./asistenteModel";

const COLUMNAS_REQUISITOS: PulsoTableColumna<RequisitoLeido>[] = [
  { id: "campo", encabezado: "Columna que pide el cálculo", ancho: 220, celda: (r) => r.campo, valor: (r) => r.campo },
  {
    id: "columna",
    encabezado: "En la hoja",
    ancho: 260,
    celda: (r) => (r.columna ? r.columna : <span className="cmv2-histv-falta-col">No está entre las columnas leídas</span>),
  },
];

export function AgregarEstudioAsistente({
  panelProps,
  onAgregado,
  onCerrar,
  ocupado,
  setOcupado,
}: {
  /** `data-pulso-panel` del panel direccionable. */
  panelProps?: { "data-pulso-panel": string };
  onAgregado: (m: CalcMuestraHistoricoMutacion) => void;
  onCerrar: () => void;
  ocupado: boolean;
  setOcupado: (accion: string | null) => void;
}) {
  const [paso, setPaso] = useState<PasoAsistente>("archivo");
  const [borrador, setBorrador] = useState<BorradorEstudio>(BORRADOR_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [requisitos, setRequisitos] = useState<CalcMuestraAsistenciaRequisito[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const inicioRef = useRef<HTMLSpanElement>(null);

  // Abierto por dirección (`?panel=agregar-estudio`) o por el botón, el
  // asistente queda a la vista: está debajo de la lista de estudios.
  useEffect(() => {
    const el = inicioRef.current;
    if (!el || typeof el.scrollIntoView !== "function") return;
    const reducido = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "start", behavior: reducido ? "auto" : "smooth" });
  }, []);
  const inputId = useId();

  useEffect(() => {
    let vivo = true;
    void apiCalcMuestraAsistenciaRequisitos()
      .then((r) => { if (vivo) setRequisitos(r.requisitos ?? []); })
      // Información de apoyo: sin ella el paso Columnas lo dice y el motor valida igual.
      .catch(() => undefined);
    return () => { vivo = false; };
  }, []);

  const indice = PASOS_ASISTENTE.findIndex((p) => p.key === paso);
  const falta = faltaParaAvanzar(paso, borrador);
  const hoja = borrador.hojas.find((h) => h.name === borrador.hoja) ?? null;
  const anio = leerAnio(borrador.anio);

  async function subir(file: File) {
    setError(null);
    setOcupado("Subiendo el libro");
    try {
      const subido = await apiUpload(file, "data");
      const insp = await apiCalcMuestraMarcoInspeccionarArchivo(subido.file_id);
      const hojas = insp.inspection.sheets ?? [];
      setBorrador((b) => ({
        ...b,
        fileId: subido.file_id,
        fileName: subido.original_name,
        hojas,
        hoja: hojaSugerida(hojas, insp.inspection.suggested_sheet),
        nombre: b.nombre || nombreSugerido(subido.original_name),
        anio: b.anio || anioSugerido(subido.original_name),
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir el libro.");
    } finally {
      setOcupado(null);
    }
  }

  async function registrar() {
    if (!borrador.fileId || faltaParaAvanzar("revision", borrador)) return;
    setError(null);
    setOcupado("Agregando el estudio");
    try {
      const m = await apiCalcMuestraHistoricoAgregar({
        archivo_file_id: borrador.fileId,
        archivo_sheet: borrador.hoja || undefined,
        nombre: borrador.nombre.trim(),
        anio: anio.anio,
      });
      setBorrador(BORRADOR_VACIO);
      setPaso("archivo");
      onAgregado(m);
    } catch (e) {
      if (e instanceof CalcMuestraHistoricoError) setError(textoErrorAgregar(e.code, e.mensajeMotor));
      else setError(e instanceof Error ? e.message : "No se pudo agregar el estudio.");
    } finally {
      setOcupado(null);
    }
  }

  const etapas = PASOS_ASISTENTE.map((p, i) => ({
    key: p.key,
    label: p.label,
    completed: i < indice,
    disabled: i > indice && PASOS_ASISTENTE.slice(0, i).some((q) => faltaParaAvanzar(q.key, borrador) != null),
    disabledReason: "Completa el paso anterior.",
  }));

  return (
    <Panel
      className="cmv2-histv-panel cmv2-histv-asistente"
      title={
        <span className="cmv2-histv-titulo">
          <FileUp size={15} aria-hidden="true" />
          Agregar estudio anterior
        </span>
      }
      actions={
        <PulsoButton variant="ghost" size="sm" onClick={onCerrar} disabled={ocupado}>
          Cancelar
        </PulsoButton>
      }
      aria-label="Agregar estudio anterior"
      {...panelProps}
    >
      <span ref={inicioRef} className="cmv2-histv-ancla" aria-hidden="true" />
      <StageStepper
        stages={etapas}
        currentStage={paso}
        onStageChange={(k) => setPaso(k)}
        ariaLabel="Pasos para agregar un estudio anterior"
        className="cmv2-histv-pasos"
      />

      <div className="cmv2-histv-paso" data-qa-geometry-capacity="owned">
        {paso === "archivo" ? (
          <div className="cmv2-histv-paso-archivo">
          <div className="cmv2-histv-archivo">
            <div>
              <strong>Libro del estudio</strong>
              <p>El libro agregado por curso-horario, con sus hojas opcionales de diseño y cuotas (xlsx, xls o csv).</p>
              {borrador.fileName ? <p className="cmv2-histv-elegido">{borrador.fileName}</p> : null}
            </div>
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="cmv2-histv-oculto"
              onChange={(ev) => {
                const file = ev.target.files?.[0];
                ev.target.value = "";
                if (file) void subir(file);
              }}
            />
            <PulsoButton variant="primary" size="sm" disabled={ocupado} onClick={() => inputRef.current?.click()}>
              {borrador.fileId ? "Elegir otro archivo" : "Elegir archivo"}
            </PulsoButton>
          </div>
          <PulsoFieldRow geometryGroup="calc-muestra/historico-asistente-campos" className="cmv2-histv-campos">
          <PulsoField label="Nombre">
            <PulsoInput
              size="sm"
              value={borrador.nombre}
              onChange={(ev) => setBorrador((b) => ({ ...b, nombre: ev.target.value }))}
              invalid={Boolean(borrador.fileId) && !borrador.nombre.trim()}
            />
          </PulsoField>
          <PulsoField label="Año" error={anio.valido ? undefined : "Cuatro cifras, por ejemplo 2025."}>
            <PulsoInput
              size="sm"
              numeric
              inputMode="numeric"
              maxLength={4}
              value={borrador.anio}
              onChange={(ev) => setBorrador((b) => ({ ...b, anio: ev.target.value }))}
              invalid={!anio.valido}
            />
          </PulsoField>
          </PulsoFieldRow>
          </div>
        ) : null}

        {paso === "hoja" ? (
          borrador.hojas.length === 0 ? (
            <p className="cmv2-histv-nota">El archivo es una sola tabla: no hay hojas que elegir.</p>
          ) : (
            <fieldset className="cmv2-histv-hojas">
              <legend>Hoja con las aulas aplicadas</legend>
              {borrador.hojas.map((h) => (
                <label key={h.name} className="cmv2-histv-hoja" data-elegida={h.name === borrador.hoja || undefined}>
                  <RadioDeTarjeta
                    name={`${inputId}-hoja`}
                    value={h.name}
                    checked={h.name === borrador.hoja}
                    onChange={() => setBorrador((b) => ({ ...b, hoja: h.name }))}
                  />
                  <span>
                    <strong>{h.name}</strong>
                    <span className="cmv2-histv-hoja-datos">
                      {h.rows_preview != null ? <small>{formatoConteoDe(h.rows_preview, "fila")}</small> : null}
                      {h.columns != null ? <small>{formatoConteoDe(h.columns, "columna")}</small> : null}
                      {h.role_label ? <small>{h.role_label}</small> : null}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
          )
        ) : null}

        {paso === "columnas" ? (
          requisitos.length === 0 ? (
            <p className="cmv2-histv-nota">No se pudo leer la lista de columnas que pide el cálculo; se revisan al agregar el estudio.</p>
          ) : (
            <PulsoTable<RequisitoLeido>
              columnas={COLUMNAS_REQUISITOS}
              filas={requisitosEnHoja(requisitos, hoja?.columns_sample ?? [])}
              idDeFila={(r) => r.campo}
              ariaLabel="Columnas que pide el cálculo"
              densidad="compacta"
            />
          )
        ) : null}

        {paso === "revision" ? (
          <dl className="cmv2-histv-resumen">
            <dt>Nombre</dt>
            <dd>{borrador.nombre.trim() || SIN_CIFRA}</dd>
            <dt>Año</dt>
            <dd>{anio.anio ?? "Sin año"}</dd>
            <dt>Archivo</dt>
            <dd>{borrador.fileName || SIN_CIFRA}</dd>
            <dt>Hoja</dt>
            <dd>{borrador.hoja || "Tabla única"}</dd>
          </dl>
        ) : null}
      </div>

      {error ? <p className="cmv2-histv-aviso" role="alert">{error}</p> : null}

      <div className="cmv2-histv-pie">
        <PulsoButton
          variant="secondary"
          size="sm"
          disabled={indice === 0 || ocupado}
          onClick={() => setPaso(PASOS_ASISTENTE[Math.max(0, indice - 1)].key)}
        >
          Anterior
        </PulsoButton>
        {paso === "revision" ? (
          <PulsoButton variant="primary" size="sm" disabled={ocupado || falta != null} onClick={() => void registrar()}>
            Agregar estudio
          </PulsoButton>
        ) : (
          <PulsoButton
            variant="primary"
            size="sm"
            disabled={ocupado || falta != null}
            title={falta ?? undefined}
            onClick={() => setPaso(PASOS_ASISTENTE[Math.min(PASOS_ASISTENTE.length - 1, indice + 1)].key)}
          >
            Siguiente
          </PulsoButton>
        )}
        {falta ? <small className="cmv2-histv-falta">{falta}</small> : null}
      </div>
    </Panel>
  );
}
