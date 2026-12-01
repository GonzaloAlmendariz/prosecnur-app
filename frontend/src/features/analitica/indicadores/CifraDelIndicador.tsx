// Las piezas que dibujan la cifra de un indicador: el valor con su unidad, la
// lectura (semáforo, degradado o avance a la meta) y la distribución de una
// clasificación. Ninguna calcula: todo sale de la celda del resumen.

import type { CSSProperties } from "react";

import type { CeldaDeIndicador, Indicador, ResumenDeIndicador } from "../../../api/indicadores";
import { cifra, formatoNumero, referenciaConUnidad, textoSinCifra, unidadDe } from "./modeloDeIndicadores";

/** El valor de la celda: número y unidad en pequeño, o "Base insuficiente" o guion. */
export function ValorDeCifra({ ind, celda, resumen, grande = false }: {
  ind: Indicador;
  celda: CeldaDeIndicador;
  resumen: ResumenDeIndicador | null;
  grande?: boolean;
}) {
  if (ind.tipo === "clasificacion") {
    const niveles = celda.distribucion?.length ?? ind.niveles.length;
    if (grande) return null;
    return niveles ? (
      <span className="ind-valor">
        {formatoNumero(niveles, 0)} <small>{niveles === 1 ? "nivel" : "niveles"}</small>
      </span>
    ) : <span className="ind-valor ind-valor--sin">-</span>;
  }
  if (celda.estado !== "ok" || celda.valor === null) {
    const texto = textoSinCifra(celda);
    return (
      <span
        className={celda.estado === "insuf" ? "ind-valor ind-valor--insuf" : "ind-valor ind-valor--sin"}
        title={
          celda.estado === "insuf"
            ? "De 5 a 29 casos con valor"
            : celda.estado === "ok"
              ? "Sin cifra calculable"
              : "Menos de 5 casos con valor"
        }
      >
        {texto}
      </span>
    );
  }
  const u = unidadDe(ind, resumen);
  return (
    <span className={grande ? "ind-valor ind-valor--grande" : "ind-valor"}>
      {cifra(ind, celda.valor, resumen)}
      {u === "%" ? " %" : u ? <> <small>{u}</small></> : null}
    </span>
  );
}

const NIVEL: Readonly<Record<"bajo" | "medio" | "alto", string>> = { bajo: "Bajo", medio: "Medio", alto: "Alto" };

/** La distribución de una clasificación en una barra apilada; con `grande`, la cifra va dentro de cada tramo. */
export function DistribucionDeNiveles({ ind, celda, grande = false }: {
  ind: Indicador;
  celda: CeldaDeIndicador;
  grande?: boolean;
}) {
  const partes = celda.estado === "ok" ? celda.distribucion ?? [] : [];
  if (!partes.length) return <span className="ind-tenue">Sin cifra</span>;
  const etiqueta = (codigo: string) => ind.niveles.find((n) => n.codigo === codigo)?.etiqueta || codigo;
  return (
    <span
      className={grande ? "ind-apilada ind-apilada--grande" : "ind-apilada"}
      role="img"
      aria-label={partes.map((p) => `${etiqueta(p.codigo)} ${p.valor === null ? "sin cifra" : `${formatoNumero(p.valor, 0)} %`}`).join(", ")}
    >
      {partes.map((p, k) => (
        <i
          key={p.codigo}
          data-tramo={Math.min(k, 4)}
          style={{ "--ind-ancho": `${p.valor ?? 0}%` } as CSSProperties}
        >
          {grande && (p.valor ?? 0) >= 9 ? formatoNumero(p.valor ?? 0, 0) : null}
        </i>
      ))}
    </span>
  );
}

/** La lectura de la cifra, heredada del indicador. */
export function LecturaDeCifra({ ind, celda, resumen }: {
  ind: Indicador;
  celda: CeldaDeIndicador;
  resumen: ResumenDeIndicador | null;
}) {
  if (ind.tipo === "clasificacion") return <DistribucionDeNiveles ind={ind} celda={celda} />;
  if (celda.estado !== "ok") return <span className="ind-tenue">Sin lectura</span>;
  const l = celda.lectura;
  if (!l) return <span className="ind-tenue">Sin referencia</span>;
  if (l.tipo === "semaforo" && l.modo === "bandas") {
    return <span className="ind-nivel" data-tono={l.tono}>{NIVEL[l.nivel]}</span>;
  }
  if (l.tipo === "semaforo") {
    const decl = ind.lectura?.tipo === "semaforo" && ind.lectura.modo === "degradado" ? ind.lectura : null;
    return (
      <span className="ind-referencia">
        <span className="ind-avance" data-tono="degradado">
          <i style={{ "--ind-ancho": `${Math.round(l.posicion * 100)}%` } as CSSProperties} />
        </span>
        {decl ? <small>Escala de {referenciaConUnidad(ind, decl.min, resumen)} a {referenciaConUnidad(ind, decl.max, resumen)}</small> : null}
      </span>
    );
  }
  const avance = Math.max(0, Math.min(1, l.avance));
  return (
    <span className="ind-referencia">
      <span className="ind-avance" data-alcanzada={l.alcanzada ? "" : undefined}>
        <i style={{ "--ind-ancho": `${Math.round(avance * 100)}%` } as CSSProperties} />
      </span>
      <small>Meta {referenciaConUnidad(ind, l.meta, resumen)}{l.alcanzada ? ", alcanzada" : ""}</small>
    </span>
  );
}
