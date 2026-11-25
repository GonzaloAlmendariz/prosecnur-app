/**
 * Lo que pide un gráfico de resumen después de armarlo, en Datos (diseño de gráficos de resumen; auditoría del
 * editor, T5): en Pregunta filtro y subpregunta, la subpregunta y la respuesta de la filtro que la habilita (una
 * sola, como acepta el motor); en Panorama de públicos, la referencia (de 0 a 100) y el indicador; en Fortalezas y
 * alertas, cuántas preguntas van en cada columna (de 1 a 6) y el indicador. El indicador es una agrupación o una
 * opción; sin elegir, el motor toma la primera agrupación declarada que no es "Otros". El de una brecha es la cifra
 * del bloque (`OpcionDeLaCifra`, rotulada "Indicador"); sus grupos, su "Comparar por".
 */

import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { GitBranch, Target } from "../../../../../vendor/lucide-react";
import { useCapasVigentes } from "../../estado/baseVigente";
import { EXTREMOS_N, PANORAMA_REFERENCIA, type Bloque, type Tablero, type VariableDeFuente } from "../../modelo/tipos";
import { opcionesDePreguntas } from "../controles/modeloSelector";
import { SelectorDePregunta } from "../controles/SelectorDePregunta";
import { subpreguntas } from "../galeria/resumenes";
import { conAspecto, parcharBloque } from "./accionesInspector";
import { CampoDeNumero } from "./CampoDeNumero";
import { Casilla } from "./Casilla";
import { SeccionDelInspector } from "./SeccionDelInspector";

const DE_PARTIDA = "__partida";

/** Indicador de un panorama o unas fortalezas: agrupación u opción de la primera pregunta de la batería. */
function Indicador({ valor, variable, tablero, alCambiar }: { valor: string | undefined; variable: VariableDeFuente | undefined; tablero: Tablero; alCambiar: (v: string | undefined) => void }) {
  const capas = useCapasVigentes(tablero);
  const grupos = variable ? (capas.agrupaciones[variable.variable] ?? []) : [];
  return (
    <PulsoField label="Indicador">
      <PulsoSelect
        size="sm"
        value={valor ?? DE_PARTIDA}
        options={[
          { value: DE_PARTIDA, label: "Primera agrupación" },
          ...grupos.map((g) => ({ value: g.id, label: g.etiqueta })),
          ...(variable?.opciones ?? []).map((o) => ({ value: o.codigo, label: o.etiqueta || o.codigo })),
        ]}
        onValueChange={(v) => alCambiar(v === DE_PARTIDA ? undefined : v)}
      />
    </PulsoField>
  );
}

/** Panorama de públicos y Fortalezas y alertas: sus valores, en su propia sección de Datos. */
export function BateriaDelResumen({ bloque, tablero, fuente }: { bloque: Bloque; tablero: Tablero; fuente: ReadonlyMap<string, VariableDeFuente> }) {
  const c = bloque.consulta;
  if (!c) return null;
  const variable = fuente.get(c.variables[0] ?? "");
  const conIndicador = (indicador: string | undefined) => (indicador === undefined ? {} : { indicador });
  if (c.panorama) {
    const p = c.panorama;
    return (
      <SeccionDelInspector icono={Target} titulo="Panorama" resumen={`Referencia ${p.referencia} %`}>
        <CampoDeNumero
          rotulo="Referencia"
          unidad="%"
          valor={p.referencia}
          alCambiar={(v) => parcharBloque(bloque.id, { consulta: { ...c, panorama: { ...p, referencia: Math.max(0, Math.min(100, v ?? PANORAMA_REFERENCIA)) } } })}
        />
        <Indicador valor={p.indicador} variable={variable} tablero={tablero} alCambiar={(i) => parcharBloque(bloque.id, { consulta: { ...c, panorama: { referencia: p.referencia, ...conIndicador(i) } } })} />
      </SeccionDelInspector>
    );
  }
  if (c.extremos) {
    const x = c.extremos;
    return (
      <SeccionDelInspector icono={Target} titulo="Fortalezas y alertas" resumen={`${x.n} por columna`}>
        <CampoDeNumero
          rotulo="Preguntas por columna"
          valor={x.n}
          ayuda={`De 1 a ${EXTREMOS_N.maximo}.`}
          alCambiar={(v) => parcharBloque(bloque.id, { consulta: { ...c, extremos: { ...x, n: Math.max(1, Math.min(EXTREMOS_N.maximo, Math.round(v ?? EXTREMOS_N.defecto))) } } })}
        />
        <Indicador valor={x.indicador} variable={variable} tablero={tablero} alCambiar={(i) => parcharBloque(bloque.id, { consulta: { ...c, extremos: { n: x.n, ...conIndicador(i) } } })} />
      </SeccionDelInspector>
    );
  }
  return null;
}

export function DatosDelResumen({ bloque, tablero, fuente }: { bloque: Bloque; tablero: Tablero; fuente: ReadonlyMap<string, VariableDeFuente> }) {
  const capas = useCapasVigentes(tablero);
  const c = bloque.consulta;
  const salto = c?.salto;
  if (!c || !salto) return null;
  const variables = [...fuente.values()].filter((v) => !capas.excluidas.includes(v.variable));
  const opciones = opcionesDePreguntas(subpreguntas({ bloque, variables, filtroDePagina: null }), capas.rotulos);
  const elegida = opciones.find((o) => o.valor === salto.subpregunta);
  const filtro = fuente.get(c.variables[0] ?? "");
  const cambiarSubpregunta = (v: string) => {
    const nueva = fuente.get(v);
    if (!nueva || v === salto.subpregunta) return;
    const previos = bloque.aspecto.enunciados;
    const base = previos && typeof previos === "object" && !Array.isArray(previos) ? previos : {};
    parcharBloque(bloque.id, { consulta: { ...c, salto: { ...salto, subpregunta: v } }, aspecto: conAspecto(bloque.aspecto, "enunciados", { ...base, [v]: nueva.etiqueta }) });
  };
  return (
    <Casilla
      icono={GitBranch}
      nombre="Subpregunta"
      valor={elegida?.rotulo ?? salto.subpregunta}
      titulo={elegida?.enunciado}
      vacio="Sin elegir"
      accion={<SelectorDePregunta boton="Cambiar" ariaLabel="Subpregunta" valor={salto.subpregunta} opciones={opciones} alElegir={cambiarSubpregunta} />}
      soltar={{ opciones, alSoltar: cambiarSubpregunta }}
    >
      <PulsoField label="Respuesta que la habilita">
        <PulsoSelect
          size="sm"
          value={salto.habilita[0]}
          placeholder="Elegir una respuesta"
          options={(filtro?.opciones ?? []).map((o) => ({ value: o.codigo, label: o.etiqueta || o.codigo }))}
          onValueChange={(codigo) => parcharBloque(bloque.id, { consulta: { ...c, salto: { ...salto, habilita: [codigo] } } })}
        />
      </PulsoField>
    </Casilla>
  );
}
