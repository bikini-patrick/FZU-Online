"""Pin optional lettering inputs. A font on the machine is not proof of redistribution rights."""
import hashlib
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

def font33(key):
    known = json.loads((ROOT/'licenses/fonts/sources.json').read_text('utf8'))[key]
    source = os.getenv('FZU_FONT_' + key.upper())
    path = Path(source).expanduser() if source else ROOT/'tools/local33/work/fonts'/known['name']
    if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != known['sha256']:
        raise ValueError('Need the pinned OFL source in FZU_FONT_' + key.upper() + ' from ' + known['url'])
    return str(path)
