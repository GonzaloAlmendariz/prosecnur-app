// Codificar una pregunta numérica: los valores se agrupan en rangos y cada rango es un código. La lista va
// en el orden de precedencia (si dos rangos cubren un valor, gana el de más arriba) y ese orden se ve en el
// número de cada fila. Las reglas viven en `codificar/rangosNumericos.ts`; aquí solo la mesa y el guardado.

import { useEffect, useMemo, useRef, useState } from "react";
import { apiCodifGrupos, apiCodifRespuestas, type Grupo, type ReglaInteger, type RespuestaUnica } from "../../api/codificacion";
import { Alert } from "../../components/Alert";
import { EstadoVacio } from "../../components/EstadoVacio";
import { PulsoButton } from "../../components/PulsoButton";
import { PulsoInput } from "../../components/PulsoInput";
import { PulsoSelect } from "../../components/PulsoSelect";
import type { SaveState } from "../../components/SaveStatusIndicator";
import { ESPERA_DE_GUARDADO_MS, useReporteDeGuardado } from "../../lib/guardadoDeModulos";
import { Skeleton } from "../../components/Skeleton";
import { ErrorBlock } from "../../components/States";
import { llevarALaVista, useRecienAgregados } from "../../components/useRecienAgregados";
import { formatoConteo } from "../../lib/formatoNumero";
import { AlertTriangle, ChevronDown, ChevronUp, Inbox, Plus, Trash2 } from "../../vendor/lucide-react";
import type { AvanceDeCodificacion } from "./avanceDeCodificacion";
import {
  TIPOS_DE_RANGO,
  avanceDeRangos,
  coberturaDeRangos,
  gruposParaGuardar,
  leerNumero,
  migrarRegla,
  moverRango,
  rangoIncompleto,
  reglaVaciaDe,
  siguienteCodigoDeRango,
  valoresDeLaRegla,
  type TipoDeRango,
} from "./codificar/rangosNumericos";
import { DistribucionDeRangos } from "./codificar/DistribucionDeRangos";
import "./codificar/numerica.css";

type Props = {
  parent: string;
  /** Cada cambio de los rangos, con la definición de avance de toda la sección (la lista de preguntas lo pinta). */
  onAvance?: (avance: AvanceDeCodificacion) => void;
};

/** Cuántos valores sin rango se muestran; el resto se cuenta. */
const TOPE_SIN_RANGO = 40;

type Lectura = { respuestas: RespuestaUnica[] | null; error: string };

export function IntegerCodificador({ parent, onAvance }: Props) {
  const [lectura, setLectura] = useState<Lectura>({ respuestas: null, error: "" });
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [guardado, setGuardado] = useState<{ estado: SaveState; error: string }>({ estado: "idle", error: "" });
  const [intento, setIntento] = useState(0);
  const respuestas = lectura.respuestas;

  // Lo que falta guardar: si la mesa se desmonta antes de la espera (otra pregunta), se guarda igual.
  const pendiente = useRef<Grupo[] | null>(null);
  const reloj = useRef<number | null>(null);

  useEffect(() => {
    let vivo = true;
    setLectura({ respuestas: null, error: "" });
    apiCodifRespuestas(parent).then(
      (r) => {
        if (!vivo) return;
        setGrupos((r.grupos ?? []).map((g, i) => migrarRegla(g, i)));
        setLectura({ respuestas: r.respuestas ?? [], error: "" });
      },
      (e: unknown) => {
        if (vivo) setLectura({ respuestas: null, error: e instanceof Error ? e.message : String(e) });
      },
    );
    return () => {
      vivo = false;
    };
  }, [parent, intento]);

  useEffect(
    () => () => {
      if (reloj.current !== null) window.clearTimeout(reloj.current);
      if (pendiente.current) void apiCodifGrupos(parent, pendiente.current).catch(() => undefined);
    },
    [parent],
  );

  function guardar(lista: Grupo[]) {
    pendiente.current = null;
    setGuardado({ estado: "saving", error: "" });
    apiCodifGrupos(parent, lista).then(
      () => setGuardado({ estado: "saved", error: "" }),
      (e: unknown) => setGuardado({ estado: "error", error: e instanceof Error ? e.message : String(e) }),
    );
  }

  useReporteDeGuardado("Codificación", guardado.estado === "error" ? "error" : guardado.estado === "dirty" || guardado.estado === "saving" ? "guardando" : null,
    () => (respuestas ? guardar(gruposParaGuardar(grupos, respuestas)) : undefined), guardado.error);

  /** Todo cambio pasa por aquí: actualiza la mesa y programa el guardado. */
  function cambiar(siguiente: (gs: Grupo[]) => Grupo[]) {
    if (!respuestas) return;
    setGrupos((gs) => {
      const lista = siguiente(gs);
      pendiente.current = gruposParaGuardar(lista, respuestas);
      return lista;
    });
    setGuardado({ estado: "dirty", error: "" });
    if (reloj.current !== null) window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => {
      reloj.current = null;
      if (pendiente.current) guardar(pendiente.current);
    }, ESPERA_DE_GUARDADO_MS);
  }

  // La clave sigue a la lectura: mientras la pregunta carga no hay lista, y al llegar no cuenta como agregada.
  const recientes = useRecienAgregados(grupos.map((g) => g.id), respuestas ? parent : null);
  const cobertura = useMemo(() => (respuestas ? coberturaDeRangos(grupos, respuestas) : null), [grupos, respuestas]);
  const avance = useMemo(() => (respuestas ? avanceDeRangos(grupos, respuestas) : null), [grupos, respuestas]);
  useEffect(() => {
    if (avance) onAvance?.(avance);
  }, [avance, onAvance]);

  function agregar() {
    cambiar((gs) => [
      ...gs,
      // Un rango siempre crea un código nuevo: la pregunta numérica no trae lista de opciones.
      { id: `g_${Date.now()}_${Math.floor(Math.random() * 1000)}`, codigo: siguienteCodigoDeRango(gs), etiqueta: "", respuestas: [], regla: reglaVaciaDe("between"), origen: "nuevo" },
    ]);
  }
  const editar = (id: string, cambio: Partial<Grupo>) => cambiar((gs) => gs.map((g) => (g.id === id ? { ...g, ...cambio } : g)));

  if (lectura.error) {
    return (
      <ErrorBlock
        label="No se pudieron leer los valores de la pregunta"
        detail={lectura.error}
        queda="Los rangos guardados siguen como estaban"
        acciones={<PulsoButton variant="secondary" size="sm" onClick={() => setIntento((n) => n + 1)}>Reintentar</PulsoButton>}
      />
    );
  }
  if (!respuestas || !cobertura) {
    return (
      <div className="pulso-cn" role="status" aria-busy="true">
        <span className="pulso-sr-only">Leyendo los valores de la pregunta</span>
        <div className="pulso-cn-carga" aria-hidden="true">
          <Skeleton forma="texto" ancho="40%" alto={14} />
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} forma="fila" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="pulso-cn" data-audit-ready="codificacion-codificar">
      <div className="pulso-cn-barra">
        <p className="pulso-cn-cifras">
          <span>
            <strong>{formatoConteo(cobertura.valoresCubiertos)}</strong> de <strong>{formatoConteo(cobertura.valores)}</strong>{" "}
            {cobertura.valores === 1 ? "valor con rango" : "valores con rango"}
          </span>
          <span>
            <strong>{formatoConteo(cobertura.casosCubiertos)}</strong> de <strong>{formatoConteo(cobertura.casos)}</strong>{" "}
            {cobertura.casos === 1 ? "caso" : "casos"}
          </span>
        </p>
        <PulsoButton variant="primary" size="sm" onClick={agregar}>
          <Plus size={14} aria-hidden="true" /> Nuevo rango
        </PulsoButton>
      </div>

      {guardado.estado === "error" ? (
        <Alert
          kind="error"
          acciones={<PulsoButton variant="secondary" size="sm" onClick={() => guardar(gruposParaGuardar(grupos, respuestas))}>Reintentar</PulsoButton>}
        >
          No se pudieron guardar los rangos: {guardado.error}
        </Alert>
      ) : null}
      {cobertura.enVarios > 0 ? (
        <Alert kind="warn">
          {cobertura.enVarios === 1
            ? "1 valor cae en más de un rango y se queda con el de más arriba."
            : `${formatoConteo(cobertura.enVarios)} valores caen en más de un rango y se quedan con el de más arriba.`}
        </Alert>
      ) : null}

      {grupos.length === 0 ? (
        <EstadoVacio
          tamano="normal"
          className="pulso-cn-vacio"
          icono={<Inbox size={18} />}
          titulo="Sin rangos"
          descripcion='Cada rango es un código: por ejemplo, de 18 a 29 con la etiqueta "Jóvenes".'
          accion={
            <PulsoButton variant="secondary" size="sm" onClick={agregar}>
              <Plus size={13} aria-hidden="true" /> Crear el primer rango
            </PulsoButton>
          }
        />
      ) : (
        // C1: una fila por rango; todas con la misma anatomía, cada una del alto de sus controles.
        <ol className="pulso-cn-rangos" aria-label="Rangos, de mayor a menor precedencia" data-qa-geometry-group="codificacion/numerica-rangos" data-qa-geometry-contract="intrinsic">
          {grupos.map((g, i) => (
            <FilaDeRango
              key={g.id}
              reciente={recientes.has(g.id)}
              grupo={g}
              posicion={i + 1}
              respuestas={respuestas}
              esPrimero={i === 0}
              esUltimo={i === grupos.length - 1}
              onCambiar={(cambio) => editar(g.id, cambio)}
              onMover={(hacia) => cambiar((gs) => moverRango(gs, g.id, hacia))}
              onEliminar={() => cambiar((gs) => gs.filter((x) => x.id !== g.id))}
            />
          ))}
        </ol>
      )}

      {cobertura.sinRango.length > 0 && grupos.length > 0 ? (
        <section className="pulso-cn-sin" aria-labelledby={`cn-sin-${parent}`}>
          <h3 id={`cn-sin-${parent}`} className="pulso-cn-sin-titulo">
            Valores sin rango <span>{formatoConteo(cobertura.sinRango.length)}</span>
          </h3>
          <ul className="pulso-cn-valores-lista">
            {cobertura.sinRango.slice(0, TOPE_SIN_RANGO).map((r) => (
              <li key={r.texto_normalizado} className="pulso-cn-valor" title={`${r.texto}: ${formatoConteo(r.frecuencia)} ${r.frecuencia === 1 ? "caso" : "casos"}`}>
                <span className="pulso-cn-valor-texto">{r.texto}</span>
                <span className="pulso-cn-valor-casos">{formatoConteo(r.frecuencia)}</span>
              </li>
            ))}
            {cobertura.sinRango.length > TOPE_SIN_RANGO ? (
              <li className="pulso-cn-valor-mas">y {formatoConteo(cobertura.sinRango.length - TOPE_SIN_RANGO)} más</li>
            ) : null}
          </ul>
        </section>
      ) : null}

      <DistribucionDeRangos grupos={grupos} respuestas={respuestas} />
    </div>
  );
}

function FilaDeRango({ reciente, grupo, posicion, respuestas, esPrimero, esUltimo, onCambiar, onMover, onEliminar }: {
  reciente: boolean;
  grupo: Grupo;
  posicion: number;
  respuestas: readonly RespuestaUnica[];
  esPrimero: boolean;
  esUltimo: boolean;
  onCambiar: (cambio: Partial<Grupo>) => void;
  onMover: (hacia: "arriba" | "abajo") => void;
  onEliminar: () => void;
}) {
  const regla: ReglaInteger = grupo.regla ?? reglaVaciaDe("between");
  const incompleto = rangoIncompleto(regla);
  const cubiertos = useMemo(() => {
    const valores = valoresDeLaRegla(regla, respuestas);
    let casos = 0;
    for (const r of respuestas) if (valores.has(r.texto_normalizado)) casos += r.frecuencia;
    return { valores: valores.size, casos };
  }, [regla, respuestas]);
  const nombre = grupo.etiqueta.trim() || `rango ${posicion}`;
  const fijar = (r: ReglaInteger) => onCambiar({ regla: r });

  return (
    <li className="pulso-cn-rango" data-qa-geometry-member="" data-incompleto={incompleto ? "" : undefined} data-recien-agregado={reciente ? "" : undefined} ref={reciente ? llevarALaVista : undefined}>
      <span className="pulso-cn-orden" aria-label={`Posición ${posicion}`}>{posicion}</span>
      <PulsoInput
        size="sm"
        className="pulso-cn-codigo"
        value={grupo.codigo}
        onChange={(e) => onCambiar({ codigo: e.target.value })}
        aria-label={`Código del ${nombre}`}
      />
      <PulsoInput
        size="sm"
        className="pulso-cn-etiqueta"
        value={grupo.etiqueta}
        placeholder="Etiqueta"
        onChange={(e) => onCambiar({ etiqueta: e.target.value })}
        aria-label={`Etiqueta del ${nombre}`}
      />
      <PulsoSelect
        size="sm"
        className="pulso-cn-tipo"
        value={regla.tipo}
        options={[...TIPOS_DE_RANGO]}
        onValueChange={(v) => fijar(reglaVaciaDe(v as TipoDeRango))}
        ariaLabel={`Tipo del ${nombre}`}
      />
      {/* C1: las palabras y los campos de una frase ("De 18 a 24"), cada uno de su ancho. */}
      <span className="pulso-cn-limites" data-qa-geometry-group="codificacion/numerica-limites" data-qa-geometry-contract="intrinsic">
        {regla.tipo === "between" ? (
          <>
            <span className="pulso-cn-palabra">De</span>
            <CampoNumero valor={regla.min} etiqueta={`Desde qué valor va el ${nombre}`} onCambiar={(min) => fijar({ ...regla, min })} />
            <span className="pulso-cn-palabra">a</span>
            <CampoNumero valor={regla.max} etiqueta={`Hasta qué valor va el ${nombre}`} onCambiar={(max) => fijar({ ...regla, max })} />
          </>
        ) : (
          <>
            <span className="pulso-cn-palabra">{regla.tipo === "gte" ? "Desde" : "Hasta"}</span>
            <CampoNumero
              valor={regla.value}
              etiqueta={`${regla.tipo === "gte" ? "Desde" : "Hasta"} qué valor va el ${nombre}`}
              onCambiar={(value) => fijar({ ...regla, value })}
            />
          </>
        )}
      </span>
      <span className="pulso-cn-cobertura" data-tono={incompleto || cubiertos.valores === 0 ? "aviso" : undefined}>
        {incompleto ? (
          <>
            <AlertTriangle size={12} aria-hidden="true" /> Faltan valores
          </>
        ) : cubiertos.valores === 0 ? (
          <>
            <AlertTriangle size={12} aria-hidden="true" /> Ningún valor
          </>
        ) : (
          `${formatoConteo(cubiertos.casos)} ${cubiertos.casos === 1 ? "caso" : "casos"}`
        )}
      </span>
      <span className="pulso-cn-acciones">
        <PulsoButton variant="icon" size="sm" disabled={esPrimero} onClick={() => onMover("arriba")} aria-label={`Subir el ${nombre}`} title="Subir">
          <ChevronUp aria-hidden="true" />
        </PulsoButton>
        <PulsoButton variant="icon" size="sm" disabled={esUltimo} onClick={() => onMover("abajo")} aria-label={`Bajar el ${nombre}`} title="Bajar">
          <ChevronDown aria-hidden="true" />
        </PulsoButton>
        <PulsoButton variant="icon" size="sm" intent="remove" onClick={onEliminar} aria-label={`Eliminar el ${nombre}`} title="Eliminar">
          <Trash2 aria-hidden="true" />
        </PulsoButton>
      </span>
    </li>
  );
}

/** Un límite del rango: se escribe libre y se guarda como número; vacío es "sin valor", no cero. */
function CampoNumero({ valor, etiqueta, onCambiar }: { valor: number | null; etiqueta: string; onCambiar: (n: number | null) => void }) {
  const [texto, setTexto] = useState(valor == null ? "" : String(valor));
  // Lo que llega de fuera (otro tipo de rango, una lectura nueva) reemplaza lo escrito.
  useEffect(() => {
    setTexto((actual) => (leerNumero(actual) === valor ? actual : valor == null ? "" : String(valor)));
  }, [valor]);
  return (
    <PulsoInput
      size="sm"
      className="pulso-cn-numero"
      inputMode="decimal"
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value);
        onCambiar(leerNumero(e.target.value));
      }}
      aria-label={etiqueta}
    />
  );
}
