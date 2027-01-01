// Todos los textos de la interfaz en español (uso latinoamericano: "visa", no "visado"; tú en los botones, forma neutra en las reglas).
// Mismas claves que en.js. P = los nombres de un pasaporte { n: 'Pasaporte mexicano', a: 'mexicano', c: 'México' }, de build/passports.json.
const lc = x => x.charAt(0).toLowerCase() + x.slice(1), cap = x => x.charAt(0).toUpperCase() + x.slice(1);
const day = d => d.replace(/^(\d{4})-(\d\d)-(\d\d)$/, '$3/$2/$1'); // 2026-12-21 -> 21/12/2026
const and = xs => xs.join(', ').replace(/, ([^,]*)$/, ' y $1');
export default {
  passL: 'Pasaporte', docL: 'Doc. de EE. UU.', docPick: { '': 'Ninguno', vs: 'Visa', gc: 'Green card' }, close: 'Cerrar', sp: ' ',
  noDocs: { free: 'Sin opción de visa americana o green card: con este pasaporte ya se entra sin visa a la mayoría de los lugares.', us: 'Sin opción de visa americana o green card: los ciudadanos de EE. UU. no necesitan ninguna de las dos.' },
  idFull: (P, doc) => doc ? `${P.n} + ${doc === 'gc' ? 'green card' : 'visa de EE. UU.'}` : P.n, idBrief: (P, doc) => doc ? `${cap(P.a)} + ${doc === 'gc' ? 'green card' : 'visa de EE. UU.'}` : P.n, idTag: (P, doc) => doc ? `+ ${doc === 'gc' ? 'green card' : 'visa de EE. UU.'}` : cap(P.a),
  home: '← yizhouyu.dev', about: 'Acerca de', theme: 'Claro / oscuro', h: '¿A dónde puedo viajar con este pasaporte?', yrs: 'Tiempo con la green card', y0: 'menos de 3 años', y3: '3 años o más', heldY: y => y >= 3 ? 'con la tarjeta desde hace 3 años o más' : 'con la tarjeta desde hace menos de 3 años', cmpNone: 'Ninguno',
  cat: { free: 'Sin visa', voa: 'Visa a la llegada', eta: 'Visa electrónica o autorización en línea', visa: 'Visa previa', no: 'No se puede o no está claro', home: 'Tu país o donde vives' },
  // lo que hace el viajero, bajo cada color de la leyenda (catDoS en el móvil)
  catDo: { free: 'Muestras el pasaporte y entras', voa: 'Se paga en el aeropuerto al llegar', eta: 'Formulario en línea antes de volar', visa: 'En la embajada, semanas antes' },
  catDoS: { free: 'muestras el pasaporte', voa: 'se compra en el aeropuerto', eta: 'formulario en línea antes', visa: 'embajada, semanas antes' },
  catShort: { free: 'Sin visa', voa: 'Al llegar', eta: 'eVisa o ETA', visa: 'Visa previa', no: 'Sin acceso', home: 'Tu país' },
  ek: { ev: 'Visa electrónica', ea: 'Autorización en línea (ETA)' }, ekS: { ev: 'Visa electrónica', ea: 'ETA' }, maybe: 'Sin verificar', later: 'Solo después de 3 años con la tarjeta',
  gloss: (v = 'visa') => { const a = v === 'visa', una = a ? 'una visa' : 'un visado'; return { voa: [`${a ? 'Visa' : 'Visado'} a la llegada:`, `${a ? 'la visa' : 'el visado'} se tramita en el aeropuerto o la frontera al llegar, a menudo con un pago.`], ev: [`${a ? 'Visa electrónica' : 'Visado electrónico'} (eVisa):`, `${una} que se pide y se recibe por internet; migración ${a ? 'la' : 'lo'} revisa igual al llegar.`], ea: ['Autorización en línea (ETA, eTA, ESTA…):', `un permiso por internet, no ${una}, que se saca antes del viaje; casi siempre para quien no necesita ${v}.`] }; },
  better: x => `Más fácil con: ${x}`, qEasy: 'Llegar o tramitar en línea', qWalk: 'Nada que hacer antes de volar', tagUnsure: 'sin verificar', tagSecondary: d => `${d}: fuente de segunda mano`, tagCond: 'con condiciones',
  tagLater: 'solo con 3 años o más',
  concl: (c, stay, o) => o.uvBase ? `Dos fuentes no coinciden y aquí se cuenta la más estricta: ${lc(c)}. (Wikipedia dice "${lc(o.maybe)}"; ${o.x ? 'la base de datos Passport Index, de enero de 2025, dice que hace falta visa' : 'el motivo de la duda está abajo'}.)`
      : o.maybe ? `Por la regla del ${lc(o.P.n)}: ${lc(c)}. Hay quien dice que con ${o.dn || 'green card'} es "${lc(o.maybe)}", pero no está verificado, así que aquí no se cuenta.`
      : o.later ? `Sin visa solo a partir de 3 años de residencia con green card.`
      : o.gc && o.doc === 'vs' ? `Esto es gracias a la visa de EE. UU. Abajo están los requisitos que debe cumplir la visa.${o.secondary ? ' Solo hay fuentes secundarias.' : ''}`
      : o.gc ? `Esto es gracias a la green card. Lleva la tarjeta física.${o.secondary ? ' Solo hay fuentes secundarias.' : ''}`
      : o.lim ? o.lim[0].toUpperCase() + o.lim.slice(1) + '.' : '', // la línea de arriba ya da el resultado y la estadía
  found: 'Resultados (sin contar región ni filtros)', same: 'Sin diferencia', partOf: (a, n) => `${a} es parte de ${n}`, outside: r => `en ${r}`,
  noneQ: q => `No hay resultados para "${q}". Prueba con el nombre de un país o una región, o toca el mapa.`,
  cov: { region: 'Región', n: 'Lugares', official: 'Ayuda: fuente oficial o respuesta de un consulado', secondary: 'Ayuda: solo fuentes secundarias', unsure: 'Las fuentes no coinciden', none: 'Revisado: no ayuda', free: 'Ya se entra sin visa', unchecked: 'Sin revisar por separado', diff: 'La regla del pasaporte difiere de los datos de 2025', total: 'Total' },
  docDiff: (gc, up, down) => { const l = a => a.length > 4 ? a.slice(0, 3).join(', ') + ` y ${a.length - 3} más` : a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a[0];
    return `Frente a "${gc}": ` + [up.length ? `más fácil en ${up.length} ${up.length > 1 ? 'lugares' : 'lugar'} (${l(up)})` : '', down.length ? `más difícil en ${down.length}${up.length ? '' : down.length > 1 ? ' lugares' : ' lugar'} (${l(down)})` : ''].filter(Boolean).join('; ') + '.'; },
  sumOne: (n, P, doc, yrs) => `Con ${P.n[0].toLowerCase() + P.n.slice(1)}${doc ? ` y tu ${doc}${yrs ? ` (${yrs})` : ''} a mano` : ''}, en <b>${n.easy}</b> lugares puedes llegar o tramitar en línea: ${n.free} sin visa, ${n.voa} con visa que se paga en el aeropuerto, ${n.eta} con un formulario en línea (visa electrónica o ETA).`,
  sumCmp: (a, b, g, l, m, lt) => `Más fácil con "${b}": <b>${g.total}</b> lugares (${g.free === g.total ? 'todos sin visa' : g.free + ' de ellos sin visa'}). Más fácil con "${a}": <b>${l}</b>${lt ? `. Otros ${lt}, solo tras 3 años con la tarjeta` : ''}${m ? `. ${m} sin verificar, no se cuentan` : ''}.`,
  regions: { all: 'Todas', na: 'Norte y Centroamérica', carib: 'Caribe', sa: 'Sudamérica', eu: 'Europa', as: 'Asia', me: 'Medio Oriente', af: 'África', oc: 'Oceanía' },
  search: 'Buscar país o región', none: 'Nada coincide con este filtro.', count: n => `${n} lugares (sin contar tu país)`, back: '← Volver a la lista', stay: 'Estadía:',
  days: n => `${n} día${n == 1 ? '' : 's'}`, months: n => `${n} mes${n == 1 ? '' : 'es'}`, weeks: n => `${n} semana${n == 1 ? '' : 's'}`, years: n => `${n} año${n == 1 ? '' : 's'}`, upto: 'hasta ',
  notes: 'Notas de Wikipedia',
  uvNote: (a, b) => `Wikipedia dice "${a}"; la base de datos Passport Index (sin cambios desde enero de 2025) dice "${b}". Cada fuente separa a su manera la visa electrónica de la visa común, así que, hasta verificarlo, esta página lo cuenta como visa previa y no como "llegar o tramitar en línea".`,
  chk: d => `Revisado el ${day(d)}`,
  conf: { official: 'Fuente oficial', firsthand: 'Respuesta escrita de un consulado', secondary: 'Solo fuentes secundarias', unsure: 'Sin verificar, las fuentes no coinciden', wiki: 'Fuente secundaria: Wikipedia' },
  confLong: {
      official: 'Leí la página oficial (enlace abajo) en la fecha indicada.',
      firsthand: 'Se basa en la respuesta escrita de un consulado al autor del sitio; la página oficial dice otra cosa.',
      secondary: 'No pude leer ningún texto oficial, solo fuentes secundarias. Confírmalo con la embajada antes de viajar.',
      unsure: 'Las fuentes no coinciden o no hablan de este documento. El mapa lo cuenta como si no ayudara y lo marca con rayas.',
      wiki: 'Esta fila viene de la tabla de requisitos de visa de Wikipedia (que cita sobre todo Timatic, la base de normas que consultan las aerolíneas al facturar). No es una fuente oficial.'
    },
  xNote: (a, b) => `Dos fuentes no coinciden: Wikipedia dice "${a}"; la base de datos Passport Index (sin cambios desde enero de 2025) dice "${b}". El mapa usa Wikipedia, que es más reciente; puede que la regla haya cambiado.`,
  inh: p => `La tabla de origen no tiene una fila aparte para este territorio, así que se muestra como su Estado (${p}). Puede no ser exacto.`,
  viaSchengen: 'No tiene visa propia, pero solo se llega por el espacio Schengen, así que en la práctica hace falta una visa Schengen.',
  viaAgency: 'Wikipedia lo llama "visa electrónica con condiciones": quien vive en China continental tiene que pasar por una agencia de viajes autorizada. Aquí se cuenta como visa previa.',
  homeOn: P => `Es el país del ${lc(P.n)}.`, homeHere: 'Es el país de este pasaporte.', homeGc: 'Es donde vive quien tiene green card.', seeBelow: ' Hay algo más que saber; está abajo.', four: 'Con otros documentos', wikiRow: 'Texto de la fuente',
  warn: 'Las reglas cambian. Antes de viajar, confirma con la embajada del destino y con tu aerolínea.',
  warnTop: 'Las reglas de cada pasaporte vienen de una sola fuente secundaria, Wikipedia. Las reglas cambian: confirma con la embajada y con tu aerolínea antes de viajar.', warnMore: 'Sobre los datos', share: 'Copiar enlace',
  copied: 'Copiado', save: 'Guardar imagen', zoomIn: 'Acercar', zoomOut: 'Alejar', zoomHome: 'Todo el mapa',
  mapLabel: 'Mapa del mundo con un color por tipo de entrada. Arrastra, acerca y toca un país o una región para ver los detalles.', legendHatch: 'Rayas o círculo punteado: sin verificar, se cuenta lo más estricto',
  loading: 'Cargando datos…', loadErr: 'Los datos no cargaron. Vuelve a cargar la página.', docName: { gc: 'green card de EE. UU.', vs: 'visa de EE. UU.' }, docShort: { gc: 'Green card', vs: 'Visa de EE. UU.' },
  yNote: it => (it.length === 1 ? `Por ahora, el tiempo con la tarjeta solo importa en ${it[0].name}: con ${it[0].years} años o más, ${lc(it[0].cat)}.` : `Por ahora solo ${and(it.map(i => `${i.name} (${i.years} años)`))} dependen del tiempo con la tarjeta.`) + ' En los demás lugares las dos opciones dan lo mismo.',
  preNote: (id, guessed) => guessed ? `Se muestra: ${lc(id)}, según el idioma de tu navegador. Si no es el tuyo, cámbialo arriba.` : `Elige arriba tu pasaporte. Mientras tanto se muestra: ${lc(id)}.`,
  vsNote: 'Se supone una visa de EE. UU. vigente en el pasaporte. Cada país pide algo distinto (clase de visa, entradas múltiples, uso previo, vigencia restante); está en la ficha de cada lugar.',
  docApplies: n => `Con ${n}`,
  dk: (n, k) => ({ none: `Con ${n}: revisado, no ayuda`, info: `Con ${n}: no ayuda, pero ojo`, free: `Con ${n}: no cambia nada`, unchecked: `Con ${n}: sin revisar por separado` }[k] || `Con ${n}`),
  dkFreeLong: (n, P) => `Con ${lc(P.n)} ya se entra sin visa, así que la ${n} no cambia nada.`,
  dkUncheckedLong: (doc, P) => doc === 'vs'
      ? `Sin revisar por separado. La fila de Wikipedia para el ${lc(P.n)} no menciona la visa de EE. UU., así que se muestra la regla del pasaporte. Si sabes que aquí la aceptan, confirma con la embajada.`
      : `Sin revisar por separado. La fila de Wikipedia para el ${lc(P.n)} no menciona la residencia en EE. UU., así que se muestra la regla del pasaporte. Si sabes que aquí ayuda la green card, confirma con la embajada.`,
  need: { cls: 'Clase de visa', multi: 'Entradas múltiples', used: 'Ya usada', valid: 'Vigencia restante' }, needH: 'Requisitos que debe cumplir la visa de EE. UU.', tagUntil: u => `hasta ${day(u)}`,
  legendHome: 'Tu país o donde vives', legendOut: 'En blanco: fuera del filtro', countFound: n => `${n} resultado${n == 1 ? '' : 's'}`, sameAs: l => `Sin diferencia · en los dos: ${lc(l)}`,
  schengenLine: P => `El espacio Schengen se trata como uno solo, según el reglamento de la UE: con ${lc(P.n)} hace falta visa Schengen, con o sin visa de EE. UU. o green card. Abajo están los países Schengen y los microestados a los que solo se llega por ellos.`, schengenFree: P => `Abajo están los países Schengen y los microestados a los que solo se llega por ellos. Con ${lc(P.n)} no hace falta visa Schengen para una visita corta.`,
  details: 'Detalles de los datos', stricter: 'Dos fuentes no coinciden; aquí se cuenta la más estricta.', warnShort: 'Única fuente: Wikipedia. Confirma con la embajada.',
  legendDot: 'Punto: muy pequeño para verse', legendDotS: 'Punto: muy pequeño para verse', legendUnsureS: 'Dudoso', legendOutS: 'Fuera del filtro', lgOpen: 'Colores', lgClose: 'Ocultar colores', inHand: 'Visa en mano', saved: 'Guardada',
  keyOld: 'Lo que dice la fila de Wikipedia (puede ser el texto anterior; vale la fuente oficial de arriba)', yrsS: 'Con la tarjeta', y0S: '< 3 años', y3S: '3 años o más', sharing: 'Opciones para compartir abiertas', shared: 'Compartida',
  pageTitle: '¿A dónde puedo viajar sin visa? Mapa por pasaporte',
  pageDesc: Ps => `Mapa de países sin visa con pasaporte ${and(Ps.map(P => P.a))}, solo o con visa estadounidense o green card: a dónde se puede ir sin tramitar visa antes y qué cambia, con fuentes.`,
  qEasySub: 'sin visa, visa en el aeropuerto o formulario en línea', qWalkSub: 'sin visa, o visa que se paga en el aeropuerto', gainVisa: 'No se podía → se puede con visa', gainVisaS: 'Con visa', laterS: 'Con 3 años o más', lossAll: 'de cualquier tipo, un solo color', zero: ': ninguno',
  cmpHead: (a, b) => `En cada fila: ${a} → ${b}`, capital: (kind, n) => kind === 'seat' ? 'Sede de gobierno' : n > 1 ? 'Capitales' : 'Capital', cityState: 'ciudad-Estado', cmpL: 'Comparar con',
  regL: 'Región', yInfo: 'Qué lugares dependen de los años', mapsLead: 'Más mapas: ', mapTrip: 'A dónde hemos ido (en inglés)', mapVlogs: 'Mapa de videos (en inglés)', byPlace: 'Reglas por destino', inEnglish: ' (en inglés)',
  autoLang: 'En español por el pasaporte elegido.',
  shareX: 'Publicar en X', paren: x => ` (${x})`, madeBy: 'Hecho por', report: '¿Cambió alguna regla? Avísame', thanksLine: names => `Gracias a quienes avisaron de un cambio: ${names.join(', ')}.`,
  feedback: 'Comentarios', fbLine: '¿Hay algo mal, falta algo o el español suena raro?', fbWhere: 'Mapa de visas', fbSays: 'Esta página dice: ', fbUnsure: 'No sé', fbChk: d => ` (revisado el ${day(d)})`,
  xOne: (id, easy, free, voa, eta, reg) => `${id}${reg ? ' en ' + reg : ''}: en ${easy} lugares puedes llegar o tramitar en línea (${free} sin visa, ${voa} en el aeropuerto, ${eta} formulario en línea).`,
  xCmp: (a, b, g, l, reg) => `${reg ? reg + ': ' : ''}frente a "${a}", con "${b}" es más fácil entrar a ${g} lugares${+l ? ` y más difícil a ${l}` : ''}.`,
  xPlace: (place, id, cat, stay) => `${place} · ${id}: ${lc(cat)}${stay ? ', estadía de ' + stay : ''}.`, reportTitle: (place, id) => `Revisar datos: ${place} · ${id}`,
  reportHead: (place, code, id, status, url) => `**Lugar**: ${place} (${code})\n**Documentos**: ${id}\n**La página muestra**: ${status}\n**Página**: ${url}\n\nLo que dice la página (se llena solo):\n`,
  reportTail: `\n---\n**Lo que sé** (qué país, qué documento, cuándo):\n\n\n**En qué me baso** (una página oficial, la respuesta de una embajada, mi propio viaje, lo que sea):\n\n`,
  saveTitle: '¿A dónde puedo viajar con este pasaporte?', saveVs: (a, b) => `${b}, comparado con ${lc(a)}`,
  aboutHtml: A => `
<h2>Qué es esto</h2>
<p>Un mapa para responder una sola pregunta: con los documentos que tienes, ¿a qué lugares puedes ir sin tramitar antes una visa? Elige un pasaporte (${A.passes.map(lc).join(', ')}) y di si además tienes visa de EE. UU. o green card. Se pueden comparar dos opciones cualesquiera.</p>
<p>Nació de un caso concreto: un pasaporte chino y una green card recién emitida. Muchos países dan facilidades a quien tiene green card o visa estadounidense, a menudo con condiciones, y las listas de internet se contradicen.</p>
<h2>De dónde salen los datos</h2>
<ul>
<li><b>Los pasaportes por sí solos</b>: las tablas de requisitos de visa de Wikipedia, una por pasaporte, con la fecha de revisión en cada fila. Son fuentes secundarias que citan sobre todo Timatic, la base de normas que consultan las aerolíneas al facturar. Comparé cada fila con la base de datos Passport Index (sin cambios desde enero de 2025); donde no coinciden, la ficha lo dice. Si Wikipedia dice visa electrónica y la otra base dice que hace falta visa, se cuenta lo más estricto hasta verificarlo y se marca con rayas.</li>
<li><b>Lo que cambia con la green card</b>: no revisé todos los países. Tomé la lista del artículo de Wikipedia sobre la green card y todas las notas de las tablas que mencionan una visa o residencia de EE. UU., y busqué cada caso en el sitio de inmigración, de la cancillería o de la embajada. Estas reglas suelen nombrar nacionalidades, así que los pasaportes ${and(A.docPasses)} se revisaron por separado, y una regla cuenta solo si su texto incluye esa nacionalidad. "Fuente oficial" quiere decir que leí la página; "solo fuentes secundarias", que no pude; "sin verificar", que las fuentes no coinciden, y el mapa lo cuenta como si no ayudara. En los demás lugares se muestra la regla del pasaporte y la ficha lo dice. El espacio Schengen se trata como uno solo, según el reglamento de la UE.</li>
<li><b>Lo que cambia con la visa de EE. UU.</b>: igual que con la green card, suponiendo una visa vigente en el pasaporte. Cada país pide algo distinto (solo visa de turista o cualquier clase, entradas múltiples, uso previo, vigencia restante), así que cada regla detalla esas cuatro cosas y dice "la fuente no lo dice" cuando no aparece. América, el Caribe y el este de Asia son lo más revisado; en el resto, la mayoría dice "sin revisar por separado".</li>
<li><b>Guatemala</b> es un caso de primera mano: la página de la embajada dice que basta la green card, pero el consulado general en Nueva York lo corrigió por escrito el 5 de octubre de 2026: con pasaporte chino hacen falta 3 años continuos de residencia legal en EE. UU. Por eso existe el botón "menos de 3 años / 3 años o más".</li>
<li><b>Capitales</b>: al abrir un lugar, su capital aparece en la ficha y en el mapa. Los datos vienen de otro mapa mío (<a href="https://github.com/yizhouyu/scratch-map" target="_blank" rel="noopener noreferrer">los datos en GitHub</a>): las coordenadas son de Natural Earth 1:10m (dominio público) y la lista de capitales está escrita a mano (licencia MIT). Si las funciones se reparten entre varias ciudades, se marcan todas con su función; Israel muestra Jerusalén, como Natural Earth y la mayoría de los atlas, con la nota "en disputa"; Palestina y Nauru muestran solo la sede de gobierno. Hong Kong, Macao, Taiwán y los lugares sin capital propia no muestran ninguna.</li>
</ul>
<h2>Qué tan confiables son los datos, por región</h2>
<p>Las dos tablas cuentan las columnas "${A.gc}" y "${A.vs}" y la página las calcula con los datos (${A.total} lugares, con el país propio y el de residencia). Las reglas de los pasaportes vienen solo de fuentes secundarias (Wikipedia); la última columna cuenta las que difieren de la base de datos de enero de 2025.</p>
<h3>${A.gc}</h3>
<div id="cov-gc"></div>
<h3>${A.vs}</h3>
<div id="cov-vs"></div>
<h2>Qué quieren decir los cinco colores</h2>
<ul>
<li><b>Sin visa</b>: muestras el pasaporte y entras; no hay nada que tramitar.</li>
<li><b>Visa a la llegada</b>: se paga en el aeropuerto o la frontera al llegar, a veces con fila o con foto.</li>
<li><b>Visa electrónica o autorización en línea</b>: un formulario en línea antes de volar; todo se hace por internet, sin entregar el pasaporte ni ir a una entrevista, y normalmente se decide en menos de dos semanas. Algunas salen en minutos y otras tardan días, así que conviene pedirla con tiempo. Si se pide en línea pero se tramita como visa consular (por ejemplo, Ecuador con pasaporte chino), va en la clase siguiente.</li>
<li><b>Visa previa</b>: hay que llevar papeles a una embajada o centro de visas, muchas veces en persona; calcula semanas.</li>
<li><b>No se puede o no está claro</b>: no admiten la entrada, suspendieron las visas o las fuentes no dicen nada.</li>
</ul>
<p>"Llegar o tramitar en línea" suma las tres primeras; "nada que hacer antes de volar" suma las dos primeras.</p>
<h2>Lo que esta página no puede hacer por ti</h2>
<ul>
<li>Las reglas cambian, y a veces rápido. <b>Antes de viajar, confirma con la embajada del destino y con tu aerolínea.</b></li>
<li>Solo cubre visitas cortas de turismo; no tránsito, trabajo ni estudios.</li>
<li>Los sistemas de las aerolíneas suelen mirar solo la nacionalidad del pasaporte e ignorar la green card. Lleva la tarjeta física y haz el check-in en un mostrador, con un empleado de la aerolínea.</li>
<li>No necesitar visa no garantiza la entrada: decide el oficial de migración, que puede revisar la vigencia del pasaporte, el boleto de regreso y el dinero.</li>
<li>Hong Kong, Macao, Taiwán y los territorios de ultramar aparecen de forma desigual en las tablas de origen; la ficha lo explica.</li>
<li>El mapa base es de Natural Earth; las fronteras son las suyas y no expresan una posición de este sitio.</li>
</ul>
<h2>Fuentes</h2>
<p class="src">Tablas de requisitos de visa: ${A.wiki.map(w => `<a href="${w.url}" rel="noopener">${lc(w.name)}</a> (revisada el ${day(w.chk)})`).join(', ')} (Wikipedia en inglés, CC BY-SA 4.0, adaptadas y traducidas); <a href="https://github.com/ilyankou/passport-index-dataset" rel="noopener">base de datos Passport Index</a>; mapa de <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a> a través de <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>; nombres de lugares de Unicode CLDR. Los enlaces a las páginas oficiales de cada país están en su ficha.</p>
<p class="src">En la primera visita la página supone qué pasaporte mostrar por el idioma del navegador; no busca dónde estás. El pasaporte que eliges se guarda solo en tu navegador.</p>
<p class="src">Esta página cuenta las visitas y qué funciones se usan, de forma anónima. No guarda datos personales.</p>
<p class="src">La página y sus datos son públicos en GitHub: <a class="gh" href="https://github.com/yizhouyu/yizhouyu.github.io/tree/master/demo/visa" target="_blank" rel="noopener noreferrer">yizhouyu/yizhouyu.github.io</a>. Para avisar de un error, usa "¿Cambió alguna regla? Avísame" al final de la ficha de un lugar. El español no es mi lengua materna: si algo suena raro, dímelo.</p>
<p class="src maps">Más mapas, en inglés: <a href="/trip/">a dónde hemos ido</a> · <a href="/vlogs/">mapa de videos</a>. Otros proyectos pequeños: <a href="/demo/">todos</a>.</p>
<p class="src">Los lugares revisados para la visa de EE. UU. y la green card también tienen su propia página: ${A.hubs.map(h => `<a href="${h.url}">${lc(h.name)}${h.other ? ' (en inglés)' : ''}</a>`).join(', ')}.</p>`,
};
