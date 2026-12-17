"""Shared subtropical street trees for the Qishan walk-through.

One mesh per cultivar, in metres. All blades and ribs are geometry, so leaves
cast broken shadows without alpha cutouts or texture files. Generate before
placing instances: each species draws from an independent random sequence.
"""
from math import cos, sin, pi, sqrt, tau
from random import Random

_GREEN = ('577F39','71953E','658634','64873F','4E793C',
          '427043','5D873C','739635','456E42','5E7939',
          '477A44','5A8541','869534','9A9D45','A56832')
_GOLD = pi * (3 - sqrt(5))


def _tint(hexcode, gain, sunlight):
    return ''.join('%02X' % min(255, round(int(hexcode[2*j:2*j+2],16) * gain + d))
                   for j, d in enumerate((sunlight, sunlight*.42, 0)))


EXTRA_PALETTE = {
    f'canopy_{i}_{j}': _tint(h, g, s)
    for i, h in enumerate(_GREEN)
    for j, (g, s) in enumerate(((.78,-3), (1.,0), (1.12,7), (1.24,18)))
}


def _shaders(obj, i):
    """Model the thin lamina and a ridged, vertically streaked bark surface."""
    for j, mat in enumerate(obj.data.materials):
        if j == 0 and i != 0:
            continue
        nt = mat.node_tree
        nodes, link = nt.nodes, nt.links.new
        p = nodes.get('Principled BSDF')
        out = nodes.get('Material Output')
        p.location = (0,260)
        out.location = (585,195)
        c = tuple(mat.diffuse_color)
        if j:
            p.inputs['Roughness'].default_value = .46
            p.inputs['Specular IOR Level'].default_value = .22
            thin = nodes.new('ShaderNodeBsdfTranslucent')
            thin.location = (0,-300)
            thin.inputs['Color'].default_value = (1.25*c[0],1.1*c[1],.79*c[2],1)
            mix = nodes.new('ShaderNodeMixShader')
            mix.location = (320,120)
            mix.inputs[0].default_value = .32
            link(p.outputs[0],mix.inputs[1])
            link(thin.outputs[0],mix.inputs[2])
            link(mix.outputs[0],out.inputs['Surface'])
        else:
            coords = nodes.new('ShaderNodeTexCoord')
            coords.location = (-1030,100)
            scale = nodes.new('ShaderNodeVectorMath')
            scale.operation = 'MULTIPLY'
            scale.location = (-800,100)
            scale.inputs[1].default_value = (24,24,3.6)
            link(coords.outputs['Object'],scale.inputs[0])
            tex = nodes.new('ShaderNodeTexNoise')
            tex.location = (-560,100)
            tex.inputs['Scale'].default_value = 1.
            tex.inputs['Detail'].default_value = 3.
            tex.inputs['Distortion'].default_value = .29
            link(scale.outputs[0],tex.inputs['Vector'])
            ramp = nodes.new('ShaderNodeValToRGB')
            ramp.location = (-290,280)
            lo,hi = ramp.color_ramp.elements
            lo.position,hi.position = .3,.67
            lo.color = (.038,.027,.019,1)
            hi.color = (.215,.182,.142,1)
            link(tex.outputs['Fac'],ramp.inputs[0])
            link(ramp.outputs[0],p.inputs['Base Color'])
            bump = nodes.new('ShaderNodeBump')
            bump.location = (-265,-125)
            bump.inputs['Strength'].default_value = .48
            bump.inputs['Distance'].default_value = .016
            link(tex.outputs['Fac'],bump.inputs['Height'])
            link(bump.outputs[0],p.inputs['Normal'])


def _offset(p, a, distance, dz=0):
    return p[0]+distance*cos(a), p[1]+distance*sin(a), p[2]+dz


def _lerp(p,q,t):
    return (p[0]+(q[0]-p[0])*t,
            p[1]+(q[1]-p[1])*t,
            p[2]+(q[2]-p[2])*t)


def _cross(a,b):
    return (a[1]*b[2]-a[2]*b[1],
            a[2]*b[0]-a[0]*b[2],
            a[0]*b[1]-a[1]*b[0])


def _unit(p):
    inv = 1./sqrt(p[0]*p[0]+p[1]*p[1]+p[2]*p[2])
    return (inv*p[0],inv*p[1],inv*p[2])


def _tube(batch, steps, n, material='bark', furrow=0):
    """Rotate the cross section along each branch, even for downward shoots."""
    ref = None
    for j,(p,r) in enumerate(steps):
        before,after = steps[max(0,j-1)][0],steps[min(len(steps)-1,j+1)][0]
        axis = _unit(tuple(a-b for a,b in zip(after,before)))
        if ref is None:
            ref = (1,0,0) if abs(axis[0])<.85 else (0,1,0)
        ortho = _unit(_cross(axis,ref))
        ref = _cross(ortho,axis)
        start = len(batch.v)
        for k in range(n):
            a = tau*k/n
            radius = r*(1+furrow*(cos(7*a+.13*j)+.4*sin(4*a)))
            u,v = radius*cos(a),radius*sin(a)
            batch.v.append(tuple(p[h]+u*ref[h]+v*ortho[h] for h in range(3)))
        if j:
            for k in range(n):
                q = start + (k+1)%n
                batch.face(material,(start+k-n,q-n,q,start+k))
    if n>3:
        batch.face(material,tuple(range(start,start+n)))


def _geometry(i,Batch):
    b = Batch()
    rng = Random(93721+i)
    rand = rng.uniform
    leaf = [f'canopy_{i}_{j}' for j in range(4)]
    slim = i in (3,8,9)
    broad = i in (0,4,6,11)
    phase = rand(0,tau)

    def hardwood():
        radius = 1.96 if slim else 3.52 if broad else 3.03
        height = 8.95 if slim else 8.68
        sway = .103 if slim else .235

        def trunk(z):
            return (sway*(sin(.72*z+phase)-sin(phase)),
                    sway*(cos(.62*z+phase)-cos(phase)), z)

        stem = []
        for z,r in [(-.4,.45),(.12,.375),(.37,.31),(.81,.27),(1.7,.24),
                    (2.3,.23),(2.8,.222),(3.35,.205),(4.1,.172),(4.85,.148),
                    (5.55,.121),(6.35,.09),(7.1,.071),(8,.046),(height,.024)]:
            stem.append((trunk(z), r*(.81 if slim else 1)))
        _tube(b,stem,19,furrow=.084)
        for k in range(7):
            a = phase + k*tau/7 + rand(-.26,.26)
            _tube(b, [(_offset(trunk(.62),a,.13), .132),
                      (_offset(trunk(.28),a,.27), .15),
                      (_offset(trunk(.09),a+.08,.44), .125),
                      (_offset(trunk(-.12),a+rand(-.3,.3),rand(.58,.9)), .056)],7)

        def sprig(base, direction, rising, yellow):
            # Short alternating shoots, with the youngest leaves near their tips.
            run = rand(.52,.90)*(.77 if slim else 1)
            dz = rand(-.4,.53)+rising
            mid = _offset(base,direction+rand(-.29,.29),run*.55,.54*dz+rand(.065,.175))
            end = _offset(base,direction,run,dz)
            _tube(b,[(base,.010),(mid,.006),(end,.0014)],3)
            span = (.184 if slim else .246 if broad else .229)*rand(.89,1.18)
            width = rand(.185,.244) if i not in (1,4,9) else rand(.23,.295)
            for k in range(14):
                t = (k+rand(.6,1.14))/14.2
                p = _lerp(base,mid,t*2) if t<.5 else _lerp(mid,end,t*2-1)
                c = rng.random()+yellow+.19*t
                tone = leaf[0 if c<.21 else 1 if c<.82 else 2 if c<1.14 else 3]
                a = direction+(1 if k%2 else -1)*rand(.54,1.79)*(1-.38*t)
                length = span*rand(.76,1.17)*(1-.3*t**4)
                pitch = rand(-.84,.51)+.38*dz+.27*t
                tip = _offset(p,a,cos(pitch)*length,sin(pitch)*length)
                ridge = _offset(_lerp(p,tip,.54),a+pi*.5,rand(-.05,.05)*length,.108*length)
                roll = rand(-.83,.83)
                half = width*length
                left = _offset(ridge,a+pi*.5,cos(roll)*half,half*(sin(roll)-.29))
                right = _offset(ridge,a-pi*.5,cos(roll)*half,half*(-sin(roll)-.29))
                s = len(b.v)
                # Larger exterior blades have a broader shoulder and a curled tip.
                if k%3 == 0 and length>.21:
                    def shoulder(q,t):
                        return tuple(q[j]+(tip[j]-p[j])*t-
                                     (.024*length if j==2 else 0) for j in range(3))
                    b.v.extend((p,shoulder(right,-.21),shoulder(right,.115),
                                tip,shoulder(left,.11),shoulder(left,-.205)))
                else:
                    b.v.extend((p,right,tip,left))
                spine = len(b.v)
                b.v.append(ridge)
                for v in range(s,spine):
                    b.face(tone,(v,v+1 if v+1<spine else s,spine))

        # A broken spiral of large scaffold branches, with secondary forks
        # growing towards the periphery and an apical fan above the trunk.
        for j in range(17):
            t = j/16
            angle = phase+_GOLD*j+rand(-.25,.25)
            low = 3.65 if slim else 4.42 if broad else 4.14
            target = low + (height-low)*t + rand(-.28,.28)
            z = max(2.17, target-rand(1.73,2.57))
            if j == 16:
                z = height-1.1
                target = height+.35
            spread = .74+.21*sin(pi*t)-.56*t**2.65
            if slim:
                spread = .63+.18*sin(pi*t)-.41*t**2
            if i in (5,6,11):
                spread -= .14*cos(pi*t)
            length = radius*spread*rand(.74,.92)
            origin = trunk(z)
            limb = []
            for q in range(6):
                u = q*.2
                a = angle+sin(u*6+j)*.13+rand(-.07,.07)
                p = _offset(origin,a,length*u**1.16,
                            (target-z)*u**.82+rand(-.07,.07)*sin(pi*u))
                limb.append((p,(.112-.045*t)*(1-.84*u)))
            _tube(b,limb,7)
            for h in range(7):
                u = .20+.78*h/6
                idx = int(5*u)
                start = _lerp(limb[idx][0],limb[idx+1][0],5*u-idx)
                a = angle+(1 if h%2 else -1)*rand(.49,1.45)
                if h==6:
                    a = angle+rand(-.53,.53)
                d = rand(.58,1.02)*(.65 if slim else 1) * (1.14-.28*u)
                lift = rand(.19,.94)+.18*t
                mid = _offset(start,a+rand(-.35,.35),d*.5,lift*.42)
                branch = _offset(start,a,d,lift)
                _tube(b,[(start,.036-.014*u),(mid,.019),(branch,.007)],4)
                for k in range(6):
                    theta = a+(k-2.5)*.76+rand(-.34,.34)
                    anchor = _lerp(mid,branch,1-.154*abs(k-2.5)*2)
                    sprig(anchor,theta, .34*t-.08 + (.22 if k in (2,3) else 0),
                          .19*t+rand(-.18,.08))

    def palm():
        # Slightly curved ringed trunk and old leaf bases under the crownshaft.
        def axis(z):
            return (.021*z+.123*sin(z*.52), .32*(z/8)**2, z)
        trunk = [(axis(-.4),.46),(axis(.02),.414),(axis(.42),.328)]
        for j in range(42):
            z = .54+j*.148
            r = .19+.093*(1-j/42)**3+.024*sin(z*.76)
            trunk.extend([(axis(z),r),(axis(z+.026),r+.016),(axis(z+.064),r+.009)])
        trunk.extend([(axis(6.79),.244),(axis(7.13),.267),(axis(7.52),.214),
                      (axis(7.82),.121)])
        _tube(b,trunk,14,furrow=.022)
        for j in range(39):
            z = 6.57+j*.021
            a = j*_GOLD
            _tube(b, [(axis(z),.093),(_offset(axis(z),a,.24,.112),.089),
                      (_offset(axis(z),a,rand(.25,.39),rand(.16,.3)),.044)],5)
        for j in range(29):
            k = j/28
            theta = j*_GOLD + phase + rand(-.12,.12)
            length = 3.07-2.42*k**2.6 + rand(-.16,.18)
            lift = 1.64+2.78*k
            bend = 4.12-2.48*k+rand(-.22,.23)
            curve = rand(-.25,.25)
            spread = rand(.91,1.13)
            base = axis(7.28+.53*k)
            m = leaf[0 if j<6 else 1 if j<24 else 2]

            def rib(t):
                p = _offset(base,theta,length*t,lift*t-bend*t*t)
                return _offset(p,theta+pi*.5,curve*t*t)

            points = [(rib(h/44), .053-.047*(h/44)**.72) for h in range(45)]
            _tube(b,points,3,m)
            for h in range(5,44):
                t = h/44
                for side in (-1,1):
                    span = (.11+.75*sin(pi*t)**.79)*(.99-.34*k)*spread*rand(.84,1.16)
                    reach = rand(.065,.146)
                    fall = span*rand(.51,1.19)
                    width = rand(.027,.048)*(.87+.16*k)
                    tone = leaf[max(0, min(3, int(.38+k*1.8+rand(-.53,.63))))]
                    last = None
                    for seg in range(4):
                        u = seg/3
                        p = _offset(rib(t+reach*u),theta+pi*.5,side*span*u,
                                    .061*sin(pi*u)-fall*u**2.38)
                        w = width*(1-.91*u*u)
                        s = len(b.v)
                        b.v.extend((_offset(p,theta,-w,-w*.49),p,
                                    _offset(p,theta,w,-w*.49)))
                        if last is not None:
                            for q in range(2):
                                strip = (last+q,last+q+1,s+q+1,s+q)
                                b.face(tone,strip if side>0 else strip[::-1])
                        last = s
    if i == 10:
        palm()
    else:
        hardwood()
    # Site transforms assume a ten metre prototype before instance scaling.
    factor = 10.1/max(p[2] for p in b.v)
    b.v = [(x,y,z*factor) for x,y,z in b.v]
    return b


def crown(i,Batch):
    b = _geometry(i,Batch)
    obj = b.make('trees','街树 · %02d'%i,(0,0,0),True)
    _shaders(obj,i)
    return obj
