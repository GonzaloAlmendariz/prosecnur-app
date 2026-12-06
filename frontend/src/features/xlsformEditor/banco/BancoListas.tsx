// Banco de listas (2026-12-03): las listas de siempre, listas para usar. Se abre desde la ficha de una pregunta (la
// lista elegida queda en la pregunta) y desde Listas de opciones (la lista se agrega al formulario). Cada fila dice qué
// trae: sus primeras opciones y cuántas son.

import { CASCADAS, GRUPOS_BANCO, ENTRADAS_BANCO, esCascadaBanco, listasDeEntrada, type EntradaBanco, type IdBanco } from "./modeloBanco";
import type { EstadoDatosBanco } from "./useDatosBanco";
import "./banco.css";

export type BancoListasProps = {
  estado: EstadoDatosBanco;
  /** En una pregunta la cascada agrega dos preguntas; en el formulario, solo sus tres listas. */
  contexto: "pregunta" | "formulario";
  onElegir: (id: IdBanco) => void;
};

const MUESTRA = 4;

function detalle(e: EntradaBanco, p: BancoListasProps): { texto: string; n: number | null; listo: boolean } {
  const listas = listasDeEntrada(e.id, p.estado.datos);
  const cascada = CASCADAS[e.id];
  if (cascada) {
    const texto = p.contexto === "pregunta" ? cascada.enPregunta : cascada.enFormulario;
    return { texto, n: null, listo: listas !== null };
  }
  if (!listas) return { texto: p.estado.error ? "Sin datos" : "Cargando", n: null, listo: false };
  const opciones = listas[0]!.opciones;
  return { texto: opciones.slice(0, MUESTRA).map((o) => o.etiqueta).join(", "), n: opciones.length, listo: true };
}

/** De "INEI, Infraestructura de Datos Espaciales" queda "INEI". */
const quien = (fuente: string | undefined) => (fuente ?? "").split(",")[0]!.trim();

export function BancoListas(p: BancoListasProps) {
  const { territorio, paises } = p.estado.fuentes;
  return (
    <div className="xfb" data-qa-geometry-group="xlsform/banco-listas" data-qa-geometry-contract="intrinsic">
      {GRUPOS_BANCO.map((g) => (
        <section key={g.id} className="xfb-grupo" aria-labelledby={`xfb-${g.id}`} data-qa-geometry-member="">
          <h4 id={`xfb-${g.id}`} className="xfb-grupo__titulo">{g.titulo}</h4>
          {g.id === "lugares" && p.estado.error ? (
            <p className="xfb-error" role="alert">
              No se pudo leer el catálogo de lugares: {p.estado.error}
              <button type="button" className="xfb-reintentar" onClick={p.estado.reintentar}>Reintentar</button>
            </p>
          ) : null}
          <ul className="xfb-lista">
            {ENTRADAS_BANCO.filter((e) => e.grupo === g.id).map((e) => {
              const d = detalle(e, p);
              return (
                <li key={e.id}>
                  <button type="button" className="xfb-entrada" disabled={!d.listo} onClick={() => p.onElegir(e.id)}>
                    <span className={esCascadaBanco(e.id) ? "xfb-entrada__txt xfb-entrada__txt--frase" : "xfb-entrada__txt"}>
                      <b>{e.titulo}</b>
                      <span title={d.texto}>{d.texto}</span>
                    </span>
                    {d.n !== null ? <span className="xfb-entrada__n">{d.n}</span> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {g.id === "lugares" && territorio && paises ? (
            <small className="xfb-fuente" title={[territorio.fuente, paises.fuente_nombres].filter(Boolean).join(". ")}>
              Lugares del Perú: {quien(territorio.fuente)}, consultado el {territorio.consultado}. Países: ISO 3166-1 con nombres de Unicode CLDR y regiones de M49 de Naciones Unidas.
            </small>
          ) : null}
        </section>
      ))}
    </div>
  );
}
