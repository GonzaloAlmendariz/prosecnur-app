// Las opciones del Word dentro de Salida (GI7, Gonzalo 2026-12-19). Antes eran la pestaña Word (W1 del rediseño,
// 2026-10-15): el documento en cinco partes (Documento, Portada, Capítulos, Gráficos y Cierre) con sus ajustes y, a la
// derecha, la página del documento que la muestra (maqueta de `paginasWord`). Ahora esas partes son un grupo del menú de
// Salida y sus claves siguen en el `foco`, así que un enlace viejo `pestana=word&foco=portada` abre la misma parte.
// En el informe compartido el Word no sale: se dice por qué.

import { useMemo } from "react";
import { useLocation } from "react-router-dom";
import { useOptionalSession } from "../../../lib/SessionContext";
import { disponibilidadInforme } from "../estiloInforme/disponibilidadInforme";
import { useGraficosReportScope } from "../reportScope";
import { usePlanStore } from "../store";
import { PaginaMaqueta, useArmadoWord } from "../vistaGeneral/VistaWordInforme";
import { contarFiguras, tituloCortoWord } from "../vistaGeneral/paginasWord";
import { DetalleDocumento } from "./DetalleDocumento";
import { DetallePortada } from "./DetallePortada";
import { DetalleCapitulos } from "./DetalleCapitulos";
import { DetalleCierre } from "./DetalleCierre";
import { DetalleGraficos } from "./DetalleGraficos";
import { useEstiloUi } from "../estilo/estiloUiStore";
import { PARTES_WORD, paginaDeParte, resumenDeParte, type ParteWord } from "./modeloPestanaWord";
import { formatoConteo } from "../../../lib/formatoNumero";
import "../estilo/estilo.css";
import "../estiloInforme/estiloInforme.css";
import "../vistaGeneral/vistaGeneral.css";
import "./word.css";

export type WordEnSalida = {
  /** Por qué el Word no sale en este informe (el compartido), o `null`. */
  motivo: string | null;
  partes: readonly { key: ParteWord; label: string; resumen: string }[];
  /** "A4, unas 13 páginas y 16 gráficos", o la cifra real de la última vista previa. */
  resumen: string;
  paginas: ReturnType<typeof useArmadoWord>;
  tituloInforme: string;
  tituloCorto: string;
};

export function useWordEnSalida(): WordEnSalida {
  const { search } = useLocation();
  const scope = useGraficosReportScope(search);
  const sesion = useOptionalSession();
  const disponibilidad = disponibilidadInforme(scope, sesion?.state?.estudio_processing_mode === "independent_siblings");
  const slides = usePlanStore((s) => s.plan.slides);
  const paginas = useArmadoWord(slides);
  const partes = useMemo(() => PARTES_WORD.map((p) => ({ ...p, resumen: resumenDeParte(paginas, p.key) })), [paginas]);
  const tituloInforme = paginas[0]?.clase === "portada" ? paginas[0].titulo : "Informe";
  const tituloCorto = tituloCortoWord(tituloInforme, usePlanStore((s) => s.documentoWord.titulo_corto));
  const nGraficos = contarFiguras(paginas);
  // W8: con una vista previa generada, la cifra real reemplaza a la estimación de las maquetas (que hoy queda alta).
  const paginasReales = useEstiloUi((s) => (s.vistaPrevia.fase === "lista" ? s.vistaPrevia.paginas.length : 0));
  const resumen = `${paginasReales ? `A4, ${paginasReales} páginas en la última vista previa` : `A4, unas ${formatoConteo(paginas.length)} páginas`}${nGraficos === 0 ? " y sin gráficos" : ` y ${nGraficos} ${nGraficos === 1 ? "gráfico" : "gráficos"}`}`;
  return { motivo: disponibilidad.motivoWord ?? null, partes, resumen, paginas, tituloInforme, tituloCorto };
}

/** Los ajustes de una parte del Word (O7a: Gráficos lleva sólo lo que el Word hace distinto). */
export function DetalleParteWord({ parte, word }: { parte: ParteWord; word: WordEnSalida }) {
  const resumen = word.partes.find((p) => p.key === parte)?.resumen ?? "";
  const primera = word.paginas[0];
  const portada = primera?.clase === "portada" ? { titulo: primera.titulo, sub: primera.sub, fecha: primera.fecha } : { titulo: word.tituloInforme, sub: "", fecha: "" };
  if (parte === "documento") return <DetalleDocumento tituloInforme={word.tituloInforme} resumen={resumen} />;
  if (parte === "portada") return <DetallePortada desdeLamina={portada} />;
  if (parte === "capitulos") return <DetalleCapitulos />;
  if (parte === "cierre") return <DetalleCierre />;
  return <DetalleGraficos />;
}

/** La página del documento que muestra la parte elegida, o el vacío que lo dice. */
export function PaginaDeParteWord({ parte, word }: { parte: ParteWord; word: WordEnSalida }) {
  const pagina = paginaDeParte(word.paginas, parte);
  return (
    <aside className="pulso-f6-w-prev" aria-labelledby="f6-w-prev-titulo">
      <h3 className="pulso-f6-w-prev-titulo" id="f6-w-prev-titulo">Vista previa</h3>
      {pagina
        ? <div className="pulso-f6-w-pagina"><PaginaMaqueta pagina={pagina} tituloCorto={word.tituloCorto} /></div>
        : <div className="pulso-f6-lamina-fantasma pulso-f6-w-pagina-vacia" role="status"><p className="pulso-f6-informe-ayuda">El informe todavía no tiene esta página.</p></div>}
    </aside>
  );
}
