/**
 * Grupo Datos del inspector de un bloque (prototipo aprobado,
 * `22-v14-maq-inspector-bloque-datos`): tipo de gráfico, preguntas del bloque,
 * la opción de una cifra y si el bloque responde a los filtros del lector.
 *
 * Los selectores dicen "Elegir..." y los botones "Añadir" o "Quitar": la
 * pregunta se elige, no se arrastra. Un bloque de varias preguntas no pasa
 * del tope del motor (`TOPE_DE_PREGUNTAS`, `TOPE_DE_CIFRAS`).
 */

import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSelect, type PulsoSelectOption } from "../../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { X } from "../../../../../vendor/lucide-react";
import { nombreDePregunta } from "../../bloques/partes";
import { rotuloDeItem } from "../../bloques/FilaCifras";
import { CATALOGO } from "../../modelo/catalogo";
import { admite, admitePromedio, medidaPara, perfilDe, preguntasQueSeSuman, TOPE_DE_CIFRAS, TOPE_DE_PREGUNTAS } from "../../modelo/compatibles";
import type { CargaDeBloque, ContextoDeBloque } from "../../modelo/contratoVista";
import type { Bloque, ItemDeCifra, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { rotuloEnBiblioteca } from "../biblioteca/modeloBiblioteca";
import { cambiarTipoDelBloque, completarTipo, conAspecto, parcharBloque, ponerAspecto } from "./accionesInspector";
import { DatosSinCifras, FraseDelHallazgo } from "./DatosSinCifras";
import { consultaConPregunta, esDeVarias, itemNuevo, perfilDelBloque } from "./modeloInspector";
import { Estantes } from "./Estantes";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { TipoDeGrafico } from "./TipoDeGrafico";
import { ES_MAPA, MedidaDelMapa } from "./MedidaDelMapa";

export type GrupoDatosProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  carga: CargaDeBloque;
  contexto: ContextoDeBloque;
};

const CASOS = "__casos";
const PROMEDIO = "__promedio";

/** Bloques que dibujan la comparación con el total (marca en las barras, diferencia en la cifra). */
const COMPARABLES = new Set(["barras", "multiple", "ranking", "cifra", "fila_cifras"]);

/** Enunciado de la fuente, para que el inspector nunca muestre el nombre interno de una pregunta. */
const deFuente = (fuente: ReadonlyMap<string, VariableDeFuente>) => (v: string) => fuente.get(v)?.etiqueta || undefined;

function enunciadosDe(fuente: ReadonlyMap<string, VariableDeFuente>, vars: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const v of vars) {
    const e = fuente.get(v)?.etiqueta;
    if (e) out[v] = e;
  }
  return out;
}
const LA_MAYOR = "__mayor";

function opcionesDePreguntas(vs: readonly VariableDeFuente[], tablero: Tablero): PulsoSelectOption[] {
  return vs.map((v) => ({ value: v.variable, label: rotuloEnBiblioteca(v, tablero.rotulos), textValue: v.etiqueta }));
}

function enunciadosCon(b: Bloque, v: VariableDeFuente) {
  const previos = b.aspecto.enunciados;
  const base = previos && typeof previos === "object" && !Array.isArray(previos) ? previos : {};
  return conAspecto(b.aspecto, "enunciados", { ...base, [v.variable]: v.etiqueta });
}

function PreguntaUnica({ bloque, tablero, fuente }: Pick<GrupoDatosProps, "bloque" | "tablero" | "fuente">) {
  const acepta = CATALOGO[bloque.tipo].acepta;
  // Los mapas no aceptan un tipo de pregunta sino un papel: el de cobertura y las áreas, la pregunta territorial;
  // el de resultado, cualquier otra de una opción o de escala (`compatibles.ts`).
  const territorial = tablero.territorio?.variable ?? null;
  const sirve = (v: VariableDeFuente) => (CATALOGO[bloque.tipo].territorio ? admite(perfilDe(v, territorial), bloque.tipo) : acepta.includes(v.tipo));
  const candidatas = [...fuente.values()].filter((v) => sirve(v) && !tablero.excluidas.includes(v.variable));
  const actual = bloque.consulta?.variables[0];
  return (
    <PulsoField label="Pregunta" hint={candidatas.length ? undefined : "El estudio no tiene preguntas que este bloque sepa mostrar."}>
      <PulsoSelect
        size="sm"
        value={actual && fuente.has(actual) ? actual : undefined}
        placeholder="Elegir una pregunta"
        options={opcionesDePreguntas(candidatas, tablero)}
        disabled={!candidatas.length}
        onValueChange={(nombre) => {
          const v = fuente.get(nombre);
          if (!v) return;
          parcharBloque(bloque.id, { consulta: consultaConPregunta(bloque, v), aspecto: conAspecto(bloque.aspecto, "titulo", v.etiqueta) });
        }}
      />
    </PulsoField>
  );
}

function PreguntasVarias({ bloque, tablero, fuente, contexto }: Pick<GrupoDatosProps, "bloque" | "tablero" | "fuente" | "contexto">) {
  const vars = bloque.consulta?.variables ?? [];
  const primera = vars.length ? (fuente.get(vars[0]) ?? null) : null;
  const candidatas = preguntasQueSeSuman(primera, [...fuente.values()], vars, tablero.excluidas);
  const lleno = vars.length >= TOPE_DE_PREGUNTAS;
  const quitar = (nombre: string) => {
    if (!bloque.consulta) return;
    parcharBloque(bloque.id, { consulta: { ...bloque.consulta, variables: vars.filter((x) => x !== nombre) } });
  };
  return (
    <>
      <ul className="tablero-insp-lista" aria-label="Preguntas del bloque">
        {vars.map((nombre) => (
          <li key={nombre}>
            <span title={fuente.get(nombre)?.etiqueta}>{nombreDePregunta(bloque, nombre, contexto.rotulos, deFuente(fuente))}</span>
            <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${nombreDePregunta(bloque, nombre, contexto.rotulos, deFuente(fuente))}`} disabled={vars.length <= 1} onClick={() => quitar(nombre)}>
              <X size={13} aria-hidden="true" />
            </PulsoButton>
          </li>
        ))}
      </ul>
      <PulsoField
        label="Añadir pregunta"
        hint={lleno ? `Un bloque admite hasta ${TOPE_DE_PREGUNTAS} preguntas.` : candidatas.length ? "Del mismo tipo y con las mismas opciones." : "No quedan preguntas con las mismas opciones."}
      >
        <PulsoSelect
          size="sm"
          value={undefined}
          placeholder="Elegir una pregunta"
          options={opcionesDePreguntas(candidatas, tablero)}
          disabled={lleno || !candidatas.length}
          onValueChange={(nombre) => {
            const v = fuente.get(nombre);
            if (!v) return;
            const consulta = bloque.consulta ? { ...bloque.consulta, variables: [...vars, nombre] } : consultaConPregunta(bloque, v);
            parcharBloque(bloque.id, { consulta, aspecto: enunciadosCon(bloque, v) });
          }}
        />
      </PulsoField>
    </>
  );
}

function CifrasDeLaFila({ bloque, tablero, fuente, carga, contexto }: GrupoDatosProps) {
  const items = bloque.consulta?.items ?? [];
  const lleno = items.length >= TOPE_DE_CIFRAS;
  const r = carga.estado === "listo" ? carga.resultado : null;
  const candidatas = [...fuente.values()].filter((v) => !tablero.excluidas.includes(v.variable));
  const escribir = (siguientes: ItemDeCifra[], aspecto = bloque.aspecto) => {
    const consulta = bloque.consulta ?? { medida: "conteo" as const, variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false };
    parcharBloque(bloque.id, { consulta: { ...consulta, medida: "conteo", variables: [], items: siguientes }, aspecto });
  };
  return (
    <>
      <ul className="tablero-insp-lista is-cifras" aria-label="Cifras del bloque">
        {items.map((it) => {
          const v = it.variables[0] ? fuente.get(it.variables[0]) : undefined;
          const parte = r?.partes.find((p) => p.clave === it.id)?.resultado ?? null;
          const rotulo = rotuloDeItem(bloque, it, parte, contexto.rotulos, deFuente(fuente));
          return (
            <li key={it.id}>
              <span>{rotulo}</span>
              <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${rotulo}`} onClick={() => escribir(items.filter((x) => x.id !== it.id))}>
                <X size={13} aria-hidden="true" />
              </PulsoButton>
              {v && v.opciones.length && (it.medida === "frecuencia" || it.medida === "multiple" || it.medida === "promedio") ? (
                <span className="tablero-insp-lista-sub">
                  <PulsoSelect
                    size="sm"
                    ariaLabel={`Cifra de ${rotulo}`}
                    value={it.medida === "promedio" ? PROMEDIO : (it.codigo ?? undefined)}
                    placeholder="Elegir una opción"
                    options={[
                      // Una múltiple no suma agrupaciones (contrato E3, D4) ni tiene promedio.
                      ...(v.tipo === "multiple" ? [] : (tablero.agrupaciones[v.variable] ?? []).map((g) => ({ value: g.id, label: g.etiqueta }))),
                      ...v.opciones.map((o) => ({ value: o.codigo, label: o.etiqueta || o.codigo })),
                      ...(admitePromedio(v) ? [{ value: PROMEDIO, label: "Promedio" }] : []),
                    ]}
                    onValueChange={(valor) =>
                      escribir(
                        items.map((x) =>
                          x.id !== it.id
                            ? x
                            : valor === PROMEDIO
                              ? { ...x, medida: "promedio", codigo: null }
                              : { ...x, medida: v.tipo === "multiple" ? "multiple" : "frecuencia", codigo: valor },
                        ),
                      )
                    }
                  />
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      <PulsoField label="Añadir cifra" hint={lleno ? `Una fila admite hasta ${TOPE_DE_CIFRAS} cifras.` : undefined}>
        <PulsoSelect
          size="sm"
          value={undefined}
          placeholder="Elegir una pregunta"
          disabled={lleno}
          options={[{ value: CASOS, label: "Casos del estudio" }, ...opcionesDePreguntas(candidatas, tablero)]}
          onValueChange={(nombre) => {
            const v = nombre === CASOS ? null : (fuente.get(nombre) ?? null);
            escribir([...items, itemNuevo(items, v)], v ? enunciadosCon(bloque, v) : bloque.aspecto);
          }}
        />
      </PulsoField>
    </>
  );
}

/**
 * Qué muestra la cifra destacada: una opción, una agrupación del documento
 * (por su id, la suma la hace R) o el promedio de la escala (E3).
 */
/** Bloques que comparan una misma cifra entre preguntas o categorías: la cifra hay que elegirla. */
export const DE_COMPARACION = new Set(["radar", "mapa_calor", "lineas", "dispersion", "mapa_resultado"]);

function OpcionDeLaCifra({ bloque, fuente, tablero }: Pick<GrupoDatosProps, "bloque" | "fuente" | "tablero">) {
  const c = bloque.consulta;
  const v = c?.variables[0] ? fuente.get(c.variables[0]) : undefined;
  if (!c || !v || !v.opciones.length || c.medida === "media" || c.medida === "conteo") return null;
  const comparacion = DE_COMPARACION.has(bloque.tipo);
  const grupos = tablero.agrupaciones[v.variable] ?? [];
  // En un bloque de varias preguntas, el promedio solo si todas lo admiten.
  const conPromedio = c.variables.every((x) => {
    const f = fuente.get(x);
    return !!f && admitePromedio(f);
  });
  const actual = c.medida === "promedio" ? PROMEDIO : typeof bloque.aspecto.codigo === "string" ? bloque.aspecto.codigo : comparacion ? undefined : LA_MAYOR;
  const elegir = (valor: string) => {
    if (valor === PROMEDIO) return parcharBloque(bloque.id, { consulta: { ...c, medida: "promedio" }, aspecto: conAspecto(bloque.aspecto, "codigo", null) });
    const consulta = c.medida === "promedio" ? { ...c, medida: medidaPara(bloque.tipo, v.tipo) } : c;
    return parcharBloque(bloque.id, { consulta, aspecto: conAspecto(bloque.aspecto, "codigo", valor === LA_MAYOR ? null : valor) });
  };
  return (
    <PulsoField
      label={bloque.tipo === "mapa_resultado" ? "Opción que colorea el mapa" : comparacion ? "Cifra que se compara" : "Cifra"}
      hint={actual === PROMEDIO ? "Promedio de los códigos numéricos de la escala." : actual === undefined ? undefined : "El porcentaje de esta opción o agrupación."}
    >
      <PulsoSelect
        size="sm"
        value={actual}
        placeholder="Elegir una opción"
        options={[
          ...(comparacion ? [] : [{ value: LA_MAYOR, label: "La opción con más casos" }]),
          ...grupos.map((g) => ({ value: g.id, label: g.etiqueta })),
          ...v.opciones.map((o) => ({ value: o.codigo, label: o.etiqueta || o.codigo })),
          ...(conPromedio ? [{ value: PROMEDIO, label: "Promedio" }] : []),
        ]}
        onValueChange={elegir}
      />
    </PulsoField>
  );
}

export function GrupoDatos(props: GrupoDatosProps) {
  const { bloque, tablero, fuente, carga, contexto } = props;
  const perfil = perfilDelBloque(bloque, fuente, tablero.territorio);
  const c = CATALOGO[bloque.tipo];
  const vars = bloque.consulta?.variables ?? [];
  const resumenPreguntas =
    bloque.tipo === "fila_cifras"
      ? `${bloque.consulta?.items.length ?? 0} de ${TOPE_DE_CIFRAS}`
      : vars.length
        ? `${nombreDePregunta(bloque, vars[0], contexto.rotulos, deFuente(fuente))}${vars.length > 1 ? ` y ${vars.length - 1} más` : ""}`
        : "Sin pregunta";
  if (!c.conConsulta) return <DatosSinCifras bloque={bloque} tablero={tablero} fuente={fuente} />;
  const candidatas = preguntasQueSeSuman(vars.length ? (fuente.get(vars[0]) ?? null) : null, [...fuente.values()], vars, tablero.excluidas).filter(
    (v) => !!vars.length && v.tipo === fuente.get(vars[0])?.tipo,
  );
  return (
    <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/datos" data-qa-geometry-contract="intrinsic">
      <TipoDeGrafico
        bloque={bloque}
        carga={carga}
        contexto={contexto}
        perfil={perfil}
        alElegir={(t) => cambiarTipoDelBloque(bloque, t, perfil?.tipo ?? null, enunciadosDe(fuente, vars))}
        completar={{
          candidatas,
          rotulo: (v) => rotuloEnBiblioteca(v, tablero.rotulos),
          yaTiene: vars.length,
          tope: TOPE_DE_PREGUNTAS,
          alCompletar: (t, sumar) => completarTipo(bloque, t, perfil?.tipo ?? null, sumar, enunciadosDe(fuente, [...vars, ...sumar]), TOPE_DE_PREGUNTAS),
        }}
      />
      {ES_MAPA.has(bloque.tipo) ? <MedidaDelMapa bloque={bloque} tablero={tablero} /> : null}
      {bloque.tipo === "mapa_cobertura" ? null : (
      <SeccionDelInspector titulo={bloque.tipo === "fila_cifras" ? "Cifras" : "Preguntas"} resumen={resumenPreguntas}>
        {bloque.tipo === "fila_cifras" ? <CifrasDeLaFila {...props} /> : esDeVarias(bloque) ? <PreguntasVarias {...props} /> : <PreguntaUnica {...props} />}
        {bloque.tipo === "cifra" || bloque.tipo === "hallazgo" || DE_COMPARACION.has(bloque.tipo) ? <OpcionDeLaCifra bloque={bloque} fuente={fuente} tablero={tablero} /> : null}
        {bloque.tipo === "hallazgo" ? <FraseDelHallazgo bloque={bloque} /> : null}
      </SeccionDelInspector>
      )}
      <Estantes bloque={bloque} tablero={tablero} fuente={fuente} contexto={contexto} />
      {bloque.consulta ? (
        <SeccionDelInspector titulo="Lector" resumen={bloque.consulta.cortes ? "Responde a los filtros" : "Total del estudio"}>
          <PulsoSwitch
            size="sm"
            label="Responde a los filtros"
            description={bloque.consulta.cortes ? undefined : "Muestra siempre el total del estudio."}
            checked={bloque.consulta.cortes}
            onCheckedChange={(si) => bloque.consulta && parcharBloque(bloque.id, { consulta: { ...bloque.consulta, cortes: si } })}
          />
          {COMPARABLES.has(bloque.tipo) ? (
            <PulsoSwitch
              size="sm"
              label="Comparar con el total"
              description="Con un filtro activo: marca del total del estudio y diferencia."
              checked={bloque.consulta.comparar_total}
              onCheckedChange={(si) => bloque.consulta && parcharBloque(bloque.id, { consulta: { ...bloque.consulta, comparar_total: si } })}
            />
          ) : null}
        </SeccionDelInspector>
      ) : null}
    </div>
  );
}
