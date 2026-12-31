/**
 * Corpus metodológico destilado para la capa didáctica del recorrido
 * "Muestra de aulas" (encuestas universitarias en aula).
 *
 * Todo el contenido proviene de la documentación metodológica y los
 * materiales de campo reales de estudios de referencia aplicados en
 * universidades peruanas entre 2024 y 2026. Los nombres institucionales
 * se anonimizaron; las cifras, fórmulas y decisiones metodológicas se
 * conservan tal como aparecen en el corpus.
 */

export type FuenteRef = {
  id: string;
  titulo: string;
  descripcion: string;
  secciones?: string;
};

export type GlosarioEntry = {
  termino: string;
  llano: string;
  tecnico: string;
  fuenteId: string;
};

export type PasoRespaldo = {
  pasoId: 'definicion' | 'marco' | 'calculo' | 'aulas' | 'aplicacion';
  titulo: string;
  parrafos: string[];
  fuenteIds: string[];
};

export type GuiaCampoSeccion = {
  id: string;
  titulo: string;
  icono:
    | 'coordinacion'
    | 'kit'
    | 'speech'
    | 'consentimiento'
    | 'filtros'
    | 'aplicacion'
    | 'cierre'
    | 'incidencias';
  resumen: string;
  pasos: string[];
  citaTextual?: string;
  fuenteId: string;
};

export const FUENTES: FuenteRef[] = [
  {
    id: 'metodologia-2025',
    titulo: 'Metodología completa de un estudio de referencia (2025)',
    descripcion:
      'Documenta de punta a punta el diseño muestral aplicado: cálculo con deff, p calibrado con evidencia previa, selección sistemática, sobremuestra y ponderación final.',
  },
  {
    id: 'propuesta-2026',
    titulo: 'Propuesta muestral de referencia (2026)',
    descripcion:
      'Paso a paso reproducible del método: filtros del marco, cuotas por facultad y sexo, tasas de rendimiento medidas por curso-horario, salto sistemático k y bolsas de reemplazo.',
    secciones: '§4-§10',
  },
  {
    id: 'comparacion-estudios',
    titulo: 'Comparación de estudios en universidades peruanas (2024-2026)',
    descripcion:
      'Glosario comparado de parámetros, modalidades de aplicación (salón con QR, mixta, online) y aprendizajes transferibles entre estudios.',
  },
  {
    id: 'speech-aplicadores',
    titulo: 'Guion para aplicadores en salón',
    descripcion:
      'Guion real de presentación en el salón: objetivo del estudio, anonimato, filtros en voz alta y consentimiento voluntario.',
  },
  {
    id: 'ruta-asignacion',
    titulo: 'Ruta de asignación para aplicación por cursos-horario',
    descripcion:
      'Protocolo operativo de campo: coordinación previa con docentes, salida a campo, contacto en el salón y cierre con reporte de incidencias.',
  },
  {
    id: 'indicaciones-aplicadores',
    titulo: 'Indicaciones adicionales para aplicadores',
    descripcion:
      'Checklist de campo: kit del aplicador, tiempos de llegada, reportes en tiempo real y manejo de eventualidades.',
  },
  {
    id: 'metodologia-detallada',
    titulo: 'Compendio metodológico de estudios universitarios por cursos-horario',
    descripcion:
      'Respaldo metodológico profundo de tres estudios de referencia: marcos muestrales, criterios de exclusión, parámetros y buenas prácticas consolidadas.',
  },
];

export const GLOSARIO: GlosarioEntry[] = [
  {
    termino: 'marco muestral',
    llano:
      'Es la lista completa de donde puedes elegir: todos los salones de clase (con sus alumnos matriculados) que existen en la universidad este semestre. Si un salón no está en la lista, nunca podrá salir seleccionado.',
    tecnico:
      'Registro exhaustivo de las unidades de muestreo disponibles. En estos estudios se construye a partir de la base de matrícula oficial del semestre, típicamente como dos bases relacionadas (alumno × curso-horario y curso-horario), depuradas con filtros de elegibilidad.',
    fuenteId: 'metodologia-detallada',
  },
  {
    termino: 'curso-horario',
    llano:
      'La combinación identificable de curso y horario; puede incluir sección, día, hora, salón y docente. Es la unidad que se selecciona al azar, porque concentra estudiantes en un lugar y momento operativo.',
    tecnico:
      'Unidad primaria de muestreo del diseño por conglomerados de una etapa. Cada curso-horario agrupa a los estudiantes matriculados en esa sesión específica; la inferencia se realiza a nivel del universo de pregrado.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'estrato',
    llano:
      'Los "cajones" en los que divides a la población antes de seleccionar, para asegurarte de que ningún grupo importante quede fuera. Aquí los cajones principales son facultad y sexo.',
    tecnico:
      'Subdivisión de la población dentro de la cual se asigna y selecciona muestra de forma independiente. En los estudios de referencia se estratifica por facultad × sexo, con un estrato secundario operativo por tamaño del curso-horario (G1 a G4).',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'cuota',
    llano:
      'La meta de encuestas que le toca a cada cajón. Si Derecho pesa 10.8 % de la universidad, le toca aproximadamente 10.8 % de la muestra, repartida entre hombres y mujeres según su composición real.',
    tecnico:
      'Número de respuestas válidas asignado a cada combinación de estratos mediante asignación proporcional al tamaño poblacional, con redondeo hacia arriba en estratos pequeños para garantizar inferencia mínima. En un estudio de referencia se definieron 30 cuotas (15 facultades × 2 sexos).',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'p (proporción esperada)',
    llano:
      'Tu mejor apuesta sobre qué porcentaje de gente responderá "sí" a la pregunta clave del estudio. Si no tienes ni idea, usas 0.50 (el peor caso, que exige la muestra más grande). Si un estudio anterior ya te dio una pista, puedes afinarla y ahorrar encuestas.',
    tecnico:
      'Proporción poblacional asumida para el cálculo de varianza p(1-p). En los estudios de referencia se partió de p = 0.50 (máxima varianza) y se calibró a p = 0.30 en olas posteriores, al observarse una prevalencia del indicador principal de 30.2 %. Pasar de 0.50 a 0.30 redujo la muestra teórica en ~8.5 % al mismo margen de error.',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'margen de error (e)',
    llano:
      'El "más o menos" de tu resultado, en puntos porcentuales (pp). Con e = ±2.5 pp, si obtienes 30 %, el valor real de la población está muy probablemente entre 27.5 % y 32.5 %. Mientras más chico lo quieras, más encuestas necesitas.',
    tecnico:
      'Semiamplitud del intervalo de confianza para una proporción. Los estudios de referencia usaron entre ±2.5 pp y ±5 pp según la representatividad buscada; con n = 2,500 sobre N = 22,037 el margen efectivo retrocalculado fue ±2.39 pp.',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'nivel de confianza (z)',
    llano:
      'Cuánto quieres poder confiar en ese "más o menos". El estándar es 95 %: si repitieras el estudio muchas veces, 95 de cada 100 veces el resultado caería dentro del margen.',
    tecnico:
      'Probabilidad de cobertura del intervalo de confianza. Al 95 % corresponde el valor crítico Z = 1.96 en la fórmula del tamaño muestral. Es el estándar en todos los estudios de referencia.',
    fuenteId: 'metodologia-detallada',
  },
  {
    termino: 'deff (efecto de diseño)',
    llano:
      'El "castigo" estadístico por encuestar cursos-horario completos en vez de personas al azar: quienes comparten una unidad pueden parecerse entre sí, así que 30 respuestas de un mismo curso-horario aportan menos información que 30 respuestas de unidades distintas. Para compensar, se amplía la muestra.',
    tecnico:
      'Razón entre la varianza del diseño por conglomerados y la de un muestreo aleatorio simple del mismo tamaño; refleja la correlación dentro del curso-horario. Los estudios de referencia usan deff = 2.0 como corrección estándar, lo que en la práctica duplica el componente de varianza en la fórmula.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'FPC (corrección por población finita)',
    llano:
      'Un descuento a tu favor: como la universidad no es infinita, encuestar a 2,500 de 22,000 ya cubre una porción apreciable del total, y eso te permite necesitar algo menos de muestra que si la población fuera enorme.',
    tecnico:
      'Ajuste (N-n)/(N-1) que reduce la varianza estimada cuando la fracción de muestreo n/N no es despreciable. Está incorporado en la fórmula usada en los estudios de referencia a través del término (N-1)·e² del denominador.',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'salto k',
    llano:
      'El ritmo de la selección aleatoria: si tienes 271 salones en una facultad y necesitas 39, ordenas la lista, eliges al azar un punto de partida y tomas un salón "cada k" posiciones. Así la selección recorre toda la lista en vez de amontonarse.',
    tecnico:
      'Intervalo del muestreo sistemático: k = floor(N_cursos_horario_en_marco / cursos_horario_a_coordinar), calculado por facultad. Se elige un arranque al azar entre 0 y k con semilla fija y se toman las posiciones arranque, arranque + k, arranque + 2k, etc. La probabilidad de inclusión resultante es 1/k.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'pi (probabilidad de inclusión)',
    llano:
      'La probabilidad que tenía cada curso-horario de salir seleccionado. Se guarda junto a cada unidad seleccionada como su "partida de nacimiento": después sirve para reconstruir la selección aleatoria y calcular pesos correctos.',
    tecnico:
      'Probabilidad de que una unidad del marco entre a la muestra bajo el diseño; en selección sistemática equivale a 1/k dentro de su estrato. Los estudios de referencia preservan los campos `probabilidad` y `salto (k)` en la base operativa para trazabilidad y cálculo de factores de expansión.',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'sobremuestra',
    llano:
      'El colchón: planificas más encuestas de las que necesitas porque en el camino habrá docentes que no den permiso, alumnos que falten y cuestionarios inválidos. En los estudios de referencia el colchón es del 50 % (para una meta de 2,500 se prepara un techo de 3,750).',
    tecnico:
      'Cuota adicional sobre la muestra objetivo que cubre no respuesta y depuración posterior. Los estudios de referencia iniciaron con 100 % y la calibraron a 50 % tras verificar una cobertura de cursos-horario de 93.5 %; se materializa operativamente en bolsas priorizadas de reemplazo.',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'tasa de rendimiento',
    llano:
      'De todos los alumnos elegibles matriculados en un salón, qué fracción termina entregando una encuesta válida el día de la visita. Combina tres cosas: que asistan, que acepten responder y que su cuestionario sea válido.',
    tecnico:
      'Fracción de alumnos elegibles del curso-horario que aporta una respuesta válida: asistencia × aceptación dentro de la unidad × validez del cuestionario. En la aplicación de referencia el promedio ponderado global fue 0.53 (3,296 respuestas sobre 6,232 elegibles en 194 cursos-horario), con un rango por facultad de 0.39 (unidades masivas transversales) a 1.00 (facultades pequeñas).',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'cuota de cursos-horario por facultad',
    llano:
      'Cuántos cursos-horario visitar en cada facultad. No basta un promedio único de la universidad: hay facultades con unidades de 13 elegibles y otras de 41, así que cada facultad se calcula con su propio tamaño y su propia tasa de rendimiento.',
    tecnico:
      'cursos_horario_facultad = ceil(cuota_facultad / (promedio_matriculados_elegibles_facultad × tasa_rendimiento_facultad)). En el estudio de referencia el promedio de elegibles por curso-horario varió de 12.9 a 41.4 según facultad, resultando en 170 unidades base.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'reemplazo (M1, M2, M3…)',
    llano:
      'El plan B ya seleccionado: si un salón del plan principal falla (el docente no responde, cambió el horario), activas su "gemelo" de la segunda lista, con el mismo perfil de facultad y tamaño. Nada se improvisa el día de campo.',
    tecnico:
      'Bolsas de cursos-horario seleccionadas en cascada sobre el remanente del marco, con perfil equivalente a la muestra principal (M1). Se activan secuencialmente (M2, M3, …) ante fallas operativas; la cadena de sustituciones queda registrada para auditoría y ajuste de ponderadores.',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'matriculados elegibles',
    llano:
      'No todos los matriculados de un salón cuentan para tu estudio: algunos son menores de edad o de otro nivel. Este número es el subconjunto que sí cumple los requisitos, y es el que debes usar para estimar cuántas respuestas te dará ese salón.',
    tecnico:
      'Distinción entre `matriculados_total` (inscritos nominales del curso-horario) y `matriculados_poblacion` (subconjunto que cumple los criterios de la población objetivo: ≥18 años, pregrado, matrícula regular). Refinamiento incorporado en 2025 para no sobreestimar el aporte esperado por curso-horario.',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'ponderación (peso)',
    llano:
      'El ajuste final de la balanza: si un grupo quedó con menos encuestas de las planeadas, sus respuestas "pesan" un poco más para que el total siga representando bien a la universidad. La mayoría de casos queda con peso 1 (sin ajuste).',
    tecnico:
      'Ajuste por celda facultad × sexo al cierre del campo: las celdas que sobrecumplen se recortan por downsample aleatorio con semilla fija (peso = 1) y las que no alcanzan la meta reciben peso = meta / n_cobrado (> 1). En el estudio de referencia el 83.6 % de los casos quedó con peso 1.00 y el peso máximo fue 1.15.',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'población objetivo (N)',
    llano:
      'El grupo de personas al que apunta el estudio: estudiantes de pregrado, matriculados regulares y mayores de 18 años. Este número (N) es la base para calcular cuántas encuestas hacer.',
    tecnico:
      'Conjunto de elegibles definido por criterios de ALUMNO (formación = pregrado ∧ condición = regular ∧ edad ≥ 18), verificable con un flag 1/0 por estudiante. La facultad no filtra: estratifica. El primer ciclo integra el marco y se excluye en el instrumento (pregunta filtro).',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'afijación proporcional',
    llano:
      'Repartir la muestra total entre los cajones (facultad × sexo) según su peso real: si una facultad tiene el 21 % de la población, recibe el 21 % de las encuestas.',
    tecnico:
      'Asignación n_h ∝ n · N_h / N por estrato, redondeada por mayor resto (piso de cada cuota y las unidades sobrantes a los mayores decimales), con desglose por sexo proporcional a la composición del estrato (sin forzar 50/50). El mayor resto cierra exacto en el total sin cargar el residuo a un solo estrato.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'ajuste de cuadratura',
    llano:
      'El retoque final del reparto: como los redondeos hacen que la suma no dé exacta, el caso faltante se añade a la facultad más grande, donde menos distorsiona.',
    tecnico:
      'Regla determinística post-redondeo: faltante = n_total − Σ n_h; se asigna íntegro al estrato de mayor población, en su sexo mayoritario. Al ser reproducible (no un retoque manual), cualquier recomputación llega a la misma tabla.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'cifra de diseño',
    llano:
      'El número "oficial" que se comunica y presupuesta (ej. 2,500 encuestas), que suele ser un redondeo conservador de lo que despeja la fórmula (ej. ~2,354). Más muestra = menos error, así que redondear hacia arriba es prudente.',
    tecnico:
      'Valor operativo fijado por el diseño por encima del despeje exacto de la fórmula. Conviene explicitar ambos: el n de fórmula documenta el sustento; la cifra de diseño gobierna cuotas y presupuesto, y su margen de error implícito queda por debajo del exigido.',
    fuenteId: 'metodologia-2025',
  },
  {
    termino: 'estudiantes por curso-horario',
    llano:
      'Cuántos alumnos elegibles tiene un curso-horario típico de cada facultad. Es el divisor que convierte encuestas en número de unidades: a cursos-horario más pequeños, más unidades que visitar.',
    tecnico:
      'Resumen por facultad de matriculados_población por curso-horario sobre el marco depurado, típicamente mín(mediana, media) — conservador. No existe un promedio universitario único: el valor va de ~10 a ~36 según la facultad.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'bolsa operativa de cursos-horario',
    llano:
      'Cursos-horario extra que se cotizan desde el inicio para cubrir imprevistos de campo (docentes que rechazan, baja asistencia). No cambia cuántas encuestas se buscan; da margen de maniobra.',
    tecnico:
      'Reserva de k cursos-horario adicionales por facultad (opciones típicas: +0, +1, +2) sobre las unidades base = CEIL(sobremuestra / estudiantes_por_curso_horario). Distinta de la sobremuestra (encuestas) y de la cascada de reemplazos priorizados M01–M12.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'nivel del curso',
    llano:
      'El peldaño de la malla al que pertenece EL CURSO (atributo del salón). No confundir con el ciclo del alumno: un curso de "nivel 0" (transversal) puede tener alumnos de todos los ciclos.',
    tecnico:
      'Atributo del curso-horario usado en el marco mediante un mapa de rangos por facultad (las profesionales arrancan en 5 porque sus niveles 1–4 se cursan en Estudios Generales). Fiable, a diferencia del nivel curricular del alumno.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'ciclo del alumno',
    llano:
      'El semestre en que va LA PERSONA. En Estudios Generales este dato es poco confiable, así que "estar en primer ciclo" no se filtra en la base: se pregunta en el propio cuestionario.',
    tecnico:
      'Nivel curricular del estudiante. Por su baja fiabilidad en EE.GG. (niveles 0 y 1 conviven de forma ambigua), la exclusión del primer ciclo se implementa en el instrumento (pregunta filtro condicionante), manteniendo el N del marco comparable entre años.',
    fuenteId: 'propuesta-2026',
  },
  {
    termino: 'etapa (Propuesta / Campo)',
    llano:
      'Cada estudio se calcula dos veces: la Propuesta usa la data del año pasado (para diseñar y presupuestar) y el Campo se recalcula con la base nueva del semestre de aplicación. Son dos poblaciones distintas y no deben confundirse.',
    tecnico:
      'Etapa 1 (Propuesta): diseño sobre la última base disponible. Etapa 2 (Campo): recomputación del mismo método sobre la base oficial del semestre de aplicación, que define la población definitiva. Toda cifra de propuesta se comunica con la nota de que será actualizada.',
    fuenteId: 'comparacion-estudios',
  },
  {
    termino: 'escenarios (E1 / E2)',
    llano:
      'Dos formas de dimensionar el mismo estudio: E1 hace una muestra global (más barata, conclusiones a nivel universidad); E2 le da a cada facultad su propia muestra (más cara, permite conclusiones por facultad, exige ponderar el total).',
    tecnico:
      'E1: n global con afijación proporcional; nivel de inferencia = total universidad. E2: cada facultad como dominio de estimación con parámetros escalonados por tamaño y p observada propia; el total se reporta con ponderación post-estratificación (W).',
    fuenteId: 'comparacion-estudios',
  },
  {
    termino: 'representatividad vs inferencia',
    llano:
      'Que la muestra "se parezca" a la universidad (representativa) no es lo mismo que poder sacar conclusiones confiables por cada facultad (inferencia por facultad). Para lo segundo hace falta el escenario por facultad.',
    tecnico:
      'La afijación proporcional garantiza representatividad distribucional, pero el dominio de inferencia del E1 es el total: los n por facultad no alcanzan precisión propia. La inferencia por facultad exige tratarla como estrato con muestra mínima (E2). Punto crítico de comunicación con clientes.',
    fuenteId: 'comparacion-estudios',
  },
];

export const RESPALDOS: PasoRespaldo[] = [
  {
    pasoId: 'definicion',
    titulo: 'Cómo se define la población en los estudios de referencia',
    parrafos: [
      'En estudios de referencia aplicados en universidades peruanas (2024-2026), la población objetivo se define con una fórmula estable: estudiantes de pregrado matriculados en el semestre de aplicación, mayores de 18 años. Se excluyen posgrado (maestrías y doctorados), escuelas de estudios especiales, consorcios y menores de edad. Esta definición se repite casi idéntica entre universidades porque delimita con precisión a quién representan los resultados.',
      'Una decisión temprana clave es la representatividad buscada. En un estudio de referencia se plantearon dos escenarios: representatividad al total de la universidad (margen ±2.5 %, muestra de 2,500, 170 cursos-horario) o representatividad por cada facultad (margen ±5 %, muestra de 4,150, 249 cursos-horario, ~60 % más costo operativo). Se eligió el primero porque los reportes principales eran a nivel universidad y porque facilitaba la comparación con la ola anterior. La lección: define primero para qué nivel de detalle necesitas conclusiones confiables, porque eso puede cambiar la muestra en más de 60 %.',
      'La proporción esperada (p) también se decide aquí. Sin evidencia previa se usa el valor conservador p = 0.50, que maximiza la muestra requerida. Cuando existe una medición anterior, se calibra: un estudio de referencia bajó p a 0.30 al observar que la prevalencia de su indicador principal fue 30.2 %, y esa calibración redujo la muestra teórica en unas 250 encuestas al mismo margen de error, sin comprometer la inferencia.',
      'El universo se cuantifica con la matrícula oficial: en las olas de referencia, universos de 14,728 a 22,037 estudiantes elegibles repartidos en 15 facultades, con composición por sexo conocida (por ejemplo 48.4 % mujeres y 51.6 % hombres). Esa tabla poblacional por facultad y sexo es la columna vertebral de todo lo que viene después: cuotas, cursos-horario y ponderación.',
    ],
    fuenteIds: ['metodologia-2025', 'metodologia-detallada', 'comparacion-estudios'],
  },
  {
    pasoId: 'marco',
    titulo: 'Cómo se construye y depura el marco muestral',
    parrafos: [
      'El marco muestral nace de la base de matrícula oficial del semestre, solicitada al área de sistemas o registro académico de la universidad. La buena práctica consolidada es pedirla como dos bases relacionadas: una de matrícula (un registro por cada par alumno × curso-horario) y una de cursos-horario (un registro por unidad, con docente, día, hora, salón y matriculados). Un mismo estudiante aparece tantas veces como cursos lleva; el vínculo entre ambas bases es el código del curso-horario.',
      'Sobre el marco crudo se aplican filtros a nivel de curso-horario: solo sesiones teóricas o teórico-prácticas (se excluyen laboratorios puros, asesorías y seminarios de tesis), solo modalidad presencial, solo pregrado, niveles 2 a 10 del plan de estudios y un mínimo de matriculados por curso-horario (15 en los estudios recientes, con excepciones justificadas en carreras pequeñas). Se añaden umbrales de prevalencia: al menos 80 % de mayores de edad y 80 % de estudiantes de pregrado en la unidad.',
      'En paralelo se aplican criterios a nivel de alumno, en tres momentos: en el marco (edad, condición de matrícula activa, ciclo regular), en campo (asistencia, consentimiento, confirmación de elegibilidad) y en procesamiento (validez y completitud del cuestionario). Un curso-horario apto puede contener alumnos no elegibles; por eso los estudios recientes distinguen `matriculados_total` de `matriculados_poblacion`, y dimensionan las cuotas con el segundo.',
      'El marco no suele quedar bien a la primera: en los estudios de referencia pasó por varias iteraciones con el área que lo entrega (observaciones, actualizaciones de matrícula, filtros progresivos) antes de consolidarse. Como referencia de escala: de una matrícula de ~22,000 estudiantes, el marco depurado quedó en 1,097 cursos-horario válidos. Presupuesta tiempo para ese ida y vuelta: sin marco confiable no hay cálculo posible.',
    ],
    fuenteIds: ['metodologia-2025', 'propuesta-2026', 'metodologia-detallada'],
  },
  {
    pasoId: 'calculo',
    titulo: 'El cálculo del tamaño de muestra, paso a paso',
    parrafos: [
      'La fórmula usada en los estudios de referencia es la clásica para proporciones con corrección de población finita, ajustada por el efecto de diseño del muestreo por conglomerados: n = (N · Z² · p(1-p) · deff) / ((N-1) · e² + Z² · p(1-p) · deff). Cada parámetro tiene una justificación concreta: Z = 1.96 por el 95 % de confianza estándar, deff = 2.0 porque los estudiantes de un mismo curso-horario pueden parecerse entre sí, y p y e según la evidencia y la precisión buscadas.',
      'Ejemplo real de referencia: con N = 22,037, p = 0.30, e = ±2.5 % y deff = 2.0, la fórmula entrega n ≈ 2,310 respuestas válidas. Ese es el mínimo teórico, no la meta operativa: asume que el 100 % de los invitados responde, cosa que no ocurre ni en aplicación presencial.',
      'Del teórico al operativo hay ajustes documentados: dividir entre la tasa de respuesta esperada dentro del curso-horario (~92.4 % con base en la experiencia previa, lo que lleva 2,310 a ≈2,500), sumar los redondeos hacia arriba de las cuotas en facultades pequeñas (~15-25 encuestas) y cuadrar operativamente facultad por facultad. La meta quedó en 2,500 encuestas válidas. La verificación de consistencia se hace al revés: con n = 2,500, el margen de error efectivo retrocalculado es ±2.39 %, ligeramente mejor que el ±2.5 % declarado.',
      'Dos calibraciones de estos estudios valen la pena copiar. Primera: p se afina con evidencia (0.50 sin datos previos; 0.30 cuando la ola anterior midió 30.2 % en el indicador más prevalente, tomándolo como cota superior). Segunda: la sobremuestra también se calibra con historia: se empezó con 100 % y se bajó a 50 % al comprobar que la cobertura de cursos-horario alcanzaba 93.5 %. Sobre la meta de 2,500 el techo con sobremuestra fue 3,750.',
      'Nota sobre el deff: usar 2.0 equivale a decir que cada encuesta hecha dentro de un conglomerado aporta la mitad de información que una encuesta aleatoria independiente. Es una corrección estándar y prudente para encuestas por cursos-horario; omitirla produce muestras engañosamente pequeñas y márgenes de error reales mayores a los declarados.',
    ],
    fuenteIds: ['metodologia-2025', 'propuesta-2026'],
  },
  {
    pasoId: 'aulas',
    titulo: 'De la muestra de personas a la lista de cursos-horario',
    parrafos: [
      'Las encuestas no se reparten a personas sueltas sino a cursos-horario. El número de unidades se calcula facultad por facultad: cursos_horario = ceil(cuota_facultad / (promedio de matriculados elegibles por curso-horario × tasa de rendimiento)). En el estudio de referencia el tamaño promedio varió de 12.9 elegibles (facultades pequeñas) a 41.4 (cursos de servicio masivos), así que un promedio único de toda la universidad habría dado un plan equivocado.',
      'La tasa de rendimiento —qué fracción de los elegibles termina entregando respuesta válida— se midió empíricamente: promedio ponderado global de 0.53, con tres patrones claros por facultad. Facultades pequeñas y cohesionadas: 0.80 a 1.00. Facultades intermedias: 0.50 a 0.72. Cursos-horario masivos transversales de estudios generales: 0.39 a 0.42, por su tamaño, mezcla de carreras y volatilidad de asistencia. Dimensionar con la tasa de cada facultad, no con una uniforme, es lo que hace realista el plan.',
      'La selección de qué cursos-horario visitar es un muestreo sistemático con arranque aleatorio: dentro de cada facultad se ordenan las unidades por nivel de estudio, se calcula el salto k = floor(cursos_horario_en_marco / cursos_horario_a_coordinar), se elige al azar el arranque con semilla fija y se toma una unidad cada k posiciones. Este método distribuye la muestra a lo largo de todo el marco, hereda naturalmente la composición por nivel y tamaño (grupos G1 a G4), y deja trazabilidad: cada curso-horario conserva su probabilidad de selección (1/k).',
      'Las posiciones no seleccionadas forman las bolsas de reemplazo M2, M3 y siguientes, cada curso-horario con un equivalente de perfil similar. La cascada operativa es simple: se trabaja el plan base M1 (170 cursos-horario en el caso de referencia); si uno falla —docente que rechaza o no responde, cambio de horario, asistencia insuficiente— se activa su equivalente de M2, luego M3. En el referencial se aplicaron 194 frente a 170 previstos: las bolsas restantes son reserva priorizada, no encuestas adicionales. La propuesta más reciente añade una bolsa operativa de +1 curso-horario por facultad.',
    ],
    fuenteIds: ['propuesta-2026', 'metodologia-2025'],
  },
  {
    pasoId: 'aplicacion',
    titulo: 'Qué pasa el día de campo y después',
    parrafos: [
      'La aplicación en el salón es autoadministrada con un código QR que lleva al cuestionario digital. Cada curso-horario tiene su propio enlace parametrizado con un identificador (collectorID): así se sabe de qué unidad vino cada respuesta sin pedirle al estudiante ningún dato que lo identifique. Ese identificador permite verificar cuotas al cierre y construir ponderadores, preservando el anonimato completo.',
      'El operativo real sigue un protocolo fijo: coordinación previa con cada docente, llegada del aplicador a la oficina de coordinación para recoger su kit, contacto con el docente en la puerta del salón, presentación con guion estandarizado, filtros en voz alta, consentimiento voluntario, aplicación y discurso de cierre. Todo se reporta en tiempo real a supervisión: hora de llegada, inicio, ocurrencias y fin.',
      'El guion en voz alta cumple funciones metodológicas, no solo de cortesía: comunica que el salón fue seleccionado al azar (para que nadie se sienta señalado), garantiza el anonimato explícitamente, aplica los filtros de elegibilidad antes de empezar y formaliza que la participación es voluntaria: se puede saltar cualquier pregunta o dejar de responder en cualquier momento. En temas sensibles, esa transparencia es la base de una tasa de respuesta honesta.',
      'Después del campo viene el cierre estadístico. En el estudio de referencia se obtuvieron 3,296 respuestas válidas para una meta de 2,500: 27 de las 30 celdas facultad × sexo sobrecumplieron. El ajuste por celda recorta aleatoriamente el exceso y compensa con peso > 1 las celdas que no llegaron. El resultado fue una base final de 2,471 casos físicos cuya suma de pesos es exactamente 2,500. Guardar la probabilidad de selección y la cadena de reemplazos de cada curso-horario hace posible este cierre limpio.',
    ],
    fuenteIds: ['metodologia-2025', 'ruta-asignacion', 'speech-aplicadores', 'indicaciones-aplicadores'],
  },
];

export const GUIA_CAMPO: GuiaCampoSeccion[] = [
  {
    id: 'coordinacion',
    titulo: 'Coordinación con docentes',
    icono: 'coordinacion',
    resumen:
      'Antes de ingresar al salón, cada visita se agenda con el docente. Una buena coordinación previa explica coberturas de cursos-horario superiores al 90 %.',
    pasos: [
      'Difunde el proyecto a toda la comunidad universitaria desde el área de comunicaciones, para generar apertura de estudiantes y docentes.',
      'Envía correos personalizados a cada docente cuyo curso-horario salió seleccionado, explicando la intervención durante su horario de clase.',
      'Si no responde, llama por teléfono para agendar día y hora; como último recurso, visita el salón para acordar el horario en persona.',
      'Coordina con unos 15 días de antelación: la coordinación temprana es el factor que permitió reducir la sobremuestra de 100 % a 50 % en los estudios de referencia.',
      'Registra el estado de cada curso-horario (confirmado, sin respuesta, rechazado) para decidir a tiempo si activas un reemplazo.',
    ],
    fuenteId: 'ruta-asignacion',
  },
  {
    id: 'kit',
    titulo: 'Kit del aplicador',
    icono: 'kit',
    resumen:
      'Cada aplicador recibe un kit estandarizado antes de salir a campo. Nada se improvisa: el material identifica al equipo y lleva el QR exacto de cada curso-horario.',
    pasos: [
      'Preséntate en la oficina de coordinación una hora antes del horario de aplicación.',
      'Recibe y verifica tu kit: instructivo (guion, filtros y recomendaciones), credencial, chaleco, tablilla y lapicero.',
      'Recoge el horario de aplicación de cada curso-horario asignado y las fichas QR correspondientes.',
      'Lleva dos copias de la ficha QR por curso-horario: una para mostrarla al salón y otra para hacerla circular entre los asientos.',
      'Confirma en qué pabellón y salón te toca: cada QR es específico de su curso-horario, no son intercambiables.',
    ],
    fuenteId: 'indicaciones-aplicadores',
  },
  {
    id: 'speech',
    titulo: 'Presentación en el salón',
    icono: 'speech',
    resumen:
      'El guion de presentación es estandarizado: quién eres, cuánto tomará, por qué ese salón y la garantía de anonimato. Decirlo igual en todos los cursos-horario es parte del método.',
    pasos: [
      'Toca la puerta unos 10 minutos antes de la hora pactada para anunciarte y recordarle al docente la programación.',
      'Preséntate ante el docente primero y luego ante los estudiantes, con nombre completo y credencial visible.',
      'Explica el objetivo del estudio, la duración (15 a 20 minutos) y que el salón fue seleccionado al azar: el contenido no se refiere a ese curso ni a ese docente.',
      'Da las indicaciones para abrir la encuesta (QR) pero pide que nadie empiece a llenarla hasta terminar la explicación.',
      'Recalca el anonimato: nadie debe escribir su nombre, código ni ningún dato que identifique a otras personas.',
    ],
    citaTextual:
      '"Este horario de clases ha sido seleccionado al azar. Los contenidos del cuestionario no se refieren a este curso ni a este horario de clases. Sus respuestas son totalmente anónimas."',
    fuenteId: 'speech-aplicadores',
  },
  {
    id: 'consentimiento',
    titulo: 'Consentimiento informado',
    icono: 'consentimiento',
    resumen:
      'Participar es voluntario y eso se dice explícitamente, con sus consecuencias prácticas: saltar preguntas, responder "no sabe/no responde" o retirarse en cualquier momento.',
    pasos: [
      'Explica que la participación es voluntaria e importante para los objetivos del estudio, sin presionar.',
      'Aclara las tres libertades: no responder ninguna pregunta, marcar "no sabe/no responde" y pasar a la siguiente, o dejar de responder cuando lo deseen.',
      'Pide que quien acepte marque "Sí" en la pregunta de consentimiento del propio cuestionario: el consentimiento queda registrado en los datos, no en papel aparte.',
      'Recuerda que en el procesamiento solo se consideran válidas las respuestas con el consentimiento otorgado (en estudios con doble consentimiento, ambos).',
      'Cierra pidiendo lectura atenta de las indicaciones y respuestas sinceras: la sinceridad es lo que le da valor al estudio.',
    ],
    citaTextual:
      '"Si no desean responder ninguna pregunta de la encuesta tienen toda la libertad de no hacerlo. […] También pueden dejar de responder la encuesta en el momento en que ustedes lo deseen."',
    fuenteId: 'speech-aplicadores',
  },
  {
    id: 'filtros',
    titulo: 'Filtros en voz alta',
    icono: 'filtros',
    resumen:
      'Antes de empezar se aplican dos filtros de elegibilidad en voz alta: no haber respondido ya la encuesta en otro curso y ser mayor de 18 años.',
    pasos: [
      'Haz una pausa marcada en el guion antes de continuar: los filtros tienen su momento propio.',
      'Pregunta si alguien ya respondió esta encuesta en otro curso; como un estudiante lleva varios cursos, puede caer en más de un salón seleccionado y solo debe responder una vez.',
      'Pregunta si alguien tiene menos de 18 años; los menores de edad no forman parte de la población objetivo y no deben participar.',
      'Pide que quien esté en alguno de los dos casos simplemente lo indique y no participe, sin exponer sus motivos ante el salón.',
      'Recuerda que estos filtros también existen dentro del cuestionario: la doble verificación (oral y digital) protege la validez de la base.',
    ],
    citaTextual:
      '"Si alguno de ustedes ya respondió a esta encuesta en otro curso, o alguno tiene menos de 18 años, por favor debe indicárnoslo para no participar de la encuesta."',
    fuenteId: 'speech-aplicadores',
  },
  {
    id: 'aplicacion',
    titulo: 'Durante la aplicación',
    icono: 'aplicacion',
    resumen:
      'Mientras el salón responde, el aplicador supervisa sin mirar pantallas ajenas y reporta el avance en tiempo real al chat de supervisión.',
    pasos: [
      'Reporta al canal de supervisión la hora de llegada y el código del curso-horario, la hora de inicio y luego la hora de finalización.',
      'Pide a los estudiantes que avisen (por ejemplo, mostrando la pantalla final de confirmación) apenas terminen de enviar la encuesta.',
      'Si alguien necesita más tiempo del pactado con el docente, dale facilidades para completarla y enviarla dentro de las horas siguientes, en lugar de forzar un cierre apurado.',
      'Si el docente no permite el ingreso a la hora pactada, reprograma en vez de aplicar con tiempo insuficiente: una aplicación recortada produce cuestionarios incompletos y problemas con la clase siguiente.',
      'Mantén el ambiente tranquilo y sin circulación innecesaria: es una encuesta sobre temas sensibles y la privacidad percibida afecta la sinceridad.',
    ],
    fuenteId: 'indicaciones-aplicadores',
  },
  {
    id: 'cierre',
    titulo: 'Cierre y agradecimiento',
    icono: 'cierre',
    resumen:
      'La visita termina con un discurso breve de salida y el retorno a la oficina de coordinación para devolver material y reportar cómo fue.',
    pasos: [
      'Ofrece el discurso de salida: agradece al salón y al docente por el tiempo cedido de su clase.',
      'Verifica que recogiste todo tu material (fichas QR, tablilla, credencial) antes de salir del salón.',
      'Regresa a la oficina de coordinación apenas termines, para devolver el material asignado.',
      'Informa el resultado de la visita: cuántos respondieron, cómo estuvo la asistencia y cualquier situación particular.',
      'Ese reporte alimenta el tablero de cuotas: con él, la coordinación decide si la cuota del estrato avanza según lo previsto o si toca activar reemplazos.',
    ],
    fuenteId: 'ruta-asignacion',
  },
  {
    id: 'incidencias',
    titulo: 'Manejo de incidencias',
    icono: 'incidencias',
    resumen:
      'Las fallas de campo son esperables y están previstas en el diseño: lo importante es reportarlas rápido y activar el reemplazo correcto, no improvisar.',
    pasos: [
      'Reporta cualquier eventualidad u observación al supervisor de turno lo antes posible, por el canal acordado.',
      'Registra las incidencias típicas con su curso-horario: docente que rechaza o no responde, cambio de horario, suspensión de clase, asistencia muy baja.',
      'Ante un curso-horario caído, la coordinación activa el equivalente de la siguiente bolsa (M2, luego M3), con el mismo perfil de facultad y tamaño: no elijas una unidad "parecida" por tu cuenta.',
      'Documenta la cadena de sustituciones (qué curso-horario reemplazó a cuál): esa trazabilidad se usa después para auditar el campo y ajustar ponderadores.',
      'Al final de cada jornada, comparte observaciones y sugerencias: en los estudios de referencia, esos reportes calibraron las tasas de rendimiento que dimensionan los estudios siguientes.',
    ],
    fuenteId: 'indicaciones-aplicadores',
  },
];

export const EJEMPLO_TRABAJADO = {
  descripcion:
    'Ejemplo trabajado con los números reales de un estudio de referencia en una universidad peruana de ~22,000 estudiantes de pregrado (15 facultades), encuestados presencialmente por cursos-horario con código QR.',
  N: 22037,
  p: 0.3,
  confianza: 95,
  z: 1.96,
  e: 0.025,
  deff: 2.0,
  nTeorico: 2310,
  tasaRendimiento: 0.53,
  sobremuestraPct: 50,
  narrativa: [
    'Imagina una universidad peruana con 22,037 estudiantes de pregrado elegibles (mayores de 18 años, matriculados en el semestre) repartidos en 15 facultades. Queremos estimar la prevalencia de un fenómeno sensible con 95 % de confianza y un margen de error de ±2.5 %. Una ola anterior del estudio midió 30.2 % en el indicador más prevalente, así que en lugar del conservador p = 0.50 calibramos p = 0.30 como cota superior razonable. Y como vamos a encuestar salones completos, donde los estudiantes se parecen entre sí, aplicamos un efecto de diseño deff = 2.0.',
    'Con la fórmula n = (N · Z² · p(1-p) · deff) / ((N-1) · e² + Z² · p(1-p) · deff), el numerador es 22,037 × 3.8416 × 0.21 × 2 ≈ 35,548 y el denominador es (22,036 × 0.000625) + (3.8416 × 0.21 × 2) ≈ 15.39. El resultado es n ≈ 2,310 respuestas válidas. Como dentro del curso-horario no responde el 100 % (la experiencia previa indica ~92.4 % de respuesta efectiva), dividimos 2,310 / 0.924 ≈ 2,500; con los redondeos de cuotas la meta operativa queda en 2,500 encuestas. Verificación: con n = 2,500 el margen de error efectivo retrocede a ±2.39 %.',
    'La muestra se reparte proporcionalmente entre las 15 facultades y, dentro de cada una, por sexo: 30 cuotas en total. Luego se traduce a cursos-horario: cada facultad tiene su propio tamaño de unidad (de 12.9 a 41.4 elegibles en promedio) y su tasa de rendimiento medida (de 0.39 en unidades masivas transversales a 1.00 en facultades pequeñas; 0.53 global). Dividiendo cuota entre elegibles promedio × tasa de rendimiento salen 170 cursos-horario base. Sobre la meta de 2,500 se prepara una sobremuestra del 50 % (techo de 3,750) que se materializa en bolsas de reemplazo seleccionadas con el mismo método.',
    'Los cursos-horario concretos se eligen por muestreo sistemático: dentro de cada facultad se ordenan por nivel, se calcula el salto k = floor(cursos-horario del marco / cursos-horario a coordinar), se elige un arranque al azar y se toma una unidad cada k posiciones. Cada curso-horario conserva su probabilidad de inclusión y su salto k, y recibe un QR propio con identificador, de modo que se sabe de qué unidad vino cada respuesta sin identificar a nadie.',
    'El campo aplicó 194 cursos-horario (los 170 previstos más reemplazos activados) y obtuvo 3,296 respuestas válidas: 27 de las 30 cuotas se sobrecumplieron. El cierre estadístico cuadra cada celda con su meta: el exceso se recorta por selección aleatoria reproducible y las dos celdas faltantes se compensan con pesos de 1.02 y 1.15. La base final tiene 2,471 casos físicos cuya suma de pesos es exactamente 2,500. Del cálculo a la aplicación, cada número quedó trazado: esa es la marca de un buen diseño de muestra de cursos-horario.',
  ],
} as const;
