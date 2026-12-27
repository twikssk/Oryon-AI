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
    big, small = [x for x in items if len(x) == 2][:8], [x[0] for x in items if len(x) == 1][:6]
    fields = [{'name': t[:250], 'value': d[:1000]} for t, d in big]
    if small:
        fields.append({'name': '✨ Et aussi', 'value': '\n'.join('• ' + x for x in small)[:1000]})
    fields.append({'name': '⬇️ Pour l’avoir', 'value': f'**Déjà installé ?** Réglages > Mises à jour > Vérifier maintenant, puis redémarre.\n**Pas encore ?** [Télécharge Oryon gratuitement]({SITE}/releases/latest)'})
    short = re.sub(r'\.0$', '', new)
    title, intro = ('Essai : ' if test else '') + f'Oryon {short} est là !', 'Voilà ce qui arrive dans cette version.' if big else ''
    pic = Path(__file__).with_name('banniere.png')
    pic = pic.read_bytes() if pic.exists() else None
    far = f'https://raw.githubusercontent.com/twikssk/oryon-ai/{os.environ.get("GITHUB_SHA", "main")}/.github/banniere.png'

    def block(image):  # un seul bloc, bannière collée en haut
        text = lambda t: {'type': 10, 'content': t}
        inside = [{'type': 12, 'items': [{'media': {'url': image}, 'description': f'Oryon {short}'}]}] if image else []
        inside.append(text(f'## {title}' + (f'\n{intro}' if intro else '')))
        if fields[:-1]:
            inside.append(text('\n\n'.join(f'**{f["name"]}**\n{f["value"]}' for f in fields[:-1])[:3300]))
        inside += [{'type': 14}, text(f'**{fields[-1]["name"]}**\nRéglages > Mises à jour > Vérifier maintenant, puis redémarre.'),
                   {'type': 1, 'components': [{'type': 2, 'style': 5, 'label': 'Télécharger Oryon', 'url': f'{SITE}/releases/latest'}]}]
        return {'flags': 32768, 'components': [{'type': 17, 'accent_color': 0x4DB8FF, 'components': inside}]}

    plain = {'embeds': [{'title': title, 'url': f'{SITE}/releases/latest', 'color': 0x4DB8FF, 'description': intro, 'fields': fields, **({'image': {'url': 'attachment://banniere.png'}} if pic else {})}]}
    # le plus beau d'abord ; si Discord refuse la mise en page (400, rien n'est posté), la suivante
    tries = [(block('attachment://banniere.png' if pic else None), pic), (block(far), None), (plain, pic)]
    edit = os.environ.get('MESSAGE', '')
    edit = edit if re.fullmatch(r'\d{15,22}', edit) else ''
    for n, (body, file) in enumerate(tries, 1):
        try:
            mid = send(hook, body, file, edit)
        except urllib.error.HTTPError as e:
            why = e.read(600).decode('utf8', 'replace')
            print(f'Mise en page {n} refusée ({e.code}) : {why[:400]}')
            if e.code == 400 and n < len(tries):
                continue
            print(f'::error::Discord a refusé l’annonce ({e.code}). Le webhook existe-t-il encore ?'); return 1
        except urllib.error.URLError:
            print('::error::Discord ne répond pas.'); return 1
        print(f'Annonce {"corrigée" if edit else "envoyée"} : Oryon {new}, mise en page {n}, message {mid}.'); return 0

def send(hook, body, file, edit):
    body = {**body, 'allowed_mentions': {'parse': []}, **({} if edit else {'username': 'Oryon'})}
    if file:
        body['attachments'] = [{'id': 0, 'filename': 'banniere.png'}]
    edge = uuid.uuid4().hex.encode()
    data = b'--' + edge + b'\r\nContent-Disposition: form-data; name="payload_json"\r\nContent-Type: application/json\r\n\r\n' + json.dumps(body, ensure_ascii=False).encode() + b'\r\n'
    if file:
        data += b'--' + edge + b'\r\nContent-Disposition: form-data; name="files[0]"; filename="banniere.png"\r\nContent-Type: image/png\r\n\r\n' + file + b'\r\n'
    data += b'--' + edge + b'--\r\n'
    url = hook + (f'/messages/{edit}' if edit else '') + '?with_components=true' + ('' if edit else '&wait=true')
    req = urllib.request.Request(url, data, {'Content-Type': 'multipart/form-data; boundary=' + edge.decode(), 'User-Agent': 'OryonAnnonce (https://github.com/twikssk/oryon-ai, 1.0)'}, method='PATCH' if edit else 'POST')
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read() or b'{}').get('id', '?')

sys.exit(main())
