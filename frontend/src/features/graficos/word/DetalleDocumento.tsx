// Word › Documento (W2 del rediseño, 2026-10-15): el formato del documento (Original o Moderno), el encabezado corrido
// (título corto, sólo en el Moderno), la fuente que cierra la base de cada gráfico, los índices y las pautas de lectura. Escribe `documento_word` (contrato de
// `.graficos_opciones_documento`, api/R/graficos_documento_word.R), que el autosave ya guarda y el job del Word lee.
// Lo vacío no se guarda: usa el valor del recetario.

import { useEffect, useId, useState } from "react";
import { DOCUMENTO_WORD_FORMATO_DEFAULT, type DocumentoWordFormato } from "../../../api/graficosConfigNormalizer";
import { usePlanStore } from "../store";
import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import { tituloCortoWord } from "../vistaGeneral/paginasWord";

type ComoLeer = "auto" | "si" | "no";

const FORMATOS: readonly { clave: DocumentoWordFormato; rotulo: string }[] = [
  { clave: "original", rotulo: "Original" },
  { clave: "moderno", rotulo: "Moderno" },
];

/** Campo de texto que se guarda al salir (no en cada tecla: cada cambio es un paso deshacible del plan). */
export function CampoTexto({ etiqueta, valor, placeholder, ayuda, max, onGuardar }: {
  etiqueta: string; valor: string; placeholder: string; ayuda?: string; max: number; onGuardar: (v: string) => void;
}) {
  const id = useId();
  const [borrador, setBorrador] = useState(valor);
  useEffect(() => setBorrador(valor), [valor]);
  return (
    <label className="pulso-f6-w-campo" htmlFor={id}>
      <span>{etiqueta}</span>
      <input id={id} className="pulso-f6-input" aria-label={etiqueta} value={borrador} placeholder={placeholder} maxLength={max}
        onChange={(e) => setBorrador(e.target.value)} onBlur={() => { if (borrador.trim() !== valor) onGuardar(borrador.trim()); }}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} aria-describedby={ayuda ? `${id}-ayuda` : undefined} />
      {ayuda && <small id={`${id}-ayuda`}>{ayuda}</small>}
    </label>
  );
}

export function DetalleDocumento({ tituloInforme, resumen }: { tituloInforme: string; resumen: string }) {
  const dw = usePlanStore((s) => s.documentoWord);
  const setDw = usePlanStore((s) => s.setDocumentoWord);
  const comoLeer: ComoLeer = dw.como_leer === true ? "si" : dw.como_leer === false ? "no" : "auto";
  const automatico = tituloCortoWord(tituloInforme);
  const formato = dw.formato ?? DOCUMENTO_WORD_FORMATO_DEFAULT;
  const original = formato === "original";
  const pautas = original ? "Pautas para la lectura del informe" : "Cómo leer este informe";
  return (
    <>
      <section className="pulso-f6-informe-seccion" aria-label="Formato" data-qa-geometry-member data-seccion="word-formato">
        <h3 className="pulso-f6-w-titulo">Formato</h3>
        <RadioSegmentado etiqueta="Formato" valor={formato} opciones={FORMATOS}
          onCambiar={(k) => setDw({ ...dw, formato: k === DOCUMENTO_WORD_FORMATO_DEFAULT ? undefined : k })} />
        <p className="pulso-f6-informe-ayuda">
          {original
            ? "Logos de la PUCP y de Pulso PUCP en todas las páginas y capítulos numerados en el título."
            : "Encabezado con el título del estudio y el capítulo, y número grande al abrir cada capítulo."}
        </p>
      </section>
      <section className="pulso-f6-informe-seccion" aria-label={original ? "Fuente" : "Encabezado y fuente"} data-qa-geometry-member data-seccion="word-documento">
        <h3 className="pulso-f6-w-titulo">{original ? "Fuente" : "Encabezado y fuente"}</h3>
        <div className="pulso-f6-w-campos">
          {!original && <CampoTexto etiqueta="Título corto" valor={dw.titulo_corto ?? ""} placeholder={automatico} max={80}
            ayuda="Vacío, va el título del informe cortado a 60 caracteres." onGuardar={(v) => setDw({ ...dw, titulo_corto: v })} />}
          <CampoTexto etiqueta="Fuente" valor={dw.fuente ?? ""} placeholder="Por ejemplo, Fuente: PULSO PUCP 2026." max={160}
            ayuda="Vacío, la base va sin fuente." onGuardar={(v) => setDw({ ...dw, fuente: v })} />
        </div>
      </section>
      <section className="pulso-f6-informe-seccion" aria-label="Índices" data-qa-geometry-member data-seccion="word-indices">
        <h3 className="pulso-f6-w-titulo">Índices</h3>
        <p className="pulso-f6-informe-ayuda">
          El documento lleva el contenido, el índice de gráficos y, cuando el informe tiene tablas, el índice de tablas. Word los completa al abrir
          el documento y, si algo cambia después, con clic derecho sobre el índice y "Actualizar campos".
        </p>
      </section>
      <section className="pulso-f6-informe-seccion" aria-label={pautas} data-qa-geometry-member data-seccion="word-como-leer"
        data-qa-geometry-group="graficos/f6-w-como-leer" data-qa-geometry-contract="intrinsic">
        <h3 className="pulso-f6-w-titulo">{pautas}</h3>
        <p className="pulso-f6-informe-ayuda">
          {original
            ? "Explica el Top Two Box, el redondeo, las escalas y las bases chicas como último apartado de la metodología."
            : "Explica el Top Two Box, el redondeo, las escalas y las bases chicas antes de los resultados."}
        </p>
        <RadioSegmentado etiqueta={pautas} valor={comoLeer}
          onCambiar={(k) => setDw({ ...dw, como_leer: k === "auto" ? undefined : k === "si" })}
          opciones={[{ clave: "auto", rotulo: "Automático" }, { clave: "si", rotulo: "Siempre" }, { clave: "no", rotulo: "Nunca" }]} />
        <p className="pulso-f6-informe-ayuda">
          {comoLeer === "auto" ? "Va solo con las explicaciones que el informe usa en 2 o más láminas." : comoLeer === "si" ? (original ? "Va siempre, al final de la metodología." : "Va siempre, antes de los resultados.") : "El documento no lo lleva."}
        </p>
      </section>
      <section className="pulso-f6-informe-seccion" aria-label="Figuras" data-qa-geometry-member data-seccion="word-figuras">
        <h3 className="pulso-f6-w-titulo">Figuras</h3>
        <span className="pulso-f6-w-subtitulo">Subtítulo</span>
        <RadioSegmentado etiqueta="Subtítulo de la figura" valor={dw.subtitulos ? "si" : "no"}
          onCambiar={(k) => setDw({ ...dw, subtitulos: k === "si" ? true : undefined })}
          opciones={[{ clave: "no", rotulo: "Sin subtítulo" }, { clave: "si", rotulo: "Con subtítulo" }]} />
        <p className="pulso-f6-informe-ayuda">
          {dw.subtitulos ? "El subtítulo de la lámina va en gris, centrado entre el título y el gráfico." : "El título de la figura es la pregunta o el tema; la lectura la hace el texto del informe."}
        </p>
        <span className="pulso-f6-w-subtitulo">Tabla de frecuencias</span>
        <RadioSegmentado etiqueta="Tabla de frecuencias" valor={dw.tablas_frecuencias ?? "no"}
          onCambiar={(k) => setDw({ ...dw, tablas_frecuencias: k === "no" ? undefined : k })}
          opciones={[{ clave: "no", rotulo: "Sin tabla" }, { clave: "junto", rotulo: "Junto al gráfico" }, { clave: "en_lugar", rotulo: "En lugar del gráfico" }]} />
        <p className="pulso-f6-informe-ayuda">
          Tabla con casos y porcentaje. Por ahora sale en preguntas de opción con un solo grupo; las demás quedan con su gráfico.
        </p>
      </section>
    </>
  );
}
