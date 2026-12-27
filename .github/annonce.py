# Annonce une nouvelle version d'Oryon sur Discord. Lancé par GitHub (annonce.yml). Le lien du webhook vient des secrets du dépôt et n'est jamais affiché.
import json, os, re, subprocess, sys, urllib.error, urllib.request, uuid
from pathlib import Path

SITE = 'https://github.com/twikssk/oryon-ai'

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
    # « Titre | explication » : une grande nouveauté. Sans barre : une ligne dans « Et aussi »
    items = [[p.strip() for p in x.split('|', 1)] for v in seen for x in notes[v]]
    big, small = [x for x in items if len(x) == 2][:6], [x[0] for x in items if len(x) == 1][:6]
    fields = [{'name': t[:250], 'value': d[:1000]} for t, d in big]
    if small:
        fields.append({'name': '✨ Et aussi', 'value': '\n'.join('• ' + x for x in small)[:1000]})
    fields.append({'name': '⬇️ Pour l’avoir', 'value': f'**Déjà installé ?** Réglages > Mises à jour > Vérifier maintenant, puis redémarre.\n**Pas encore ?** [Télécharge Oryon gratuitement]({SITE}/releases/latest)'})
    short = re.sub(r'\.0$', '', new)
    embed = {'title': ('Essai : ' if test else '') + f'Oryon {short} est là !', 'url': f'{SITE}/releases/latest', 'color': 0x4DB8FF, 'fields': fields}
    if big:
        embed['description'] = 'Voilà ce qui arrive dans cette version.'
    # la bannière, au-dessus du texte
    pic, files, top = Path(__file__).with_name('banniere.png'), [], []
    if pic.exists():
        top = [{'color': 0x4DB8FF, 'image': {'url': 'attachment://banniere.png'}}]; files.append(pic.read_bytes())
    body = json.dumps({'username': 'Oryon', 'allowed_mentions': {'parse': []}, 'embeds': top + [embed]}, ensure_ascii=False).encode()
    edge = uuid.uuid4().hex.encode()
    data = b'--' + edge + b'\r\nContent-Disposition: form-data; name="payload_json"\r\nContent-Type: application/json\r\n\r\n' + body + b'\r\n'
    for f in files:
        data += b'--' + edge + b'\r\nContent-Disposition: form-data; name="files[0]"; filename="banniere.png"\r\nContent-Type: image/png\r\n\r\n' + f + b'\r\n'
    data += b'--' + edge + b'--\r\n'
    req = urllib.request.Request(hook, data, {'Content-Type': 'multipart/form-data; boundary=' + edge.decode(), 'User-Agent': 'OryonAnnonce (https://github.com/twikssk/oryon-ai, 1.0)'})
    try:
        urllib.request.urlopen(req, timeout=20).close()
    except urllib.error.HTTPError as e:
        print(f'::error::Discord a refusé l’annonce ({e.code}). Le webhook existe-t-il encore ?'); return 1
    except urllib.error.URLError:
        print('::error::Discord ne répond pas.'); return 1
    print(f'Annonce envoyée : Oryon {new}.'); return 0

sys.exit(main())
