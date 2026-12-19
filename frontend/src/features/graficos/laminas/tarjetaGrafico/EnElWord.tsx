// «En el Word» de la tarjeta de un gráfico (F6.2, F-d): cómo sale este gráfico en el documento Word, con lo que el
// motor ya lee por gráfico (`enElWord.ts`). Sección intrínseca con encabezado propio; nada se recorta (C4).

import { useId } from "react";
import { leerModoInforme, leerModoLamina, MODOS_MULTI_INFORME, MODOS_MULTI_LAMINA, rotuloHeredado } from "../../word/modeloMultiWord";
import type { ArgMetadata, GraficadorRef } from "../../../../api/graficos";
import { Switch } from "../../../../components/Switch";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { AyudaGlobo } from "../AyudaGlobo";
import { BarraExtraControl } from "../../BarraExtraControl";
import { SLIDE_GRAF_SLOTS, usePlanStore } from "../../store";
import { leerEtiquetaCorta } from "../argsDatosGrafico";
import {
  admiteTitulo,
  aplicaRotuloWord,
  patchRotuloWord,
  repiteRotuloWord,
  tituloDeFigura,
  tituloWordPorDefecto,
  type TituloDeFigura,
} from "./enElWordModel";
import { leerTablaWord, aplicaTablaWord, NOTA_TABLA_WORD, patchTablaWord, tablaWordPorLaLamina, NOTA_TABLA_WORD_HEREDADA } from "./tablaWord";
import { leerTwoBox } from "./twoBox";
import { leerBarraExtraWord, NOTA_WORD_IGUAL, NOTA_WORD_PROPIA, patchBarraExtraWord } from "./twoBoxWord";
import "./tarjetaGrafico.css";

/** Valor del select para seguir al informe (Radix reserva la cadena vacía). */
const COMO_EL_INFORME = "__informe";
/** W2: con "Por pregunta" (mismo_actor_escala) cada figura sale titulada con su enunciado; el título declarado solo
 *  cambia algo cuando la figura junta varias preguntas ("juntar", "un_grafico", "un_grafico_mismo_publico"). */
const MODOS_CON_TITULO_DE_FIGURA: ReadonlySet<string> = new Set(["juntar", "un_grafico", "un_grafico_mismo_publico"]);

type Props = { slideId: string; slot: string; valor: GraficadorRef; argsDelRegistro: readonly ArgMetadata[] };

const COMO_SALE: Record<TituloDeFigura, string> = {
  propio: "Sale como figura Gráfico N, con su título en la línea siguiente y la base centrada debajo.",
  lamina: "Sale como figura Gráfico N con el título de la lámina (pestaña Lámina) y la base centrada debajo.",
  lamina_y_pregunta: "Cada pregunta o tema sale como su propia figura Gráfico N, con el título de la lámina seguido del de la pregunta, y la base centrada debajo.",
};

export function EnElWord({ slideId, slot, valor, argsDelRegistro }: Props) {
  const id = useId();
  const presets = usePlanStore((s) => s.presets);
  const wPresets = usePlanStore((s) => s.wPresets);
  const tipo = usePlanStore((s) => s.plan.slides.find((x) => x.id === slideId)?.tipo);
  const updateSlotArgs = usePlanStore((s) => s.updateSlotArgs);
  const args = (valor.args ?? {}) as Record<string, unknown>;
  const set = (patch: Record<string, unknown>) => updateSlotArgs(slideId, slot, patch);
  const variable = typeof args.var === "string" ? args.var : "";
  const titulo = tituloDeFigura(valor.graficador, tipo ? (SLIDE_GRAF_SLOTS[tipo] ?? []).length : 1);
  const conTitulo = titulo === "propio" && admiteTitulo(argsDelRegistro);
  const conRotulo = aplicaRotuloWord(valor.graficador, args);
  const repite = conRotulo && repiteRotuloWord(valor.graficador, args, presets, wPresets);
  const modoEfectivo = leerModoLamina(args) || leerModoInforme(wPresets as Record<string, Record<string, unknown>>);
  const barraWord = leerBarraExtraWord(valor.graficador, args, presets);
  const estadoPpt = leerTwoBox(valor.graficador, args, presets);
  const conTablaWord = aplicaTablaWord(valor.graficador, args);
  const tablaWord = conTablaWord && leerTablaWord(args);
  const tablaPorLamina = conTablaWord && tablaWordPorLaLamina(args);
  const porDefecto = tituloWordPorDefecto(variable ? leerEtiquetaCorta(args, variable) : "", "");

  return (
    // H4: la cabecera «En el Word» es la de su sección plegable (SeccionPlegable, en DatosGrafico).
    <div className="pulso-f6-word" data-qa-geometry-group="graficos/f6-word" data-qa-geometry-contract="intrinsic" data-qa="en-el-word">
      {/* ADR 0135 §8: cómo sale la figura va en el «?» del rótulo. En las multiapiladas depende de su forma (W6): lo
          explica el «?» del control de abajo. */}
      {valor.graficador !== "p_barras_multiapiladas" && (
        <span className="pulso-f6-dato-rotulo" data-qa="como-sale-word">
          En el Word
          <AyudaGlobo id={`${id}-como-sale`} rotulo="En el Word" detalle={COMO_SALE[titulo]} />
        </span>
      )}
      {conTitulo && (
        <div className="pulso-f6-dato is-apilado">
          <label className="pulso-f6-dato-rotulo" htmlFor={`${id}-titulo`}>
            Título de la figura
            <AyudaGlobo id={`${id}-titulo-ayuda`} rotulo="Título de la figura"
              detalle="También encabeza este gráfico en la lámina. Vacío usa la etiqueta corta o la pregunta." />
          </label>
          <input
            id={`${id}-titulo`}
            className="pulso-f6-input"
            value={typeof args.titulo === "string" ? args.titulo : ""}
            placeholder={porDefecto || "El texto de la pregunta"}
            aria-describedby={`${id}-titulo-ayuda`}
            onChange={(e) => set({ titulo: e.target.value.trim() ? e.target.value : null })}
          />
        </div>
      )}
      {/* W6: cómo sale la multiapilada en el Word; vacío sigue al informe (Word, Gráficos). */}
      {valor.graficador === "p_barras_multiapiladas" && (
        <div className="pulso-f6-dato is-apilado">
          <label className="pulso-f6-dato-rotulo" htmlFor={`${id}-multi`}>
            Cómo sale en el Word
            <AyudaGlobo id={`${id}-multi-ayuda`} rotulo="Cómo sale en el Word"
              detalle={`${MODOS_MULTI_INFORME.find((m) => m.clave === modoEfectivo)?.detalle ?? ""} Solo cambia el Word; la lámina del PPT no se toca.`.trim()} />
          </label>
          <PulsoSelect id={`${id}-multi`} size="sm" className="pulso-f6-dato-select" describedBy={`${id}-multi-ayuda`}
            value={leerModoLamina(args) || COMO_EL_INFORME}
            onValueChange={(v) => set({ word_multiapiladas: v === COMO_EL_INFORME ? null : v })}
            options={[
              { value: COMO_EL_INFORME, label: `Como el informe (${rotuloHeredado(leerModoInforme(wPresets as Record<string, Record<string, unknown>>))})` },
              ...MODOS_MULTI_LAMINA.map((m) => ({ value: m.clave, label: m.rotulo })),
            ]} />
          {MODOS_CON_TITULO_DE_FIGURA.has(modoEfectivo) && (
            <>
              <label className="pulso-f6-dato-rotulo" htmlFor={`${id}-titfig`}>
                Título de la figura en el Word
                <AyudaGlobo id={`${id}-titfig-ayuda`} rotulo="Título de la figura en el Word"
                  detalle="Encabeza la figura que junta varias preguntas o temas. Vacío, sale sin título." />
              </label>
              <input id={`${id}-titfig`} className="pulso-f6-input" value={typeof args.word_titulo_figura === "string" ? args.word_titulo_figura : ""}
                placeholder="Sin título" aria-describedby={`${id}-titfig-ayuda`}
                onChange={(e) => set({ word_titulo_figura: e.target.value.trim() ? e.target.value : null })} />
            </>
          )}
        </div>
      )}
      {barraWord && estadoPpt && (
        <BarraExtraControl
          qa="barra-extra-word"
          rotulo="Columna de Top Two Box en el Word"
          ariaLabel="Columna de Top Two Box o de media en el Word"
          ayuda={NOTA_WORD_IGUAL}
          valor={barraWord.valor}
          onChange={(v) => set(patchBarraExtraWord(valor.graficador, args, presets, v))}
          escala={{ fase: "externa", nota: "Las categorías de cada box son las de la tarjeta del gráfico (en Cifras)." }}
          etiquetas={estadoPpt.forma === "por_bloque" ? {} : { top2box: estadoPpt.top.etiquetas, bottom2box: estadoPpt.bottom.etiquetas }}
          heredada={barraWord.propia ? NOTA_WORD_PROPIA : undefined}
          restablecer={barraWord.propia ? { rotulo: "Usar la del PPT", onClick: () => set(patchBarraExtraWord(valor.graficador, args, presets, barraWord.ppt)) } : undefined}
        />
      )}
      {conTablaWord && (
        <div className="pulso-f6-dato is-apilado" data-qa="tabla-word">
          <div className="pulso-f6-dato">
            <span className="pulso-f6-dato-rotulo" id={`${id}-tabla`}>
              Tabla de datos en el Word
              <AyudaGlobo id={`${id}-tabla-ayuda`} rotulo="Tabla de datos en el Word" detalle={`${NOTA_TABLA_WORD}.`} />
            </span>
            <Switch
              checked={tablaWord}
              disabled={tablaPorLamina}
              ariaLabel="Tabla de datos en el Word"
              onToggle={() => set(patchTablaWord(args, !tablaWord))}
            />
          </div>
          {/* Estado, no ayuda: la tabla la decide la lámina y el interruptor queda deshabilitado. */}
          {tablaPorLamina && <span className="pulso-f6-dato-ayuda" role="note">{`${NOTA_TABLA_WORD_HEREDADA}.`}</span>}
        </div>
      )}
      {conRotulo && (
        <div className="pulso-f6-dato">
          <span className="pulso-f6-dato-rotulo" id={`${id}-rotulo`}>Repetir la pregunta junto a la barra</span>
          <Switch
            checked={repite}
            ariaLabel="Repetir la pregunta junto a la barra en el Word"
            onToggle={() => set(patchRotuloWord(valor.graficador, args, presets, wPresets, !repite))}
          />
        </div>
      )}
    </div>
  );
}
