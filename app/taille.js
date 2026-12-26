// La place donnée au modèle pour lire et écrire. Une page entière de code, son ancienne version et la réflexion ne tiennent pas dans 16 000 jetons :
// Ollama coupait alors le début de la discussion sans le dire. Qwen4 est fait pour les longs textes, les autres gardent la taille d'avant.
// Toujours la même taille pour un modèle : sinon Ollama le recharge à chaque fois.
module.exports = (model) => (/(^|\/)qwen4/.test(model || '') ? 40960 : 16384);
