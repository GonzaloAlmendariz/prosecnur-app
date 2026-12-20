/**
 * Cuarta casilla de los roles del gráfico: la base (contrato E3, sección 15). Solo existe en un estudio con
 * varias bases. Un bloque hereda la base de su página y la puede cambiar; "Comparar entre bases" suma la misma
 * pregunta en otras bases, con la equivalente que sugiere la matriz del estudio, y el analista confirma cada
 * una. Un bloque que compara lista sus bases, cada una con su pregunta.
 */

import { useEffect, useMemo, useState } from "react";

import { apiTableroEquivalencias } from "../../../../../api/dashboardTablero";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { Database, GitCompareArrows, Trash2 } from "../../../../../vendor/lucide-react";
import { useBasesDelEstudio } from "../../estado/useBases";
import { useTableroStore } from "../../estado/useTableroStore";
import { baseDeBloque, baseDePagina, capasDe, fuenteDeBase } from "../../modelo/bases";
import type { BaseComparada, Bloque, EquivalenciasDePregunta, Pagina, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { rotuloEnBiblioteca } from "../biblioteca/modeloBiblioteca";
import { opcionesDePreguntas, type OpcionDePregunta } from "../controles/modeloSelector";
import { SelectorDePregunta } from "../controles/SelectorDePregunta";
import { parcharBloque } from "../inspector/accionesInspector";
import { Casilla } from "../inspector/Casilla";
import { candidatasDeBases, causaSinCompararBases, conParte, consultaQueCompara, consultaSinComparar, type CandidataDeBase } from "./modeloDeBases";
import { SelectorDeBase } from "./SelectorDeBase";
import "./bases.css";

const DE_LA_PAGINA = "__pagina";

export type CasillaDeBaseProps = { bloque: Bloque; tablero: Tablero; pagina: Pagina };

/** Preguntas de una base con las mismas opciones que `modelo`, para elegir a mano su equivalente. */
function preguntasComparables(variables: readonly VariableDeFuente[], modelo: VariableDeFuente | null, excluidas: readonly string[]): VariableDeFuente[] {
  const codigos = modelo ? [...modelo.opciones.map((o) => o.codigo)].sort().join("\u0001") : null;
  return variables.filter((v) => {
    if (excluidas.includes(v.variable) || !v.opciones.length) return false;
    return codigos === null || [...v.opciones.map((o) => o.codigo)].sort().join("\u0001") === codigos;
  });
}

type Elegidas = Record<string, { incluir: boolean; variable: string | null }>;

/** La propuesta de comparación: cada otra base con su pregunta sugerida, para confirmarla o cambiarla. */
function Propuesta({ bloque, tablero, propia, alTerminar }: { bloque: Bloque; tablero: Tablero; propia: string; alTerminar: () => void }) {
  const bases = useBasesDelEstudio();
  const fuente = useTableroStore((s) => s.fuente);
  const variable = bloque.consulta?.variables[0] ?? null;
  const [carga, setCarga] = useState<{ estado: "cargando" } | { estado: "listo"; equivalencias: EquivalenciasDePregunta | null }>({ estado: "cargando" });
  const [elegidas, setElegidas] = useState<Elegidas>({});

  useEffect(() => {
    if (!variable) return undefined;
    let vigente = true;
    void useTableroStore.getState().asegurarBases(bases.lista.filter((b) => !b.faltante).map((b) => b.base_datos));
    apiTableroEquivalencias(variable, propia).then(
      (equivalencias) => {
        if (vigente) setCarga({ estado: "listo", equivalencias });
      },
      () => {
        // Sin sugerencias del motor, cada base queda por elegir a mano.
        if (vigente) setCarga({ estado: "listo", equivalencias: null });
      },
    );
    return () => {
      vigente = false;
    };
    // La lista de bases no cambia mientras la propuesta está abierta.
  }, [variable, propia]);

  const candidatas = useMemo(
    () => (carga.estado === "listo" ? candidatasDeBases(bases.lista, propia, carga.equivalencias) : []),
    [carga, bases.lista, propia],
  );
  const modelo = variable ? fuenteDeBase(fuente, propia)?.variables.find((v) => v.variable === variable) ?? null : null;
  const de = (c: CandidataDeBase) => elegidas[c.base_datos] ?? { incluir: c.sugerida, variable: c.variable };
  const poner = (c: CandidataDeBase, cambio: Partial<Elegidas[string]>) => setElegidas((e) => ({ ...e, [c.base_datos]: { ...de(c), ...cambio } }));
  const confirmadas: BaseComparada[] = candidatas.flatMap((c) => {
    const e = de(c);
    return e.incluir && e.variable ? [{ base_datos: c.base_datos, variable: e.variable }] : [];
  });

  if (carga.estado === "cargando") return <p className="tablero-bases-nota" role="status">Buscando la pregunta en las otras bases</p>;
  if (!candidatas.length) return <p className="tablero-bases-nota">El estudio no tiene otra base con la que comparar.</p>;
  return (
    <>
      <ul className="tablero-bases-lista" aria-label="Bases que se suman a la comparación" data-qa-geometry-group="tablero/inspector/bases-propuesta" data-qa-geometry-contract="intrinsic">
        {candidatas.map((c) => {
          const e = de(c);
          const deLaBase = fuenteDeBase(fuente, c.base_datos);
          const capas = capasDe(tablero, c.base_datos);
          const opciones = deLaBase ? opcionesDePreguntas(preguntasComparables(deLaBase.variables, modelo, capas.excluidas), capas.rotulos) : [];
          const elegida = e.variable ? deLaBase?.variables.find((v) => v.variable === e.variable) : undefined;
          const nombre = elegida ? rotuloEnBiblioteca(elegida, capas.rotulos) : null;
          return (
            <li key={c.base_datos} className="tablero-bases-fila" data-qa-geometry-member>
              <PulsoSwitch
                size="sm"
                label={c.rotulo}
                description={nombre ?? (deLaBase ? "Sin pregunta equivalente" : "Leyendo sus preguntas")}
                checked={e.incluir && !!e.variable}
                disabled={!e.variable}
                onCheckedChange={(si) => poner(c, { incluir: si })}
              />
              <SelectorDePregunta
                boton={e.variable ? "Cambiar" : "Elegir"}
                ariaLabel={`Pregunta en ${c.rotulo}`}
                valor={e.variable ?? undefined}
                opciones={opciones}
                disabled={!deLaBase}
                vacio="Ninguna pregunta de esta base tiene las mismas opciones"
                alElegir={(v) => poner(c, { variable: v, incluir: true })}
              />
              {c.causa && e.variable === c.variable ? <p className="tablero-bases-nota tablero-bases-fila-control">{`${c.causa}: elige otra pregunta o deja esta base fuera.`}</p> : null}
            </li>
          );
        })}
      </ul>
      <div className="tablero-bases-acciones">
        {confirmadas.length ? <p className="tablero-bases-pendiente" role="status">El gráfico cambia al confirmar.</p> : null}
        <PulsoButton
          variant="primary"
          size="sm"
          disabled={!confirmadas.length}
          onClick={() => {
            if (bloque.consulta) parcharBloque(bloque.id, { consulta: consultaQueCompara(bloque.consulta, propia, confirmadas) });
            alTerminar();
          }}
        >
          {confirmadas.length ? `Comparar ${confirmadas.length + 1} bases` : "Comparar"}
        </PulsoButton>
        <PulsoButton variant="secondary" size="sm" onClick={alTerminar}>Cancelar</PulsoButton>
      </div>
    </>
  );
}

/** Las bases de un bloque que ya compara: cada una con su pregunta, que se puede cambiar o quitar. */
function BasesComparadas({ bloque, tablero, basePagina }: { bloque: Bloque; tablero: Tablero; basePagina: string }) {
  const bases = useBasesDelEstudio();
  const fuente = useTableroStore((s) => s.fuente);
  const c = bloque.consulta;
  const partes = c?.comparar_bases ?? [];
  const nombres = partes.map((p) => p.base_datos).join("\u0001");
  useEffect(() => {
    if (nombres) void useTableroStore.getState().asegurarBases(nombres.split("\u0001"));
  }, [nombres]);
  const [sumando, setSumando] = useState<string | null>(null);
  if (!c) return null;
  const primera = partes[0];
  const modelo = primera ? fuenteDeBase(fuente, primera.base_datos)?.variables.find((v) => v.variable === primera.variable) ?? null : null;
  const opcionesEn = (base: string): OpcionDePregunta[] => {
    const f = fuenteDeBase(fuente, base);
    const capas = capasDe(tablero, base);
    return f ? opcionesDePreguntas(preguntasComparables(f.variables, base === primera?.base_datos ? null : modelo, capas.excluidas), capas.rotulos) : [];
  };
  return (
    <>
      <ul className="tablero-bases-lista" aria-label="Bases que compara el gráfico" data-qa-geometry-group="tablero/inspector/bases-comparadas" data-qa-geometry-contract="intrinsic">
        {partes.map((p) => {
          const f = fuenteDeBase(fuente, p.base_datos);
          const v = f?.variables.find((x) => x.variable === p.variable);
          const rotulo = bases.rotulo(p.base_datos);
          const falta = !!f && !v;
          return (
            <li key={p.base_datos} className="tablero-bases-fila" data-qa-geometry-member>
              <span className="tablero-bases-fila-textos">
                <span className="tablero-bases-fila-base">{rotulo}</span>
                <span className="tablero-bases-fila-pregunta" data-estado={falta ? "falta" : undefined} title={v?.etiqueta}>
                  {v ? rotuloEnBiblioteca(v, capasDe(tablero, p.base_datos).rotulos) : falta ? "La pregunta ya no está en esta base" : "Leyendo sus preguntas"}
                </span>
              </span>
              <span className="tablero-rol-accion">
                <SelectorDePregunta
                  boton="Cambiar"
                  ariaLabel={`Pregunta en ${rotulo}`}
                  valor={p.variable}
                  opciones={opcionesEn(p.base_datos)}
                  disabled={!f}
                  vacio="Ninguna pregunta de esta base tiene las mismas opciones"
                  alElegir={(variable) => parcharBloque(bloque.id, { consulta: conParte(c, { base_datos: p.base_datos, variable }, basePagina) })}
                />
                <PulsoButton
                  variant="icon"
                  size="sm"
                  intent="remove"
                  aria-label={`Quitar ${rotulo} de la comparación`}
                  ayuda="Quitar base"
                  onClick={() => parcharBloque(bloque.id, { consulta: conParte(c, { base_datos: p.base_datos, variable: null }, basePagina) })}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </PulsoButton>
              </span>
            </li>
          );
        })}
      </ul>
      {sumando ? (
        <div className="tablero-bases-fila">
          <span className="tablero-bases-fila-textos">
            <span className="tablero-bases-fila-base">{bases.rotulo(sumando)}</span>
            <span className="tablero-bases-fila-pregunta">Falta su pregunta</span>
          </span>
          <SelectorDePregunta
            boton="Elegir"
            ariaLabel={`Pregunta en ${bases.rotulo(sumando)}`}
            valor={undefined}
            opciones={opcionesEn(sumando)}
            vacio="Ninguna pregunta de esta base tiene las mismas opciones"
            alElegir={(variable) => {
              parcharBloque(bloque.id, { consulta: conParte(c, { base_datos: sumando, variable }, basePagina) });
              setSumando(null);
            }}
          />
        </div>
      ) : null}
      <div className="tablero-bases-acciones">
        <SelectorDeBase
          boton="Añadir base"
          etiqueta="Base que se suma a la comparación"
          valor={undefined}
          sin={partes.map((p) => p.base_datos)}
          alElegir={(base) => {
            void useTableroStore.getState().asegurarBases([base]);
            setSumando(base);
          }}
        />
        <PulsoButton variant="secondary" size="sm" onClick={() => parcharBloque(bloque.id, { consulta: consultaSinComparar(c, basePagina, basePagina) })}>
          Dejar de comparar
        </PulsoButton>
      </div>
    </>
  );
}

export function CasillaDeBase({ bloque, tablero, pagina }: CasillaDeBaseProps) {
  const bases = useBasesDelEstudio();
  const [proponiendo, setProponiendo] = useState(false);
  if (!bases.varias) return null;
  const c = bloque.consulta;
  const basePagina = baseDePagina(tablero, pagina, bases.predeterminada);
  const propia = baseDeBloque(tablero, pagina, bloque, bases.predeterminada);
  const compara = (c?.comparar_bases?.length ?? 0) > 0;
  const causa = causaSinCompararBases(bloque);
  const heredada = !compara && !c?.base_datos;
  return (
    <Casilla
      icono={Database}
      nombre="Base"
      valor={compara ? `${c?.comparar_bases?.length ?? 0} bases` : `${bases.rotulo(propia ?? basePagina)}${heredada ? " (la de la página)" : ""}`}
      vacio="Sin elegir"
      causa={c ? null : "El bloque no tiene pregunta."}
      accion={c && !compara ? (
        <SelectorDeBase
          boton="Cambiar"
          etiqueta="Base del gráfico"
          valor={c.base_datos ?? DE_LA_PAGINA}
          antes={[{ valor: DE_LA_PAGINA, rotulo: `La de la página (${bases.rotulo(basePagina)})` }]}
          alElegir={(base) => parcharBloque(bloque.id, { consulta: { ...c, base_datos: base === DE_LA_PAGINA || base === basePagina ? null : base } })}
        />
      ) : null}
    >
      {compara ? (
        <BasesComparadas bloque={bloque} tablero={tablero} basePagina={basePagina} />
      ) : proponiendo && propia ? (
        <Propuesta bloque={bloque} tablero={tablero} propia={propia} alTerminar={() => setProponiendo(false)} />
      ) : (
        <>
          <div className="tablero-bases-acciones">
            <PulsoButton variant="secondary" size="sm" disabled={causa !== null} onClick={() => setProponiendo(true)}>
              <GitCompareArrows size={14} aria-hidden="true" />
              Comparar entre bases
            </PulsoButton>
          </div>
          {causa ? <p className="tablero-bases-nota">{causa}</p> : null}
        </>
      )}
    </Casilla>
  );
}
