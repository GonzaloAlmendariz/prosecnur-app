// C50: cómo se redondean los porcentajes y con cuántos decimales se escriben, por familia de gráfico, más la nota del
// redondeo al pie. No son decisiones de lámina: valen para todo el informe. La clasificación (qué familia puede repartir
// a 100 % y cómo se llama su campo de decimales) la sirve el motor en `preset.calculos`; aquí no se repite.

import { useEffect, useId, useState } from "react";
import { textoAutomatico, type ModoNota } from "./notaRedondeo";
import { PulsoButton } from "../../../components/PulsoButton";
import { RotateCcw } from "../../../vendor/lucide-react";
import { resolveGraphLucideIcon } from "../lucideRegistry";
import { SelloProcedencia } from "../estilo/SelloProcedencia";
import { CabeceraSeccion } from "./CabeceraSeccion";
import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import { reglaGeneral } from "./reglaRedondeo";
import { ExcepcionesRegla } from "./ExcepcionesRegla";
import type { Excepcion } from "./excepcionesPlan";
import {
  DECIMALES_MAX,
  METODO_ESTANDAR,
  METODO_REPARTO,
  acotarDecimales,
  type FilaCalculo,
  type NotaRedondeo,
} from "./modeloEstiloInforme";
import { formatoConteo } from "../../../lib/formatoNumero";

export type AccionesCalculos = {
  onMetodo: (fila: FilaCalculo, metodo: string) => void;
  onDecimales: (fila: FilaCalculo, decimales: number) => void;
  onVolverFila: (fila: FilaCalculo) => void;
  onMetodoEnTodas: (metodo: string) => void;
  onDecimalesEnTodas: (decimales: number) => void;
  onNota: (activa: boolean) => void;
  /** R3: cuándo va la nota y con qué texto («» = automático). */
  onModoNota: (modo: ModoNota) => void;
  onTextoNota: (texto: string) => void;
  onVolverTodo: () => void;
};

function TablaCalculos({ filas, acciones, titulo }: { filas: readonly FilaCalculo[]; acciones: AccionesCalculos; titulo: string }) {
  return (
    <div className="pulso-f6-informe-tabla-marco">
      <table className="pulso-f6-informe-tabla">
        <caption className="pulso-sr-only">{titulo}</caption>
        <thead>
          <tr>
            <th scope="col">Gráfico</th>
            <th scope="col">Método de redondeo</th>
            <th scope="col">Decimales</th>
            <th scope="col">Procedencia</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => {
            const Icono = resolveGraphLucideIcon(fila.icono);
            const idMet = `f6-informe-met-${fila.preset}`;
            const idDec = `f6-informe-dec-${fila.preset}`;
            return (
              <tr key={fila.preset} data-preset={fila.preset}>
                <th scope="row">
                  <span className="pulso-f6-informe-familia">
                    <Icono size={15} aria-hidden="true" />
                    {fila.titulo}
                  </span>
                </th>
                <td>
                  {fila.admiteMetodo ? (
                    <>
                      <label className="pulso-sr-only" htmlFor={idMet}>Método de redondeo de {fila.titulo}</label>
                      <select id={idMet} value={fila.metodo} onChange={(e) => acciones.onMetodo(fila, e.target.value)}>
                        {fila.choicesMetodo.length > 0
                          ? fila.choicesMetodo.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)
                          : (
                            <>
                              <option value={METODO_ESTANDAR}>Redondeo estándar</option>
                              <option value={METODO_REPARTO}>Reparto a 100 %</option>
                            </>
                          )}
                      </select>
                    </>
                  ) : (
                    <span className="pulso-f6-informe-fijo" title="Sus categorías no suman 100 %: no hay resto que repartir.">
                      Redondeo estándar
                    </span>
                  )}
                </td>
                <td>
                  {fila.campoDecimales ? (
                    <>
                      <label className="pulso-sr-only" htmlFor={idDec}>Decimales de {fila.titulo}</label>
                      <input
                        id={idDec}
                        className="pulso-f6-informe-numero"
                        type="number"
                        min={0}
                        max={DECIMALES_MAX}
                        step={1}
                        value={fila.decimales}
                        onChange={(e) => acciones.onDecimales(fila, acotarDecimales(e.target.value))}
                      />
                    </>
                  ) : (
                    <span className="pulso-f6-informe-fijo">No aplica</span>
                  )}
                </td>
                <td>
                  <span className="pulso-f6-informe-procedencia">
                    <SelloProcedencia procedencia={fila.procedencia} />
                    {fila.procedencia === "propio" ? (
                      <PulsoButton
                        variant="icon"
                        size="sm"
                        onClick={() => acciones.onVolverFila(fila)}
                        aria-label={`Volver al valor por defecto en ${fila.titulo}`}
                        title="Volver al valor por defecto"
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                      </PulsoButton>
                    ) : null}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const HINT_MODO: Record<ModoNota, string> = {
  nunca: "Ninguna lámina lleva la nota.",
  si_no_cierra: "Sólo las láminas con alguna barra en 99 % o 101 % la llevan.",
  siempre: "Toda lámina con porcentajes la lleva, sumen o no 100 %.",
};

/** R3 (2026-10-15): cuándo va la nota del redondeo y qué dice: automática (se ve aquí) o propia (se edita aquí). */
function NotaAlPie({ nota, metodo, decimales, acciones }: { nota: { modo: ModoNota; texto: string }; metodo: string; decimales: number; acciones: AccionesCalculos }) {
  const automatico = textoAutomatico(metodo, decimales);
  const propio = nota.texto.trim() !== "";
  // Borrador local: el texto se guarda al salir del campo (un paso deshacible por edición, no por tecla).
  const [borrador, setBorrador] = useState(nota.texto);
  useEffect(() => { setBorrador(nota.texto); }, [nota.texto]);
  return (
    <div className="pulso-f6-regla-general" role="group" aria-label="Nota al pie del redondeo" data-qa-geometry-group="graficos/f6-regla-nota" data-qa-geometry-contract="intrinsic">
      <span className="pulso-f6-regla-lab">Nota al pie</span>
      <div>
        <RadioSegmentado etiqueta="Cuándo va la nota al pie" valor={nota.modo} onCambiar={acciones.onModoNota}
          opciones={[{ clave: "nunca", rotulo: "Nunca" }, { clave: "si_no_cierra", rotulo: "Sólo si una barra no suma 100 %" }, { clave: "siempre", rotulo: "Siempre" }]} />
        <p className="pulso-f6-informe-ayuda">
          {metodo === METODO_REPARTO && nota.modo === "si_no_cierra"
            ? 'Con el reparto toda barra suma 100 %: así ninguna lámina la lleva. Con "Siempre" la nota explica el reparto.'
            : HINT_MODO[nota.modo]}
        </p>
      </div>
      {nota.modo !== "nunca" && (<>
        <span className="pulso-f6-regla-lab">Texto</span>
        <div>
          <RadioSegmentado etiqueta="Texto de la nota" valor={propio ? "propio" : "auto"}
            onCambiar={(v) => acciones.onTextoNota(v === "propio" ? (nota.texto || automatico) : "")}
            opciones={[{ clave: "auto", rotulo: "Automático" }, { clave: "propio", rotulo: "Propio" }]} />
          {propio ? (
            <label className="pulso-f6-nota-propia">
              <span className="pulso-sr-only">Texto propio de la nota del redondeo</span>
              <textarea value={borrador} rows={3} maxLength={300} onChange={(e) => setBorrador(e.target.value)}
                onBlur={() => { if (borrador !== nota.texto) acciones.onTextoNota(borrador); }} />
              <small>{formatoConteo(borrador.length)}/300. Si la lámina ya trae una nota, esta va después.</small>
            </label>
          ) : (
            <p className="pulso-f6-nota-auto"><b>Va a decir:</b> "{automatico}" <span>Cambia sola con el método y los decimales.</span></p>
          )}
        </div>
      </>)}
    </div>
  );
}

export function SeccionCalculos({
  filas,
  nota,
  acciones,
  estado,
  excepciones = [],
}: {
  filas: readonly FilaCalculo[];
  /** R4: gráficos con su propio método o decimales (marcados «Propio» en su tarjeta). */
  excepciones?: readonly Excepcion[];
  nota: NotaRedondeo & { modo: ModoNota; texto: string };
  acciones: AccionesCalculos;
  /** Texto de carga, error o catálogo vacío: ocupa el lugar de la tabla dentro de la sección (C3). */
  estado?: string;
}) {
  const tituloId = useId();
  const cierran = filas.filter((f) => f.admiteMetodo);
  const independientes = filas.filter((f) => !f.admiteMetodo);
  const modificado = nota.procedencia === "propio" || filas.some((f) => f.procedencia === "propio");
  const general = reglaGeneral(filas);
  const nPropias = general.conReglaPropia.length;
  return (
    <section className="pulso-f6-informe-seccion" aria-labelledby={tituloId} data-qa-geometry-member data-qa-geometry-group="graficos/f6-regla-redondeo" data-qa-geometry-contract="intrinsic">
      <CabeceraSeccion
        id={tituloId}
        titulo="Redondeo y decimales"
        modificado={modificado}
        etiquetaVolver="Volver a los cálculos por defecto"
        onVolver={acciones.onVolverTodo}
      />
      {estado ? (
        <p className="pulso-f6-informe-estado" role="status">{estado}</p>
      ) : (
        <>
          {/* R2 (2026-10-15): la regla del informe es la que comparte la mayoría de los tipos; elegirla la escribe en todos. */}
          {/* G6: método, decimales y nota al pie comparten un solo ritmo vertical (antes un hueco extra entre Decimales y Nota). */}
          <div className="pulso-f6-redondeo-filas">
          <div className="pulso-f6-regla-general" role="group" aria-label="Regla para todo el informe" data-qa-geometry-group="graficos/f6-regla-general" data-qa-geometry-contract="intrinsic">
            <span className="pulso-f6-regla-lab">Método</span>
            <div>
              <RadioSegmentado etiqueta="Método de redondeo del informe" valor={general.metodo === METODO_REPARTO ? METODO_REPARTO : METODO_ESTANDAR}
                onCambiar={(m) => acciones.onMetodoEnTodas(m)}
                opciones={[{ clave: METODO_ESTANDAR, rotulo: "Estándar" }, { clave: METODO_REPARTO, rotulo: "Reparto a 100 %" }]} />
              <p className="pulso-f6-informe-ayuda">
                {general.metodo === METODO_REPARTO
                  ? "Cada barra suma exactamente 100 %: el resto se reparte entre las cifras que más perdieron al redondear."
                  : "Cada cifra se redondea sola, como SPSS y Excel. Una barra puede sumar 99 % o 101 %."}
              </p>
            </div>
            <span className="pulso-f6-regla-lab">Decimales</span>
            <div>
              <RadioSegmentado etiqueta="Decimales del informe" valor={general.decimales >= 1 ? "1" : "0"}
                onCambiar={(d) => acciones.onDecimalesEnTodas(Number(d))}
                opciones={[{ clave: "0", rotulo: "Sin decimales" }, { clave: "1", rotulo: "Un decimal" }]} />
            </div>
          </div>
          <NotaAlPie nota={nota} metodo={general.metodo} decimales={general.decimales} acciones={acciones} />
          </div>
          <details className="pulso-f6-regla-tipos" open={nPropias > 0 || undefined}>
            <summary>
              Por tipo de gráfico
              <span className={`pulso-f6-regla-pill${nPropias ? " is-propia" : ""}`}>{nPropias ? `${nPropias} con regla propia` : "todos con la del informe"}</span>
            </summary>
          {cierran.length > 0 ? (
            <>
              <h4 className="pulso-f6-informe-subtitulo">Sus categorías suman 100 %</h4>
              <TablaCalculos filas={cierran} acciones={acciones} titulo="Gráficos cuyas categorías suman 100 %" />
            </>
          ) : null}
          {independientes.length > 0 ? (
            <>
              <h4 className="pulso-f6-informe-subtitulo">Cifras independientes</h4>
              <p className="pulso-f6-informe-ayuda">
                Respuesta múltiple, brechas y series no tienen un total que cerrar: siempre usan redondeo estándar.
              </p>
              <TablaCalculos filas={independientes} acciones={acciones} titulo="Gráficos de cifras independientes" />
            </>
          ) : null}
          </details>
          <ExcepcionesRegla excepciones={excepciones}
            ayuda="Redondeo propio, en la tarjeta del gráfico, le da su método y sus decimales solo a ese gráfico." />
        </>
      )}
    </section>
  );
}
