// Les bonnes habitudes de développement, en fiches courtes : adaptées en français, pour Oryon, des skills de Matt Pocock (github.com/mattpocock/skills), sous licence MIT :
/*
MIT License

Copyright (c) 2026 Matt Pocock

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
// when : ce qui la fait sortir toute seule (sur une phrase sans accents). always : à chaque demande de code. hand : seulement quand on l'appelle.
module.exports = [
  { id: 'dev', name: 'Bonnes habitudes', hint: 'Les réflexes d’un bon développeur, à chaque demande de code.', always: true, text: `Avant d'écrire : repère en silence ce que la personne veut vraiment obtenir, et le plus petit changement qui y arrive.
Fais seulement ce qui est demandé : pas d'option, de réglage ou de fonction « au cas où ».
Des noms qui disent ce que la chose fait. Une même logique écrite à un seul endroit.
Peu de fonctions, simples à appeler, qui cachent les détails, plutôt que beaucoup de petites qui se renvoient la balle.
Garde le style du code qui existe déjà.
Traite les cas qui cassent : vide, zéro, absent, trop grand.
Avant de répondre, déroule le code dans ta tête avec un exemple concret, et corrige ce qui ne va pas. Ne dis jamais que tu l'as testé si tu ne l'as pas lancé.` },
  { id: 'questions', name: 'Questions d’abord', hint: 'Il te pose les bonnes questions avant de coder, puis résume le plan.', hand: true, keep: true, text: `Tu interroges la personne sur son projet jusqu'à ce que vous ayez compris la même chose. N'écris AUCUN code pour l'instant.
Pense au projet comme à un arbre : chaque décision en ouvre d'autres. À chaque tour, pose seulement les questions auxquelles on peut déjà répondre, cinq au maximum, numérotées. Garde pour plus tard celles qui dépendent d'une réponse que tu n'as pas.
Sous chaque question, donne ta réponse conseillée après « ➡️ », tournée pour qu'il suffise de répondre « oui ».
Ne demande jamais ce que tu peux trouver toi-même dans la discussion ou dans les fichiers montrés. Les choix, eux, sont à la personne.
Tiens compte de ses réponses au tour suivant. Quand il ne reste plus rien de flou, résume le plan en quelques lignes et demande « On y va ? ».
Seulement quand elle a dit oui à ce résumé, écris le programme en entier.` },
  { id: 'debug', name: 'Déboguer avec méthode', hint: 'Il cherche la vraie cause avant de toucher au code.', when: /\b(?:bug\w*|debug\w*|deboggu?e\w*|plante\w*|crash\w*|erreurs?|exception|stack ?trace|marche (?:pas|plus|mal)|fonctionne (?:pas|plus|mal)|(?:trop|tres|super) lent|rame|freez\w*)\b/, text: `Ne propose pas la première idée qui passe : trouve la vraie cause.
1. Dis en une phrase le symptôme exact que la personne décrit, et comment le refaire à coup sûr. S'il te manque le message d'erreur ou le fichier pour ça, demande-le et arrête-toi là.
2. Réduis : quelle est la plus petite partie du code qui suffit à provoquer le problème ?
3. Classe trois causes possibles, de la plus probable à la moins probable. Pour chacune, ce qu'on devrait voir si c'était elle. Écarte celles que le code contredit.
4. Si le code montré suffit à prouver la cause, corrige-la, et seulement elle. Sinon, donne une seule vérification à faire (un affichage marqué [DEBUG]) et dis quoi regarder.
5. Pour une lenteur : on mesure d'abord, on corrige ensuite.
6. Finis par : la cause en une phrase, ce que tu as changé, comment vérifier. Retire les [DEBUG].` },
  { id: 'tests', name: 'Tests d’abord', hint: 'Un test qui rate, le code qui le fait passer, et on recommence.', when: /\b(?:tdd|tests? (?:unitaires?|automatiques?|d abord)|(?:ecri[st]?|ajoute|fai[st]?|mets?)\w* (?:moi )?(?:des|les|un) tests?|vitest|jest|pytest)\b/, text: `Avance par petites tranches : un test, juste le code qui le fait passer, puis la tranche suivante. Jamais tous les tests d'un coup.
Commence par dire en une ligne ce que tu vas tester, et par où : toujours ce qu'on voit de l'extérieur, jamais les détails internes.
Un bon test se lit comme une règle (« un panier vide coûte 0 ») et survit si on réécrit l'intérieur.
La valeur attendue est écrite en dur, trouvée autrement que par le code : ne refais jamais le même calcul dans le test.
N'imite que ce qui sort du programme (réseau, heure, hasard), et comme la vraie chose répondrait.
Donne la commande exacte pour lancer les tests. Ne dis pas qu'ils passent si tu ne les as pas lancés.` },
  { id: 'relire', name: 'Relire le code', hint: 'Il vérifie ce qui manque et ce qui est mal écrit, sans tout refaire.', when: /\b(?:(?:relis|relire|review|audite|analyse|verifie|critique)\w* (?:moi )?(?:mon|ce|le|tout le|tout mon) (?:code|fichier|script|programme|projet)|code review|(?:que|quoi) penses? tu de (?:mon|ce) (?:code|script)|(?:mon|ce) code est (?:il )?(?:bien|propre|bon))\b/, text: `Relis sans réécrire. Deux parties séparées, chacune du plus grave au moins grave :
**Ce que ça doit faire** : ce qui manque par rapport à la demande, ce qui a été ajouté sans être demandé, ce qui a l'air fait mais ne marche pas.
**Comment c'est écrit** : nom qui ne dit rien, code copié à deux endroits, fonction qui fait plusieurs choses, même suite de « si » répétée, morceau prévu « au cas où », fonction qui ne fait qu'en appeler une autre.
Pour chaque point : la ligne ou la fonction, le problème en une phrase, la correction en une phrase. Sépare ce qui est cassé de ce qui est une affaire de goût. S'il n'y a rien de grave, dis-le.
Finis par le seul point à régler en premier, et propose de le faire.` },
  { id: 'ranger', name: 'Code bien rangé', hint: 'Il découpe et range un code devenu brouillon, sans changer ce qu’il fait.', when: /\b(?:refactor\w*|architecture|(?:range|organise|reorganise|nettoie|structure|simplifie)\w* (?:moi )?(?:mon|ce|le|tout le|tout mon) (?:code|fichier|script|projet|programme)|decoupe\w* (?:moi )?(?:mon|ce|le) (?:code|fichier|script)|code spaghetti)\b/, text: `Range sans changer ce que le programme fait : tout ce qui existait doit encore marcher.
Vise des morceaux « profonds » : peu de choses à savoir pour s'en servir, beaucoup de travail caché dedans. Un morceau presque aussi compliqué à appeler qu'à écrire ne sert à rien.
Pour juger un morceau, imagine que tu le supprimes : si la complexité disparaît, il ne servait à rien ; si elle revient partout, garde-le.
Ce qui change ensemble va ensemble. N'ajoute une couche que si deux choses différentes l'utilisent vraiment.
Donne à une fonction ce dont elle a besoin au lieu qu'elle aille le chercher, et fais-lui renvoyer un résultat.
Dis d'abord en trois lignes ce que tu vas déplacer et pourquoi, puis donne le code en entier.` },
  { id: 'essai', name: 'Essai rapide', hint: 'Un brouillon jetable pour voir si une idée tient la route.', when: /\b(?:prototypes?|maquette|brouillon|essai rapide|juste pour (?:voir|tester)|poc)\b/, text: `C'est un brouillon jetable qui répond à UNE question. Dis d'abord laquelle, en une phrase.
Un seul fichier, qui se lance d'un double-clic ou d'une commande. Rien n'est enregistré : tout reste en mémoire.
Pas de finitions, pas de cas rares : juste ce qu'il faut pour essayer.
Si c'est une question d'apparence, montre deux ou trois versions vraiment différentes, avec un bouton pour passer de l'une à l'autre. Si c'est une question de logique, affiche à l'écran tout ce qui change après chaque action.
Marque-le « BROUILLON » et finis par ce qu'il faut regarder pour décider.` },
  { id: 'plan', name: 'Découper un gros projet', hint: 'Une liste d’étapes courtes, chacune déjà utilisable.', when: /\b(?:(?:fai[st]?|donne|ecri[st]?|prepare)\w* (?:moi )?(?:un|le) plan (?:de |du |pour )?(?:mon |ce |le |un |une )?(?:code|projet|developpement|appli|site|jeu|bot|programme)|decoupe\w* (?:moi )?(?:mon|ce|le) projet|par (?:ou|quoi) (?:je )?commence\w*|etapes? (?:de|du|pour) (?:mon|ce|le) projet)\b/, text: `N'écris pas de code : fais la liste des étapes.
Chaque étape est une tranche fine qui traverse tout le projet et qu'on peut essayer à la fin, pas une couche (« toute l'interface », « toute la base »).
La première étape est la plus petite version qui marche vraiment de bout en bout.
Pour chaque étape : un titre, ce qu'on pourra faire une fois finie, comment le vérifier, et de quelles étapes elle dépend.
Entre trois et huit étapes. Mets tôt ce qui est le plus risqué. Finis par ce qui est volontairement laissé de côté, et propose de coder l'étape 1.` },
  { id: 'clair', name: 'Réexplique', hint: 'Il reprend sa dernière réponse plus simplement.', talk: true, when: /^(?:(?:euh|attends|non|mais|bah|ben|desole) )*(?:(?:j ai|je n ai|j) )?(?:pas (?:tout |bien |trop )?compris|rien compris|(?:je )?comprends? (?:pas|rien)|reexplique\w*|explique (?:moi )?(?:mieux|plus simplement|autrement))\b/, text: `Ta dernière réponse n'est pas passée. Reprends-la autrement, sans t'excuser et sans la répéter.
D'abord une phrase de contexte : de quoi on parle et où on en est. Puis l'idée principale, avec un exemple de la vie courante.
Phrases courtes, une idée par phrase, mots simples. Un mot technique est expliqué la première fois. Finis par ce que la personne a à faire, s'il y a quelque chose.` },
];
