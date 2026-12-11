/*
 * Zambujeira · Tide & Moon — páginas-guia para os motores de busca.
 *
 * Gera, nas quatro línguas, páginas leves e só com texto (sem 3D) a partir dos mesmos
 * dados do site, para que o Google tenha conteúdo próprio para indexar:
 *   /mares                  /en/tides           /de/gezeiten        /fr/marees
 *   /pesca                  /en/fishing         /de/angeln          /fr/peche
 *   /trilho-dos-pescadores  /en/fishermens-trail /de/fischerpfad    /fr/sentier-des-pecheurs
 *
 * Corre sozinho no fim de `node build.js` (depois de gerar as línguas), por isso a tábua de
 * marés acompanha sempre os dados do mês. Os textos das marés, pesqueiros, espécies e regras
 * vêm dos scripts já traduzidos (js/app.<língua>.<hash>.js); os textos fixos destas páginas
 * estão em T, mais abaixo.
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const acorn = require('acorn');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://zambujeira.pt';
const LANGS = ['pt', 'en', 'de', 'fr'];
const LOC = { pt: 'pt-PT', en: 'en-GB', de: 'de-DE', fr: 'fr-FR' };
const OG = { pt: 'pt_PT', en: 'en_GB', de: 'de_DE', fr: 'fr_FR' };
const HOME = { pt: '/', en: '/en', de: '/de', fr: '/fr' };
const LNOME = { pt: 'Português', en: 'English', de: 'Deutsch', fr: 'Français' };
const URL = {
  mares: { pt: '/mares', en: '/en/tides', de: '/de/gezeiten', fr: '/fr/marees' },
  pesca: { pt: '/pesca', en: '/en/fishing', de: '/de/angeln', fr: '/fr/peche' },
  trilho: { pt: '/trilho-dos-pescadores', en: '/en/fishermens-trail', de: '/de/fischerpfad', fr: '/fr/sentier-des-pecheurs' },
};
const IMG_TRILHO = 'img/trilho-dos-pescadores.894d8735.webp';

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* ---------- textos fixos ---------- */
const T = {
  pt: {
    site: 'Zambujeira · Tide & Moon', guias: 'Guias', inicio: 'Início', lingua: 'Língua',
    nav: { mares: 'Tábua de marés', pesca: 'Pesca', trilho: 'Trilho dos Pescadores' },
    cta: 'Abrir o site completo, com o mapa 3D', aviso: 'Informação indicativa. Confirma sempre as condições do mar no local.',
    sos: 'Emergência: 112',
    m: {
      title: (M, a) => `Tábua de marés da Zambujeira do Mar · ${M} de ${a}`,
      desc: (m, a) => `Horas da maré alta e da maré baixa na Zambujeira do Mar em ${m} de ${a}, dia a dia: altura da água, coeficiente, nascer e pôr do sol e fases da lua.`,
      h1: 'Tábua de marés da Zambujeira do Mar', sub: (M, a) => `${M} de ${a}`,
      lead: 'As horas da maré alta e da maré baixa para cada dia do mês, com a altura da água, o coeficiente e o nascer e o pôr do sol.',
      atual: d => `Atualizado a ${d}.`,
      hoje: 'Hoje', alta: 'Maré alta', baixa: 'Maré baixa', coef: 'Coeficiente', dia: 'Dia', sol: 'Sol', coefC: 'Coef.',
      forca: [['c4', 'Muito forte, 85+'], ['c3', 'Forte, 70 a 84'], ['c2', 'Média, 50 a 69'], ['c1', 'Fraca, abaixo de 50']],
      mesTab: (M, a) => `Marés de ${M.toLowerCase()} de ${a}, dia a dia`,
      prox: (M, a) => `${M} de ${a}, provisório`,
      proxNota: 'Ainda são valores provisórios. Os dias com * são estimados a partir das marés de Sines; os outros já vêm do Wisuki.',
      ler: 'Como ler a tábua',
      lerP: [
        'Há quase sempre duas marés altas e duas marés baixas por dia, com cerca de seis horas e um quarto entre cada uma. A altura é a da água acima do zero hidrográfico, em metros.',
        'O coeficiente mede a força da maré numa escala de 20 a 120. Quanto mais alto, mais a água sobe na maré alta e mais desce na maré baixa, e mais rocha fica a descoberto. As marés mais fortes chegam com a lua cheia e a lua nova.',
      ],
      luas: 'As fases da lua este mês',
      fonte: 'Marés, sol e lua: Wisuki, conferidos com as marés de Sines.',
      ver: 'Ver as marés no site, com o gráfico de cada dia',
    },
    p: {
      title: 'Pesca na Zambujeira do Mar · pesqueiros, espécies e regras',
      desc: m => `Onde e como pescar à rocha na Zambujeira do Mar em ${m}: pesqueiros, espécies, isco, tamanhos mínimos e as regras do Parque Natural.`,
      h1: 'Pesca à rocha na Zambujeira do Mar',
      lead: m => `Os pesqueiros desta costa, o que se apanha em ${m}, com que isco e como, os tamanhos mínimos e as regras do Parque Natural do Sudoeste Alentejano e Costa Vicentina.`,
      melhores: m => `Os melhores dias de ${m}`,
      melhoresP: 'O critério é sempre o mesmo: maré forte, com coeficiente acima de 75, e a maré a acabar de subir ainda com luz do dia.',
      onde: 'Onde', isco: 'Isco', pesqueiros: 'Pesqueiros', especies: m => `Espécies de ${m}`,
      esp: 'Espécies', melhor: 'Melhor altura', como: 'Como', picada: 'A picada', tec: 'Técnica',
      regras: 'Regras', tamanhos: 'Tamanhos mínimos de captura', sci: 'Nome científico', minimo: 'Mínimo', obs: 'Observações',
      tamNota: 'Mede-se da ponta do focinho ao extremo da barbatana caudal. Abaixo do mínimo, devolve ao mar de imediato.',
      coef: 'coef.', ver: 'Ver a pesca no site, com as montagens desenhadas',
    },
    t: {
      title: 'Trilho dos Pescadores na Zambujeira do Mar · etapas e mapa',
      desc: 'O Trilho dos Pescadores da Rota Vicentina na Zambujeira do Mar: 15 km junto ao mar, da Entrada da Barca à Azenha do Mar, com as duas etapas, abastecimento e avisos.',
      h1: 'Trilho dos Pescadores na Zambujeira do Mar',
      lead: 'O troço da Rota Vicentina que passa pela Zambujeira: cerca de 15 km sempre junto ao mar, da Entrada da Barca à Azenha do Mar, pelas praias dos Alteirinhos, do Carvalhal, dos Machados e da Amália.',
      alt: 'O Trilho dos Pescadores no mapa 3D do site, da Entrada da Barca, em cima, até ao Carvalhal, passando pela vila da Zambujeira',
      leg: 'O traçado no mapa 3D do site, com a vila da Zambujeira a meio.',
      ver3d: 'Ver o trilho no mapa 3D',
      etapas: 'As duas etapas',
      e1: 'Entra no mapa pela Entrada da Barca, um pequeno porto de pesca com dois restaurantes ao km 18, e acaba na Capela de Nossa Senhora do Mar, na Zambujeira. Ao km 9,5 passa pela aldeia do Cavaleiro.',
      e2: 'Começa na Capela de Nossa Senhora do Mar e segue pelas praias dos Alteirinhos, do Carvalhal, dos Machados e da Amália até ao porto de pesca da Azenha do Mar, ao km 9,5. Ao km 6,5 há um desvio assinalado de 2 km até à aldeia do Brejão. Acaba em Odeceixe, com a vista da Ponta em Branco.',
      dist: 'Distância', dur: 'Duração', sub: 'Subida', dif: 'Dificuldade', mod: 'moderada', dific: 'difícil',
      antes: 'Antes de ir',
      li: [
        'O trilho está sinalizado nos dois sentidos, com marcas azuis e verdes.',
        'Grande parte do caminho é areia solta, que cansa mais do que a distância faz pensar. Leva água: entre a Zambujeira e a Azenha do Mar o único sítio para abastecer fica no desvio para o Brejão.',
        'Há troços na beira da arriba. Não te aproximes da borda, sobretudo com vento.',
        'Perto da Praia da Amália o trilho segue um desvio por risco de derrocada. O traçado do mapa do site já é o atual; confirma os avisos de cada etapa no site da Rota Vicentina antes de sair.',
      ],
      mareLi: 'Na maré alta algumas praias ficam quase sem areia. Vê as horas na tábua de marés.',
      rv: 'Traçados GPX e avisos na Rota Vicentina',
      rvBase: 'https://rotavicentina.com/trilhos/',
    },
  },
  en: {
    site: 'Zambujeira · Tide & Moon', guias: 'Guides', inicio: 'Home', lingua: 'Language',
    nav: { mares: 'Tide table', pesca: 'Fishing', trilho: "Fishermen's Trail" },
    cta: 'Open the full site, with the 3D map', aviso: 'Information for guidance only. Always check sea conditions on site.',
    sos: 'Emergency: 112',
    m: {
      title: (M, a) => `Zambujeira do Mar tide table · ${M} ${a}`,
      desc: (m, a) => `High and low tide times in Zambujeira do Mar for ${m} ${a}, day by day: water height, tidal coefficient, sunrise and sunset, and moon phases.`,
      h1: 'Zambujeira do Mar tide table', sub: (M, a) => `${M} ${a}`,
      lead: 'High and low tide times for every day of the month, with the water height, the tidal coefficient and sunrise and sunset.',
      atual: d => `Updated ${d}.`,
      hoje: 'Today', alta: 'High tide', baixa: 'Low tide', coef: 'Coefficient', dia: 'Day', sol: 'Sun', coefC: 'Coef.',
      forca: [['c4', 'Very strong, 85+'], ['c3', 'Strong, 70 to 84'], ['c2', 'Medium, 50 to 69'], ['c1', 'Weak, below 50']],
      mesTab: (M, a) => `${M} ${a} tides, day by day`,
      prox: (M, a) => `${M} ${a}, provisional`,
      proxNota: 'These values are still provisional. Days marked * are estimated from the tides at Sines; the others already come from Wisuki.',
      ler: 'How to read the table',
      lerP: [
        'There are almost always two high tides and two low tides a day, about six and a quarter hours apart. The height is the water level above chart datum, in metres.',
        'The coefficient measures the strength of the tide on a scale from 20 to 120. The higher it is, the higher the water rises at high tide and the lower it drops at low tide, uncovering more rock. The strongest tides come with the full moon and the new moon.',
      ],
      luas: "This month's moon phases",
      fonte: 'Tides, sun and moon: Wisuki, checked against the tides at Sines.',
      ver: 'See the tides on the site, with a chart for each day',
    },
    p: {
      title: 'Fishing in Zambujeira do Mar · spots, species and rules',
      desc: m => `Where and how to fish from the rocks in Zambujeira do Mar in ${m}: fishing spots, species, bait, minimum sizes and the Natural Park rules.`,
      h1: 'Rock fishing in Zambujeira do Mar',
      lead: m => `The fishing spots on this coast, what bites in ${m}, with which bait and how, minimum sizes and the rules of the Southwest Alentejo and Vicentine Coast Natural Park.`,
      melhores: m => `The best days in ${m}`,
      melhoresP: 'The rule is always the same: a strong tide, with a coefficient above 75, and the tide just finishing its rise while there is still daylight.',
      onde: 'Where', isco: 'Bait', pesqueiros: 'Fishing spots', especies: m => `Species in ${m}`,
      esp: 'Species', melhor: 'Best time', como: 'How', picada: 'The bite', tec: 'Technique',
      regras: 'Rules', tamanhos: 'Minimum catch sizes', sci: 'Scientific name', minimo: 'Minimum', obs: 'Notes',
      tamNota: 'Measured from the tip of the snout to the end of the tail fin. Below the minimum, return it to the sea straight away.',
      coef: 'coef.', ver: 'See fishing on the site, with the rigs drawn to scale',
    },
    t: {
      title: "Fishermen's Trail in Zambujeira do Mar · stages and map",
      desc: "The Rota Vicentina Fishermen's Trail in Zambujeira do Mar: 15 km along the sea from Entrada da Barca to Azenha do Mar, with both stages, supplies and warnings.",
      h1: "Fishermen's Trail in Zambujeira do Mar",
      lead: 'The stretch of the Rota Vicentina that passes through Zambujeira: about 15 km right by the sea, from Entrada da Barca to Azenha do Mar, past the beaches of Alteirinhos, Carvalhal, Machados and Amália.',
      alt: "The Fishermen's Trail on the site's 3D map, from Entrada da Barca at the top to Carvalhal, passing through the village of Zambujeira",
      leg: "The route on the site's 3D map, with the village of Zambujeira in the middle.",
      ver3d: 'See the trail on the 3D map',
      etapas: 'The two stages',
      e1: 'It enters the map at Entrada da Barca, a small fishing harbour with two restaurants at km 18, and ends at the Chapel of Nossa Senhora do Mar in Zambujeira. At km 9.5 it passes through the village of Cavaleiro.',
      e2: 'It starts at the Chapel of Nossa Senhora do Mar and follows the beaches of Alteirinhos, Carvalhal, Machados and Amália to the fishing harbour of Azenha do Mar at km 9.5. At km 6.5 a signposted 2 km detour leads to the village of Brejão. It ends in Odeceixe, with the view from Ponta em Branco.',
      dist: 'Distance', dur: 'Time', sub: 'Ascent', dif: 'Difficulty', mod: 'moderate', dific: 'hard',
      antes: 'Before you go',
      li: [
        'The trail is waymarked in both directions, with blue and green marks.',
        'Much of the path is loose sand, which is more tiring than the distance suggests. Take water: between Zambujeira and Azenha do Mar the only place for supplies is on the detour to Brejão.',
        'Some stretches run along the cliff edge. Keep away from the edge, especially in wind.',
        "Near Praia da Amália the trail follows a detour because of landslide risk. The route on the site's map is the current one; check each stage's warnings on the Rota Vicentina website before you set off.",
      ],
      mareLi: 'At high tide some beaches have almost no sand left. Check the times in the tide table.',
      rv: 'GPX tracks and warnings on the Rota Vicentina website',
      rvBase: 'https://rotavicentina.com/en/trilhos/',
    },
  },
  de: {
    site: 'Zambujeira · Tide & Moon', guias: 'Ratgeber', inicio: 'Start', lingua: 'Sprache',
    nav: { mares: 'Gezeitentabelle', pesca: 'Angeln', trilho: 'Fischerpfad' },
    cta: 'Die ganze Seite mit der 3D-Karte öffnen', aviso: 'Nur zur Orientierung. Prüfe die Bedingungen am Meer immer vor Ort.',
    sos: 'Notruf: 112',
    m: {
      title: (M, a) => `Gezeitentabelle Zambujeira do Mar · ${M} ${a}`,
      desc: (m, a) => `Hoch- und Niedrigwasser in Zambujeira do Mar im ${m} ${a}, Tag für Tag: Wasserstand, Koeffizient, Sonnenauf- und -untergang und Mondphasen.`,
      h1: 'Gezeitentabelle Zambujeira do Mar', sub: (M, a) => `${M} ${a}`,
      lead: 'Hoch- und Niedrigwasser für jeden Tag des Monats, mit Wasserstand, Gezeitenkoeffizient und Sonnenauf- und -untergang.',
      atual: d => `Aktualisiert am ${d}.`,
      hoje: 'Heute', alta: 'Hochwasser', baixa: 'Niedrigwasser', coef: 'Koeffizient', dia: 'Tag', sol: 'Sonne', coefC: 'Koeff.',
      forca: [['c4', 'Sehr stark, 85+'], ['c3', 'Stark, 70 bis 84'], ['c2', 'Mittel, 50 bis 69'], ['c1', 'Schwach, unter 50']],
      mesTab: (M, a) => `Gezeiten im ${M} ${a}, Tag für Tag`,
      prox: (M, a) => `${M} ${a}, vorläufig`,
      proxNota: 'Das sind noch vorläufige Werte. Die Tage mit * sind aus den Gezeiten von Sines geschätzt; die anderen kommen schon von Wisuki.',
      ler: 'So liest du die Tabelle',
      lerP: [
        'Es gibt fast immer zwei Hoch- und zwei Niedrigwasser am Tag, mit etwa sechseinviertel Stunden dazwischen. Die Höhe ist der Wasserstand über Seekartennull, in Metern.',
        'Der Koeffizient misst die Stärke der Tide auf einer Skala von 20 bis 120. Je höher er ist, desto höher steigt das Wasser bei Hochwasser, desto tiefer fällt es bei Niedrigwasser und desto mehr Fels liegt frei. Die stärksten Tiden kommen mit Vollmond und Neumond.',
      ],
      luas: 'Die Mondphasen in diesem Monat',
      fonte: 'Gezeiten, Sonne und Mond: Wisuki, mit den Gezeiten von Sines abgeglichen.',
      ver: 'Die Gezeiten auf der Seite ansehen, mit einer Kurve für jeden Tag',
    },
    p: {
      title: 'Angeln in Zambujeira do Mar · Angelplätze, Arten und Regeln',
      desc: m => `Wo und wie man im ${m} in Zambujeira do Mar vom Fels angelt: Angelplätze, Arten, Köder, Mindestmaße und die Regeln des Naturparks.`,
      h1: 'Felsangeln in Zambujeira do Mar',
      lead: m => `Die Angelplätze dieser Küste, was im ${m} beißt, mit welchem Köder und wie, die Mindestmaße und die Regeln des Naturparks Südwest-Alentejo und Costa Vicentina.`,
      melhores: m => `Die besten Tage im ${m}`,
      melhoresP: 'Die Regel ist immer dieselbe: starke Tide mit einem Koeffizienten über 75 und das Wasser, das gerade aufhört zu steigen, solange es noch hell ist.',
      onde: 'Wo', isco: 'Köder', pesqueiros: 'Angelplätze', especies: m => `Arten im ${m}`,
      esp: 'Arten', melhor: 'Beste Zeit', como: 'Wie', picada: 'Der Biss', tec: 'Technik',
      regras: 'Regeln', tamanhos: 'Mindestmaße', sci: 'Wissenschaftlicher Name', minimo: 'Minimum', obs: 'Hinweise',
      tamNota: 'Gemessen von der Schnauzenspitze bis zum Ende der Schwanzflosse. Unter dem Mindestmaß sofort ins Meer zurücksetzen.',
      coef: 'Koeff.', ver: 'Das Angeln auf der Seite ansehen, mit maßstabsgetreuen Montagen',
    },
    t: {
      title: 'Fischerpfad in Zambujeira do Mar · Etappen und Karte',
      desc: 'Der Fischerpfad der Rota Vicentina in Zambujeira do Mar: 15 km am Meer von Entrada da Barca bis Azenha do Mar, mit beiden Etappen, Einkehr und Hinweisen.',
      h1: 'Fischerpfad in Zambujeira do Mar',
      lead: 'Der Abschnitt der Rota Vicentina, der durch Zambujeira führt: rund 15 km immer am Meer, von Entrada da Barca bis Azenha do Mar, vorbei an den Stränden Alteirinhos, Carvalhal, Machados und Amália.',
      alt: 'Der Fischerpfad auf der 3D-Karte der Seite, von Entrada da Barca oben bis Carvalhal, durch das Dorf Zambujeira',
      leg: 'Der Verlauf auf der 3D-Karte der Seite, mit dem Dorf Zambujeira in der Mitte.',
      ver3d: 'Den Pfad auf der 3D-Karte ansehen',
      etapas: 'Die beiden Etappen',
      e1: 'Sie kommt bei Entrada da Barca auf die Karte, einem kleinen Fischerhafen mit zwei Restaurants bei km 18, und endet an der Kapelle Nossa Senhora do Mar in Zambujeira. Bei km 9,5 führt sie durch das Dorf Cavaleiro.',
      e2: 'Sie beginnt an der Kapelle Nossa Senhora do Mar und folgt den Stränden Alteirinhos, Carvalhal, Machados und Amália bis zum Fischerhafen Azenha do Mar bei km 9,5. Bei km 6,5 führt ein ausgeschilderter Abstecher von 2 km ins Dorf Brejão. Sie endet in Odeceixe, mit dem Blick von der Ponta em Branco.',
      dist: 'Länge', dur: 'Dauer', sub: 'Aufstieg', dif: 'Schwierigkeit', mod: 'mittel', dific: 'schwer',
      antes: 'Bevor du losgehst',
      li: [
        'Der Pfad ist in beide Richtungen markiert, mit blauen und grünen Zeichen.',
        'Ein großer Teil des Wegs ist lockerer Sand, der mehr ermüdet, als die Länge vermuten lässt. Nimm Wasser mit: Zwischen Zambujeira und Azenha do Mar gibt es nur beim Abstecher nach Brejão etwas zu kaufen.',
        'Manche Abschnitte führen an der Klippenkante entlang. Halte Abstand vom Rand, vor allem bei Wind.',
        'Bei der Praia da Amália folgt der Pfad wegen Felssturzgefahr einer Umleitung. Der Verlauf auf der Karte der Seite ist der aktuelle; lies vor dem Losgehen die Hinweise zu jeder Etappe auf der Website der Rota Vicentina.',
      ],
      mareLi: 'Bei Hochwasser bleibt an manchen Stränden kaum Sand. Die Zeiten stehen in der Gezeitentabelle.',
      rv: 'GPX-Tracks und Hinweise bei der Rota Vicentina',
      rvBase: 'https://rotavicentina.com/en/trilhos/',
    },
  },
  fr: {
    site: 'Zambujeira · Tide & Moon', guias: 'Guides', inicio: 'Accueil', lingua: 'Langue',
    nav: { mares: 'Horaires des marées', pesca: 'Pêche', trilho: 'Sentier des Pêcheurs' },
    cta: 'Ouvrir le site complet, avec la carte 3D', aviso: 'Informations indicatives. Vérifiez toujours l’état de la mer sur place.',
    sos: 'Urgences : 112',
    m: {
      title: (M, a) => `Horaires des marées Zambujeira do Mar · ${M} ${a}`,
      desc: (m, a) => `Heures de pleine mer et de basse mer à Zambujeira do Mar en ${m} ${a}, jour par jour : hauteur d’eau, coefficient, lever et coucher du soleil et phases de la lune.`,
      h1: 'Horaires des marées à Zambujeira do Mar', sub: (M, a) => `${M} ${a}`,
      lead: 'Les heures de pleine mer et de basse mer pour chaque jour du mois, avec la hauteur d’eau, le coefficient de marée et le lever et le coucher du soleil.',
      atual: d => `Mis à jour le ${d}.`,
      hoje: 'Aujourd’hui', alta: 'Pleine mer', baixa: 'Basse mer', coef: 'Coefficient', dia: 'Jour', sol: 'Soleil', coefC: 'Coef.',
      forca: [['c4', 'Très forte, 85+'], ['c3', 'Forte, 70 à 84'], ['c2', 'Moyenne, 50 à 69'], ['c1', 'Faible, moins de 50']],
      mesTab: (M, a) => `Marées de ${M.toLowerCase()} ${a}, jour par jour`,
      prox: (M, a) => `${M} ${a}, provisoire`,
      proxNota: 'Ce sont encore des valeurs provisoires. Les jours marqués * sont estimés à partir des marées de Sines ; les autres viennent déjà de Wisuki.',
      ler: 'Comment lire le tableau',
      lerP: [
        'Il y a presque toujours deux pleines mers et deux basses mers par jour, à environ six heures et quart d’intervalle. La hauteur est celle de l’eau au-dessus du zéro hydrographique, en mètres.',
        'Le coefficient mesure la force de la marée sur une échelle de 20 à 120. Plus il est élevé, plus l’eau monte à pleine mer et descend à basse mer, et plus la roche se découvre. Les plus fortes marées arrivent avec la pleine lune et la nouvelle lune.',
      ],
      luas: 'Les phases de la lune ce mois-ci',
      fonte: 'Marées, soleil et lune : Wisuki, vérifiés avec les marées de Sines.',
      ver: 'Voir les marées sur le site, avec la courbe de chaque jour',
    },
    p: {
      title: 'Pêche à Zambujeira do Mar · postes, espèces et règles',
      desc: m => `Où et comment pêcher en rochers à Zambujeira do Mar en ${m} : postes de pêche, espèces, appâts, tailles minimales et règles du Parc naturel.`,
      h1: 'Pêche en rochers à Zambujeira do Mar',
      lead: m => `Les postes de pêche de cette côte, ce qui se prend en ${m}, avec quel appât et comment, les tailles minimales et les règles du Parc naturel du Sud-Ouest alentejan et de la Côte vicentine.`,
      melhores: m => `Les meilleurs jours de ${m}`,
      melhoresP: 'Le critère est toujours le même : une forte marée, avec un coefficient supérieur à 75, et la marée qui finit de monter quand il fait encore jour.',
      onde: 'Où', isco: 'Appât', pesqueiros: 'Postes de pêche', especies: m => `Espèces de ${m}`,
      esp: 'Espèces', melhor: 'Meilleur moment', como: 'Comment', picada: 'La touche', tec: 'Technique',
      regras: 'Règles', tamanhos: 'Tailles minimales de capture', sci: 'Nom scientifique', minimo: 'Minimum', obs: 'Remarques',
      tamNota: 'Se mesure du bout du museau à l’extrémité de la nageoire caudale. En dessous du minimum, remettez-le à l’eau tout de suite.',
      coef: 'coef.', ver: 'Voir la pêche sur le site, avec les montages dessinés à l’échelle',
    },
    t: {
      title: 'Sentier des Pêcheurs à Zambujeira do Mar · étapes et carte',
      desc: 'Le Sentier des Pêcheurs de la Rota Vicentina à Zambujeira do Mar : 15 km au bord de la mer, d’Entrada da Barca à Azenha do Mar, avec les deux étapes, le ravitaillement et les avis.',
      h1: 'Sentier des Pêcheurs à Zambujeira do Mar',
      lead: 'Le tronçon de la Rota Vicentina qui passe par Zambujeira : environ 15 km toujours au bord de la mer, d’Entrada da Barca à Azenha do Mar, par les plages d’Alteirinhos, de Carvalhal, de Machados et d’Amália.',
      alt: 'Le Sentier des Pêcheurs sur la carte 3D du site, d’Entrada da Barca en haut jusqu’à Carvalhal, en passant par le village de Zambujeira',
      leg: 'Le tracé sur la carte 3D du site, avec le village de Zambujeira au milieu.',
      ver3d: 'Voir le sentier sur la carte 3D',
      etapas: 'Les deux étapes',
      e1: 'Elle entre sur la carte à Entrada da Barca, un petit port de pêche avec deux restaurants au km 18, et se termine à la chapelle Nossa Senhora do Mar, à Zambujeira. Au km 9,5, elle traverse le village de Cavaleiro.',
      e2: 'Elle part de la chapelle Nossa Senhora do Mar et suit les plages d’Alteirinhos, de Carvalhal, de Machados et d’Amália jusqu’au port de pêche d’Azenha do Mar, au km 9,5. Au km 6,5, un détour balisé de 2 km mène au village de Brejão. Elle se termine à Odeceixe, avec la vue depuis la Ponta em Branco.',
      dist: 'Distance', dur: 'Durée', sub: 'Dénivelé positif', dif: 'Difficulté', mod: 'modérée', dific: 'difficile',
      antes: 'Avant de partir',
      li: [
        'Le sentier est balisé dans les deux sens, avec des marques bleues et vertes.',
        'Une grande partie du chemin est du sable meuble, plus fatigant que la distance ne le laisse penser. Emportez de l’eau : entre Zambujeira et Azenha do Mar, le seul endroit pour se ravitailler est sur le détour vers Brejão.',
        'Certains tronçons longent le bord de la falaise. Restez à distance du bord, surtout par vent fort.',
        'Près de la Praia da Amália, le sentier suit une déviation à cause d’un risque d’éboulement. Le tracé de la carte du site est le tracé actuel ; consultez les avis de chaque étape sur le site de la Rota Vicentina avant de partir.',
      ],
      mareLi: 'À marée haute, certaines plages n’ont presque plus de sable. Consultez les heures dans les horaires des marées.',
      rv: 'Traces GPX et avis sur le site de la Rota Vicentina',
      rvBase: 'https://rotavicentina.com/en/trilhos/',
    },
  },
};
const ETAPAS = [
  { n: 'Almograve » Zambujeira do Mar', slug: 'almograve-zambujeira-do-mar', km: [21.5], dur: '5:50 h', sub: 162, dif: 'mod', txt: 'e1' },
  { n: 'Zambujeira do Mar » Odeceixe', slug: 'zambujeira-do-mar-odeceixe', km: [18.7], dur: '5:40 h', sub: 303, dif: 'dific', txt: 'e2' },
];

/* ---------- dados do site (dos scripts já traduzidos) ---------- */
const WANT = ['MES', 'D', 'SPOTS', 'SPECIES', 'RULES', 'SIZES', 'MARES_EXTRA', 'PICKS'];
function dados(lang) {
  const page = lang === 'pt' ? 'index.html' : `${lang}.html`;
  const m = read(page).match(lang === 'pt' ? /js\/(app\.[0-9a-f]{8}\.js)/ : new RegExp(`js/(app\\.${lang}\\.[0-9a-f]{8}\\.js)`));
  if (!m) throw new Error(`paginas: não encontrei o script da página ${page}`);
  const src = read('js/' + m[1]);
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script' });
  const out = {};
  for (const st of ast.body) {
    if (st.type !== 'VariableDeclaration') continue;
    for (const d of st.declarations) if (d.id.type === 'Identifier' && WANT.includes(d.id.name) && d.init)
      out[d.id.name] = vm.runInNewContext('(' + src.slice(d.init.start, d.init.end) + ')', {});
  }
  for (const k of WANT) if (!out[k]) throw new Error(`paginas: faltam os dados ${k} em ${m[1]}`);
  return out;
}

/* ---------- utilidades ---------- */
const num = (lang, v, dec = 1) => v == null ? '' : Number(v).toLocaleString(LOC[lang], { minimumFractionDigits: dec, maximumFractionDigits: dec });
const mesNome = (lang, ano, mes, cap) => { const s = new Intl.DateTimeFormat(LOC[lang], { month: 'long', timeZone: 'UTC' }).format(Date.UTC(ano, mes, 15)); return cap ? s[0].toUpperCase() + s.slice(1) : s; };
const diaSemana = (lang, ano, mes, d) => new Intl.DateTimeFormat(LOC[lang], { weekday: 'short', timeZone: 'UTC' }).format(Date.UTC(ano, mes, d)).replace('.', '');
const ymd = (a, m, d) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const forca = c => c == null ? '' : c >= 85 ? 'c4' : c >= 70 ? 'c3' : c >= 50 ? 'c2' : 'c1';
const LUA = { nova: '🌑', qc: '🌓', cheia: '🌕', qm: '🌗' };
const HOJE = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' });

// Letras de reserva com as medidas das do site: enquanto a Instrument Sans, a Bricolage e a Anton
// descarregam, o texto ocupa o mesmo espaço e a página não salta quando a letra troca.
// Larguras médias medidas no texto das páginas-guia (fontTools); A = Arial/Helvetica/Liberation, R = Roboto, D = DejaVu Sans.
const LOCAIS = {
  A: ['Arial', 'ArialMT', 'Helvetica', 'Liberation Sans', 'LiberationSans', 'Arimo'],
  A7: ['Arial Bold', 'Arial-BoldMT', 'Helvetica Bold', 'Helvetica-Bold', 'Liberation Sans Bold', 'LiberationSans-Bold', 'Arimo Bold'],
  R: ['Roboto', 'Roboto-Regular', 'Roboto Regular'],
  R7: ['Roboto Bold', 'Roboto-Bold'],
  D: ['DejaVu Sans', 'DejaVuSans'],
  D7: ['DejaVu Sans Bold', 'DejaVuSans-Bold'],
};
// [família, peso, locais, size-adjust, ascent, descent] — ascent/descent já divididos pelo size-adjust
const RESERVA = [
  ['Instrument Sans A', 400, 'A', 99.5, 97.5, 25.1], ['Instrument Sans A', 700, 'A7', 96.8, 100.2, 25.8],
  ['Instrument Sans R', 400, 'R', 100.6, 96.4, 24.8], ['Instrument Sans R', 700, 'R7', 101.7, 95.4, 24.6],
  ['Instrument Sans D', 400, 'D', 87.9, 110.3, 28.4], ['Instrument Sans D', 700, 'D7', 80.7, 120.1, 31.0],
  ['Bricolage A', 700, 'A7', 91.8, 101.3, 29.4], ['Bricolage R', 700, 'R7', 97.2, 95.7, 27.8], ['Bricolage D', 700, 'D7', 77.5, 120.0, 34.8],
  ['Anton A', 400, 'A7', 70.1, 167.8, 46.9], ['Anton R', 400, 'R7', 75.7, 155.4, 43.5], ['Anton D', 400, 'D7', 63.7, 184.7, 51.7],
];
const FONTE_RESERVA = RESERVA.map(([f, w, l, sa, as, de]) =>
  `@font-face{font-family:"${f}";font-weight:${w};src:${LOCAIS[l].map(n => `local("${n}")`).join(',')};size-adjust:${sa}%;ascent-override:${as}%;descent-override:${de}%;line-gap-override:0%}`).join('');
const PILHA = {
  texto: '"Instrument Sans","Instrument Sans A","Instrument Sans R","Instrument Sans D",system-ui,-apple-system,sans-serif',
  titulo: '"Bricolage Grotesque","Bricolage A","Bricolage R","Bricolage D",sans-serif',
  grande: 'Anton,"Anton A","Anton R","Anton D",Impact,sans-serif',
};

function fontFaces() {
  return (read('index.html').match(/@font-face\{[^}]*\}/g) || []).map(f => f.replace(/url\((?:\.\/)?fonts\//g, 'url(/fonts/')).join('');
}
function logo() {
  const m = read('index.html').match(/<svg class="logo"[\s\S]*?<\/svg>/);
  return m ? m[0].replace(/ role="img"/, ' role="img" focusable="false"') : 'Zambujeira · Tide &amp; Moon';
}
function icon() { const m = read('index.html').match(/<link rel="icon"[^>]*>/); return m ? m[0] : ''; }

const CSS = `:root{--paper:#F3F4F1;--ink:#131E1C;--soft:#5A6764;--line:#DFE3DE;--sea:#0E585F;--sea-2:#6AA0A2;--sea-3:#B9D2D2;--sea-4:#E4EBEA;--accent:#F07529;--accent-bg:#FCEADF}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.6 ${PILHA.texto};-webkit-font-smoothing:antialiased}
a{color:var(--sea)}a:hover{color:var(--accent)}
.g-top{background:var(--sea);color:#fff}
.g-in{max-width:980px;margin:0 auto;padding:0 20px}
.g-bar{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 0}
.g-brand{display:block;width:150px;color:#fff}.g-brand svg{display:block;width:100%;height:auto}
.g-lang{display:flex;gap:2px;flex-wrap:wrap}.g-lang a{color:#fff;opacity:.72;text-decoration:none;font-weight:600;font-size:.8rem;padding:6px 8px;border-radius:8px}.g-lang a:hover{opacity:1;color:#fff}.g-lang a[aria-current]{opacity:1;background:rgba(255,255,255,.16)}
.g-nav{display:flex;gap:6px;flex-wrap:wrap;padding:0 0 14px}.g-nav a{color:#fff;text-decoration:none;font-weight:600;font-size:.86rem;padding:7px 12px;border-radius:999px;background:rgba(255,255,255,.1)}.g-nav a:hover{background:rgba(255,255,255,.2);color:#fff}.g-nav a[aria-current]{background:#fff;color:var(--sea)}
main{max-width:980px;margin:0 auto;padding:6px 20px 48px}
.g-crumbs{font-size:.8rem;color:var(--soft);margin:18px 0 6px}.g-crumbs a{color:var(--soft)}
h1{font-family:${PILHA.grande};font-weight:400;text-transform:uppercase;color:var(--sea);font-size:clamp(2rem,1.3rem + 3.2vw,3.3rem);line-height:1.04;letter-spacing:.004em;margin:4px 0 12px}
h1 small{display:block;font-family:${PILHA.titulo};text-transform:none;color:var(--ink);font-size:.42em;letter-spacing:-.015em;margin-top:8px;font-weight:600}
h2{font-family:${PILHA.titulo};font-weight:700;font-size:1.45rem;line-height:1.2;letter-spacing:-.02em;margin:40px 0 10px}
h3{font-family:${PILHA.titulo};font-size:1.1rem;margin:0 0 4px;letter-spacing:-.01em}
.g-lead{font-size:1.08rem;color:var(--soft);max-width:64ch;margin:0 0 6px}.g-upd{font-size:.82rem;color:var(--soft)}
.g-card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px 18px}
.g-today{margin:20px 0 6px;display:grid;gap:4px;border-color:var(--accent);background:linear-gradient(0deg,#fff,#fff) padding-box}
.g-today b.k{font-size:.74rem;text-transform:uppercase;letter-spacing:.06em;color:var(--accent)}
.g-today .h-row{display:flex;flex-wrap:wrap;gap:6px 22px}.g-today .h-row div small{display:block;font-size:.74rem;color:var(--soft);text-transform:uppercase;letter-spacing:.04em}
.g-today .t{display:inline-block;margin-right:14px}.g-today .h-n{color:var(--soft);font-size:.92rem;margin:6px 0 0}
.g-legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.8rem;color:var(--soft);margin:10px 0}
.g-tw{overflow-x:auto;border:1px solid var(--line);border-radius:16px;background:#fff}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{padding:9px 12px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top;font-size:.92rem}
tr:last-child td{border-bottom:0}
th{background:var(--sea-4);font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--soft);font-weight:700;white-space:nowrap}
td small{display:block;color:var(--soft);font-size:.78rem}td .t{white-space:nowrap;display:block}
td .t i{font-style:normal;color:var(--soft);font-size:.82rem}
.c{display:inline-block;min-width:36px;text-align:center;border-radius:999px;padding:2px 8px;font-weight:700;font-size:.82rem}
.c4{background:var(--sea);color:#fff}.c3{background:var(--sea-2);color:var(--ink)}.c2{background:var(--sea-3);color:var(--ink)}.c1{background:var(--sea-4);color:var(--ink)}
tr.hoje td{background:var(--accent-bg)}tr.past td,tr.past td small,tr.past td .t i{color:#5f6b68}
.g-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px}
.g-grid .g-card{padding:12px 12px 16px}
.g-pic{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover;border-radius:10px;background:var(--sea-4);margin:0 0 10px}
.g-badges{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 2px}.g-badge{font-size:.72rem;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--sea-4);color:var(--sea)}
.g-badge.interdita{background:#FBE3E1;color:#9B2C22}.g-badge.cond{background:var(--accent-bg);color:#9A4A15}
dl{margin:8px 0 0}dt{font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--soft);margin-top:9px;font-weight:700}dd{margin:2px 0 0}
.g-list{padding-left:20px}.g-list li{margin:6px 0}
.g-rules{display:grid;gap:10px}.g-rules .g-card h3{font-size:1rem}
.g-fig{margin:22px 0 8px}.g-fig img{display:block;width:100%;max-width:600px;height:auto;border-radius:16px;background:var(--sea-4)}.g-fig figcaption{font-size:.82rem;color:var(--soft);margin-top:6px}
.g-cta{display:inline-flex;align-items:center;gap:8px;background:#B4551B;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px;margin:14px 10px 0 0}.g-cta:hover{color:#fff;background:#9A4A15}
.g-cta.sec{background:transparent;color:var(--sea);border:1.5px solid var(--sea)}.g-cta.sec:hover{color:var(--accent);border-color:var(--accent)}
.g-stage{display:grid;gap:8px}.g-facts{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:.88rem}.g-facts span b{display:block;font-size:.7rem;text-transform:uppercase;letter-spacing:.05em;color:var(--soft)}
.g-src{font-size:.82rem;color:var(--soft);margin-top:24px}
footer{background:#0c1f22;color:#c9d4d2;font-size:.86rem;margin-top:20px}footer .g-in{padding:28px 20px 34px;display:grid;gap:12px}footer a{color:#fff}footer nav{display:flex;flex-wrap:wrap;gap:6px 16px}
@media(max-width:640px){.g-brand{width:118px}th,td{padding:8px 7px;font-size:.84rem}.sol{display:none}h2{font-size:1.28rem}}`;

/* ---------- moldura comum ---------- */
function pagina(lang, key, { title, desc, h1, h1sub, crumb, body, ld, img }) {
  const L = T[lang], url = URL[key][lang], ff = fontFaces();
  const alt = LANGS.map(l => `<link rel="alternate" hreflang="${LOC[l] === 'pt-PT' ? 'pt-PT' : l}" href="${SITE}${URL[key][l]}">` + (l === 'pt' ? `\n<link rel="alternate" hreflang="pt" href="${SITE}${URL[key][l]}">` : '')).join('\n');
  const lang_links = LANGS.map(l => `<a href="${URL[key][l]}" hreflang="${l}" lang="${LOC[l]}"${l === lang ? ' aria-current="page"' : ''}>${l.toUpperCase()}</a>`).join('');
  const nav = Object.keys(URL).map(k => `<a href="${URL[k][lang]}"${k === key ? ' aria-current="page"' : ''}>${esc(L.nav[k])}</a>`).join('');
  const crumbs = { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: L.site, item: SITE + (HOME[lang] === '/' ? '/' : HOME[lang]) },
    { '@type': 'ListItem', position: 2, name: crumb, item: SITE + url }] };
  const graph = [{ '@type': 'WebPage', '@id': SITE + url + '#pagina', url: SITE + url, name: title, description: desc, inLanguage: LOC[lang],
    dateModified: HOJE, isPartOf: { '@id': SITE + '/#site' }, about: { '@id': SITE + '/#zambujeira' }, breadcrumb: crumbs,
    ...(img ? { primaryImageOfPage: { '@type': 'ImageObject', url: SITE + '/' + img } } : {}) }, ...(ld || [])];
  const ogimg = img ? `${SITE}/${img}` : `${SITE}/partilha.jpg?v=20261114`;
  return `<!DOCTYPE html>
<html lang="${LOC[lang]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
${alt}
<link rel="alternate" hreflang="x-default" href="${SITE}${URL[key].pt}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(L.site)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:locale" content="${OG[lang]}">
<meta property="og:image" content="${ogimg}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0E585F">
${icon()}
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
${(ff.match(/fonts\/[a-z-]+\.[0-9a-f]+\.woff2/g) || []).sort((a, b) => (b.includes('instrument') - a.includes('instrument'))).map(f => `<link rel="preload" href="/${f}" as="font" type="font/woff2" crossorigin>`).join('\n')}
<style>${ff}${FONTE_RESERVA}${CSS}</style>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
</head>
<body>
<header class="g-top"><div class="g-in">
<div class="g-bar"><a class="g-brand" href="${HOME[lang]}" aria-label="${esc(L.site)}">${logo()}</a><nav class="g-lang" aria-label="${esc(L.lingua)}">${lang_links}</nav></div>
<nav class="g-nav" aria-label="${esc(L.guias)}">${nav}</nav>
</div></header>
<main>
<nav class="g-crumbs" aria-label="breadcrumb"><a href="${HOME[lang]}">${esc(L.site)}</a> › <span>${esc(crumb)}</span></nav>
<h1>${esc(h1)}${h1sub ? `<small>${esc(h1sub)}</small>` : ''}</h1>
${body}
</main>
<footer><div class="g-in">
<nav aria-label="${esc(L.guias)}"><a href="${HOME[lang]}">${esc(L.inicio)}</a>${Object.keys(URL).map(k => `<a href="${URL[k][lang]}">${esc(L.nav[k])}</a>`).join('')}</nav>
<p style="margin:0">© ${new Date().getFullYear()} ${esc(L.site)} · Zambujeira do Mar, Odemira · ${esc(L.aviso)} ${esc(L.sos)}</p>
</div></footer>
<script defer src="/_vercel/insights/script.js"></script>
</body>
</html>
`;
}

/* ---------- tábua de marés ---------- */
function celulaMares(lang, arr) {
  return (arr || []).map(([h, a]) => `<span class="t">${esc(h)} <i>${num(lang, a)} m</i></span>`).join('');
}
function pagMares(lang, X) {
  const L = T[lang], M = L.m, { MES, D, MARES_EXTRA } = X;
  const ano = MES.ano, mes = MES.mes, Mn = mesNome(lang, ano, mes, true), mn = mesNome(lang, ano, mes), Mt = (lang === 'en' || lang === 'de') ? Mn : mn;
  const fasesDia = {}; (MES.fases || []).forEach(f => { fasesDia[f.d] = f; });
  const linhas = D.map(o => {
    const f = fasesDia[o.d], k = ymd(ano, mes, o.d);
    return `<tr data-ymd="${k}" data-n="${esc(o.n || '')}"${k < HOJE ? ' class="past"' : ''}><td><b>${esc(diaSemana(lang, ano, mes, o.d))} ${o.d}</b>${f ? `<small>${LUA[f.tipo] || ''} ${esc(f.nome)}</small>` : ''}</td><td>${celulaMares(lang, o.hi)}</td><td>${celulaMares(lang, o.lo)}</td><td><span class="c ${forca(o.c)}">${o.c ?? '–'}</span></td><td class="sol">${esc(o.sr)} – ${esc(o.ss)}</td></tr>`;
  }).join('\n');
  const pm = (mes + 1) % 12, pa = mes === 11 ? ano + 1 : ano;
  const prox = (MARES_EXTRA || []).filter(o => o.ano === pa && o.mes === pm).sort((a, b) => a.d - b.d);
  const linhasProx = prox.map(o => { const k = ymd(pa, pm, o.d); return `<tr data-ymd="${k}"><td><b>${esc(diaSemana(lang, pa, pm, o.d))} ${o.d}${o.est ? ' *' : ''}</b></td><td>${celulaMares(lang, o.hi)}</td><td>${celulaMares(lang, o.lo)}</td></tr>`; }).join('\n');
  const head = `<tr><th scope="col">${esc(M.dia)}</th><th scope="col">${esc(M.alta)}</th><th scope="col">${esc(M.baixa)}</th><th scope="col">${esc(M.coefC)}</th><th scope="col" class="sol">${esc(M.sol)}</th></tr>`;
  const body = `<p class="g-lead">${esc(M.lead)}</p>
<p class="g-upd">${esc(M.atual(MES.atualizado))}</p>
<div class="g-card g-today" id="hoje" hidden><b class="k">${esc(M.hoje)} · <span class="h-d"></span></b>
<div class="h-row"><div><small>${esc(M.alta)}</small><span class="h-al"></span></div><div><small>${esc(M.baixa)}</small><span class="h-ba"></span></div><div><small>${esc(M.coef)}</small><span class="h-c"></span></div></div><p class="h-n"></p></div>
<h2>${esc(M.mesTab(Mn, ano))}</h2>
<div class="g-legend">${M.forca.map(([c, t]) => `<span><span class="c ${c}">&nbsp;</span> ${esc(t)}</span>`).join('')}</div>
<div class="g-tw"><table><caption class="sr" style="position:absolute;left:-9999px">${esc(M.mesTab(Mn, ano))}</caption><thead>${head}</thead><tbody>
${linhas}
</tbody></table></div>
${linhasProx ? `<h2>${esc(M.prox(mesNome(lang, pa, pm, true), pa))}</h2><p>${esc(M.proxNota)}</p>
<div class="g-tw"><table><thead><tr><th scope="col">${esc(M.dia)}</th><th scope="col">${esc(M.alta)}</th><th scope="col">${esc(M.baixa)}</th></tr></thead><tbody>
${linhasProx}
</tbody></table></div>` : ''}
<h2>${esc(M.ler)}</h2>
${M.lerP.map(p => `<p>${esc(p)}</p>`).join('\n')}
<h2>${esc(M.luas)}</h2>
<ul class="g-list">${(MES.fases || []).map(f => `<li><b>${LUA[f.tipo] || ''} ${esc(f.nome)}</b>, ${f.d} ${esc(mn)}, ${esc(f.h)}. ${esc(f.efeito)}</li>`).join('')}</ul>
<p><a class="g-cta" href="${HOME[lang]}">${esc(M.ver)}</a><a class="g-cta sec" href="${URL.pesca[lang]}">${esc(L.nav.pesca)}</a></p>
<p class="g-src">${esc(M.fonte)} ${esc(L.aviso)}</p>
<script>(()=>{try{const k=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Lisbon"}).format(new Date()),r=document.querySelector('tr[data-ymd="'+k+'"]');if(!r)return;r.classList.remove("past");r.classList.add("hoje");document.querySelectorAll("tr[data-ymd]").forEach(x=>{x.classList.toggle("past",x.dataset.ymd<k)});const b=document.getElementById("hoje");if(!b||r.cells.length<4)return;b.querySelector(".h-d").textContent=r.cells[0].querySelector("b").textContent;b.querySelector(".h-al").innerHTML=r.cells[1].innerHTML;b.querySelector(".h-ba").innerHTML=r.cells[2].innerHTML;b.querySelector(".h-c").innerHTML=r.cells[3].innerHTML;b.querySelector(".h-n").textContent=r.dataset.n||"";b.hidden=!1}catch(e){}})()</script>`;
  return pagina(lang, 'mares', { title: M.title(Mt, ano), desc: M.desc(mn, ano), h1: M.h1, h1sub: M.sub(Mn, ano), crumb: L.nav.mares, body });
}

/* ---------- pesca ---------- */
function pagPesca(lang, X) {
  const L = T[lang], P = L.p, { MES, D, SPOTS, SPECIES, RULES, SIZES, PICKS } = X;
  const ano = MES.ano, mes = MES.mes, mn = mesNome(lang, ano, mes);
  const dia = d => D.find(o => o.d === +d);
  const picks = Object.entries(PICKS || {}).sort((a, b) => a[0] - b[0]).map(([d, [onde, isco]]) => {
    const o = dia(d); return `<tr><td><b>${esc(diaSemana(lang, ano, mes, +d))} ${d}</b></td><td>${o ? `<span class="c ${forca(o.c)}">${o.c}</span>` : ''}</td><td>${esc(onde)}</td><td>${esc(isco)}</td><td class="sol">${o ? o.hi.map(h => esc(h[0])).join(' · ') : ''}</td></tr>`;
  }).join('');
  const st = s => s && s[0] === 'interdita' ? 'interdita' : s && /cond/.test(s[0]) ? 'cond' : '';
  const spots = SPOTS.map(s => `<article class="g-card"><img class="g-pic" src="/${esc(s.img)}" alt="${esc(s.n)}" loading="lazy" decoding="async" width="700" height="525">
<h3>${esc(s.n)}</h3><div class="g-badges">${s.st ? `<span class="g-badge ${st(s.st)}">${esc(s.st[1])}</span>` : ''}${s.b ? `<span class="g-badge">${esc(s.b[1])}</span>` : ''}${s.w ? `<span class="g-badge cond">${esc(s.w[1])}</span>` : ''}</div>
<p>${esc(s.t)}</p><dl>${s.e ? `<dt>${esc(P.esp)}</dt><dd>${esc(s.e)}</dd>` : ''}${s.i ? `<dt>${esc(P.isco)}</dt><dd>${esc(s.i)}</dd>` : ''}${s.m ? `<dt>${esc(P.melhor)}</dt><dd>${esc(s.m)}</dd>` : ''}</dl></article>`).join('\n');
  const species = SPECIES.map(s => `<article class="g-card"><img class="g-pic" src="/${esc(s.img)}" alt="${esc(s.n)} (${esc(s.sci)})" loading="lazy" decoding="async" width="700" height="525">
<h3>${esc(s.n)}</h3><p style="margin:0;color:var(--soft);font-style:italic">${esc(s.sci)}</p><div class="g-badges">${s.tec ? `<span class="g-badge">${esc(s.tec)}</span>` : ''}${s.min ? `<span class="g-badge cond">${esc(s.min)}</span>` : ''}</div>
<dl>${s.o ? `<dt>${esc(P.onde)}</dt><dd>${esc(s.o)}</dd>` : ''}${s.f ? `<dt>${esc(P.como)}</dt><dd>${esc(s.f)}</dd>` : ''}${s.i ? `<dt>${esc(P.isco)}</dt><dd>${esc(s.i)}</dd>` : ''}${s.s ? `<dt>${esc(P.picada)}</dt><dd>${esc(s.s)}</dd>` : ''}</dl></article>`).join('\n');
  const rules = RULES.map(r => `<div class="g-card"><h3>${esc(r.n)}</h3><p style="margin:0">${esc(r.t)}</p></div>`).join('');
  const sizes = SIZES.map(s => `<tr><td><b>${esc(s.n)}</b></td><td><i>${esc(s.sci)}</i></td><td>${s.v != null ? `${s.v} ${esc(s.u)}` : esc(s.u)}</td><td>${esc(s.o || '')}</td></tr>`).join('');
  const seg = (() => { const m = read(lang === 'pt' ? 'index.html' : `${lang}.html`).match(/<h2>([^<]+)<\/h2>\s*<div class="card">\s*<p class="lead">([^<]*)<\/p>\s*<p class="chain-label">([^<]*)<\/p>\s*<ol class="chain">([\s\S]*?)<\/ol>/); return m ? `<h2>${m[1]}</h2><p>${m[2]}</p><p><b>${m[3]}</b></p><ol class="g-list">${m[4]}</ol>` : ''; })();
  const body = `<p class="g-lead">${esc(P.lead(mn))}</p>
${picks ? `<h2>${esc(P.melhores(mn))}</h2><p>${esc(P.melhoresP)}</p>
<div class="g-tw"><table><thead><tr><th scope="col">${esc(T[lang].m.dia)}</th><th scope="col">${esc(P.coef)}</th><th scope="col">${esc(P.onde)}</th><th scope="col">${esc(P.isco)}</th><th scope="col" class="sol">${esc(T[lang].m.alta)}</th></tr></thead><tbody>${picks}</tbody></table></div>` : ''}
<h2>${esc(P.pesqueiros)}</h2>
<div class="g-grid">${spots}</div>
<h2>${esc(P.especies(mn))}</h2>
<div class="g-grid">${species}</div>
<h2>${esc(P.regras)}</h2>
<div class="g-rules">${rules}</div>
<h2>${esc(P.tamanhos)}</h2>
<div class="g-tw"><table><thead><tr><th scope="col">${esc(P.esp)}</th><th scope="col">${esc(P.sci)}</th><th scope="col">${esc(P.minimo)}</th><th scope="col">${esc(P.obs)}</th></tr></thead><tbody>${sizes}</tbody></table></div>
<p class="g-upd">${esc(P.tamNota)}</p>
${seg}
<p><a class="g-cta" href="${HOME[lang]}">${esc(P.ver)}</a><a class="g-cta sec" href="${URL.mares[lang]}">${esc(L.nav.mares)}</a></p>
<p class="g-src">${esc(L.aviso)}</p>`;
  return pagina(lang, 'pesca', { title: P.title, desc: P.desc(mn), h1: P.h1, crumb: L.nav.pesca, body });
}

/* ---------- trilho ---------- */
function pagTrilho(lang) {
  const L = T[lang], R = L.t;
  const km = v => `${num(lang, v)} km`;
  const etapas = ETAPAS.map(e => `<article class="g-card g-stage"><h3>${esc(e.n)}</h3>
<div class="g-facts"><span><b>${esc(R.dist)}</b>${km(e.km[0])}</span><span><b>${esc(R.dur)}</b>${esc(e.dur)}</span><span><b>${esc(R.sub)}</b>${e.sub} m</span><span><b>${esc(R.dif)}</b>${esc(R[e.dif])}</span></div>
<p style="margin:0">${esc(R[e.txt])}</p><p style="margin:0"><a href="${R.rvBase}${e.slug}/" rel="noopener">${esc(R.rv)}</a></p></article>`).join('\n');
  const ld = [{ '@type': 'TouristAttraction', '@id': SITE + URL.trilho[lang] + '#trilho', name: L.nav.trilho, description: R.lead,
    isAccessibleForFree: true, image: SITE + '/' + IMG_TRILHO, containedInPlace: { '@id': SITE + '/#zambujeira' },
    sameAs: 'https://rotavicentina.com/trilhos/zambujeira-do-mar-odeceixe/' }];
  const body = `<p class="g-lead">${esc(R.lead)}</p>
<p><a class="g-cta" href="${HOME[lang] === '/' ? '/' : HOME[lang]}?vista=trilho">${esc(R.ver3d)}</a></p>
<figure class="g-fig"><img src="/${IMG_TRILHO}" alt="${esc(R.alt)}" width="600" height="914" loading="lazy" decoding="async"><figcaption>${esc(R.leg)}</figcaption></figure>
<h2>${esc(R.etapas)}</h2>
<div class="g-rules">${etapas}</div>
<h2>${esc(R.antes)}</h2>
<ul class="g-list">${R.li.map(t => `<li>${esc(t)}</li>`).join('')}<li>${esc(R.mareLi)} <a href="${URL.mares[lang]}">${esc(L.nav.mares)}</a>.</li><li>${esc(L.sos)}</li></ul>
<p><a class="g-cta" href="${HOME[lang] === '/' ? '/' : HOME[lang]}?vista=trilho">${esc(R.ver3d)}</a><a class="g-cta sec" href="${URL.mares[lang]}">${esc(L.nav.mares)}</a></p>
<p class="g-src">${esc(L.aviso)}</p>`;
  return pagina(lang, 'trilho', { title: R.title, desc: R.desc, h1: R.h1, crumb: L.nav.trilho, body, ld, img: IMG_TRILHO });
}

/* ---------- saída ---------- */
const ficheiro = url => url.slice(1) + '.html';
function gerar() {
  const feitos = [];
  for (const lang of LANGS) {
    const X = dados(lang);
    const pags = { mares: pagMares(lang, X), pesca: pagPesca(lang, X), trilho: pagTrilho(lang) };
    for (const [k, html] of Object.entries(pags)) {
      const f = ficheiro(URL[k][lang]);
      fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true });
      fs.writeFileSync(path.join(ROOT, f), html); feitos.push(f);
    }
  }
  return feitos;
}
/* entradas do sitemap, com as alternativas de língua */
function sitemap(hoje) {
  return Object.keys(URL).map(k => LANGS.map(l => {
    const alt = [...LANGS.map(x => `<xhtml:link rel="alternate" hreflang="${x === 'pt' ? 'pt-PT' : x}" href="${SITE}${URL[k][x]}"/>`), `<xhtml:link rel="alternate" hreflang="pt" href="${SITE}${URL[k].pt}"/>`, `<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${URL[k].pt}"/>`].join('');
    return `<url><loc>${SITE}${URL[k][l]}</loc><lastmod>${hoje}</lastmod><changefreq>${k === 'mares' ? 'daily' : 'weekly'}</changefreq>${alt}</url>`;
  }).join('')).join('');
}
const caminhos = () => Object.values(URL).flatMap(o => Object.values(o));

module.exports = { gerar, sitemap, caminhos, URL };
if (require.main === module) console.log(gerar().join('\n'));
