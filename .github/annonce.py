# Annonce une nouvelle version d'Oryon sur Discord. Lancé par GitHub (annonce.yml). Le lien du webhook vient des secrets du dépôt et n'est jamais affiché.
import json, os, re, subprocess, sys, urllib.error, urllib.request

def show(rev, name):
    r = subprocess.run(['git', 'show', f'{rev}:{name}'], capture_output=True, text=True)
    return json.loads(r.stdout) if r.returncode == 0 else {}

def key(v):
    return tuple(int(x) for x in v.split('.'))

def main():
    hook = os.environ.get('DISCORD_WEBHOOK', '').strip()
    if not hook:
        print('::notice::Pas de secret DISCORD_WEBHOOK : aucune annonce.'); return 0
    if not re.fullmatch(r'https://(?:\w+\.)?discord(?:app)?\.com/api/webhooks/\d+/[\w-]+', hook) and not os.environ.get('ESSAI_LOCAL'):
        print('::error::Le secret DISCORD_WEBHOOK n’est pas un lien de webhook Discord.'); return 1
    test, before = os.environ.get('ESSAI') == 'oui', os.environ.get('AVANT', '')
    new = show('HEAD', 'app/version.json')['version']
    old = show(before, 'app/version.json').get('version') if re.fullmatch(r'[0-9a-f]{40}', before) and set(before) != {'0'} else None
    if not test and old and key(new) <= key(old):
        print('Même version : rien à annoncer.'); return 0
    notes = show('HEAD', 'app/nouveautes.json')
    seen = [v for v in sorted(notes, key=key, reverse=True) if key(v) <= key(new) and (key(v) > key(old) if old and not test else True)]
    lines = [f'• {x}' for v in seen for x in notes[v]][:15]
    text = '\n'.join(lines) + ('\n\n' if lines else '') + 'Pour l’avoir : Réglages > Mises à jour > Vérifier maintenant.'
    body = {'username': 'Oryon', 'allowed_mentions': {'parse': []}, 'embeds': [{'title': ('Essai : ' if test else '') + f'Oryon {new} est disponible', 'url': 'https://github.com/twikssk/oryon-ai', 'description': text[:4000], 'color': 0x5B7CFA}]}
    req = urllib.request.Request(hook, json.dumps(body).encode(), {'Content-Type': 'application/json', 'User-Agent': 'OryonAnnonce (https://github.com/twikssk/oryon-ai, 1.0)'})
    try:
        urllib.request.urlopen(req, timeout=20).close()
    except urllib.error.HTTPError as e:
        print(f'::error::Discord a refusé l’annonce ({e.code}). Le webhook existe-t-il encore ?'); return 1
    except urllib.error.URLError:
        print('::error::Discord ne répond pas.'); return 1
    print(f'Annonce envoyée : Oryon {new}.'); return 0

sys.exit(main())
