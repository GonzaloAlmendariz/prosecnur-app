// Filtrar respuestas (18-12, pedido de Gonzalo: "el filtro aún no toma en cuenta opciones múltiples; puedo querer
// filtrar por más de una región"). Cada condición es una tarjeta: la pregunta, cómo se compara y, si la pregunta tiene
// lista, sus respuestas como fichas que se marcan varias a la vez (las mismas fichas de Excluir respuestas y Corte, con
// su n). Los números y los textos se escriben. Arriba, las condiciones en una frase y la base que queda.
//
// Reemplaza al "Motor de filtros" (v2/inspector/FiltersPanel.tsx), que pedía escribir códigos separados por comas y
// mostraba el nombre interno de la variable.

import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import type { GraficadorRef, Slide } from "../../../../api/client";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { Panel } from "../../../../components/Panel";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { useSession } from "../../../../lib/SessionContext";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Filter, Plus, Trash2 } from "../../../../vendor/lucide-react";
import { useGraficosReportScope } from "../../reportScope";
import { usePlanStore } from "../../store";
import VariablePicker from "../../VariablePicker";
import { formatVarRef, parseVarRef, useVariables, type VarWithSource } from "../../useVariables";
import { useNBaseFiltrada } from "../maqueta/useNBaseFiltrada";
import { preguntaDelHueco } from "../modeloMaqueta";
import { SelectorCategorias } from "../SelectorCategorias";
import { FichasEscritas } from "../FichasEscritas";
import { useCategoriasGrafico } from "../useCategoriasGrafico";
import {
  admiteFiltro, claseDeFiltro, codigosDe, fraseDeRegla, leerReglas, nuevaRegla, operadorPara, OPERADORES_POR_CLASE,
  reglaCompleta, reglasAGuardar, valorDeCodigos, type ClaseFiltro, type OperadorFiltro, type ReglaFiltro,
} from "./modeloFiltros";
import "./filtrarRespuestas.css";

type Props = { slide: Slide; slot: string };

export function FiltrarRespuestas({ slide, slot }: Props) {
  const updateSlotArgs = usePlanStore((s) => s.updateSlotArgs);
  const { variables } = useVariables();
  const scope = useGraficosReportScope(useLocation().search);
  const baseActiva = useSession().state?.active_base ?? null;
  const ref = (slide.payload as Record<string, unknown>)[slot] as GraficadorRef | undefined;
  const guardadas = useMemo(() => leerReglas(ref?.args?.filtros), [ref?.args?.filtros]);
  const [reglas, setReglas] = useState<ReglaFiltro[]>(() => (Array.isArray(guardadas) ? guardadas : []));
  const nFiltrada = useNBaseFiltrada(slide);

  // La base del gráfico de este hueco: los filtros se leen en las filas de esa base, así que sólo se ofrecen sus
  // preguntas. Se lee del hueco y no de la lámina, que con dos gráficos no tiene una sola pregunta.
  const pregunta = preguntaDelHueco(slide, slot);
  const base = parseVarRef(pregunta).source ?? (scope === "consolidated" ? null : baseActiva);

  const varDe = (nombre: string): VarWithSource | undefined =>
    variables.find((v) => v.name === nombre && (!base || v.source === base)) ?? variables.find((v) => v.name === nombre);

  if (!Array.isArray(guardadas)) {
    return (
      <div className="pulso-f6-filtrar">
        <p className="pulso-f6-filtrar-fijo">
          Este gráfico está acotado por el plan a{" "}
          {guardadas.fijo.map((f) => `${varDe(f.variable)?.label || f.variable} = ${f.valores.join(", ")}`).join("; ")}.
          Ese acotado sale del grupo que se repite y no se cambia aquí.
        </p>
      </div>
    );
  }

  const guardar = (siguiente: ReglaFiltro[]) => {
    setReglas(siguiente);
    updateSlotArgs(slide.id, slot, { filtros: reglasAGuardar(siguiente) });
  };
  const cambiar = (id: string, cambio: Partial<ReglaFiltro>) => guardar(reglas.map((r) => (r.id === id ? { ...r, ...cambio } : r)));
  const quitar = (id: string) => guardar(reglas.filter((r) => r.id !== id));
  const agregar = () => guardar([...reglas, nuevaRegla()]);

  const completas = reglas.filter(reglaCompleta);

  return (
    <div className="pulso-f6-filtrar">
      {reglas.length === 0 ? (
        <EstadoVacio
          icono={<Filter size={16} aria-hidden="true" />}
          titulo="Sin filtro"
          descripcion="El gráfico cuenta todas las respuestas de la base. Un filtro lo deja en un grupo: una o varias regiones, un rango de edad, un público."
          accion={<PulsoButton variant="primary" size="sm" onClick={agregar}><Plus size={14} aria-hidden="true" />Agregar condición</PulsoButton>}
        />
      ) : (
        <>
          <ResumenFiltro reglas={completas} varDe={varDe} base={base} scope={scope} nBase={nFiltrada} />
          <ol className="pulso-f6-filtrar-lista">
            {reglas.map((regla, i) => (
              <li key={regla.id} className="pulso-f6-filtrar-item">
                {i > 0 && <span className="pulso-f6-filtrar-y" aria-hidden="true">y</span>}
                <TarjetaCondicion
                  regla={regla}
                  indice={i}
                  base={base}
                  scope={scope}
                  info={varDe(regla.variable)}
                  onCambio={(c) => cambiar(regla.id, c)}
                  onQuitar={() => quitar(regla.id)}
                />
              </li>
            ))}
          </ol>
          <div className="pulso-f6-filtrar-pie">
            <PulsoButton variant="secondary" size="sm" onClick={agregar}><Plus size={14} aria-hidden="true" />Agregar condición</PulsoButton>
            <PulsoButton variant="ghost" size="sm" onClick={() => guardar([])}>Quitar el filtro</PulsoButton>
          </div>
        </>
      )}
    </div>
  );
}

function refCalificada(variable: string, base: string | null): string {
  return variable ? formatVarRef(base, variable, !!base) : "";
}

function ResumenFiltro({ reglas, varDe, base, scope, nBase }: {
  reglas: ReglaFiltro[];
  varDe: (n: string) => VarWithSource | undefined;
  base: string | null;
  scope: "active" | "consolidated";
  nBase: number | null;
}) {
  if (!reglas.length) {
    return <p className="pulso-f6-filtrar-resumen is-vacio">Una condición sin pregunta o sin respuestas no acota nada.</p>;
  }
  return (
    <div className="pulso-f6-filtrar-resumen" role="status">
      <span className="pulso-f6-filtrar-resumen-rotulo">El gráfico cuenta a quienes cumplen</span>
      <ul className="pulso-f6-filtrar-frases">
        {reglas.map((r) => <FraseRegla key={r.id} regla={r} info={varDe(r.variable)} base={base} scope={scope} />)}
      </ul>
      {nBase !== null && <span className="pulso-f6-filtrar-base">Base del gráfico con el filtro: {formatoConteo(nBase)}</span>}
    </div>
  );
}

function FraseRegla({ regla, info, base, scope }: { regla: ReglaFiltro; info?: VarWithSource; base: string | null; scope: "active" | "consolidated" }) {
  const conLista = claseDe(info) === "lista";
  const cats = useCategoriasGrafico(conLista ? refCalificada(regla.variable, base) : "", scope);
  const etiquetas = new Map<string, string>();
  for (const c of info?.choices ?? []) etiquetas.set(c.name, c.label || c.name);
  if (cats.fase === "lista") for (const c of cats.datos.categorias) etiquetas.set(c.codigo, c.etiqueta || c.codigo);
  return <li>{fraseDeRegla(regla, info?.label || regla.variable, (c) => etiquetas.get(c) ?? c)}</li>;
}

function claseDe(info: VarWithSource | undefined): ClaseFiltro {
  return info ? claseDeFiltro(info.tipo, (info.choices?.length ?? 0) > 0) : "lista";
}

function TarjetaCondicion({ regla, indice, base, scope, info, onCambio, onQuitar }: {
  regla: ReglaFiltro;
  indice: number;
  base: string | null;
  scope: "active" | "consolidated";
  info?: VarWithSource;
  onCambio: (c: Partial<ReglaFiltro>) => void;
  onQuitar: () => void;
}) {
  const clase = claseDe(info);
  const ops = OPERADORES_POR_CLASE[clase];
  const op = operadorPara(clase, regla.op);
  const idBase = `filtro-${regla.id}`;
  const rotulo = `Condición ${indice + 1}`;

  const elegirPregunta = (ref: string | null) => {
    const nombre = parseVarRef(ref ?? "").name;
    if (nombre === regla.variable) return;
    // Otra pregunta: sus respuestas son otras, así que el valor se vacía y el operador se ajusta a su clase.
    onCambio({ variable: nombre, value: "", literal: undefined, op: regla.op === "notin" || regla.op === "neq" ? "notin" : "in" });
  };

  return (
    <Panel variant="content" className="pulso-f6-filtrar-tarjeta" aria-label={rotulo}>
      <header className="pulso-f6-filtrar-tarjeta-cab">
        <span className="pulso-f6-filtrar-tarjeta-num" aria-hidden="true">{indice + 1}</span>
        <div className="pulso-f6-filtrar-pregunta">
          <VariablePicker
            value={refCalificada(regla.variable, base)}
            onChange={elegirPregunta}
            placeholder="Elegir la pregunta"
            filter={admiteFiltro}
            soloBase={base}
            ocultarBase
          />
        </div>
        <PulsoButton variant="icon" intent="remove" size="sm" aria-label={`Quitar la ${rotulo.toLowerCase()}`} onClick={onQuitar}><Trash2 size={14} aria-hidden="true" /></PulsoButton>
      </header>

      {regla.variable && (
        <div className="pulso-f6-filtrar-tarjeta-cuerpo">
          {clase === "lista" ? (
            <GlidingRadioGroup
              value={op}
              options={ops}
              getOptionValue={(o) => o.op}
              onValueChange={(nuevo: OperadorFiltro) => onCambio({ op: nuevo })}
              className="pulso-segmentado is-compacto"
              aria-label={`Cómo se compara, ${rotulo.toLowerCase()}`}
            >
              {(o) => <span>{o.rotulo}</span>}
            </GlidingRadioGroup>
          ) : (
            <div className="pulso-f6-filtrar-comparar">
              <PulsoSelect
                size="sm"
                value={op}
                options={ops.map((o) => ({ value: o.op, label: o.rotulo }))}
                onValueChange={(v) => onCambio({ op: v as OperadorFiltro })}
                ariaLabel={`Cómo se compara, ${rotulo.toLowerCase()}`}
              />
              <PulsoInput
                id={`${idBase}-valor`}
                size="sm"
                type={clase === "numero" ? "number" : "text"}
                inputMode={clase === "numero" ? "decimal" : undefined}
                value={typeof regla.value === "string" ? regla.value : regla.value.join(", ")}
                placeholder={clase === "numero" ? "Número" : "Texto"}
                aria-label={`Valor, ${rotulo.toLowerCase()}`}
                onChange={(e) => onCambio({ value: e.target.value, literal: undefined, op })}
              />
            </div>
          )}

          {clase === "lista" && (
            <SelectorCategorias
              id={`${idBase}-respuestas`}
              etiqueta={<span className="pulso-f6-dato-rotulo">Respuestas</span>}
              variable={refCalificada(regla.variable, base)}
              scope={scope}
              graficador=""
              valor={regla.value}
              modo="elegir"
              onCambio={(codigos) => onCambio({ ...valorDeCodigos(codigos), op })}
              nota={codigosDe(regla).length > 1 ? (
                <span className="pulso-f6-dato-ayuda">
                  {op === "notin" ? "Deja fuera a quien marcó cualquiera de las elegidas." : "Cuenta a quien marcó cualquiera de las elegidas."}
                </span>
              ) : null}
              textoRespaldo={<FichasEscritas id={`${idBase}-codigos`} rotulo="Código de la respuesta" valores={codigosDe(regla)}
                onCambio={(codigos) => onCambio({ ...valorDeCodigos(codigos), op })} />}
            />
          )}
        </div>
      )}
    </Panel>
  );
}
