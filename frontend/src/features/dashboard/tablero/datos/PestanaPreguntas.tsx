/**
 * Datos > Preguntas (prototipo, captura `22-v14-maq-despues-datos-variables`): las
 * preguntas del estudio por sección, con un buscador y la tira de sus respuestas en
 * todo el estudio; cada una se incluye o se saca del tablero y puede llevar un rótulo
 * corto, que es el nombre que ve el lector.
 */

import { useCallback, useMemo, useState } from "react";

import { PulsoButtonEnlace } from "../../../../components/PulsoButton";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { EmptyState } from "../../../../components/States";
import { BarChart3, Filter, ListChecks, SearchX } from "../../../../vendor/lucide-react";
import { Hoja, SeccionDeHoja } from "../editor/controles/Hoja";
import { IconoDeTipo } from "../editor/controles/IconoDeTipo";
import { escalasDeAnalitica, excluirPregunta, LARGO_ROTULO, rotularPregunta } from "../modelo/operaciones";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import { editarDocumento } from "./editarDocumento";
import { rotuloCorto } from "../modelo/rotulos";
import { listasDeEscala, PREGUNTAS_SIN_SECCION, preguntasPorSeccion } from "./modeloDatos";
import { ListasDeEscala } from "./ListasDeEscala";
import { TiraDeRespuestas } from "./TiraDeRespuestas";
import { useFrecuencias } from "./useFrecuencias";
import { useCapasVigentes } from "../estado/baseVigente";
import { useBasesDeLaVista, useBasesDelEstudio } from "../estado/useBases";
import { colorDeOpcion } from "../bloques/colorDeOpcion";
import { baseDelFiltro } from "../modelo/bases";

/** Una fila es el encabezado de una sección (con su cuenta) o una pregunta. */
type Fila =
  | { tipo: "seccion"; id: string; seccion: string; incluidas: number; total: number }
  | { tipo: "pregunta"; v: VariableDeFuente; seccion: string };

/** Rótulo que se escribe y se aplica al salir del campo o con Enter (un paso de deshacer, no uno por tecla). */
function CampoDeRotulo({ base, v, valor }: { base: string; v: VariableDeFuente; valor: string }) {
  // Sin rótulo guardado, el campo parte del rótulo corto que propone la app ("Sexo"). Se aplica al editarlo o al
  // confirmarlo con Enter; mientras tanto se ve atenuado y el lector sigue viendo el enunciado.
  const sugerido = valor ? "" : rotuloCorto(v.etiqueta);
  const inicial = valor || sugerido;
  const [texto, setTexto] = useState(inicial);
  const [previo, setPrevio] = useState(inicial);
  if (inicial !== previo) {
    setPrevio(inicial);
    setTexto(inicial);
  }
  const esSugerencia = !valor && texto === sugerido && sugerido !== "";
  const aplicar = (confirmar = false) => {
    if (esSugerencia && !confirmar) return;
    if (texto.trim() !== valor) editarDocumento((d) => rotularPregunta(d, base, v.variable, texto));
  };
  return (
    <PulsoInput
      size="sm"
      className={`tablero-datos-rotulo${esSugerencia ? " is-sugerido" : ""}`}
      aria-label={`Rótulo de ${v.etiqueta}`}
      aria-description={esSugerencia ? "Rótulo sugerido: se aplica al editarlo o con Enter" : undefined}
      title={esSugerencia ? "Rótulo sugerido: se aplica al editarlo o con Enter" : undefined}
      placeholder="Enunciado completo"
      value={texto}
      maxLength={LARGO_ROTULO}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={() => aplicar()}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          aplicar(true);
        } else if (e.key === "Escape") {
          setTexto(inicial);
        }
      }}
    />
  );
}

export function PestanaPreguntas({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const capas = useCapasVigentes(tablero);
  const { varias, predeterminada } = useBasesDelEstudio();
  // El color de cada opción es el que tendrá en sus gráficos, el mismo de la biblioteca de Diseño (auditoría estética D4).
  const listasDeLaBase = useBasesDeLaVista(tablero).listas?.[capas.base_datos];
  const colorDe = useCallback(
    (variable: string, codigo: string | null) => colorDeOpcion({ listas: listasDeLaBase, paletas: capas.paletas }, variable, codigo),
    [listasDeLaBase, capas.paletas],
  );
  const [busqueda, setBusqueda] = useState("");
  const grupos = useMemo(() => preguntasPorSeccion(fuente, capas, busqueda), [fuente, capas, busqueda]);
  const filas: Fila[] = useMemo(
    () =>
      grupos.flatMap((g): Fila[] => [
        // Un estudio sin secciones no lleva la fila "Preguntas sin sección": no separa nada (auditoría estética D9).
        ...(grupos.length === 1 && g.seccion === PREGUNTAS_SIN_SECCION ? [] : [{
          tipo: "seccion",
          id: g.id,
          seccion: g.seccion,
          incluidas: g.preguntas.filter((v) => !capas.excluidas.includes(v.variable)).length,
          total: g.preguntas.length,
        } satisfies Fila]),
        ...g.preguntas.map((v): Fila => ({ tipo: "pregunta", v, seccion: g.seccion })),
      ]),
    [grupos, capas.excluidas],
  );
  const incluidas = fuente.variables.filter((v) => !capas.excluidas.includes(v.variable)).length;
  // Distribución de cada pregunta de una opción en todo el estudio, tal como la publica R (un solo pedido).
  // Las de varias opciones se piden con su medida: cada opción sobre los casos que respondieron.
  const multiples = useMemo(() => fuente.variables.filter((v) => v.tipo === "multiple" && v.opciones.length > 0).map((v) => v.variable), [fuente]);
  const conLista = useMemo(() => fuente.variables.filter((v) => (v.tipo === "unica" || v.tipo === "escala" || v.tipo === "multiple") && v.opciones.length > 0).map((v) => v.variable), [fuente]);
  const frecuencias = useFrecuencias(conLista, varias ? capas.base_datos : null, multiples);
  // Las escalas se declaran en Analítica (decisión de Gonzalo del 2026-12-10): aquí se ven, una vez por lista.
  const escalas = useMemo(() => escalasDeAnalitica(fuente), [fuente]);
  const listas = useMemo(() => listasDeEscala(fuente, { escalas }), [fuente, escalas]);
  const esEscala = (v: VariableDeFuente) => !!v.lista && escalas.confirmadas.includes(v.lista);
  // Una lista que Analítica no tiene por ordinal se muestra como pregunta de una opción.
  const tipoMostrado = (v: VariableDeFuente): VariableDeFuente["tipo"] => (esEscala(v) ? "escala" : v.tipo === "escala" ? "unica" : v.tipo);

  // Los anchos suman 780 px: a 1024 la tabla cabe en la hoja sin barra horizontal; más ancho, se reparten.
  const columnas: PulsoTableColumna<Fila>[] = [
    {
      id: "incluida",
      encabezado: "En el tablero",
      ancho: 96,
      celda: (f) => f.tipo === "seccion" ? null : (
        <PulsoSwitch
          size="sm"
          className="tablero-datos-interruptor"
          ariaLabel={`Incluir en el tablero: ${f.v.etiqueta}`}
          checked={!capas.excluidas.includes(f.v.variable)}
          onCheckedChange={(si) => editarDocumento((d) => excluirPregunta(d, capas.base_datos, f.v.variable, !si))}
        />
      ),
    },
    {
      id: "pregunta",
      encabezado: "Pregunta",
      ancho: 264,
      celda: (f) => f.tipo === "seccion" ? (
        // Encabezado de sección, como en el prototipo: su nombre y cuántas de sus preguntas entran al tablero.
        <span className="tablero-datos-seccion">
          {f.seccion}
          <span className="tablero-datos-cuenta">{`${f.incluidas} de ${f.total}`}</span>
        </span>
      ) : (
        <span className="tablero-datos-pregunta">
          <IconoDeTipo tipo={tipoMostrado(f.v)} />
          <span className="tablero-datos-pregunta-textos">
            <span className="tablero-datos-enunciado">{f.v.etiqueta}</span>
            {tablero.cortes.variables.includes(f.v.variable) && baseDelFiltro(tablero, f.v.variable, predeterminada) === capas.base_datos ? (
              <span className="tablero-datos-filtro">
                <Filter size={12} aria-hidden="true" />
                Filtro
              </span>
            ) : null}
          </span>
        </span>
      ),
    },
    {
      id: "respuestas",
      encabezado: "Respuestas",
      ancho: 200,
      celda: (f) => f.tipo === "seccion" ? null : (
        <TiraDeRespuestas
          pregunta={f.v}
          estado={frecuencias.estado === "listo" ? "listo" : frecuencias.estado}
          resultado={frecuencias.estado === "listo" ? frecuencias.resultados[f.v.variable] ?? null : null}
          suprimir={tablero.minimo_casos.suprimir}
          colorDe={(codigo) => colorDe(f.v.variable, codigo)}
        />
      ),
    },
    {
      id: "rotulo",
      encabezado: "Rótulo",
      ancho: 220,
      celda: (f) => (f.tipo === "seccion" ? null : <CampoDeRotulo base={capas.base_datos} v={f.v} valor={capas.rotulos[f.v.variable] ?? ""} />),
    },
  ];

  return (
    <Hoja grupo="tablero/datos/preguntas">
      {listas.length ? (
        <SeccionDeHoja
          titulo="Escalas"
          icono={BarChart3}
          cuenta={formatoConteoDe(listas.length, "lista")}
          acciones={<PulsoButtonEnlace variant="secondary" size="sm" nav href="/analitica?pestana=orden">Cambiar en Analítica</PulsoButtonEnlace>}
        >
          <ListasDeEscala listas={listas} />
        </SeccionDeHoja>
      ) : null}
      <SeccionDeHoja
        titulo="Preguntas del tablero"
        icono={ListChecks}
        cuenta={`${incluidas} de ${fuente.variables.length}`}
        acciones={(
          <PulsoInput
            type="search"
            size="sm"
            className="tablero-datos-buscador"
            aria-label="Buscar pregunta, tipo o sección"
            placeholder="Buscar pregunta, tipo o sección"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        )}
      >
      <div className="tablero-datos-tabla-preguntas">
      <PulsoTable
        columnas={columnas}
        filas={filas}
        idDeFila={(f) => (f.tipo === "seccion" ? `seccion:${f.id}` : f.v.variable)}
        ariaLabel="Preguntas del estudio"
        altoMaximo={100000}
        vacio={(
          <EmptyState
            icon={<SearchX size={20} aria-hidden="true" />}
            title={busqueda.trim() ? `Ninguna pregunta coincide con "${busqueda.trim()}"` : "El estudio no tiene preguntas"}
          />
        )}
      />
      </div>
      </SeccionDeHoja>
    </Hoja>
  );
}
