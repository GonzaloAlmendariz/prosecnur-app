/**
 * Sección "Cifras" del grupo Formato (etapa E3; prototipo,
 * `22-v14-maq-inspector-formato`): decimales, orden, cuántas opciones se
 * muestran, etiquetas de valor y línea de referencia. Escribe en
 * `aspecto.formato` con `modelo/formatoBloque.ts`; nada de esto cambia una
 * cifra, solo cómo se presenta.
 *
 * Cada control aparece solo donde tiene efecto: el orden y las etiquetas en
 * las barras; la referencia donde hay una barra que la puede marcar. El orden
 * se elige con un dibujo por opción (`formato/OrdenConDibujos`). Cada parte se
 * restablece desde su cabecera.
 */

import { PulsoField, PulsoFieldRow } from "../../../../../components/PulsoField";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { conFormato, leerFormato, type EtiquetaDeValor, type FormatoDeBloque, type OrdenDeFilas } from "../../modelo/formatoBloque";
import type { Bloque } from "../../modelo/tipos";
import { conCifraPrincipal, conCifraPrincipalActiva, TIPOS_CON_CIFRA_PRINCIPAL } from "../../modelo/estiloDeBloque";
import { useTableroStore } from "../../estado/useTableroStore";
import { Segmentado } from "../controles/Segmentado";
import { parcharBloque, ponerAspecto } from "./accionesInspector";
import { CampoDeNumero } from "./CampoDeNumero";
import { CampoDeTexto } from "./CampoDeTexto";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { conFormatoDeCifras, sinFormatoDeCifras } from "./formato/modeloFormato";
import { OrdenConDibujos } from "./formato/OrdenConDibujos";
import { Restablecer } from "./formato/Restablecer";
import { ChartColumn, Hash } from "../../../../../vendor/lucide-react";
import { FormatoDeOrden } from "./FormatoDeOrden";

const DECIMALES = [
  [0, "0"],
  [1, "1"],
  [2, "2"],
] as const;
const ETIQUETAS: readonly [EtiquetaDeValor, string][] = [
  ["porcentaje", "Porcentaje"],
  ["ambos", "Casos y porcentaje"],
  ["casos", "Casos"],
  ["ninguna", "Sin etiqueta"],
];
/** Etiquetas que nombran casos: solo se ofrecen si el documento manda los casos de cada opción (`mostrar_casos`, sección 11). */
const CON_CASOS: ReadonlySet<EtiquetaDeValor> = new Set<EtiquetaDeValor>(["ambos", "casos"]);

/** Etiquetas de valor que se ofrecen; sin `mostrar_casos`, una etiqueta de casos guardada se lee como porcentaje. */
export function etiquetasOfrecidas(mostrarCasos: boolean, actual: EtiquetaDeValor): { opciones: [EtiquetaDeValor, string][]; valor: EtiquetaDeValor } {
  const opciones = ETIQUETAS.filter(([v]) => mostrarCasos || !CON_CASOS.has(v)).map(([v, l]): [EtiquetaDeValor, string] => [v, l]);
  return { opciones, valor: mostrarCasos || !CON_CASOS.has(actual) ? actual : "porcentaje" };
}

const PRIMERAS = [3, 5, 8, 10, 15];
const TODAS = "todas";

/** Nombres de los ajustes de cada sección, para "Buscar ajuste". */
export const AJUSTES_DE_CIFRAS = ["Cifras", "Decimales", "Orden", "Cuestionario", "Mayor a menor", "Menor a mayor", "Alfabético", "Opciones que se muestran", "Etiquetas de valor", "Línea de referencia", "Meta", "Cifra principal"] as const;
export const AJUSTES_DE_BARRAS = ["Barras", "Forma", "Apiladas al 100 %", "Agrupadas"] as const;

/** Tipos con barras: orden, primeras, etiquetas y referencia tienen efecto. */
export const CON_BARRAS = new Set(["barras", "multiple", "ranking"]);
/** Tipos con decimales que se ven. */
export const CON_DECIMALES = new Set(["cifra", "fila_cifras", "hallazgo", "barras", "multiple", "ranking", "dona", "tabla"]);

/** ¿La cifra del bloque es un promedio? Sus umbrales y su referencia van en la unidad de la escala, no en %. */
export function esDePromedio(b: Bloque): boolean {
  return b.consulta?.medida === "promedio" || b.consulta?.medida === "media";
}

/**
 * Escribe un parche del formato en el bloque. `orden` es el de partida de su pregunta (`ordenDePartida`): elegir el
 * del cuestionario en una que de partida va de mayor a menor se guarda.
 */
export function ponerFormato(b: Bloque, parche: Partial<FormatoDeBloque>, orden: OrdenDeFilas = "cuestionario") {
  parcharBloque(b.id, { aspecto: conFormato(b.aspecto, parche, orden) });
}

const MODOS_DE_CRUCE = [
  ["apiladas", "Apiladas al 100 %"],
  ["agrupadas", "Agrupadas"],
] as const;

export function Formato({ bloque, orden = "cuestionario" }: { bloque: Bloque; orden?: OrdenDeFilas }) {
  const mostrarCasos = useTableroStore((s) => s.documento?.mostrar_casos === true);
  const f = leerFormato(bloque.aspecto, orden);
  // Una pregunta de ordenamiento lee sus lugares, no barras de mayor a menor: su sección es la del ranking.
  if (bloque.consulta?.medida === "orden") return <FormatoDeOrden bloque={bloque} />;
  const etiquetas = etiquetasOfrecidas(mostrarCasos, f.etiquetas);
  if (bloque.tipo === "cruce") {
    const modo = bloque.aspecto.modo_cruce === "agrupadas" ? "agrupadas" : "apiladas";
    return (
      <SeccionDelInspector icono={ChartColumn} titulo="Barras" resumen={modo === "agrupadas" ? "Agrupadas" : "Apiladas al 100 %"}>
        <PulsoField label="Forma" group>
          <Segmentado valor={modo} opciones={MODOS_DE_CRUCE} alCambiar={(m) => ponerAspecto(bloque, "modo_cruce", m === "apiladas" ? null : m)} etiqueta="Forma de las barras" />
        </PulsoField>
      </SeccionDelInspector>
    );
  }
  const barras = CON_BARRAS.has(bloque.tipo);
  const conReferencia = barras || (bloque.tipo === "cifra" && !esDePromedio(bloque));
  if (!CON_DECIMALES.has(bloque.tipo) && !barras) return null;
  const resumen = `${f.decimales} ${f.decimales === 1 ? "decimal" : "decimales"}`;
  return (
    <SeccionDelInspector icono={Hash} titulo="Cifras" resumen={resumen} acciones={<Restablecer parte="Cifras" activo={conFormatoDeCifras(bloque.aspecto, orden)} alRestablecer={() => parcharBloque(bloque.id, { aspecto: sinFormatoDeCifras(bloque.aspecto, orden) })} />}>
      {TIPOS_CON_CIFRA_PRINCIPAL.has(bloque.tipo) ? (
        <PulsoSwitch
          size="sm"
          label="Cifra principal"
          checked={conCifraPrincipalActiva(bloque)}
          onCheckedChange={(si) => parcharBloque(bloque.id, { aspecto: conCifraPrincipal(bloque.aspecto, si) })}
        />
      ) : null}
      <PulsoField label="Decimales" group>
        <Segmentado valor={f.decimales} opciones={DECIMALES} alCambiar={(d) => ponerFormato(bloque, { decimales: d }, orden)} etiqueta="Decimales" />
      </PulsoField>
      {bloque.tipo === "cifra" && (esDePromedio(bloque) || bloque.consulta?.medida === "conteo") ? (
        // Un porcentaje ya lleva "%"; un conteo o un promedio, la unidad que se escriba aquí, más chica al lado de la cifra.
        <CampoDeTexto
          rotulo="Unidad"
          valor={typeof bloque.aspecto.unidad === "string" ? bloque.aspecto.unidad : ""}
          partida={esDePromedio(bloque) ? "años" : "encuestas"}
          alCambiar={(t) => ponerAspecto(bloque, "unidad", t)}
        />
      ) : null}
      {barras && bloque.tipo !== "ranking" ? <OrdenConDibujos valor={f.orden} alCambiar={(o) => ponerFormato(bloque, { orden: o }, orden)} /> : null}
      {barras ? (
        <PulsoField label="Opciones que se muestran">
          <PulsoSelect
            size="sm"
            value={f.primeras === null ? (bloque.tipo === "ranking" ? "5" : TODAS) : String(f.primeras)}
            options={[
              ...(bloque.tipo === "ranking" ? [] : [{ value: TODAS, label: "Todas" }]),
              ...PRIMERAS.map((n) => ({ value: String(n), label: `Las primeras ${n}` })),
            ]}
            onValueChange={(v) => ponerFormato(bloque, { primeras: v === TODAS ? null : Number(v) }, orden)}
          />
        </PulsoField>
      ) : null}
      {barras ? (
        <PulsoField label="Etiquetas de valor">
          <PulsoSelect
            size="sm"
            value={etiquetas.valor}
            options={etiquetas.opciones.map(([value, label]) => ({ value, label }))}
            onValueChange={(v) => ponerFormato(bloque, { etiquetas: v as EtiquetaDeValor }, orden)}
          />
        </PulsoField>
      ) : null}
      {conReferencia ? (
        <>
          <PulsoSwitch
            size="sm"
            label="Línea de referencia"
            checked={f.referencia !== null}
            onCheckedChange={(si) => ponerFormato(bloque, { referencia: si ? { valor: 0.5, rotulo: "" } : null }, orden)}
          />
          {f.referencia ? (
            <PulsoFieldRow geometryGroup={`tablero/inspector/referencia/${bloque.id}`}>
              <CampoDeNumero
                rotulo="Valor"
                unidad="%"
                valor={f.referencia.valor * 100}
                alCambiar={(v) => ponerFormato(bloque, { referencia: { valor: Math.max(0, Math.min(100, v ?? 50)) / 100, rotulo: f.referencia?.rotulo ?? "" } }, orden)}
              />
              <CampoDeTexto
                rotulo="Nombre"
                valor={f.referencia.rotulo}
                partida="la meta"
                alCambiar={(t) => ponerFormato(bloque, { referencia: { valor: f.referencia?.valor ?? 0.5, rotulo: t.trim() } }, orden)}
              />
            </PulsoFieldRow>
          ) : null}
        </>
      ) : null}
    </SeccionDelInspector>
  );
}
