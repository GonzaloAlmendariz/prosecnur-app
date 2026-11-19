// Cifras del filtro de efectiva: cuántas respuestas quedan después de cada criterio y cuántas son efectivas
// al final (19 nov 2026). La base es la de `monitoreo_efectiva_conteo`: respuestas de plataforma del corte
// sin las marcadas como prueba.

import type { ConteoDeEfectiva } from "../../../../../api/monitoreoEfectivaConteo";
import type { EstadoConteoDeEfectiva } from "./useConteoDeEfectiva";
import { pctPerfil } from "../../aulas/kpisDeAulas";
import { formatoConteo } from "../../../../../lib/formatoNumero";

const numero = { format: formatoConteo };

function porcentaje(parte: number, total: number): string {
  return total > 0 ? pctPerfil((100 * parte) / total) : "";
}

function conteoVisible(estado: EstadoConteoDeEfectiva): ConteoDeEfectiva | null {
  if (estado.estado === "listo") return estado.conteo;
  if (estado.estado === "cargando") return estado.previo;
  return null;
}

/** Celda de una fila: respuestas que quedan con esta condición y las anteriores. */
export function CeldaConteoDeCriterio({ estado, indice, completo }: { estado: EstadoConteoDeEfectiva; indice: number; completo: boolean }) {
  const conteo = conteoVisible(estado);
  // Los criterios incompletos no viajan al conteo: el índice del conteo cuenta solo los completos.
  const fila = completo ? conteo?.criterios[indice] : undefined;
  if (!fila || !conteo) {
    return (
      <div className="mon-filtro-conteo is-pendiente">
        <span>Quedan</span>
        <strong>{completo && estado.estado === "cargando" ? "Contando" : "Sin contar"}</strong>
      </div>
    );
  }
  const titulo = `${numero.format(fila.cumplen)} de ${numero.format(conteo.base)} respuestas cumplen esta condición por sí sola`;
  return (
    <div className={`mon-filtro-conteo${fila.quedan === 0 ? " is-cero" : ""}`} title={titulo}>
      <span>Quedan</span>
      <strong>
        {numero.format(fila.quedan)}
        {conteo.base > 0 ? <em>({porcentaje(fila.quedan, conteo.base)})</em> : null}
      </strong>
    </div>
  );
}

/** Línea del pie: efectivas con el filtro sobre la base del corte. */
export function ResumenConteoDeEfectiva({ estado, respaldo }: { estado: EstadoConteoDeEfectiva; respaldo: string }) {
  if (estado.estado === "error") return <span>No se pudo contar: {estado.mensaje}</span>;
  const conteo = conteoVisible(estado);
  if (!conteo) return <span>{respaldo}</span>;
  if (conteo.base === 0) return <span>El corte no tiene respuestas de plataforma fuera de las de prueba</span>;
  return (
    <span>
      Efectivas con este filtro: {numero.format(conteo.efectivas)} de {numero.format(conteo.base)} respuestas sin prueba ({porcentaje(conteo.efectivas, conteo.base)})
    </span>
  );
}
