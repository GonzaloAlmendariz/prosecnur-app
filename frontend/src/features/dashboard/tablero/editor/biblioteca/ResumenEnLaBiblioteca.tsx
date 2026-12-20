/**
 * Un gráfico de resumen armado desde Bloques de la biblioteca (`resumenesDeLaBiblioteca.ts`): la vuelta a Bloques, su
 * nombre, la pregunta de partida y el mismo paso de completar de la galería (`CompletarResumen`). "Aplicar" añade el
 * bloque al final de la página, lo deja elegido y vuelve a Bloques. Si con esa pregunta el resumen no se puede armar,
 * se dice por qué, con la causa de la galería.
 */

import { useEffect, useMemo, useState } from "react";

import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { ChevronLeft } from "../../../../../vendor/lucide-react";
import { preguntasQueSeSuman, TOPE_DE_PREGUNTAS } from "../../modelo/compatibles";
import type { Filtro, VariableDeFuente } from "../../modelo/tipos";
import { CompletarResumen } from "../galeria/CompletarResumen";
import { NOMBRES_DE_RESUMEN, type EntradaDeResumenes } from "../galeria/resumenes";
import { anadirResumen } from "./accionesBiblioteca";
import { claveDeDistribucion, pedirDistribuciones, useDistribucionesStore } from "./distribuciones";
import { MiniDistribucion } from "./MiniDistribucion";
import "../galeria/panel.css";
import { bloqueDePartida, opcionDePartida, PREGUNTA_DE_PARTIDA, preguntasDePartida, type ResumenDeLaBiblioteca } from "./resumenesDeLaBiblioteca";

export type ResumenEnLaBibliotecaProps = {
  clave: ResumenDeLaBiblioteca;
  pagina: string;
  filtroDePagina: Filtro | null;
  /** Preguntas del estudio que el tablero ofrece (sin las excluidas). */
  variables: readonly VariableDeFuente[];
  excluidas: readonly string[];
  rotulo: (v: VariableDeFuente) => string;
  /** Base de las preguntas, para leer sus distribuciones (`null` con una sola base). */
  base: string | null;
  /** Cuántas bases tiene el estudio (la cobertura las cuenta). */
  bases: number | undefined;
  alVolver: () => void;
};

export function ResumenEnLaBiblioteca({ clave, pagina, filtroDePagina, variables, excluidas, rotulo, base, bases, alVolver }: ResumenEnLaBibliotecaProps) {
  const pide = PREGUNTA_DE_PARTIDA[clave];
  const [variable, setVariable] = useState<string | undefined>(undefined);
  const opciones = useMemo(() => preguntasDePartida(clave, variables), [clave, variables]);
  const primera = variable ? variables.find((v) => v.variable === variable) : undefined;
  const partida = useMemo(() => bloqueDePartida(clave, variable ?? null), [clave, variable]);
  // Las que se suman a una batería o a una brecha: las de la misma escala que la de partida, como en el inspector.
  const candidatas = useMemo(
    () => (primera && clave !== "salto" && clave !== "lineas_nivel" ? preguntasQueSeSuman(primera, [...variables], [primera.variable], excluidas).filter((v) => v.tipo === primera.tipo) : []),
    [primera, variables, excluidas, clave],
  );
  const entrada: EntradaDeResumenes = { bloque: partida, variables, filtroDePagina, candidatas: candidatas.length, bases };
  const opcion = pide === null || variable ? opcionDePartida(clave, entrada) : null;
  useEffect(() => {
    if (candidatas.length) pedirDistribuciones(base, candidatas.map((v) => ({ variable: v.variable, tipo: v.tipo })));
  }, [candidatas, base]);
  const leidas = useDistribucionesStore((s) => s.leidas);

  return (
    <div className="tablero-bib-resumen" role="group" aria-label={NOMBRES_DE_RESUMEN[clave]}>
      <PulsoButton variant="secondary" size="sm" className="tablero-completar-volver" onClick={alVolver}>
        <ChevronLeft size={14} aria-hidden="true" />
        Bloques
      </PulsoButton>
      <p className="tablero-completar-tit">
        <b>{NOMBRES_DE_RESUMEN[clave]}</b>
      </p>
      {pide ? (
        <PulsoField label={pide}>
          <PulsoSelect
            size="sm"
            value={variable}
            placeholder="Elegir una pregunta"
            options={opciones.map((v) => ({ value: v.variable, label: rotulo(v) }))}
            onValueChange={setVariable}
          />
        </PulsoField>
      ) : null}
      {pide && !opciones.length ? <p className="tablero-completar-nota">El estudio no tiene preguntas que este gráfico sepa mostrar.</p> : null}
      {opcion && opcion.estado === "apagada" ? <p className="tablero-completar-nota" role="status">{opcion.causa}</p> : null}
      {opcion && opcion.estado !== "apagada" ? (
        <CompletarResumen
          key={variable ?? clave}
          sinEncabezado
          opcion={opcion}
          entrada={entrada}
          rotulo={rotulo}
          candidatas={candidatas}
          tope={TOPE_DE_PREGUNTAS}
          distribucion={(v) => <MiniDistribucion tipo={v.tipo} leida={leidas[claveDeDistribucion(base, v.variable)]} />}
          alCancelar={alVolver}
          alAplicar={(eleccion) => {
            if (anadirResumen(pagina, clave, partida, eleccion)) alVolver();
          }}
        />
      ) : null}
    </div>
  );
}
