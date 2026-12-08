// De dónde sale un segmento en una base (ADR 0107): la variable de origen, sus
// códigos y la categoría estándar de cada uno y, si el dato se reparte en
// varias preguntas, las adicionales (R21). Misma sección, barra de asignación
// en masa y tabla que la armonización de una fila; el mapa de cada pregunta es
// `MapaDeCodigosSegmento`. La lógica vive en `segmentosModel`; aquí sólo hay
// render y eventos. Los valores observados los lee el editor (para todas las
// bases a la vez) y llegan en `lectura` y `lecturasAdicionales`; "Emparejar
// todas por etiqueta" vive en la sección de la escala estándar.

import type { VariableDeBase } from "../../../api/equivalencias";
import type { CategoriaSegmento, SegmentoEnBase as SegmentoEnBaseGuardado } from "../../../api/segmentos";
import { observadosListos, type LecturaCodigosObservados } from "../useCodigosObservados";
import { PreguntaOrigen } from "../variablesBase/SelectorPreguntas";
import { hrefVariablesBase } from "../variablesBase/variablesBaseModel";
import { EstadoChip } from "./EstadoChip";
import { MapaDeCodigosSegmento } from "./MapaDeCodigosSegmento";
import { PreguntasAdicionales, type VistaAdicional } from "./PreguntasAdicionales";
import { estadoConAdicionales, preguntasEnLlano } from "./segmentosAdicionalesModel";
import {
  TEXTO_ESTADO_BORRADOR,
  codigosDeEntrada,
  estadoDeEntrada,
  filasDeCodigos,
  guardadoDeAdicional,
  type AccionSegmento,
  type EntradaBorrador,
} from "./segmentosModel";

const INACTIVO: LecturaCodigosObservados = { tipo: "inactivo" };

export type SegmentoEnBaseProps = {
  base: string;
  /** Cómo se nombra la base ante el usuario; vacío en un estudio de una base (su identificador es interno). */
  rotuloBase?: string;
  anclaId: string;
  /** `null` mientras llega el catálogo. */
  opciones: readonly VariableDeBase[] | null;
  catalogoError: boolean;
  entrada: EntradaBorrador;
  guardado: SegmentoEnBaseGuardado | undefined;
  escala: readonly CategoriaSegmento[];
  despachar: (a: AccionSegmento) => void;
  /** Los códigos que el origen trae en la data de esta base, leídos por el editor. */
  lectura: LecturaCodigosObservados;
  /** Los de cada pregunta adicional, por su clave. */
  lecturasAdicionales?: Readonly<Record<string, LecturaCodigosObservados>>;
};

export function SegmentoEnBase({
  base,
  rotuloBase = base,
  anclaId,
  opciones,
  catalogoError,
  entrada,
  guardado,
  escala,
  despachar,
  lectura,
  lecturasAdicionales = {},
}: SegmentoEnBaseProps) {
  const origen = entrada.origen;
  const obs = observadosListos(lectura);
  const codigos = codigosDeEntrada(opciones, entrada, guardado, obs);
  const filas = filasDeCodigos(codigos, entrada.mapa, escala);
  const ausente = Boolean(guardado?.origen_ausente && guardado.origen === origen);
  const vistas: VistaAdicional[] = entrada.adicionales.map((a) => {
    const lecturaA = lecturasAdicionales[a.clave] ?? INACTIVO;
    const guardadoA = guardadoDeAdicional(guardado, a.origen);
    const codigosA = codigosDeEntrada(opciones, a, guardadoA, observadosListos(lecturaA));
    return {
      adicional: a,
      codigos: codigosA,
      filas: filasDeCodigos(codigosA, a.mapa, escala),
      // El GET no marca una adicional ausente; si falta en la data, su lectura lo dice.
      ausente: false,
      lectura: lecturaA,
    };
  });
  const estado = estadoConAdicionales(
    estadoDeEntrada(origen, filas),
    vistas.map((v) => estadoDeEntrada(v.adicional.origen, v.filas)),
  );
  const preguntas = origen ? preguntasEnLlano(entrada) : "";

  return (
    <section className="pulso-armon-seccion pulso-armon-base" aria-labelledby={anclaId} data-qa-geometry-member>
      <div className="pulso-armon-seccion-head">
        <h3 id={anclaId} tabIndex={-1}>
          {rotuloBase || "Preguntas de origen"} {preguntas && <small>{preguntas}</small>}
        </h3>
        <EstadoChip
          tono={estado === "definido" ? "ok" : estado === "incompleto" ? "aviso" : "neutro"}
          texto={TEXTO_ESTADO_BORRADOR[estado]}
        />
      </div>

      {opciones === null ? (
        <p className="pulso-armon-nota" role="status">Leyendo las variables de {rotuloBase || "la base"}</p>
      ) : catalogoError ? (
        // C5 categoría 3: el catálogo no llegó.
        <p className="pulso-armon-aviso" role="alert">No se pudieron leer las variables de {rotuloBase || "la base"}.</p>
      ) : (
        <PreguntaOrigen
          opciones={opciones}
          variable={origen}
          soloConLista={false}
          rotulo={`Variable de origen en ${rotuloBase || "la base"}`}
          etiquetaBuscar={`Buscar la variable de origen en ${rotuloBase || "la base"}`}
          onElegir={(variable) => despachar({ tipo: "origen", base, variable })}
        />
      )}

      {!origen ? (
        // C3: el vacío es de esta base y dice qué significa.
        <p className="pulso-armon-ayuda">
          Sin origen, el segmento queda vacío en {rotuloBase || "la base"}. ¿{rotuloBase || "La base"} no tiene la variable? Créala con una fórmula o una
          recodificación en <a className="pulso-vb-enlace" href={hrefVariablesBase(base)}>Variables de la base{rotuloBase ? ` de ${rotuloBase}` : ""}</a> y
          vuelve aquí.
        </p>
      ) : (
        <MapaDeCodigosSegmento
          base={base}
          rotuloBase={rotuloBase}
          pregunta={entrada}
          codigos={codigos}
          filas={filas}
          ausente={ausente}
          lectura={lectura}
          escala={escala}
          conPregunta={entrada.adicionales.length > 0}
          despachar={despachar}
        />
      )}

      <PreguntasAdicionales
        base={base}
        rotuloBase={rotuloBase}
        anclaId={anclaId}
        opciones={catalogoError ? null : opciones}
        entrada={entrada}
        vistas={vistas}
        escala={escala}
        despachar={despachar}
      />
    </section>
  );
}
