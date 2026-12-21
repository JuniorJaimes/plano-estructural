/**
 * Secuencia constructiva real para CUBIERTA DE LÁMINA DIRECTA SOBRE CORREAS METÁLICAS en 6 etapas (Etapas 0–5) y 22 pasos,
 * con escantillón 1:1 en piso y 4 paradas obligatorias de inspección en obra.
 */

export const E04_STAGES = [
  {
    id: 0,
    code: 'ETAPA 0',
    title: 'Trazo, Cimentación y 19 Columnas C1 + Vigas Corona',
    zone: 'Ejes A–D × 1–5 (Incluye Columna 19 a 5.85 m) · Nivel +3.00 m',
  },
  {
    id: 1,
    code: 'ETAPA 1',
    title: 'Anillo Perimetral Azul (100×100×2.25 mm) y Placas Base 200×200',
    zone: 'Contorno continuo sobre las 19 cabezas de columna (Cara sup. +3.13 m)',
  },
  {
    id: 2,
    code: 'ETAPA 2',
    title: 'Cerchas Naranjas (80×40 de canto) + Cumbrera/Limahoyas Azules',
    zone: 'Solo sobre ejes de columnas · Punto Triple 7.55 m y Cruces X (B–C / C–D)',
  },
  {
    id: 3,
    code: 'ETAPA 3',
    title: 'Ménsulas de Alero 0.60 m y Rieles Paralelos de Soporte de Canales',
    zone: 'Canes 80×40 sobre anillo azul + rieles cal. 2.0 mm flanqueando 4 limahoyas y Eje C',
  },
  {
    id: 4,
    code: 'ETAPA 4',
    title: 'Correas Horizontales Verdes (80×40×2.0 mm) @ ≤ 0.85 m en Pendiente',
    zone: 'Apoyadas cara-contra-cara por encima de cerchas y canes (fijación directa sin entablado)',
  },
  {
    id: 5,
    code: 'ETAPA 5',
    title: 'Canales Cal. 24–26, Hastiales y Lámina Directa sobre Correas',
    zone: 'Fijación directa con autoperforantes EPDM, traslapes 15–20 cm y caballetes',
  },
];

export const HOLD_POINTS = [
  {
    id: 'HP-0',
    stage: 'Previo a corte (Piso)',
    title: 'Plantilla Escantillón a Escala Real 1:1 en Piso',
    criteria:
      'Trazar con tiralíneas la plantilla 1:1 sobre el firme de concreto antes de cortar el primer tubo, verificando ángulo exacto, peralte ΔH, cola de alero de 0.60 m y cortes a bisel de limahoyas.',
  },
  {
    id: 'HP-1',
    stage: 'Parada 1 · Fin Etapa 0',
    title: 'Nivelación con Manguera a +3.00 m en las 19 Columnas',
    criteria:
      'Comprobar nivel con manguera transparente (±3 mm) en las 19 cabezas de columna (incluyendo Columna 19 a 5.85 m) y verificar estribos cerrados en nodos de viga corona continua.',
  },
  {
    id: 'HP-2',
    stage: 'Parada 2 · Fin Etapa 2',
    title: 'Plomos, Hilos de Cumbreras y Pendientes en Limahoyas',
    criteria:
      'Verificar verticalidad de cerchas y marcos naranjas, hilo reventón en cumbrera principal (8.90 m) y secundarias, y pendiente continua sin resaltes en las 4 limahoyas antes de montar ménsulas y correas.',
  },
  {
    id: 'HP-3',
    stage: 'Parada 3 · Fin Etapa 4',
    title: 'Esmerilado de Soldaduras y 2 Manos de Anticorrosivo',
    criteria:
      'Limpiar el 100% de escoria, esmerilar cordones en nudos, confirmar paso de correas ≤ 0.90 m y aplicar dos manos completas de fondo anticorrosivo antes de subir las láminas de cubierta.',
  },
  {
    id: 'HP-4',
    stage: 'Parada 4 · Etapa 5 (Pre-remate)',
    title: 'Control de Canales sobre Rieles 80×40 y Traslapes 15–20 cm',
    criteria:
      'Confirmar las 4 canales de limahoya (desarrollo 50–60 cm, pestañas dobladas apoyadas en ambos rieles paralelos 80×40, garganta ≥ 20 cm despejada) y traslapes 15–20 cm antes de atornillar caballetes.',
  },
];

export function getE04Steps(tileType = 'metalica', deltaH = 1.5, purlinSpacing = 0.85) {
  const effSpacing = Math.min(0.895, Math.max(0.45, purlinSpacing || 0.85));
  const s = deltaH / 3.88;
  const secS = Math.hypot(1, s);
  const yTopAtWall = 3.13 + 0.08 * secS;
  const ridgeH = (yTopAtWall + deltaH).toFixed(2);
  const slopePct = (s * 100).toFixed(2);
  const isThermo = tileType === 'termoacustica';
  const xC2Porch = 5.85 / 2;
  const planC2WDeg = ((Math.atan2(7.76 + 0.6 - 3.88, xC2Porch + 0.6) * 180) / Math.PI).toFixed(2);
  const planC2EDeg = ((Math.atan2(7.55 - 3.88, 6.87 - xC2Porch) * 180) / Math.PI).toFixed(2);

  const coverName = isThermo
    ? 'Lámina Termoacústica / UPVC Directa sobre Correas (15.0 kg/m²)'
    : 'Lámina Metálica Directa Cal. 26 Tipo Teja / Trapezoidal (10.0 kg/m²)';

  const coverAction = isThermo
    ? 'Directamente sobre el lomo superior de las correas horizontales verdes 80×40×2.0 mm (sin entablado de madera) se atornillan las planchas termoacústicas con fijación EPDM en cresta, traslapes de 15–20 cm y corte limpio sobre rieles de canal.'
    : 'Directamente sobre el lomo superior de las correas horizontales verdes 80×40×2.0 mm (sin entablado de madera) se atornillan las láminas metálicas cal. 26 de abajo hacia arriba con arandela EPDM, traslapes mínimos de 15–20 cm y gargantas libres en limahoyas.';

  return [
    // ETAPA 0
    {
      pieceId: 'base-cimentacion-19',
      stageId: 0,
      title: '19 Zapatas Aisladas y Vigas de Riostra (Con Columna 19)',
      axes: 'Ejes A–D (10.30 m) × Ejes 1–5 (14.40 m) · Col. 19 en (5.85, 14.40)',
      material: "Concreto f'c = 210 kg/cm² · Zapatas 1.00×1.00 m y riostras 25×25 cm",
      action:
        'Se excavan y cuelan las 19 zapatas aisladas incorporando oficialmente la Columna 19 (apoyo derecho del porche a 5.85 m) amarrada mediante vigas de riostra al Eje B5 (3.75 m) y al Eje 4.',
      blueprintRef: 'Requisito obligatorio de obra: zapata propia y riostra amarrada para la Columna 19 en planta.',
      check: 'PARADA PREVIA: Trazar plantilla escantillón a escala real 1:1 en el firme antes de cortar tubos.',
    },
    {
      pieceId: 'base-columnas-vigas-19',
      stageId: 0,
      title: '19 Columnas C1 (H = 3.00 m) y Viga Corona Continua',
      axes: 'Nivel +0.00 → +3.00 m · Estribos cerrados en los 19 nodos',
      material: "Concreto f'c = 210 kg/cm² · Acero fy = 4,200 kg/cm²",
      action:
        'Se levantan las 19 columnas C1 de 25×25 cm hasta +3.00 m y se cuela una viga corona continua que enlaza perimetral e interiormente las 19 cabezas con estribos bien cerrados en cada nodo.',
      blueprintRef: 'Nivelación base oficial del proyecto para recibir el anillo metálico azul.',
      check: 'PARADA OBLIGATORIA 1: Nivelar con manguera transparente (±3 mm) a +3.00 m en las 19 cabezas.',
    },

    // ETAPA 1
    {
      pieceId: 'anillo-perimetral-azul',
      stageId: 1,
      title: 'Anillo Perimetral Azul (100×100×2.25 mm) y Placas Base 200×200×9.5 mm',
      axes: 'Contorno A1–D1–D4–P19 (4.45 m)–A5–A1 · Cara superior +3.13 m',
      material: 'Tubo cuadrado 100×100×2.25 mm (#1D4ED8) + placas 200×200×9.5 mm (3/8")',
      action:
        'Se fijan las placas base 200×200×9.5 mm (2.5 cm de borde libre por lado en columnas 25×25 cm) con 4 pernos Ø 1/2" y se suelda el anillo perimetral continuo azul (tramo frontal derecho D4→P19 = 4.45 m). Su cara superior en +3.13 m recibe las cerchas y ménsulas de alero.',
      blueprintRef: 'Capa 1 Azul Real (#1D4ED8): actúa también como tirante de borde en Eje 4 (x = 5.85→10.30 m).',
      check: 'Verificar cordón continuo en empalmes de 6.00 m y apriete de pernos anti-succión en esquinas.',
    },

    // ETAPA 2
    {
      pieceId: 'triangulo-c1-a',
      stageId: 2,
      title: 'Marco Holandés Naranja Eje A (80×40 de canto)',
      axes: 'Eje A (x = 0.00 m) / Hastial remitido x = 0.70 m · Cols. A1–A2–A3',
      material: 'Tubo rectangular 80×40×2.0 mm de canto (8 cm V × 4 cm H)',
      action:
        'Se arma e iza el marco holandés naranja del Eje A con escuadras de apoyo desde A2 hasta la cumbrera (+' + ridgeH + ' m) en x = 0.70 m.',
      blueprintRef: 'Capa 2 Naranja (#EA580C): estructura primaria apoyada exclusivamente sobre columnas.',
      check: 'Comprobar perfil 80×40 colocado DE CANTO (8 cm vertical) y escuadras soldadas sobre A2.',
    },
    {
      pieceId: 'triangulo-c1-b',
      stageId: 2,
      title: 'Triángulo Naranja Eje B (80×40 de canto)',
      axes: 'Eje B (x = 3.43 m) · Sobre columnas B1–B2–B3',
      material: 'Tubo rectangular 80×40×2.0 mm de canto',
      action:
        'Se monta la cercha maestra sobre B1–B2–B3 manteniendo geometría de escantillón (lomo superior cumbrera a +' + ridgeH + ' m) y prolongación trasera de alero de 0.60 m.',
      blueprintRef: 'Alineada sobre columnas reales sin cerchas intermedias en vano.',
      check: 'Alinear cumbrera con hilo reventón desde Eje A a +' + ridgeH + ' m.',
    },
    {
      pieceId: 'triangulo-c1-c',
      stageId: 2,
      title: 'Triángulo Naranja Eje C (80×40 de canto)',
      axes: 'Eje C (x = 6.87 m) · Sobre columnas C1–C2–C3',
      material: 'Tubo rectangular 80×40×2.0 mm de canto',
      action:
        'Se fija la cercha sobre el Eje C con hipotenusa delantera recortada hacia el Punto Triple de limahoyas (z = 7.55 m) y tirante continuo hasta C3.',
      blueprintRef: 'La columna C3 (6.87, 7.76) recibe la descarga del Punto Triple vía cartela inferior.',
      check: 'Soldar placa de asiento reforzada en C2 y C3.',
    },
    {
      pieceId: 'triangulo-c1-d',
      stageId: 2,
      title: 'Marco Holandés Naranja Eje D (80×40 de canto)',
      axes: 'Eje D (x = 10.30 m) / Hastial remitido x = 9.60 m · Cols. D1–D2–D3',
      material: 'Tubo rectangular 80×40×2.0 mm de canto',
      action:
        'Se instala el marco holandés del Eje D en x = 9.60 m con escuadras sobre la columna D2 cerrando los 4 pórticos principales cada 3.43 m.',
      blueprintRef: 'Cierre de apoyos principales de la nave trasera E–W.',
      check: 'Confirmar plomo vertical en D1, D2 y D3.',
    },
    {
      pieceId: 'cumbrera-principal-azul',
      stageId: 2,
      title: 'Cumbrera Principal Azul (100×100 · 8.90 m) y Limatesas Holandesas',
      axes: 'z = 3.88 m (Eje 2) · x = 0.70 → 9.60 m (8.90 m) · Lomo +' + ridgeH + ' m',
      material: 'Cumbrera 100×100×2.25 (#1D4ED8) + 3 limatesas holandesas 80×40 (#EA580C)',
      action:
        'Se amarra la cumbrera principal azul de 8.90 m uniendo los 4 pórticos naranjas entre hastiales holandeses (0.70→9.60 m, empalme 6.00 + 2.90 m junto a C1-C) y se sueldan las 3 limatesas a 45° (NW, NE, SE).',
      blueprintRef: 'Cumbrera Azul 100×100 mm enrasada arriba con los pares naranjas para recibir correas y caballete.',
      check: 'Verificar nivelación longitudinal continua a +' + ridgeH + ' m en toda la luz de 8.90 m.',
    },
    {
      pieceId: 'limahoyas-azules-45',
      stageId: 2,
      title: '4 Limahoyas Azules 100×100 (Punto Triple 7.55 m) y Viga Canal',
      axes: 'Punto Triple real en (6.87, +3.25 m, 7.55 m) + Viga Canal C3→C4',
      material: 'Tubo cuadrado 100×100×2.25 mm (#1D4ED8)',
      action:
        `Se sueldan las 4 limahoyas azules (C3 Oeste y C3 Este a 45.00°; C2 Oeste a ${planC2WDeg}° y C2 Este a ${planC2EDeg}° desde la cumbrera alineada x = ${xC2Porch.toFixed(3)} m) más la viga de canal Eje C (z = 7.55→11.65 m) descargando en C3–C4.`,
      blueprintRef: 'Base estructural de los 4 valles flanqueada luego por rieles 80×40 de soporte de canal.',
      check: 'Verificar ausencia de resaltes en los 4 valles y alineación exacta del ápice C2 en x = 2.925 m.',
    },
    {
      pieceId: 'triangulos-c2-c3',
      stageId: 2,
      title: 'Triángulos Naranjas C2/C3 sobre Ejes 3–4 y Cumbreras Secundarias',
      axes: 'Eje 3 (z = 7.76 m) y Eje 4 (z = 11.65 m) · C2 (A–C) y C3 (C–D)',
      material: 'Tubo rectangular 80×40×2.0 mm de canto (#EA580C)',
      action:
        'Se montan los 4 triángulos frontales sobre Ejes 3 y 4 (el anillo azul Eje 4 trabaja como tirante de borde entre 5.85 y 10.30 m sin duplicar tubos) y sus cumbreras secundarias.',
      blueprintRef: 'Cero tirantes duplicados y cero piezas < 0.40 m en intersecciones.',
      check: 'Comprobar continuidad de planos y pendiente base (' + slopePct + '%) respecto al Cuerpo 1.',
    },
    {
      pieceId: 'triangulo-porche-c4',
      stageId: 2,
      title: 'Marco Naranja Porche (Ejes 4–5 · A5–Col. 19), Cumbrera C4 y Limatesas',
      axes: 'Ejes 4–5 (z = 11.65 → 14.40 m · x = 0.00 → 5.85 m) + pares 4A en Eje 4 y z = 13.65',
      material: 'Tubo rectangular 80×40×2.0 mm de canto (#EA580C)',
      action:
        'Se instala el marco del porche con pares traseros 4A sobre Eje 4, puntales verticales hasta el anillo azul, carreras laterales, hastial con celosías en z = 13.65 m, pares laterales sobre A5/Col. 19 y las 2 limatesas frontales a 45°.',
      blueprintRef: 'Integra la Columna 19 (5.85 m) con apoyo cerrado en ambos extremos para correas 4A y 4B.',
      check: 'Verificar aplomado de puntales Eje 4 y apoyo pleno de placas base sobre A5 y Columna 19.',
    },
    {
      pieceId: 'arriostramientos-x',
      stageId: 2,
      title: 'Cruces de Arriostramiento en "X" (Paños B–C y C–D)',
      axes: 'Paños posteriores B–C y C–D (ancladas en anillo +3.08 m → pendolones Eje 2)',
      material: 'Tubo rectangular 80×40×2.0 mm (#EA580C)',
      action:
        'Se sueldan dos cruces completas en "X" en los paños B–C y C–D partiendo del eje del anillo azul (+3.08 m) hacia los pendolones del Eje 2 para dar rigidez lateral de diafragma contra viento de montaña y sismo.',
      blueprintRef: 'Requisito sísmico y de viento en al menos dos paños de la nave principal.',
      check: 'PARADA OBLIGATORIA 2: Verificar plomos, hilos de cumbreras y pendientes en limahoyas.',
    },

    // ETAPA 3
    {
      pieceId: 'mensulas-alero-naranjas',
      stageId: 3,
      title: 'Ménsulas / Canes de Alero 0.60 m sobre Anillo Azul (Cada 1.0–1.3 m)',
      axes: 'Eje 1 trasero, costados holandeses Ejes A/D, C2 Oeste y Porche Eje 5',
      material: 'Tubo rectangular 80×40×2.0 mm de canto (#EA580C · 23 canes)',
      action:
        'Sin cabios inclinados que porten los aleros, se sueldan canes cortos de 0.60 m en 80×40 de canto sobre el anillo azul cada 1.00–1.30 m alineados con la retícula para recibir la correa de borde/fascia y el vuelo directo de la lámina.',
      blueprintRef: 'Solución estructural de voladizo perimetral 0.60 m en zonas sin cercha saliente.',
      check: 'Comprobar que el lomo superior de cada ménsula quede coplanar con el plano inclinado de las cerchas.',
    },
    {
      pieceId: 'rieles-soporte-canales',
      stageId: 3,
      title: 'Rieles Paralelos Soporte de Canales en 4 Limahoyas y Viga Canal C3–C4',
      axes: 'Offset ±0.20 m en planta respecto al eje de los 4 valles y canal Eje C',
      material: 'Tubo rectangular 80×40×2.0 mm de canto (#059669 · normales al faldón)',
      action:
        'Se sueldan 2 perfiles corridos paralelos a cada lado de las 4 limahoyas y de la viga de canal Eje C apoyados cara-contra-cara sobre las cerchas naranjas, dejando la garganta libre para sostener las alas de la canal cal. 24–26 sin hundimiento al pisarla.',
      blueprintRef: 'Requisito constructivo para canales de montaña sobre cubierta sin entablado de madera.',
      check: 'Confirmar ancho libre entre rieles ≥ 32 cm y apoyo directo cara-contra-cara sobre cerchas.',
    },

    // ETAPA 4
    {
      pieceId: 'correas-verdes-c1-posterior',
      stageId: 4,
      title: 'Correas Horizontales Verdes 80×40 · C1 Posterior y Holandeses',
      axes: 'Paralelas a cumbreras/aleros @ ' + effSpacing.toFixed(2) + ' m en pendiente real (≤ 0.90 m)',
      material: 'Tubo 80×40×2.0 mm de canto (#059669 · normal al faldón, cara-contra-cara sobre cerchas)',
      action:
        'Se montan las correas horizontales de C1 Posterior y los faldones holandeses Oeste/Este desde el borde de alero (-0.60 / 10.90 m) hasta el borde de cumbrera, empalmando tramos > 6.00 m únicamente sobre ejes de cerchas/canes de apoyo.',
      blueprintRef: 'Perfil 80×40×2.0 mm requerido en claros de 3.43 m para resistir pisada de 100 kg sin flecha excesiva.',
      check: 'Verificar contacto 100% plano sobre cerchas y ménsulas (0 colisiones, paso ≤ 0.90 m).',
    },
    {
      pieceId: 'correas-verdes-c1-delantero',
      stageId: 4,
      title: 'Correas Horizontales Verdes 80×40 · Faldón Delantero C1',
      axes: 'Paralelas a cumbrera Eje 2 @ ' + effSpacing.toFixed(2) + ' m · Recortadas ante rieles de canal',
      material: 'Tubo 80×40×2.0 mm de canto (#059669)',
      action:
        'Se sueldan las correas horizontales E–W del faldón delantero C1 en sus 3 alas (Oeste, Centro y Este), rematando a tope contra la cara exterior de los rieles paralelos de las 4 limahoyas sin invadir el canal.',
      blueprintRef: 'Empalmes > 6.00 m centrados sobre apoyos naranjas reales.',
      check: 'Verificar corte limpio ante rieles de limahoya y ausencia de puntas < 0.40 m.',
    },
    {
      pieceId: 'correas-verdes-c2-c3',
      stageId: 4,
      title: 'Correas Horizontales Verdes 80×40 · Naves Frontales C2 y C3',
      axes: 'Paralelas N–S a cumbreras C2/C3 @ ' + effSpacing.toFixed(2) + ' m · De alero/rieles a cumbrera',
      material: 'Tubo 80×40×2.0 mm de canto (#059669)',
      action:
        'Se colocan las correas horizontales longitudinales N–S en las 4 vertientes de C2 y C3 desde las cumbreras secundarias hasta los rieles de limahoya/canal Eje C y el borde de alero Oeste sobre canes C2.',
      blueprintRef: 'Los rieles de canal x = 6.67 y x = 7.07 m actúan como primera línea de apoyo inferior en Eje C.',
      check: 'Confirmar coplanaridad entre rieles de canal y correas de vertiente con regla metálica.',
    },
    {
      pieceId: 'correas-verdes-porche',
      stageId: 4,
      title: 'Correas Horizontales Verdes 80×40 · Porche (4A y Faldón 4B)',
      axes: 'Hastial 4A (z = 11.67→13.65) + Faldón 4B hasta fascia frontal z = 15.00 m',
      material: 'Tubo 80×40×2.0 mm de canto (#059669)',
      action:
        'Se instalan las correas horizontales de Porche 4A sobre los pares traseros/frontales y las correas perimetrales de Porche 4B (incluyendo correa de fascia sobre los 4 canes frontales de Eje 5).',
      blueprintRef: 'Culmina el 100% de la estructura metálica para recepción directa de la lámina.',
      check: 'PARADA OBLIGATORIA 3: Esmerilar soldaduras, limpiar escoria y dar 2 manos de anticorrosivo.',
    },

    // ETAPA 5
    {
      pieceId: 'canales-limahoyas-galv',
      stageId: 5,
      title: '4 Canales de Limahoya en Lámina Galvanizada Cal. 24–26',
      axes: `Los 4 valles (${planC2WDeg}° / ${planC2EDeg}° / 45.00°) + canal Eje C apoyados sobre rieles 80×40`,
      material: 'Lámina galvanizada cal. 24–26 · Desarrollo 50–60 cm con pestañas dobladas 25 mm',
      action:
        'Se fijan las canales galvanizadas cal. 24–26 apoyando sus alas laterales sobre los rieles corridos 80×40×2.0 mm que flanquean cada limahoya y la viga canal Eje C, garantizando resistencia a pisadas y lluvias torrenciales.',
      blueprintRef: 'Requisito de clima de montaña sin entablado de madera: garganta ≥ 20 cm despejada.',
      check: 'Probar pendiente continua con agua y sellar traslapes en el Punto Triple (6.87, 7.55 m).',
    },
    {
      pieceId: 'hastiales-y-celosias',
      stageId: 5,
      title: '5 Hastiales y 2 Celosías de Ventilación en Porche',
      axes: 'Hastiales holandeses (0.70 y 9.60 m), C2/C3 en Eje 4 (11.65 m) y Porche (z = 13.65 m)',
      material: 'Siding fibrocemento/placa exterior crema + 2 celosías metálicas de ventilación',
      action:
        'Se cierran los 5 tímpanos/hastiales perimetrales y se instalan las 2 celosías frontales en z = 13.65 m para ventilar la cámara bajo cubierta metálica y disipar calor sin condensación.',
      blueprintRef: 'Ventilación cruzada bajo lámina directa (sin entablado de madera).',
      check: 'Verificar sellado de perímetro contra filtración de lluvia por viento.',
    },
    {
      pieceId: 'cubierta-lamina-directa',
      stageId: 5,
      title: coverName,
      axes: 'Fijación directa a correas verdes 80×40 (@ ≤ ' + effSpacing.toFixed(2) + ' m) · Traslape 15–20 cm',
      material: isThermo
        ? 'Lámina termoacústica/UPVC directa + tornillos autoperforantes con arandela EPDM'
        : 'Lámina metálica cal. 26 directa + tornillos autoperforantes con arandela EPDM',
      action: coverAction,
      blueprintRef: 'Montaje directo sin entablado ni fieltros innecesarios, fijado en crestas según fabricante.',
      check: 'PARADA OBLIGATORIA 4: Controlar canales despejadas y traslapes 15–20 cm antes de caballetes.',
    },
    {
      pieceId: 'caballetes-remates-finales',
      stageId: 5,
      title: 'Caballetes de Cumbreras, Limatesas y Sellado Final',
      axes: 'Cumbrera principal (8.90 m), 3 cumbreras secundarias y 5 limatesas',
      material: 'Caballete metálico plegado / tipo teja + sellador poliuretano UV',
      action:
        'Se atornillan los caballetes traslapados 15–20 cm en sentido contrario al viento dominante de montaña sobre las correas superiores de cumbrera y se sellan tapones y remates de alero.',
      blueprintRef: 'Cierre hermético final de la cubierta multi-hastial E-05 para lámina directa.',
      check: 'Inspección final de apriete de pijas EPDM, estanqueidad en caballetes y canales limpias.',
    },
  ];
}

export const E04_STEPS = getE04Steps('metalica', 1.5, 0.85);
