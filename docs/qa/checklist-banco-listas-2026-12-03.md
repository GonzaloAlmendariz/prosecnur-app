# Checklist: banco de listas en el editor de formularios (2026-12-03)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-03
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Pedido de Gonzalo: "ya deberíamos tener cierto banco de lista de preguntas que son las típicas, para que por lo menos
el analista no se detenga en cosas tan banales como crear listas desde cero".

## Decisiones (Gonzalo, 2026-12-03)

- Rótulos de lugares: tipo título sin tildes, desde el catálogo del INEI ("Jesus Maria", "Ancash").
- Cascada desde la ficha: la pregunta queda como Departamento y se insertan Provincia y Distrito debajo, con su filtro.
- Lima: dos listas, "Provincias de Lima" (las 10 del departamento) y "Distritos de Lima Metropolitana" (los 43 de la
  provincia de Lima).
- Países: nombres comunes de Unicode CLDR (español de América Latina) y código ISO 3166-1 alfa-3.

## Ítems

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Escalas y respuestas: acuerdo, satisfacción, Sí/No, Sí/No/No sabe, editables después | `xlsformEditor/banco/modeloBanco.ts` | hecho: Sí=1, No=2, No sabe=98; acuerdo y satisfacción de cinco pasos (1 a 5) |
| 2 | Lugares: países, departamentos, provincias y distritos del Perú, provincias de Lima, distritos de Lima Metropolitana | `api/R/catalogo_banco_listas.R` + `banco/modeloBanco.ts` | hecho: 249 países, 25 departamentos, 196 provincias, 1890 distritos (con provincia y departamento en el texto), 10 provincias de Lima, 43 distritos de Lima Metropolitana |
| 3 | Cascada departamento, provincia y distrito con su filtro (forma Cascada, columnas en la lista) | `banco/modeloBanco.ts` (`usarEnPregunta`) | hecho: la pregunta queda como Departamento; debajo Provincia (`departamento = ${madre}`) y Distrito (`provincia = ${provincia}`) |
| 4 | Reusar los datos territoriales que ya existen, sin duplicarlos; países de fuente declarada | `api/inst/catalogos/` | hecho: lugares desde `ubigeo_peru.csv.gz` por `GET /api/catalogos/ubigeo/tabla`; países en `paises.csv` (`build_paises.R`) por `GET /api/catalogos/paises` |
| 5 | Se agrega desde la ficha (bloque Respuesta) y desde Listas de opciones | `RespuestaFicha.tsx`, `PestanaOpciones.tsx` | hecho: botón "Banco de listas" en los dos; en Listas de opciones es `?panel=banco-listas` |
| 6 | Si la lista ya existe en el formulario | `banco/modeloBanco.ts` (`agregarListas`) | hecho: una lista igual (códigos, textos y columnas de filtro) se reutiliza; mismo nombre con otro contenido toma `nombre_2`. Visto en HSVG2026: "Sí o no" abrió `yesno` sin duplicarla |
| 7 | Cascada comprobada en Probar formulario (con Lima solo sus provincias) | app con `.pulso` real, `/ver-ui` | hecho: copia de HSVG2026, P5 con la cascada; en Probar, Lima deja 10 provincias y la provincia Lima 43 distritos |
| 8 | Tests del modelo, gate-front del área, typecheck, gate R del área, revisar-redaccion | | hecho: gate R `catalogo` 973 pass y `test-catalogo-banco-listas.R` 28 pass; tests del banco 17 pass; `make gate-front AREA=xlsformEditor` 2565 pass; typecheck exit 0; redacción sin hallazgos |

## Lo averiguado

- Datos territoriales: el catálogo nacional de ubigeos `api/inst/catalogos/ubigeo_peru.csv.gz` (motor
  `api/R/catalogo_ubigeo.R`, que usan Validación y el Dashboard). Fuente: INEI, IDE (WFS Interoperabilidad),
  consultado 2026-11-12, capas registradas en julio de 2022. 25 departamentos, 196 provincias, 1890 distritos. Los
  nombres vienen en mayúsculas y sin tildes. Las geometrías de Hojas de ruta (`api/inst/hojas_ruta/`) solo cubren las
  provincias con cartografía empaquetada y no hacen falta para una lista.
- Países: la app no traía ninguna lista (se buscó "Afganist", "AFGHANISTAN", "iso3166", "Burkina" en `api/inst`,
  `api/R` y `frontend/src`, sin resultados). Se arma con `api/inst/catalogos/build_paises.R`: códigos del paquete R
  `ISOcodes` (tabla ISO 3166-1 de Debian iso-codes) y nombres de CLDR por el ICU de Node.
- Códigos de la casa: Sí=1, No=2, No sabe=98 (`VALORES_ESPECIALES` en `analitica/panes/ordenCategoriasModel.ts`;
  HSVG2026 usa `yesno` 1/2). La escala de acuerdo de cinco pasos usa los rótulos de `likert_neutro` en
  `api/inst/estandar/estandar_pulso.json`.
- Probar formulario evalúa `choice_filter` de la forma `columna = ${madre}` (`shell/simulador/opcionesFiltradas.ts`).

## Notas

- Las preguntas Provincia y Distrito se insertan sin "Obligatoria": la pregunta de departamento conserva la suya.
- La lista que la pregunta tenía antes de la cascada queda en el formulario sin uso (en HSVG2026, `region`); se borra
  en Listas de opciones si no se necesita.
- Revisión del verificador (2026-12-03), corregido con su test: el aviso de la cascada salía aunque no se armara
  (pregunta sin código); una columna de filtro ya escrita con otra capitalización perdía el código; el alfa-2 de
  Namibia ("NA") se leía como vacío en R.
- Falta QA visual por matriz de viewports (`make ui-quick-check`); se miró a mano en 800x600 y 1440x1000.
