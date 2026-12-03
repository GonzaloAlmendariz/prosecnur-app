import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * **Un estado que el frontend compara y el motor no publica nunca casa.**
 *
 * Es la clase más cara del repo, medida: en cursos-horario, el plan guardaba
 * «SIN CONTACTAR» y el motor comparaba `sin_contactar`, y eso rechazó 1.213 de
 * 1.218 reservas sin un solo rojo —todas las fixtures se escribían ya
 * normalizadas, así que ninguna lo veía—. Un `===` contra un estado inventado
 * no falla: devuelve `false` para siempre, y el panel publica su vacío bien
 * redactado.
 *
 * Territorial estaba a CERO contratos cuando se escribió esto. El barrido que
 * lo originó salió limpio: los 57 estados que compara están atados. Este guard
 * existe para que siga siéndolo, y para obligar a que el vocabulario que el
 * frontend se inventa **se declare como tal** en vez de quedar indistinguible
 * de uno que debería venir del motor.
 */

const territorialDir = path.dirname(fileURLToPath(import.meta.url));
const rDir = path.resolve(territorialDir, "../../../../../../api/R");

/**
 * Vocabulario que este perfil DERIVA por su cuenta y que por diseño no existe
 * en el motor. Cada entrada dice de dónde sale; una que no se pueda explicar
 * así no pertenece a esta lista, pertenece al motor.
 */
const VOCABULARIO_PROPIO: Record<string, string> = {
  // `geoDisposition()` los calcula desde `geo_estado` y las coordenadas.
  en_zona: "derivado en geoDisposition() desde el cruce espacial",
  en_distrito: "derivado en geoDisposition() desde el cruce espacial",
  fuera_distrito: "derivado en geoDisposition() desde ubigeo de ruta vs espacial",
  // Union type de SECCIONES de la vista, traducido desde geoDisposition.
  outside_frame: "TerritorialGeoDistrictSectionKind: tipo de sección, no estado del caso",
  without_cross: "TerritorialGeoDistrictSectionKind: tipo de sección, no estado del caso",
  without_gps: "TerritorialGeoDistrictSectionKind: tipo de sección, no estado del caso",
  // Derivados de booleanos que sí publica el motor.
  con_registro: "derivado de row.has_report",
  sin_conciliacion: "derivado de row.is_unreconciled",
  // Procedencia de la cifra dentro del propio componente.
  operational_quota: "etiqueta de procedencia del stack de avance",
};

/**
 * Palabras del vocabulario propio que también aparecen en api/R con OTRO sentido. El barrido busca la palabra, no el
 * literal, así que un homónimo hace creer que el motor ya publica el estado. Cada entrada dice dónde está y qué es;
 * el último test exige que el homónimo siga ahí, para que la excepción no sobreviva a su causa.
 */
const HOMONIMOS_EN_EL_MOTOR: Record<string, { archivo: string; patron: RegExp; razon: string }> = {
  // ea4473e15 (hojas-ruta, ADR 0131 §1c): `hojas_ruta_regla_no_respuesta(sin_salto, en_distrito)`. Es un argumento
  // booleano de la regla de no respuesta de la hoja del día, no un estado del caso: territorial lo sigue derivando en
  // geoDisposition() y el motor de monitoreo no lo publica.
  en_distrito: {
    archivo: "hojas_ruta_tamano_extras.R",
    patron: /hojas_ruta_regla_no_respuesta <- function\([^)]*\ben_distrito\b/,
    razon: "argumento de hojas_ruta_regla_no_respuesta(), no un estado del caso",
  },
  // 40de6c43d (gráficos, mapa de distribución por zona): `en_zona` es un vector lógico local de .mapa_dist_ventana()
  // que marca los distritos con zona asignada para encuadrar el mapa. No es un estado del caso: el motor de monitoreo
  // no lo publica y territorial lo sigue derivando en geoDisposition().
  en_zona: {
    archivo: "graficos_mapa_distribucion_dibujo.R",
    patron: /\.mapa_dist_ventana <- function[\s\S]*?\ben_zona <- if \("zona" %in% names\(a\)\)/,
    razon: "vector lógico local de .mapa_dist_ventana(), no un estado del caso",
  },
};

/** Literales snake_case comparados: la forma de un estado, no de una clase CSS. */
const COMPARADO = /(?:===|!==|\.includes\(|\bcase\s+)\s*"([a-z][a-z0-9]*(?:_[a-z0-9]+)+)"/g;

function archivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return archivos(completo);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [completo] : [];
  });
}

const fuenteDelMotor = () =>
  readdirSync(rDir)
    .filter((f) => f.endsWith(".R"))
    .map((f) => readFileSync(path.join(rDir, f), "utf8"))
    .join("\n");

function estadosComparados() {
  const usos = new Map<string, Set<string>>();
  for (const archivo of archivos(territorialDir)) {
    const fuente = readFileSync(archivo, "utf8");
    for (const [, estado] of fuente.matchAll(COMPARADO)) {
      if (!usos.has(estado)) usos.set(estado, new Set());
      usos.get(estado)!.add(path.relative(territorialDir, archivo));
    }
  }
  return usos;
}

describe("los estados que territorial compara existen donde dice", () => {
  const motor = fuenteDelMotor();
  const usos = estadosComparados();

  test("el barrido encuentra algo: si deja de ver estados, delata su propia avería", () => {
    // Sin esto, un regex roto daría «cero huérfanos» y pasaría por verde.
    expect(usos.size).toBeGreaterThan(40);
  });

  test("el motor se lee de verdad y no viene vacío", () => {
    // `sin_cruce` y `sin_gps` SÍ los publica R; si no aparecen, el que falla es
    // el lector, no el producto.
    expect(motor.length).toBeGreaterThan(100_000);
    expect(motor).toMatch(/\bsin_cruce\b/);
  });

  test("ninguno se compara contra algo que el motor no publica", () => {
    // En R los nombres de campo van SIN comillas (`outside_route = ...`), así
    // que se busca la palabra, no el literal entrecomillado: buscar `"x"` daba
    // huérfanos falsos —dos de este mismo barrido salieron así—.
    const sueltos = [...usos.keys()]
      .filter((estado) => !(estado in VOCABULARIO_PROPIO))
      .filter((estado) => !new RegExp(`\\b${estado}\\b`).test(motor))
      .map((estado) => `${estado} → ${[...usos.get(estado)!].join(", ")}`)
      .sort();

    expect(
      sueltos,
      "Este estado no existe en api/R: la comparación devuelve false para siempre y el " +
        "panel se queda vacío sin un solo error. Usa el nombre que publica el motor, o " +
        "—si el frontend lo deriva— decláralo en VOCABULARIO_PROPIO explicando de dónde sale.",
    ).toEqual([]);
  });

  test("el vocabulario propio no se infla: lo que el motor ya publica sale de la lista", () => {
    const sobran = Object.keys(VOCABULARIO_PROPIO)
      .filter((estado) => !(estado in HOMONIMOS_EN_EL_MOTOR))
      .filter((estado) => new RegExp(`\\b${estado}\\b`).test(motor))
      .sort();
    expect(
      sobran,
      "El motor ya publica estos estados: quítalos de VOCABULARIO_PROPIO y átalos al motor.",
    ).toEqual([]);
  });

  test("cada entrada del vocabulario propio explica de dónde sale", () => {
    const mudas = Object.entries(VOCABULARIO_PROPIO)
      .filter(([, razon]) => razon.trim().length < 20)
      .map(([estado]) => estado);
    expect(mudas, "Una razón vacía convierte la lista en un permiso general.").toEqual([]);
  });

  test("cada homónimo declarado sigue en el motor con el sentido que dice (si cambia, la excepción sobra)", () => {
    for (const [estado, h] of Object.entries(HOMONIMOS_EN_EL_MOTOR)) {
      expect(estado in VOCABULARIO_PROPIO, `${estado}: un homónimo sólo excusa a una entrada del vocabulario propio`).toBe(true);
      const fuente = readFileSync(path.join(rDir, h.archivo), "utf8");
      expect(h.patron.test(fuente), `${estado}: ya no está en ${h.archivo} como ${h.razon}`).toBe(true);
    }
  });
});
