/*
 * The "Learn" section: how O-rings seal, why they fail, and an assembly checklist, in
 * every language. Content is paraphrased from the public design guides (Parker O-Ring
 * Handbook ORD 5700 §1.4, 3.5–3.7 and 10.1; ERIKS O-ring Technical Handbook §12).
 * The markup is registered as the i18n block "learn", so tools/build-pages.js writes it
 * into the language pages as well.
 */
(function (root) {
  'use strict';

  const Art = root.Art || require('./art.js');
  const I18N = root.I18N || require('./i18n.js');

  const IDEAS = ['squeeze', 'pressure', 'fill', 'stretch', 'gap', 'heat'];
  const FAILURES = ['set', 'extrusion', 'spiral', 'abrasion', 'decompression', 'installation', 'ageing'];

  // idea: [title, text, button]   failure: [symptom, name, looks like, usual causes, what to do]
  const TEXT = {
    en: {
      title: 'How O-rings seal, and why they fail',
      intro: 'The ideas behind the numbers above, in a few minutes. “Try it” loads a small example into the calculator; your own design is kept and one click brings it back.',
      ideasTitle: 'Six ideas behind a good groove',
      idea: {
        squeeze: ['Squeeze makes the first seal', 'The groove is shallower than the O-ring, so closing it presses the rubber against both surfaces. That contact seals even before there is any fluid pressure. Aim for about 12–30 % on static seals and 8–16 % on moving ones, where friction and wear count.', 'Try it: groove too deep'],
        pressure: ['Pressure does the rest', 'Fluid pushes the O-ring against the far wall of the groove, and its pressure adds to the contact pressure. The higher the pressure, the harder the O-ring seals, as long as the rubber cannot escape.', 'Play it on your design'],
        fill: ['Leave room in the groove', 'Rubber changes shape but hardly changes volume. It needs space to spread sideways, to swell in the fluid and to expand when it gets hot. About 75 % gland fill is a good target; always leave at least 10 % empty.', 'Try it: groove too narrow'],
        stretch: ['A little stretch, not a lot', 'On a piston, slight stretch keeps the O-ring snug in its groove during assembly. Above about 5 % it ages faster, and the section gets flatter, which takes squeeze away.', 'Try it: O-ring too small'],
        gap: ['Mind the gap', 'At high pressure rubber creeps into the clearance between the parts and gets cut there. Keep the clearance small, use a harder compound, or close the gap with a back-up ring.', 'Try it: wide gap at 250 bar'],
        heat: ['Temperature moves everything', 'Rubber expands and shrinks roughly ten times as much as steel. Cold takes squeeze away; heat adds squeeze and fills the groove. Outside its rated range the rubber also stiffens or ages.', 'Try it: hot and swelling'],
      },
      failTitle: 'What a failed O-ring tells you',
      failIntro: 'Look at the old O-ring before you throw it away. What do you see?',
      looks: 'Looks like', causes: 'Usual causes', fix: 'What to do',
      fail: {
        set: ['Flat sides', 'Compression set', 'The ring stays oval, with flat sides where it touched the metal. The most common failure.', 'Too much heat, a compound with poor set resistance, too much squeeze, or a fluid that does not suit the rubber.', 'Choose a low-set compound rated for the temperature and the fluid. Check the squeeze and, on moving seals, the heat from friction.'],
        extrusion: ['Chewed edge', 'Extrusion and nibbling', 'The edge on the low-pressure side looks chewed, with small pieces missing.', 'Clearance too wide, pressure too high or pulsing, rubber too soft or softened by the fluid, or sharp groove edges.', 'Reduce the clearance, add a back-up ring, use a harder compound, and round the groove edges to at least 0.13 mm (0.005 in).'],
        spiral: ['Spiral cuts', 'Spiral failure', 'Deep cuts wind around the ring, usually at about 45°.', 'The ring slides and rolls at the same time: long or slow strokes, poor lubrication, uneven surfaces, or parts running off-centre.', 'Improve the surface finish and lubrication, check that the parts are round, and use a harder O-ring or a seal shape made for long strokes.'],
        abrasion: ['Worn on one side', 'Abrasion', 'One side is worn flat. Found on seals that move.', 'A surface that is too rough, or too smooth to hold lubricant; poor lubrication; dirt in the fluid; too much heat.', 'Correct the surface finish, improve lubrication, filter the fluid, or use a compound with better wear resistance.'],
        decompression: ['Blisters or pits', 'Explosive decompression', 'Blisters, pits or small splits on the surface, sometimes with cracks inside.', 'High-pressure gas soaks into the rubber and expands when the pressure drops quickly. Rare below about 28 bar (400 psi).', 'Release the pressure more slowly, choose a compound that resists decompression, or use a smaller cross-section.'],
        installation: ['Cut or nick', 'Installation damage', 'A clean cut, a nick or a peeled-off sliver.', 'Sharp edges, threads or ports on the way in, no lead-in chamfer, the wrong size, or a ring that was twisted or fitted dry.', 'Break sharp edges, add a 15–20° lead-in chamfer, cover threads, lubricate, and check the size twice.'],
        ageing: ['Hard or cracked', 'Heat, ozone and chemical ageing', 'The rubber is hard, brittle or cracked on the surface.', 'Too hot for the compound, ozone and weather, or a fluid that attacks the rubber or washes out its plasticizer.', 'Pick a compound rated for the temperature, the fluid and the surroundings. The material library is a good start.'],
      },
      checkTitle: 'Before you assemble',
      check: ['Break all sharp edges and remove burrs.', 'Give bores and rods a 15–20° lead-in chamfer.', 'Clean the groove, the parts and the O-ring.', 'Cover threads that the O-ring has to pass over.', 'Use a lubricant that suits both the rubber and the fluid.', 'Check size and material, and do not let the ring twist.'],
      source: 'Based on the public Parker O-Ring Handbook (ORD 5700) and ERIKS O-ring Technical Handbook. Figures are schematic. For less common failures, see SAE AIR1707.',
    },
    de: {
      title: 'Wie O-Ringe dichten und warum sie versagen',
      intro: 'Die Ideen hinter den Zahlen oben, in wenigen Minuten. „Ausprobieren“ lädt ein kleines Beispiel in den Rechner; Ihr eigener Entwurf bleibt erhalten und ist mit einem Klick zurück.',
      ideasTitle: 'Sechs Ideen hinter einer guten Nut',
      idea: {
        squeeze: ['Verpressung dichtet zuerst', 'Die Nut ist flacher als der O-Ring, deshalb drückt das Schließen den Gummi gegen beide Flächen. Dieser Kontakt dichtet schon, bevor Mediendruck anliegt. Richtwert: etwa 12–30 % bei statischen und 8–16 % bei bewegten Dichtungen, bei denen Reibung und Verschleiß zählen.', 'Ausprobieren: Nut zu tief'],
        pressure: ['Der Druck erledigt den Rest', 'Das Medium drückt den O-Ring gegen die gegenüberliegende Nutwand, und sein Druck kommt zur Kontaktpressung hinzu. Je höher der Druck, desto fester dichtet der O-Ring, solange der Gummi nicht entweichen kann.', 'Am eigenen Entwurf abspielen'],
        fill: ['Platz in der Nut lassen', 'Gummi ändert seine Form, aber kaum sein Volumen. Er braucht Platz, um seitlich auszuweichen, im Medium zu quellen und sich bei Wärme auszudehnen. Etwa 75 % Nutfüllung sind ein gutes Ziel; mindestens 10 % sollten immer frei bleiben.', 'Ausprobieren: Nut zu schmal'],
        stretch: ['Etwas Dehnung, nicht viel', 'Auf einem Kolben hält leichte Dehnung den O-Ring bei der Montage fest in der Nut. Über etwa 5 % altert er schneller, und der Querschnitt wird flacher, was Verpressung kostet.', 'Ausprobieren: O-Ring zu klein'],
        gap: ['Auf den Spalt achten', 'Bei hohem Druck kriecht Gummi in den Spalt zwischen den Teilen und wird dort abgeschert. Den Spalt klein halten, eine härtere Mischung verwenden oder ihn mit einem Stützring schließen.', 'Ausprobieren: großer Spalt bei 250 bar'],
        heat: ['Temperatur bewegt alles', 'Gummi dehnt sich etwa zehnmal so stark aus wie Stahl und schrumpft auch so. Kälte nimmt Verpressung weg; Wärme erhöht sie und füllt die Nut. Außerhalb seines Temperaturbereichs versteift oder altert der Gummi zusätzlich.', 'Ausprobieren: heiß und gequollen'],
      },
      failTitle: 'Was ein defekter O-Ring verrät',
      failIntro: 'Sehen Sie sich den alten O-Ring an, bevor Sie ihn wegwerfen. Was sehen Sie?',
      looks: 'Aussehen', causes: 'Übliche Ursachen', fix: 'Abhilfe',
      fail: {
        set: ['Flache Seiten', 'Druckverformungsrest', 'Der Ring bleibt oval, mit flachen Seiten an den Kontaktstellen zum Metall. Der häufigste Ausfall.', 'Zu viel Wärme, eine Mischung mit hohem Druckverformungsrest, zu starke Verpressung oder ein Medium, das nicht zum Gummi passt.', 'Eine Mischung mit niedrigem Druckverformungsrest wählen, die für Temperatur und Medium geeignet ist. Verpressung prüfen, bei bewegten Dichtungen auch die Reibungswärme.'],
        extrusion: ['Angefressene Kante', 'Extrusion und Ausbröckeln', 'Die Kante auf der Niederdruckseite sieht angefressen aus, kleine Stücke fehlen.', 'Zu großer Spalt, zu hoher oder pulsierender Druck, zu weicher oder vom Medium erweichter Gummi oder scharfe Nutkanten.', 'Spalt verkleinern, Stützring einsetzen, härtere Mischung verwenden und Nutkanten mit mindestens 0,13 mm (0,005 in) verrunden.'],
        spiral: ['Spiralförmige Schnitte', 'Spiralversagen', 'Tiefe Schnitte winden sich um den Ring, meist unter etwa 45°.', 'Der Ring gleitet und rollt gleichzeitig: lange oder langsame Hübe, schlechte Schmierung, ungleichmäßige Oberflächen oder außermittig laufende Teile.', 'Oberfläche und Schmierung verbessern, Rundheit der Teile prüfen und einen härteren O-Ring oder eine Dichtungsform für lange Hübe verwenden.'],
        abrasion: ['Einseitig abgenutzt', 'Abrieb', 'Eine Seite ist flach abgenutzt. Tritt bei bewegten Dichtungen auf.', 'Eine zu raue Oberfläche oder eine zu glatte, die keinen Schmierstoff hält; schlechte Schmierung; Schmutz im Medium; zu viel Wärme.', 'Oberflächengüte korrigieren, Schmierung verbessern, Medium filtern oder eine verschleißfestere Mischung verwenden.'],
        decompression: ['Blasen oder Löcher', 'Explosive Dekompression', 'Blasen, kleine Löcher oder Risse an der Oberfläche, manchmal mit Rissen im Inneren.', 'Gas unter hohem Druck dringt in den Gummi ein und dehnt sich aus, wenn der Druck schnell fällt. Unter etwa 28 bar (400 psi) selten.', 'Druck langsamer ablassen, eine dekompressionsbeständige Mischung wählen oder eine kleinere Schnurstärke verwenden.'],
        installation: ['Schnitt oder Kerbe', 'Montageschaden', 'Ein sauberer Schnitt, eine Kerbe oder ein abgeschälter Span.', 'Scharfe Kanten, Gewinde oder Bohrungen auf dem Montageweg, fehlende Einführschräge, falsche Größe oder ein verdrehter oder trocken montierter Ring.', 'Scharfe Kanten brechen, 15–20° Einführschräge vorsehen, Gewinde abdecken, schmieren und die Größe zweimal prüfen.'],
        ageing: ['Hart oder rissig', 'Alterung durch Wärme, Ozon und Chemikalien', 'Der Gummi ist hart, spröde oder an der Oberfläche rissig.', 'Zu heiß für die Mischung, Ozon und Witterung oder ein Medium, das den Gummi angreift oder den Weichmacher auswäscht.', 'Eine Mischung wählen, die für Temperatur, Medium und Umgebung geeignet ist. Die Werkstoffbibliothek ist ein guter Anfang.'],
      },
      checkTitle: 'Vor der Montage',
      check: ['Alle scharfen Kanten brechen und Grate entfernen.', 'Bohrungen und Stangen mit 15–20° Einführschräge versehen.', 'Nut, Teile und O-Ring reinigen.', 'Gewinde abdecken, über die der O-Ring geschoben wird.', 'Einen Schmierstoff verwenden, der zu Gummi und Medium passt.', 'Größe und Werkstoff prüfen und den Ring nicht verdrehen.'],
      source: 'Nach dem öffentlichen Parker O-Ring Handbook (ORD 5700) und dem ERIKS O-ring Technical Handbook. Abbildungen schematisch. Seltenere Schadensbilder: siehe SAE AIR1707.',
    },
    nl: {
      title: 'Hoe O-ringen afdichten en waarom ze falen',
      intro: 'De ideeën achter de getallen hierboven, in een paar minuten. “Probeer het” laadt een klein voorbeeld in de calculator; uw eigen ontwerp blijft bewaard en is met één klik terug.',
      ideasTitle: 'Zes ideeën achter een goede groef',
      idea: {
        squeeze: ['Samendrukking dicht als eerste af', 'De groef is ondieper dan de O-ring, dus bij het sluiten wordt het rubber tegen beide vlakken gedrukt. Dat contact dicht al af voordat er mediumdruk is. Richtlijn: ongeveer 12–30 % bij statische en 8–16 % bij bewegende afdichtingen, waar wrijving en slijtage tellen.', 'Probeer het: groef te diep'],
        pressure: ['De druk doet de rest', 'Het medium duwt de O-ring tegen de andere groefwand en de mediumdruk komt boven op de contactdruk. Hoe hoger de druk, hoe steviger de O-ring afdicht, zolang het rubber niet kan ontsnappen.', 'Afspelen op uw ontwerp'],
        fill: ['Laat ruimte in de groef', 'Rubber verandert van vorm, maar nauwelijks van volume. Het heeft ruimte nodig om zijwaarts uit te wijken, in het medium te zwellen en bij warmte uit te zetten. Ongeveer 75 % groefvulling is een goed doel; laat altijd minstens 10 % vrij.', 'Probeer het: groef te smal'],
        stretch: ['Een beetje rek, niet veel', 'Op een zuiger houdt lichte rek de O-ring tijdens de montage goed in de groef. Boven ongeveer 5 % veroudert hij sneller en wordt de doorsnede platter, wat samendrukking kost.', 'Probeer het: O-ring te klein'],
        gap: ['Let op de spleet', 'Bij hoge druk kruipt rubber in de spleet tussen de delen en wordt het daar afgesneden. Houd de spleet klein, gebruik een hardere compound of sluit de spleet met een steunring.', 'Probeer het: grote spleet bij 250 bar'],
        heat: ['Temperatuur beweegt alles', 'Rubber zet ongeveer tien keer zo sterk uit als staal en krimpt ook zo. Kou neemt samendrukking weg; warmte voegt die toe en vult de groef. Buiten zijn temperatuurbereik wordt het rubber bovendien stijf of veroudert het.', 'Probeer het: heet en gezwollen'],
      },
      failTitle: 'Wat een defecte O-ring u vertelt',
      failIntro: 'Bekijk de oude O-ring voordat u hem weggooit. Wat ziet u?',
      looks: 'Uiterlijk', causes: 'Gebruikelijke oorzaken', fix: 'Wat te doen',
      fail: {
        set: ['Platte zijden', 'Blijvende vervorming', 'De ring blijft ovaal, met platte zijden waar hij het metaal raakte. De meest voorkomende uitval.', 'Te veel warmte, een compound met veel blijvende vervorming, te veel samendrukking of een medium dat niet bij het rubber past.', 'Kies een compound met weinig blijvende vervorming die geschikt is voor temperatuur en medium. Controleer de samendrukking en bij bewegende afdichtingen de wrijvingswarmte.'],
        extrusion: ['Aangevreten rand', 'Extrusie en afbrokkelen', 'De rand aan de lagedrukzijde ziet er aangevreten uit; er ontbreken kleine stukjes.', 'Te grote spleet, te hoge of pulserende druk, te zacht of door het medium verweekt rubber, of scherpe groefranden.', 'Verklein de spleet, plaats een steunring, gebruik een hardere compound en rond de groefranden af met minstens 0,13 mm (0,005 in).'],
        spiral: ['Spiraalvormige sneden', 'Spiraalbreuk', 'Diepe sneden lopen rond de ring, meestal onder ongeveer 45°.', 'De ring glijdt en rolt tegelijk: lange of langzame slagen, slechte smering, ongelijke oppervlakken of delen die niet gecentreerd lopen.', 'Verbeter oppervlak en smering, controleer de rondheid van de delen en gebruik een hardere O-ring of een afdichtingsvorm voor lange slagen.'],
        abrasion: ['Eenzijdig versleten', 'Slijtage', 'Eén zijde is plat afgesleten. Komt voor bij bewegende afdichtingen.', 'Een te ruw oppervlak, of een te glad oppervlak dat geen smeermiddel vasthoudt; slechte smering; vuil in het medium; te veel warmte.', 'Corrigeer de oppervlakteruwheid, verbeter de smering, filter het medium of gebruik een slijtvastere compound.'],
        decompression: ['Blaren of putjes', 'Explosieve decompressie', 'Blaren, putjes of kleine scheurtjes aan het oppervlak, soms met scheuren van binnen.', 'Gas onder hoge druk dringt in het rubber en zet uit als de druk snel daalt. Zeldzaam onder ongeveer 28 bar (400 psi).', 'Laat de druk langzamer af, kies een compound die bestand is tegen decompressie of gebruik een kleinere koorddikte.'],
        installation: ['Snede of inkeping', 'Montageschade', 'Een schone snede, een inkeping of een afgeschild reepje.', 'Scherpe randen, schroefdraad of poorten onderweg, geen invoerafschuining, een verkeerde maat, of een ring die gedraaid of droog gemonteerd is.', 'Breek scherpe randen, maak een invoerafschuining van 15–20°, dek schroefdraad af, smeer en controleer de maat twee keer.'],
        ageing: ['Hard of gescheurd', 'Veroudering door warmte, ozon en chemicaliën', 'Het rubber is hard, bros of gescheurd aan het oppervlak.', 'Te heet voor de compound, ozon en weer, of een medium dat het rubber aantast of de weekmaker uitspoelt.', 'Kies een compound die geschikt is voor temperatuur, medium en omgeving. De materiaalbibliotheek is een goed begin.'],
      },
      checkTitle: 'Voordat u monteert',
      check: ['Breek alle scherpe randen en verwijder bramen.', 'Geef boringen en stangen een invoerafschuining van 15–20°.', 'Reinig de groef, de delen en de O-ring.', 'Dek schroefdraad af waar de O-ring overheen moet.', 'Gebruik een smeermiddel dat bij het rubber en het medium past.', 'Controleer maat en materiaal en laat de ring niet verdraaien.'],
      source: 'Gebaseerd op het openbare Parker O-Ring Handbook (ORD 5700) en het ERIKS O-ring Technical Handbook. Figuren zijn schematisch. Voor minder gangbare schadebeelden: zie SAE AIR1707.',
    },
    tr: {
      title: 'O-ringler nasıl sızdırmazlık sağlar ve neden bozulur',
      intro: 'Yukarıdaki sayıların arkasındaki fikirler, birkaç dakikada. “Deneyin” hesaplayıcıya küçük bir örnek yükler; kendi tasarımınız saklanır ve tek tıkla geri gelir.',
      ideasTitle: 'İyi bir kanalın arkasındaki altı fikir',
      idea: {
        squeeze: ['İlk sızdırmazlığı sıkıştırma sağlar', 'Kanal O-ringden daha sığdır; kapandığında kauçuk her iki yüzeye bastırılır. Bu temas, henüz akışkan basıncı yokken bile sızdırmazlık sağlar. Hedef: statik sızdırmazlıkta yaklaşık %12–30, sürtünme ve aşınmanın önemli olduğu hareketli sızdırmazlıkta %8–16.', 'Deneyin: kanal çok derin'],
        pressure: ['Gerisini basınç yapar', 'Akışkan O-ringi kanalın karşı duvarına iter ve basıncı temas basıncına eklenir. Kauçuk kaçacak yer bulmadığı sürece basınç arttıkça O-ring daha sıkı sızdırmazlık sağlar.', 'Kendi tasarımınızda oynatın'],
        fill: ['Kanalda yer bırakın', 'Kauçuk şekil değiştirir ama hacmi neredeyse değişmez. Yana yayılmak, akışkanda şişmek ve ısınınca genleşmek için yere ihtiyacı vardır. Yaklaşık %75 kanal doluluğu iyi bir hedeftir; her zaman en az %10 boşluk bırakın.', 'Deneyin: kanal çok dar'],
        stretch: ['Biraz gerilme, fazlası değil', 'Pistonda hafif gerilme, montaj sırasında O-ringi kanalda sıkı tutar. Yaklaşık %5 üzerinde daha hızlı yaşlanır ve kesit yassılaşır; bu da sıkıştırmayı azaltır.', 'Deneyin: O-ring çok küçük'],
        gap: ['Boşluğa dikkat', 'Yüksek basınçta kauçuk parçalar arasındaki boşluğa sızar ve orada kesilir. Boşluğu küçük tutun, daha sert bir karışım kullanın veya boşluğu destek halkasıyla kapatın.', 'Deneyin: 250 bar’da geniş boşluk'],
        heat: ['Sıcaklık her şeyi hareket ettirir', 'Kauçuk çeliğin yaklaşık on katı genleşir ve büzülür. Soğuk sıkıştırmayı azaltır; sıcak artırır ve kanalı doldurur. Kullanım aralığının dışında kauçuk ayrıca sertleşir veya yaşlanır.', 'Deneyin: sıcak ve şişmiş'],
      },
      failTitle: 'Bozulmuş bir O-ring ne anlatır',
      failIntro: 'Eski O-ringi atmadan önce inceleyin. Ne görüyorsunuz?',
      looks: 'Görünüm', causes: 'Olağan nedenler', fix: 'Ne yapmalı',
      fail: {
        set: ['Yassı kenarlar', 'Kalıcı deformasyon', 'Halka oval kalır; metale değdiği yerler yassıdır. En sık görülen bozulmadır.', 'Fazla ısı, kalıcı deformasyon direnci düşük karışım, fazla sıkıştırma veya kauçuğa uygun olmayan akışkan.', 'Sıcaklığa ve akışkana uygun, kalıcı deformasyonu düşük bir karışım seçin. Sıkıştırmayı, hareketli sızdırmazlıkta sürtünme ısısını da kontrol edin.'],
        extrusion: ['Kemirilmiş kenar', 'Ekstrüzyon ve kopma', 'Düşük basınç tarafındaki kenar kemirilmiş görünür, küçük parçalar eksiktir.', 'Çok geniş boşluk, çok yüksek veya darbeli basınç, çok yumuşak ya da akışkanla yumuşamış kauçuk veya keskin kanal kenarları.', 'Boşluğu azaltın, destek halkası ekleyin, daha sert bir karışım kullanın ve kanal kenarlarını en az 0,13 mm (0,005 in) yuvarlatın.'],
        spiral: ['Spiral kesikler', 'Spiral hasar', 'Derin kesikler halkanın çevresini genellikle yaklaşık 45° açıyla dolanır.', 'Halka aynı anda hem kayar hem yuvarlanır: uzun veya yavaş stroklar, yetersiz yağlama, düzgün olmayan yüzeyler veya merkezden kaçık çalışan parçalar.', 'Yüzey kalitesini ve yağlamayı iyileştirin, parçaların yuvarlaklığını kontrol edin, daha sert bir O-ring veya uzun stroklar için tasarlanmış bir kesit kullanın.'],
        abrasion: ['Tek tarafı aşınmış', 'Aşınma', 'Bir tarafı düz aşınmıştır. Hareketli sızdırmazlıklarda görülür.', 'Çok pürüzlü ya da yağ tutamayacak kadar pürüzsüz yüzey; yetersiz yağlama; akışkanda kir; fazla ısı.', 'Yüzey kalitesini düzeltin, yağlamayı iyileştirin, akışkanı filtreleyin veya aşınmaya daha dayanıklı bir karışım kullanın.'],
        decompression: ['Kabarcık veya çukurlar', 'Ani basınç düşmesi hasarı', 'Yüzeyde kabarcıklar, çukurlar veya küçük yarıklar, bazen içeride çatlaklar.', 'Yüksek basınçlı gaz kauçuğa işler ve basınç hızla düşünce genleşir. Yaklaşık 28 bar (400 psi) altında nadirdir.', 'Basıncı daha yavaş boşaltın, ani basınç düşmesine dayanıklı bir karışım seçin veya daha küçük bir kesit kullanın.'],
        installation: ['Kesik veya çentik', 'Montaj hasarı', 'Temiz bir kesik, çentik veya soyulmuş ince bir parça.', 'Yol üzerindeki keskin kenarlar, dişler veya delikler, giriş pahının olmaması, yanlış ölçü ya da bükülmüş veya kuru takılmış halka.', 'Keskin kenarları kırın, 15–20° giriş pahı verin, dişleri kapatın, yağlayın ve ölçüyü iki kez kontrol edin.'],
        ageing: ['Sert veya çatlak', 'Isı, ozon ve kimyasal yaşlanma', 'Kauçuk sert, kırılgan veya yüzeyi çatlaktır.', 'Karışım için fazla sıcaklık, ozon ve hava koşulları ya da kauçuğa saldıran veya yumuşatıcısını yıkayan akışkan.', 'Sıcaklığa, akışkana ve ortama uygun bir karışım seçin. Malzeme kütüphanesi iyi bir başlangıçtır.'],
      },
      checkTitle: 'Montajdan önce',
      check: ['Tüm keskin kenarları kırın ve çapakları temizleyin.', 'Deliklere ve millere 15–20° giriş pahı verin.', 'Kanalı, parçaları ve O-ringi temizleyin.', 'O-ringin üzerinden geçeceği dişleri kapatın.', 'Hem kauçuğa hem akışkana uygun bir yağ kullanın.', 'Ölçüyü ve malzemeyi kontrol edin, halkanın bükülmesine izin vermeyin.'],
      source: 'Herkese açık Parker O-Ring Handbook (ORD 5700) ve ERIKS O-ring Technical Handbook temel alınmıştır. Şekiller şematiktir. Daha seyrek hasarlar için SAE AIR1707’ye bakın.',
    },
    es: {
      title: 'Cómo sellan las juntas tóricas y por qué fallan',
      intro: 'Las ideas detrás de los números de arriba, en pocos minutos. «Pruébelo» carga un pequeño ejemplo en la calculadora; su propio diseño se conserva y vuelve con un clic.',
      ideasTitle: 'Seis ideas detrás de una buena ranura',
      idea: {
        squeeze: ['La compresión sella primero', 'La ranura es menos profunda que la junta, así que al cerrarla la goma se aprieta contra ambas superficies. Ese contacto sella incluso antes de que haya presión de fluido. Objetivo: un 12–30 % en juntas estáticas y un 8–16 % en juntas móviles, donde cuentan la fricción y el desgaste.', 'Pruébelo: ranura demasiado profunda'],
        pressure: ['La presión hace el resto', 'El fluido empuja la junta contra la pared opuesta de la ranura y su presión se suma a la presión de contacto. Cuanto mayor es la presión, con más fuerza sella la junta, siempre que la goma no pueda escapar.', 'Reproducirlo en su diseño'],
        fill: ['Deje espacio en la ranura', 'La goma cambia de forma, pero apenas de volumen. Necesita espacio para extenderse a los lados, hincharse en el fluido y dilatarse con el calor. Un llenado del 75 % es un buen objetivo; deje siempre al menos un 10 % libre.', 'Pruébelo: ranura demasiado estrecha'],
        stretch: ['Un poco de estiramiento, no mucho', 'En un pistón, un ligero estiramiento mantiene la junta ajustada en la ranura durante el montaje. Por encima del 5 % envejece más rápido y la sección se aplana, lo que resta compresión.', 'Pruébelo: junta demasiado pequeña'],
        gap: ['Cuidado con la holgura', 'A alta presión la goma se introduce en la holgura entre las piezas y se corta allí. Mantenga la holgura pequeña, use un compuesto más duro o ciérrela con un anillo antiextrusión.', 'Pruébelo: holgura grande a 250 bar'],
        heat: ['La temperatura lo mueve todo', 'La goma se dilata y se contrae unas diez veces más que el acero. El frío resta compresión; el calor la aumenta y llena la ranura. Fuera de su rango de temperatura, la goma además se endurece o envejece.', 'Pruébelo: caliente e hinchada'],
      },
      failTitle: 'Lo que cuenta una junta tórica dañada',
      failIntro: 'Observe la junta vieja antes de tirarla. ¿Qué ve?',
      looks: 'Aspecto', causes: 'Causas habituales', fix: 'Qué hacer',
      fail: {
        set: ['Lados planos', 'Deformación remanente', 'El anillo queda ovalado, con lados planos donde tocaba el metal. Es el fallo más común.', 'Demasiado calor, un compuesto con mucha deformación remanente, demasiada compresión o un fluido que no es adecuado para la goma.', 'Elija un compuesto con baja deformación remanente, apto para la temperatura y el fluido. Compruebe la compresión y, en juntas móviles, el calor por fricción.'],
        extrusion: ['Borde mordido', 'Extrusión y mordisqueo', 'El borde del lado de baja presión parece mordido y le faltan trocitos.', 'Holgura demasiado grande, presión demasiado alta o pulsante, goma demasiado blanda o ablandada por el fluido, o bordes de ranura afilados.', 'Reduzca la holgura, añada un anillo antiextrusión, use un compuesto más duro y redondee los bordes de la ranura al menos 0,13 mm (0,005 in).'],
        spiral: ['Cortes en espiral', 'Fallo en espiral', 'Cortes profundos rodean el anillo, normalmente a unos 45°.', 'El anillo desliza y rueda a la vez: carreras largas o lentas, mala lubricación, superficies irregulares o piezas descentradas.', 'Mejore el acabado superficial y la lubricación, compruebe la redondez de las piezas y use una junta más dura o una forma de junta para carreras largas.'],
        abrasion: ['Gastada por un lado', 'Abrasión', 'Un lado está gastado y plano. Aparece en juntas que se mueven.', 'Una superficie demasiado rugosa, o tan lisa que no retiene lubricante; mala lubricación; suciedad en el fluido; demasiado calor.', 'Corrija el acabado superficial, mejore la lubricación, filtre el fluido o use un compuesto más resistente al desgaste.'],
        decompression: ['Ampollas o picaduras', 'Descompresión explosiva', 'Ampollas, picaduras o pequeñas grietas en la superficie, a veces con grietas en el interior.', 'El gas a alta presión penetra en la goma y se expande cuando la presión baja rápido. Raro por debajo de unos 28 bar (400 psi).', 'Libere la presión más despacio, elija un compuesto resistente a la descompresión o use una sección más pequeña.'],
        installation: ['Corte o muesca', 'Daño de montaje', 'Un corte limpio, una muesca o una tira arrancada.', 'Bordes afilados, roscas u orificios en el recorrido, falta de chaflán de entrada, tamaño equivocado, o un anillo retorcido o montado en seco.', 'Elimine los bordes afilados, añada un chaflán de entrada de 15–20°, cubra las roscas, lubrique y compruebe el tamaño dos veces.'],
        ageing: ['Dura o agrietada', 'Envejecimiento por calor, ozono y productos químicos', 'La goma está dura, quebradiza o agrietada en la superficie.', 'Demasiado calor para el compuesto, ozono e intemperie, o un fluido que ataca la goma o arrastra su plastificante.', 'Elija un compuesto apto para la temperatura, el fluido y el entorno. La biblioteca de materiales es un buen comienzo.'],
      },
      checkTitle: 'Antes de montar',
      check: ['Elimine todos los bordes afilados y las rebabas.', 'Dé a alojamientos y vástagos un chaflán de entrada de 15–20°.', 'Limpie la ranura, las piezas y la junta.', 'Cubra las roscas por las que deba pasar la junta.', 'Use un lubricante compatible con la goma y con el fluido.', 'Compruebe el tamaño y el material, y no deje que el anillo se retuerza.'],
      source: 'Basado en los manuales públicos Parker O-Ring Handbook (ORD 5700) y ERIKS O-ring Technical Handbook. Las figuras son esquemáticas. Para fallos menos comunes, consulte SAE AIR1707.',
    },
  };

  function html(l) {
    const t = TEXT[l];
    const ideas = IDEAS.map((id) => `<article class="idea" id="learn-${id}"><div class="figure" data-fig>${Art.PRINCIPLE[id]}</div><h4>${t.idea[id][0]}</h4><p>${t.idea[id][1]}</p><button type="button" class="btn" data-demo="${id}">${t.idea[id][2]}</button></article>`).join('\n');
    const tabs = FAILURES.map((id, i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="fail-${id}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}" data-fail="${id}">${t.fail[id][0]}</button>`).join('');
    const panels = FAILURES.map((id) => `<div class="fail-panel" role="tabpanel" id="fail-${id}" aria-labelledby="tab-${id}"><div class="figure">${Art.FAILURE[id]}</div><div><h4>${t.fail[id][1]}</h4><dl><dt>${t.looks}</dt><dd>${t.fail[id][2]}</dd><dt>${t.causes}</dt><dd>${t.fail[id][3]}</dd><dt>${t.fix}</dt><dd>${t.fail[id][4]}</dd></dl></div></div>`).join('\n');
    // shared shading of the rubber in the figures
    const defs = '<svg width="0" height="0" class="fig-defs" aria-hidden="true" focusable="false"><defs><radialGradient id="rubber-fig" cx=".36" cy=".3" r=".85"><stop offset="0" class="rubber-hi"/><stop offset=".8" class="rubber-lo"/></radialGradient></defs></svg>';
    return `${defs}<h2 id="learn-title">${t.title}</h2>
<p class="learn-intro">${t.intro}</p>
<h3>${t.ideasTitle}</h3>
<div class="ideas">${ideas}</div>
<div class="learn-split"><section class="fails" id="learn-failures"><h3>${t.failTitle}</h3>
<p>${t.failIntro}</p>
<div class="fail-tabs" role="tablist" aria-label="${t.failTitle}">${tabs}</div>
${panels}</section>
<section class="checklist"><h3>${t.checkTitle}</h3><ol>${t.check.map((c) => `<li>${c}</li>`).join('')}</ol></section></div>
<p class="learn-source">${t.source}</p>`;
  }

  const block = {};
  for (const l of Object.keys(TEXT)) block[l] = html(l);
  I18N.html().learn = block;

  const Learn = { TEXT, IDEAS, FAILURES };
  if (typeof module !== 'undefined' && module.exports) module.exports = Learn;
  else root.Learn = Learn;
})(typeof window !== 'undefined' ? window : globalThis);
