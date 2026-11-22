/**
 * Panel de la lámina, a la derecha del escenario (prototipo aprobado, `recorridos.js`,
 * `panel`; captura `22-v16-rec-editor`): la maqueta, el texto, el bloque y el dato que
 * muestra, el filtro del paso, la transición y la nota del expositor. Mismas secciones
 * plegables que el inspector de Diseño.
 *
 * Cada cambio edita la capa `recorridos` del documento con el historial del tablero. Los
 * avisos de la revisión del motor para este paso se leen arriba de Contenido, en llano.
 */

import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect, type PulsoSelectOption } from "../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { LayoutTemplate, TriangleAlert } from "../../../../vendor/lucide-react";
import { rotuloDeItem } from "../bloques/FilaCifras";
import { CampoDeTexto } from "../editor/inspector/CampoDeTexto";
import { SeccionDelInspector } from "../editor/inspector/SeccionDelInspector";
import "../editor/inspector/inspector.css";
import { bloquesParaFuente, buscarBloque, MAQUETAS_CON_GRAFICO, MAQUETAS_DE_LAMINA, NOMBRES_DE_TRANSICION } from "../modelo/maquetas";
import { DURACION_DE_PARTIDA } from "../modelo/tecladoDePresentacion";
import { avisosDelPaso, textoDelAviso } from "../modelo/revisionDeRecorridos";
import { TRANSICIONES, type Filtro, type Paso, type Recorrido, type Tablero, type Transicion } from "../modelo/tipos";
import { cambiarLamina, fuenteDeLamina } from "./accionesDeRecorridos";
import { CampoLargo } from "./CampoLargo";
import { tituloCortoDelBloque } from "./laminasDePartida";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { GrupoAnotaciones } from "./GrupoAnotaciones";
import { useOpcionesDeAncla } from "./useOpcionesDeAncla";
import { rotulosDelBloque } from "../modelo/bases";

const NINGUNO = "__ninguno";

/** Segundos de la lámina en la reproducción automática: de 2 a 120, o vacío (los de partida). */
function duracionDe(texto: string): number | null {
  const n = Math.round(Number(texto));
  return texto.trim() === "" || !Number.isFinite(n) ? null : Math.min(120, Math.max(2, n));
}

const TOTAL = "__total";

const valorDeFiltro = (f: readonly Filtro[]) => (f[0] ? `${f[0].variable}|${f[0].codigo}` : TOTAL);
const filtroDeValor = (v: string): Filtro[] => {
  if (v === TOTAL) return [];
  const i = v.indexOf("|");
  return i > 0 ? [{ variable: v.slice(0, i), codigo: v.slice(i + 1) }] : [];
};

/** Opciones de filtro: el total y cada categoría con casos de los filtros declarados. */
function opcionesDeFiltro(t: Tablero, categorias: (v: string) => readonly { codigo: string; etiqueta: string }[], rotulo: (v: string) => string): PulsoSelectOption[] {
  const ops: PulsoSelectOption[] = [{ value: TOTAL, label: "Total del estudio" }];
  for (const variable of t.cortes.variables) {
    for (const c of categorias(variable)) ops.push({ value: `${variable}|${c.codigo}`, label: `${rotulo(variable)}: ${c.etiqueta}` });
  }
  return ops;
}

export type PanelLaminaProps = {
  recorrido: Recorrido;
  paso: Paso;
  indice: number;
  alMaqueta: () => void;
};

export function PanelLamina({ recorrido, paso, indice, alMaqueta }: PanelLaminaProps) {
  const c = useContextoDeRecorridos();
  const t = c.tablero;
  const entrada = MAQUETAS_DE_LAMINA[paso.maqueta];
  const editar = (cambios: Partial<Paso>) => cambiarLamina(recorrido.id, paso.id, cambios);
  const fuente = (cambios: Partial<Paso>) => fuenteDeLamina(recorrido.id, paso.id, cambios, c.datos);
  const opcionesDeBloque = entrada.fuente
    ? bloquesParaFuente(t, entrada.fuente).map((x): PulsoSelectOption => ({
        value: x.bloque.id,
        label: `${tituloCortoDelBloque(x, rotulosDelBloque(t, x.pagina, x.bloque))} (${x.pagina.nombre})`,
        textValue: tituloCortoDelBloque(x, rotulosDelBloque(t, x.pagina, x.bloque)),
      }))
    : [];
  const actual = buscarBloque(t, paso.foco);
  const items = paso.maqueta === "cifra" && actual?.bloque.tipo === "fila_cifras" ? actual.bloque.consulta?.items ?? [] : [];
  const filtros = opcionesDeFiltro(t, c.datos.categorias, c.rotulo);
  const avisos = avisosDelPaso(c.revision, recorrido.id, paso.id);
  const comparaFiltros = paso.maqueta === "comparacion" && paso.comparar !== "graficos";
  const titularDePartida = paso.maqueta === "portada" ? t.identidad.titulo : undefined;
  const conContenido = Boolean(entrada.fuente) || paso.maqueta === "imagen";
  const conMarcas = MAQUETAS_CON_GRAFICO.has(paso.maqueta);
  const anclas = useOpcionesDeAncla(paso);
  const opcionesDeEnfasis: PulsoSelectOption[] = [{ value: NINGUNO, label: "Ninguno" }, ...anclas.a.map((o) => ({ value: o.codigo, label: o.rotulo }))];

  return (
    <aside className="tablero-rec-panel" aria-label={`Lámina ${indice + 1}`}>
      <header className="tablero-rec-panel-cab">
        <span className="tablero-rec-panel-tits">
          <small>{`Lámina ${indice + 1} de ${recorrido.pasos.length}`}</small>
          <strong>{entrada.nombre}</strong>
        </span>
        <PulsoButton variant="secondary" size="sm" aria-haspopup="dialog" onClick={alMaqueta}>
          <LayoutTemplate size={14} aria-hidden="true" />
          Maqueta
        </PulsoButton>
      </header>
      <div className="tablero-insp-cuerpo tablero-rec-panel-cuerpo" data-qa-geometry-group="tablero/recorridos-panel" data-qa-geometry-contract="intrinsic">
        <SeccionDelInspector titulo="Texto">
          <CampoLargo key={`t-${paso.id}`} rotulo="Titular" valor={paso.titular} largoMaximo={300} partida={titularDePartida} alCambiar={(titular) => editar({ titular })} />
          {paso.maqueta === "texto"
            ? [0, 1, 2].map((k) => (
                <CampoDeTexto
                  key={`p-${paso.id}-${k}`}
                  rotulo={`Punto ${k + 1}`}
                  valor={paso.puntos[k] ?? ""}
                  alCambiar={(v) => {
                    const puntos = [0, 1, 2].map((j) => (j === k ? v : paso.puntos[j] ?? ""));
                    while (puntos.length && !puntos[puntos.length - 1].trim()) puntos.pop();
                    editar({ puntos });
                  }}
                />
              ))
            : null}
          <CampoLargo key={`a-${paso.id}`} rotulo="Texto de apoyo" valor={paso.apoyo} filas={3} largoMaximo={1000} alCambiar={(apoyo) => editar({ apoyo })} />
          <PulsoField label="Alineación" group>
            <GlidingRadioGroup
              value={paso.alinear ?? "izquierda"}
              options={[["izquierda", "Izquierda"], ["centro", "Centro"]] as const}
              getOptionValue={(o) => o[0]}
              onValueChange={(v) => editar({ alinear: v === "izquierda" ? null : v })}
              className="tablero-insp-segmentado is-ancho"
              aria-label="Alineación del titular"
            >
              {(o) => <span>{o[1]}</span>}
            </GlidingRadioGroup>
          </PulsoField>
        </SeccionDelInspector>

        {conMarcas ? <GrupoAnotaciones recorrido={recorrido} paso={paso} opciones={anclas} /> : null}

        {conContenido || entrada.conFiltro ? (
          <SeccionDelInspector titulo="Contenido">
            {avisos.length ? (
              <ul className="tablero-rec-avisos" role="status">
                {avisos.map((a, i) => (
                  <li key={`${a.codigo}-${i}`}>
                    <TriangleAlert size={14} aria-hidden="true" />
                    <span>{textoDelAviso(a, c.rotulo)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {entrada.fuente ? (
              <PulsoField label={paso.maqueta === "cifra" || paso.maqueta === "tres-cifras" ? "Cifras de" : paso.maqueta === "cita" ? "Hallazgo" : paso.maqueta === "mapa" ? "Mapa" : "Bloque"}>
                <PulsoSelect
                  size="sm"
                  value={actual ? paso.foco ?? undefined : undefined}
                  placeholder="Elige un bloque"
                  options={opcionesDeBloque}
                  disabled={!opcionesDeBloque.length}
                  onValueChange={(foco) => fuente({ foco, item: null, filtro_a: [], filtro_b: [] })}
                />
              </PulsoField>
            ) : null}
            {entrada.fuente && !opcionesDeBloque.length ? (
              <p className="tablero-rec-panel-nota">El tablero no tiene un bloque de esta clase. Agrégalo en Diseño.</p>
            ) : null}
            {items.length && actual ? (
              <PulsoField label="Cifra">
                <PulsoSelect
                  size="sm"
                  value={paso.item ?? undefined}
                  options={items.map((it) => ({ value: it.id, label: rotuloDeItem(actual.bloque, it, null, rotulosDelBloque(t, actual.pagina, actual.bloque)) }))}
                  onValueChange={(item) => editar({ item })}
                />
              </PulsoField>
            ) : null}
            {paso.maqueta === "mapa" ? (
              <PulsoField label="Forma del mapa" group>
                <GlidingRadioGroup
                  value={paso.mapa_modo ?? "coropleta"}
                  options={[["coropleta", "Áreas"], ["burbujas", "Burbujas"]] as const}
                  getOptionValue={(o) => o[0]}
                  onValueChange={(v) => editar({ mapa_modo: v === "coropleta" ? null : v })}
                  className="tablero-insp-segmentado is-ancho"
                  aria-label="Forma del mapa"
                >
                  {(o) => <span>{o[1]}</span>}
                </GlidingRadioGroup>
              </PulsoField>
            ) : null}
            {paso.maqueta === "comparacion" ? (
              <PulsoField label="Comparar" group>
                <GlidingRadioGroup
                  value={paso.comparar ?? "filtros"}
                  options={[["filtros", "Dos filtros"], ["graficos", "Dos bloques"]] as const}
                  getOptionValue={(o) => o[0]}
                  onValueChange={(comparar) => fuente({ comparar, filtro_a: [], filtro_b: [], foco_b: comparar === "graficos" ? paso.foco_b : null })}
                  className="tablero-insp-segmentado is-ancho"
                  aria-label="Comparación de la lámina"
                >
                  {(o) => <span>{o[1]}</span>}
                </GlidingRadioGroup>
              </PulsoField>
            ) : null}
            {comparaFiltros ? (
              <PulsoFieldRow geometryGroup="tablero/recorridos-lados" className="tablero-rec-lados">
                <PulsoField label="Izquierda">
                  <PulsoSelect size="sm" value={valorDeFiltro(paso.filtro_a)} options={filtros} onValueChange={(v) => editar({ filtro_a: filtroDeValor(v) })} />
                </PulsoField>
                <PulsoField label="Derecha">
                  <PulsoSelect size="sm" value={valorDeFiltro(paso.filtro_b)} options={filtros} onValueChange={(v) => editar({ filtro_b: filtroDeValor(v) })} />
                </PulsoField>
              </PulsoFieldRow>
            ) : null}
            {paso.maqueta === "comparacion" && paso.comparar === "graficos" ? (
              <PulsoField label="Segundo bloque">
                <PulsoSelect
                  size="sm"
                  value={paso.foco_b && buscarBloque(t, paso.foco_b) ? paso.foco_b : undefined}
                  placeholder="Elige un bloque"
                  options={opcionesDeBloque.filter((o) => o.value !== paso.foco)}
                  onValueChange={(foco_b) => editar({ foco_b, pagina: buscarBloque(t, paso.foco)?.pagina.id ?? paso.pagina })}
                />
              </PulsoField>
            ) : null}
            {entrada.conFiltro && !comparaFiltros ? (
              <PulsoField label="Filtro">
                <PulsoSelect
                  size="sm"
                  value={valorDeFiltro(paso.filtro)}
                  options={filtros}
                  disabled={filtros.length < 2}
                  onValueChange={(v) => editar({ filtro: filtroDeValor(v) })}
                />
              </PulsoField>
            ) : null}
            {paso.maqueta === "imagen" ? (
              <>
                <PulsoField label="Imagen">
                  <PulsoSelect
                    size="sm"
                    value={paso.imagen ?? undefined}
                    placeholder={t.identidad.logos.length ? "Elige una imagen" : "El tablero no tiene imágenes"}
                    disabled={!t.identidad.logos.length}
                    options={t.identidad.logos.map((l, i) => ({ value: l.id, label: l.alt.trim() || `Imagen ${i + 1}` }))}
                    onValueChange={(imagen) => editar({ imagen })}
                  />
                </PulsoField>
                <CampoDeTexto key={`alt-${paso.id}`} rotulo="Descripción de la imagen" valor={paso.imagen_alt} alCambiar={(imagen_alt) => editar({ imagen_alt })} />
              </>
            ) : null}
          </SeccionDelInspector>
        ) : null}

        <SeccionDelInspector titulo="Movimiento" resumen={NOMBRES_DE_TRANSICION[paso.transicion ?? "transformar"]}>
          <PulsoField label="Transición" group>
            <GlidingRadioGroup
              value={paso.transicion ?? "transformar"}
              options={TRANSICIONES}
              getOptionValue={(o: Transicion) => o}
              onValueChange={(transicion) => editar({ transicion })}
              className="tablero-insp-segmentado is-ancho"
              aria-label="Transición al llegar a esta lámina"
            >
              {(o) => <span>{NOMBRES_DE_TRANSICION[o]}</span>}
            </GlidingRadioGroup>
          </PulsoField>
          <PulsoSwitch
            label="Construir por partes"
            description="Al presentar, el titular, el gráfico y el texto entran uno por uno."
            checked={paso.construir === true}
            onCheckedChange={(construir) => editar({ construir })}
          />
          <PulsoField label="Duración en la reproducción automática">
            <span className="tablero-rec-duracion">
              <PulsoInput
                key={`d-${paso.id}-${paso.duracion ?? ""}`}
                size="sm"
                numeric
                inputMode="numeric"
                defaultValue={paso.duracion === null ? "" : String(paso.duracion)}
                placeholder={String(DURACION_DE_PARTIDA)}
                onBlur={(e) => editar({ duracion: duracionDe(e.currentTarget.value) })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") editar({ duracion: duracionDe(e.currentTarget.value) });
                }}
              />
              <small>segundos</small>
            </span>
          </PulsoField>
          {conMarcas ? (
            <PulsoField label="Énfasis">
              <PulsoSelect
                size="sm"
                value={paso.enfasis && anclas.a.some((o) => o.codigo === paso.enfasis) ? paso.enfasis : NINGUNO}
                options={opcionesDeEnfasis}
                disabled={!anclas.a.length && !paso.enfasis}
                onValueChange={(v) => editar({ enfasis: v === NINGUNO ? null : v })}
              />
            </PulsoField>
          ) : null}
        </SeccionDelInspector>

        <SeccionDelInspector titulo="Nota del expositor">
          <CampoLargo
            key={`n-${paso.id}`}
            rotulo="Nota"
            valor={paso.nota}
            filas={4}
            filasMaximas={10}
            largoMaximo={4000}
            ayuda="No se dibuja en la lámina ni viaja al tablero publicado."
            alCambiar={(nota) => editar({ nota })}
          />
        </SeccionDelInspector>
      </div>
    </aside>
  );
}
