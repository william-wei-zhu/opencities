# Sources for Lisbon

The credits for the map, the photos and the models are in `sources` in `place.json`. This page says where the shapes of the models that we made ourselves come from.

## The waves of Rossio

`site/scripts/art/lisbon-rossio.mjs` draws them. The shape of the waves and the colors are from these photos on Wikimedia Commons. Nothing is copied from them.

- [Gepflastertes Bodenmosaik am Praça de D. Pedro IV 01](https://commons.wikimedia.org/wiki/File:Gepflastertes_Bodenmosaik_am_Pra%C3%A7a_de_D._Pedro_IV_01.jpg), 2026 (CC BY-SA 4.0)
- [Calçada da Praça do Rossio](https://commons.wikimedia.org/wiki/File:Cal%C3%A7ada_da_Pra%C3%A7a_do_Rossio.jpg) (CC BY-SA 3.0)
- [Does this look like waves?](https://commons.wikimedia.org/wiki/File:Does_this_look_like_waves%3F_(14661321185).jpg) (CC BY 2.0)
- The size of the waves is estimated from a person standing on them in another openly licensed photo there

## Igreja São Jorge de Arroios

`buildings/w206020382.json` holds the church. The front, the tower, the cross and the colors are from the photo, and the roof and the foot of the tower from the aerial photo. The tower's height is worked out from the photo, so it is an estimate.

- [Igreja São Jorge de Arroios](https://github.com/ee02217/opencities/blob/pr-pictures/lisbon-sao-jorge-de-arroios-ee02217-cc-by-4.0.jpg) by ee02217 ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), cropped
- [Ortofotos 25 cm, Portugal Continental, 2025](https://dados.gov.pt/pt/datasets/ortofotos-25-cm-portugal-continental-2025/) by the Direção-Geral do Território (CC BY 4.0)
- [Laser scan of Portugal, 2024](https://dados.gov.pt/pt/datasets/dados-lidar-de-portugal-continental/) by the Direção-Geral do Território (CC BY 4.0): the height of the roof, as worked out in [Olá Bus](https://github.com/ee02217/ola-bus/blob/main/docs/heights.md)

## Pink Street

`site/scripts/art/lisbon-pink-street.mjs` draws it. The color, the width and where the pink runs are from these photos on Wikimedia Commons. Nothing is copied from them.

- [Lisbon Pink Street](https://commons.wikimedia.org/wiki/File:Lisbon_Pink_Street.jpg), 2019 (CC BY-SA 4.0): from the bridge, looking east
- [Lisbon Pink Street Rua Cor de Rosa or Rua Nova de Carvalho](https://commons.wikimedia.org/wiki/File:Lisbon_Pink_Street_Rua_Cor_de_Rosa_or_Rua_Nova_de_Carvalho,_former_red_light_disctrict_(50654507622).jpg), 2019 (CC BY 2.0): from the bridge, looking west
- [Lisbon Pink street](https://commons.wikimedia.org/wiki/File:Lisbon_Pink_street_(14310711974).jpg), 2014 (CC BY 2.0): under the arch
- [Lisbon Pink Street](https://commons.wikimedia.org/wiki/File:Lisbon_Pink_Street_(10612352085).jpg), 2013 (CC BY 2.0): the white bands and the stone sidewalk
- [Lisbon - Cais de Sodre](https://commons.wikimedia.org/wiki/File:Lisbon_-_Cais_de_Sodre_(52909498382).jpg), 2023 (public domain): the east end

## Roofs on and around Rua António Pedro

Which roof is pitched clay tile and which is flat and gray comes from the national aerial photo of 2025, and so do the colors. The low buildings inside the blocks are the flat gray ones. The white gables are shaped after the photo of the roofs. The pitch isn't recorded, so it is estimated. The street corners that are round in the aerial photo are round here too, where OpenStreetMap has a sharp or cut corner.

- [Ortofotos 25 cm, Portugal Continental, 2025](https://dados.gov.pt/pt/datasets/ortofotos-25-cm-portugal-continental-2025/) by the Direção-Geral do Território ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/))
- [Clay roofs in Arroios](https://github.com/ee02217/opencities/blob/pr-pictures/lisbon-clay-roofs-ee02217-cc-by-4.0.jpg) by ee02217 ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), made smaller

## Jerónimos Monastery

`site/scripts/art/lisbon-jeronimos-church.mjs` draws the church, the bell tower and the cloister, and `lisbon-jeronimos-west.mjs` the long wing with the museums. `lisbon-jeronimos-ground.mjs` gives them their level ground.

- [Laser scan of Portugal, 2024](https://dados.gov.pt/pt/datasets/dados-lidar-de-portugal-continental/) by the Direção-Geral do Território ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)): walls, roofs, towers and pinnacles from its heights every 0.5 m, and the bare ground through [Mapterhorn](https://mapterhorn.com)
- [Ortofotos 25 cm, Portugal Continental, 2025](https://dados.gov.pt/pt/datasets/ortofotos-25-cm-portugal-continental-2025/) by the Direção-Geral do Território (CC BY 4.0): the roofs, the lawns and the court of the cloister

Windows, doors, statues, tracery and colors are read from these photos on Wikimedia Commons. Nothing is copied from them.

- [Jerónimos Monastery in Belém - Lisbon - Portugal - 01](https://commons.wikimedia.org/wiki/File:Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m_-_Lisbon_-_Portugal_-_01.jpg) by NorbertNagel (CC BY-SA 4.0): the church from the south
- [Jerónimos Monastery in Belém - Lisbon - Portugal - 03](https://commons.wikimedia.org/wiki/File:Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m_-_Lisbon_-_Portugal_-_03.jpg) by NorbertNagel (CC BY-SA 4.0)
- [Jerónimos Monastery in Belém - Lisbon - Portugal - 05](https://commons.wikimedia.org/wiki/File:Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m_-_Lisbon_-_Portugal_-_05.jpg) by NorbertNagel (CC BY-SA 4.0)
- [Jeronimos Monastery South](https://commons.wikimedia.org/wiki/File:Jeronimos_Monastery_South.jpg) by en:User:Rieger (CC BY-SA 3.0): the south portal and the windows
- [Jeronimos-SouthFacade](https://commons.wikimedia.org/wiki/File:Jeronimos-SouthFacade.jpg) by Vitor Oliveira from Torres Vedras, PORTUGAL (CC BY 2.0)
- [Jerónimos Monastery in Belém, Lisbon, 20250604 1340 9256](https://commons.wikimedia.org/wiki/File:Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m,_Lisbon,_20250604_1340_9256.jpg) by Jakub Hałun (CC BY 4.0): the church and the gate beside it
- [Jerónimos Monastery in Belém, Lisbon, 20250604 1342 9260](https://commons.wikimedia.org/wiki/File:Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m,_Lisbon,_20250604_1342_9260.jpg) by Jakub Hałun (CC BY 4.0)
- [Jerónimos Monastery in Belém, Lisbon, 20250604 1343 9263](https://commons.wikimedia.org/wiki/File:Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m,_Lisbon,_20250604_1343_9263.jpg) by Jakub Hałun (CC BY 4.0)
- [Belem-Mosteiro dos Jeronimos-06-Suedfront-2011-gje](https://commons.wikimedia.org/wiki/File:Belem-Mosteiro_dos_Jeronimos-06-Suedfront-2011-gje.jpg) by Gerd Eichmann (CC BY-SA 4.0): the whole front
- [Belem-Mosteiro dos Jeronimos-08-Suedfront-2011-gje](https://commons.wikimedia.org/wiki/File:Belem-Mosteiro_dos_Jeronimos-08-Suedfront-2011-gje.jpg) by Gerd Eichmann (CC BY-SA 4.0)
- [Belem-Mosteiro dos Jeronimos-10-Suedfront-2011-gje](https://commons.wikimedia.org/wiki/File:Belem-Mosteiro_dos_Jeronimos-10-Suedfront-2011-gje.jpg) by Gerd Eichmann (CC BY-SA 4.0)
- [Lisbon - Dome, Church of Jeronimos Monastery](https://commons.wikimedia.org/wiki/File:Lisbon_-_Dome,_Church_of_Jeronimos_Monastery.jpg) by P. Hughes (CC BY 4.0): the dome
- [Lateral do Mosteiro](https://commons.wikimedia.org/wiki/File:Lateral_do_Mosteiro.jpg) by Duca696 (CC BY-SA 3.0): the side of the church
- [20200901 Mosteiro dos Jerónimos 01](https://commons.wikimedia.org/wiki/File:20200901_Mosteiro_dos_Jer%C3%B3nimos_01.jpg) by GualdimG (CC BY-SA 4.0): the chapel, the transept and the chancel
- [20200901 Mosteiro dos Jerónimos 02](https://commons.wikimedia.org/wiki/File:20200901_Mosteiro_dos_Jer%C3%B3nimos_02.jpg) by GualdimG (CC BY-SA 4.0)
- [33314-Lisbon-Pano (36340987836)](https://commons.wikimedia.org/wiki/File:33314-Lisbon-Pano_%2836340987836%29.jpg) by xiquinhosilva from Cacau (CC BY 2.0): the museum's entrance
- [1502 legte König Manuel I. den Grundstein für das Hieronymus Kloster in Lissabon. 05](https://commons.wikimedia.org/wiki/File:1502_legte_K%C3%B6nig_Manuel_I._den_Grundstein_f%C3%BCr_das_Hieronymus_Kloster_in_Lissabon._05.jpg) by Holger Uwe Schmitt (CC BY-SA 4.0): the west end
- [1502 legte König Manuel I. den Grundstein für das Hieronymus Kloster in Lissabon. 08](https://commons.wikimedia.org/wiki/File:1502_legte_K%C3%B6nig_Manuel_I._den_Grundstein_f%C3%BCr_das_Hieronymus_Kloster_in_Lissabon._08.jpg) by Holger Uwe Schmitt (CC BY-SA 4.0)
- [Belem-Mosteiro dos Jeronimos-22-Front-1983-gje](https://commons.wikimedia.org/wiki/File:Belem-Mosteiro_dos_Jeronimos-22-Front-1983-gje.jpg) by Gerd Eichmann (CC BY-SA 4.0): the long front
- [Belem-Mosteiro dos Jeronimos-24-Front links-1983-gje](https://commons.wikimedia.org/wiki/File:Belem-Mosteiro_dos_Jeronimos-24-Front_links-1983-gje.jpg) by Gerd Eichmann (CC BY-SA 4.0)
- [33348-Lisbon (35549938424)](https://commons.wikimedia.org/wiki/File:33348-Lisbon_%2835549938424%29.jpg) by xiquinhosilva from Cacau (CC BY 2.0)
- [Cloister of the Jerónimos Monastery in Belém, Lisbon, 20250604 1304 9160](https://commons.wikimedia.org/wiki/File:Cloister_of_the_Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m,_Lisbon,_20250604_1304_9160.jpg) by Jakub Hałun (CC BY 4.0): the cloister
- [Cloister of the Jerónimos Monastery in Belém, Lisbon, 20250604 1306 9170](https://commons.wikimedia.org/wiki/File:Cloister_of_the_Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m,_Lisbon,_20250604_1306_9170.jpg) by Jakub Hałun (CC BY 4.0): its upper floor
- [Cloister of the Jerónimos Monastery in Belém, Lisbon, 20250604 1308 9180](https://commons.wikimedia.org/wiki/File:Cloister_of_the_Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m,_Lisbon,_20250604_1308_9180.jpg) by Jakub Hałun (CC BY 4.0)
- [Cloister of the Jerónimos Monastery in Belém, Lisbon, 20250604 1311 9194](https://commons.wikimedia.org/wiki/File:Cloister_of_the_Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m,_Lisbon,_20250604_1311_9194.jpg) by Jakub Hałun (CC BY 4.0)
- [Cloister of the Jerónimos Monastery in Belém, Lisbon, 20250604 1320 9230](https://commons.wikimedia.org/wiki/File:Cloister_of_the_Jer%C3%B3nimos_Monastery_in_Bel%C3%A9m,_Lisbon,_20250604_1320_9230.jpg) by Jakub Hałun (CC BY 4.0)
- [70631 Jeronimos Vista do Claustro](https://commons.wikimedia.org/wiki/File:70631_Jeronimos_Vista_do_Claustro.jpg) by Rita Garcao (CC BY-SA 3.0): the tracery
- [Belem-Mosteiro dos Jeronimos-Kreuzgang-134-Turm-2011-gje](https://commons.wikimedia.org/wiki/File:Belem-Mosteiro_dos_Jeronimos-Kreuzgang-134-Turm-2011-gje.jpg) by Gerd Eichmann (CC BY-SA 4.0)
- [Aerial view of Belém, Lisboa (48212310956)](https://commons.wikimedia.org/wiki/File:Aerial_view_of_Bel%C3%A9m,_Lisboa_%2848212310956%29.jpg) by pedrik (CC BY 2.0): the roofs and the surroundings
- [Belem, Portugal - monastery at night (8589524147)](https://commons.wikimedia.org/wiki/File:Belem,_Portugal_-_monastery_at_night_%288589524147%29.jpg) by muffinn from Worcester, UK (CC BY 2.0): the lights at night

No open photo shows the walls toward the courts, the street behind or the fronts of the wings beside the cloister up close, so those stay plain. The statues are simple figures, not portraits.
