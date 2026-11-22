/**
 * Datos > Preguntas (prototipo, captura `22-v14-maq-despues-datos-variables`): las
 * preguntas del estudio por sección, con un buscador y la tira de sus respuestas en
 * todo el estudio; cada una se incluye o se saca del tablero y puede llevar un rótulo
 * corto, que es el nombre que ve el lector.
 */

import { useMemo, useState } from "react";

import { Panel } from "../../../../components/Panel";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { EmptyState } from "../../../../components/States";
import { Filter, ListChecks, SearchX } from "../../../../vendor/lucide-react";
import { decidirEscala, excluirPregunta, LARGO_ROTULO, rotularPregunta } from "../modelo/operaciones";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import { editarDocumento } from "./editarDocumento";
import { rotuloCorto } from "../modelo/rotulos";
import { NOMBRE_TIPO, preguntasDeLaLista, preguntasPorSeccion, propuestasDeEscala } from "./modeloDatos";
import { TiraDeRespuestas } from "./TiraDeRespuestas";
import { useFrecuencias } from "./useFrecuencias";
import { useCapasVigentes } from "../estado/baseVigente";
import { useBasesDelEstudio } from "../estado/useBases";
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
      placeholder="Sin rótulo: se usa el enunciado"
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
  const [busqueda, setBusqueda] = useState("");
  const grupos = useMemo(() => preguntasPorSeccion(fuente, capas, busqueda), [fuente, capas, busqueda]);
  const filas: Fila[] = useMemo(
    () =>
      grupos.flatMap((g): Fila[] => [
        {
          tipo: "seccion",
          id: g.id,
          seccion: g.seccion,
          incluidas: g.preguntas.filter((v) => !capas.excluidas.includes(v.variable)).length,
          total: g.preguntas.length,
        },
        ...g.preguntas.map((v): Fila => ({ tipo: "pregunta", v, seccion: g.seccion })),
      ]),
    [grupos, capas.excluidas],
  );
  const incluidas = fuente.variables.filter((v) => !capas.excluidas.includes(v.variable)).length;
  // Distribución de cada pregunta de una opción en todo el estudio, tal como la publica R (un solo pedido).
  const conLista = useMemo(() => fuente.variables.filter((v) => (v.tipo === "unica" || v.tipo === "escala") && v.opciones.length > 0).map((v) => v.variable), [fuente]);
  const frecuencias = useFrecuencias(conLista, varias ? capas.base_datos : null);
  // La app propone escalas por lista de opciones; el analista las confirma aquí (decisión del dueño).
  const propuestas = useMemo(() => propuestasDeEscala(fuente), [fuente]);
  const esEscala = (v: VariableDeFuente) => !!v.lista && capas.escalas.confirmadas.includes(v.lista);
  const tipoMostrado = (v: VariableDeFuente) => (esEscala(v) ? "Escala" : v.tipo === "escala" ? NOMBRE_TIPO.unica : NOMBRE_TIPO[v.tipo]);

  const columnas: PulsoTableColumna<Fila>[] = [
    {
      id: "incluida",
      encabezado: "En el tablero",
      ancho: 110,
      celda: (f) => f.tipo === "seccion" ? null : (
        <PulsoSwitch
          ariaLabel={`Incluir en el tablero: ${f.v.etiqueta}`}
          checked={!capas.excluidas.includes(f.v.variable)}
          onCheckedChange={(si) => editarDocumento((d) => excluirPregunta(d, capas.base_datos, f.v.variable, !si))}
        />
      ),
    },
    {
      id: "pregunta",
      encabezado: "Pregunta",
      ancho: 360,
      celda: (f) => f.tipo === "seccion" ? (
        // Encabezado de sección, como en el prototipo: su nombre y cuántas de sus preguntas entran al tablero.
        <span className="tablero-datos-seccion">
          {f.seccion}
          <span className="tablero-datos-cuenta">{`${f.incluidas} de ${f.total}`}</span>
        </span>
      ) : (
        <span className="tablero-datos-pregunta">
          <span className="tablero-datos-enunciado">{f.v.etiqueta}</span>
          <span className="tablero-datos-marcas">
            <span className="tablero-datos-tipo">{tipoMostrado(f.v)}</span>
            {tablero.cortes.variables.includes(f.v.variable) && baseDelFiltro(tablero, f.v.variable, predeterminada) === capas.base_datos ? (
              <span className="tablero-datos-filtro">
                <Filter size={12} aria-hidden="true" />
                Filtro
              </span>
            ) : null}
          </span>
          {f.v.lista && (propuestas.has(f.v.lista) || esEscala(f.v)) ? (
            <PulsoSwitch
              size="sm"
              className="tablero-datos-escala"
              label="Es una escala"
              description={
                preguntasDeLaLista(fuente, f.v.lista).length > 1
                  ? `Se aplica a las ${preguntasDeLaLista(fuente, f.v.lista).length} preguntas con estas opciones`
                  : "La app la propone por el orden de sus opciones"
              }
              checked={esEscala(f.v)}
              onCheckedChange={(si) => {
                const lista = f.v.lista;
                if (lista) editarDocumento((d) => decidirEscala(d, capas.base_datos, lista, si ? "confirmada" : "descartada", preguntasDeLaLista(fuente, lista)));
              }}
            />
          ) : null}
        </span>
      ),
    },
    {
      id: "respuestas",
      encabezado: "Respuestas en el estudio",
      ancho: 240,
      celda: (f) => f.tipo === "seccion" ? null : (
        <TiraDeRespuestas
          pregunta={f.v}
          estado={frecuencias.estado === "listo" ? "listo" : frecuencias.estado}
          resultado={frecuencias.estado === "listo" ? frecuencias.resultados[f.v.variable] ?? null : null}
          suprimir={tablero.minimo_casos.suprimir}
        />
      ),
    },
    {
      id: "rotulo",
      encabezado: "Rótulo en el tablero",
      ancho: 250,
      celda: (f) => (f.tipo === "seccion" ? null : <CampoDeRotulo base={capas.base_datos} v={f.v} valor={capas.rotulos[f.v.variable] ?? ""} />),
    },
  ];

  return (
    <Panel
      className="tablero-datos-panel"
      title={(
        <span className="tablero-datos-titulo">
          <ListChecks size={16} aria-hidden="true" />
          Preguntas del tablero
          <span className="tablero-datos-cuenta">{`${incluidas} de ${fuente.variables.length}`}</span>
        </span>
      )}
    >
      <div className="tablero-datos-buscador">
        <PulsoInput
          type="search"
          size="sm"
          aria-label="Buscar pregunta, tipo o sección"
          placeholder="Buscar pregunta, tipo o sección"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>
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
    </Panel>
  );
}
