// El XLSForm final. `XlsformFinal`: el botón neutro que sale al pie del libro en
// Excel (el ZIP si hay varias bases). `VistaDelFormularioFinal`: al centro de
// Entrega › Formulario final, qué lleva el formulario de la versión que se
// analiza, contado desde la lectura de Variables (modeloDelFormulario.ts).

import { useEffect, useState } from "react";

import { apiAnaliticaDataReview, type DataReviewVariable, type MultiBaseResult } from "../../../api/analitica";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { descargarDelServidor } from "../../../components/entregables/entregaArchivo";
import { FichaPregunta } from "../../../components/procesamiento/FichaPregunta";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ClipboardList, Download } from "../../../vendor/lucide-react";
import { SeccionDeAjustes } from "../tablas/SeccionDeAjustes";
import { resumenDelFormulario } from "./modeloDelFormulario";

export function XlsformFinal({ result }: { result?: MultiBaseResult }) {
  const fileId = result?.zip?.file_id ?? result?.file_id;
  if (!fileId) return null;
  const filename = result?.zip?.filename ?? result?.filename ?? "xlsform_final.xlsx";
  return (
    <div className="analitica-per-base-list" role="group" aria-label="XLSForm final">
      <PulsoButton variant="secondary" size="sm" className="pulso-entregable-texto" title={filename} onClick={() => descargarDelServidor(fileId, filename)}>
        <Download size={12} aria-hidden="true" /> XLSForm final
      </PulsoButton>
    </div>
  );
}

type Lectura =
  | { estado: "leyendo" }
  | { estado: "error"; detalle: string }
  | { estado: "listo"; variables: DataReviewVariable[] };

function plural(n: number, uno: string, varios: string): string {
  return `${formatoConteo(n)} ${n === 1 ? uno : varios}`;
}

export function VistaDelFormularioFinal() {
  const [lectura, setLectura] = useState<Lectura>({ estado: "leyendo" });
  useEffect(() => {
    let vivo = true;
    apiAnaliticaDataReview()
      .then((r) => { if (vivo) setLectura({ estado: "listo", variables: r.variables ?? [] }); })
      .catch((e: unknown) => { if (vivo) setLectura({ estado: "error", detalle: e instanceof Error ? e.message : String(e) }); });
    return () => { vivo = false; };
  }, []);

  if (lectura.estado === "leyendo") return <CargaDeBloque label="Leyendo las preguntas del formulario" />;
  if (lectura.estado === "error") {
    return <p className="libro-error entrega-nota" role="alert">No se pudieron leer las preguntas del formulario: {lectura.detalle}</p>;
  }
  const resumen = resumenDelFormulario(lectura.variables);
  if (resumen.preguntas === 0) {
    return (
      <EstadoVacio
        icono={<ClipboardList size={16} />}
        titulo="El formulario no trae preguntas con columna en la base"
        descripcion="Revisa el formulario y la base activa en Carga."
      />
    );
  }
  return (
    <SeccionDeAjustes titulo="Preguntas por tipo">
      <p className="entrega-nota">
        {plural(resumen.preguntas, "pregunta con columna en la base", "preguntas con columna en la base")}
        {resumen.listas > 0 ? `, ${plural(resumen.listas, "lista de opciones", "listas de opciones")} (${plural(resumen.opciones, "opción", "opciones")})` : ""}
      </p>
      <ul className="entrega-tipos" aria-label="Preguntas por tipo">
        {resumen.porTipo.map((t) => (
          <li key={t.nombre}>
            {t.tono ? <FichaPregunta tipo={t.tono} etiqueta={t.nombre} /> : <span className="libro-tipo">{t.nombre}</span>}
            <span className="entrega-tipos-n">{formatoConteo(t.preguntas)}</span>
          </li>
        ))}
      </ul>
    </SeccionDeAjustes>
  );
}
