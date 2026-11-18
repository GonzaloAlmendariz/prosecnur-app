/**
 * Las filas de "Ítems de sentido opuesto" en la caja "Condiciones" del panel
 * de regla: la pregunta de referencia, las de sentido opuesto (sueltas o un
 * rango "de … a …" del formulario), qué cuenta como extremo, los códigos que
 * no cuentan y la escala que se usará de cada pregunta.
 *
 * La escala sale de la lista de opciones de cada pregunta (`escalaDeOpciones`)
 * y se escribe en el borrador cuando la lista llega; los códigos sueltos que
 * deja fuera (88, 99) se proponen en "No cuentan" en una regla nueva, hasta
 * que alguien toque esa fila. Una pregunta sin escala dice su causa y el
 * borrador no se puede guardar (`validarOpuestos`). Lo que se guarda lo arma
 * `paramsDeOpuestos`.
 */
import { useEffect, useRef, useState } from "react";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { AlertTriangle, ListPlus, Search } from "../../../../vendor/lucide-react";
import type { ExploradorVariable } from "../../types";
import type { AccionDeBorrador, Borrador } from "../borradorDeRegla";
import { CampoPregunta } from "../campos/CampoPregunta";
import { etiquetaDeOpcion, useOpcionesDeVariables, type OpcionDeVariable } from "../campos/opcionesDeVariable";
import { buscarPreguntas } from "../modeloBateria";
import {
  causaSinEscala,
  codigosFueraDeEscala,
  escalaDeOpciones,
  escalasCalculadas,
  escalasDeParams,
  preguntasDeOpuestos,
  preguntasEnRango,
  textoDeEscala,
  tramoDeOpuestos,
  variablesDeOpuestos,
  type EstadoDeEscala,
  type TramoDeOpuestos,
} from "../modeloOpuestos";
import { paramList } from "../modeloRegla";
import { Fila } from "./FilaDeRegla";
import { Segmentado } from "./Segmentado";
import "./camposDeBateria.css";
import "./camposDeOpuestos.css";

const TRAMOS: ReadonlyArray<{ valor: "1" | "2"; rotulo: string }> = [
  { valor: "1", rotulo: "Solo el valor de la punta" },
  { valor: "2", rotulo: "Los dos valores de cada punta" },
];

function rotuloDePregunta(v: ExploradorVariable | undefined, nombre: string): string {
  return v?.label && v.label !== nombre ? v.label : nombre;
}

function SelectorDeOpuestas({
  referencia,
  elegidas,
  variables,
  onCambio,
}: {
  referencia: string;
  elegidas: readonly string[];
  variables: readonly ExploradorVariable[];
  onCambio: (siguientes: string[]) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const porNombre = new Map(variables.map((v) => [v.name, v]));
  const set = new Set(elegidas);
  const candidatas = variables.filter((v) => v.name !== referencia);
  // Con búsqueda, lo encontrado; sin ella, las elegidas (para poder quitarlas).
  const visibles = busqueda.trim() ? buscarPreguntas(busqueda, candidatas).map((v) => v.name) : [...elegidas];
  const alternar = (nombre: string) => onCambio(set.has(nombre) ? elegidas.filter((n) => n !== nombre) : [...elegidas, nombre]);
  const rango = desde && hasta ? preguntasEnRango(desde, hasta, candidatas) : [];
  const nuevasDelRango = rango.filter((n) => !set.has(n));

  return (
    <div className="pulso-regla-bateria pulso-regla-opuestos">
      <div className="pulso-regla-bateria-resumen" aria-live="polite">
        {elegidas.length ? (
          <span>
            <b>{formatoConteo(elegidas.length)}</b> {elegidas.length === 1 ? "pregunta elegida" : "preguntas elegidas"}
          </span>
        ) : (
          <span>Ninguna pregunta elegida</span>
        )}
        {elegidas.length ? (
          <PulsoButton variant="link" size="sm" onClick={() => onCambio([])}>
            Quitar todas
          </PulsoButton>
        ) : null}
      </div>
      <div className="pulso-regla-opuestos-rango">
        <span className="pulso-regla-opuestos-rango-rotulo">De</span>
        <CampoPregunta variables={candidatas} valor={desde} onCambio={setDesde} ariaLabel="Primera pregunta del rango" placeholder="Primera" />
        <span className="pulso-regla-opuestos-rango-rotulo">a</span>
        <CampoPregunta variables={candidatas} valor={hasta} onCambio={setHasta} ariaLabel="Última pregunta del rango" placeholder="Última" />
        <PulsoButton
          variant="secondary"
          size="sm"
          disabled={!nuevasDelRango.length}
          onClick={() => {
            onCambio([...elegidas, ...nuevasDelRango]);
            setDesde("");
            setHasta("");
          }}
        >
          <ListPlus size={13} aria-hidden="true" />
          {rango.length ? `Agregar ${formatoConteo(nuevasDelRango.length)} ${nuevasDelRango.length === 1 ? "pregunta" : "preguntas"}` : "Agregar"}
        </PulsoButton>
      </div>
      <PulsoInput
        size="sm"
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar por código o texto"
        aria-label="Buscar preguntas de sentido opuesto"
      />
      {visibles.length ? (
        <ul className="pulso-regla-opciones-lista pulso-regla-bateria-lista" aria-label="Preguntas de sentido opuesto">
          {visibles.map((nombre) => {
            const v = porNombre.get(nombre);
            return (
              <li key={nombre} className="pulso-regla-opciones-fila" data-elegida={set.has(nombre) ? "" : undefined}>
                <PulsoSwitch
                  size="sm"
                  checked={set.has(nombre)}
                  onCheckedChange={() => alternar(nombre)}
                  label={rotuloDePregunta(v, nombre)}
                  description={v ? (v.label && v.label !== nombre ? nombre : undefined) : "No está en esta base"}
                />
              </li>
            );
          })}
        </ul>
      ) : busqueda.trim() ? (
        <EstadoVacio tamano="compacto" icono={<Search size={16} />} titulo="Ninguna pregunta coincide con la búsqueda" />
      ) : null}
    </div>
  );
}

/** "No aplica (88)": la etiqueta del código en la primera pregunta que lo tiene. */
function etiquetaDeCodigo(codigo: string, listas: readonly (readonly OpcionDeVariable[] | undefined)[]): string {
  for (const lista of listas) {
    const opcion = lista?.find((o) => o.code === codigo);
    if (opcion) return etiquetaDeOpcion(opcion, codigo);
  }
  return codigo;
}

function ListaDeEscalas({
  preguntas,
  estados,
  tramo,
  porNombre,
}: {
  preguntas: readonly string[];
  estados: ReadonlyMap<string, EstadoDeEscala>;
  tramo: TramoDeOpuestos;
  porNombre: ReadonlyMap<string, ExploradorVariable>;
}) {
  return (
    <ul className="pulso-regla-opuestos-escalas" aria-label="Escala de cada pregunta">
      {preguntas.map((nombre) => {
        const e = estados.get(nombre) ?? { estado: "cargando" as const };
        const v = porNombre.get(nombre);
        return (
          <li key={nombre} className="pulso-regla-opuestos-escala" data-sin-escala={e.estado !== "ok" && e.estado !== "cargando" ? "" : undefined}>
            <span className="pulso-regla-opuestos-escala-pregunta">
              <code>{nombre}</code>
              {v?.label && v.label !== nombre ? <span>{v.label}</span> : null}
            </span>
            {e.estado === "ok" ? (
              <b className="pulso-regla-opuestos-escala-valor">{textoDeEscala(e.escala, tramo)}</b>
            ) : (
              <span className="pulso-regla-opuestos-escala-causa">
                {e.estado !== "cargando" ? <AlertTriangle size={13} aria-hidden="true" /> : null}
                {causaSinEscala(e.estado, v?.tipo)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function CamposDeOpuestos({
  borrador: b,
  despachar,
  variables,
}: {
  borrador: Borrador;
  despachar: (accion: AccionDeBorrador) => void;
  /** Las preguntas que pueden tener escala (`preguntasDelTipo("items_opuestos", …)`). */
  variables: readonly ExploradorVariable[];
}) {
  const { referencia, opuestas } = preguntasDeOpuestos(b.variables);
  const tramo = tramoDeOpuestos(b.params.tramo);
  const noCuentan = paramList(b.params.no_cuentan);
  const todas = [referencia, ...opuestas].filter(Boolean);
  const opciones = useOpcionesDeVariables(todas);
  const porNombre = new Map(variables.map((v) => [v.name, v]));
  const estados = new Map(todas.map((v) => [v, escalaDeOpciones(opciones.get(v), noCuentan)] as const));
  const fuera = codigosFueraDeEscala(estados.values());
  // En una regla nueva, "No cuentan" arranca con lo que dejó fuera el cálculo
  // de escala, hasta que alguien lo toque; una guardada conserva lo suyo.
  const noCuentanTocado = useRef(!b.nueva);

  const previas = escalasDeParams(b.params);
  const escalas = escalasCalculadas(todas, estados, previas);
  const noCuentanPropuestos = noCuentanTocado.current ? noCuentan : Array.from(new Set([...noCuentan, ...fuera]));
  const objetivo = JSON.stringify({ escalas, no_cuentan: noCuentanPropuestos });
  const actual = JSON.stringify({ escalas: previas, no_cuentan: noCuentan });
  const params = useRef(b.params);
  params.current = b.params;
  useEffect(() => {
    if (objetivo === actual) return;
    const { escalas: e, no_cuentan: n } = JSON.parse(objetivo) as { escalas: unknown; no_cuentan: unknown };
    despachar({ tipo: "params", valor: { ...params.current, no_cuentan: n, escalas: e } });
  }, [objetivo, actual, despachar]);

  const fijarVariables = (ref: string, ops: readonly string[]) => despachar({ tipo: "variables", valor: variablesDeOpuestos(ref, ops) });
  const candidatosNoCuentan = Array.from(new Set([...fuera, ...noCuentan]));
  const listas = todas.map((v) => opciones.get(v));
  const alternarNoCuenta = (codigo: string) => {
    noCuentanTocado.current = true;
    const siguiente = noCuentan.includes(codigo) ? noCuentan.filter((c) => c !== codigo) : [...noCuentan, codigo];
    despachar({ tipo: "param", clave: "no_cuentan", valor: siguiente });
  };

  return (
    <>
      <Fila variante="campo" rotulo="Pregunta">
        <CampoPregunta
          variables={variables}
          valor={referencia}
          onCambio={(v) => fijarVariables(v, opuestas.filter((o) => o !== v))}
          ariaLabel="Pregunta de referencia"
        />
      </Fila>
      <Fila variante="campo" rotulo="Preguntas de sentido opuesto">
        <SelectorDeOpuestas
          referencia={referencia}
          elegidas={opuestas}
          variables={variables}
          onCambio={(siguientes) => fijarVariables(referencia, siguientes)}
        />
      </Fila>
      <Fila variante="campo" rotulo="Cuenta como extremo">
        <Segmentado<"1" | "2">
          etiqueta="Cuenta como extremo"
          valor={tramo === 2 ? "2" : "1"}
          opciones={TRAMOS}
          ancho
          onCambio={(t) => despachar({ tipo: "param", clave: "tramo", valor: t === "2" ? 2 : 1 })}
        />
      </Fila>
      <Fila variante="campo" rotulo="No cuentan">
        {candidatosNoCuentan.length ? (
          <ul className="pulso-regla-opciones-lista pulso-regla-opuestos-no-cuentan" aria-label="Códigos que no cuentan como respuesta">
            {candidatosNoCuentan.map((codigo) => (
              <li key={codigo} className="pulso-regla-opciones-fila" data-elegida={noCuentan.includes(codigo) ? "" : undefined}>
                <PulsoSwitch
                  size="sm"
                  checked={noCuentan.includes(codigo)}
                  onCheckedChange={() => alternarNoCuenta(codigo)}
                  label={etiquetaDeCodigo(codigo, listas)}
                />
              </li>
            ))}
          </ul>
        ) : (
          <span className="pulso-regla-opuestos-nota">{todas.length ? "Ningún código queda fuera de las escalas" : "Elige las preguntas para ver sus códigos"}</span>
        )}
      </Fila>
      {todas.length ? (
        <Fila variante="campo" rotulo="Escalas">
          <ListaDeEscalas preguntas={todas} estados={estados} tramo={tramo} porNombre={porNombre} />
        </Fila>
      ) : null}
    </>
  );
}
