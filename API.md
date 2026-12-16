# window.US API (for game modules)

Views: US.addView({id,label,icon,html,onShow(el,opts),onHide(el),say}); html may be (opts)=>string (re-rendered each show); `say` spoken on open. Registering an existing id replaces it (run/music/color/battle placeholders). US.show(id,opts) (opts.quiet), US.current().
State: US.state (localStorage 'unicornsmash.v1') {gems,stars,ponies[],active,unlocked[],welcomed,settings:{voice,sound,music},stats}. Store your own data under US.state.<yourGame> = {...}; call US.save() (debounced) or US.saveNow().
Voice: US.say(text) (cancels previous), US.hush(); any element with data-say="..." speaks on tap.
Sound: US.sfx(name): tap pop chime sparkle whoosh gem magic boop whee crack unlock fanfare hatch. US.music.start/stop/setVolume(v).
Rewards: US.award({gems,stars,reason,pony,item,from:{x,y}}) (reason spoken, then "You got N gems!"; pony = pony object or rarity string; item = item id). US.unlock(itemId)->true if new, US.owns(id), US.spend(n).
FX: US.celebrate('small'|'big'|'huge',{colors,x,y}), US.burst(elOrPoint).
Events: US.on(name,fn)->unsub, US.emit. Fired: say view award unlock gems active pony:add pony:update pony:remove boot firsttap.
Stable: US.stable.list() get(id) active() setActive(id) add(pony,{makeActive}) update(pony) remove(id) has(specialId) count().
Rarity: US.rarity.order, info[r]{label,color,glow}, roll({common:60,...}), badge(r). Order: common rare epic legendary.
Modal: US.sheet(html,(bodyEl,close)=>{}, {say,onClose}) -> close; US.closeSheet(); US.toast(text,iconName,{say,ms}).
Live DOM pony: US.ponyEl(pony,{pose,onTap}), US.hop(el), US.ponyHello(pony).
Render: US.pony.svg(pony,{pose,frame,size,animated,view:'head',aura,shadow}) -> SVG string. Poses (US.pony.FRAMES): stand walk run fly jump cast, 8 frames each, frame 0-7 wraps. jump: 0 crouch,1 launch,2-4 air,5 descend,6 land squash,7 recover. animated:true = CSS idle motion for DOM.
Canvas: US.pony.canvas(pony,{pose,frame,size,aura,shadow}) -> cached square canvas (size px, faces right; pass size*devicePixelRatio). Async: .ready Promise / .loaded. US.pony.sprites(pony,{pose,size}) -> Promise<8 canvases>. US.pony.preload(pony,poses,size). US.pony.ANCHOR (fractions of size): feet x .5 y .945; horn tip ~(.774,.2); body x .18-.87. fly/jump lift the pony inside the box (~26/38 of 256 units): keep the box fixed.
Data: US.pony.kind(p) Pony/Unicorn/Pegasus/Alicorn; US.pony.random(); US.pony.norm(p).
Model: {name,power,rarity,special,body,coat,mane[1-3],tailColors,maneStyle,tailStyle,eye,horn,hornColor,wings,wingColor,acc[],accColor,aura,emblem}; horn none=no horn, wings none=no wings.
Powers: US.powers.list / get(id): moon rainbow flower snow star heart ocean sun cloud crystal music butterfly. Each {id,name,emblem,color,colors:[a,b],cheer, runAbility:{id,name,type,duration,desc} (types float bridge shield speed magnet life surf doubleJump invincible slow glide), battleMove:{id,name,type,power,effect?,hits?,push?,desc} (types attack heal shield status multi dodge; status sleep/freeze/dance)}. US.emblem(id,size)->SVG.
Also: US.specials, US.items (cosmetics, rarity, free flag), US.names.make(power), US.eggs.rollPony(rarity)/rollItem/hatch.
