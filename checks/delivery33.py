"""Verify both V4.0 LAN archives before running either extracted candidate."""
import json, os, re, subprocess, sys, tempfile, zipfile
from ipaddress import IPv4Address
from pathlib import Path
from queue import Queue
from threading import Thread
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import build_opener, ProxyHandler, Request

ROOT = Path(__file__).resolve().parents[1]
VERSION = '4.0.1'
LAUNCHER = '启动福大Online-V4.0.cmd'

# Load ws and the actual client decoder from each unpacked distribution.
# The phone uses the advertised LAN Host and Origin over a loopback connection.
PAIR = """
import assert from 'node:assert/strict'
import WebSocket from 'ws'
import {createDecoder} from './public/network40.mjs'

const [desktop,phone] = process.argv.slice(2)
const sockets = [], ids = new Set()
const text = '东门见'
function enter(origin, name) {
  const decode = createDecoder()
  const ws = new WebSocket(desktop.replace('http:', 'ws:') + 'play', {
    origin: new URL(origin).origin, headers: {Host: new URL(origin).host}
  })
  sockets.push(ws)
  const send = data => ws.send(JSON.stringify(data))
  return new Promise((resolve, reject) => {
    let sent = false
    ws.on('error', reject)
    ws.on('close', () => reject(Error(name + ' disconnected')))
    ws.on('open', () => send({type:'create', mode:'passport', map:'gate', name}))
    ws.on('message', raw => {
      const msg = JSON.parse(raw)
      if (msg.type === 'error') reject(Error(msg.message))
      if (msg.type === 'joined') ids.add(msg.id)
      if (msg.type !== 'state') return
      const state = decode(msg)
      if (state.players.length !== 2 || ids.size !== 2) return
      assert.deepEqual(new Set(state.players.map(p => p.id)), ids)
      if (name === '电脑' && !sent) {
        sent = true
        send({type:'chat', channel:'world', text})
      }
      if (state.messages.some(m => m.text === text)) resolve()
    })
  })
}
try {
  await Promise.all([enter(desktop, '电脑'), enter(phone, '手机')])
  const health = await (await fetch(desktop + 'health')).json()
  assert.equal(health.online, 2)
  assert.equal(health.available, 48)
} finally {
  for (const ws of sockets) ws.terminate()
}
"""


def startup(child):
    lines = Queue()

    def drain():
        for line in child.stdout:
            lines.put(line)
        lines.put(None)

    Thread(target=drain, daemon=True).start()
    log = []
    while True:
        line = lines.get(timeout=22)
        if line is None:
            raise RuntimeError('Server exited during startup\n' + ''.join(log))
        log.append(line)
        match = re.search(r'http://127\.0\.0\.1:\d+/', line)
        if match:
            return match[0]


def verify_player(directory, env):
    launcher = (directory / LAUNCHER).read_text('utf8')
    assert 'node server.mjs' in launcher, LAUNCHER
    assert 'node server.mjs --voice' in (directory / '启动语音版-V4.0.cmd').read_text('utf8')
    assert (directory / '语音使用指南.md').is_file()
    assert (directory / 'node_modules/ws/package.json').is_file()
    assert json.loads((directory / 'package.json').read_bytes())['version'] == VERSION
    # Run the launcher command without opening a browser or reserving a fixed port.
    with tempfile.TemporaryDirectory(prefix='fzu40-save-') as save:
        env = dict(env, FZU_SAVE_DIR=save, FZU_PORT='0')
        child = subprocess.Popen(['node', 'server.mjs'], cwd=directory, env=env,
                                 stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                 encoding='utf8', errors='replace')
        try:
            url = startup(child)
            client = build_opener(ProxyHandler({}))

            def get(path, **headers):
                with client.open(Request(url + path, headers=headers), timeout=10) as response:
                    return response.read()

            health = json.loads(get('health'))
            assert health['ok'] and health['version'] == VERSION, health
            assert health['capacity'] == health['available'] == 50 and health['online'] == 0, health
            assert health['build']=='voice1'
            info = json.loads(get('api/info'))
            assert info['limit'] == 50 and isinstance(info['urls'], list), info
            for link in info['urls']:
                target = urlsplit(link)
                assert target.scheme == 'http' and target.port == urlsplit(url).port, link
                assert IPv4Address(target.hostname).is_private and target.path == '/', link
            phone = info['urls'][0] if info['urls'] else url
            desktop = get('')
            assert desktop == (directory / 'public/index.html').read_bytes()
            assert b'V4.0' in desktop and b'id="touch"' in desktop
            assert get('', Host=urlsplit(phone).netloc, **{'User-Agent': 'Android Mobile'}) == desktop
            for name in ('credits.html', 'client.mjs', 'voice26.mjs', 'voice26.css', 'passport.mjs', 'network40.mjs',
                         'manifest33.mjs', 'bakes33/dorm/light.webp', 'assets/world.bin'):
                assert get(name) == (directory / 'public' / name).read_bytes(), name
            for name in ('assets/world.bin', 'assets/daylight33.bin', 'rooms30/study.bin',
                         'packs28/standard/students.glb', 'bakes33/library/uv.bin'):
                path = 'api/scene/401/' + name.rsplit('.', 1)[0]
                with client.open(url + path, timeout=15) as response:
                    assert response.headers.get_content_type() == 'application/vnd.fzu-online.resource'
                    assert response.headers['Content-Disposition'] == 'inline'
                    assert response.read() == (directory / 'public' / name).read_bytes()
            for name in ('local-data/campus.json', 'model/data/fzu.osm', 'lib/game.mjs',
                         'server.mjs', 'FILELIST.json'):
                try:
                    get(name)
                except HTTPError as err:
                    assert err.code == 404, name
                else:
                    raise AssertionError('Non-public file served: ' + name)
            subprocess.run(['node', '--input-type=module', '-', url, phone], cwd=directory,
                           env=env, input=PAIR.encode('utf8'), check=True, timeout=15)
            print('PASS HTTP, assets, 50 slots, two clients and chat',
                  '(LAN Host)' if phone != url else '(loopback only)', flush=True)
        finally:
            child.terminate()
            try:
                child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()
            child.stdout.close()


def main():
    if not __debug__:
        raise SystemExit('Run without -O')
    env = {k: v for k, v in os.environ.items()
           if not k.startswith('FZU_') and k not in ('NODE_PATH', 'NODE_OPTIONS')}
    bundles = {edition: ROOT / 'dist' / f'FZU-Online-v{VERSION}-{edition}.zip'
               for edition in ('game', 'source')}
    for path in bundles.values():
        if not path.is_file():
            raise FileNotFoundError(path)
    subprocess.run([sys.executable, '-B', 'tools/release33.py', '--verify'],
                   cwd=ROOT, env=env, check=True)
    for edition, path in bundles.items():
        print(path.name, flush=True)
        with tempfile.TemporaryDirectory(prefix='fzu40-') as tmp:
            work = Path(tmp) / '福大 测试'
            with zipfile.ZipFile(path) as archive:
                archive.extractall(work)
            verify_player(work, env)
            assert not (work / 'local-data').exists()
            if edition == 'source':
                assert (work / 'model').is_dir()
                assert len(list(work.rglob('*.blend'))) == 8
                for cmd in (['node', 'tools/build33.mjs', '--check'],
                            [sys.executable, '-B', 'model/rebuild.py'],
                            [sys.executable, '-B', 'tools/sanitize33.py', '--check']):
                    subprocess.run(cmd, cwd=work, env=env, check=True)
    print('PASS both V4.0 LAN bundles')


if __name__ == '__main__':
    main()
