/**
 * Datos > Preguntas (prototipo, captura `22-v14-maq-despues-datos-variables`): las
 * preguntas del estudio por sección, con un buscador; cada una se incluye o se saca
 * del tablero y puede llevar un rótulo corto, que es el nombre que ve el lector.
 */

import { useMemo, useState } from "react";

import { Panel } from "../../../../components/Panel";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { EmptyState } from "../../../../components/States";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { Filter, ListChecks, SearchX } from "../../../../vendor/lucide-react";
import { excluirPregunta, LARGO_ROTULO, rotularPregunta } from "../modelo/operaciones";
import type { FuenteDelTablero, Tablero, VariableDeFuente } from "../modelo/tipos";
import { editarDocumento } from "./editarDocumento";
import { NOMBRE_TIPO, preguntasPorSeccion } from "./modeloDatos";

type Fila = { v: VariableDeFuente; seccion: string };

/** Rótulo que se escribe y se aplica al salir del campo o con Enter (un paso de deshacer, no uno por tecla). */
function CampoDeRotulo({ v, valor }: { v: VariableDeFuente; valor: string }) {
  const [texto, setTexto] = useState(valor);
  const [previo, setPrevio] = useState(valor);
  if (valor !== previo) {
    setPrevio(valor);
    setTexto(valor);
  }
  const aplicar = () => {
    if (texto.trim() !== valor) editarDocumento((d) => rotularPregunta(d, v.variable, texto));
  };
  return (
    <PulsoInput
      size="sm"
      className="tablero-datos-rotulo"
      aria-label={`Rótulo de ${v.etiqueta}`}
      placeholder="Sin rótulo: se usa el enunciado"
      value={texto}
      maxLength={LARGO_ROTULO}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={aplicar}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          aplicar();
        } else if (e.key === "Escape") {
          setTexto(valor);
        }
      }}
    />
  );
}

export function PestanaPreguntas({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const [busqueda, setBusqueda] = useState("");
  const grupos = useMemo(() => preguntasPorSeccion(fuente, tablero, busqueda), [fuente, tablero, busqueda]);
  const filas: Fila[] = useMemo(() => grupos.flatMap((g) => g.preguntas.map((v) => ({ v, seccion: g.seccion }))), [grupos]);
  const incluidas = fuente.variables.filter((v) => !tablero.excluidas.includes(v.variable)).length;

  const columnas: PulsoTableColumna<Fila>[] = [
    {
      id: "incluida",
      encabezado: "En el tablero",
      ancho: 110,
      celda: ({ v }) => (
        <PulsoSwitch
          ariaLabel={`Incluir en el tablero: ${v.etiqueta}`}
          checked={!tablero.excluidas.includes(v.variable)}
          onCheckedChange={(si) => editarDocumento((d) => excluirPregunta(d, v.variable, !si))}
        />
      ),
    },
    {
      id: "pregunta",
      encabezado: "Pregunta",
      ancho: 340,
      valor: ({ v }) => v.etiqueta,
      celda: ({ v }) => (
        <span className="tablero-datos-pregunta">
          <span className="tablero-datos-enunciado">{v.etiqueta}</span>
          <span className="tablero-datos-marcas">
            <span className="tablero-datos-tipo">{NOMBRE_TIPO[v.tipo]}</span>
            {tablero.cortes.variables.includes(v.variable) ? (
              <span className="tablero-datos-filtro">
                <Filter size={12} aria-hidden="true" />
                Filtro
              </span>
            ) : null}
          </span>
        </span>
      ),
    },
    { id: "seccion", encabezado: "Sección", ancho: 150, valor: (f) => f.seccion, celda: (f) => f.seccion },
    {
      id: "opciones",
      encabezado: "Opciones",
      ancho: 100,
      tipo: "cifra",
      valor: ({ v }) => v.opciones.length,
      celda: ({ v }) => (v.opciones.length ? formatoConteoDe(v.opciones.length, "opción", "opciones") : "Sin lista"),
    },
    {
      id: "rotulo",
      encabezado: "Rótulo en el tablero",
      ancho: 260,
      celda: ({ v }) => <CampoDeRotulo v={v} valor={tablero.rotulos[v.variable] ?? ""} />,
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
        idDeFila={(f) => f.v.variable}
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
