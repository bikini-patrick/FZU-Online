# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
import os,bpy
def enable():
    if os.environ.get('FZU_DEVICE','CPU')=='CPU':
        sc=bpy.context.scene
        sc.render.engine='CYCLES'
        sc.cycles.device='CPU'
        print("Manual CPU override",flush=True)
        return
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX'
    pref.refresh_devices()
    for d in pref.devices:d.use=(d.type=='OPTIX' and 'RTX 4090' in d.name)
    active=[(d.name,d.type) for d in pref.devices if d.use]
    assert len(active)==1,active
    print('Render device',active,flush=True)
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.cycles.device='GPU'
