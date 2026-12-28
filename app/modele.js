// Le modèle maison proposé à tout le monde. nom : son adresse sur ollama.com (« pseudo/oryon1.5 »), vide tant qu'il n'est pas publié : l'installation prend alors Qwen 3.5.
// court : le nom qu'il porte une fois installé. octets : la taille à télécharger.
const MODELE = { nom: '', court: 'oryon1.5', octets: 5.6e9 };
if (typeof module !== 'undefined') module.exports = MODELE;
