// Carga, Bases (una base): lo que se sabe del archivo de respuestas ya cargado.
// Las cifras arriba, lo que pide una decisión en seguida, y el detalle (ajustes
// al leer, columnas) plegado en filas con su conteo. Si se acaba de reemplazar,
// arriba va qué cambió y el paso que sigue.
//
// Las descargas van por el kit de entregables (ADR 0133): los botones .xlsx,
// .csv y .sav sólo se deshabilitan mientras se prepara la base y el contenedor,
// en bloque bajo su línea, muestra la espera, el archivo o la causa del fallo.

import type { ReactNode } from "react";
import type { CambiosDeRespuestas } from "../../api/estudio";
import type { apiCargaData, NormalizedExportFormat } from "../../api/xlsformEditor";
import { Alert } from "../../components/Alert";
import { CifrasEnTarjeta, type CifraEnTarjeta } from "../../components/CifrasEnTarjeta";
import { ContenedorEntregable } from "../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../components/entregables/useGeneracion";
import { PulsoButton } from "../../components/PulsoButton";
import { formatoConteo } from "../../lib/formatoNumero";
import { ChevronRight, Download } from "../../vendor/lucide-react";
import { CambiosDeRespuestasAviso } from "./fuentes/CambiosDeRespuestasAviso";
import { baseLeidaConFormulario, gruposDeAjustes, lecturaDeCompatibilidad, tipoLegible } from "./respuestasResumenModel";
import "./fuentes/basesDelEstudio.css";
import "./pestanas/tarjetaSubida.css";

export type DataPreview = Awaited<ReturnType<typeof apiCargaData>>["preview"];

function Plegable({ rotulo, cuantos, children }: { rotulo: string; cuantos: number; children: ReactNode }) {
  return (
    <details>
      <summary>
        <ChevronRight size={14} className="pulso-subida-chevron" aria-hidden="true" />
        <span>{rotulo}</span>
        <b>{formatoConteo(cuantos)}</b>
      </summary>
      <div className="pulso-subida-detalle">{children}</div>
    </details>
  );
}

export function RespuestasResumen({
  preview,
  cambios,
  onCerrarCambios,
  mapeo,
  exportar,
}: {
  preview: DataPreview;
  cambios: CambiosDeRespuestas | null;
  onCerrarCambios: () => void;
  /** Mapeo de códigos: `null` si no aplica. */
  mapeo: { pendiente: boolean; onRevisar: () => void } | null;
  /** Descargas de la base preparada: `null` si aún no se pueden ofrecer. `generar` devuelve el archivo del motor. */
  exportar: { disabled: boolean; generar: (format: NormalizedExportFormat) => Promise<unknown> } | null;
}) {
  const base = useGeneracion({ titulo: "Base preparada", modulo: "Procesamiento", articulo: "la" });
  const preparando = base.estado.fase === "en_curso";
  const lectura = lecturaDeCompatibilidad(preview.compatibilidad);
  const ajustes = gruposDeAjustes(preview.normalizacion ?? null);
  const nAjustes = ajustes.reduce((n, g) => n + g.filas.length, 0);
  const cifras: CifraEnTarjeta[] = [
    { id: "respuestas", rotulo: "Respuestas", valor: formatoConteo(preview.n_filas) },
    ...(lectura?.preguntas
      ? [{
          id: "preguntas",
          rotulo: "Preguntas del formulario",
          valor: formatoConteo(lectura.preguntas.leidas),
          de: lectura.preguntas.total,
          tono: lectura.ok ? undefined : ("aviso" as const),
        }]
      : []),
    lectura
      ? { id: "ajenas", rotulo: "Columnas fuera del formulario", valor: formatoConteo(lectura.ajenas) }
      : { id: "columnas", rotulo: "Columnas", valor: formatoConteo(preview.n_columnas) },
  ];
  return (
    <>
      {cambios ? <CambiosDeRespuestasAviso cambios={cambios} onCerrar={onCerrarCambios} /> : null}

      <CifrasEnTarjeta cifras={cifras} grupo="carga/subida-cifras-respuestas" />

      {lectura?.faltantes ? <Alert kind={lectura.ok ? "warn" : "error"}>{lectura.faltantes}</Alert> : null}
      {baseLeidaConFormulario(preview) ? null : <Alert>La base se prepara al cargar el formulario.</Alert>}

      {mapeo ? (
        <Alert
          kind={mapeo.pendiente ? "warn" : "info"}
          acciones={(
            <PulsoButton variant="secondary" size="sm" onClick={mapeo.onRevisar}>
              {mapeo.pendiente ? "Revisar" : "Ver mapeo"}
            </PulsoButton>
          )}
        >
          {mapeo.pendiente
            ? "Las mismas etiquetas vienen con códigos distintos. Confirma cómo ajustarlas antes de validar."
            : "Mapeo de códigos confirmado para estas respuestas."}
        </Alert>
      ) : null}

      <div className="pulso-subida-filas">
        {nAjustes > 0 ? (
          <Plegable rotulo="Ajustes al leer la base" cuantos={nAjustes}>
            {ajustes.map((g) => (
              <section key={g.id} className="pulso-subida-grupo">
                <h4>{g.titulo} ({formatoConteo(g.filas.length)})</h4>
                <dl>{g.filas.map((f) => <div key={f.variable}><dt>{f.variable}</dt><dd>{f.detalle}</dd></div>)}</dl>
              </section>
            ))}
          </Plegable>
        ) : null}
        {preview.columnas.length > 0 ? (
          <Plegable rotulo="Columnas de la base" cuantos={preview.columnas.length}>
            <ul className="pulso-subida-columnas">
              {preview.columnas.map((c, i) => (
                <li key={i} data-ajena={c.origen === "extra" ? "" : undefined}>
                  <span>{c.nombre}</span>
                  <small>{c.origen === "extra" ? "fuera del formulario" : tipoLegible(c.tipo)}</small>
                </li>
              ))}
            </ul>
          </Plegable>
        ) : null}
        {exportar ? (
          <>
            <p className="pulso-resp-descargas">
              <span>Descargar la base preparada</span>
              {(["xlsx", "csv", "sav"] as NormalizedExportFormat[]).map((format) => (
                <PulsoButton
                  key={format}
                  variant="ghost"
                  size="sm"
                  disabled={exportar.disabled || preparando}
                  onClick={() => { void base.ejecutar(() => exportar.generar(format), { formato: format }); }}
                >
                  <Download size={12} aria-hidden="true" />.{format}
                </PulsoButton>
              ))}
            </p>
            <ContenedorEntregable estado={base.estado} forma="bloque" onCerrar={base.cerrar} />
          </>
        ) : null}
      </div>
    </>
  );
}
