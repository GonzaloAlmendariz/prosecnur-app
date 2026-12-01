// La desagregación de la ficha (prototipo, `porDesag`): la cifra del indicador
// por cada grupo de una pregunta, pedida al resumen del motor con `cruce`. Un
// grupo que no publica su cifra dice "Base insuficiente" o guion.

import { useEffect, useId, useState, type CSSProperties } from "react";

import { apiIndicadoresResumen, type Indicador, type ResumenDeIndicador } from "../../../api/indicadores";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { Skeleton } from "../../../components/Skeleton";
import { DistribucionDeNiveles, ValorDeCifra } from "./CifraDelIndicador";
import { escalaDeBarras, geometriaDeBarra, textoSinCifra, type EtiquetasDeBase } from "./modeloDeIndicadores";
import type { CorteDisponible } from "./useEtiquetasDeLaBase";

type Lectura =
  | { clave: string; fase: "cargando" }
  | { clave: string; fase: "error"; mensaje: string }
  | { clave: string; fase: "lista"; resumen: ResumenDeIndicador };

export function DesagregacionDeIndicador({ base, ind, cortes, corte, onCorte, etiquetas, vuelta = 0, borrador }: {
  base: string;
  ind: Indicador;
  cortes: readonly CorteDisponible[];
  /** La variable elegida; `null` si la base no tiene ninguna pregunta por la que abrir. */
  corte: string | null;
  onCorte: (variable: string) => void;
  etiquetas: EtiquetasDeBase;
  /** Cambia cuando el borrador cambia: la cifra por grupo se pide de nuevo. */
  vuelta?: number;
  /** En el constructor, el borrador como objeto: la cifra por grupo es su vista previa, sin escribir. */
  borrador?: Record<string, unknown>;
}) {
  const id = useId();
  const clave = `${base}|${ind.id}|${corte ?? ""}|${vuelta}`;
  const [lectura, setLectura] = useState<Lectura | null>(null);

  useEffect(() => {
    if (!corte) return undefined;
    const control = new AbortController();
    setLectura({ clave, fase: "cargando" });
    apiIndicadoresResumen({ base, indicador: borrador ?? ind.id, cruce: corte }, { signal: control.signal })
      .then((resumen) => setLectura({ clave, fase: "lista", resumen }))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setLectura({ clave, fase: "error", mensaje: e instanceof Error ? e.message : String(e) });
      });
    return () => control.abort();
  }, [base, ind.id, corte, clave, borrador]);

  const vigente = lectura?.clave === clave ? lectura : null;
  const opciones = etiquetas[corte ?? ""]?.opciones ?? {};
  const grupos = vigente?.fase === "lista" ? vigente.resumen.grupos : [];
  const escala = escalaDeBarras(ind, grupos.map((g) => (g.estado === "ok" ? g.valor : null)));

  return (
    <section className="ind-ficha-seccion" aria-labelledby={`${id}-rotulo`}>
      <div className="ind-ficha-seccion-cabeza">
        <h3 id={`${id}-rotulo`} className="ind-ficha-rotulo">Desagregación</h3>
        {cortes.length ? (
          <PulsoSelect
            size="sm"
            className="ind-desagregacion-selector"
            ariaLabel="Pregunta de la desagregación"
            value={corte ?? undefined}
            onValueChange={onCorte}
            options={cortes.map((c) => ({ value: c.variable, label: c.etiqueta, textValue: c.etiqueta }))}
          />
        ) : null}
      </div>
      {!corte ? (
        <p className="ind-tenue">La base no tiene preguntas de opción única por las que abrir la cifra.</p>
      ) : !vigente || vigente.fase === "cargando" ? (
        <div className="ind-barras" aria-busy="true" data-qa-geometry-group="analitica/indicadores-desagregacion-carga" data-qa-geometry-contract="equal">
          <Skeleton forma="fila" />
          <Skeleton forma="fila" />
        </div>
      ) : vigente.fase === "error" ? (
        <p className="ind-tenue" role="alert">No se pudo abrir la cifra: {vigente.mensaje}</p>
      ) : !grupos.length ? (
        <p className="ind-tenue">Ningún caso responde la pregunta.</p>
      ) : (
        <div className="ind-barras" role="list" data-qa-geometry-group="analitica/indicadores-desagregacion" data-qa-geometry-contract="intrinsic">
          {grupos.map((g) => {
            const nombre = opciones[g.columna] || g.etiqueta;
            if (ind.tipo === "clasificacion") {
              return (
                <div key={g.columna} className="ind-barra ind-barra--apilada" role="listitem">
                  <span className="ind-barra-nombre">{nombre}</span>
                  {g.estado === "ok" ? <DistribucionDeNiveles ind={ind} celda={g} grande /> : <span className={g.estado === "insuf" ? "ind-valor ind-valor--insuf" : "ind-valor ind-valor--sin"}>{textoSinCifra(g)}</span>}
                </div>
              );
            }
            const geo = g.estado === "ok" && g.valor !== null ? geometriaDeBarra(g.valor, escala) : null;
            return (
              <div key={g.columna} className="ind-barra" role="listitem">
                <span className="ind-barra-nombre">{nombre}</span>
                <span className="ind-pista" aria-hidden="true">
                  {geo ? <i style={{ "--ind-izquierda": `${geo.izquierda}%`, "--ind-ancho": `${geo.ancho}%` } as CSSProperties} /> : null}
                </span>
                <b><ValorDeCifra ind={ind} celda={g} resumen={vigente.resumen} /></b>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
