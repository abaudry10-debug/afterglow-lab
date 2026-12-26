# Les matières du T-Rex. mouille : 0 sec, 1 trempé ; boue : jusqu'où la boue monte sur les pattes.
from noeuds import *
def peau(nom='peau', mouille=0., boue=0., detail=1.):
    m = Mat(nom); p = m.attr('rest', True); X, Y, Z = m.xyz(p); u, dors, mo = m.attr('u'), m.attr('dors'), m.attr('mouth'); tete = m.attr('tete'); patte = m.attr('patte')
    # les écailles : de grosses plaques irrégulières, avec des petites entre elles
    q = m.vm('ADD', p, m.vm('SCALE', m.noise(p, 9., 3, col=True), sc=.030)); big = m.ss(.38, .62, m.noise(p, 1.7, 3) + dors * .10 + patte * .22 - tete * .10); s1, s2 = 34., 74.
    e1, e2 = m.voro(q, s1, 'DISTANCE_TO_EDGE'), m.voro(q, s2, 'DISTANCE_TO_EDGE'); c1, c2 = m.voro(q, s1, out='Color'), m.voro(q, s2, out='Color'); d1, d2 = m.ss(0., .22, e1), m.ss(0., .24, e2); ec = d1 * big + d2 * (1 - big); r1, r2 = m.xyz(c1)[0], m.xyz(c2)[0]; al = r1 * big + r2 * (1 - big)
    # les rides : des creux étirés autour du corps
    w = m.vm('MULTIPLY', p, (1.9, .75, .75)); w = m.vm('ADD', w, m.vm('SCALE', m.noise(p, 2.3, 3, col=True), sc=.35)); r = m.abs(m.noise(w, 6.5, 4, .55) - .5) * 2.; rides = m.ss(0., .16, r); rr = m.abs(m.noise(w, 17., 3, .55) - .5) * 2.; rid2 = m.ss(0., .2, rr)
    # la couleur : dos sombre, flancs olive, ventre clair, rayures, sourcils rouille
    n = m.noise(p, 1.3, 5, .6); n2 = m.noise(p, 5.5, 5, .62); dd = dors + (n - .5) * .7
    c = m.ramp(dd * .5 + .5, [(0., (.40, .335, .215)), (.26, (.33, .275, .165)), (.44, (.165, .185, .078)), (.70, (.086, .124, .046)), (1., (.044, .066, .028))])
    st = m.sin(u * 7.2 + (m.noise(p, 1.1, 3) - .5) * 9. + dors * 1.1); st = m.ss(.25, .75, st + (n2 - .5) * 1.1) * m.ss(-.25, .25, dd) * (1 - tete * .75); c = m.mix(st * .82, c, (.030, .030, .017)); c = m.mix(m.ss(.55, .75, n2) * .35, c, (.21, .175, .085))
    ro = m.attr('rouille'); c = m.mix(m.sat(ro * 1.25 - .15 + (n2 - .5) * .8) * .85, c, (.33, .070, .018)); c = m.mix(m.ss(.0, 1., al) * .30, m.mix(.30, c, (0, 0, 0)), c); c = m.mix(m.sat((1 - ec) * .60 * detail), c, m.mix(.72, c, (.018, .015, .010))); c = m.mix(m.sat((1 - rides) * .45), c, m.mix(.65, c, (.02, .016, .010)))
    c = m.mix(m.sat(m.attr('cerne') * 1.2 - n2 * .3) * .85, c, (.020, .016, .010)); ch = m.ss(.02, .30, m.abs(m.noise(p, 2.1, 3) - .5)); c = m.mix(tete * (1 - ch) * .35, c, (.055, .050, .026))
    c = m.mix(m.ss(.62, .9, m.noise(p, 3.1, 4, .7)) * .30 * (1 - mouille), c, (.30, .25, .17))                                # poussière
    if boue: h = m.ss(boue + .55, boue - .45, Z + (m.noise(p, 4., 5, .65) - .5) * 1.5); c = m.mix(h * .88, c, m.mix(m.noise(p, 11., 4), (.050, .032, .018), (.105, .070, .040))); ec = ec * (1 - h * .75) + h * .75 * m.noise(p, 26., 4)
    ic = m.mix(m.ss(.45, .7, m.noise(p, 7., 4)) * .55, (.34, .070, .060), (.12, .028, .034)); go = m.attr('gorge'); ic = m.mix(go, ic, (.012, .002, .002)); c2_ = m.mix(mo, c, ic)
    h = ec * .55 * detail + rides * 1.05 + rid2 * .28 + n2 * .35 + m.noise(p, 210., 2) * .10 * detail; h = h * (1 - mo) + mo * (m.noise(p, 22., 5) * .8); nor = m.bump(h, .013, .95)
    ru = .62 - .16 * al + (1 - ec) * .16
    if mouille:
        fil = m.ss(.35, .62, m.noise(m.vm('MULTIPLY', p, (3.2, 3.2, .55)), 4., 4, .6)); mw = m.sat(.55 + .75 * fil) * mouille; c2_ = m.mix(mw * .48, c2_, m.mix(1., c2_, c2_, 'MULTIPLY')); c2_ = m.mix(mw * .30, c2_, (0, 0, 0)); ru = ru * (1 - .55 * mw)
        return m.sortie(m.pbr(Base_Color=c2_, Roughness=ru * (1 - mo) + mo * .22, Normal=nor, Specular_IOR_Level=.5, Coat_Weight=mw * .85, Coat_Roughness=.10, Coat_IOR=1.33, Coat_Normal=m.bump(h, .006, .75)))
    return m.sortie(m.pbr(Base_Color=c2_, Roughness=ru * (1 - mo) + mo * .24, Normal=nor, Specular_IOR_Level=.42 + mo * .3))
def dents():
    m = Mat('dents'); a = m.attr('a'); p = m.attr('rest', True); st = m.noise(m.vm('MULTIPLY', p, (1, 1, .3)), 60., 3); c = m.ramp(a, [(0., (.20, .115, .050)), (.22, (.42, .31, .17)), (.55, (.66, .57, .40)), (1., (.74, .68, .54))]); c = m.mix(m.ss(.5, .75, st) * .45, c, (.24, .15, .07)); return m.sortie(m.pbr(Base_Color=c, Roughness=.24, Specular_IOR_Level=.6, Coat_Weight=.5, Coat_Roughness=.08, Normal=m.bump(st, .002, .4)))
def griffes(): m = Mat('griffes'); p = m.attr('rest', True); n = m.noise(m.vm('MULTIPLY', p, (1, 1, 1)), 45., 5, .7); return m.sortie(m.pbr(Base_Color=m.mix(n, (.018, .014, .011), (.095, .075, .055)), Roughness=.34 + n * .25, Normal=m.bump(n, .004, .6)))
def oeil():
    m = Mat('oeil'); a = m.attr('a'); p = m.attr('rest', True); f = m.noise(p, 130., 3); iris = m.ramp(a + (f - .5) * .05, [(0., (.55, .17, .010)), (.36, (.72, .27, .015)), (.60, (.55, .15, .008)), (.74, (.05, .02, .01)), (.80, (.035, .022, .016)), (1., (.05, .03, .02))]); c = m.mix(m.ss(.235, .205, a), iris, (0, 0, 0)); return m.sortie(m.pbr(Base_Color=c, Roughness=.35, Coat_Weight=1., Coat_Roughness=.015, Coat_IOR=1.45, Specular_IOR_Level=.4, Emission_Color=c, Emission_Strength=.10))
def langue(): m = Mat('langue'); a = m.attr('a'); p = m.attr('rest', True); n = m.noise(p, 26., 5, .6); v = m.voro(p, 85., 'DISTANCE_TO_EDGE'); return m.sortie(m.pbr(Base_Color=m.mix(m.ss(.45, .02, a), m.mix(n, (.36, .075, .070), (.24, .040, .045)), (.02, .002, .002)), Roughness=.26, Normal=m.bump(n + m.ss(0., .2, v) * .4, .006, .7), Coat_Weight=.6, Coat_Roughness=.08))
def crete(): m = Mat('crete'); a = m.attr('a'); p = m.attr('rest', True); n = m.noise(p, 30., 5, .7); return m.sortie(m.pbr(Base_Color=m.mix(a, m.mix(n, (.035, .036, .020), (.075, .070, .036)), (.15, .12, .075)), Roughness=.5, Normal=m.bump(n, .006, .7)))
