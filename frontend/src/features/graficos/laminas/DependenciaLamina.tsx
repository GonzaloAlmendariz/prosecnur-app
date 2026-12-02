// «Dependencia» entre los dos gráficos de una lámina (Gonzalo, 2026-10-14: «la dependencia no es un tipo de gráfico sino
// que cuando hay dos gráficos en un solo slide se puede establecer dependencia entre gráficos»). Uno es la pregunta filtro y
// el otro sólo lo respondieron quienes dieron ciertas respuestas: su base pasa a ser la de ellos y la lámina los une con la
// llave del recetario (p192–p194). Se guarda en `payload.meta.dependencia = { de, habilita }` (graficos_dependencia.R).

import { useId } from "react";
import { Switch } from "../../../components/Switch";
import { PulsoSelect } from "../../../components/PulsoSelect";
import type { GraficadorRef, Slide } from "../../../api/graficos";
import { leerSlideMeta } from "../slideMeta";
import { usePlanStore } from "../store";
import { parseVarRef, useVariables } from "../useVariables";
import { proponerDependencia } from "./propuestaDependencia";
import { PulsoButton } from "../../../components/PulsoButton";
import { ChipSeleccion } from "../../../components/ChipSeleccion";

/** Las láminas que admiten dependencia y sus dos ranuras, en el orden en que se leen. */
export const LAMINAS_CON_DEPENDENCIA: Readonly<Record<string, readonly [string, string]>> = {
  p_slide_2_graficos: ["izquierda", "derecha"],
  p_slide_2_graficos_vertical: ["superior", "inferior"],
};
const NOMBRE: Readonly<Record<string, string>> = { izquierda: "de la izquierda", derecha: "de la derecha", superior: "de arriba", inferior: "de abajo" };

/** Valor del select para "sin dependencia" (Radix reserva la cadena vacía). */
const SIN_DEPENDENCIA = "__no";

export type Dependencia = { de: string; habilita: string[]; frase?: string; rotulo?: string };

/** La dependencia guardada en la lámina (o `null`). */
export function dependenciaDe(slide: Pick<Slide, "tipo" | "payload">): (Dependencia & { a: string }) | null {
  const ranuras = LAMINAS_CON_DEPENDENCIA[slide.tipo];
  const d = leerSlideMeta(slide).dependencia as Record<string, unknown> | undefined;
  if (!ranuras || !d || typeof d.de !== "string" || !ranuras.includes(d.de)) return null;
  // Una sola respuesta llega como texto suelto (el JSON de R desempaca el vector de largo uno).
  const habilita = (Array.isArray(d.habilita) ? d.habilita : typeof d.habilita === "string" ? [d.habilita] : []).map(String).filter(Boolean);
  const texto = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : undefined);
  const frase = texto(d.frase); const rotulo = texto(d.rotulo);
  return { de: d.de, a: ranuras.find((r) => r !== d.de) as string, habilita, ...(frase ? { frase } : {}), ...(rotulo ? { rotulo } : {}) };
}

/** Quiénes forman la base del dependiente si nadie lo escribió, como la lámina (`.lam_filtro_sub_base`): «que respondieron «Sí»». */
export function quienesPorDefecto(habilita: readonly string[]): string {
  if (habilita.length === 0) return "que respondieron";
  return `que respondieron ${habilita.map((h) => `"${h}"`).join(habilita.length > 2 ? ", " : " o ")}`;
}

export function DependenciaLamina({ slide }: { slide: Slide }) {
  const id = useId();
  const idHab = useId();
  const updatePayload = usePlanStore((s) => s.updateSlidePayload);
  const { variables } = useVariables();
  const ranuras = LAMINAS_CON_DEPENDENCIA[slide.tipo];
  if (!ranuras) return null;
  const dep = dependenciaDe(slide);
  const guardar = (d: Dependencia | null) => {
    const meta = { ...(leerSlideMeta(slide) as Record<string, unknown>) };
    if (d) meta.dependencia = d; else delete meta.dependencia;
    updatePayload(slide.id, { meta });
  };
  const grafico = (slot: string) => (slide.payload as Record<string, unknown>)[slot] as GraficadorRef | undefined;
  const independiente = dep ? grafico(dep.de) : undefined;
  const ref = typeof independiente?.args?.var === "string" ? parseVarRef(independiente.args.var as string) : null;
  const variable = ref ? variables.find((v) => v.name === ref.name && (!ref.source || v.source === ref.source)) : undefined;
  const respuestas = (variable?.choices ?? []).map((c) => String(c.label ?? c.name)).filter(Boolean);
  const elegidas = new Set(dep?.habilita ?? []);
  // Lo escrito tal cual (con su espacio final mientras se teclea); la lámina lo usa recortado.
  const cruda = (leerSlideMeta(slide).dependencia ?? {}) as Record<string, unknown>;
  const actualizar = (cambios: Record<string, unknown>) => {
    if (!dep) return;
    const d = Object.fromEntries(Object.entries({ ...cruda, ...cambios }).filter(([, v]) => v !== undefined));
    guardar(d as Dependencia);
  };
  const alternar = (r: string) => actualizar({ habilita: respuestas.filter((x) => (x === r ? !elegidas.has(x) : elegidas.has(x))) });
  const fraseEscrita = typeof cruda.frase === "string" ? cruda.frase : "";
  const cambiarFrase = (t: string) => actualizar({ frase: t.trim() ? t : undefined });
  // p192: el rótulo corto a la izquierda de la barra del dependiente («Participaron»). Encendido aunque esté vacío.
  const conRotulo = typeof cruda.rotulo === "string";
  const rotuloEscrito = conRotulo ? (cruda.rotulo as string) : "";
  const dependiente = dep ? grafico(dep.a) : undefined;
  const admiteRotulo = dependiente?.graficador === "p_barras_apiladas";
  const [a, b] = ranuras;
  const propuesta = proponerDependencia(ranuras, grafico, variables);
  const mismaPropuesta = !!propuesta && !!dep && dep.de === propuesta.de
    && dep.habilita.length === propuesta.habilita.length && propuesta.habilita.every((r) => elegidas.has(r));
  return (
    <section data-qa="dependencia-lamina" aria-labelledby={id}>
      <h3 className="pulso-f6-subtitulo pulso-f6-inspector-apartado" id={id}>Dependencia</h3>
      {/* G4: apilado, para que la opción elegida ("El gráfico de abajo depende del de arriba") se lea entera. */}
      <div className="pulso-f6-dato is-apilado">
        <label className="pulso-f6-dato-rotulo" htmlFor={`${id}-sel`}>Un gráfico depende del otro</label>
        <PulsoSelect id={`${id}-sel`} size="sm" className="pulso-f6-dato-select" value={dep?.de ?? SIN_DEPENDENCIA}
          onValueChange={(v) => guardar(v === SIN_DEPENDENCIA ? null : { de: v, habilita: [] })}
          options={[
            { value: SIN_DEPENDENCIA, label: "No" },
            { value: a, label: `El gráfico ${NOMBRE[b]} depende del ${NOMBRE[a]}` },
            { value: b, label: `El gráfico ${NOMBRE[a]} depende del ${NOMBRE[b]}` },
          ]} />
      </div>
      {propuesta && !mismaPropuesta && (
        <div className="pulso-f6-dato is-apilado" data-qa="dependencia-propuesta">
          <span className="pulso-f6-dato-ayuda" role="note">
            Según el formulario, el gráfico {NOMBRE[ranuras.find((r) => r !== propuesta.de) as string]} sólo lo responden quienes
            eligieron {propuesta.habilita.map((r) => `"${r}"`).join(", ")} en el {NOMBRE[propuesta.de]}.
          </span>
          <PulsoButton variant="ghost" size="sm" onClick={() => guardar(propuesta)}>Usar</PulsoButton>
        </div>
      )}
      {dep && !ref && <span className="pulso-f6-dato-ayuda" role="note">El gráfico del que depende necesita una sola pregunta.</span>}
      {dep && ref && respuestas.length > 0 && (
        <div className="pulso-f6-dato is-apilado">
          <span className="pulso-f6-dato-rotulo" id={idHab}>Respuestas que lo habilitan</span>
          <div className="pulso-f6-destacar" role="group" aria-labelledby={idHab}>
            {respuestas.map((r) => (
              <ChipSeleccion key={r} etiqueta={r} activo={elegidas.has(r)} onAlternar={() => alternar(r)} />
            ))}
          </div>
          {elegidas.size === 0 && <span className="pulso-f6-dato-ayuda" role="note">Falta al menos una respuesta: sin ella el gráfico dependiente no tiene base.</span>}
        </div>
      )}
      {dep && (
        <div className="pulso-f6-dato is-apilado">
          <label className="pulso-f6-dato-rotulo" htmlFor={`${id}-frase`}>Quiénes son</label>
          <input id={`${id}-frase`} className="pulso-f6-input" type="text" value={fraseEscrita}
            placeholder={quienesPorDefecto(dep.habilita)}
            onChange={(e) => cambiarFrase(e.target.value)} />
        </div>
      )}
      {dep && admiteRotulo && (
        <>
          <div className="pulso-f6-dato">
            <span className="pulso-f6-dato-rotulo" id={`${id}-rot`}>Rótulo junto a la barra</span>
            <Switch checked={conRotulo} ariaLabel="Rótulo junto a la barra" onToggle={() => actualizar({ rotulo: conRotulo ? undefined : "" })} />
          </div>
          {conRotulo && (
            <input className="pulso-f6-input" type="text" aria-labelledby={`${id}-rot`} value={rotuloEscrito} placeholder="Participaron"
              onChange={(e) => actualizar({ rotulo: e.target.value })} />
          )}
        </>
      )}
    </section>
  );
}
