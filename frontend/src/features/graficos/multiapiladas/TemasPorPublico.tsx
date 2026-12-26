// Los temas entre públicos. En la multiapilada cada público es una barra: van en lista, bajo su enunciado. En el radar, la
// brecha y la serie cada público es una línea o un punto de todos los temas: van en tabla, una columna por público.

// P20: la matriz de equivalencias sugiere la pregunta de cada público vacío y la lámina decide (enmienda al ADR 0103).
// ADR 0104: sólo sugiere lo que la persona declaró; no hay sugerencia «parecida».

import { useState, type ReactNode } from "react";
import { Link2, Plus } from "../../../vendor/lucide-react";
import VariablePicker from "../VariablePicker";
import type { VarWithSource } from "../useVariables";
import { parseVarRef } from "../useVariables";
import { buscar, conRef, nombrePublico, refDePublico, otraEscala, type TemaPublicos } from "./temasPublicos";
import { cabeOtroTema, MAX_BARRAS_MULTIAPILADAS, MOTIVO_TOPE } from "./topeBarras";
import { aplicablesEnLote, SIN_MATRIZ, sugerenciasDeTema, type FuentesMatriz, type SugerenciaPublico } from "./sugerenciasMatriz";
import { formatoConteo } from "../../../lib/formatoNumero";
import { textoPlano } from "../textoPlano";
import { PulsoButton } from "../../../components/PulsoButton";
import { claveDePar } from "../laminas/editorGrafico/clavesDeBarra";
import { useBarrasDibujadas } from "../laminas/editorGrafico/graficoEnEdicion";
import { CeldaDeBarra, mismoTexto } from "../laminas/editorGrafico/CeldaDeBarra";
import { AgregarPublico, BarraDePublico, EnunciadoConBarras, FilaDeBarra, ListaDeBarras } from "../laminas/editorGrafico/ListaDeBarras";
import { AccionesDeFila, CeldaVacia, ContenidoDePregunta, TablaVariables, type FilaVariables } from "../laminas/editorGrafico/TablaVariables";
import { describeScale } from "../multiApiladasScale";
import { esTituloDeFabrica } from "./modeloBloques";

export { conRef, nombrePublico, otraEscala, refDePublico, type TemaPublicos };

type Props = {
  temas: readonly TemaPublicos[];
  publicos: readonly string[];
  variables: readonly VarWithSource[];
  onChange: (next: TemaPublicos[]) => void;
  nuevoTema: (n: number) => TemaPublicos;
  /** Lo que la matriz de equivalencias sabe; sin matriz no se sugiere nada. */
  matriz?: FuentesMatriz;
  /** Tipos de pregunta que ofrece el selector (radar, brecha y serie sólo aceptan opción única). */
  filtroTipo?: (tipo: string) => boolean;
  /** Barras que todavía caben en la multiapilada (topeBarras.ts); sin él no hay tope. */
  cupo?: number;
  /** Lo que queda si se agrega otra premisa (con dos o más vuelve el tope de seis). Sin él, `cupo`. */
  cupoOtroTema?: number;
  /** Barras que admite la lámina, para el aviso del público sin lugar. */
  tope?: number;
  /** Lo que va al lado de «Agregar tema» (el conteo de barras). */
  pie?: ReactNode;
  /** Cómo se llama cada fila: "enunciado" en la multiapilada y "tema" donde es el vértice o la línea del gráfico. */
  unidad?: "enunciado" | "tema";
  /** El bloque del gráfico al que pertenecen: une cada fila con su barra en la lámina. */
  bloque?: number;
  /** Cómo ordena la lámina los temas, si no es en el orden de la tabla. */
  ordenLamina?: string | null;
  /** Lo que va entre el tema `i` y el siguiente (D4: el separador del dumbbell). */
  entreTemas?: (i: number) => ReactNode;
};

function ChipSugerencia({ s, publico, variables, onAplicar }: { s: SugerenciaPublico; publico: string; variables: readonly VarWithSource[]; onAplicar: () => void }) {
  const v = buscar(variables, s.ref);
  const codigo = v?.name ?? s.ref;
  const etiqueta = v?.label || s.etiquetaEstandar;
  const prefijo = "Equivalente según la matriz";
  const nombre = `${prefijo} para ${nombrePublico(publico)}: ${codigo}${etiqueta ? ` (${etiqueta})` : ""}${s.otraEscala ? " (otra escala)" : ""}. Usarla`;
  return (
    <button type="button" className={`pulso-mapi-sugerencia${s.otraEscala ? " is-otra-escala" : ""}`}
            aria-label={nombre} title={nombre} onClick={onAplicar}>
      <Link2 size={12} aria-hidden="true" />
      <span className="pulso-mapi-sugerencia-texto">
        {prefijo}: <code>{codigo}</code>{etiqueta ? ` (${etiqueta})` : ""}
      </span>
      {s.otraEscala && <span className="pulso-mapi-sugerencia-escala">otra escala</span>}
    </button>
  );
}

/** El título propio del tema; el que se pone solo ("Tema 1", "tema_1") cuenta como vacío. */
const tituloPropio = (t: TemaPublicos, i: number): string => (esTituloDeFabrica(t.title, i) || /^tema_\d+$/.test(t.title) ? "" : t.title);

export function TemasPorPublico({ temas, publicos, variables, onChange, nuevoTema, matriz = SIN_MATRIZ, filtroTipo, cupo = Infinity, cupoOtroTema = cupo, tope = MAX_BARRAS_MULTIAPILADAS, pie, entreTemas, unidad = "tema", bloque = 0, ordenLamina }: Props) {
  const barras = useBarrasDibujadas();
  const lista = temas.length ? temas : [nuevoTema(1)];
  const enLista = unidad === "enunciado";
  const Unidad = enLista ? "Enunciado" : "Tema";
  // La tabla abre con las columnas que se usan; un público sin preguntas se suma con "Agregar público".
  const [sumados, setSumados] = useState<readonly string[]>([]);
  const usados = publicos.filter((p) => sumados.includes(p) || lista.some((t) => refDePublico(t, p)));
  const columnas = usados.length > 1 ? usados : publicos;
  const sinColumna = publicos.filter((p) => !columnas.includes(p));
  const mover = (i: number, d: -1 | 1) => {
    const j = i + d; if (j < 0 || j >= lista.length) return;
    const next = [...lista]; [next[i], next[j]] = [next[j], next[i]]; onChange(next);
  };
  const otroTema = cabeOtroTema(lista, publicos.length, cupoOtroTema);

  const partes = lista.map((tema, i) => {
    const sugerencias = sugerenciasDeTema(tema, publicos, variables, matriz);
    const lote = aplicablesEnLote(sugerencias);
    const loteCabe = lote.length <= cupo;
    const titulo = tituloPropio(tema, i);
    const nombre = titulo.trim() || `${enLista ? "el enunciado" : "el tema"} ${i + 1}`;
    const reemplazar = (t: TemaPublicos) => onChange(lista.map((x, j) => (j === i ? t : x)));
    const aplicar = (aplicadas: readonly SugerenciaPublico[]) => {
      const actualizado = aplicadas.reduce((t, s) => conRef(t, publicos, parseVarRef(s.ref).source ?? "", s.ref), tema);
      // Sin nombre todavía, el tema toma la etiqueta estándar de la matriz: es el nombre que el analista ya escribió allí.
      reemplazar({ ...actualizado, title: titulo.trim() || aplicadas.find((s) => s.etiquetaEstandar)?.etiquetaEstandar || tema.title });
    };
    const elegir = (p: string, r: string | null) => {
      const actualizado = conRef(tema, publicos, p, r);
      // Sin nombre todavía, el tema toma la etiqueta de su primera pregunta: es el nombre que el analista escribiría.
      reemplazar({ ...actualizado, title: titulo.trim() || (r ? textoPlano(buscar(variables, r)?.label ?? "") : "") || tema.title });
    };
    // Un enunciado largo se lee entero: el campo crece con su texto (multiapiladas.css, field-sizing).
    const campo = (
      <textarea className="pulso-f6-input pulso-mapi-tema-nombre" rows={1} aria-label={`${Unidad} ${i + 1}`} value={titulo} placeholder={`Texto del ${unidad}`}
        onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
        onChange={(e) => reemplazar({ ...tema, title: e.target.value.replace(/\n/g, " ") })} />
    );
    const completar = lote.length > 0 && (
      <PulsoButton variant="secondary" size="sm" className="pulso-mapi-completar" onClick={() => aplicar(lote)}
        disabled={!loteCabe} title={loteCabe ? undefined : MOTIVO_TOPE}
        aria-label={`Completar con la matriz ${lote.length === 1 ? "el público vacío" : `los ${formatoConteo(lote.length)} públicos vacíos`} de ${titulo.trim() || `este ${unidad}`}`}>
        <Link2 aria-hidden="true" /> Completar con la matriz
      </PulsoButton>
    );
    const sugerida = (p: string) => sugerencias[p] && <ChipSugerencia s={sugerencias[p]} publico={p} variables={variables} onAplicar={() => aplicar([sugerencias[p]])} />;
    const acciones = <AccionesDeFila nombre={nombre} i={i} total={lista.length} onMover={ordenLamina ? undefined : (d) => mover(i, d)} onQuitar={() => onChange(lista.filter((_, j) => j !== i))} />;
    const seleccion = (p: string, ref: string, celda: ReactNode) => (
      <VariablePicker value={ref || null} allowEmpty ocultarBase fuenteInicial={p} filter={filtroTipo}
        etiquetaCelda={`${nombrePublico(p)}, ${nombre}: ${ref ? parseVarRef(ref).name : "elegir pregunta"}`}
        celda={celda} onChange={(r) => elegir(p, r)} />
    );
    return { tema, titulo, campo, completar, sugerida, acciones, seleccion, elegir, nombre };
  });

  const agregar = (
    <PulsoButton variant="secondary" size="sm" className="pulso-mapi-agregar" disabled={!otroTema} title={otroTema ? undefined : MOTIVO_TOPE}
      onClick={() => onChange([...lista, nuevoTema(lista.length + 1)])}>
      <Plus aria-hidden="true" /> Agregar {unidad}
    </PulsoButton>
  );
  const sinLugar = `${tope} de ${tope} barras: quita una para agregar otra.`;

  if (enLista) {
    return (
      <ListaDeBarras etiqueta="Enunciados y públicos" ordenLamina={ordenLamina} pie={<>{agregar}{pie}</>}>
        {partes.map(({ tema, campo, completar, sugerida, acciones, seleccion, elegir, nombre }, i) => {
          const conPregunta = publicos.filter((p) => refDePublico(tema, p));
          // El enunciado de cada pregunta se lee en su fila solo si cambia de un público a otro.
          const textos = conPregunta.map((p) => textoPlano(buscar(variables, refDePublico(tema, p))?.label ?? ""));
          const conTexto = textos.some((t) => t && !mismoTexto(t, textos[0]));
          const vacios = publicos.filter((p) => !refDePublico(tema, p));
          const sugeridos = cupo < 1 ? [] : vacios.filter((p) => sugerida(p));
          return (
            <EnunciadoConBarras key={tema.key || i} titulo={campo} acciones={acciones}
              pie={vacios.length > 0 && (cupo > 0 || !conPregunta.length) && (
                <>
                  {cupo < 1 ? !conPregunta.length && <span className="pulso-tv-nada">{sinLugar}</span> : (
                    <VariablePicker agrega value={null} filter={filtroTipo} soloBases={vacios} fuenteInicial={vacios[0]}
                      placeholder={conPregunta.length ? "Agregar público" : "Elegir pregunta"} etiquetaCelda={`Agregar un público a ${nombre}`}
                      onChange={(r) => { if (r) elegir(parseVarRef(r).source ?? vacios[0], r); }} />
                  )}
                  {completar}
                </>
              )}>
              {conPregunta.map((p) => {
                const ref = refDePublico(tema, p);
                const variable = buscar(variables, ref);
                const clave = claveDePar(bloque, tema.key, p);
                const distinta = otraEscala(variables, tema, ref);
                return (
                  <FilaDeBarra key={p} clave={clave} aviso={distinta || !variable}>
                    {seleccion(p, ref, <BarraDePublico publico={nombrePublico(p)} conTexto={conTexto} refPregunta={ref} variable={variable} barra={barras.get(clave)} nota={distinta && <span className="pulso-tv-nota">Otra escala: {describeScale(variable)}</span>} />)}
                  </FilaDeBarra>
                );
              })}
              {sugeridos.map((p) => <li key={p} className="pulso-lb-sugerida"><span className="pulso-lb-nombre">{nombrePublico(p)}</span>{sugerida(p)}</li>)}
            </EnunciadoConBarras>
          );
        })}
      </ListaDeBarras>
    );
  }

  const filas = partes.map(({ tema, campo, completar, sugerida, acciones, seleccion }, i): FilaVariables => ({
    id: tema.key || String(i),
    enunciado: <>{campo}{completar}</>,
    celdas: columnas.map((p) => {
      const ref = refDePublico(tema, p);
      const distinta = !!ref && otraEscala(variables, tema, ref);
      if (!ref && cupo < 1) return <span className="pulso-tv-nada" title={sinLugar}>Sin pregunta</span>;
      const clave = ref ? claveDePar(bloque, tema.key, p) : null;
      return (
        <CeldaDeBarra clave={clave} aviso={distinta}>
          {seleccion(p, ref, ref ? <ContenidoDePregunta refPregunta={ref} variable={buscar(variables, ref)} barra={clave ? barras.get(clave) : undefined} /> : <CeldaVacia />)}
          {!ref && sugerida(p)}
          {distinta && <span className="pulso-tv-nota">Otra escala</span>}
        </CeldaDeBarra>
      );
    }),
    acciones,
    debajo: entreTemas && i < lista.length - 1 ? entreTemas(i) : undefined,
  }));

  return (
    <TablaVariables ordenLamina={ordenLamina} etiqueta="Temas y públicos" cabecera={Unidad}
      columnas={columnas.map((p) => ({ id: p, titulo: nombrePublico(p) }))} filas={filas}
      pie={<>
        {agregar}
        <AgregarPublico publicos={sinColumna.map((p) => ({ id: p, nombre: nombrePublico(p) }))} onAgregar={(p) => setSumados([...sumados, p])} />
        {pie}
      </>} />
  );
}
