/**
 * Completar un gráfico de resumen en el panel "Tipo de gráfico" (como el paso del radar, `CompletarTipo`):
 *
 * - Brecha entre grupos: la pregunta que define los grupos y, si el estudio las tiene, más preguntas de la misma
 *   escala, cada una con su interruptor y su distribución.
 * - Pregunta filtro y subpregunta: la subpregunta y la respuesta de la filtro que la habilita (una sola).
 * - Panorama de públicos y Fortalezas y alertas: las preguntas de la batería, de la misma escala (al menos las del
 *   mínimo de la tabla de capacidad, que vienen encendidas).
 * - Total y línea por nivel: la pregunta de niveles ordenados.
 * - Cobertura y participación: nada que elegir; dice qué deja de lado el bloque.
 * - Barras agrupadas y Multiapiladas: la pregunta que define los grupos.
 *
 * "Aplicar" se apaga hasta que está lo necesario y el pie dice qué falta. "Tipos de gráfico" vuelve a la galería sin
 * cambiar nada.
 */

import { useId, useState, type ReactNode } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { Check, ChevronLeft } from "../../../../../vendor/lucide-react";
import { CAPACIDAD_DE_RESUMENES } from "../../modelo/capacidadDeTipos";
import type { VariableDeFuente } from "../../modelo/tipos";
import { gruposDeBrecha, gruposDelCruce, nivelesDeLinea, subpreguntas, type EleccionDeResumen, type EntradaDeResumenes, type OpcionDeResumen } from "./resumenes";

export type CompletarResumenProps = {
  opcion: OpcionDeResumen;
  entrada: EntradaDeResumenes;
  rotulo: (v: VariableDeFuente) => string;
  /** Preguntas de la misma escala que se pueden sumar a una brecha. */
  candidatas: readonly VariableDeFuente[];
  /** Tope de preguntas de un bloque. */
  tope: number;
  distribucion?: (v: VariableDeFuente) => ReactNode;
  alAplicar: (eleccion: EleccionDeResumen) => void;
  alCancelar: () => void;
  /** Sin la vuelta ni el título: los pone quien lo monta (la biblioteca, que antes pide la pregunta de partida). */
  sinEncabezado?: boolean;
};

const opcionesDe = (vs: readonly VariableDeFuente[], rotulo: (v: VariableDeFuente) => string, unidad = "grupos") =>
  vs.map((v) => ({ value: v.variable, label: `${rotulo(v)} (${v.categorias.length} ${unidad})`, textValue: rotulo(v) }));

export function CompletarResumen({ opcion, entrada, rotulo, candidatas, tope, distribucion, alAplicar, alCancelar, sinEncabezado = false }: CompletarResumenProps) {
  const idTitulo = useId();
  const idEstado = useId();
  const [grupo, setGrupo] = useState<string | undefined>(undefined);
  const bateria = opcion.clave === "panorama" || opcion.clave === "fortalezas";
  const minimo = bateria ? (CAPACIDAD_DE_RESUMENES[opcion.clave as "panorama" | "fortalezas"].topes.preguntas?.minimo ?? 2) : 0;
  const yaLleva = entrada.bloque.consulta?.variables.length ?? 0;
  const [sumadas, setSumadas] = useState<string[]>(() => (bateria ? candidatas.slice(0, Math.max(0, minimo - yaLleva)).map((v) => v.variable) : []));
  const [subpregunta, setSubpregunta] = useState<string | undefined>(undefined);
  const [habilita, setHabilita] = useState<string | undefined>(undefined);
  const yaTiene = entrada.bloque.consulta?.variables.length ?? 0;
  const filtro = entrada.variables.find((v) => v.variable === entrada.bloque.consulta?.variables[0]);
  const sub = subpregunta ? entrada.variables.find((v) => v.variable === subpregunta) : undefined;

  let pide: ReactNode;
  let falta: string | null;
  let eleccion: EleccionDeResumen | null;
  if (opcion.clave === "salto") {
    pide = "Subpregunta y respuesta que la habilita";
    falta = !subpregunta ? "Falta la subpregunta." : !habilita ? "Falta la respuesta que la habilita." : null;
    eleccion = subpregunta && habilita ? { clave: "salto", subpregunta, habilita, enunciado: sub?.etiqueta ?? "" } : null;
  } else if (opcion.clave === "cobertura") {
    pide = "Bases del estudio";
    falta = null;
    eleccion = { clave: "cobertura" };
  } else if (opcion.clave === "lineas_nivel") {
    pide = "Pregunta de niveles";
    falta = grupo ? null : "Falta la pregunta de los niveles.";
    eleccion = grupo ? { clave: "lineas_nivel", niveles: grupo } : null;
  } else if (opcion.clave === "panorama" || opcion.clave === "fortalezas") {
    pide = "Preguntas que se comparan";
    const resto = minimo - (yaTiene + sumadas.length);
    falta = resto > 0 ? (resto === 1 ? "Falta 1 pregunta." : `Faltan ${resto} preguntas.`) : null;
    const enunciados = Object.fromEntries(candidatas.filter((v) => sumadas.includes(v.variable)).map((v) => [v.variable, v.etiqueta]));
    eleccion = falta ? null : { clave: opcion.clave, preguntas: sumadas, enunciados };
  } else {
    pide = opcion.clave === "brecha" ? "Grupos y preguntas que se comparan" : "Grupos que se comparan";
    falta = grupo ? null : "Falta la pregunta de los grupos.";
    const enunciados = Object.fromEntries(candidatas.filter((v) => sumadas.includes(v.variable)).map((v) => [v.variable, v.etiqueta]));
    eleccion = !grupo ? null : opcion.clave === "brecha" ? { clave: "brecha", grupo, preguntas: sumadas, enunciados } : { clave: opcion.clave === "agrupadas" ? "agrupadas" : "multiapiladas", grupo };
  }
  const grupos = opcion.clave === "brecha" ? gruposDeBrecha(entrada) : gruposDelCruce(entrada);
  const lleno = yaTiene + sumadas.length >= tope;

  return (
    <div className="tablero-completar" role="group" aria-labelledby={sinEncabezado ? undefined : idTitulo} aria-label={sinEncabezado ? opcion.nombre : undefined} data-resumen={opcion.clave}>
      {sinEncabezado ? null : (
        <>
          <PulsoButton variant="secondary" size="sm" className="tablero-completar-volver" onClick={alCancelar}>
            <ChevronLeft size={14} aria-hidden="true" />
            Tipos de gráfico
          </PulsoButton>
          <p className="tablero-completar-tit" id={idTitulo}>
            <b>{opcion.nombre}</b>
            <span>{pide}</span>
          </p>
        </>
      )}
      {opcion.clave === "salto" ? (
        <PulsoFieldRow geometryGroup="tablero/galeria/completar/salto/campos">
          <PulsoField label="Subpregunta">
            <PulsoSelect
              size="sm"
              value={subpregunta}
              placeholder="Elegir una pregunta"
              options={subpreguntas(entrada).map((v) => ({ value: v.variable, label: rotulo(v) }))}
              onValueChange={setSubpregunta}
            />
          </PulsoField>
          <PulsoField label="Respuesta que la habilita">
            <PulsoSelect
              size="sm"
              value={habilita}
              placeholder="Elegir una respuesta"
              options={(filtro?.opciones ?? []).map((o) => ({ value: o.codigo, label: o.etiqueta || o.codigo }))}
              onValueChange={setHabilita}
            />
          </PulsoField>
        </PulsoFieldRow>
      ) : opcion.clave === "cobertura" ? (
        <p className="tablero-completar-nota">El bloque deja su pregunta y sus filtros.</p>
      ) : bateria ? null : (
        <div className="tablero-completar-campos">
          <PulsoField label={opcion.clave === "lineas_nivel" ? "Niveles" : "Comparar por"}>
            <PulsoSelect
              size="sm"
              value={grupo}
              placeholder="Elegir una pregunta"
              options={opcion.clave === "lineas_nivel" ? opcionesDe(nivelesDeLinea(entrada), rotulo, "niveles") : opcionesDe(grupos, rotulo)}
              onValueChange={setGrupo}
            />
          </PulsoField>
        </div>
      )}
      {(opcion.clave === "brecha" || bateria) && candidatas.length ? (
        <ul className="tablero-completar-lista" aria-label="Preguntas que se suman" data-qa-geometry-group={`tablero/galeria/completar/${opcion.clave}`} data-qa-geometry-contract="intrinsic">
          {candidatas.map((v) => {
            const on = sumadas.includes(v.variable);
            return (
              <li key={v.variable} className={`tablero-completar-opcion${on ? " is-elegida" : ""}`} data-qa-geometry-member>
                <PulsoSwitch
                  size="sm"
                  label={rotulo(v)}
                  description={distribucion?.(v)}
                  checked={on}
                  disabled={!on && lleno}
                  onCheckedChange={(si) => setSumadas((x) => (si ? [...x, v.variable] : x.filter((y) => y !== v.variable)))}
                />
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="tablero-completar-acciones">
        <small id={idEstado} role="status">
          {falta ?? (opcion.clave === "cobertura" && entrada.bases ? `${entrada.bases} ${entrada.bases === 1 ? "base" : "bases"}` : opcion.clave !== "brecha" && !bateria ? null : lleno ? (bateria ? (CAPACIDAD_DE_RESUMENES[opcion.clave as "panorama" | "fortalezas"].topes.preguntas?.causa ?? "") : `Un bloque admite hasta ${tope} preguntas.`) : `${yaTiene + sumadas.length} ${yaTiene + sumadas.length === 1 ? "pregunta" : "preguntas"}`)}
        </small>
        <PulsoButton variant="primary" size="sm" aria-disabled={eleccion ? undefined : true} aria-describedby={idEstado} onClick={() => eleccion && alAplicar(eleccion)}>
          <Check size={14} aria-hidden="true" />
          Aplicar
        </PulsoButton>
      </div>
    </div>
  );
}
