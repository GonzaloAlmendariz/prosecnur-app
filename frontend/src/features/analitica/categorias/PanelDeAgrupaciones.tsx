// "Agrupar opciones" (Analítica › Categorías, ítem I3 del revamp del Dashboard): unir opciones de
// la lista y juntar las de pocos casos en "Otras respuestas". Se declara por lista, como el orden,
// y lo leen Frecuencias, Cruces, Gráficos y el Dashboard; la base final y el libro de códigos
// conservan las opciones originales (decisión de Gonzalo, 20-12). En una escala no se ofrece: el
// promedio saldría mal y sus extremos se agrupan en el tablero.

import { useEffect, useId, useState } from "react";

import type { DataReviewOption } from "../../../api/analitica";
import type { UnidadDelUmbral, UnionesDeLista, VistaDeUniones } from "../../../api/analiticaUniones";
import { Alert } from "../../../components/Alert";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { formatoConteoDe } from "../../../lib/formatoNumero";
import { textoPlano } from "../../../lib/textoPlano";
import { Combine, Trash2 } from "../../../vendor/lucide-react";
import { InterruptorOpcion } from "../InterruptorOpcion";
import { DialogoDeUnion } from "./DialogoDeUnion";
import {
  conUnion,
  enumerar,
  ETIQUETA_OTRAS_RESPUESTAS,
  lecturaDeOtras,
  opcionesLibres,
  sinUnion,
  umbralValido,
} from "./modeloDeUniones";

const UNIDADES: readonly { valor: UnidadDelUmbral; rotulo: string }[] = [
  { valor: "porcentaje", rotulo: "% de casos" },
  { valor: "casos", rotulo: "casos" },
];

export function PanelDeAgrupaciones({
  listName, ordinal, codes, opciones, declaracion, vista, leyendo, error, onCambio,
}: {
  listName: string | null;
  ordinal: boolean;
  /** Las categorías en el orden que rige. */
  codes: readonly string[];
  opciones: readonly DataReviewOption[];
  declaracion: UnionesDeLista;
  vista: VistaDeUniones | null;
  leyendo: boolean;
  error: string;
  onCambio: (siguiente: UnionesDeLista) => void;
}) {
  const [dialogo, setDialogo] = useState(false);
  const idUnidad = useId();
  const porCodigo = new Map(opciones.map((o) => [o.code, o]));
  const etiqueta = (c: string) => textoPlano(porCodigo.get(c)?.label ?? "") || c;
  const libres = opcionesLibres(codes, declaracion);
  const otras = declaracion.otras;
  const [umbralTexto, setUmbralTexto] = useState(String(otras.umbral));
  useEffect(() => setUmbralTexto(String(otras.umbral)), [otras.umbral, listName]);
  const umbralMal = umbralValido(umbralTexto, otras.unidad) === null;
  const variasPreguntas = (vista?.preguntas.length ?? 0) > 1;
  const todasBajo = new Set((vista?.avisos ?? []).filter((a) => a.codigo === "otras_todas").map((a) => a.variable ?? ""));

  if (!listName) return null;

  const conteo = declaracion.uniones.length + (otras.activo ? 1 : 0);
  return (
    <section
      className="categorias-agrupar-seccion"
      aria-labelledby={`${idUnidad}-titulo`}
      aria-busy={leyendo && vista !== null ? true : undefined}
    >
      <header className="categorias-agrupar-titulo">
        <h3 id={`${idUnidad}-titulo`}>Agrupar opciones</h3>
        {conteo > 0 ? <span className="categorias-agrupar-conteo">{conteo}</span> : null}
      </header>
      <div className="categorias-agrupar" data-qa-geometry-group="analitica/categorias-agrupar" data-qa-geometry-contract="intrinsic">
        {ordinal ? (
          <Alert kind="info">
            <strong>Es una escala.</strong> Sus opciones no se unen ni se juntan en "{ETIQUETA_OTRAS_RESPUESTAS}": el
            promedio de escala saldría mal. Los extremos favorable y desfavorable se agrupan en el Dashboard.
          </Alert>
        ) : (
          <>
            <section className="categorias-agrupar-tramo" aria-labelledby={`${idUnidad}-uniones`}>
              <div className="categorias-agrupar-cabeza">
                <h3 className="categorias-subtitulo" id={`${idUnidad}-uniones`}>Opciones unidas</h3>
                <PulsoButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setDialogo(true)}
                  disabled={libres.length < 2}
                  title={libres.length < 2 ? "Quedan menos de dos opciones fuera de una unión" : undefined}
                >
                  <Combine size={14} aria-hidden="true" />
                  Unir opciones
                </PulsoButton>
              </div>
              {declaracion.uniones.length === 0 ? (
                <p className="categorias-nota">Cada opción sale con su nombre.</p>
              ) : (
                <ul className="categorias-uniones" aria-label="Opciones unidas">
                  {declaracion.uniones.map((u, i) => {
                    const enVista = vista?.preguntas[0]?.grupos.find((g) => g.clase === "union" && g.etiqueta === u.etiqueta);
                    const miembros = enumerar(u.codigos.map(etiqueta));
                    return (
                      <li key={u.etiqueta} className="categorias-union">
                        <div className="categorias-union-texto">
                          <b>{u.etiqueta}</b>
                          {miembros !== u.etiqueta ? <span>{miembros}</span> : null}
                        </div>
                        {enVista ? <em className="categorias-casos">{formatoConteoDe(enVista.n, "caso", "casos")}</em> : null}
                        <PulsoButton
                          variant="icon"
                          intent="remove"
                          aria-label={`Quitar la unión ${u.etiqueta}`}
                          ayuda="Quitar la unión"
                          onClick={() => onCambio(sinUnion(declaracion, i))}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </PulsoButton>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="categorias-agrupar-tramo">
              <InterruptorOpcion
                variante="linea"
                checked={otras.activo}
                onToggle={() => onCambio({ ...declaracion, otras: { ...otras, activo: !otras.activo } })}
                titulo={`Juntar las de pocos casos en "${ETIQUETA_OTRAS_RESPUESTAS}"`}
                descripcion="Cada pregunta junta las suyas al final, antes de No sabe y No responde"
              />
              {otras.activo ? (
                <div className="categorias-umbral">
                  <label className="categorias-umbral-campo">
                    <span>Menos de</span>
                    <PulsoInput
                      size="sm"
                      inputMode="decimal"
                      value={umbralTexto}
                      invalid={umbralMal}
                      aria-label="Umbral de pocos casos"
                      onChange={(e) => {
                        setUmbralTexto(e.target.value);
                        const v = umbralValido(e.target.value, otras.unidad);
                        if (v !== null && v !== otras.umbral) onCambio({ ...declaracion, otras: { ...otras, umbral: v } });
                      }}
                    />
                  </label>
                  <GlidingRadioGroup
                    value={otras.unidad}
                    options={UNIDADES}
                    getOptionValue={(o) => o.valor}
                    onValueChange={(unidad) => {
                      const umbral = umbralValido(String(otras.umbral), unidad) ?? (unidad === "casos" ? 10 : 5);
                      onCambio({ ...declaracion, otras: { ...otras, unidad, umbral } });
                    }}
                    getOptionProps={(_, { checked }) => ({ className: checked ? "is-on" : undefined })}
                    className="analitica-segmented categorias-umbral-unidad"
                    aria-label="Unidad del umbral"
                  >
                    {(o) => <span>{o.rotulo}</span>}
                  </GlidingRadioGroup>
                </div>
              ) : null}
              {otras.activo && umbralMal ? (
                <p className="categorias-nota" role="alert">
                  {otras.unidad === "porcentaje" ? "Escribe un porcentaje mayor que 0 y hasta 100." : "Escribe un número de casos desde 1."}
                </p>
              ) : null}
              {otras.activo && vista && !(vista.preguntas.length === 0 && todasBajo.size > 0) ? (
                <ul className="categorias-resultado" aria-label={`Contenido de "${ETIQUETA_OTRAS_RESPUESTAS}" por pregunta`}>
                  {vista.preguntas.length === 0 ? (
                    <li className="categorias-nota">Menos de dos opciones quedan bajo el umbral, así que todas conservan su nombre.</li>
                  ) : vista.preguntas.map((p) => (
                    <li key={p.variable}>
                      {variasPreguntas ? <code>{p.variable}</code> : null}
                      <span>{lecturaDeOtras(p, etiqueta, todasBajo.has(p.variable))}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          </>
        )}
        {error ? <Alert kind="warn">No se pudo leer el resultado en la base: {error}</Alert> : null}
        {(vista?.avisos ?? []).filter((a) => a.codigo !== "lista_ordinal").map((a) => (
          <Alert key={`${a.codigo}-${a.variable ?? ""}-${a.mensaje}`} kind="warn">{a.mensaje}</Alert>
        ))}
        <p className="categorias-nota">Lo leen Frecuencias, Cruces, Gráficos y el Dashboard. La base final y el libro de códigos conservan las opciones originales.</p>
      </div>
      <DialogoDeUnion
        abierto={dialogo}
        listName={listName}
        libres={libres}
        opciones={opciones}
        declaracion={declaracion}
        onCerrar={() => setDialogo(false)}
        onUnir={(nombre, codigos) => {
          onCambio(conUnion(declaracion, nombre, codigos, codes));
          setDialogo(false);
        }}
      />
    </section>
  );
}
