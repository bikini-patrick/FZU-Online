"""Synthetic offline regression. Never writes approval records or edits project assets."""
from pathlib import Path
from unittest.mock import patch
import copy,sys,unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from rights33.audit import with_scope_digests,approved

class Scope(unittest.TestCase):
    def test_changes_require_review(self):
        def row(path,groups,sha='x'):
            return dict(path=path,scope=groups,sha256=sha,player=False)
        rows=[row('model/data/quads.gz',['campus-data','outlines']),
              row('public/face28.mjs',['code']),row('licenses/project/TERMS.md',['records']),
              row('licenses/decisions/campus-data.md',['records']),row('docs/rights.json',['records'])]
        def build(items,edition='review'):
            return with_scope_digests(items,edition)
        key='campus-data'
        original=build(rows)
        expected=original['scope_sha256']
        record=dict(status='cleared',evidence=['licenses/decisions/campus-data.md'],
                    approval_sha256='fixture',approval_scope_sha256=expected[key])
        with patch.object(Path,'is_file',return_value=True),patch('rights33.audit.digest',return_value='fixture'):
            self.assertTrue(approved(record,key,original))
            self.assertFalse(approved({**record,'status':'pending'},key,original))
            self.assertFalse(approved({**record,'approval_sha256':'other'},key,original))
            self.assertFalse(approved(record,key,build(rows,'original')))
            for items in (rows[1:],rows+[row('more.osm',[key])]):
                self.assertFalse(approved(record,key,build(items)))
            for field,value in [('path','renamed.gz'),('sha256','changed'),('player',True)]:
                copy_rows=copy.deepcopy(rows)
                copy_rows[0][field]=value
                current=build(copy_rows)
                self.assertFalse(approved(record,key,current))
                self.assertNotEqual(current['scope_sha256']['records'],expected['records'])
                self.assertEqual(current['scope_sha256']['code'],expected['code'])
            for i in [2,3,4]:
                changed=copy.deepcopy(rows)
                changed[i]['sha256']='new'
                self.assertEqual(approved(record,key,build(changed)),i!=2)

if __name__=='__main__':unittest.main()
