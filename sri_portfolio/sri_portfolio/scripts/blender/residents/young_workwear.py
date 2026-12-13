"""Construction details seen on the five contemporary men's whole-look sheets."""
from math import cos, sin
from mesh import vec


def finish(m,at,district):
    if district in ('home','out-there'):
        # The storm yoke sits clear of the shoulder pivots; a raised diagonal
        # zipper edge and bungee stops frame the hood without crossing the face.
        for side in (-1,1):
            if district=='home':
                m.patch([at(side*.045,1.318,.148),at(side*.203,1.335,.082),
                         at(side*.211,1.300,.086),at(side*.065,1.276,.159)],'persimmon')
            m.tube([at(side*.068,1.411,.092),at(side*.071,1.340,.149),at(side*.082,1.238,.161)],.003,'lace',6)
            m.box(at(side*.082,1.235,.161),(.012,.017,.007),'graphite')
            m.tube([at(side*.142,.991,.117),at(side*.108,.949,.138),at(side*.085,.910,.142)],.004,'belt',6)
    if district=='foundry':
        for side in (-1,1):
            m.tube([at(side*.164,1.050,.103),at(side*.141,1.007,.126),at(side*.108,.950,.143)],.006,'lapel',6)
            m.patch([at(side*.166,1.055,.105),at(side*.150,1.057,.120),at(side*.098,.954,.147),at(side*.110,.942,.146)],'deepIndigo')

    if district=='after-hours':
        # The concert bag has a curved vinyl base, semi-rigid handles and a
        # stitched edge. The strap falls on the opposite shoulder to the LP.
        m.tube([at(-.140,1.406,-.065),at(-.154,1.422,.026),at(-.147,1.351,.137),at(-.125,1.172,.161),at(-.205,.929,.123),at(-.252,.822,.041)],(.017,.006),'belt',7,3)
        m.form([(*at(-.259,.703,.033),.109,.045),(*at(-.259,.721,.031),.143,.058),(*at(-.248,.805,.022),.146,.062),(*at(-.241,.855,.015),.107,.046)],'belt',20,3,.018)
        m.tube([at(-.339,.821,.027),at(-.338,.883,.029),at(-.300,.907,.029),at(-.264,.886,.037),at(-.255,.843,.034)],.009,'belt',7)
        m.tube([at(0,1.413,.115),at(0,1.312,.145),at(0,1.256,.151)],.0033,'metal',6)
        m.box(at(.003,1.303,.157),(.007,.021,.004),'metal')
        for y in (1.394,1.377):
            m.tube([at(-.022,y,.130),at(0,y-.006,.142),at(.022,y,.130)],.0036,'burgundy',5)
    if district=='fieldnotes':
        # Overshirt sleeves are rolled at the wet vat; the light carpenter
        # trousers carry an actual cotton tool loop at the right outside seam.
        m.tube([at(.160,.810,.031),at(.183,.763,.051),at(.175,.710,.047),at(.148,.704,.036)],(.009,.004),'canvasCream',6,1)

    if district in ('home','fieldnotes','out-there'):
        for side in (-1,1):
            x=side*.118
            # Side-facing bellows pocket has a gusset and an independent flap.
            m.patch([at(x+side*.048,.790,.056),at(x+side*.064,.779,-.048),at(x+side*.060,.651,-.049),at(x+side*.048,.64,.052)],'pants')
            m.tube([at(x+side*.049,.775,.056),at(x+side*.062,.765,-.007),at(x+side*.061,.775,-.045)],.0045,'seam',6)

def finish_additional(m,at,district,n):
    study=(district,n)
    if study==('shared',2):
        # The photographic front already contains the diagonal sling. Continue it
        # over the shoulder and back to the bag without laying a second one over it.
        m.tube([at(.139,1.401,.055),at(.133,1.418,-.011),at(.119,1.39,-.087),at(.043,1.252,-.138),at(-.105,1.018,-.137),at(-.200,.865,-.023)],(.015,.005),'khaki',7,1)
        m.tube([at(-.192,.897,.077),at(-.214,.887,.088),at(-.226,.862,.087)],.009,'khaki',7,1)
        m.form([(*at(-.203,.704,.054),.10,.054),(*at(-.212,.724,.051),.130,.061),(*at(-.207,.87,.042),.122,.056),(*at(-.196,.889,.043),.103,.05)],'linen',18,1,.017)
    if study in (('home',3),('fieldnotes',2)):
        for s in (-1,1):
            m.tube([at(s*.14,1.418,-.030),at(s*.13,1.427,.04),at(s*.108,1.28,.144),at(s*.09,1.205,.21)],(.009,.004),'red' if district=='home' else 'ink',6,1)
    if study==('out-there',4):
        for s in (-1,1):
            m.form([(*at(s*.085,.917,.113),.083,.044),(*at(s*.085,.948,.107),.09,.071),(*at(s*.083,1.14,.13),.09,.061),(*at(s*.101,1.32,.11),.072,.046),(*at(s*.090,1.408,.06),.035,.022)],'pfd',14,1,.017)
        for y in (1.015,1.170):m.tube([at(-.17,y,.15),at(0,y,.205),at(.17,y,.15)],(.010,.005),'ink',8)
    if study in (('home',3),('foundry',3)):
        for row in range(6):
            y=.924+row*.073
            m.tube([at(-.17,y+.015,.09),at(-.076,y-.021,.15),at(0,y,.166),at(.076,y-.021,.15),at(.17,y+.015,.09)],.0027,'seam',5)
    if study==('out-there',3):
        for side in (-1,1):
            m.ring(at(side*.041,1.594,.131),.034,.022,.0025,'umber',24)
        m.tube([at(-.010,1.599,.133),at(0,1.605,.139),at(.010,1.599,.133)],.002,'metal',6)
    if study==('after-hours',3):
        m.form([(*at(-.205,.729,.025),.118,.054),(*at(-.221,.749,.027),.15,.067),(*at(-.213,.876,.02),.151,.065),(*at(-.203,.902,.017),.124,.051)],'umber',20,3,.054)
        m.tube([at(.134,1.413,.04),at(.06,1.282,.15),at(-.102,1.041,.16),at(-.221,.88,.065)],(.016,.008),'umber',9)
