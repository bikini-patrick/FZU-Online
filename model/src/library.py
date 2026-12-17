# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Qishan library. Dimensions in metres in an east-gate aligned local frame.

Plan adapted from the campus site plan and OSM way 938330356.
Heights and facade rhythms are visual estimates from the east/west photographs.
"""
from math import cos, sin, radians, pi
import bpy
from landmarks import illuminated,label


def build_library(col):
    def mat(label, rgb, rough=.65, metal=0):
        name = 'LIB | ' + label
        if (m := bpy.data.materials.get(name)):
            return m
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        p = m.node_tree.nodes.get('Principled BSDF')
        m.diffuse_color = (*rgb, 1.)
        p.inputs['Base Color'].default_value = m.diffuse_color
        p.inputs['Roughness'].default_value = rough
        p.inputs['Metallic'].default_value = metal
        return m

    shell = mat('Sandstone', (.686, .528, .429))
    pale = mat('Limestone', (.86, .725, .55))
    base = mat('Granite', (.365, .32, .275))
    dark = mat('Shadow joint', (.043, .055, .073))
    roof = mat('Silver roof', (.65, .67, .64), .48)
    steel = mat('Graphite aluminium', (.132, .17, .208), .36, .47)
    zinc = mat('Zinc', (.35, .415, .465), .33, .52)
    glass = mat('Insulated glass', (.049, .129, .196), .18, .37)
    sky = mat('Atrium light', (.135, .29, .371), .21, .35)
    dial = mat('Clock bronze', (.033, .026, .015), .29, .24)
    brass = mat('Clock pin', (.82, .43, .115), .29, .64)
    stone = mat('Paving', (.592, .546, .471))
    moss = mat('Roof garden', (.20, .31, .079))
    bronze = illuminated('raised_brass', (1.,.705,.284), .52,.5)
    lamp = illuminated('bronze_led', (1.,.765,.53), 3.,.1)
    vermilion = mat('Vermilion', (.638,.045,.015),.29,.26)
    basalt = mat('Basalt', (.01,.015,.023),.43,.19)
    aluminium = mat('Silver satin', (.55,.565,.58),.28,.62)

    # Group components by architectural assembly. A complex number is a plan
    # point or axis. Multiplication by i turns towards the inside of a facade.
    verts, faces, indices, materials = [], [], [], []

    def flush(label):
        mesh = bpy.data.meshes.new('LIB | ' + label)
        cx = sum(v[0] for v in verts) / len(verts)
        cy = sum(v[1] for v in verts) / len(verts)
        cz = sum(v[2] for v in verts) / len(verts)
        mesh.from_pydata([(x-cx,y-cy,z-cz) for x,y,z in verts], [], faces)
        for m in materials:
            mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index', indices)
        mesh.update()
        obj = bpy.data.objects.new(mesh.name, mesh)
        a = radians(16.7)
        c = complex(cx, cy) * complex(cos(a), sin(a))
        obj.location = (190.72+c.real, 110.30+c.imag, .15+cz)
        obj.rotation_euler[2] = a
        col.objects.link(obj)
        for data in (verts, faces, indices, materials):
            data.clear()

    def solid(m, bottom, top):
        start, n = len(verts), len(bottom)
        verts.extend((p.real, p.imag, z) for p, z in bottom + top)
        lo = list(range(start, start+n))
        hi = [j+n for j in lo]
        faces.extend([lo[::-1], hi])
        faces.extend((lo[i-1], lo[i], hi[i], hi[i-1]) for i in range(n))
        if m not in materials:
            materials.append(m)
        indices.extend([materials.index(m)] * (n+2))

    def slab(m, pts, z, h):
        solid(m, [(p,z) for p in pts], [(p,z+h) for p in pts])

    def box(m, pos, z, w, d, h, u=1):
        slab(m, [pos + u*complex(i*w, j*d)*.5
                 for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))], z, h)

    def script(m, text, center, out, z, size, pitch, depth):
        if m not in materials:materials.append(m)
        k=materials.index(m)
        def add(_,f):
            faces.append(f)
            indices.append(k)
        label(verts,add,m,text,center,out,z,size,pitch,depth)

    def rail(m, p, q, z, w, h, end_z=None):
        side = (q-p)*.5j*w/abs(q-p)
        b = z if end_z is None else end_z
        bot = [(p-side,z),(q-side,b),(q+side,b),(p+side,z)]
        solid(m, bot, [(v,t+h) for v,t in bot])

    def edge(p, q):
        length = abs(q-p)
        u = (q-p) / length

        def panel(m, x, y, z, width, depth, height):
            box(m, p+u*complex(x,y), z, width, depth, height, u)
        return panel, length, u

    # Reading rooms. Each facade has two bookends, a recessed curtain wall
    # and a separate open roof gallery. Heights step down towards the plaza.
    H = 4.8
    wings = [
        ('SE', 6-68j, 70+0j, 33+0j, 6-27j, 5, 8),
        ('NE', 64+12j, 0+69j, 0+36j, 37+12j, 4, 7),
        ('NW', -12+63j, -63+12j, -42+12j, -12+42j, 2, 6),
        ('SW', -71+0j, -3-66j, -3-25j, -28+0j, 5, 8),
    ]
    for name, a, b, c, d, levels, bays in wings:
        panel, L, u = edge(a,b)
        h = levels*H
        end = 10.5 if levels > 2 else 8.
        span = L-2*end
        width = span/bays
        pts = [a,b,c,d]
        slab(shell, pts, -.12, h+.12)
        slab(roof, pts, h, .24)
        for p,q in zip(pts, pts[1:]+pts[:1]):
            rail(pale,p,q,h+.22,.28,.55)
            rail(zinc,p,q,h+.77,.35,.075)
        # Panel axes follow the CCW perimeter so returns face the entrance.
        for p,q in ((d,a),(b,c)):
            # Narrow slit windows and deep window boxes on the corner returns.
            f,l,_ = edge(p,q)
            entry=name=='SE' and p==b or name=='NE' and p==d
            f(base,l/2,-.05,.025,l,.156,.56)
            for k in range(1,levels+1):
                f(dark,l/2,-.046,k*H-.063,l,.105,.083)
                f(dark,l/2,-.043,k*H+.085,l,.091,.029)
                f(aluminium,l/2,-.053,k*H-.145,l,.124,.046)
            for j in range(1,int(l/1.26)):
                f(base,l*j/int(l/1.26),-.008,.29,.018,.02,h-.34)
            # Near the east doorway the sandstone piers flank a pair of
            # full-height window slots, alternating with the bridge supports.
            if entry:
                for dist in (2.7,10.1,15.2,19.07,21.59,24.11):
                    x=dist if p==b else l-dist
                    for k in range(levels):
                        z=k*H
                        f(steel,x,-.059,z+.28,1.165,.16,4.23)
                        f(sky if k%2 else glass,x,-.15,z+.32,1.036,.087,4.12)
                        for sign in (-1,1):
                            f(aluminium,x+sign*.564,-.166,z+.275,.062,.15,4.245)
                        f(steel,x,-.203,z+3.08,1.108,.076,.068)
                        f(zinc,x,-.156,z+.27,1.235,.325,.105)
                        f(shell,x,-.146,z+4.5,1.236,.337,.074)
                f(steel,l/2,-.16,h-.195,l,.58,.455)
            else:
                for k in range(1,levels):
                    for j in range(4):
                        x=l/2+(j-1.5)*2.25
                        f(glass,x,-.09,k*H+.84,1.11,.19,2.95)
                        for sign in (-1,1):
                            f(pale,x+sign*.64,-.23,k*H+.68,.14,.62,3.25)
                        f(pale,x,-.23,k*H+.68,1.28,.65,.16)
                        f(pale,x,-.23,k*H+3.78,1.28,.65,.15)
            for k in range(levels):
                if entry:continue
                f(glass,l*.82,-.09,k*H+.32,l*.20,.19,3.85)
                f(steel,l*.82,-.19,k*H+2.9,l*.2,.14,.135)
        f,l,_ = edge(c,d)
        f(glass,l/2,-.075,.3,l-.5,.2,h-.65)
        for k in range(levels+1):
            f(pale,l/2,-.18,k*H,l,.42,.32)
        for j in range(1,20):
            f(zinc,j*l/20,-.2,.26,.12,.24,h-.25)
        flush(name+' • Reading rooms')

        panel(glass,L/2,-.14,.26,span,.32,h-.28)
        for x in (end/2,L-end/2):
            panel(shell,x,-.45,0,end,.98,h+3.47)
            panel(zinc,x,-.48,h+3.47,end+.12,1.13,.16)
            panel(steel,x,-.975,4.26,end,.1,.65)
            for k in range(1,levels+1):
                panel(base,x,-.95,k*H,end,.065,.11)
                panel(dark,x+(1 if x>L/2 else -1)*end*.28,
                      -1,(k-1)*H+.72,.73,.16,3.82)
            for j in range(1,6):
                panel(base,x+end*(j/6-.5),-.95,0,.034,.04,h+3.4)
        for k in range(levels):
            z = k*H
            panel(steel,L/2,-.41,z,span,.29,.85)
            panel(zinc,L/2,-.48,z+3.59,span,.18,.103)
            panel(zinc,L/2,-.49,z+.76,span,.175,.105)
            if k in (0,1):
                panel(shell,L/2,-.91,z,span,1.36,.73)
            if k == levels-1 or name in ('SW','NW'):
                for j in range(8):
                    panel(zinc,L/2,-.68,z+3.07+.203*j,span,.56,.078)
        for j in range(bays*5+1):
            x = end+j*width/5
            if j%5:
                panel(steel,x,-.41,.05,.108,.26,h)
            else:
                panel(shell,x,-1.02,.01,1.09,1.77,h+3.3)
                panel(pale,x,-1.92,.14,.9,.12,h+3.13)
                panel(steel,x,-.36,h+3.08,.52,6.4,.31)
                for k in range(1,levels+1):
                    panel(base,x,-1.99,k*H,.94,.06,.10)
        panel(shell,L/2,-1.1,h-.67,span,1.38,.92)
        panel(steel,L/2,-1.64,h+1.16,span,.105,.11)
        for j in range(1,3*bays):
            panel(steel,end+j*width/3,-1.64,h+.24,.067,.09,.94)
        flush(name+' • Colonnade and glazing')

        panel(steel,L/2,-.46,h+3.32,span+1,6.25,.28)
        panel(sky,L/2,-.46,h+3.6,span+.75,6.01,.065)
        for j in range(bays*4+1):
            panel(zinc,end+j*width/4,-.46,h+3.66,.103,6.12,.115)
        for j in range(1,bays):
            panel(stone,end+j*width,6,h+.24,.15,11,.036)
        if levels > 2:
            panel(roof,L/2,11,h+.23,14,5,2.17)
            panel(zinc,L/2,11,h+2.4,14.3,5.3,.18)
            for offset in (-10,10):
                panel(zinc,L/2+offset,8.7,h+.23,4.2,2.45,1.13)
                for j in (-1,1):
                    o = a+u*complex(L/2+offset+j,8.7)
                    slab(dark,[o+.81*complex(cos(t*pi/9),sin(t*pi/9))
                               for t in range(18)],h+1.36,.045)
                    for t in range(-2,3):
                        box(zinc,o+t*.24*u,h+1.403,.054,1.25,.05,u)
        flush(name+' • Service roof and brise soleil')

    # The four corner cuts lead to the same raised court.
    core = [-42+0j,-27+0j,-3-25j,-3-47j,6-47j,6-27j,33+0j,
            41+0j,41+12j,37+12j,36j,46j,-12+46j,-12+42j,-42+12j]
    slab(stone,core,-.1,H+.1)
    # The leaf-shaped reading room lies under the low northwest terrace.
    axis = (.5**.5)*(1+1j)
    leaf = -17+22j
    ring = [leaf + axis*complex(19*cos(t*pi/32), 10*sin(t*pi/32))
            for t in range(64)]
    slab(glass,ring,H,6.15)
    slab(sky,ring,H+6.15,.15)
    for j,p in enumerate(ring):
        rail(zinc,p,ring[j-1],11.1,.29,.25)
        if 0<j<32 and j%2==0:
            rail(zinc,p,ring[-j],11.1,.092,.12)
    for x in (-18,-11,11,18):
        box(pale,x+5j,H,5,2.65,.6)
        box(moss,x+5j,H+.6,4.68,2.4,.21)
    flush('Court • Elliptical skylight')

    canopy = [-38+2j,-28-8j,0-34j,37+2j]
    slab(steel,canopy,25.5,.41)
    slab(roof,canopy,25.91,.25)
    for p,q in zip(canopy,canopy[1:]+canopy[:1]):
        rail(zinc,p,q,26.15,.24,.17)
    for x in range(-34,35,2):
        rail(roof,x+1.98j,x-1j*(33-abs(x)*.94),26.155,.061,.065)
    for x in range(-32,33,8):
        p=x+0j
        box(zinc,p,H,.52,.52,20.72)
        for v in (-3.8,3.8,-3.8j):
            rail(zinc,p,p+v,21.5,.21,.28,25.42)
    for p,q in [(-28, -2-26j),(-2-26j,32)]:
        rail(glass,p,q,H,.28,19)
        for j in range(19):
            box(zinc,p+(q-p)*j/18,H,.13,.13,19.)
        for j in range(1,5):
            rail(zinc,p,q,H*j,.38,.18)
    flush('Court • Triangular canopy and dendriform columns')

    # Glazed doors, thin steel-section portal and fins behind the eastern stairs.
    for j in range(9):
        y=6+(j-4)*1.28
        box(glass,13.95+1j*y,H, .18,1.253,4.68)
        box(steel,14.066+1j*(y-.64),H,.22,.076,4.79)
        box(aluminium,14.17+1j*(y+.452),H+.62,.089,.045,1.51)
        box(zinc,14.133+1j*y,H+3.25,.16,1.28,.116)
    box(steel,14+6j,H+4.68,5.1,12.25,.248)
    for j in (-1,1):
        box(dark,15.76+1j*(6+j*5.83),H,.26,.25,4.68)
    for j in range(23):
        x=2+j*1.65
        box(zinc,x+6j,25.09,.148,11.56,.32)
    box(roof,20+6j,25.4,39,12.44,.47)
    for j in (-1,1):
        box(steel,20+1j*(6+j*5.8),24.84,40,.22,.98)
        for k in range(5):
            box(zinc,3+k*8.15+1j*(6+j*5.75),H,.37,.37,20.08)
    # Vermilion arch glimpsed between the two gallery wings.
    for j in range(32):
        a=j*pi/32
        t=(j+1)*pi/32
        rail(vermilion,23.96+1j*(6+4.14*cos(a)),23.96+1j*(6+4.14*cos(t)),
             H+2.24*sin(a),.57,.37,H+2.24*sin(t))
    flush('East • Glazed entrance, atrium roof and sculpture')

    for name,landing,u,w in [('East',41+6j,1,11.9),
                              ('West',-42+6j,-1,11.9),
                              ('South',1.5-47j,-1j,8.9),
                              ('North',-5.8+46j,1j,11.4)]:
        # Two flights with a level landing, at 160 mm rise per tread.
        wide = w*(.792 if name=='East' else .717)
        for k in range(30):
            r = k*.4+(1.86 if k>=15 else 0)
            t = 2.26 if k==14 else .4
            box(stone,landing+u*(r+t/2),-.12,t,wide,H-.16*k+.12,u)
            box(pale,landing+u*(r+t-.031),H-.16*k-.048,.079,wide,.055,u)
            for stripe in (.083,.121):
                box(base,landing+u*(r+t-stripe),H-.16*k,.019,wide-.062,.011,u)
            if name=='East':
                for j in range(-3,4):
                    box(base,landing+u*complex(r+t/2,j*1.33+(.4 if k%2 else 0)),
                        H-.16*k-.014,t-.13,.013,.018,u)
        for sign in (-1,1):
            p = landing+sign*1j*u*(wide*.5+.12)
            for r,s,z,bz in [(0,6,H,2.4),(6,7.86,2.4,2.4),(7.86,13.86,2.4,0)]:
                rail(pale,p+u*r,p+u*s,z-.35,.33,.57,bz-.35)
                rail(steel,p+u*r,p+u*s,z+.98,.092,.096,bz+.98)
                rail(aluminium,p+u*r,p+u*s,z+1.064,.094,.033,bz+1.064)
                if name=='East':
                    for i in range(3):
                        rail(zinc,p+u*r,p+u*s,z+.44+i*.186,.043,.038,bz+.44+i*.186)
                for j in range(5):
                    box(zinc,p+u*(r+(s-r)*j/5),z+(bz-z)*j/5,.07,.07,1.,u)
        box(steel,landing+u*5.6,9.25,4,w+.7,.46,u)
        box(glass,landing+u*5.6,9.71,3.81,w+.6,3.17,u)
        box(zinc,landing+u*5.6,12.88,4,w+.6,.21,u)
        for j in range(-3,4):
            box(steel,landing+u*(7.53+1j*j*w/7),9.7,.16,.115,3.2,u)
        flush(name+' • Stair and enclosed link')
        if name=='East':
            # Warm lettering and downlights on the footbridge over the public stair.
            box(basalt,48.88+6j,9.26,.42,12.46,1.93)
            box(steel,48.80+6j,11.18,.67,12.67,.105)
            box(steel,48.80+6j,9.15,.67,12.67,.116)
            for z in (9.37,11.06):
                box(bronze,49.098+6j,z,.031,12.19,.022)
            for j in (-1,1):
                box(bronze,49.098+1j*(6+j*6.085),9.37,.031,.025,1.70)
            script(bronze,'福州大学图书馆',49.096+6j,1,10.24,1.18,1.581,.088)
            for j in range(-12,13):
                y=6+j*.479
                box(dark,47.04+1j*y,9.14,3.37,.128,.114)
                box(lamp,47.15+1j*y,9.11,3.14,.068,.034)
            for sign in (-1,1):
                box(base,57.61+1j*(6+sign*5.51),.084,5.29,1.12,.32)
                box(moss,57.61+1j*(6+sign*5.51),.4,5.21,.99,.287)
                for j in range(4):
                    q=56.6+j*1.52+1j*(6+sign*4.68)
                    box(steel,q,.043,.136,.15,.756)
                    box(lamp,q,.798,.137,.151,.094)
                    box(steel,q,.889,.144,.158,.027)
            flush('East • 福州大学图书馆 · 立体铜字与灯带')

    # Clock hands, indices and centre pin stand proud of the sandstone.
    tower = -17+51j
    radius = 4.88
    box(shell,tower,-.15,9.76,9.76,39.95,axis)
    box(steel,tower,39.8,10.09,10.09,.24,axis)
    box(roof,tower,40.04,9.93,9.93,.12,axis)
    box(zinc,tower+axis*(4+4j),40.13,.101,.101,6.19,axis)
    for side in range(4):
        u = axis*1j**side
        p = tower-1j*u*radius
        for j in range(1,40):
            box(base,p-.004j*u,j,9.76,.014,.023,u)
        for j in range(-3,4):
            box(base,p+u*(j*1.22-.004j),0,.022,.014,39.8,u)
        for j in range(1,7):
            box(base,p-.021j*u,j*H,9.76,.065,.137,u)
            x = 2.68 if side%2 else -2.68
            box(dark,p+u*(x-.054j),j*H-3.87,1.21,.13,3.17,u)
            box(steel,p+u*(x-.123j),j*H-2,1.22,.088,.11,u)
        if side in (1,2):
            q = p+u*((-1 if side==1 else 1)*3.79-.083j)
            box(glass,q,25.1,2.16,.18,6.4,u)
            for j in range(5):
                box(zinc,q-.106j*u,25.1+j*1.57,2.19,.09,.11,u)
    flush('North tower • Shaft')

    for side in range(4):
        u = axis*1j**side
        p = tower-1j*u*radius

        def hand(m, angle, near, far, width, offset):
            v = complex(sin(angle),cos(angle))
            shape = [v*complex(y,x) for y,x in
                     ((near,width/2),(near,-width/2),(far,-width/2),(far,width/2))]
            # The local face coordinates are (tangent, up) with normal -iu.
            solid(m,*[[(p+u*(vtx.real-1j*t),35.75+vtx.imag) for vtx in shape]
                      for t in (offset,offset+.095)])

        for j in range(60):
            major = j%5==0
            hand(dial,j*pi/30,1.79 if major else 2.27,2.47,
                 .265 if major else .068,.044)
        hand(dial,-55*pi/180,-.38,1.44,.185,.153)
        hand(dial,pi/3,-.51,2.005,.139,.255)
        hand(brass,0,-.136,.136,.272,.356)
        flush('Clock • Face '+str(side+1))
