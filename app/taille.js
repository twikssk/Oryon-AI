// La place donnée au modèle pour lire et écrire. Une page entière de code, son ancienne version et la réflexion ne tiennent pas dans 16 000 jetons :
// Ollama coupait alors le début de la discussion sans le dire. Qwen4 est fait pour les longs textes, les autres gardent la taille d'avant.
// Toujours la même taille pour un modèle : sinon Ollama le recharge à chaque fois.
const base = (model) => (/(^|\/)qwen4/.test(model || '') ? 40960 : 16384);
let learned = null; // repartition.js : un peu moins de place quand ça suffit pour que tout tienne dans la carte graphique
module.exports = (model) => learned?.(model) || base(model);
Object.assign(module.exports, { base, learn: (f) => { learned = f; } });
