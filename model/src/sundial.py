# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Fuwan Square sundial, modelled after the campus and alumni photographs.
True north = +Y. The polar axis and hour angles are physical; the granite
inclination, scale and carving are visual estimates, not a surveyed instrument.
"""
from math import pi,sin,cos,atan2,radians,sqrt
from pathlib import Path
import json,gzip
import bpy
A=atan2(.2853,.95844)
L=radians(26.061)
B=radians(8.4)
Z=2.22
ct,st=cos(A),sin(A)
cb,sb=cos(B),sin(B)
# Clockwise hour angle from local solar noon. In the plane of the
# dial use the intersection with the hour plane through the polar rod.
def angle(hour):
    h=pi*(hour-12)/12
    sx,sy,sz=-sin(h),-sin(L)*cos(h),cos(L)*cos(h)
    p=sb*st*cos(L)+cb*sin(L)
    s=sb*(ct*sx+st*sy)+cb*sz
    x,y,z=-sx*p,s*cos(L)-sy*p,s*sin(L)-sz*p
    return atan2(-st*x+ct*y,cb*(ct*x+st*y)-sb*z)

def build(Batch,pack,collections,mats,T):
    glyph=json.loads(gzip.decompress((Path(__file__).resolve().parents[1]/'data'/'dial.gz').read_bytes()))
    X,Y=T(98,0)
    def style(key,c,m=.0,r=.63,grain=False):
        mat=bpy.data.materials.new(key)
        mat.use_nodes=True
        mats[key]=mat
        mat.diffuse_color=(*c,1)
        nt=mat.node_tree
        bs=nt.nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value=mat.diffuse_color
        bs.inputs['Metallic'].default_value=m
        bs.inputs['Roughness'].default_value=r
        if not grain:return
        new=nt.nodes.new;link=nt.links.new
        pos=new('ShaderNodeNewGeometry')
        speck=new('ShaderNodeTexNoise')
        speck.inputs['Scale'].default_value=123.
        speck.inputs['Detail'].default_value=3.2
        link(pos.outputs['Position'],speck.inputs['Vector'])
        ramp=new('ShaderNodeValToRGB')
        for stop,gain,t in zip(ramp.color_ramp.elements,[.34,1.46],[.34,.64]):
            stop.position=t;stop.color=(*[gain*v for v in c],1)
        link(speck.outputs['Fac'],ramp.inputs[0])
        link(ramp.outputs[0],bs.inputs['Base Color'])
        bump=new('ShaderNodeBump')
        bump.inputs['Distance'].default_value=.0024
        bump.inputs['Strength'].default_value=.24
        link(speck.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs[0],bs.inputs['Normal'])
        for node,pt in zip((pos,speck,ramp,bump,bs,nt.nodes['Material Output']),
                           [(-970,0),(-735,0),(-470,170),(-470,-120),(-90,180),(224,180)]):node.location=pt
    granite='Fuwan | Pearl granite';iv='Fuwan | Honed silver';base='Fuwan | Flamed granite'
    dark='Fuwan | Mortar';inc='Fuwan | Recess';edge='Fuwan | Chamfer';cast='Fuwan | Cast bronze';rim='Fuwan | Bronze edge'
    style(granite,(.405,.398,.37),grain=True)
    style(iv,(.512,.498,.464),r=.44,grain=True)
    style(base,(.287,.285,.277),grain=True)
    style(dark,(.072,.065,.061));style(inc,(.111,.09,.064));style(edge,(.574,.553,.503),r=.45,grain=True)
    style(cast,(.417,.336,.222),m=.74,r=.28);style(rim,(.764,.595,.337),m=.8,r=.23)
    b=Batch()
    def flush(name):
        nonlocal b
        obj=b.make('dial','日晷 · '+name,(X,Y,0))
        b=Batch()
        return obj
    # Local chart x points towards the approach; y points across the approach.
    def plane(x,y,z):
        v=x*cb+z*sb
        return X+ct*v-st*y,Y+st*v+ct*y,Z+cb*z-sb*x
    def flat(x,y,z):return X+ct*x-st*y,Y+st*x+ct*y,z
    def pt(r,a,z,fn):return fn(r*cos(a),r*sin(a),z)
    def ring(m,r1,r2,z1,z2,fn=flat,n=192,a=0,end=2*pi):
        k=len(b.v)
        for i in range(n+1):
            t=a+(end-a)*i/n
            b.v.extend([pt(r1,t,z1,fn),pt(r2,t,z2,fn)])
            if i:
                b.face(m,(k,k+1,k+3,k+2));k+=2
    def lid(m,r,z,fn=flat,n=144):
        k=len(b.v)
        b.v.extend(pt(r,2*pi*i/n,z,fn) for i in range(n))
        b.face(m,tuple(range(k,k+n)))
    def strip(m,a,c,d,w,h,fn=plane,s=0):
        def xy(x,v,z):return fn(x*cos(a)-v*sin(a),x*sin(a)+v*cos(a),z)
        k=len(b.v)
        b.v.extend(xy(x,j*w/2,z) for z in [s,h] for x,j in [(c,-1),(d,-1),(d,1),(c,1)])
        for f in ((0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)):
            b.face(m,tuple(k+i for i in f))
    # Two navigable steps. Recessed grout under the gauged masonry joints.
    for r,z,num in ((7.92,.56,56),(7.4,.82,48)):
        ring(base,r-.035,r-.035,z-.265,z-.061)
        ring(dark,r-.035,r-.035,z-.061,z-.031)
        ring(granite,r-.035,r,z-.044,z-.036)
        ring(iv,r,r,z-.036,z-.012)
        ring(iv,r,r-.012,z-.012,z)
        lid(dark,r-.008,z-.014,n=288)
        inside=7.375 if r>7.5 else 4.17
        for j in range(num):
            a=2*pi*j/num
            ring(granite if r>7.5 or j%4 else iv,inside,r-.011,z,z,n=8,a=a+.00068,end=a+2*pi/num-.00068)
        for off in (.072,.109):
            ring(base,r-off-.011,r-off,z+.0018,z+.0018,n=320)
    for r in [4.38,5.26,6.18,7.09]:
        ring(base,r-.008,r+.008,.822,.822,n=288)
    flush('双级踏步与弧形铺地')

    # A circular drum with a rolled cap and carved cloud scrolls.
    for m,r1,r2,z1,z2 in [(base,4.17,4.17,.777,.928),(iv,4.17,4.112,.928,.981),
      (dark,4.112,4.087,.981,1.01),(granite,4.088,4.047,1.01,1.415),
      (iv,4.047,4.19,1.415,1.49),(iv,4.19,4.19,1.49,1.64),
      (iv,4.19,4.147,1.64,1.694),(granite,4.147,4.075,1.694,1.713),
      (granite,3.625,4.075,1.713,1.713),(iv,3.583,3.625,1.672,1.713),
      (base,3.583,3.583,1.628,1.672)]:
        ring(m,r1,r2,z1,z2,n=288)
    for j in range(24):
        a=j*pi/12
        for radius,z,limit in [(3.863,1.713,False),(4.07,1.222,True)]:
            # Three-lobed, connected spiral in low relief on each curved block.
            def mark(t,q):
                u=.403*t
                v=.117*sin(t*pi)*.81+.04*cos(t*2*pi)
                if limit:
                    t0=a+u/radius
                    zz=z+v+q
                    return pt(4.088-(zz-1.01)*.041/.405+.009,t0,zz,flat)
                return pt(radius+v+q,a+u/radius,z+.009,flat)
            for i in range(20):
                t=i/10-1
                b.quad(iv,mark(t,-.014),mark(t+.10,-.014),mark(t+.10,.014),mark(t,.014))
            for sign in [-1,1]:
                for i in range(17):
                    def curl(i,q):
                        t=i*.36;r=.095-i*.0042+q
                        us=sign*(.317+r*sin(t));vs=sign*(r*cos(t)-.027)
                        if limit:return pt(4.088-(z+vs-1.01)*.041/.405+.011,a+us/radius,z+vs,flat)
                        return pt(radius+vs,a+us/radius,z+.012,flat)
                    b.quad(iv,curl(i,-.011),curl(i+1,-.011),curl(i+1,.011),curl(i,.011))
        strip(base,a,3.649,4.132,.01,1.7145,flat,1.704)
    lid(base,3.586,1.627,n=240)
    flush('花岗岩鼓座 · 双环云纹')

    # The higher edge is towards the library. A clipped pedestal below the
    # inclined disk closes the full circumference without an unsupported edge.
    for j in range(288):
        a=j*pi/144;c=(j+1)*pi/144
        q=pt(3.537,a,-.07,plane);w=pt(3.537,c,-.07,plane)
        b.quad(granite,(*q[:2],1.60),(*w[:2],1.60),w,q)
    ring(granite,3.537,3.545,-.07,-.015,plane,n=288)
    ring(iv,3.545,3.545,-.015,0,plane,n=288)
    lid(dark,3.54,-.032,plane,n=360)
    for j in range(2,18):
        ring(granite,2.718,3.545,0,0,plane,24,j*pi/10+.0011,(j+1)*pi/10-.0011)
    cut=glyph['cut']
    for pieces,key,z in [('slab',granite,0),('recess',inc,-.022)]:
        for tri in cut[pieces]:
            a,c,d=tri
            if (c[0]-a[0])*(d[1]-a[1])<(c[1]-a[1])*(d[0]-a[0]):c,d=d,c
            b.quad(key,*[plane(x,y,z) for x,y in (a,c,d)])
    for r in cut['walls']:
        for p,q in zip(r,r[1:]):
            b.quad(base,plane(*p,0),plane(*q,0),plane(*q,-.022),plane(*p,-.022))
    flush('阴刻 · 福州 1958 大学')

    # Local solar time subdivisions, quarter ticks on the inset circle and
    # two-hour branch names in bas-relief (Zi at midnight, Wu at solar noon).
    ring(granite,2.718,2.718,-.035,.068,plane,n=288)
    ring(edge,2.718,2.7,.068,.084,plane,n=288)
    lid(granite,2.701,.081,plane,n=288)
    ring(iv,2.583,2.70,.107,.107,plane,n=288)
    ring(iv,2.583,2.583,.107,.081,plane,n=288)
    ring(edge,2.7,2.7,.081,.107,plane,n=288)
    ring(dark,1.932,1.989,.083,.083,plane,n=288)
    ring(iv,1.945,1.979,.107,.107,plane,n=288)
    for r in [1.945,1.979]:ring(base,r,r,.083,.107,plane,n=288)
    for i in range(96):
        hr=i/4;a=angle(hr)
        if i%8==4:
            strip(base,a,.38,2.702,.056,.112,plane,.081)
            strip(iv,a,.385,2.696,.039,.123,plane,.108)
        elif i%4==0:
            strip(base,a,.476,1.932,.014,.086,plane,.078)
        r=1.747 if i%4==0 else 1.807 if i%2==0 else 1.862
        strip(inc,a,r,1.931,.015 if i%4 else .024,.095,plane,.081)
    flush('日影时线与刻度')
    for i,ch in enumerate('子丑寅卯辰巳午未申酉戌亥'):
        a=angle(i*2)
        def loc(p,z):
            # Read each letter from the apron, with the top facing the centre.
            x,y=p;d=2.278-.483*y;t=.483*x
            return plane(d*cos(a)-t*sin(a),d*sin(a)+t*cos(a),z)
        for rings,faces in glyph[ch]:
            pts=[q for r in rings for q in r]
            k=len(b.v);n=len(pts)
            b.v.extend(loc(p,h) for h in (.08,.126) for p in pts)
            for tri in faces:b.face(iv,tuple(k+n+q for q in tri))
            for path in rings:
                for q in range(len(path)):
                    c=k+q;d=k+(q+1)%len(path)
                    b.face(base,(c,d,d+n,c+n))
                k+=len(path)
    flush('浮雕 · 十二地支')

    # Axis passes through the centre of the calibrated surface, not the top
    # of the protective boss. Shadows come directly from the scene's sun.
    for m,r1,r2,h1,h2 in [(base,.461,.461,.078,.132),(iv,.461,.428,.132,.157),
      (edge,.206,.428,.157,.157),(cast,.206,.206,.153,.166),(rim,.19,.206,.169,.166)]:
        ring(m,r1,r2,h1,h2,plane,96)
    lid(cast,.191,.166,plane,96)
    org=plane(0,0,.081)
    def shaft(t,r,h):
        return org[0]+r*cos(h),org[1]+t*cos(L)+r*sin(h)*sin(L),org[2]+t*sin(L)-r*sin(h)*cos(L)
    def turn(m,t0,t1,r0,r1,N=64):
        k=len(b.v)
        for j in range(N):
            phi=2*pi*j/N
            b.v.extend((shaft(t0,r0,phi),shaft(t1,r1,phi)))
        for j in range(N):
            c=k+j*2;d=k+2*((j+1)%N)
            b.face(m,(c,d,d+1,c+1))
    for m,h0,h1,r0,r1 in [(cast,.033,.406,.093,.085),(rim,.406,.431,.086,.078),
         (cast,.431,2.997,.074,.068),(rim,2.997,3.029,.068,.068),
         (cast,3.029,3.103,.068,.068),(rim,3.103,3.113,.068,.061)]:
        turn(m,h0,h1,r0,r1)
    k=len(b.v)
    b.v.extend(shaft(3.113,.061,j*pi/32) for j in range(64))
    b.face(cast,tuple(range(k,k+64)))
    obj=flush('铜制晷针与石质轴座')
    obj['晷针仰角']=26.061
    obj['刻度说明']='晷针朝正北并平行地轴。按倾斜盘面计算当地真太阳时，未加北京时间修正。盘面尺寸与字样参照照片估算。'
