# Oryon AI

Un assistant IA pour Windows, en français, qui te répond à l'écrit comme à la voix. Gratuit.

### [⬇ Télécharger pour Windows](https://github.com/twikssk/oryon-ai/releases/latest)

## Ce qu'il sait faire
- **Discuter**, à l'écrit ou à la voix : dis « OK Oryon ».
- **Répondre avec le bon modèle** : sur ton PC pour le privé, en ligne pour le difficile.
- **Agir sur ton PC** : ouvrir une appli, déplacer une fenêtre, régler le volume.
- **Lancer plusieurs applis d'un coup** : « quand je dis programme 1, lance Discord et Steam ».
- **Commander Discord à la voix** : couper ton micro, couper le son, raccrocher.
- **Monter un serveur Discord** : décris-le, il prépare les salons, les rôles et le règlement, puis ton bot crée tout et annonce les nouveautés.
- **Apparaître par-dessus tout** : Alt + O, une mini-sphère arrive dans un coin, répond et s'en va, même sur un jeu en fenêtré.
- **T'aider dans toutes tes applis** : sélectionne un texte, Ctrl + Maj + O, et il le corrige, le traduit, le résume ou y répond.
- **Se servir de ton navigateur** : « lance une vidéo de Squeezie », « clique sur le premier lien », « mets un like », « descends dans la page ». Il te demande avant de cliquer sur un bouton qui engage (acheter, envoyer, supprimer).
- **S'adapter à ton PC** : il te dit quels modèles tiennent dans ta carte graphique, et quand un jeu tourne, il passe sur le processeur tout seul.
- **Lancer tes jeux** Epic, Steam, Riot, Ubisoft, GOG et Rockstar : « lance Rocket League ».
- **Retrouver tes fichiers**, seulement dans les dossiers que tu choisis.
- **Coder avec toi** : il crée le fichier et l'écrit en direct sous tes yeux, il code à partir d'une image, il prépare des projets prêts à lancer (un bot Discord, par exemple), et tes sessions se gardent toutes seules. Un bouton « Tester » lance le code Python ou JavaScript à l'abri.
- **Faire apparaître presque tout** : « c'est quoi la Joconde ? », et il te la montre en t'en parlant.
- **Dessiner des plans en 3D** : maison, meubles, murs, à modifier à la souris, à partir d'une phrase ou d'une photo, puis à visiter.
- **Faire des prods** : choisis un style ou décris ce que tu veux, il compose. Change tout à la main, enregistre ta voix avec autotune, exporte en WAV ou MP3.
- **Créer un morceau entier** avec les paroles et la voix, dont du rap, directement sur ton PC si sa carte graphique suit.
- **Trouver où marcher** : « une rando facile près de Gérardmer », ou « lac des Corbeaux à La Bresse ». Carte, relief, étapes et fichier GPS.
- **Donner la météo et les trajets** : « il va pleuvoir ce week-end ? », « je suis à combien de temps de Strasbourg ? ». De vrais calculs, pas des chiffres inventés.
- **Monter tes vidéos** : « fais un montage dynamique avec une musique », et il choisit les moments, compose la musique et coupe sur le rythme. Avec une partie de Valorant, « que mes kills » cherche tes kills. Et à la main : couper, texte, sous-titres automatiques, motion design, export MP4.
- **Créer des vidéos** sur ton PC, jusqu'à 20 secondes avec le son, si ta machine est assez puissante.
- **Suivre tes habitudes avec des skills** : tape `/` pour choisir une façon de travailler, crée les tiens ou importe-les.
- **Explorer la Terre et l'espace en 3D** : « montre-moi Tokyo », puis zoome jusqu'aux rues.
- **Personnaliser des voitures 3D à la voix** : couleur, jantes, portes, néons.
- **Suivre les marchés** : « montre-moi l'or en 5 minutes », avec tes TP et SL tracés dessus et une alerte quand le prix y touche. Il ne passe aucun ordre, et ce n'est pas un conseil financier.
- **Apprendre ta voix** : quelques phrases, et il comprend mieux ta façon de parler (Réglages > Voix).
- **Chercher sur Internet**, lire tes images et tes PDF, créer et modifier des images.

## Installer
1. Télécharge le fichier `Oryon-AI.zip`, puis clic droit > **Extraire tout**.
2. Mets le dossier où tu veux, par exemple dans Documents, et ouvre **Oryon AI.exe**.
3. Windows peut afficher « Windows a protégé votre ordinateur », parce que l'appli n'est pas signée. Vérifie que le fichier vient bien d'ici, puis clique sur **Informations complémentaires** > **Exécuter quand même**.
4. Clique sur **Tout installer**. Oryon télécharge [Ollama](https://ollama.com) et un modèle adapté à ta carte graphique (4 à 8 Go en tout), sans rien te demander d'autre. Tu peux déjà jouer avec lui pendant ce temps.

Tu préfères ne rien télécharger ? Ajoute une clé gratuite [OpenRouter](https://openrouter.ai/keys) ou [Groq](https://console.groq.com/keys) : tes messages partent alors chez ce service.

Il faut Windows 10 ou 11 en 64 bits, et environ 15 Go de place pour tout installer.

## Tes données
- Tes discussions, tes réglages et ce qu'il retient restent sur ton ordinateur. Il n'y a ni compte, ni serveur Oryon, ni statistiques.
- Tes clés sont chiffrées par Windows et ne partent qu'au service concerné.
- Avec « OK Oryon » activé, le micro reste ouvert, mais l'écoute se fait sur ton PC et ce qui n'est pas pour lui est oublié aussitôt. Tu peux le couper dans Réglages > Voix.
- Oryon ne lit la page ouverte dans ton navigateur que quand tu lui demandes d'agir dessus ou de t'en parler. Avec un modèle en ligne, il te demande ton accord avant de lui envoyer son contenu.
- Dans Studio, « Depuis un lien » écoute le son de ton PC pendant quelques dizaines de secondes, seulement après ton clic. La vidéo n'est pas téléchargée.
- Avec un modèle en ligne, tes messages partent chez ce service. Les recherches web passent par DuckDuckGo.
- Les autres fonctions en ligne (musique, paroles, recherche d'artistes, import de skills, cartes, voitures 3D, graphiques et cours de bourse, recherche d'images et de personnes, bot Discord, applis connectées) contactent leur service quand tu t'en sers.
- Si tu actives les réponses du bot Discord, les questions où on le mentionne arrivent sur ton PC et passent par ton modèle. Les autres messages ne sont pas lus.
- La météo, les trajets et les randonnées envoient le lieu demandé à des services ouverts (Open-Meteo, OpenStreetMap, Waymarked Trails, IGN). La ville que tu donnes est gardée sur ton PC.
- « Mes appareils » est éteint au départ. Si tu l'actives, tes discussions et tes projets passent, chiffrés, par un gist secret de ton propre compte GitHub.
- L'appli demande à GitHub s'il y a une mise à jour, au démarrage puis toutes les 3 heures, et l'installe au redémarrage suivant.

Pour tout effacer, supprime le dossier de l'appli et `%APPDATA%\Oryon AI`.

## Un problème ?
Dans Oryon, va dans Réglages > Général > **Signaler un problème** : il prépare un rapport sans tes discussions ni tes clés. Relis-le, puis colle-le dans une [issue](https://github.com/twikssk/oryon-ai/issues) avec une capture. Une issue est visible par tout le monde. **Ne montre jamais une clé.**

## Soutenir Oryon

Oryon est gratuit. Si tu l'aimes, tu peux soutenir son développement : [faire un don](https://ko-fi.com/oryonai).

## Licence
Utilisation gratuite et personnelle. Le code n'est pas libre : voir [LICENSE.txt](LICENSE.txt). Merci aux auteurs cités dans [CREDITS.md](CREDITS.md).
