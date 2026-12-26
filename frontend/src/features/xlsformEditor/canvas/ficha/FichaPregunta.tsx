// Ficha de una pregunta (C9–C11, C13, C15, C19–C23, S8): lo básico se edita aquí (texto, ayuda, código, tipo,
// obligatoria, la lista y la apariencia en la plataforma); condición, restricción, cálculo y filtro se leen con el
// motor y llevan a su pestaña.

import { AparienciaFicha } from "./AparienciaFicha";
import { AvisosFicha } from "./AvisosFicha";
import { CabeceraDesdeDatos, dondeEsta } from "./CabeceraFicha";
import { CampoCodigo } from "./CampoCodigo";
import { avisosDeFicha, etiquetaEscrita, numeroDePregunta } from "./modeloFicha";
import { BloqueFicha } from "./piezasFicha";
import { CampoTextoFormato } from "./CampoTextoFormato";
import { EscalaFicha } from "./EscalaFicha";
import { contextoDeCitas } from "../../helpers/citasTexto";
import { ReglasFicha } from "./ReglasFicha";
import { OtrasColumnasFicha } from "./OtrasColumnasFicha";
import { TipoExtraFicha } from "./TipoExtraFicha";
import { EspecifiqueOtro } from "./EspecifiqueOtro";
import { opcionOtro } from "./especifiqueOtroModelo";
import { preguntasDeListado } from "./OpcionesDeListado";
import { RespuestaFicha } from "./RespuestaFicha";
import type { DatosFicha } from "./tiposFicha";
import { VistaPregunta } from "./VistaPregunta";
import { VersionesFicha } from "./VersionesFicha";
import { leerVersiones } from "../../conjoint/leerVersiones";
import { focoVersiones } from "../../pestanas/PestanaExperimentos";
import { useEffect, useMemo, useRef } from "react";
import { enfocarTexto, tomarFocoAlCrear } from "./focoAlCrear";
import { AvisoOrdenArrastre } from "../../ordenTabla/AvisoOrdenArrastre";
import { BloqueOrdenTabla } from "../../ordenTabla/BloqueOrdenTabla";
import { VariablesOrden } from "../../ordenTabla/VariablesOrden";
import { COLUMNAS_ORDEN } from "../../ordenTabla/modeloOrdenTabla";
import { VariablesRanking } from "../../ordenTabla/VariablesRanking";
import { contraerRanking, motivoParaNoEditar } from "../../ordenTabla/contraerRanking";
import { leerRankingsExpandidos } from "../../ordenTabla/rankingExpandido";
import { LugarFicha } from "../../lugares/LugarFicha";
import { COLUMNA_LUGAR } from "../../lugares/modeloLugar";
import { PreguntaCompartida } from "../../compartidas/Compartidas";
import { rowToRecord } from "../../parsing/sheetUtils";

export function FichaPregunta({ datos }: { datos: DatosFicha }) {
  const { node, structure, survey, choicesHoja, scope, requiredRaw, choices, catalogs, usosPorLista, avisos, acciones } = datos;
  // C13: si el enunciado es la versión sorteada de un experimento, se ven las versiones y se editan en Experimentos.
  const versiones = useMemo(() => (survey ? leerVersiones({ survey }).find((l) => l.pregunta === node.rowIndex) ?? null : null), [survey, node.rowIndex]);
  // Lo que se puede citar en el texto y la ayuda: lo anterior del formulario y, en una repetición, la opción de la vuelta.
  const citas = useMemo(() => contextoDeCitas(structure, node), [structure, node]);
  const numero = numeroDePregunta(structure, node.rowIndex);
  const donde = dondeEsta(node, structure);
  const posicion = numero != null ? `Pregunta ${numero}, ${donde}` : donde;
  const caja = useRef<HTMLElement>(null);
  useEffect(() => {
    if (tomarFocoAlCrear(node.name)) enfocarTexto(caja.current);
  }, [node.name]);
  return (
    <>
      <section ref={caja} className="xfh-caja" data-qa-geometry-group="xlsform/ficha-bloques" data-qa-geometry-contract="intrinsic">
        <CabeceraDesdeDatos datos={datos} posicion={posicion} conTipo />
        <AvisosFicha avisos={avisosDeFicha(avisos, node.typeInfo.base, !versiones)} onIrALista={(lista) => acciones.irPestana("opciones", lista)} onArreglar={acciones.arreglar} />
        {node.typeInfo.base === "rank" ? (
          <AvisoOrdenArrastre fila={node.rowIndex} structure={structure} survey={survey} catalogs={catalogs} onEditar={acciones.editarFormulario} onSeleccionar={acciones.seleccionarFila} />
        ) : null}
        {versiones ? (
          <VersionesFicha diseno={versiones.diseno} onEditarDiseno={() => acciones.irPestana("experimentos", focoVersiones(versiones.diseno.pregunta))} />
        ) : null}
        <BloqueFicha titulo={versiones ? "Ayuda y código" : "Texto"}>
          {versiones ? null : (
            <CampoTextoFormato etiqueta="Pregunta" valor={etiquetaEscrita(survey, node)} onCambio={(v) => acciones.campo("label", v)} placeholder="¿Qué se le pregunta al encuestado?" citas={citas} />
          )}
          <div className="xfh-dos-campos">
            <CampoTextoFormato etiqueta="Ayuda para quien responde" valor={node.hint} onCambio={(v) => acciones.campo("hint", v)} placeholder="Opcional" compacto citas={citas} />
            <CampoCodigo valor={node.name} survey={survey} onCambio={(v) => acciones.campo("name", v)} />
          </div>
          <PreguntaCompartida codigo={node.name} />
        </BloqueFicha>
        <BloqueFicha titulo="Respuesta">
          <RespuestaFicha
            node={node}
            choices={choices}
            catalogs={catalogs}
            usosDeLaLista={usosPorLista.get(node.typeInfo.listName) ?? 0}
            onAsignarLista={acciones.asignarLista}
            onCrearLista={acciones.crearLista}
            onUsarDelBanco={acciones.usarDelBanco}
            onIrListas={(lista) => acciones.irPestana("opciones", lista)}
            listados={preguntasDeListado(structure, node.rowIndex)}
            structure={structure}
            onChoiceFilter={(v) => acciones.campo("choice_filter", v)}
          />
          <TipoExtraFicha node={node} onTipo={(t) => acciones.campo("type", t)} listaConOtro={!!opcionOtro(catalogs, node.typeInfo.listName)} />
          <EspecifiqueOtro node={node} survey={survey} catalogs={catalogs} onEditar={acciones.editarFormulario} onSeleccionar={acciones.seleccionarFila} />
          {node.typeInfo.base === "range" ? (
            <EscalaFicha key={node.rowIndex} parameters={node.parameters} onCambio={(v) => acciones.campo("parameters", v)} />
          ) : null}
        </BloqueFicha>
        {node.typeInfo.base === "select_one" && node.typeInfo.listName ? (
          <BloqueFicha titulo="Lugar">
            <LugarFicha
              valor={survey ? rowToRecord(survey, node.rowIndex)[COLUMNA_LUGAR] ?? "" : ""}
              fila={node.rowIndex}
              lista={node.typeInfo.listName}
              choices={choicesHoja ?? null}
              onNivel={(v) => acciones.campo(COLUMNA_LUGAR, v)}
              onEditar={acciones.editarFormulario}
            />
          </BloqueFicha>
        ) : null}
        {node.ordenTabla ? (
          <>
            <BloqueOrdenTabla config={node.ordenTabla} choices={choices} onCampo={(c, v) => acciones.campo(COLUMNAS_ORDEN[c], v)} />
            <VariablesOrden nombre={node.name} config={node.ordenTabla} choices={choices} />
          </>
        ) : node.rankingExpandido ? (
          <VariablesRanking
            ranking={node.rankingExpandido}
            motivoParaNoEditar={motivoParaNoEditar(catalogs.find((c) => c.listName === node.rankingExpandido!.lista)?.items.map((i) => i.name) ?? [], node.rankingExpandido)}
            onEditar={() => {
              const nombre = node.rankingExpandido!.nombre;
              acciones.editarFormulario((d) => {
                const r = leerRankingsExpandidos(d).find((x) => x.nombre === nombre);
                if (r) contraerRanking(d, r);
              });
            }}
          />
        ) : null}
        <BloqueFicha titulo="Reglas">
          <ReglasFicha
            node={node}
            structure={structure}
            scope={scope}
            requiredRaw={requiredRaw}
            filas={["oblig", "cond", "regla", "calc", "filtro", "repite"]}
            onObligatoria={acciones.obligatoria}
            onRequired={(raw) => acciones.campo("required", raw)}
            onRelevant={(raw) => acciones.campo("relevant", raw)}
            onMensajeObligatoria={(m) => acciones.campo("required_message", m)}
            onIr={acciones.irPestana}
            onSeleccionarFila={acciones.seleccionarFila}
          />
        </BloqueFicha>
        <BloqueFicha titulo="Apariencia en la plataforma">
          <AparienciaFicha
            base={node.typeInfo.base}
            appearance={node.appearance}
            onCambio={(v) => acciones.campo("appearance", v)}
            onIrImpreso={() => acciones.irPestana("impreso", null)}
          />
        </BloqueFicha>
        <BloqueFicha titulo="Otras columnas">
          <OtrasColumnasFicha node={node} variables={scope.variables.filter((v) => (v.rowIndex ?? -1) < node.rowIndex)} onCampo={acciones.campo} />
        </BloqueFicha>
      </section>
      <VistaPregunta node={node} choices={choices} numero={numero} requiredRaw={requiredRaw} />
    </>
  );
}
