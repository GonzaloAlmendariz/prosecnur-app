# Exporta la norma de los dos recetarios (PPT moderno y propuesta en Word) a api/inst/estandar/estandar_pulso.json, la fuente única de
# verdad del estilo del motor (ADR 0092). Los valores salen de recetario.R, recetario_piezas.R, recetario_fichas.R, recetario_word_graficos.R
# y recetario_word_identidad.R; si cambian ahí, se cambian aquí y se vuelve a exportar. Uso (desde la raíz del repo):
#   Rscript docs/qa/motor-ppt-2026-10-06/herramientas/exportar_estandar.R [salida.json]
# Sin argumento escribe la fuente de verdad; con uno, una copia (test-estandar-tokens.R la compara con la versionada).
suppressMessages(library(jsonlite))
r3 <- function(x) round(x, 3)

# ---- lámina (recetario.R:17-35, estilo moderno)
W <- 13.333; H <- 7.5; MR <- 0.315; ML0 <- 0.315; ML <- ML0 + 0.18
XC <- ML; AC <- W - MR - ML
geom <- list(unidad = "in", ancho = W, alto = H, margen_izq_borde = ML0, margen_izq = ML, margen_der = MR, titulo_y = 0.355, titulo_sube_dos_lineas = 0.139,
             zona_datos_y0 = 1.65, zona_datos_y1 = 6.42, contenido_y1 = 6.72, leyenda_y = 6.42, base_y = 6.88,
             ancho_contenido = r3(AC), ancho_titulo = 10.8, separacion_paneles = 0.5, columna_top_two_box = 1.0, aire_cifra_chica = 0.36,
             likert = list(x_premisa = ML, ancho_premisa = 3.0, x_actor = 3.45, ancho_actor = 1.5, x_barra = 5.2, ancho_barra = 6.2, x_top_two_box = 11.5),
             # K15: la cifra de las láminas de composición es la pieza `cifra()` (recetario_piezas.R:51-56): valor de 0.62,
             # rótulo debajo (0.3), detalle en +0.9 (0.26); ocupa 1.15 y sus separadores van de y + 0.05 a y + 1.2 (p171).
             cifra_pieza = list(valor_h = 0.62, rotulo_dy = 0.62, rotulo_h = 0.3, detalle_dy = 0.9, detalle_h = 0.26, alto = 1.15, separador_dy = 0.05))
tipografia_ppt <- list(unidad = "pt", titulo = 24, antetitulo = 10, subtitulo = 16, pregunta = 13, cifra = 14, cifra_fuera = 12, leyenda = 12,
                       # Láminas de escala (Gonzalo, 2026-12-22, "Letra mayor"): enunciado, público y leyenda.
                       enunciado = 14, actor = 13, leyenda_escala = 14,
                       # Rótulo de cada categoría en barras, columnas y circulares (el `actor` es el público de la escala).
                       rotulo_categoria = 12,
                       # Ronda 2 de CCSS 2026 (1e2ed05dd): rótulo de cada barra (se reduce si no cabe), rótulos de tema de los
                       # resúmenes por capítulo y del ejecutivo, y texto de las láminas de lectura.
                       rotulo_barra = 14, resumen_capitulo = 10, resumen_ejecutivo_capitulo = 11,
                       base = 11, n = 11, cuerpo = 14, narrativa = 15, lectura = 18, cifra_destacada = 34, rotulo_top_two_box = 12,
                       # Piso de las cifras tras el paso de letra del cliente (K13 en el PPT, como `grafico_minimo` en el Word) y la
                       # portada del recetario (lámina 23 y sus variantes 24 «izquierda» y 25 «banda», lamina_identidad.R).
                       # Encargo de la portada a 20 pt en varias líneas y fecha al pie (lamina_portada_pie.R), ronda 2 de CCSS 2026.
                       cifra_minimo = 8, portada_rotulo = 13, portada_titulo = 30, portada_encargo = 20, portada_fecha = 18,
                       portada_encargo_izquierda = 20, portada_fecha_izquierda = 14, portada_encargo_banda = 15, portada_fecha_banda = 13,
                       portada_fecha_pie = 16,
                       fuente = "Arial")
colores <- list(coral = "#CA5651", azul = "#081F5C", tenue = "#8E9DBD", texto_suave = "#5A6480", texto_tenue = "#5A6480", no_sustantivo = "#8A93A8", filete = "#D5D9DF",
                cebra = "#E9ECF1", fondo = "#F2F2F2", verde_top_two_box = "#3B7A2A", naranja_bottom_two_box = "#B4541F", naranja_bottom_two_box_texto = "#A44A1F", azul_medio = "#4F7FAF",
                azul_rango = "#B9C5DC",   # caja del 50 % central (boxplot) y barra del rango (media y rango), recetario_m3b.R
                anillo_radar = "#C9CED8",   # anillos del radar, recetario_m3c.R:82
                mapa_aplicada = "#2F4B7C", mapa_medio = "#9FB1D1", mapa_fuera = "#E2E6EC", mapa_borde = "#B8C2D3",   # mapas, recetario_m3e.R:85
                numero_fondo = "#DCE2EC", banda_clara = "#E3E7EF",   # separadores C y subcapítulo 3 (recetario-moderna.pptx, láminas 54 y 57)
                fondo_destacado = "#F8E3E2",   # cuadrante destacado de la matriz de cuadrantes (lámina 91)
                # Tarjetas de diferencias (ADR 0129, propuesta P08): borde y fondo al 99 %, borde, fondo y barra al 95 %
                # (punteado), la fila del total y el verde del encabezado del acuerdo.
                tarjeta_borde = "#D9DEE8", tarjeta_fondo = "#FFFFFF", tarjeta_fondo_95 = "#F8F9FB", tarjeta_borde_95 = "#3A6591",
                tarjeta_barra_95 = "#6F8FC4", tarjeta_total = "#B7BECC", tarjeta_barra_neutra = "#C3CFE2", verde_acuerdo = "#3B7A2A",
                # Mapas de distribución (especificación aprobada de las láminas de variables geográficas, CCSS 2026-11-03;
                # graficos_mapa_distribucion_*.R): clases ColorBrewer Blues (cinco; la de cuatro cambia la tercera), áreas sin
                # casos, el borde entre áreas (gris oscuro, y blanco sobre las clases oscuras: revisión v7, lámina 11), mar,
                # tierra de contexto, el punto de referencia, el rayado de otra respuesta del filtro y la lista con su pista.
                mapa_clase_1 = "#C6DBEF", mapa_clase_2 = "#9ECAE1", mapa_clase_3 = "#6BAED6", mapa_clase_4 = "#3182BD",
                mapa_clase_5 = "#08519C", mapa_clase4_3 = "#4292C6", mapa_vacio = "#FAF9F6", mapa_vacio_borde = "#C9CED6",
                mapa_punto = "#C8463D", mapa_borde_area = "#5A6478", mapa_borde_area_oscura = "#FFFFFF", mapa_contorno = "#8E98A8",
                mapa_mar = "#E6EEF5", mapa_oceano = "#7A8AA0", mapa_tierra = "#EEECE7", mapa_tierra_borde = "#D9D5CD",
                mapa_pais = "#A39E94", mapa_texto = "#14213D", mapa_guia = "#3C4658", mapa_otra = "#E4E7EC",
                mapa_otra_raya = "#B3BAC6", mapa_pista = "#EDEFF3", mapa_otros_barra = "#AEB5C1", mapa_otros_texto = "#6B7486",
                mapa_tarjeta_borde = "#DDE1E7", mapa_zona_texto = "#2A3448", mapa_zona_filete = "#E3E6EB")
# `uso` es la regla de cada paleta tal como la lee la lámina «Los colores y lo que significan» del catálogo
# (lamina_estandar_paleta.R): la constitución dice el color y su regla en el mismo sitio (Gonzalo, 2026-10-27).
paletas <- list(
  likert = list(colores = c("#F4B183", "#FFD965", "#ADD493", "#70AD47", "#BFBFBF"), rotulos = c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo", "Sin información"),
                uso = "De lo negativo a lo positivo, siempre en ese orden. Lo negativo va en naranja, nunca en rojo; Sin información va al final y en gris."),
  likert_neutro = list(colores = c("#F4B183", "#FFD965", "#D9D9D9", "#ADD493", "#70AD47"),
                       rotulos = c("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"),
                       uso = "La escala de cinco pasos lleva el punto neutro en gris, al centro."),
  dicotomica = list(colores = c("#081F5C", "#9DC3E6"), rotulos = c("Sí", "No"),
                    uso = "Sí en azul oscuro y No en celeste, en todas las láminas; también cualquier lista de dos opciones."),
  # Lugares de una pregunta de ordenamiento (graficador_ranking.R, lamina_ranking.R): la rampa entre los dos extremos.
  ranking = list(colores = c("#081F5C", "#9DC3E6"), sin_ubicar = "#E3E7EF",
                 uso = "Lugares de una pregunta de ordenamiento: el primer lugar en azul oscuro y cada lugar siguiente más claro, hasta el celeste del último; quienes no ubicaron la opción, en gris claro."),
  # Lo que el motor pone a las porciones de más de dos categorías sin paleta propia (lamina_circulares.R, `.lam_colores_pie`)
  # y lo que la app sugiere a una lista nominal (paletasSugeridas.ts): la rampa de azules de la marca (Gonzalo, 2026-10-27:
  # «manda el JSON»).
  categorica = list(colores = c("#081F5C", "#4F7FAF", "#8E9DBD", "#B9C5DC", "#8A93A8"),
                    uso = "Categorías sin orden con más de dos opciones: la rampa de azules de la marca, de la más a la menos elegida."),
  actores = list(colores = c(Docentes = "#0B4F8C", Estudiantes = "#2A9D8F", Egresados = "#E9C46A", Autoridades = "#8E9DBD", Administrativos = "#081F5C", Empleadores = "#9DC3E6"),
                 rotulos = c("Docentes", "Estudiantes", "Egresados", "Autoridades", "Administrativos", "Empleadores"),
                 uso = "Cada público conserva su color en todo el informe; si el nombre ya está junto a la barra, no necesita color."),
  # Cinco líneas o más en una serie (graficador_serie_temporal.R): colores ya usados por públicos y grupos, separados en tono.
  lineas = list(colores = c("#081F5C", "#2A9D8F", "#C8742B", "#7B5BA6", "#9DC3E6", "#E9C46A", "#8A93A8", "#B4506B"),
                uso = "Serie con cinco líneas o más: cada línea con un color distinto, porque la rampa de azules no las separa."),
  # Grupos de un mismo público en el contraste de puntos del resumen ejecutivo (ADR 0134/0135).
  grupos = list(colores = c("#0B4F8C", "#C8742B", "#2A9D8F", "#7B5BA6"),
                uso = "Grupos de un mismo público en un contraste de puntos (dedicación, pertenencia, ciclo): cada grupo con su color y su forma, que lo distinguen también impreso en blanco y negro."),
  categorias = list(mayor = "#081F5C", resto = "#8E9DBD", residual = "#8A93A8",
                    rotulos = list(mayor = "La más elegida", resto = "Las demás", residual = "No sabe, Otros"),
                    uso = "Barras de una serie: la mayor en azul; las demás en el tono de apoyo; No sabe, Otros y similares al final en gris azulado."),
  # El semáforo de Analítica › Dimensiones, el que ve el analista, para todo el motor: chips del boxplot y de media y
  # rango, comparativo Top Two Box y su tendencia (Gonzalo, 2026-10-27, P10). Antes había tres semáforos distintos.
  semaforo = list(rojo = "#D84B55", ambar = "#E0B44C", verde = "#3A9A5B",
                  rotulos = list(rojo = "Bajo", ambar = "Medio", verde = "Alto"),
                  uso = "Indicadores con umbral: bajo en rojo, medio en ámbar y alto en verde; la tendencia que sube va en verde y la que baja en rojo."),
  calor = list(desde = "#EEF2F8", hasta = "#2F4B7C", rango = c(80, 100),
               # Cinco tramos en vez de degradado (recetario_m3d.R:21-23, C30): todos pasan 4.5:1 con su texto.
               tramos = c("#EEF2F8", "#C9D3E6", "#9FB1D1", "#4F6A9A", "#2F4B7C"),
               uso = "Tablas de calor: cinco tramos del claro al oscuro, todos legibles con su texto."),
  # La alternativa Likert del mapa de calor (Gonzalo, 2026-12-20): de naranja a verde con un crema claro al centro; el
  # gris de likert_neutro hacía ver apagado el color continuo.
  calor_likert = list(tramos = c("#E98A5B", "#F5BD4F", "#F1E3A0", "#9DCC73", "#4C9A3B"),
                      uso = "Tablas de calor con la paleta Likert: de naranja (lo más bajo) a verde (lo más alto), legibles con su texto."),
  mapa = list(clases = c("#C9D5EA", "#8EA3C6", "#4F6B9E", "#081F5C"), fuera = "#E2E6EC",
              uso = "Mapas de cobertura: cuatro clases del claro al oscuro; lo que queda fuera del marco, en gris."))
grosor <- list(unidad = "in", nota = "por número de filas de la lámina; la barra no adelgaza por cifras chicas, la fila gana aire",
  # Piso de grosor de la barra de escala en cm (ADR 0164: el informe puede subirlo, nunca bajarlo).
  piso_escala_cm = 1.12,
  # Piso de la barra de escala dentro de un panel (media lámina), en cm: el mínimo de Contabilidad (lám. 18, 19 y 21:
  # 0,66 cm). El de la escala, 1,12 cm, no cabe en media lámina (Gonzalo, 2026-10-29: «0,66 cm, como Conta»).
  piso_panel_cm = 0.66,
  escala_apilada = list(list(filas_hasta = 2, grosor = 0.50), list(filas_hasta = 3, grosor = 0.48), list(filas_hasta = 6, grosor = 0.44), list(filas_hasta = 9, grosor = 0.38), list(filas_hasta = 999, grosor = 0.32)),
  categorias = list(list(filas_hasta = 3, grosor = 0.26), list(filas_hasta = 6, grosor = 0.28), list(filas_hasta = 7, grosor = 0.30), list(filas_hasta = 999, grosor = 0.32)))
# Composición de las láminas de escala (Sí/No, multilista, filtro): las medidas que el motor decide y que se midieron sobre
# el informe de Contabilidad del motor anterior (GOAL docs/qa/goal-estandar-composicion-2026-10-29.md). Todo en pulgadas.
composicion <- list(unidad = "in",
  # Reparto del alto de una lámina de escala (ADR 0164, lamina_escala_reparto.R). Cada aire tiene su valor preferido y su
  # mínimo: cuando falta alto todos ceden a la vez, en la misma proporción; cuando sobra, crecen hasta su tope.
  reparto = list(
    grosor_cm = list(list(barras_hasta = 4, cm = 1.30), list(barras_hasta = 999, cm = 1.12)),   # Gonzalo, 2026-12-22: "que se engrosen pero poco"
    publicos = list(desde = 8, cm = 0.95),   # única excepción: una afirmación entre ocho o nueve públicos (Gonzalo, 2026-12-20)
    entre_barras = list(preferido = 0.16, minimo = 0.10),          # entre dos barras del mismo tema
    entre_barras_sueltas = list(preferido = 0.16, minimo = 0),     # lo que se suma si cada tema tiene una sola barra
    entre_temas = list(preferido = 0.26, minimo = 0.10),           # lo que se suma entre temas de varias barras
    entre_temas_visible = 0.56,                                    # de la última barra de un tema a la primera del siguiente: 1.42 cm; si no caben, la lámina se parte (B2 de verificar_mazo pide 1.40)
    entre_textos = list(preferido = 0.22, minimo = 0.06),          # entre dos enunciados largos
    entre_textos_visible = 0.12,                                   # los mismos, si cada afirmación lleva varios públicos: 0.30 cm
    cifra_chica = list(preferido = 0.36, con_guia = 0.26, margen = 0.04),   # sobre una barra con una cifra fuera de su tramo; por debajo de `con_guia` va sin guía
    bajo_cabecera = 0.22,                                          # del título y subtítulo de la lámina a la zona de las barras
    primera = list(preferido = 0.10, minimo = 0),                  # la primera barra bajo el rótulo Top Two Box
    primera_con_chica = list(preferido = 0.18, minimo = 0.04),     # la misma, si lleva una cifra chica encima
    bajo_titulo_con_box = list(preferido = 0.35, minimo = 0.25), bajo_titulo = list(preferido = 0.10, minimo = 0.06),
    entre_bloques = list(preferido = 0.40, minimo = 0.14),         # más que entre dos barras: el título es del bloque de abajo
    sobre_leyenda = list(preferido = 0.45, minimo = 0.14),
    entre_barras_tope = 0.65, entre_temas_tope = 0.75),            # hasta dónde crece el aire cuando sobra alto
  escala = list(
    aire_leyenda_solo = 0.55,        # de la barra a la leyenda en la lámina de una sola afirmación (recetario 216)
    rotulo_box_sobre = 0.45,         # el rótulo TOP TWO BOX sobre el inicio de la franja de barras
    columna_box = 1.5, columna_box_con_btb = 1.55),   # ancho de la columna Top/Bottom Two Box
  filtro = list(                     # pregunta filtro y subpregunta (lamina_filtro_sub.R; PPT 23 de Renzo, p193)
    columna_box = 1.3,               # columna Top Two Box de la barra del filtro y de la subpregunta
    rotulo_box_sobre = 0.4,          # el rótulo TOP TWO BOX sobre la barra de la subpregunta
    cifra_pt = 26, cifra_pt_bateria = 20,   # cifras de la dicotomía filtro; con una batería abajo, compacta
    grosor = 0.42, grosor_bateria = 0.32,   # grosor de esa dicotomía
    aire_sub = 0.75, aire_sub_bateria = 0.5,   # de la dicotomía a la subpregunta
    # Como Conta (su lámina 34, lamina_filtro_sub_conta.R): barra de 0,71, leyenda a 0,45 de su barra, 2,78 de barra a barra
    conta_grosor = 0.71, conta_aire_leyenda = 0.45, conta_y = 0.25, conta_paso = 2.78),
  filas = list(                      # la escala en filas, con Total o Bottom Two Box (recetario, lámina 77)
    ancho_rotulo = 1.8,              # columna de los rótulos de fila
    lineas_max = 2),                 # premisas de a lo más estas líneas en esa columna pueden ir en filas
  # La tabla de datos al costado de líneas y puntos o del radar (lamina_tabla_costado.R; la de la lámina 90) y la tabla
  # nativa genérica del camino general. Letra en pt; `relleno_pt`, el margen interno de la celda.
  tabla_costado = list(col1 = 2.2, col = 1.15, fila = 0.5, fila_min = 0.4, hueco = 0.3, hueco_v = 0.2,
                       min_graf_w = 3.6, dy = 0.6, cuerpo_pt = 13, enc_pt = 12, relleno_pt = 12),
  # La tabla al costado del radar: franja de color por público y leyenda debajo (Gonzalo, 2026-12-22; lamina_radar_costado.R
  # y lamina_radar_tabla_franja.R). `pasos`, de la letra mayor a la menor: letra, columna de cada público y la de criterios.
  tabla_radar = list(pasos = list(list(pt = 15, col = 0.95, col1 = 2.3), list(pt = 14, col = 0.9, col1 = 2.2), list(pt = 14, col = 0.8, col1 = 2.0),
                                  list(pt = 13, col = 0.75, col1 = 1.9), list(pt = 12, col = 0.7, col1 = 1.8)),
                     col1_max = 3.0, fila = 0.5, aire_celda = 0.12, relleno = 0.08, franja = 0.07, bajo_franja = 0.02, sobre_leyenda = 0.16,
                     bajo_titulo = 0.35, cebra = "#E4E7EE"),
  tabla_general = list(col1 = 2.2, col = 1.15, fila = 0.42, cuerpo_pt = 12, enc_pt = 12, relleno_pt = 14),
  multilista = list(                 # varios bloques en una lámina (lamina_multilista.R; recetario p144)
    rotulo_box_sobre = 0.37),        # el rótulo TOP TWO BOX sobre la franja de un bloque con título (p144)
  panel_escala = list(               # la escala junto a otro gráfico (lamina_panel_escala.R; Gonzalo, 2026-12-23)
    ancho_desde = 10,                # desde este ancho (in) el panel ocupa toda la lámina y se dibuja como la lámina de escala
    alto_desde = 3.5,                # y desde este alto (in) la fila crece con el alto del panel
    letra_ancho_pt = list(13, 12, 11), letra_pt = list(12, 11.5, 11, 10.5), columna_min = 1.6, columna_max = 2.2, columna_frac = 0.4,
    fila_max = list(1, 0.95, 0.9), grosor_max_cm = 1.12, grosor_frac = 0.6,
    aire = 0.14, aire_cifra_chica = 0.2, entre_enunciados = 0.12, cabecera = 0.4,
    columna_corta = 1.2, lineas_max = 6, barra_min = 1.8,          # no cabe un enunciado de más líneas ni una barra más corta (in)
    entre_bloques = 0.16, entre_bloques_tope = 0.5, publico_min = 1.5, publico_max = 2.2),   # varias afirmaciones por público (lamina_panel_grupos.R)
  barras_rotulos = list(             # columna de rótulos de las barras categóricas (lamina_barras_ancho.R; Gonzalo, 2026-12-23)
    columna = c(0.35, 0.4, 0.45),    # fracción del ancho útil: primero 35 %; si no caben ni a 12 pt, hasta 45 %
    columna_max = 0.7, paso = 0.025, # pasado el 45 %, a 12 pt y lo justo para que cada rótulo quepa en su fila
    aire_lineas = list(preferido = 0.07, minimo = 0.03),   # entre un rótulo de dos o tres líneas y el de la fila vecina (in)
    sobre_fila = 1.25),   # un rótulo partido entre dos de una línea pasa de su fila hasta esta proporción
  barras_paneles = list(             # barras de varias series: agrupadas o un panel por serie (lamina_barras_series_paneles.R; Gonzalo, 2026-12-23)
    barra_min = 0.17,                # barra agrupada más delgada (in); por debajo, un panel por serie
    aire_cifras = 0.045, alto_numero = 0.73,   # aire entre dos cifras vecinas (in) y alto de un número por unidad de cuerpo
    rotulo_pt = c(14, 13.5, 13, 12.5, 12, 11.5, 11), columna = c(0.3, 0.35, 0.4), rotulo_min = 1.4, aire_lineas = 0.06,
    cifra_pt = 12, sep_cifra = 0.06, barra_larga_min = 0.7,   # largo de una barra al 100 % en el panel más angosto (in)
    nombre_pt = 13, sobre_franja = 0.04, franja = 0.07, bajo_franja = 0.06,
    entre = 0.22, sep_rotulo = 0.08, fila_max = 0.8, aire_fila = 0.24, barra_max = 0.44, barra_frac = 0.6),
  escala_unica = list(               # una pregunta de escala con un solo público, en la lámina entera (lamina_escala_categorias.R)
    forma = "categorias",            # "categorias": una barra por categoría con la llave del box; "apilada": una sola barra
    texto_pt = 20, alto_texto = 0.65, fila_max = 0.86, fila_min = 0.42, barra_frac = 0.62, columna_min = 1.6, columna_max = 0.4, llave = 0.32),
  serie_tabla = list(                # serie con más líneas de las que admiten cifras junto al punto (in; pt) (lamina_serie_tabla.R)
    nombre_pt = c(12, 11.5, 11), nombre_max = 4.8, marca = 0.42, cifra_pt = 12, fila = 0.29, grafico_comodo = 2, grafico_min = 1.6),
  numericos_muchos = list(           # promedio por grupo en filas y reparto en láminas (in; pt) (lamina_numericos_muchos.R)
    laminas_max = 4, sobre_filas = 0.35, fila_max = 0.62, fila_min = 0.28, rotulo_pt = c(13, 12, 11), columna = c(0.3, 0.35, 0.4), columna_densa = 4.6,
    barra_max = 0.36, barra_frac = 0.62, barra_larga_min = 3),
  cifra_sola = list(valor = 96, valor_min = 40, rotulo = 24, detalle = 14, aire = 0.08, ancho_rotulo = 0.7),   # una cifra en su lámina (pt; in) (lamina_cifra_sola.R)
  texto_lado = list(escala_min = 0.85),   # un gráfico achicado por debajo de esto junto a su texto: el texto va arriba (lamina_texto_arriba.R)
  barra_pista = list(                # la barra sobre su fondo gris (lamina_barras_pista.R; Gonzalo, 2026-12-23)
    cifra_fuera_hasta = 0.5,         # con esta fracción del ancho de la lámina o menos, la cifra va a la derecha del fondo
    cifra_fuera_junto = 0.65,        # y hasta esta, si otro gráfico de barras de la misma lámina ya la lleva ahí
    aire_cifra = 0.1),               # del fin del fondo a la columna de cifras (in)
  inicio = list(corto = 3.6,         # dónde empieza el gráfico, el mismo en todas las láminas (lamina_inicio.R; Gonzalo, 2026-12-29)
    minimo = 3.9, maximo = 6.5,      # lo que puede elegir el informe (in desde el borde de la lámina)
    pasos = c(0, 0.6, 1.2),          # cuánto se corre si un rótulo no entra
    aire = 0.12),                    # entre los rótulos y el gráfico
  rotulo_niveles = list(             # el nombre y debajo su explicación (lamina_rotulo_niveles.R; Gonzalo, 2026-12-29)
    nombre_pt = c(14, 13, 12), nota_pt = c(11, 10),   # la explicación baja solo si ningún cuerpo del nombre entra con 11
    aire = 0.1,                      # entre un rótulo y el siguiente (in)
    nota_larga = 20),                # letras desde las que una explicación va debajo sin pedirlo
  perfil = list(                     # paneles de las láminas de perfil y mixtas, como Conta (lamina_perfil_panel.R; ítems 18–20)
    titulo_pt = 16,                  # pregunta del panel, centrada
    rotulo_pt = c(13, 12.5, 12, 11.5, 11),   # categoría: 13 pt y baja medio punto sólo si así quedan más paneles nativos
    rotulo_pt_con_tarjetas = c(10.5, 10),   # ADR 0129 §6: con tarjetas debajo del gráfico, el panel puede bajar a 10 pt
    columna_ancha_desde = 6.3, columna_ancha = 0.42,   # un gráfico con texto al lado (más de media lámina): su columna de rótulos (Gonzalo, 2026-12-23)
    grosor_max_cm = 0.99,            # la barra más gruesa de Conta (el piso es piso_panel_cm)
    grosor_frac = 0.7,               # fracción de la fila que ocupa la barra
    aire_fila = 0.06,                # aire mínimo entre dos barras
    aire_titulo = 0.18,              # de la pregunta (o su público) a la primera barra
    margen_inf = 0.03,               # bajo la última barra
    # O4 ola 3 (lamina_perfil_alto.R): si un panel no cabe, el bloque sube hasta aquí bajo un título corto, nunca sobre
    # la cabecera, y deja este aire bajo el título.
    zona_y0_min = 1.15,
    aire_bajo_titulo = 0.28),
  pie = list(base_x = 0.495, base_y = 7.06, base_negrita = FALSE, base_ancho = 10.5, capitulo_max = 4.5),   # «Base:» alineada con el título, folio y capítulo, en el texto secundario (Gonzalo, 2026-12-29)
  portada_plantilla = list(         # encargo y fecha de la portada sobre «Title Slide», como Conta (ítem 26; lamina_portada_plantilla.R)
    encargo = list(left = 3.30, top = 5.50, width = 6.75, height = 0.56), fecha = list(left = 9.17, top = 6.21, width = 3.06, height = 0.40),
    encargo_pt = 18, fecha_pt = 18),
  llenar = list(                     # la lámina con alto de sobra
    piso_leyenda = 0.32,             # la leyenda de una fila no baja de base_y menos esto
    grosor = list(list(filas_hasta = 2, grosor = 0.70), list(filas_hasta = 3, grosor = 0.66), list(filas_hasta = 4, grosor = 0.58),
                  list(filas_hasta = 6, grosor = 0.51), list(filas_hasta = 9, grosor = 0.38), list(filas_hasta = 999, grosor = 0.32))))
reglas <- list(
  leyenda = "centrada en todo el bloque, incluida la columna Top Two Box; en mapas, al lado y centrada en vertical",
  cifras_chicas = "si no caben en su segmento suben con una guía, separadas 0.46 in entre sí; la fila gana aire_cifra_chica",
  orden_escala = "de lo negativo a lo positivo; Sin información y No he usado el servicio al final y en gris",
  orden_categorias = "de la más elegida a la menos elegida; Otros, Ninguna, No sabe y Prefiero no responder al final",
  categoria_mayor = "la mayor en azul y en negrita; las demás en el tono de apoyo",
  texto_sobre_color = "blanco o azul, el que más contraste",
  base_chica = "con menos de 30 casos, todas las filas del bloque dicen «x de y»",
  redondeo = "resto mayor: cada barra suma 100",
  coral = "sólo en títulos y en el filete de la narrativa")

# ---- tipos de lámina (recetario_fichas.R:5-33), ranuras en pulgadas
xS <- XC; xE <- W - MR; aw <- xE - xS; h1 <- 4.6; h2 <- 2.2; y1 <- 1.65; y2 <- 4.05; w2 <- (aw - 0.5) / 2; x2 <- xS + w2 + 0.5; w3 <- (aw - 1.0) / 3
# K15: las láminas de cinco y seis gráficos (p164, p166) usan calles de 0.4 (columnas de 3.908); la de cifras lateral (p169),
# columnas de 4.312 con calles de 0.45 tras la columna de cifras de 3.0 y su calle de 0.45.
w3b <- (aw - 0.8) / 3; wc21 <- (xE - (xS + 3.0 + 0.45) - 0.45) / 2
R <- function(tipo, x, y, w, h) list(tipo = tipo, x = r3(x), y = r3(y), w = r3(w), h = r3(h))
G <- function(...) R("grafico", ...); Tx <- function(...) R("texto", ...); Ci <- function(...) R("cifras", ...)
fam <- function(escala, cifra, rot, barra) list(escala = escala, cifra_pt = cifra, rotulo_pt = rot, barra_in = barra)
f1 <- fam(1, 14, 12, 0.42); fT <- fam(0.6, 14, 12, 0.36); f2 <- fam(0.48, 13, 11.5, 0.34); f3 <- fam(0.4, 12, 11, 0.26); fP <- fam(0.3, 12, 10.5, 0.22)
tipo <- function(id, nombre, layout, ranuras, familia, uso, cifras = NULL) { t <- list(id = id, nombre = nombre, layout = layout, ranuras = ranuras, familia = familia, uso = uso); if (!is.null(cifras)) t$cifras <- cifras; t }
tipos <- list(
  tipo("p_slide_1_grafico", "Un gráfico", "Graficos", list(G(xS, y1, aw, h1)), f1, "Un gráfico a todo el ancho"),
  tipo("p_slide_1_grafico_narrativo", "Un gráfico con narrativa", "1_Grafico_narrativo", list(Tx(xS, y1, aw, 0.8), G(xS, 2.6, aw, 3.7)), f1, "Un gráfico con un bloque de texto encima"),
  # K15: p128 dibuja el gráfico hasta 9.095 y el texto desde su filete de acento en 9.55
  tipo("p_slide_grafico_texto_derecha", "Gráfico con texto a la derecha", "right_grafico_texto", list(G(xS, y1, 8.6, h1), Tx(9.55, 2.45, xE - 9.55, 3.4)), fT, "El gráfico a la izquierda y el texto a la derecha"),
  # K15: p130: texto con filete en 0.495 (caja hasta 3.945); gráfico desde 4.55, pregunta en 1.75
  tipo("p_slide_grafico_texto_izquierda", "Gráfico con texto a la izquierda", "left_grafico_texto", list(Tx(xS, 2.05, 3.45, 3.4), G(4.55, 1.75, 8.4, 6.25 - 1.75)), fT, "El texto a la izquierda y el gráfico a la derecha"),
  tipo("p_slide_texto", "Texto", "Title and Content", list(Tx(xS, y1, aw, h1)), NULL, "Título, párrafo y viñetas"),
  tipo("p_slide_2_graficos", "Dos gráficos", "Graficos_2columnas", list(G(xS, y1, w2, h1), G(x2, y1, w2, h1)), f2, "Dos gráficos del mismo tamaño en dos columnas"),
  tipo("p_slide_2_graficos_narrativo", "Dos gráficos con narrativa", "1_Graficos_2columnas_narrativo", list(Tx(xS, y1, aw, 0.8), G(xS, 2.6, w2, 3.7), G(x2, 2.6, w2, 3.7)), f2, "Dos columnas con un bloque de texto encima"),
  # 2026-11-09 (Gonzalo, "Estos aún no se ven bien"): p140 y p142 apilaban los dos gráficos; ahora van lado a lado, como
  # las fichas del recetario (recetario_fichas.R): texto de 3.5 in y gráficos de 4.2 in (4.1 en la de texto a la derecha).
  tipo("p_slide_2_graficos_texto_izquierda", "Dos gráficos con texto a la izquierda", "left_2graficos_texto", list(Tx(xS, 1.9, 3.5, 3.0), G(4.4, y1, 4.2, h1), G(8.85, y1, xE - 8.85, h1)), f3, "El texto a la izquierda y dos gráficos al lado"),
  tipo("p_slide_2_graficos_texto_derecha", "Dos gráficos con texto a la derecha", "right_2graficos_texto", list(G(xS, y1, 4.1, h1), G(4.85, y1, 4.1, h1), Tx(9.25, 1.9, xE - 9.25, 3.0)), f3, "Dos gráficos y el texto a la derecha"),
  # 2026-12-29: un público en cuatro preguntas, una a lo ancho y tres debajo.
  tipo("p_slide_resumen_publico", "Resumen de un público", "4_paneles", c(list(G(xS, 1.6, aw, 1.85)), Map(function(x, w) G(x, 3.75, w, 2.5), c(0.495, 4.819, 9.144), c(3.874, 3.875, 3.874))), f3, "Cuatro preguntas de un público, una a lo ancho arriba"),
  tipo("p_slide_2_graficos_vertical", "Dos gráficos apilados", "graficos_2_vertical", list(G(xS, y1, aw, h2), G(xS, y2, aw, h2)), fam(1, 14, 12, 0.30), "Dos gráficos apilados con una sola leyenda"),
  # K15: p146: principal de 8.4 y apoyo desde 9.35, preguntas en 1.6
  tipo("p_slide_2_graficos_asimetrico", "Gráfico principal y de apoyo", "graficos_2_asimetrico", list(G(xS, 1.6, 8.4, 6.25 - 1.6), G(9.35, 1.6, xE - 9.35, 6.25 - 1.6)), fam(0.65, 14, 12, 0.36), "Un gráfico ancho y otro angosto al lado"),
  tipo("p_slide_3_graficos_2mas1", "Tres gráficos, dos apilados y uno alto", "graficos_3_2mas1", list(G(xS, y1, w2, h2), G(xS, y2, w2, h2), G(x2, y1, w2, h1)), f3, "Dos apilados a la izquierda y uno alto"),
  # K15: p151: filete en 3.5 y el de abajo desde 3.7 (lo que ya dibuja el motor, lamina_mixtas.R)
  tipo("p_slide_3_graficos_1mas2", "Tres gráficos, uno alto y dos apilados", "graficos_3_1mas2", list(G(xS, y1, w2, h1), G(x2, y1, w2, 3.5 - 0.2 - y1), G(x2, 3.7, w2, 6.25 - 3.7)), f3, "Uno alto a la izquierda y dos apilados"),
  # K15: p154: el ancho desde 1.6, filete en 4.05 y los de abajo desde 4.2 (lo que ya dibuja el motor)
  tipo("p_slide_3_graficos_1arriba", "Tres gráficos, uno ancho arriba", "graficos_3_1arriba", list(G(xS, 1.6, aw, 4.05 - 0.2 - 1.6), G(xS, 4.2, w2, 6.25 - 4.2), G(x2, 4.2, w2, 6.25 - 4.2)), f3, "Uno a lo ancho arriba y dos debajo"),
  tipo("p_slide_3_graficos_fila", "Tres gráficos en fila", "graficos_3_fila", list(G(xS, y1, w3, h1), G(xS + w3 + 0.5, y1, w3, h1), G(xS + 2 * (w3 + 0.5), y1, w3, h1)), f3, "Tres gráficos del mismo ancho en fila"),
  # K15: p158: franjas cada 1.68 in con filetes en 3.03 y 4.71
  tipo("p_slide_3_graficos_poblacion_tira", "Tres gráficos en tira", "poblacion_3_tira", list(G(xS, y1, aw, 3.03 - 0.2 - y1), G(xS, 3.33, aw, 4.71 - 0.2 - 3.33), G(xS, 5.01, aw, 6.25 - 5.01)), fam(1, 14, 12, 0.30), "Tres gráficos anchos, uno sobre otro"),
  # Corona (decisión de Gonzalo, 2026-10-10: «manda el recetario»): las ranuras que dibuja la lámina 160
  # (recetario_m2c.R, «Perfil del docente»): dos arriba lado a lado con 0.8 in de calle, filete vertical hasta 3.8,
  # filete horizontal en 4.0 y el panel ancho de abajo desde 4.2 hasta su última fila (6.37). La ficha 159 aún las
  # dibuja como dos apilados + uno alto.
  tipo("p_slide_3_graficos_poblacion_corona", "Tres gráficos en corona", "poblacion_3_corona", list(G(xS, y1, (aw - 0.8) / 2, 2.15), G(xS + (aw - 0.8) / 2 + 0.8, y1, (aw - 0.8) / 2, 2.15), G(xS, y1 + 2.55, aw, 2.17)), f3, "Dos arriba y uno a lo ancho debajo"),
  # K15: p162: filete en 4.16 y la fila de abajo en 4.36 (lo que ya dibuja el motor nativo)
  tipo("p_slide_4_graficos", "Cuatro gráficos", "4_paneles", list(G(xS, y1, w2, 4.16 - 0.2 - y1), G(x2, y1, w2, 4.16 - 0.2 - y1), G(xS, 4.36, w2, 6.25 - 4.36), G(x2, 4.36, w2, 6.25 - 4.36)), f3, "Cuatro gráficos en dos filas de dos"),
  # K15: p164: tres arriba de 3.908 con calle de 0.4; dos abajo de 5.862 con calle de 0.8 (como la corona), filete en 4.135
  tipo("p_slide_5_graficos_poblacion", "Cinco gráficos", "poblacion_5", list(G(xS, y1, w3b, 4.135 - 0.2 - y1), G(xS + w3b + 0.4, y1, w3b, 4.135 - 0.2 - y1), G(xS + 2 * (w3b + 0.4), y1, w3b, 4.135 - 0.2 - y1), G(xS, 4.335, (aw - 0.8) / 2, 6.25 - 4.335), G(xS + (aw - 0.8) / 2 + 0.8, 4.335, (aw - 0.8) / 2, 6.25 - 4.335)), fP, "Tres gráficos arriba y dos debajo"),
  # K15: p166: columnas de 3.908 con calle de 0.4; filete en 4.05 y la fila de abajo en 4.5
  tipo("p_slide_6_graficos_poblacion", "Seis gráficos", "poblacion_6", list(G(xS, y1, w3b, 4.05 - 0.2 - y1), G(xS + w3b + 0.4, y1, w3b, 4.05 - 0.2 - y1), G(xS + 2 * (w3b + 0.4), y1, w3b, 4.05 - 0.2 - y1), G(xS, 4.5, w3b, 6.25 - 4.5), G(xS + w3b + 0.4, 4.5, w3b, 6.25 - 4.5), G(xS + 2 * (w3b + 0.4), 4.5, w3b, 6.25 - 4.5)), fP, "Seis gráficos en dos filas de tres"),
  # K15: p169: cifras de 3.0, filetes en 3.715 y 8.487, columnas de 4.312 desde 3.945 y 8.707; filete horizontal en 3.6
  tipo("p_slide_3_graficos_poblacion_cifras", "Cifras en columna lateral", "poblacion_3_cifras", list(Ci(xS, y1, 3.0, h1), G(3.945, y1, wc21, 3.6 - 0.2 - y1), G(3.945, 3.75, wc21, 6.25 - 3.75), G(3.945 + wc21 + 0.45, y1, wc21, h1)), fP, "Una columna de cifras y tres gráficos", cifras = list(valor_pt = 34)),   # p169: cifra() con su tamaño por defecto
  # K15: p171: banda de cifras con filete en 3.05 y los gráficos desde 3.25
  tipo("p_slide_cifras_y_graficos", "Cifras en banda superior", "cifras_y_graficos", list(Ci(xS, y1, aw, 1.2), G(xS, 3.25, w2, 6.25 - 3.25), G(x2, 3.25, w2, 6.25 - 3.25)), f2, "Una banda de cifras y dos gráficos debajo", cifras = list(valor_pt = 32, calle = 0.4)))   # p171: cifra(size = 32), calles de 0.4

# ---- Word (recetario_word_graficos.R y recetario_word_identidad.R)
word <- list(
  pagina = list(unidad = "in", ancho = 8.27, alto = 11.69, margen_izq = 1.0, margen_der = 1.0, margen_sup = 1.1, margen_inf = 0.9, encabezado = 0.4, pie = 0.4, ancho_util = 6.27),
  tipografia = list(unidad = "pt", fuente = "Arial", titulo_1 = 18, titulo_2 = 12.5, numero_capitulo = 9, rotulo = 10, base = 8.5, lectura = 10.5, cuerpo = 10.5, toc_1 = 10.5, toc_2 = 10,
                    grafico_minimo = 8, grafico_cifra = 9.5, grafico_rotulo = 9, grafico_leyenda = 8),
  colores = list(titulos = "#002060", texto = "#26303F", suave = "#5A6480", acento = "#CA5651", filete = "#D5D9DF", recuadro = "#F3F5F8"),
  figura = list(dpi = 300, fondo = "transparente", alto_apilada = list(base = 1.2, por_fila = 0.36, grosor_fraccion = 0.58), alto_barras = list(base = 0.75, por_fila = 0.27, grosor_fraccion = 0.64)),
  rotulo = "«Gráfico N» en negrita con campo SEQ y, en la línea siguiente, el título en cursiva; la base y la fuente centradas debajo, sin la palabra Nota",
  documento = c("portada tipográfica sola en su página", "resumen", "índice, índice de gráficos e índice de tablas en página propia", "una sección de Word por capítulo con su encabezado escrito",
                "apertura de capítulo con número grande, título, entrada y secciones", "Cómo leer este informe", "referencias con sangría francesa", "contraportada sin encabezado"))

# ---- Cuestionario impreso (L36 · DOC.1; reporte_formulario_word.R y docs/qa/l36-doc0-direccion-cuestionario-2026-11-01.md)
# Los valores son los que el motor ya imprimía como constantes: Arial Narrow en dos cuerpos (la referencia medida,
# 2026-09-24), negro para todo el texto y la rejilla (decisión de Gonzalo del 2026-09-25: la línea casi no gasta tinta
# y sobrevive a la fotocopiadora) y grises sólo para los rellenos. Ahora viven aquí y el motor los lee por nombre.
cuestionario <- list(
  tipografia = list(unidad = "pt", fuente = "Arial Narrow", cuerpo = 10, minimo = 8, titulo = 20),
  colores = list(tinta = "#000000", rejilla = "#000000", banda = "#D9D9D9", banda_sub = "#E8E8E8", cebra = "#F2F2F2"))

est <- list(version = "2026.10", fuente = c("docs/qa/motor-ppt-2026-10-06/4-recetario/recetario-moderna.pptx", "docs/qa/motor-ppt-2026-10-06/4-recetario/propuesta-word.docx"),
            ppt = list(geometria = geom, tipografia = tipografia_ppt, colores = colores, paletas = paletas, grosor = grosor, composicion = composicion, reglas = reglas, tipos_lamina = tipos), word = word, cuestionario = cuestionario)
dir.create("api/inst/estandar", showWarnings = FALSE, recursive = TRUE)
salida <- commandArgs(trailingOnly = TRUE)[1]
if (is.na(salida)) salida <- "api/inst/estandar/estandar_pulso.json"
write_json(est, salida, auto_unbox = TRUE, pretty = TRUE, null = "null", digits = NA)
cat("estandar_pulso.json:", length(tipos), "tipos de lámina\n")
