"""Cut, pigment, footwear, stance and hand prop from each original character plate."""
# Colors are tailored to the different occupations in each study.
PALETTE={
    'ink':'343747','indigo':'39425d','charcoal':'424245','coal':'302f32','brown':'665045',
    'olive':'656450','moss':'465846','ochre':'b38448','rust':'ad583e','umber':'795442',
    'grey':'969b96','khaki':'ac9879','linen':'c4b9a3','cream':'e1d5ba','denim':'596575',
    'teal':'206563','kelp':'355754','orange':'ce703e','blue':'6e8391','navy':'354758',
    'gold':'c5a36b','glaze':'76b5b7','white':'dedcd1','paper':'d4c4a6','leather':'5d453b',
    'sole':'393736','black':'323433','silver':'b3b4a9','leaf':'839269','red':'a3544a',
}
# garment type, coat, sleeve, trousers, accent, occupation prop, stance, footwear, hair
COSTUMES={
'home':[
 ('apron','charcoal','olive','coal','khaki','photo','inspect','boots','silver'),
 ('vest','charcoal','linen','brown','umber','pouch','pass','boots','loose'),
 ('vest','brown','khaki','coal','rust','grip','sight','boots','braid'),
 ('jacket','rust','rust','grey','khaki','frame','carry','boots','loose'),
 ('tartan','charcoal','charcoal','olive','red','towel','wipe','boots','wrap'),
 ('shirt','grey','grey','charcoal','ochre','lens','raise','boots','bun'),
 ('apron','olive','charcoal','coal','khaki','contacts','read','boots','loose'),
 ('apron','brown','navy','olive','linen','splice','work','boots','silver')],
'foundry':[
 ('smock','indigo','indigo','grey','gold','specimen','sight','boots','silver'),
 ('coverall','ochre','ochre','ochre','navy','tray','carry','boots','loose'),
 ('vest','navy','cream','khaki','blue','illuminator','work','boots','bun'),
 ('vest','denim','grey','charcoal','gold','cable','raise','boots','loose'),
 ('apron','grey','cream','navy','gold','display','work','boots','braid'),
 ('vest','ink','cream','charcoal','gold','profile','read','boots','silver'),
 ('vest','navy','linen','denim','gold','jig','sight','boots','bun'),
 ('vest','denim','cream','ink','gold','dial','turn','boots','loose')],
'after-hours':[
 ('bib','teal','cream','teal','orange','skate','work','skates','loose'),
 ('coverall','teal','teal','teal','orange','record','show','skates','bun'),
 ('vest','ink','linen','charcoal','orange','reel','carry','sneakers','bun'),
 ('bib','teal','cream','teal','orange','squeegee','work','sneakers','loose'),
 ('jersey','cream','cream','teal','rust','pads','crouch','skates','silver'),
 ('vest','kelp','cream','rust','orange','headphones','listen','sneakers','wrap'),
 ('jersey','teal','teal','teal','khaki','ticket','inspect','sneakers','bun'),
 ('vest','charcoal','cream','charcoal','orange','oar','turn','sneakers','silver')],
'fieldnotes':[
 ('apron','olive','charcoal','olive','linen','deckle','work','sneakers','bun'),
 ('smock','indigo','indigo','linen','blue','riso','raise','sneakers','silver'),
 ('apron','indigo','indigo','olive','khaki','folio','sew','boots','bun'),
 ('smock','ink','ink','charcoal','linen','diptych','show','sneakers','silver'),
 ('jacket','ink','ink','charcoal','khaki','tube','carry','sneakers','loose'),
 ('apron','navy','navy','charcoal','khaki','broadside','work','boots','cropped'),
 ('bib','indigo','cream','indigo','grey','zine','seated','sneakers','bun'),
 ('apron','navy','navy','ink','khaki','watering','pour','sneakers','silver')],
'out-there':[
 ('vest','olive','rust','khaki','umber','sketchbook','kneel','boots','braid'),
 ('field','moss','olive','umber','leather','rod','stand','boots','braid'),
 ('field','olive','olive','brown','umber','camera','work','boots','loose'),
 ('field','moss','olive','olive','khaki','fern','sight','boots','silver'),
 ('vest','olive','khaki','brown','rust','shovel','dig','boots','bun'),
 ('vest','umber','khaki','olive','ochre','paddle','shoulder','boots','braid'),
 ('field','moss','moss','khaki','umber','binoculars','sight','boots','silver'),
 ('vest','olive','khaki','brown','ochre','canteen','seated','boots','silver')],
'shared':[
 ('coat','charcoal','charcoal','olive','khaki','satchel','stand','boots','silver'),
 ('field','olive','olive','charcoal','rust','bicycle','turn','sneakers','cropped')]
}

# The six registered neutral head turnarounds. Each district also retains two
# hand-groomed portraits from its own original plates. At a given workplace
# all eight silhouettes/readings differ.
CAST={
 'home':[1,4,2,3,0,5,0,6], 'foundry':[2,4,5,3,0,1,0,6],
 'after-hours':[3,2,6,4,0,5,1,0], 'fieldnotes':[5,1,2,6,3,0,4,0],
 'out-there':[6,2,3,5,0,4,1,0], 'shared':[0,3]
}
GROOM={1:'silver-bob',2:'coils',3:'swept-crop',4:'puff',5:'low-bun',6:'silver-crop'}

# The people who occupy the harbor print run, optical bench, record exchange,
# paper vat and timber survey station. Their whole-look studies share the
# entrance number 01 in the world-improvements source catalog.
YOUNG={'home':13,'foundry':10,'after-hours':11,'fieldnotes':10,'out-there':11}
YOUNG_FIT={
    'home':('jacket','blackShell','blackShell','oliveCargo','persimmon','frame','carry','sneakers','wavy-taper'),
    'foundry':('jacket','deepIndigo','deepIndigo','graphite','plum','specimen','sight','sneakers','coils'),
    'after-hours':('jersey','pistachio','pistachio','washedBlack','burgundy','record','show','sneakers','layered'),
    'fieldnotes':('jacket','cerulean','cerulean','canvasCream','peach','deckle','work','sneakers','cropped-waves'),
    'out-there':('field','lichen','lichen','graphite','saffron','rod','stand','sneakers','short-curls'),
}
PALETTE.update(blackShell='282c30',oliveCargo='4c5142',persimmon='bc6043',deepIndigo='394967',ecru='e7ddc7',graphite='46464a',plum='74536b',pistachio='9cae85',washedBlack='414248',burgundy='813f4a',cerulean='3d758e',peach='dd9d7f',canvasCream='dbd1b6',lichen='737f61',saffron='c19b4d')

# Each full-turnaround character carries their own occupation, silhouette and apparel.
ADDITIONAL={
 'home':[
    ('shirt','teal','teal','coal','linen','noodles','carry','clogs','short-curls'),
    ('vest','silver','ink','coal','red','film-camera','inspect','sneakers','low-bun'),
    ('jacket','denim','denim','brown','linen','chain','work','boots','sidecut')],
 'foundry':[
    ('jacket','cinnamon','cinnamon','fatigue','blue','sample','inspect','boots','wavy-taper'),
    ('vest','mint','mint','graphite','silver','gauge-case','carry','boots','headwrap'),
    ('jersey','navy','navy','navy','white','sanding','work','sneakers','shaved')],
 'after-hours':[
    ('vest','orange','orange','shorts','orange','whistle','pass','skates','twists'),
    ('jacket','moss','moss','coal','umber','headphones','listen','sneakers','sidecut'),
    ('field','cerulean','cerulean','blue','linen','oar','shoulder','sneakers','wavy-taper')],
 'out-there':[
    ('field','ecru','ecru','shorts','crimson','binoculars','inspect','boots','swept-crop'),
    ('shirt','ochre','khaki','grey','olive','loupe','inspect','boots','copper-braid'),
    ('vest','pfd','blue','graphite','lichen','paddle','shoulder','boots','low-bun')],
 'fieldnotes':[
    ('vest','graphite','lilac','fatigue','lilac','film-camera','inspect','sneakers','twists'),
    ('vest','ecru','ecru','canvasCream','crimson','folio','read','sneakers','red-crop'),
    ('jersey','olive','olive','denim','khaki','zine','read','sneakers','curly-bob')]
}
PALETTE.update(cinnamon='985e38',fatigue='77755e',mint='a6b4a0',shorts='45484b',crimson='944a53',pfd='767a5b',lilac='9d92ab')


TRANSIT_FIT={
    1:('shirt','navy','navy','navy','mint','deck-radio','report','sneakers','wavy-taper'),
    2:('field','coral','coral','fatigue','cream','timetable','wait','boots','twists'),
}
PALETTE.update(coral='b66553')
