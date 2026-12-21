/**
 * Traductor de lenguaje de obra para la tarjeta persistente "TUBO ACTUAL".
 * No modifica ninguna coordenada, orden ni conteo de acero; únicamente presenta
 * cada pieza y acabado en español claro para montaje en campo.
 */

export const STAGE_PLAIN_TITLES = {
  1: 'Etapa 1: Marco azul sobre columnas',
  2: 'Etapa 2: Triángulos, cumbrera y canales',
  3: 'Etapa 3: Bracitos de alero y apoyos de canal',
  4: 'Etapa 4: Correas horizontales del techo',
  5: 'Etapa 5: Canales, cerramientos y lámina',
};

export const PILE_BY_STAGE = {
  1: 'Montón M1',
  2: 'Montón M2',
  3: 'Montón M3',
  4: 'Montón M4',
};

const TRAMO_WORDS = {
  1: 'primer tramo',
  2: 'segundo tramo',
  3: 'tercer tramo',
  4: 'cuarto tramo',
};

function getTramoSuffix(label) {
  const m = String(label || '').match(/\(\s*(?:apoyo\s+)?tr(?:amo|\.)?\s*(\d+)\s*\/\s*(\d+)\s*\)/i);
  if (!m) return '';
  const n = Number(m[1]);
  const word = TRAMO_WORDS[n] || `tramo ${n}`;
  return ` (${word})`;
}

function getProfileText(perfil) {
  if (perfil === '100x100x2.25') return 'Tubo grueso 100×100';
  return 'Tubo 80×40 de canto';
}

function getWhereAndAction(bar) {
  const lbl = String(bar?.label || '');
  const tramo = getTramoSuffix(lbl);

  // Etapa 1: Anillo perimetral azul sobre columnas
  if (/anillo posterior/i.test(lbl)) {
    return {
      where: `Borde de atrás sobre columnas${tramo}`,
      action: 'Se apoya sobre las columnas traseras y se suelda a nivel.',
    };
  }
  if (/anillo lateral este/i.test(lbl)) {
    return {
      where: `Borde del costado derecho${tramo}`,
      action: 'Se apoya sobre las columnas del lado derecho y se suelda a nivel.',
    };
  }
  if (/anillo frontal derecho/i.test(lbl)) {
    return {
      where: `Borde del frente derecho${tramo}`,
      action: 'Se apoya sobre las columnas del frente derecho y se suelda a nivel.',
    };
  }
  if (/anillo lateral derecho porche/i.test(lbl)) {
    return {
      where: `Costado derecho del porche de entrada${tramo}`,
      action: 'Une la esquina frontal con la columna derecha del porche a nivel.',
    };
  }
  if (/anillo frontal porche/i.test(lbl)) {
    return {
      where: `Borde delantero del porche de entrada${tramo}`,
      action: 'Se apoya al frente sobre las columnas del porche y se suelda a nivel.',
    };
  }
  if (/anillo lateral oeste/i.test(lbl)) {
    return {
      where: `Borde del costado izquierdo${tramo}`,
      action: 'Se apoya sobre las columnas del lado izquierdo y se suelda a nivel.',
    };
  }

  // Etapa 2: Triángulos laterales holandeses
  if (/base hastial/i.test(lbl)) {
    const side = /C1-A|A2/i.test(lbl) ? 'izquierdo' : 'derecho';
    return {
      where: `Base del triángulo lateral ${side}${tramo}`,
      action: 'Se nivela en el borde lateral para cerrar la base del triángulo.',
    };
  }
  if (/par trasero holand/i.test(lbl)) {
    const side = /C1-A/i.test(lbl) ? 'izquierdo' : 'derecho';
    return {
      where: `Lado inclinado trasero del triángulo lateral ${side}${tramo}`,
      action: 'Sube en diagonal desde atrás hasta la punta del techo.',
    };
  }
  if (/par delantero holand/i.test(lbl)) {
    const side = /C1-A/i.test(lbl) ? 'izquierdo' : 'derecho';
    return {
      where: `Lado inclinado delantero del triángulo lateral ${side}${tramo}`,
      action: 'Sube en diagonal desde el frente hasta la punta del techo.',
    };
  }
  if (/pendol[oó]n holand/i.test(lbl)) {
    const side = /C1-A/i.test(lbl) ? 'izquierdo' : 'derecho';
    return {
      where: `Poste vertical del triángulo lateral ${side}`,
      action: 'Se coloca a plomo en el centro para sostener la punta del techo.',
    };
  }
  if (/puntal apoyo eje/i.test(lbl)) {
    const side = /A2/i.test(lbl) ? 'izquierdo' : 'derecho';
    return {
      where: `Apoyo inclinado desde la columna lateral ${side}`,
      action: 'Descarga el peso del triángulo lateral sobre la columna del borde.',
    };
  }
  if (/tornapunta eje/i.test(lbl)) {
    const side = /A2/i.test(lbl) ? 'izquierdo' : 'derecho';
    return {
      where: `Refuerzo diagonal del triángulo lateral ${side}`,
      action: 'Amarra el triángulo lateral por dentro para darle rigidez.',
    };
  }

  // Etapa 2: Triángulos grandes principales centrales
  if (/tirante tri[aá]ngulo c1/i.test(lbl)) {
    return {
      where: `Base horizontal de triángulo grande central${tramo}`,
      action: 'Cruza de columna a columna formando la base firme del triángulo.',
    };
  }
  if (/hipotenusa trasera c1/i.test(lbl)) {
    return {
      where: `Lado inclinado trasero de triángulo grande${tramo}`,
      action: 'Sube desde el alero de atrás hasta la viga más alta del techo.',
    };
  }
  if (/hipotenusa delantera c1/i.test(lbl)) {
    return {
      where: `Lado inclinado delantero de triángulo grande${tramo}`,
      action: 'Baja desde la cumbrera principal hacia los techos del frente.',
    };
  }
  if (/pendol[oó]n central c1/i.test(lbl)) {
    return {
      where: 'Poste vertical central de triángulo grande',
      action: 'Se suelda a plomo desde la base hasta la viga más alta.',
    };
  }
  if (/montante (trasero|delantero) c1/i.test(lbl)) {
    return {
      where: 'Poste vertical de refuerzo en triángulo grande',
      action: 'Apoya el tramo medio del techo para evitar que se pandee.',
    };
  }
  if (/diagonal (trasera|delantera) c1/i.test(lbl)) {
    return {
      where: 'Diagonal interior de triángulo grande',
      action: 'Triangula el armado por dentro para darle rigidez total.',
    };
  }

  // Etapa 2: Cumbrera principal, limatesas, limahoyas y canalón central
  if (/cumbrera principal/i.test(lbl)) {
    return {
      where: `Viga más alta del techo principal${tramo}`,
      action: 'Une las puntas de los triángulos grandes y marca la altura máxima.',
    };
  }
  if (/limatesa holandesa nw/i.test(lbl)) {
    return {
      where: 'Arista inclinada de esquina trasera izquierda',
      action: 'Baja en diagonal desde el triángulo hacia la esquina del alero.',
    };
  }
  if (/limatesa holandesa ne/i.test(lbl)) {
    return {
      where: 'Arista inclinada de esquina trasera derecha',
      action: 'Baja en diagonal desde el triángulo hacia la esquina del alero.',
    };
  }
  if (/limatesa holandesa se/i.test(lbl)) {
    return {
      where: 'Arista inclinada de esquina lateral derecha',
      action: 'Baja en diagonal hacia el borde derecho para rematar la caída.',
    };
  }
  if (/limahoya c2 oeste/i.test(lbl)) {
    return {
      where: `Viga de valle izquierda (canal de bajada)${tramo}`,
      action: 'Une la cumbrera principal con la esquina del alero izquierdo.',
    };
  }
  if (/limahoya c2 este/i.test(lbl)) {
    return {
      where: `Viga de valle central izquierda${tramo}`,
      action: 'Baja en diagonal hasta el encuentro central donde se juntan las aguas.',
    };
  }
  if (/limahoya c3 oeste/i.test(lbl)) {
    return {
      where: `Viga de valle central derecha${tramo}`,
      action: 'Baja desde el techo derecho hasta el encuentro central de aguas.',
    };
  }
  if (/limahoya c3 este/i.test(lbl)) {
    return {
      where: `Viga de valle exterior derecha${tramo}`,
      action: 'Baja en diagonal hacia el borde derecho para guiar el agua.',
    };
  }
  if (/viga de canal/i.test(lbl)) {
    return {
      where: `Viga horizontal del canalón central${tramo}`,
      action: 'Recibe el agua del encuentro central y la lleva hacia el frente.',
    };
  }

  // Etapa 2: Techo frontal izquierdo
  if (/tirante tri[aá]ngulo c2/i.test(lbl)) {
    const frontSide = /eje 3/i.test(lbl) ? 'interior' : 'delantero';
    return {
      where: `Base horizontal del triángulo frontal izquierdo (${frontSide})${tramo}`,
      action: 'Amarra el ancho del techo sobre el salón y la entrada.',
    };
  }
  if (/hipotenusa oeste c2/i.test(lbl)) {
    const frontSide = /eje 3/i.test(lbl) ? 'interior' : 'delantero';
    return {
      where: `Lado inclinado izquierdo del techo frontal (${frontSide})`,
      action: 'Baja desde la cumbrera frontal hacia el alero izquierdo.',
    };
  }
  if (/hipotenusa este c2/i.test(lbl)) {
    const frontSide = /eje 3/i.test(lbl) ? 'interior' : 'delantero';
    return {
      where: `Lado inclinado derecho del techo frontal izquierdo (${frontSide})`,
      action: 'Baja desde la cumbrera frontal hasta el canalón central.',
    };
  }
  if (/pendol[oó]n c2/i.test(lbl)) {
    const frontSide = /eje 3/i.test(lbl) ? 'interior' : 'delantero';
    return {
      where: `Poste vertical del techo frontal izquierdo (${frontSide})`,
      action: 'Sostiene a plomo la cumbrera alineada con el porche.',
    };
  }
  if (/diagonal (oeste|este) c2/i.test(lbl)) {
    return {
      where: 'Diagonal de refuerzo del techo frontal izquierdo',
      action: 'Refuerza la caída del triángulo para soportar el peso del techo.',
    };
  }
  if (/cumbrera secundaria c2/i.test(lbl)) {
    return {
      where: `Cumbrera del techo frontal izquierdo${tramo}`,
      action: 'Corre en línea recta desde la cumbrera principal hacia el porche.',
    };
  }

  // Etapa 2: Techo frontal derecho
  if (/tirante tri[aá]ngulo c3/i.test(lbl)) {
    return {
      where: 'Base horizontal del techo frontal derecho',
      action: 'Cruza sobre las columnas derechas cerrando la base del triángulo.',
    };
  }
  if (/hipotenusa (oeste|este) c3/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Lado inclinado izquierdo del techo frontal derecho'
        : 'Lado inclinado derecho del techo frontal derecho',
      action: 'Forma la caída del techo pequeño del frente derecho.',
    };
  }
  if (/pendol[oó]n c3/i.test(lbl)) {
    return {
      where: 'Poste vertical del techo frontal derecho',
      action: 'Sostiene a plomo la cumbrera del techo derecho.',
    };
  }
  if (/cumbrera secundaria c3/i.test(lbl)) {
    return {
      where: `Cumbrera del techo frontal derecho${tramo}`,
      action: 'Une las puntas de los dos triángulos del lado derecho.',
    };
  }

  // Etapa 2: Porche de entrada y cruces contra viento
  if (/viga dintel fald[oó]n porche/i.test(lbl)) {
    return {
      where: 'Base delantera del triángulo del porche',
      action: 'Cruza al frente del porche cerrando el triángulo de la entrada.',
    };
  }
  if (/par (oeste|este) hastial porche/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Lado inclinado izquierdo del pico del porche'
        : 'Lado inclinado derecho del pico del porche',
      action: 'Forma el triángulo pequeño centrado sobre la entrada.',
    };
  }
  if (/pendol[oó]n central hastial porche/i.test(lbl)) {
    return {
      where: 'Poste vertical central del pico del porche',
      action: 'Sostiene a plomo la punta del porche alineada con el techo detrás.',
    };
  }
  if (/par (oeste|este) porche 4a/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Lado inclinado trasero izquierdo del porche'
        : 'Lado inclinado trasero derecho del porche',
      action: 'Apoya las correas del techo alto del porche por detrás.',
    };
  }
  if (/par trasero fald[oó]n lateral este porche/i.test(lbl)) {
    return {
      where: 'Apoyo inclinado lateral derecho del porche',
      action: 'Conecta el costado derecho del porche con la viga del alero.',
    };
  }
  if (/carrera fald[oó]n lateral (oeste|este) porche/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Viga lateral izquierda del faldón del porche'
        : 'Viga lateral derecha del faldón del porche',
      action: 'Sostiene la unión entre el triángulo del porche y su alero lateral.',
    };
  }
  if (/puntal apoyo carrera (oeste|este) porche/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Poste corto de apoyo izquierdo del porche'
        : 'Poste corto de apoyo derecho del porche',
      action: 'Apoya verticalmente la viga del porche sobre el marco inferior.',
    };
  }
  if (/par lateral (oeste|este) fald[oó]n porche/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Lado inclinado lateral izquierdo del porche'
        : 'Lado inclinado lateral derecho del porche',
      action: 'Baja hacia el alero lateral apoyado sobre el borde azul.',
    };
  }
  if (/cumbrera alineada porche/i.test(lbl)) {
    return {
      where: 'Cumbrera delantera del porche',
      action: 'Continúa en línea recta la cumbrera frontal hasta el pico de entrada.',
    };
  }
  if (/limatesa frontal (oeste|este)/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Arista de esquina delantera izquierda del porche'
        : 'Arista de esquina delantera derecha del porche',
      action: 'Baja en diagonal hacia la esquina frontal del alero del porche.',
    };
  }
  if (/cruz x/i.test(lbl)) {
    return {
      where: /x1/i.test(lbl)
        ? 'Barra en X contra viento (techo trasero izquierdo)'
        : 'Barra en X contra viento (techo trasero derecho)',
      action: 'Se cruza en diagonal en el techo trasero para evitar que cabecee con el viento.',
    };
  }

  // Etapa 3: Bracitos cortos de alero y apoyos corridos de canal
  if (/m[eé]nsula alero posterior/i.test(lbl)) {
    return {
      where: 'Bracito corto de alero trasero',
      action: 'Se suelda saliendo hacia atrás sobre el borde azul para sostener el alero.',
    };
  }
  if (/m[eé]nsula alero oeste/i.test(lbl)) {
    return {
      where: 'Bracito corto de alero izquierdo',
      action: 'Sale hacia afuera por el lado izquierdo para recibir la correa de borde.',
    };
  }
  if (/m[eé]nsula alero este/i.test(lbl)) {
    return {
      where: 'Bracito corto de alero derecho',
      action: 'Sale hacia afuera por el lado derecho sobre el marco azul.',
    };
  }
  if (/m[eé]nsula alero lateral (oeste|este) porche/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Bracito corto lateral izquierdo del porche'
        : 'Bracito corto lateral derecho del porche',
      action: 'Sostiene el vuelo de la lámina al costado del porche.',
    };
  }
  if (/m[eé]nsula alero frontal porche/i.test(lbl)) {
    return {
      where: 'Bracito corto de alero delantero del porche',
      action: 'Sale hacia adelante sobre las columnas del porche para apoyar el borde.',
    };
  }
  if (/riel soporte canal/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Apoyo corrido izquierdo del canalón central'
        : 'Apoyo corrido derecho del canalón central',
      action: 'Se suelda junto al canal central para que la lámina del canalón no se hunda.',
    };
  }
  if (/riel canal limahoya/i.test(lbl)) {
    return {
      where: 'Apoyo corrido junto a la viga de valle',
      action: 'Corre paralelo al valle para sostener las alas del canalón al pisarlo.',
    };
  }

  // Etapa 4: Correas horizontales del techo
  if (/correa horizontal c1 posterior/i.test(lbl)) {
    let edgeNote = '';
    if (/z=-0\.60/i.test(lbl)) edgeNote = ' (borde de alero)';
    else if (/z=3\.78/i.test(lbl)) edgeNote = ' (junto a cumbrera)';
    return {
      where: `Correa horizontal del techo de atrás${edgeNote}${tramo}`,
      action: 'Se suelda de canto encima de los triángulos para atornillar la lámina.',
    };
  }
  if (/correa horizontal holand[eé]s oeste/i.test(lbl)) {
    return {
      where: `Correa horizontal del alero lateral izquierdo${tramo}`,
      action: 'Descansa de canto sobre los apoyos laterales para recibir la lámina.',
    };
  }
  if (/correa horizontal holand[eé]s este/i.test(lbl)) {
    return {
      where: `Correa horizontal del alero lateral derecho${tramo}`,
      action: 'Descansa de canto sobre los apoyos laterales para recibir la lámina.',
    };
  }
  if (/correa horizontal c1 delantero/i.test(lbl)) {
    return {
      where: `Correa horizontal del techo central delantero${tramo}`,
      action: 'Se apoya de canto encima de los triángulos cortando limpio antes del canal.',
    };
  }
  if (/correa horizontal c2 oeste/i.test(lbl)) {
    return {
      where: `Correa horizontal del techo frontal izquierdo (caída izq.)${tramo}`,
      action: 'Corre horizontal de canto sobre los triángulos frontales para fijar la lámina.',
    };
  }
  if (/correa horizontal c2 este/i.test(lbl)) {
    return {
      where: `Correa horizontal del techo frontal izquierdo (caída der.)${tramo}`,
      action: 'Corre horizontal de canto entre la cumbrera frontal y el canalón central.',
    };
  }
  if (/correa horizontal c3 oeste/i.test(lbl)) {
    return {
      where: `Correa horizontal del techo frontal derecho (caída izq.)${tramo}`,
      action: 'Se apoya de canto sobre los triángulos derechos hasta el canalón central.',
    };
  }
  if (/correa horizontal c3 este/i.test(lbl)) {
    return {
      where: `Correa horizontal del techo frontal derecho (caída der.)${tramo}`,
      action: 'Se apoya de canto sobre los triángulos derechos hacia el borde exterior.',
    };
  }
  if (/correa horizontal porche 4a/i.test(lbl)) {
    return {
      where: /oeste/i.test(lbl)
        ? 'Correa horizontal alta del porche (lado izquierdo)'
        : 'Correa horizontal alta del porche (lado derecho)',
      action: 'Cruza entre los dos triángulos del porche para sostener la lámina superior.',
    };
  }
  if (/correa fald[oó]n lateral oeste porche/i.test(lbl)) {
    return {
      where: 'Correa del alero lateral izquierdo del porche',
      action: 'Se fija de canto sobre los bracitos laterales del porche.',
    };
  }
  if (/correa fald[oó]n lateral este porche/i.test(lbl)) {
    return {
      where: 'Correa del alero lateral derecho del porche',
      action: 'Se fija de canto sobre los bracitos laterales del porche.',
    };
  }
  if (/correa fald[oó]n frontal porche/i.test(lbl)) {
    return {
      where: `Correa horizontal delantera del porche${tramo}`,
      action: 'Se apoya de canto al frente del porche para atornillar la lámina delantera.',
    };
  }

  return {
    where: `Pieza estructural del techo${tramo}`,
    action: 'Se alinea en su lugar sobre la silueta iluminada y se suelda firme.',
  };
}

export function describeBarForField(
  bar,
  { mountedIndex = 0, totalTubes = 0, sourceBarNumber = null, fromRemnant = false } = {}
) {
  const { where, action } = getWhereAndAction(bar);
  const pile = PILE_BY_STAGE[bar?.etapa] || 'Montón M1';
  const barPart = sourceBarNumber
    ? fromRemnant
      ? `Barra #${sourceBarNumber} (retazo)`
      : `Barra #${sourceBarNumber}`
    : 'Barra de 6.00 m';

  return {
    stepText: `Tubo ${mountedIndex} de ${totalTubes}`,
    stageTitle: STAGE_PLAIN_TITLES[bar?.etapa] || 'Armado del techo',
    lengthText: `${Number(bar?.length || 0).toFixed(2)} m`,
    profileText: getProfileText(bar?.perfil),
    colorHex: bar?.colorHex || '#1D4ED8',
    where,
    pileText: `${pile} · ${barPart}`,
    action,
  };
}

export function describeFinishForField(piece, { finishIndex = 1, totalFinishes = 4 } = {}) {
  const id = String(piece?.id || '');
  if (id === 'canales-limahoyas-galv') {
    return {
      stepText: `Acabado ${finishIndex} de ${totalFinishes}`,
      stageTitle: STAGE_PLAIN_TITLES[5],
      lengthText: 'Canales',
      profileText: 'Lámina galvanizada doblada',
      colorHex: '#64748b',
      where: 'En los cuatro valles y el canalón central',
      pileText: 'Área de canales y remates',
      action: 'Se asienta sobre los apoyos corridos dejando la garganta despejada para la lluvia.',
    };
  }
  if (id === 'hastiales-y-celosias') {
    return {
      stepText: `Acabado ${finishIndex} de ${totalFinishes}`,
      stageTitle: STAGE_PLAIN_TITLES[5],
      lengthText: 'Cerramiento',
      profileText: 'Triángulos frontales y ventilación',
      colorHex: '#d97706',
      where: 'Frentes triangulares y entrada del porche',
      pileText: 'Área de cerramientos',
      action: 'Se cierran los cinco triángulos con sus dos rejillas para ventilar bajo la lámina.',
    };
  }
  if (id === 'cubierta-lamina-directa') {
    return {
      stepText: `Acabado ${finishIndex} de ${totalFinishes}`,
      stageTitle: STAGE_PLAIN_TITLES[5],
      lengthText: 'Lámina',
      profileText: 'Cubierta directa sobre correas',
      colorHex: '#993443',
      where: 'Sobre todas las correas verdes del techo',
      pileText: 'Estiba de láminas',
      action: 'Se atornilla de abajo hacia arriba con empaque contra agua y buen traslape.',
    };
  }
  return {
    stepText: `Acabado ${finishIndex} de ${totalFinishes}`,
    stageTitle: STAGE_PLAIN_TITLES[5],
    lengthText: 'Remates',
    profileText: 'Caballetes de cierre superior',
    colorHex: '#7f1d1d',
    where: 'A lo largo de todas las cumbreras y esquinas',
    pileText: 'Área de canales y remates',
    action: 'Se fijan los caballetes finales para sellar el techo contra viento y lluvia.',
  };
}
