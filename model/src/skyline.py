# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Distant scenic silhouettes for close-up shots. Excluded from the map and web mesh."""
import bpy
from math import sin,cos,pi
def ranges(Batch,mats,collections):
    c=bpy.data.collections.new('17  /  仅透视背景 · 远山示意')
    collections['distant']=c
    bpy.context.scene.collection.children.link(c)
    for i,(dist,amp,colour) in enumerate([(1760,217,(.139,.248,.251,1)),(2390,353,(.267,.41,.474,1)),(3300,589,(.427,.579,.712,1))]):
        b=Batch()
        label='远山'+str(i+1)
        m=bpy.data.materials.new(label);m.use_nodes=True
        p=m.node_tree.nodes.get('Principled BSDF')
        p.inputs['Base Color'].default_value=(.02,.038,.04,1)
        p.inputs['Emission Color'].default_value=colour;p.inputs['Emission Strength'].default_value=1.
        mats[label]=m
        for j in range(471):
            a=1.4+3.71*j/470;t=a*2+i*33.3
            height=amp*(.53+.19*sin(6*t)+.13*sin(10*t)+.114*sin(16.6*t)+.041*sin(60*t)+.017*sin(117*t))
            b.v.extend([(-498+dist*cos(a),-680+dist*sin(a),z) for z in (-35,height)])
            if j:b.face(label,(2*j-2,2*j,2*j+1,2*j-1))
        o=b.make('distant',label);o.visible_shadow=False;o.visible_diffuse=False
    c.hide_render=True;c.hide_viewport=True
