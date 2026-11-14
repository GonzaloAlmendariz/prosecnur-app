import { useCallback, useEffect, useMemo, useState } from "react";

import { apiAnaliticaVariables, type VariableInstrumento } from "../../../../api/analitica";
import { apiAnaliticaDimensionesDetect, type DimensionesEscalaDetectada } from "../../../../api/dashboard";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { PanelDeMesa } from "../../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { ErrorBlock, LoadingBlock } from "../../../../components/States";
import { enumerar } from "../../../../lib/enumerar";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { ListChecks, Search, SlidersHorizontal } from "../../../../vendor/lucide-react";
import { ordenDeEntrada } from "../entradaEscalonada";
import { ListaMappingEditor } from "../shared/ListaMappingEditor";
import { useDimensionesWizardStore } from "../store";

// Paso 2, listas de escala. A la izquierda, las listas de opción única del
// instrumento con su interruptor (las reconocidas como escala llegan activas) y un
// buscador; a la derecha, la lista elegida con sus puntajes de 0 a 100. Cada
// contenedor es dueño de su scroll.

const NOMBRES_HUMANOS: Record<string, string> = {
  satisfaccion: "Satisfacción",
  acuerdo: "Acuerdo",
  oportunidad: "Oportunidad",
  info_disponible: "Información disponible",
  flex_horario: "Flexibilidad de horario",
  canales: "Canales de atención",
  prioridad: "Prioridad",
  acceso_local: "Acceso al local",
  senal: "Señalización",
  si_parcial_no: "Sí, parcial o no",
  si_masmenos_no: "Sí, más o menos o no",
  equip: "Equipamiento",
  si_nosabe: "Sí, no o no sabe",
  parcialnosabe: "Parcial o no sabe",
  masmenosnosabe: "Más o menos o no sabe",
  recomendable: "Recomendable",
  recuerda_parcialnosabe: "Recuerda, parcial o no sabe",
  recuerda_masmenosnosabe: "Recuerda, más o menos o no sabe",
  si_no: "Sí o no",
};

const nombreDe = (lista: string) => NOMBRES_HUMANOS[lista] ?? lista;

function conteo(n: number, uno: string, varios: string) {
  return `${formatoConteo(n)} ${n === 1 ? uno : varios}`;
}

/** Las reconocidas como escala primero; después, por nombre. */
function ordenarListas(escalas: readonly DimensionesEscalaDetectada[]) {
  return [...escalas].sort((a, b) => {
    if (a.es_default_evaluativa !== b.es_default_evaluativa) return a.es_default_evaluativa ? -1 : 1;
    return a.list_name.localeCompare(b.list_name);
  });
}

type Lectura =
  | { fase: "leyendo" }
  | { fase: "error"; mensaje: string }
  | { fase: "lista"; escalas: DimensionesEscalaDetectada[] };

export function Step2_ListasEvaluativas() {
  const draft = useDimensionesWizardStore((s) => s.draft);
  const setListasObjetivo = useDimensionesWizardStore((s) => s.setListasObjetivo);

  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const [variables, setVariables] = useState<VariableInstrumento[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [elegida, setElegida] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let cancelado = false;
    setLectura({ fase: "leyendo" });
    // Las etiquetas de las preguntas son para el editor de puntajes; si no llegan, se ven los códigos.
    apiAnaliticaVariables()
      .then((r) => { if (!cancelado) setVariables(r.variables); })
      .catch(() => undefined);
    apiAnaliticaDimensionesDetect()
      .then((r) => {
        if (cancelado) return;
        setLectura({ fase: "lista", escalas: r.escalas });
        // Con el borrador vacío llegan activas las listas reconocidas como escala; las demás las decide el analista.
        const { draft: actual, setListasObjetivo: fijar } = useDimensionesWizardStore.getState();
        if (actual.listas_objetivo.length === 0) {
          const reconocidas = r.escalas.filter((e) => e.es_default_evaluativa).map((e) => e.list_name);
          if (reconocidas.length > 0) fijar(reconocidas);
        }
      })
      .catch((e: unknown) => {
        if (!cancelado) setLectura({ fase: "error", mensaje: e instanceof Error ? e.message : String(e) });
      });
    return () => { cancelado = true; };
  }, [intento]);

  const volverALeer = useCallback(() => setIntento((n) => n + 1), []);
  const activas = useMemo(() => new Set(draft.listas_objetivo), [draft.listas_objetivo]);
  const escalas = lectura.fase === "lista" ? lectura.escalas : null;
  const ordenadas = useMemo(() => (escalas ? ordenarListas(escalas) : []), [escalas]);
  const filtro = busqueda.trim().toLocaleLowerCase("es-PE");
  const visibles = filtro
    ? ordenadas.filter((e) => `${e.list_name} ${nombreDe(e.list_name)}`.toLocaleLowerCase("es-PE").includes(filtro))
    : ordenadas;
  const laElegida = ordenadas.find((e) => e.list_name === elegida)
    ?? ordenadas.find((e) => activas.has(e.list_name))
    ?? ordenadas[0]
    ?? null;

  function alternar(lista: string, encender: boolean) {
    setListasObjetivo(encender
      ? [...draft.listas_objetivo.filter((l) => l !== lista), lista]
      : draft.listas_objetivo.filter((l) => l !== lista));
  }

  const especiales = draft.codigos_missing;

  return (
    <div className="dimensiones-wizard-paso" data-columnas="2">
      <PanelDeMesa
        zona="asistente-listas"
        titulo="Listas de escala"
        icono={<ListChecks size={16} aria-hidden="true" />}
        conteo={escalas ? `${formatoConteo(activas.size)} de ${formatoConteo(escalas.length)}` : undefined}
        ocupado={lectura.fase === "leyendo"}
      >
        {lectura.fase === "leyendo" ? <LoadingBlock label="Leyendo las listas del instrumento" /> : null}
        {lectura.fase === "error" ? (
          <div className="dimensiones-asistente-cuerpo">
            <ErrorBlock
              label="No se pudieron leer las listas"
              detail={lectura.mensaje}
              queda="Las listas que ya activaste siguen en el borrador."
              variante="enmarcado"
              acciones={<PulsoButton variant="secondary" onClick={volverALeer}>Volver a leer</PulsoButton>}
            />
          </div>
        ) : null}
        {escalas && escalas.length === 0 ? (
          <div className="dimensiones-asistente-cuerpo">
            <EstadoVacio
              icono={<ListChecks size={16} />}
              titulo="Sin listas de opción única"
              descripcion="El instrumento no tiene preguntas de opción única con lista de respuestas."
            />
          </div>
        ) : null}
        {escalas && escalas.length > 0 ? (
          <>
            <div className="dimensiones-listas-buscador">
              <PulsoInput
                size="sm"
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar lista"
                aria-label="Buscar lista"
              />
            </div>
            <div className="dimensiones-listas-cuerpo">
              {especiales.length > 0 ? (
                <p className="dimensiones-asistente-nota">
                  <b>Códigos especiales</b> {enumerar(especiales)}: cuentan como sin respuesta y no entran en el puntaje.
                </p>
              ) : null}
              {visibles.length === 0 ? (
                <EstadoVacio icono={<Search size={16} />} titulo="Sin listas con ese nombre" />
              ) : (
                <ul
                  className="dimensiones-listas"
                  aria-label="Listas de escala"
                  data-qa-geometry-group="analitica/dimensiones-listas"
                  data-qa-geometry-contract="intrinsic"
                >
                  {visibles.map((e, i) => {
                    const activa = activas.has(e.list_name);
                    const nombre = nombreDe(e.list_name);
                    return (
                      <li
                        key={e.list_name}
                        className="dimensiones-lista-fila dimensiones-entra"
                        data-orden={ordenDeEntrada(i)}
                        data-elegida={laElegida?.list_name === e.list_name ? "" : undefined}
                      >
                        <button
                          type="button"
                          className="dimensiones-lista-elegir"
                          aria-current={laElegida?.list_name === e.list_name ? "true" : undefined}
                          onClick={() => setElegida(e.list_name)}
                        >
                          <span className="dimensiones-lista-nombre">
                            <b>{nombre}</b>
                            {e.es_default_evaluativa ? (
                              <span className="dimensiones-lista-etiqueta" title="Escala conocida: llega activa">Reconocida</span>
                            ) : null}
                          </span>
                          <span className="dimensiones-lista-datos">
                            {nombre !== e.list_name ? <code>{e.list_name}</code> : null}
                            <span>{conteo(e.n, "pregunta", "preguntas")}</span>
                            {e.choices.length > 0 ? <span>{conteo(e.choices.length, "opción", "opciones")}</span> : null}
                          </span>
                        </button>
                        <PulsoSwitch
                          size="sm"
                          checked={activa}
                          onCheckedChange={(v) => alternar(e.list_name, v)}
                          ariaLabel={`Activar lista ${nombre}`}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        ) : null}
      </PanelDeMesa>

      <PanelDeMesa
        zona="asistente-lista"
        titulo={laElegida ? nombreDe(laElegida.list_name) : "Lista elegida"}
        icono={<SlidersHorizontal size={16} aria-hidden="true" />}
        etiquetaCuerpo="Puntajes de la lista elegida"
        acciones={laElegida ? (
          <PulsoSwitch
            size="sm"
            label="En los puntajes"
            checked={activas.has(laElegida.list_name)}
            onCheckedChange={(v) => alternar(laElegida.list_name, v)}
          />
        ) : undefined}
      >
        <div className="dimensiones-asistente-cuerpo">
          {lectura.fase === "leyendo" ? null : !laElegida ? (
            <EstadoVacio icono={<SlidersHorizontal size={16} />} titulo="Sin lista elegida" />
          ) : !activas.has(laElegida.list_name) ? (
            <EstadoVacio
              icono={<SlidersHorizontal size={16} />}
              titulo="Lista apagada"
              descripcion={laElegida.n === 1 ? "Su pregunta no entra en los puntajes." : `Sus ${formatoConteo(laElegida.n)} preguntas no entran en los puntajes.`}
              accion={<PulsoButton variant="secondary" size="sm" onClick={() => alternar(laElegida.list_name, true)}>Activar lista</PulsoButton>}
            />
          ) : laElegida.choices.length === 0 ? (
            <EstadoVacio
              icono={<SlidersHorizontal size={16} />}
              titulo="Lista sin opciones"
              descripcion="El instrumento no trae las opciones de esta lista; sus puntajes no se pueden ordenar aquí."
            />
          ) : (
            <ListaMappingEditor
              key={laElegida.list_name}
              lista={laElegida.list_name}
              choicesDetectadas={laElegida.choices}
              vars={laElegida.vars}
              variablesInstrumento={variables}
            />
          )}
        </div>
      </PanelDeMesa>
    </div>
  );
}
