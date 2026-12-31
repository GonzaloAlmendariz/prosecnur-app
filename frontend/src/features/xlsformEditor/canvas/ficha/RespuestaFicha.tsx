// Respuesta de la pregunta en la ficha (C5, C6, C8). La ficha NO edita listas: muestra la lista elegida entera, deja
// cambiarla por otra o crear una nueva, y lleva a «Listas de opciones» para editarla. Si el formulario todavía no
// tiene listas, explica en dos líneas cómo funcionan.

import { paraBuscar } from "../../../../lib/busqueda";
import { useMemo, useState } from "react";
import { Search } from "../../../../vendor/lucide-react";
import { Sello, tipoPregunta } from "../../kit";
import type { BuilderNode, BuilderStructure, CatalogSummary, ChoiceItem } from "../../types";
import { plural, tieneOpciones } from "./modeloFicha";
import { BotonIr, EnlaceIr } from "./piezasFicha";
import { textoPreguntaPlano } from "../../helpers/markdownPregunta";
import { baseVisible } from "../../ordenTabla/modeloOrdenTabla";
import { CASCADAS, esCascadaBanco, type DatosBanco, type IdBanco } from "../../banco/modeloBanco";
import { BancoListas } from "../../banco/BancoListas";
import { useDatosBanco } from "../../banco/useDatosBanco";
import { ElegirListado, ListadoComoOpciones, type PreguntaDeListado } from "./OpcionesDeListado";
import { FiltroDeListado } from "./FiltroDeListado";

const SIN_REFERENCIAS = { etiquetaDe: () => undefined };

/** Hasta aquí la lista se muestra entera; más larga, se abre a pedido. */
const VISIBLES = 24;

export type RespuestaFichaProps = {
  node: BuilderNode;
  choices: ChoiceItem[];
  catalogs: CatalogSummary[];
  usosDeLaLista: number;
  onAsignarLista: (lista: string) => void;
  onCrearLista: () => void;
  /** Sin esta acción no se ofrece el banco de listas. */
  onUsarDelBanco?: (id: IdBanco, datos: DatosBanco) => boolean;
  onIrListas: (lista: string | null) => void;
  /** Preguntas de texto de una repetición anterior: elegir una pone `select_one ${nombre}` (C4). */
  listados?: PreguntaDeListado[];
  /** Con las dos, una pregunta que elige de un listado puede filtrar sus vueltas (B11). */
  structure?: BuilderStructure | null;
  onChoiceFilter?: (choiceFilter: string) => void;
};

export function RespuestaFicha({ node, choices, catalogs, usosDeLaLista, onAsignarLista, onCrearLista, onUsarDelBanco, onIrListas, listados = [], structure = null, onChoiceFilter }: RespuestaFichaProps) {
  const base = baseVisible(node);
  const [eligiendo, setEligiendo] = useState(false);
  const [enBanco, setEnBanco] = useState(false);
  const [aviso, setAviso] = useState<{ fila: number; texto: string } | null>(null);
  const [todas, setTodas] = useState(false);
  const datosBanco = useDatosBanco(enBanco);
  // La escala numérica muestra sus valores y se edita en EscalaFicha, justo debajo.
  if (base === "range") return null;
  if (!tieneOpciones(base)) return <RespuestaCampo base={base} />;

  const lista = node.typeInfo.listName;
  const conOpciones = catalogs.filter((c) => c.items.length > 0);
  const deListado = lista.startsWith("${");
  const vacia = !deListado && (!lista || choices.length === 0);
  // Sin opciones, las listas del formulario se muestran de entrada: elegir una es el camino más corto y no debe
  // esconderse detrás de un botón. Con opciones, "Cambiar de lista" la abre a pedido.
  const elegirDeEntrada = vacia && conOpciones.length > 0;
  const banco = enBanco && onUsarDelBanco ? (
    <div className="xfh-elegir xfh-banco" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEnBanco(false); } }}>
      <BancoListas
        estado={datosBanco}
        contexto="pregunta"
        onElegir={(id: IdBanco) => {
          const hecho = onUsarDelBanco(id, datosBanco.datos);
          const cascada = esCascadaBanco(id);
          const hijas = CASCADAS[id]?.hijas.map((h) => h.texto) ?? [];
          if (hecho) setEnBanco(false);
          // El aviso dice lo que pasó fuera de la vista, o por qué no pasó: sin código, el filtro no tiene a quién citar.
          setAviso(
            hecho && cascada ? { fila: node.rowIndex, texto: hijas.length === 1 ? `Se agregó la pregunta ${hijas[0]} debajo de esta, con su filtro.` : `Se agregaron las preguntas ${hijas.join(" y ")} debajo de esta, con su filtro.` }
              : !hecho && cascada && !node.name ? { fila: node.rowIndex, texto: `La cascada necesita el "Código en la base" de esta pregunta: sin él, ${hijas[0] ?? "la pregunta de abajo"} no tiene a qué respuesta filtrarse.` }
                : !hecho ? { fila: node.rowIndex, texto: "No se pudo poner la lista en esta pregunta." }
                  : null,
          );
        }}
      />
    </div>
  ) : null;
  const elegir = enBanco ? banco : eligiendo || elegirDeEntrada ? (
    <ElegirLista
      catalogs={conOpciones}
      actual={lista}
      fija={elegirDeEntrada}
      onElegir={(l) => { onAsignarLista(l); setEligiendo(false); }}
      onCerrar={() => setEligiendo(false)}
    />
  ) : null;
  const acciones = (
    <div className={vacia ? "xfh-acciones" : "xfh-lista__acc xfh-acciones"}>
      {conOpciones.length > 0 && !vacia ? (
        <button type="button" className="xfh-boton" aria-expanded={eligiendo && !enBanco} onClick={() => { setEnBanco(false); setEligiendo((v) => !v); }}>
          Cambiar de lista
        </button>
      ) : null}
      <button type="button" className="xfh-boton" onClick={onCrearLista}>Crear lista nueva</button>
      {onUsarDelBanco ? (
        <button type="button" className="xfh-boton" aria-expanded={enBanco} onClick={() => { setEligiendo(false); setEnBanco((v) => !v); }}>
          Banco de listas
        </button>
      ) : null}
      {node.typeInfo.base === "select_one" || node.typeInfo.base === "select_multiple" ? <ElegirListado candidatas={listados} onElegir={onAsignarLista} /> : null}
      {vacia && lista ? <BotonIr onClick={() => onIrListas(lista)}>Agregar opciones</BotonIr> : null}
    </div>
  );

  if (deListado) {
    return (
      <>
        <ListadoComoOpciones node={node} candidatas={listados} />
        {onChoiceFilter ? <FiltroDeListado node={node} structure={structure} catalogs={catalogs} onCambio={onChoiceFilter} /> : null}
        {acciones}
        {elegir}
      </>
    );
  }

  if (vacia) {
    const primera = conOpciones.length === 0;
    return (
      <div className="xfh-primera">
        <Sello baseType={base} size={22} />
        <div>
          <b>Esta pregunta todavía no tiene opciones</b>
          <p>
            {primera
              ? 'Una lista guarda las respuestas posibles con un código para la base y un texto para el encuestado. Varias preguntas pueden usar la misma lista, como "Sí / No".'
              : 'Elige una de las listas del formulario o crea una nueva. Las opciones se escriben en "Listas de opciones".'}
          </p>
          {elegir}
          {aviso?.fila === node.rowIndex ? <p className="xfb-aviso" role="status">{aviso.texto}</p> : null}
          <div className="xfh-primera__acc">{acciones}</div>
        </div>
      </div>
    );
  }

  const visibles = todas ? choices : choices.slice(0, VISIBLES);
  const ocultas = choices.length - visibles.length;
  return (
    <div className="xfh-lista">
      <div className="xfh-lista__cab">
        <Sello baseType={base} size={18} />
        <div className="xfh-lista__nom">
          <b>{lista}</b>
          <small>
            {plural(choices.length, "opción", "opciones")}
            {usosDeLaLista > 1 ? `, la usan ${usosDeLaLista} preguntas` : ", solo esta pregunta la usa"}
          </small>
        </div>
        <EnlaceIr onClick={() => onIrListas(lista)}>Editar en Listas de opciones</EnlaceIr>
      </div>
      <ul className="xfh-opciones" aria-label={`Opciones de ${lista}`} data-qa-geometry-group="xlsform/ficha-opciones" data-qa-geometry-contract="intrinsic">
        {visibles.map((o) => (
          <li key={o.rowIndex} data-qa-geometry-member="">
            <code>{o.name}</code>
            <span>{textoPreguntaPlano(o.label, SIN_REFERENCIAS) || o.name}</span>
          </li>
        ))}
      </ul>
      {aviso?.fila === node.rowIndex ? <p className="xfb-aviso" role="status">{aviso.texto}</p> : null}
      {ocultas > 0 ? (
        <button type="button" className="xfh-lista__mas" onClick={() => setTodas(true)}>Mostrar las {choices.length} opciones</button>
      ) : null}
      {acciones}
      {elegir}
    </div>
  );
}

/** Lo que se ve en la vista previa de un campo según su familia. Sin caja que parezca un input editable (E11b). */
const MUESTRA_CAMPO: Readonly<Partial<Record<string, string>>> = {
  texto: "Respuesta escrita",
  numero: "123",
  fecha: "dd/mm/aaaa",
  ubicacion: "Coordenadas",
  evidencia: "Adjunto",
};

function RespuestaCampo({ base }: { base: string }) {
  const tipo = tipoPregunta(base);
  // Un tipo automático (start, end, today…) lo llena el dispositivo: no tiene caja que mostrar.
  if (tipo.grupo === "metadato") {
    return <p className="xfh-respuesta-auto">{tipo.nombre}. Lo registra el dispositivo, nadie lo responde.</p>;
  }
  const muestra = MUESTRA_CAMPO[tipo.familia];
  return (
    <div className="xfh-respuesta-campo">
      {muestra ? <span className="xfh-muestra" aria-hidden="true">{muestra}</span> : null}
      <small>{tipo.nombre}. Lo que acepta está en Reglas.</small>
    </div>
  );
}

function ElegirLista({ catalogs, actual, fija, onElegir, onCerrar }: { catalogs: CatalogSummary[]; actual: string; fija: boolean; onElegir: (l: string) => void; onCerrar: () => void }) {
  const [q, setQ] = useState("");
  const candidatas = useMemo(() => {
    const t = paraBuscar(q);
    return catalogs
      .filter((c) => c.listName !== actual)
      .filter((c) => !t || paraBuscar(c.listName).includes(t) || paraBuscar(c.title).includes(t) || c.items.some((i) => paraBuscar(i.label).includes(t)));
  }, [catalogs, actual, q]);
  return (
    <div className="xfh-elegir" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onCerrar(); } }}>
      <label className="xfh-elegir__buscar">
        <Search size={13} aria-hidden="true" />
        <input autoFocus={!fija} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre u opción" aria-label="Buscar lista" />
      </label>
      <ul className="xfh-elegir__lista" aria-label="Listas del formulario">
        {candidatas.slice(0, 40).map((c) => (
          <li key={c.listName}>
            <button type="button" onClick={() => onElegir(c.listName)}>
              <span className="xfh-elegir__txt">
                <b>{c.listName}</b>
                <span>{c.items.map((i) => textoPreguntaPlano(i.label, SIN_REFERENCIAS) || i.name).join(", ")}</span>
              </span>
              <span className="xfh-elegir__n">{c.items.length}</span>
            </button>
          </li>
        ))}
        {candidatas.length === 0 ? <li className="xfh-elegir__vacio">Ninguna lista coincide.</li> : null}
      </ul>
    </div>
  );
}
