// Ficha de una sección o repetición (C14): su título, su condición (vale para todas sus preguntas), si se repite y
// cómo se muestra en la plataforma. Debajo, lo que contiene.

import { useEffect, useRef, useState } from "react";
import { enfocarYSeleccionar, tomarFocoAlCrear } from "./focoAlCrear";
import { INFO_MARCA } from "../../kit";
import { ContenidoFicha } from "./ContenidoFicha";
import { CuentaRepeticion } from "./CuentaRepeticion";
import { AparienciaFicha } from "./AparienciaFicha";
import { AvisosFicha } from "./AvisosFicha";
import { CabeceraDesdeDatos } from "./CabeceraFicha";
import { CampoCodigo } from "./CampoCodigo";
import { FilaRegla } from "./FilaRegla";
import { etiquetaEscrita, piezasDeBloque, resumenDeContenido } from "./modeloFicha";
import { calculosDeVuelta, escribirCalculosDeVuelta } from "./modeloRepeticion";
import { crearDatoDeVuelta, escribirListado } from "./modeloListado";
import { escribirVueltaPorLista } from "./modeloVueltaPorLista";
import { resumenDeVueltas } from "./resumenVueltas";
import { BloqueFicha, CampoTexto } from "./piezasFicha";
import { ReglasFicha } from "./ReglasFicha";
import type { DatosFicha } from "./tiposFicha";
import { getCell } from "../../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../../types";

export function FichaSeccion({ datos }: { datos: DatosFicha }) {
  const { node, structure, survey, scope, avisos, acciones, catalogs } = datos;
  // En una repetición, cuántas veces se repite es lo primero que se decide: la fila nace abierta (2026-12-07).
  const [repiteAbierta, setRepiteAbierta] = useState(node.kind === "repeat");
  const esRep = node.kind === "repeat";
  const caja = useRef<HTMLElement>(null);
  useEffect(() => {
    if (tomarFocoAlCrear(node.name)) enfocarYSeleccionar(caja.current);
  }, [node.name]);
  // Lo que contiene, contado por clase como su Contenido: "8 preguntas y 1 cálculo", "4 cálculos" (2026-12-08).
  const posicion = resumenDeContenido(piezasDeBloque(structure, node.rowIndex));
  const titulo = (node.label ?? "").trim();
  const tecnico = !titulo || titulo === node.name;
  const cuenta = (node.repeat_count ?? "").trim();
  // Cuántas veces, con el texto de la pregunta que da el número y no su código (2026-12-08: decía "Veces: n_miembros").
  const vueltas = resumenDeVueltas(cuenta, structure);
  const veces = vueltas ? `${vueltas.charAt(0).toUpperCase()}${vueltas.slice(1)}` : "Las veces que elija el encuestador";
  // Traer datos o filtrar el listado escribe cálculos antes de la repetición y corre su fila: la ficha sigue a la
  // misma repetición por su código, en vez de quedarse en la fila de antes (que pasa a ser otra pieza).
  const conLaMisma = (mutar: (draft: XlsformEditorWorkbook) => void) => {
    let nueva = -1;
    acciones.editarFormulario((draft) => {
      mutar(draft);
      nueva = draft.survey.rows.findIndex((_, i) => /^begin[_ ](repeat|group)$/.test(getCell(draft.survey, i, "type").trim()) && getCell(draft.survey, i, "name").trim() === node.name);
    });
    if (nueva >= 0 && nueva !== node.rowIndex) acciones.seleccionarFila(nueva);
  };
  return (
    <>
      <section ref={caja} className="xfh-caja" data-qa-geometry-group="xlsform/ficha-bloques" data-qa-geometry-contract="intrinsic">
        <CabeceraDesdeDatos datos={datos} posicion={posicion} conTipo={false} />
        <AvisosFicha avisos={avisos} onIrALista={(lista) => acciones.irPestana("opciones", lista)} onArreglar={acciones.arreglar} />
        <BloqueFicha titulo="Título">
          <CampoTexto
            etiqueta="Lo que ve el encuestado al entrar"
            valor={etiquetaEscrita(survey, node)}
            onCambio={(v) => acciones.campo("label", v)}
            multilinea
            grande
            enterConfirma
            placeholder="Ej. Datos de la vivienda"
            ayuda={tecnico ? "El título actual es técnico: el encuestado lo verá tal cual." : undefined}
          />
          <div className="xfh-dos-campos is-solo-codigo">
            <CampoCodigo valor={node.name} survey={survey} onCambio={(v) => acciones.campo("name", v)} />
          </div>
        </BloqueFicha>
        <BloqueFicha titulo="Reglas">
          <ReglasFicha
            node={node}
            structure={structure}
            scope={scope}
            filas={["cond"]}
            onRelevant={(raw) => acciones.campo("relevant", raw)}
            onIr={acciones.irPestana}
            onSeleccionarFila={acciones.seleccionarFila}
          />
          <ul className="xfh-reglas is-continua" aria-label="Repetición">
            <FilaRegla
              glifo="repite"
              tono={INFO_MARCA.repite.tono}
              nombre="Se repite"
              estado={esRep ? "on" : "off"}
              resumen={esRep ? veces : "Una sola vez"}
              resumenPlano={esRep ? veces : undefined}
              abierta={repiteAbierta}
              onAlternar={() => setRepiteAbierta((v) => !v)}
            >
              {esRep ? (
                <>
                  <p className="xfh-det__p">Las preguntas de la sección se piden varias veces, una por cada caso.</p>
                  <CuentaRepeticion
                    raw={cuenta}
                    structure={structure}
                    filaRepeticion={node.rowIndex}
                    onCambio={(v) => acciones.campo("repeat_count", v)}
                    onCalculosDeVuelta={(pregunta) => {
                      const existentes = calculosDeVuelta(structure, node.rowIndex);
                      conLaMisma((draft) => { escribirCalculosDeVuelta(draft, node.rowIndex, node.name, pregunta, existentes); });
                    }}
                    catalogs={catalogs}
                    onListado={(listado, filtro) => conLaMisma((draft) => { escribirListado(draft, structure, node.rowIndex, node.name, listado, filtro); })}
                    onDatoDeVuelta={(listado, pregunta) => conLaMisma((draft) => { crearDatoDeVuelta(draft, node.rowIndex, node.name, listado, pregunta); })}
                    onVueltaPorLista={(lista) => {
                      const catalogo = catalogs.find((c) => c.listName === lista);
                      if (catalogo) conLaMisma((draft) => { escribirVueltaPorLista(draft, node.rowIndex, node.name, catalogo); });
                    }}
                  />
                  <div className="xfh-det__pie"><button type="button" className="xfh-boton" onClick={acciones.alternarRepeticion}>Volver a sección simple</button></div>
                </>
              ) : (
                <>
                  <p className="xfh-det__p">Una repetición pide estas preguntas varias veces, por ejemplo una vez por cada miembro del hogar.</p>
                  <div className="xfh-det__pie"><button type="button" className="xfh-boton is-primario" onClick={acciones.alternarRepeticion}>Convertir en repetición</button></div>
                </>
              )}
            </FilaRegla>
          </ul>
        </BloqueFicha>
        <BloqueFicha titulo="Apariencia en la plataforma">
          <AparienciaFicha base="begin_group" appearance={node.appearance} onCambio={(v) => acciones.campo("appearance", v)} />
        </BloqueFicha>
      </section>
      <section className="xfh-caja xfh-contenido">
        <ContenidoFicha structure={structure} filaSeccion={node.rowIndex} onSelectRow={acciones.seleccionarFila} />
      </section>
    </>
  );
}
