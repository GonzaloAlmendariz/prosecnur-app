import type { MonitoreoTerritorialDashboard } from "../../../../../../api/client";
import type { CasoDeUmpConGps } from "../../../../../../api/monitoreoCasosUmp";
import { celdaEnFrase, diaYMes, fmt, numeroDeUmp } from "../../rotulos";
import { claveDeDia, type FormularioDeUmp, type HistoriaDeUmp } from "../../avance/historiaUmpModel";
import { rotuloDeSexo } from "../../avance/fichaUmpModel";

/**
 * Historia de la UMP del recorrido: casillas (una por formulario que cuenta,
 * del color de su jornada, hasta la meta) y una fila por capítulo. Los
 * capítulos son los de `construirHistoriaDeUmp` (jornadas, anulaciones y
 * subsanaciones recibidas) más las subsanaciones que la UMP CEDE, que ese
 * modelo no cuenta y que restan de lo que cuenta hoy.
 */

export type TipoDeCapituloDelRecorrido = "jornada" | "anulacion" | "recibida" | "cedida";

export type CapituloDelRecorrido = {
  clave: string;
  numero: number;
  tipo: TipoDeCapituloDelRecorrido;
  dia: string;
  fecha: string;
  texto: string;
  /** "P571, Nombre" en una jornada; vacío en lo demás. */
  encuestador: string;
  formularios: FormularioDeUmp[];
  /** Lo que el capítulo suma o resta a lo que cuenta. */
  delta: number;
  /** Lo que cuenta al cerrar el capítulo. */
  acumulado: number;
  /** Índice de la jornada (su color); -1 si no es jornada. */
  tono: number;
  /** En la reproducción: ¿ya llegó alguno de sus formularios? Con el corte entero, siempre. */
  visto: boolean;
  /** Lo que cuenta al momento de la reproducción, contando sólo lo llegado de este capítulo. */
  actual: number;
};

export type CasillaDeHistoria = {
  id: string;
  numero: number | null;
  hora: string;
  /** "Hombre", "Mujer" o vacío sin dato; va en su propio renglón. */
  sexo: string;
  /** "54 años" o vacío sin dato; va en su propio renglón. */
  edad: string;
  /** Lo mismo en una frase para el nombre accesible: "hombre de 54 años". */
  perfil: string;
  observacion: boolean;
  tono: number;
};

/**
 * Sexo y edad del caso, cada uno en su renglón y, juntos, en una frase
 * ("hombre de 54 años"). Antes la casilla los unía con una coma ("Hombre, 54").
 */
export function perfilDelCaso(sexoCrudo: unknown, edadCruda: number | null): { sexo: string; edad: string; perfil: string } {
  const rotulo = sexoCrudo == null ? "Sin dato" : rotuloDeSexo(sexoCrudo);
  const sexo = rotulo === "Sin dato" ? "" : rotulo;
  const edad = edadCruda != null && Number.isFinite(edadCruda) ? `${fmt(edadCruda)} ${edadCruda === 1 ? "año" : "años"}` : "";
  const perfil = sexo && edad ? `${sexo.toLowerCase()} de ${edad}` : sexo ? sexo.toLowerCase() : edad ? `${edad}, sexo sin dato` : "";
  return { sexo, edad, perfil };
}

export type HistoriaDelRecorrido = {
  ump: string;
  meta: number;
  capitulos: CapituloDelRecorrido[];
  casillas: CasillaDeHistoria[];
  /** Una casilla punteada por subsanación: "+1" o "−1". Sólo con el corte entero. */
  subsanaciones: Array<{ clave: string; delta: number; texto: string }>;
  neto: number;
  frase: string;
  /** Las casillas cierran con lo que el corte dice que cuenta. */
  cuadra: boolean;
  cuentanHoy: number;
};

const ORDEN: Record<TipoDeCapituloDelRecorrido, number> = { jornada: 0, anulacion: 1, recibida: 2, cedida: 3 };

function enFrase(n: number, singular: string, plural: string): string {
  return `${fmt(n)} ${n === 1 ? singular : plural}`;
}

function texto(valor: unknown): string {
  return String(valor ?? "").trim();
}

/** Las subsanaciones activas que sacan casos de esta UMP hacia otra. */
export function subsanacionesCedidas(
  avance: MonitoreoTerritorialDashboard | null | undefined,
  ump: string,
  manzanas: ReadonlySet<string>,
): Array<{ dia: string; cantidad: number; texto: string }> {
  return (avance?.operational_adjustments?.applied ?? [])
    .filter((ajuste) => texto(ajuste.status || "active") === "active")
    .filter((ajuste) => manzanas.has(texto(ajuste.source_block_id)) || numeroDeUmp(ajuste.source_ump) === ump)
    .map((ajuste) => {
      const cantidad = Math.max(1, Math.round(Number(ajuste.count) || 1));
      const celda = [texto(ajuste.sex) ? celdaEnFrase(ajuste.sex) : "", texto(ajuste.age_group) ? celdaEnFrase(ajuste.age_group) : ""].filter(Boolean).join(" de ");
      return {
        dia: claveDeDia(ajuste.created_at),
        cantidad,
        texto: `Una subsanación lleva ${enFrase(cantidad, "caso", "casos")}${celda ? ` (${celda})` : ""} de esta UMP a la UMP ${numeroDeUmp(ajuste.target_ump)}.`,
      };
    })
    .filter((item) => item.dia);
}

const esAnulado = (formulario: FormularioDeUmp) => formulario.resultado === "anulado-efectiva" || formulario.resultado === "anulado-sin-consentimiento";
const cuentaHoy = (formulario: FormularioDeUmp) => formulario.contaba && !esAnulado(formulario);

export function construirHistoriaDelRecorrido({
  historia,
  cedidas,
  casos,
  llegados,
  momento,
}: {
  historia: HistoriaDeUmp;
  cedidas: ReadonlyArray<{ dia: string; cantidad: number; texto: string }>;
  /** Los casos con hora y celda, por id del formulario. */
  casos: ReadonlyMap<string, CasoDeUmpConGps>;
  /** Los ids llegados en la reproducción; `null` es el corte entero. */
  llegados: ReadonlySet<string> | null;
  /** "14/06, 16:58": el momento de la reproducción, para la frase. */
  momento: string;
}): HistoriaDelRecorrido {
  type Evento = Omit<CapituloDelRecorrido, "numero" | "acumulado" | "tono" | "visto" | "actual">;
  const eventos: Evento[] = historia.capitulos.map((capitulo, indice) => ({
    clave: `${capitulo.tipo}:${capitulo.numero}`,
    tipo: capitulo.tipo === "subsanacion" ? "recibida" : capitulo.tipo,
    dia: capitulo.dia,
    fecha: capitulo.fecha,
    texto: capitulo.texto,
    encuestador: capitulo.tipo === "jornada" ? capitulo.formularios[0]?.aplicador ?? "" : "",
    formularios: [...capitulo.formularios].sort((a, b) => (casos.get(a.id)?.orden ?? 0) - (casos.get(b.id)?.orden ?? 0)),
    delta: capitulo.cuentan - (indice ? historia.capitulos[indice - 1].cuentan : 0),
  }));
  cedidas.forEach((cedida, indice) => eventos.push({
    clave: `cedida:${indice}`,
    tipo: "cedida",
    dia: cedida.dia,
    fecha: diaYMes(cedida.dia),
    texto: cedida.texto,
    encuestador: "",
    formularios: [],
    delta: -cedida.cantidad,
  }));
  eventos.sort((a, b) => a.dia.localeCompare(b.dia) || ORDEN[a.tipo] - ORDEN[b.tipo]);

  const llego = (id: string) => llegados == null || llegados.has(id);
  let acumulado = 0;
  let jornadas = 0;
  let previoVisto = 0;
  const capitulos: CapituloDelRecorrido[] = eventos.map((evento, indice) => {
    acumulado += evento.delta;
    const tono = evento.tipo === "jornada" ? jornadas++ : -1;
    const visto = llegados == null || (evento.tipo === "jornada" && evento.formularios.some((formulario) => llego(formulario.id)));
    const actual = llegados == null
      ? acumulado
      : previoVisto + evento.formularios.filter((formulario) => llego(formulario.id) && formulario.contaba).length;
    if (evento.tipo === "jornada") previoVisto = actual;
    return { ...evento, numero: indice + 1, acumulado, tono, visto, actual };
  });

  const casillas: CasillaDeHistoria[] = capitulos
    .filter((capitulo) => capitulo.tipo === "jornada")
    .flatMap((capitulo) => capitulo.formularios.filter((formulario) => cuentaHoy(formulario) && llego(formulario.id)).map((formulario) => {
      const caso = casos.get(formulario.id);
      return {
        id: formulario.id,
        numero: caso?.orden ?? null,
        hora: caso?.hora24 || caso?.hora || "",
        ...perfilDelCaso(caso?.sexo, caso?.edad ?? null),
        observacion: formulario.resultado === "observacion",
        tono: capitulo.tono,
      };
    }));

  const subsanaciones = llegados == null
    ? capitulos.filter((capitulo) => capitulo.tipo === "recibida" || capitulo.tipo === "cedida").map((capitulo) => ({ clave: capitulo.clave, delta: capitulo.delta, texto: capitulo.texto }))
    : [];
  const neto = casillas.length + subsanaciones.reduce((suma, item) => suma + item.delta, 0);
  const meta = historia.meta;
  let frase: string;
  if (llegados != null) {
    frase = `Al ${momento || "inicio"}: ${enFrase(casillas.length, "cuenta", "cuentan")} de ${fmt(meta)}.`;
  } else {
    const ajustes = subsanaciones.map((item) => (item.delta < 0
      ? `, menos ${enFrase(-item.delta, "cedido", "cedidos")} por subsanación`
      : `, más ${enFrase(item.delta, "recibido", "recibidos")} por subsanación`)).join("");
    const cierre = neto >= meta
      ? `La meta de ${fmt(meta)} está cumplida${neto > meta ? ` y ${neto - meta === 1 ? "sobra" : "sobran"} ${fmt(neto - meta)}` : ""}.`
      : `${meta - neto === 1 ? "Falta" : "Faltan"} ${fmt(meta - neto)} para la meta de ${fmt(meta)}.`;
    frase = `${enFrase(neto, "cuenta", "cuentan")}: ${enFrase(casillas.length, "formulario que cuenta", "formularios que cuentan")}${ajustes}. ${cierre}`;
  }
  return {
    ump: historia.ump,
    meta,
    capitulos,
    casillas,
    subsanaciones,
    neto,
    frase,
    cuadra: llegados != null || neto === historia.cuentanHoy,
    cuentanHoy: historia.cuentanHoy,
  };
}
