// Les grandes régions, mers, déserts, montagnes, lacs, fleuves et îles du monde : où les montrer sur le globe, et comment dire où c'est.
// nom | avec l'article | latitude | longitude | largeur en degrés | « c'est … » | autres noms
globalThis.regions = `
Everest|l’Everest|27.99|86.93|4|dans l’Himalaya, entre le Népal et la Chine|mont everest
Himalaya|l’Himalaya|29|84|22|en Asie, entre l’Inde, le Népal, le Bhoutan et la Chine|
Sahara|le Sahara|23|10|42|dans toute la partie nord de l’Afrique|desert du sahara
Amazonie|l’Amazonie|-5|-62|30|en Amérique du Sud, surtout au Brésil|foret amazonienne|amazone
Alpes|les Alpes|46.2|10|10|en Europe, entre la France, l’Italie, la Suisse et l’Autriche|
Pyrénées|les Pyrénées|42.7|0.5|6|entre la France et l’Espagne|
Mont Blanc|le mont Blanc|45.83|6.86|3|dans les Alpes, entre la France et l’Italie|
Europe|l’Europe|50|14|38|entre l’océan Atlantique et l’Asie|
Afrique|l’Afrique|3|18|72|juste au sud de l’Europe|
Asie|l’Asie|38|88|80|à l’est de l’Europe, jusqu’au Pacifique|
Océanie|l’Océanie|-22|145|60|dans l’océan Pacifique, autour de l’Australie|
Amérique du Nord|l’Amérique du Nord|46|-98|64|à l’ouest de l’océan Atlantique : le Canada, les États-Unis et le Mexique|
Amérique du Sud|l’Amérique du Sud|-20|-60|70|entre l’océan Atlantique et le Pacifique, sous le Panama|
Antarctique|l’Antarctique|-80|0|60|tout au sud de la Terre, autour du pôle Sud|
Pôle Nord|le pôle Nord|89|0|40|tout en haut de la Terre, au milieu de l’océan Arctique|
Méditerranée|la Méditerranée|38|15|34|entre l’Europe, l’Afrique et l’Asie|mer mediterranee
Océan Atlantique|l’océan Atlantique|15|-35|70|entre l’Amérique, l’Europe et l’Afrique|
Océan Pacifique|l’océan Pacifique|0|-160|90|entre l’Asie, l’Australie et l’Amérique|
Océan Indien|l’océan Indien|-20|78|70|entre l’Afrique, l’Inde et l’Australie|
Moyen-Orient|le Moyen-Orient|29|45|32|entre la Méditerranée et le golfe Persique|
Scandinavie|la Scandinavie|64|17|24|au nord de l’Europe : la Norvège, la Suède et le Danemark|
Antilles|les Antilles|17|-67|22|dans la mer des Caraïbes, entre les deux Amériques|
Hawaï|Hawaï|20.5|-157|9|au milieu de l’océan Pacifique. C’est un État des États-Unis|
Alaska|l’Alaska|64|-152|24|tout au nord-ouest de l’Amérique. C’est un État des États-Unis|
Tahiti|Tahiti|-17.65|-149.45|3|en Polynésie française, au milieu du Pacifique|
La Réunion|La Réunion|-21.1|55.5|3|dans l’océan Indien, à l’est de Madagascar. C’est une île française|
Mayotte|Mayotte|-12.8|45.15|3|dans l’océan Indien, entre Madagascar et l’Afrique. C’est une île française|
Guadeloupe|la Guadeloupe|16.2|-61.5|3|dans les Antilles. C’est une île française|
Martinique|la Martinique|14.65|-61|3|dans les Antilles. C’est une île française|
Guyane|la Guyane|4|-53|7|au nord de l’Amérique du Sud, à côté du Brésil. C’est un territoire français|
Bretagne|la Bretagne|48.2|-2.9|4|tout à l’ouest de la France|
Alsace|l’Alsace|48.3|7.4|3|dans l’est de la France, à côté de l’Allemagne|
Lorraine|la Lorraine|48.8|6.2|4|dans l’est de la France, autour de Nancy et de Metz|
Normandie|la Normandie|49|0|4|au nord-ouest de la France, au bord de la Manche|
Corse|la Corse|42.1|9.1|3|dans la Méditerranée, au sud-est de la France|
Bali|Bali|-8.4|115.1|3|en Indonésie, à l’est de l’île de Java|
Québec|le Québec|52|-72|22|dans l’est du Canada|
Patagonie|la Patagonie|-45|-70|22|tout au sud de l’Amérique du Sud, entre l’Argentine et le Chili|
Terre de Feu|la Terre de Feu|-54|-69|6|à la pointe sud de l’Amérique du Sud, entre le Chili et l’Argentine|
Cap Horn|le cap Horn|-55.98|-67.27|5|à l’extrême sud du Chili|
Andes|les Andes|-20|-68|50|en Amérique du Sud, tout le long de la côte ouest|cordillere des andes
Pampa|la Pampa|-35|-63|14|en Argentine, en Uruguay et au sud du Brésil|
Atacama|le désert d’Atacama|-24|-69.3|10|au nord du Chili|desert d atacama
Lac Titicaca|le lac Titicaca|-15.8|-69.4|5|entre le Pérou et la Bolivie|titicaca
Galapagos|les Galápagos|-0.6|-90.5|5|dans l’océan Pacifique, à 1 000 kilomètres de l’Équateur|iles galapagos
Île de Pâques|l’île de Pâques|-27.12|-109.36|4|dans l’océan Pacifique, au large du Chili|
Triangle des Bermudes|le triangle des Bermudes|25|-71|18|dans l’océan Atlantique, entre la Floride, les Bermudes et Porto Rico|bermudes triangle
Caraïbes|les Caraïbes|17|-70|24|entre l’Amérique du Nord et l’Amérique du Sud|mer des caraibes
Golfe du Mexique|le golfe du Mexique|25|-90|16|entre les États-Unis, le Mexique et Cuba|
Yucatan|le Yucatán|20.5|-89|7|au sud-est du Mexique|
Rocheuses|les montagnes Rocheuses|45|-112|28|à l’ouest de l’Amérique du Nord, au Canada et aux États-Unis|montagnes rocheuses
Grand Canyon|le Grand Canyon|36.1|-112.1|4|en Arizona, aux États-Unis|
Yellowstone|Yellowstone|44.6|-110.5|4|dans le nord-ouest des États-Unis, surtout dans le Wyoming|parc de yellowstone
Vallée de la Mort|la vallée de la Mort|36.5|-117|4|en Californie, aux États-Unis|death valley
Silicon Valley|la Silicon Valley|37.4|-122.1|3|en Californie, au sud de San Francisco|
Zone 51|la zone 51|37.23|-115.8|4|dans le désert du Nevada, aux États-Unis|area 51
Grands Lacs|les Grands Lacs|45|-84|18|entre les États-Unis et le Canada|
Baie d’Hudson|la baie d’Hudson|60|-85|22|au nord-est du Canada|
Yukon|le Yukon|63|-135|14|au nord-ouest du Canada|
Mississippi|le Mississippi|37|-90|18|aux États-Unis, du Minnesota jusqu’au golfe du Mexique|fleuve mississippi
Arctique|l’Arctique|82|0|50|tout au nord de la Terre, autour du pôle Nord|ocean arctique
Pôle Sud|le pôle Sud|-89|0|40|au milieu de l’Antarctique|
Mer du Nord|la mer du Nord|56|3|14|entre le Royaume-Uni, la Norvège, le Danemark et les Pays-Bas|
Mer Baltique|la mer Baltique|58|20|16|entre la Suède, la Finlande, les pays baltes et la Pologne|baltique
Manche|la Manche|50.2|-1.5|8|entre la France et l’Angleterre|mer de la manche
Mer Noire|la mer Noire|43.3|34.5|14|entre la Turquie, l’Ukraine, la Russie, la Géorgie, la Roumanie et la Bulgarie|
Mer Caspienne|la mer Caspienne|42|50.5|14|entre l’Europe et l’Asie, entre la Russie, l’Iran et le Kazakhstan|caspienne
Mer Rouge|la mer Rouge|20.5|38.5|18|entre l’Afrique et l’Arabie|
Mer Morte|la mer Morte|31.5|35.5|3|entre Israël, la Cisjordanie et la Jordanie|
Mer Adriatique|la mer Adriatique|43|15|9|entre l’Italie et la Croatie|adriatique
Mer Égée|la mer Égée|38.5|25|8|entre la Grèce et la Turquie|
Balkans|les Balkans|43|21|13|au sud-est de l’Europe|
Pays baltes|les pays baltes|57|25|9|au nord-est de l’Europe : l’Estonie, la Lettonie et la Lituanie|
Caucase|le Caucase|42.5|44.5|12|entre la mer Noire et la mer Caspienne|
Oural|l’Oural|60|59|22|en Russie, à la limite entre l’Europe et l’Asie|monts oural
Carpates|les Carpates|47|24|13|en Europe de l’Est, surtout en Roumanie|
Transylvanie|la Transylvanie|46.5|24.5|5|au centre de la Roumanie|
Laponie|la Laponie|68|24|14|tout au nord de la Norvège, de la Suède et de la Finlande|
Bavière|la Bavière|48.9|11.5|5|au sud-est de l’Allemagne|
Forêt-Noire|la Forêt-Noire|48.2|8.2|3|au sud-ouest de l’Allemagne, juste en face de l’Alsace|
Toscane|la Toscane|43.5|11.2|4|au centre de l’Italie|
Lombardie|la Lombardie|45.6|9.8|4|au nord de l’Italie, autour de Milan|
Vésuve|le Vésuve|40.82|14.43|3|en Italie, près de Naples|
Etna|l’Etna|37.75|15|3|en Sicile, en Italie|
Andalousie|l’Andalousie|37.4|-4.8|7|au sud de l’Espagne|
Pays basque|le Pays basque|43.1|-2|4|entre la France et l’Espagne, au bord de l’Atlantique|
Galice|la Galice|42.7|-8|4|au nord-ouest de l’Espagne|
Baléares|les Baléares|39.5|3|5|dans la Méditerranée, à l’est de l’Espagne|iles baleares
Ibiza|Ibiza|38.98|1.43|2|dans la Méditerranée, à l’est de l’Espagne|
Canaries|les Canaries|28.3|-15.8|7|dans l’océan Atlantique, au large du Maroc. Elles font partie de l’Espagne|iles canaries
Açores|les Açores|38.5|-28|9|au milieu de l’océan Atlantique. Elles font partie du Portugal|
Madère|Madère|32.75|-17|4|dans l’océan Atlantique, au large du Maroc. Elle fait partie du Portugal|ile de madere
Crète|la Crète|35.2|24.9|4|au sud de la Grèce|
Cyclades|les Cyclades|37|25.2|4|en Grèce, dans la mer Égée|
Santorin|Santorin|36.4|25.43|2|en Grèce, dans la mer Égée|
Cornouailles|la Cornouailles|50.3|-5|3|au sud-ouest de l’Angleterre|
Loch Ness|le Loch Ness|57.3|-4.45|3|en Écosse|
Îles Féroé|les îles Féroé|62|-6.9|4|dans l’Atlantique Nord, entre l’Écosse et l’Islande|feroe
Svalbard|le Svalbard|78.5|18|12|tout au nord, dans l’océan Arctique. Il fait partie de la Norvège|spitzberg
Vosges|les Vosges|48.1|6.9|3|dans l’est de la France, entre la Lorraine et l’Alsace|massif des vosges
Jura|le Jura|46.7|6|3|à la frontière entre la France et la Suisse|
Massif central|le Massif central|45|3|6|au centre de la France|
Ardennes|les Ardennes|50|5|4|entre la France, la Belgique et le Luxembourg|
Champagne|la Champagne|49|4.2|4|dans le nord-est de la France, autour de Reims|
Bourgogne|la Bourgogne|47.2|4.3|5|dans l’est de la France, autour de Dijon|
Savoie|la Savoie|45.6|6.5|3|dans les Alpes, à l’est de la France|
Ardèche|l’Ardèche|44.7|4.4|3|dans le sud-est de la France|
Côte d’Azur|la Côte d’Azur|43.5|6.9|3|dans le sud-est de la France, au bord de la Méditerranée|
Camargue|la Camargue|43.5|4.5|2|dans le sud de la France, près d’Arles|
Landes|les Landes|44|-0.8|3|dans le sud-ouest de la France|
Vendée|la Vendée|46.7|-1.4|3|dans l’ouest de la France, au bord de l’Atlantique|
Picardie|la Picardie|49.7|2.7|4|dans le nord de la France, autour d’Amiens|
Aquitaine|l’Aquitaine|44.5|0|5|dans le sud-ouest de la France, autour de Bordeaux|nouvelle aquitaine
Île-de-France|l’Île-de-France|48.7|2.5|3|autour de Paris|region parisienne
Lac de Gérardmer|le lac de Gérardmer|48.07|6.85|2|dans les Vosges, en France|
Lac Léman|le lac Léman|46.45|6.55|3|entre la France et la Suisse|leman|lac de geneve
Polynésie|la Polynésie|-17|-148|24|au milieu de l’océan Pacifique|polynesie francaise
Bora-Bora|Bora-Bora|-16.5|-151.74|3|en Polynésie française, dans l’océan Pacifique|
Nouvelle-Calédonie|la Nouvelle-Calédonie|-21.3|165.5|6|dans l’océan Pacifique, à l’est de l’Australie|
Saint-Barthélemy|Saint-Barthélemy|17.9|-62.83|2|dans les Antilles|saint barth
Maghreb|le Maghreb|31|3|28|au nord de l’Afrique : surtout le Maroc, l’Algérie et la Tunisie|
Sahel|le Sahel|15|10|45|en Afrique, juste au sud du Sahara|
Afrique de l’Ouest|l’Afrique de l’Ouest|12|-3|30|entre le Sahara et le golfe de Guinée|
Golfe de Guinée|le golfe de Guinée|2|3|18|à l’ouest de l’Afrique, dans l’océan Atlantique|
Kalahari|le Kalahari|-23|22|14|au sud de l’Afrique, surtout au Botswana|
Kilimandjaro|le Kilimandjaro|-3.07|37.35|4|en Tanzanie, tout près du Kenya|kilimanjaro
Serengeti|le Serengeti|-2.3|34.8|4|au nord de la Tanzanie|
Lac Victoria|le lac Victoria|-1|33|6|entre l’Ouganda, la Tanzanie et le Kenya|
Chutes Victoria|les chutes Victoria|-17.92|25.86|4|entre la Zambie et le Zimbabwe|
Nil|le Nil|20|32|28|au nord-est de l’Afrique, jusqu’en Égypte|fleuve nil
Canal de Suez|le canal de Suez|30.6|32.3|4|en Égypte, entre la Méditerranée et la mer Rouge|suez
Canal de Panama|le canal de Panama|9.1|-79.7|4|au Panama, entre l’Atlantique et le Pacifique|
Sinaï|le Sinaï|29.5|33.8|5|en Égypte, entre l’Afrique et l’Asie|
Cap de Bonne-Espérance|le cap de Bonne-Espérance|-34.36|18.47|4|en Afrique du Sud, près du Cap|
Zanzibar|Zanzibar|-6.13|39.36|3|dans l’océan Indien, au large de la Tanzanie|
Golfe Persique|le golfe Persique|27|51|10|entre l’Iran et l’Arabie saoudite|
Mésopotamie|la Mésopotamie|33.5|43.5|9|surtout en Irak, entre le Tigre et l’Euphrate|
Cappadoce|la Cappadoce|38.6|34.8|4|au centre de la Turquie|
Anatolie|l’Anatolie|39|33|14|en Turquie, du côté de l’Asie|
Kurdistan|le Kurdistan|37|43|10|à cheval sur la Turquie, l’Irak, l’Iran et la Syrie|
Asie centrale|l’Asie centrale|43|66|32|au milieu de l’Asie, autour du Kazakhstan et de l’Ouzbékistan|
Asie du Sud-Est|l’Asie du Sud-Est|8|108|36|entre l’Inde, la Chine et l’Australie|
Tibet|le Tibet|31.5|88.5|18|dans l’Himalaya, à l’ouest de la Chine|
Désert de Gobi|le désert de Gobi|43|105|16|entre la Mongolie et le nord de la Chine|gobi
Mandchourie|la Mandchourie|46|126|13|au nord-est de la Chine|
Cachemire|le Cachemire|34.5|76|7|entre l’Inde, le Pakistan et la Chine|
Goa|Goa|15.3|74|3|sur la côte ouest de l’Inde|
Kerala|le Kerala|10.3|76.4|5|au sud-ouest de l’Inde|
Rajasthan|le Rajasthan|26.8|73.8|8|au nord-ouest de l’Inde|
Gange|le Gange|25.5|83|13|au nord de l’Inde et au Bangladesh|
Golfe du Bengale|le golfe du Bengale|15|88|18|entre l’Inde et la Birmanie|
Mékong|le Mékong|17|104|18|en Asie du Sud-Est, de la Chine jusqu’au Vietnam|
Baie d’Ha Long|la baie d’Ha Long|20.9|107.1|3|au nord du Vietnam|baie d along|ha long
Phuket|Phuket|7.95|98.34|3|au sud de la Thaïlande|
Bornéo|Bornéo|0.8|114|12|en Asie du Sud-Est, partagée entre l’Indonésie, la Malaisie et Brunei|ile de borneo
Sumatra|Sumatra|-0.5|101.5|14|à l’ouest de l’Indonésie|
Java|l’île de Java|-7.3|110|9|en Indonésie|ile de java
Mont Fuji|le mont Fuji|35.36|138.73|4|au Japon, au sud-ouest de Tokyo|fuji|fujiyama
Hokkaïdo|Hokkaïdo|43.4|142.8|6|au nord du Japon|
Okinawa|Okinawa|26.5|128|4|tout au sud du Japon|
Mer de Chine|la mer de Chine|15|115|20|entre la Chine, le Vietnam et les Philippines|mer de chine meridionale
Lac Baïkal|le lac Baïkal|53.5|108|9|en Sibérie, en Russie|baikal
Kamtchatka|le Kamtchatka|56|159|12|tout à l’est de la Russie|
Détroit de Béring|le détroit de Béring|65.8|-169|10|entre la Russie et l’Alaska|bering
Détroit de Gibraltar|le détroit de Gibraltar|35.97|-5.6|4|entre l’Espagne et le Maroc|
Fosse des Mariannes|la fosse des Mariannes|11.35|142.2|10|dans l’océan Pacifique, à l’est des Philippines|
Grande Barrière de corail|la Grande Barrière de corail|-18.3|147.7|16|au nord-est de l’Australie|grande barriere
Outback|l’Outback|-25|133|28|au centre de l’Australie|
Uluru|Uluru|-25.34|131.04|4|au centre de l’Australie|ayers rock
Queensland|le Queensland|-22|145|18|au nord-est de l’Australie|
Mélanésie|la Mélanésie|-10|160|26|dans l’océan Pacifique, au nord-est de l’Australie|
Groenland|le Groenland|72|-40|28|tout au nord, entre l’Amérique du Nord et l’Islande. Il fait partie du Danemark|
Crimée|la Crimée|45.3|34.2|5|au bord de la mer Noire. C’est un territoire ukrainien, occupé par la Russie depuis 2014|
Donbass|le Donbass|48.3|38|4|dans l’est de l’Ukraine|
Tchernobyl|Tchernobyl|51.39|30.1|3|au nord de l’Ukraine, près de la Biélorussie|chernobyl
`.trim().split('\n').map((l) => { const [n, s, y, x, w, d, ...k] = l.split('|'); return { n, s, y: +y, x: +x, w: +w, d, k: k.filter(Boolean) }; });
if (typeof module !== 'undefined') module.exports = globalThis.regions;
