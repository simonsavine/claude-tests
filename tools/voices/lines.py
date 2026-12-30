# key: (how it is said, English performance, French performance). The words match the subtitles; the punctuation guides the acting.
R='tense, quiet and urgent, talking to one person over the radio'
RADIO={
'radio_start':(R,"He went into twelve. Your neighbour never came out... Door's on your right.",["Il est entré au douze. Votre voisin n'en est jamais ressorti... La porte est à votre droite.","Il est entré au douze. Votre voisine n'en est jamais ressortie... La porte est à votre droite."]),
'radio_down':('a breath of relief, then focused again',"He's down. Now, find your neighbour.",["Il est à terre. Maintenant, trouvez votre voisin.","Il est à terre. Maintenant, trouvez votre voisine."]),
'radio_gave':('surprised and relieved, then focused',"He's given up. Now, find your neighbour.",["Il s'est rendu. Maintenant, trouvez votre voisin.","Il s'est rendu. Maintenant, trouvez votre voisine."]),
'radio_last':('relieved, warm, then brisk',"That's the last of them. Take the stairs.","C'était le dernier. Prenez l'escalier."),
'radio_lift':('sudden alarm, urgent warning',"The elevator's moving, and that isn't us! Get to the stairs!","L'ascenseur bouge, et ce n'est pas nous ! Allez à l'escalier !"),
'radio_loose':('alarmed, urgent warning',"The one you left behind is coming up in the elevator!","Celui que vous avez laissé derrière vous arrive par l'ascenseur !"),
'radio_up':('warm, reassuring, encouraging',"We've got them. The witness is two floors up. Keep climbing.",["On s'occupe de lui. Le témoin est deux étages plus haut. Continuez à monter.","On s'occupe d'elle. Le témoin est deux étages plus haut. Continuez à monter."]),
'radio_gate':(R,"The next gate is locked. The super, in sixteen, has the key.","La grille suivante est verrouillée. Le gardien, appartement seize, a la clé."),
'radio_fuse':(R,"They have a generator running. The fuse box is in the corridor.","Ils ont un groupe électrogène. Le tableau électrique est dans le couloir."),
'radio_more':('tense, low, a warning',"One down. There are more in there.","Un de moins. Il y en a d'autres à l'intérieur."),
'radio_clear':('a breath of relief, quiet',"That apartment is clear.","L'appartement est dégagé."),
'radio_key':('pleased, then sudden alarm',"That's the key! Somebody's on the stairs, coming down!","C'est la bonne clé ! Quelqu'un descend l'escalier !"),
'radio_top':('grave, serious, tense',"Top floor. They have the witness, in twenty... and they will shoot through the walls.","Dernier étage. Le témoin est au vingt... et ils tireront à travers les murs."),
'radio_plate':('urgent, quick, raised voice',"He's wearing body armour! Go for the head, or the legs!","Il porte un gilet pare-balles ! Visez la tête, ou les jambes !"),
'radio_hold':('grave, compassionate, steady',"They know which apartment you're in. Help is a long way off... Hold on.","Ils savent où vous êtes. Les secours sont encore loin... Il faut tenir."),
'radio_inlift':('urgent warning, quick',"They're in the elevator!","Ils sont dans l'ascenseur !"),
'radio_instairs':('urgent warning, quick',"They're on the stairs, coming down!","Ils arrivent par l'escalier !"),
'radio_both':('alarmed, very urgent',"Elevator and stairs, both at once!","Ascenseur et escalier, en même temps !"),
'radio_worse':('grave, worried',"More of them, this time.","Ils sont plus nombreux, cette fois."),
'radio_cut':('alarmed, low',"They've cut your power.","Ils vous ont coupé le courant."),
'radio_lull':('relieved, exhaling, practical',"That's all of them, for now. Reload.","C'est tout pour l'instant. Rechargez."),
'radio_roof':('urgent, grave, decisive',"They've taken the floors below you. Go up. We're sending a helicopter to the roof.","Ils tiennent les étages du dessous. Montez. On envoie un hélicoptère sur le toit."),
'radio_genny':(R,"The helicopter can't find you in the dark. Start the generator, behind the elevator housing.","L'hélicoptère ne vous trouve pas dans le noir. Démarrez le groupe électrogène, derrière le local de l'ascenseur."),
'radio_seen':('hopeful, then worried',"We see your light! One minute out... They'll have seen it too.","On voit votre lumière ! On arrive dans une minute... Eux aussi l'ont vue."),
'radio_fire':('urgent warning, raised voice',"They're on the fire stairs! Far corner!","Ils montent par l'escalier de secours ! Au fond, dans l'angle !"),
'radio_below':('urgent warning, raised voice',"More on the main stairs, by the red door!","D'autres arrivent par l'escalier principal, porte rouge !"),
'radio_over':('urgent but triumphant, over helicopter noise',"We're over you! Bring the witness into the light!","On est au-dessus de vous ! Amenez le témoin dans la lumière !")}
RAGE='furious, vicious, screaming at the top of his lungs'
GUN={
'contact':(RAGE,"There you are! You're dead!","Je te vois ! T'es mort !"),
'flat':(RAGE+', ordering his men to attack',"He's in the apartment! Get him!","Il est dans l'appartement ! Butez-le !"),
'reload':('enraged, shouting through gritted teeth in a gunfight',"Damn it, reloading!","Merde, je recharge !"),
'somebody':('low, menacing growl, about to snap',"I hear you in there!","Je t'entends, là-dedans !"),
'who':('barking a violent threat, loud and clear',"Who's there? Show yourself!","Qui est là ? Montre-toi !"),
'give':('panicking, terrified, begging, giving up',"Okay! Okay! Don't shoot!","D'accord, d'accord ! Ne tirez pas !"),
'dark':('enraged, shouting angrily at his men',"Who cut the damn lights?","Qui a coupé la lumière, bordel ?"),
'wall':(RAGE+', taunting',"I know you're behind that wall!","Je sais que t'es derrière ce mur !")}
NB={
'live':('terrified, crying out, begging',"Don't shoot! I live here!","Ne tirez pas ! J'habite ici !"),
'phone':('terrified, voice cracking, begging',"Please! It's only a phone!","Pitié ! C'est juste un téléphone !"),
'other':('panicked, crying out a warning',"There's another one!","Il y en a un autre !"),
'follow':('shaken, breathing out, relieved, quiet',"Okay... I'm right behind you.","D'accord... Je vous suis."),
'stay':('frightened, small voice, pleading',"Okay... Don't leave me here.","D'accord... Ne me laissez pas ici."),
'coming':('nervous, breathless, hushed',"I'm coming.","J'arrive."),
'down':('exhausted, deeply grateful, near tears',"I can get down from here. Thank you.","Je peux descendre d'ici. Merci."),
'witness':('shaken, desperate, urgent',"I saw everything. Get me out of here!","J'ai tout vu. Sortez-moi d'ici !")}
def jobs():
  for l,i in(('en',1),('fr',2)):
    for k,v in RADIO.items():
      t=v[i]
      for key,s in ([(k,t)] if isinstance(t,str) else [(k,t[0]),(k+'_f',t[1])]): yield l,'radio',key,v[0],s,3
    for who,p in(('gunA','gun_'),('gunB','gunb_')):
      for k,v in GUN.items(): yield l,who,p+k,v[0],v[i],4
    for who in('nbm','nbf'):
      for k,v in NB.items(): yield l,who,who+'_'+k,v[0],v[i],4
    yield l,'you','you_shout','shouting at full force, commanding',("Drop it! Hands up!","Lâchez votre arme ! Mains en l'air !")[i-1],5
