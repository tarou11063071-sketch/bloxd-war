// ============================================================================
// Bloxd.io World Code : MODERN WARFARE コンクエスト（拠点占領モード）
//
// 使い方 : World Code（F8）にこのファイルを貼り付け、CFG.admins に自分の名前を入れて保存。
//          戦場の中心にしたい地面に立ち、チャットで !buildwar here を2回入力すると建築する。
//          2人以上集まると試合が始まる。
// 戦闘機 : jet_fighter.js を、このファイルの「下」にまるごと貼り付けると自動で連携する。
// 命令   : !class 兵科選択   !spawn 出撃地点   !warhelp 一覧
// 管理者 : !buildwar here 足元に戦場を建築（!buildwar なら CFG.map.origin に）   !warstart すぐ開始   !warend 試合を終える
// ============================================================================
;(() => {
// ============================================================================
// 1. 設定
// ============================================================================
const CFG = {
	mode: "conquest", // MODES に登録したモードの名前

	// --- 管理者 ---
	admins: ["YourName"], // !buildwar などを使えるプレイヤー名
	ownerIsAdmin: true, // ワールドの所有者は、名前を書かなくても管理者として扱う

	// --- 試合 ---
	minPlayers: 2,
	lobbySec: 20,
	matchSec: 12 * 60,
	resultSec: 10,
	emptyTeamSec: 20, // 片方のチームが全員抜けてから、この秒数で試合を終える
	initialTickets: 300,
	killTickets: 1, // 1キルで減る、倒された側のチケット
	bleedSec: 2, // 拠点の過半数を持つチームが、この秒数ごとに相手のチケットを減らす
	bleedByFlags: { 2: 1, 3: 2 }, // 持っている拠点の数 -> 減らす枚数

	// --- 復活 ---
	respawnSec: 3,
	spawnShieldSec: 3, // 復活直後の無敵時間。自分から攻撃すると切れる

	// --- 拠点 ---
	captureHeight: 8, // 旗の足元から上下これ以内にいれば、拠点の中とみなす
	captureRate: 10, // 人数差1人につき、1秒で動くゲージの量（100で占領）

	// --- コイン ---
	coins: { kill: 10, capture: 20, heal: 2, win: 50, join: 10 },

	// --- 衛生兵のスキル ---
	heal: { radius: 5, amount: 40, cooldownSec: 15 },

	// --- 兵器の出撃枠 ---
	jet: { maxPerTeam: 2, lostCooldownSec: 60, runwayOnly: true },

	// --- 戦場の保護 ---
	breakableMap: false, // true で、爆発が戦場のブロックを壊せる
	placeableBlocks: ["Stone"], // 試合中に置けるブロック。壊せるのは、置いたブロックだけ
	maxPlacedBlocks: 1500,
	outOfAreaSec: 10, // 戦闘区域の外に出たとき、自陣へ戻されるまでの秒数
	jetAreaMargin: 80, // 戦闘機は、戦場の端からこの距離まで外に出てよい

	// --- 建築の速さ ---
	build: { rectsPerTick: 12, blocksPerTick: 15000 },

	// --- 戦場の座標 ---
	// origin のほかは、すべて origin からのずれ（ブロック）。origin の y が地面のブロックの高さになる。
	// 変えたあとは !buildwar で建て直す。!buildwar here なら、origin の代わりに足元の地面を使う
	// 西が赤（x が小さい側）、東が青。青の基地は、赤の基地を180度回した形で自動的に作られる
	map: {
		origin: [0, 0, 0],
		halfX: 90,
		halfZ: 60,
		clearHeight: 34, // 地面からこの高さまでを、建築の前に空にする
		lobby: { y: 45, half: 10 },
		// pos 旗の位置、radius 占領できる範囲の半径、spawns その拠点から復活するときの場所
		flags: [
			{ id: "A", name: "市街地廃墟", pos: [-40, 0, -32], radius: 9, spawns: { red: [[-50, 0, -41], [-50, 0, -23]], blue: [[-31, 0, -42], [-31, 0, -22]] } },
			{ id: "B", name: "中央司令基地", pos: [0, 0, 0], radius: 9, spawns: { red: [[-17, 0, 9], [-17, 0, -9]], blue: [[17, 0, -9], [17, 0, 9]] } },
			{ id: "C", name: "丘陵通信基地", pos: [40, 6, 32], radius: 9, spawns: { red: [[29, 6, 34], [31, 6, 28]], blue: [[51, 6, 30], [50, 6, 35]] } },
		],
		// 赤の基地。青は自動で反対側になる
		base: {
			spawns: [[-83, 0, -4], [-83, 0, 0], [-83, 0, 4], [-80, 0, -4], [-80, 0, 0], [-80, 0, 4]],
			classNpc: [-76, 1, -6],
			jetNpc: [-81, 1, 37],
			jetPad: [-78, 0, 45], // 戦闘機が現れる場所。ここから敵陣の方向へ離陸する
			runway: { x1: -88, x2: -54, z1: 40, z2: 49 },
		},
	},
}

const TEAMS = {
	red: { name: "赤チーム", short: "赤", color: "#ff6b6b", nameColour: "red", tagColor: "rgba(120, 20, 20, 0.75)", wool: "Red Wool", side: 1 },
	blue: { name: "青チーム", short: "青", color: "#6bb0ff", nameColour: "blue", tagColor: "rgba(20, 50, 120, 0.75)", wool: "Blue Wool", side: -1 },
}
const NEUTRAL = { short: "中立", color: "#e8e8e8", wool: "White Wool" }
const enemyOf = (team) => (team === "red" ? "blue" : "red")

// 防具のスロットは 46 から順に、頭・胴・手・脚・足
const ARMOR_PARTS = ["Helmet", "Chestplate", "Gauntlets", "Leggings", "Boots"]
const ARMOR_SLOT = 46
const IRON_ARMOR = () => "Iron"
const LIGHT_ARMOR = (team) => (team === "red" ? "Red Wood" : "Blue Wood")

// 兵科。items は先頭からスロットに入る [アイテム, 個数]
const CLASSES = {
	assault: {
		name: "突撃兵", icon: "Frag Grenade", armor: IRON_ARMOR,
		desc: "AK-47、手りゅう弾2、食料4、鉄防具。前線と拠点占領の主力",
		items: [["AK-47|RequiresAmmo"], ["Frag Grenade", 2], ["Steak", 4], ["Ammo", 64]],
	},
	engineer: {
		name: "工兵", icon: "RPG", armor: IRON_ARMOR,
		desc: "MP40、RPG 4発、石ブロック32、鉄防具。戦車・戦闘機・敵陣地への攻撃担当",
		items: [["MP40|RequiresAmmo"], ["RPG", 4], ["Stone", 32], ["Ammo", 64]],
	},
	sniper: {
		name: "狙撃兵", icon: "fa-solid fa-crosshairs", armor: LIGHT_ARMOR,
		desc: "AWP、M1911、食料3、軽装防具。高台や遠くからの援護射撃担当",
		items: [["AWP|RequiresAmmo"], ["M1911|RequiresAmmo"], ["Steak", 3], ["Ammo", 48]],
	},
	medic: {
		name: "衛生兵", icon: "Medkit", armor: IRON_ARMOR,
		desc: "TAR-21、味方回復キット、食料12、鉄防具。前線の味方を回復して拠点を守る",
		items: [["TAR-21|RequiresAmmo"], ["Medkit", 1, "heal"], ["Steak", 6], ["Baked Potato", 6], ["Ammo", 64]],
	},
}
const DEFAULT_CLASS = "assault"
const SKILLS = {
	heal: { name: "味方回復キット", desc: `右クリックで周囲${CFG.heal.radius}ブロックの味方を${CFG.heal.amount}回復（再使用まで${CFG.heal.cooldownSec}秒）` },
}
const SPAWN_CHOICES = {
	auto: { name: "自動", desc: "前線にいちばん近い、自チームの拠点。無ければ基地" },
	base: { name: "自陣基地", desc: "いつも基地から出撃する" },
	...Object.fromEntries(CFG.map.flags.map((f) => [f.id, { name: "拠点" + f.id, desc: f.name + "。占領していない間は基地になる" }])),
}

const SHOP_CLASS = "warClass"
const SHOP_SPAWN = "warSpawn"
const ARROW_ID = "warFlag"
const DB_FIELDS = { coins: "war_coins", wins: "war_wins", kills: "war_kills", captures: "war_captures" }
const DB_CLASS = "war_class"
const DB_BUILT = "warBuilt" // 建築が済んだ場所と版
const DB_ENTITIES = "warEntities"
const MAP_VERSION = 1

// ============================================================================
// 2. 状態
// ============================================================================
const teamOf = Object.create(null) // プレイヤーID -> "red" / "blue"。試合に出ていない人は無し
const profiles = new Map() // プレイヤーID -> 成績と、画面表示の控え
const waitingDeploy = new Set() // 復活ボタンを押し、まだ場に出ていない人
const placedBlocks = new Map() // "x,y,z" -> [x, y, z]。試合中に置かれたブロック
const match = {
	phase: "lobby", // lobby -> playing -> result -> lobby
	ready: false, // 戦場が建築済みか
	startAt: null, // 開始の時刻。人数が足りない間は null
	endsAt: 0,
	tickets: { red: 0, blue: 0 },
	hadPlayers: { red: false, blue: false },
	emptySince: null,
	seconds: 0,
	result: "",
}
let started = false
let nextSecondAt = 0
let savedAt = 0
let loggedErrors = 0

// ============================================================================
// 3. 汎用関数
// ============================================================================
const logError = (e) => {
	if (loggedErrors < 5) {
		loggedErrors++
		api.log("[WAR] " + (e && e.message ? e.message : e))
	}
}
// 1人分の失敗で全体が止まらないようにする呼び出し
const safe = (fn, fallback) => {
	try {
		return fn()
	} catch (e) {
		logError(e)
		return fallback
	}
}
// 別ファイルの兵器コードが公開している関数を呼ぶ。入っていなければ undefined
const callVehicle = (name, ...args) => {
	const fn = globalThis[name]
	return typeof fn === "function" ? safe(() => fn(...args)) : undefined
}
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key)
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const flatDistance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])
const clock = (sec) => Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0")
const styled = (str, color) => ({ str, style: { color } })

const say = (id, text, color) => safe(() => api.sendMessage(id, text, { color: color || "#d8e4ee" }))
const playing = () => match.phase === "playing"
const teamMembers = (team) => api.getPlayerIds().filter((id) => teamOf[id] === team)
const isAdmin = (id) =>
	CFG.admins.includes(api.getEntityName(id)) ||
	(CFG.ownerIsAdmin && !!api.ownerDbId && api.getPlayerDbId(id) === api.ownerDbId)

const announce = (text, color, sound) => {
	api.broadcastMessage(text, { color })
	for (const id of api.getPlayerIds()) {
		safe(() => {
			api.sendFlyingMiddleMessage(id, [styled(text, color)], 100, 2500)
			if (sound) {
				api.playSound(id, sound, 0.7, 1)
			}
		})
	}
}

// --- 座標 ---
// 戦場の中心。建築済みなら、建てた場所を保存から読み直して使う
let [OX, OY, OZ] = CFG.map.origin
const setOrigin = (origin) => {
	;[OX, OY, OZ] = origin
	flags.forEach((flag) => (flag.center = standAt(flag.pos)))
}
// 人が立つ位置。ずれの y は「地面の上に立つ高さ」を 0 とし、ブロックの真ん中に合わせる
const standAt = ([x, y, z]) => [OX + x + 0.5, OY + y + 1, OZ + z + 0.5]
const toLocal = ([x, y, z]) => [x - OX - 0.5, y - OY - 1, z - OZ - 0.5]
// 赤の基地の座標を、青なら反対側へ回す
const forTeam = (team, [x, y, z]) => (team === "red" ? [x, y, z] : [-x, y, -z])
const lobbySpawn = () => standAt([0, CFG.map.lobby.y, 3])
const isBelowField = (pos) => pos[1] < OY - 3
const inBattlefield = (pos, margin) => {
	const [x, , z] = toLocal(pos)
	return Math.abs(x) <= CFG.map.halfX + 0.5 + margin && Math.abs(z) <= CFG.map.halfZ + 0.5 + margin && !isBelowField(pos)
}
const inBase = (team, pos) => toLocal(pos)[0] * TEAMS[team].side <= -64

// ============================================================================
// 4. プレイヤーの成績（保存と読み込み）
// ============================================================================
const loadProfile = (id) => {
	const number = (key) => Number(safe(() => api.getPlayerDbValue(id, key), 0)) || 0
	const savedClass = safe(() => api.getPlayerDbValue(id, DB_CLASS), null)
	const profile = {
		classId: has(CLASSES, savedClass) ? savedClass : DEFAULT_CLASS,
		spawn: "auto",
		roundKills: 0,
		roundCaptures: 0,
		armed: null, // いま装備している兵科
		shieldUntil: 0,
		skillReadyAt: 0,
		equipReadyAt: 0,
		npcReadyAt: 0,
		outSince: null,
		dirty: false,
		shown: {}, // 画面に最後に送った内容。変わったときだけ送る
	}
	for (const [field, key] of Object.entries(DB_FIELDS)) {
		profile[field] = number(key)
	}
	profiles.set(id, profile)
	return profile
}
const profileOf = (id) => profiles.get(id) || loadProfile(id)
const saveProfile = (id) => {
	const profile = profiles.get(id)
	if (!profile || !profile.dirty) {
		return
	}
	profile.dirty = false
	safe(() => {
		for (const [field, key] of Object.entries(DB_FIELDS)) {
			api.setPlayerDbValue(id, key, profile[field])
		}
		api.setPlayerDbValue(id, DB_CLASS, profile.classId)
	})
}
const saveAll = () => [...profiles.keys()].forEach(saveProfile)
const addStats = (id, changes) => {
	const profile = profileOf(id)
	for (const [field, amount] of Object.entries(changes)) {
		profile[field] += amount
	}
	profile.dirty = true
}

// ============================================================================
// 5. チーム
// ============================================================================
// 敵は撃てて味方は撃てないように、2人の間の設定をそろえる
const linkPair = (a, b) => {
	const hostile = !!teamOf[a] && !!teamOf[b] && teamOf[a] !== teamOf[b]
	api.setOtherEntitySetting(a, b, "canAttack", hostile)
	api.setOtherEntitySetting(b, a, "canAttack", hostile)
}
const setTeam = (id, team) => {
	if (team) {
		teamOf[id] = team
		match.hadPlayers[team] = true
	} else {
		delete teamOf[id]
	}
	for (const other of api.getPlayerIds()) {
		if (other !== id) {
			safe(() => linkPair(id, other))
		}
	}
	updateNameTag(id)
}
const updateNameTag = (id) =>
	safe(() => {
		const team = TEAMS[teamOf[id]]
		const set = (key, value) => api.setTargetedPlayerSettingForEveryone(id, key, value, true)
		set("nameColour", team ? team.nameColour : "default")
		set("colorInLobbyLeaderboard", team ? team.color : "")
		set("nameTagInfo", team ? {
			backgroundColor: team.tagColor,
			content: [styled(`[${team.short}] ${api.getEntityName(id)}`, team.color)],
			subtitle: [styled(CLASSES[profileOf(id).classId].name, "#e8e8e8")],
		} : null)
	})
const smallerTeam = () => {
	const red = teamMembers("red").length
	const blue = teamMembers("blue").length
	if (red !== blue) {
		return red < blue ? "red" : "blue"
	}
	return match.tickets.red <= match.tickets.blue ? "red" : "blue"
}
const shuffled = (list) => {
	const out = list.slice()
	for (let i = out.length - 1; i > 0; i--) {
		const k = Math.floor(Math.random() * (i + 1))
		;[out[i], out[k]] = [out[k], out[i]]
	}
	return out
}

// ============================================================================
// 6. 兵科・装備・スキル
// ============================================================================
const skillAttributes = (skill) => ({
	customDisplayName: SKILLS[skill].name,
	customDescription: SKILLS[skill].desc,
	customAttributes: { warSkill: skill },
})
// スキルのアイテムが、本来の使い方で消費されてしまったときに戻す
const restoreSkillItem = (id) => {
	const { armed } = profileOf(id)
	const [item, amount, skill] = (armed && CLASSES[armed].items.find((entry) => entry[2])) || []
	if (skill && !callVehicle("isJetPilot", id) && api.getInventoryItemAmount(id, item) === 0) {
		api.giveItem(id, item, amount, skillAttributes(skill))
	}
}
const equip = (id) => {
	const profile = profileOf(id)
	const kit = CLASSES[profile.classId]
	callVehicle("dismissJet", id) // 操縦アイテムやグライダーを先に返させる
	api.clearInventory(id)
	kit.items.forEach(([item, amount, skill], slot) => {
		api.setItemSlot(id, slot, item, amount === undefined ? null : amount, skill ? skillAttributes(skill) : {})
		// 重ねられないアイテムは、足りない分を空きスロットへ入れる
		const missing = amount > 1 ? amount - api.getInventoryItemAmount(id, item) : 0
		if (missing > 0) {
			api.giveItem(id, item, missing)
		}
	})
	const material = kit.armor(teamOf[id])
	ARMOR_PARTS.forEach((part, i) => api.setItemSlot(id, ARMOR_SLOT + i, material + " " + part))
	api.setSelectedInventorySlotI(id, 0)
	profile.armed = profile.classId
}
const disarm = (id) => {
	const profile = profileOf(id)
	if (profile.armed) {
		profile.armed = null
		api.clearInventory(id)
	}
}

const chooseClass = (id, classId, now) => {
	const profile = profileOf(id)
	const { name } = CLASSES[classId]
	profile.classId = classId
	profile.dirty = true
	markShopChoice(id, SHOP_CLASS, CLASSES, classId)
	if (!playing() || !teamOf[id]) {
		say(id, `兵科を${name}にしました。試合が始まると装備が配られます`)
		return
	}
	updateNameTag(id)
	const atBase = api.isAlive(id) && inBase(teamOf[id], api.getPosition(id)) && !callVehicle("isJetPilot", id)
	if (atBase && now >= profile.equipReadyAt) {
		profile.equipReadyAt = now + 10000
		equip(id)
		say(id, `${name}の装備に着替えました`)
	} else {
		say(id, `兵科を${name}にしました。次の復活から装備が変わります`)
	}
}
const chooseSpawn = (id, choice) => {
	profileOf(id).spawn = choice
	markShopChoice(id, SHOP_SPAWN, SPAWN_CHOICES, choice)
	say(id, `出撃地点を「${SPAWN_CHOICES[choice].name}」にしました。次の復活から使います`)
}

const useSkill = (id, skill, now) => {
	if (skill !== "heal" || !playing() || !teamOf[id] || !api.isAlive(id)) {
		return
	}
	const profile = profileOf(id)
	if (now < profile.skillReadyAt) {
		// 押しっぱなしで何度も呼ばれるので、案内は1秒に1回まで
		if (now - (profile.skillNoticeAt || 0) > 1000) {
			profile.skillNoticeAt = now
			say(id, `回復キットは準備中です。残り${Math.ceil((profile.skillReadyAt - now) / 1000)}秒`, "#ffcf6b")
		}
		return
	}
	profile.skillReadyAt = now + CFG.heal.cooldownSec * 1000
	profile.skillNoticeAt = now
	const center = api.getPosition(id)
	let healed = 0
	for (const ally of teamMembers(teamOf[id])) {
		const pos = api.getPosition(ally)
		if (!api.isAlive(ally) || Math.hypot(...pos.map((v, i) => v - center[i])) > CFG.heal.radius) {
			continue
		}
		const amount = Math.min(CFG.heal.amount, Math.floor((api.getClientOption(ally, "maxHealth") || 100) - api.getHealth(ally)))
		if (amount <= 0) {
			continue
		}
		api.applyHealthChange(ally, amount)
		healEffect(pos)
		if (ally !== id) {
			healed++
			say(ally, `${api.getEntityName(id)} が${amount}回復してくれました`, "#8fe388")
		}
	}
	healEffect(center)
	api.broadcastSound("levelup", 0.6, 1.4, { playerIdOrPos: center, maxHearDist: 30, refDistance: 8 })
	api.applyEffect(id, "回復キット準備中", CFG.heal.cooldownSec * 1000, { icon: "Healing Pulse", displayName: "回復キット準備中" })
	if (healed > 0) {
		addStats(id, { coins: CFG.coins.heal * healed })
	}
	say(id, healed > 0 ? `味方${healed}人を回復しました` : "回復キットを使いました", "#8fe388")
}
const healEffect = (pos) =>
	safe(() => api.playParticleEffect({
		texture: "heart", pos1: [pos[0] - 0.6, pos[1] + 0.6, pos[2] - 0.6], pos2: [pos[0] + 0.6, pos[1] + 1.8, pos[2] + 0.6],
		dir1: [-0.2, 1, -0.2], dir2: [0.2, 1.5, 0.2], minLifeTime: 0.6, maxLifeTime: 1.2, minEmitPower: 0.6, maxEmitPower: 1.4,
		minSize: 0.25, maxSize: 0.45, manualEmitCount: 12, gravity: [0, 0, 0],
		colorGradients: [{ timeFraction: 0, minColor: [120, 255, 140, 1], maxColor: [170, 255, 180, 1] }],
		velocityGradients: [{ timeFraction: 0, factor: 1, factor2: 1 }], blendMode: 1, hideDist: 60,
	}))

// --- ショップ（兵科と出撃地点の選択画面） ---
const SPAWN_ICONS = { auto: "fa-solid fa-location-check", base: "fa-solid fa-house" }
const createShops = () => {
	const addCategory = (key, title, description, sortPriority, entries) => {
		api.configureShopCategory(key, { customTitle: title, description, sortPriority, autoSelectCategory: key === SHOP_CLASS })
		entries.forEach(([itemKey, image, item], i) =>
			api.createShopItem(key, itemKey, {
				image, customTitle: item.name, description: item.desc, buyButtonText: "選ぶ", canBuy: true, sortPriority: 100 - i,
			}),
		)
	}
	addCategory(SHOP_CLASS, "兵科", "選んだ兵科の装備が、復活するたびに配られます", 2,
		Object.entries(CLASSES).map(([key, item]) => [key, item.icon, item]))
	addCategory(SHOP_SPAWN, "出撃地点", "復活する場所を選びます", 1,
		Object.entries(SPAWN_CHOICES).map(([key, item]) => [key, SPAWN_ICONS[key] || "fa-solid fa-flag", item]))
}
const markShopChoice = (id, category, entries, chosen) => {
	for (const key of Object.keys(entries)) {
		safe(() => api.updateShopItemForPlayer(id, category, key, {
			isSelected: key === chosen, buyButtonText: key === chosen ? "選択中" : "選ぶ",
		}))
	}
}

// ============================================================================
// 7. ゲームモード
// ============================================================================
// モードを増やすとき（ラッシュなど）は、同じ形の関数を持つオブジェクトを MODES に足し、CFG.mode を変える。
//   start()          試合開始          second()        毎秒
//   onKill(a, b)     a が b を倒した   winner(timeUp)  "red" / "blue" / "draw"、まだなら null
//   spawnPoint(id)   前線の復活地点（基地から出すなら null）
//   status()         右側HUDの1行      target(id)      方向矢印の目標（無ければ null）
//   topText(id)      画面上部の表示（無ければ ""）
//   leave()          試合の後片付け
const flags = CFG.map.flags.map((f) => ({
	...f,
	center: standAt(f.pos), // 占領範囲の中心
	progress: 0, // -100（青が占領）から +100（赤が占領）
	owner: null,
	inside: { red: [], blue: [] },
	painted: "", // いま旗に塗ってある羊毛
}))
const FLAG_POLE = 8 // 旗ざおの高さ

const conquest = {
	name: "コンクエスト",
	start() {
		for (const flag of flags) {
			Object.assign(flag, { progress: 0, owner: null, inside: { red: [], blue: [] } })
		}
	},
	leave() {
		conquest.start()
	},
	second() {
		for (const flag of flags) {
			updateFlag(flag)
		}
		if (match.seconds % CFG.bleedSec === 0) {
			for (const team of ["red", "blue"]) {
				loseTickets(enemyOf(team), CFG.bleedByFlags[flags.filter((f) => f.owner === team).length] || 0)
			}
		}
	},
	onKill(attacker, victim) {
		loseTickets(teamOf[victim], CFG.killTickets)
	},
	winner(timeUp) {
		const { red, blue } = match.tickets
		if (!timeUp && red > 0 && blue > 0) {
			return null
		}
		return red === blue ? "draw" : red > blue ? "red" : "blue"
	},
	spawnPoint(id) {
		const team = teamOf[id]
		const { spawn } = profileOf(id)
		// 敵が踏み込んでいる拠点には出さない
		const usable = flags.filter((f) => f.owner === team && f.inside[enemyOf(team)].length === 0)
		if (spawn === "base" || usable.length === 0) {
			return null
		}
		if (spawn !== "auto") {
			const chosen = usable.find((f) => f.id === spawn)
			return chosen ? standAt(pick(chosen.spawns[team])) : null
		}
		const goals = flags.filter((f) => f.owner !== team)
		const gap = (f) => Math.min(...goals.map((g) => flatDistance(f.center, g.center)))
		const nearest = goals.length > 0 ? usable.reduce((a, b) => (gap(b) < gap(a) ? b : a)) : pick(usable)
		return standAt(pick(nearest.spawns[team]))
	},
	status() {
		return flags.flatMap((f, i) => {
			const side = TEAMS[f.owner] || NEUTRAL
			return [styled(`${i ? " " : ""}[${f.id}:${side.short}]`, side.color)]
		})
	},
	target(id) {
		const pos = api.getPosition(id)
		const goals = flags.filter((f) => f.owner !== teamOf[id])
		if (goals.length === 0) {
			return null
		}
		const flag = goals.reduce((a, b) => (flatDistance(b.center, pos) < flatDistance(a.center, pos) ? b : a))
		return { pos: [flag.center[0], flag.center[1] + 4, flag.center[2]], text: "拠点" + flag.id, color: (TEAMS[flag.owner] || NEUTRAL).color }
	},
	topText(id) {
		const flag = flags.find((f) => f.inside[teamOf[id]] && f.inside[teamOf[id]].includes(id))
		if (!flag) {
			return ""
		}
		const mine = flag.inside[teamOf[id]].length
		const enemy = flag.inside[enemyOf(teamOf[id])].length
		const percent = Math.abs(Math.round(flag.progress))
		const side = flag.progress > 0 ? TEAMS.red : flag.progress < 0 ? TEAMS.blue : NEUTRAL
		const state = flag.owner === teamOf[id] && percent === 100 && enemy === 0 ? "確保済み" : mine === enemy ? "交戦中" : mine > enemy ? "占領中" : "敵が占領中"
		const bars = Math.round(percent / 10)
		return [
			styled(`拠点${flag.id} ${state} `, "#ffffff"),
			styled(`[${"|".repeat(bars)}${".".repeat(10 - bars)}] ${percent}%`, side.color),
		]
	},
}
const MODES = { conquest }
const mode = MODES[CFG.mode]

const loseTickets = (team, amount) => {
	match.tickets[team] = Math.max(0, match.tickets[team] - amount)
}

const updateFlag = (flag) => {
	const inside = { red: [], blue: [] }
	for (const id of api.getPlayerIds()) {
		if (!teamOf[id] || !api.isAlive(id) || waitingDeploy.has(id) || callVehicle("isJetPilot", id)) {
			continue
		}
		const pos = api.getPosition(id)
		if (flatDistance(pos, flag.center) <= flag.radius && Math.abs(pos[1] - flag.center[1]) <= CFG.captureHeight) {
			inside[teamOf[id]].push(id)
		}
	}
	flag.inside = inside
	flag.progress = clamp(flag.progress + (inside.red.length - inside.blue.length) * CFG.captureRate, -100, 100)

	const before = flag.owner
	if (flag.progress >= 100) {
		flag.owner = "red"
	} else if (flag.progress <= -100) {
		flag.owner = "blue"
	} else if (before && flag.progress * TEAMS[before].side <= 0) {
		flag.owner = null
	}
	if (flag.owner === before) {
		return
	}
	paintFlag(flag)
	if (!flag.owner) {
		announce(`拠点${flag.id}が中立になった！`, NEUTRAL.color, "lowDrum1")
		return
	}
	const team = TEAMS[flag.owner]
	announce(`${team.name}が拠点${flag.id}を占領した！`, team.color, "trumpetFlare")
	for (const id of inside[flag.owner]) {
		addStats(id, { captures: 1, roundCaptures: 1, coins: CFG.coins.capture })
		say(id, `拠点${flag.id}の占領に貢献しました。コイン +${CFG.coins.capture}`, "#ffd27a")
	}
}
// 旗と台座の色を、持ち主に合わせて塗り替える。まだ読み込まれていない場所なら、次の秒にやり直す
const paintFlag = (flag) => {
	const { wool } = TEAMS[flag.owner] || NEUTRAL
	const [x, y, z] = [OX + flag.pos[0], OY + flag.pos[1], OZ + flag.pos[2]]
	if (flag.painted === wool || !api.isBlockInLoadedChunk(x, y, z) || !api.isBlockInLoadedChunk(x + 4, y + FLAG_POLE, z)) {
		return
	}
	api.setBlockRect([x + 1, y + FLAG_POLE - 2, z], [x + 4, y + FLAG_POLE, z], wool)
	for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
		api.setBlock(x + dx, y + 1, z + dz, wool)
	}
	flag.painted = wool
}

// ============================================================================
// 8. 試合の進行
// ============================================================================
const moveTo = (id, pos, facing) => {
	if (api.isAlive(id)) {
		api.setPosition(id, pos[0], pos[1], pos[2])
		api.setVelocity(id, 0, 0, 0)
	} else {
		api.forceRespawn(id, pos)
	}
	if (facing) {
		safe(() => api.setCameraDirection(id, facing))
	}
}
const baseSpawn = (team) => standAt(forTeam(team, pick(CFG.map.base.spawns)))
const facingEnemy = (team) => [TEAMS[team].side, 0, 0]

const enterLobby = (id) => {
	callVehicle("dismissJet", id)
	waitingDeploy.delete(id)
	setTeam(id, null)
	disarm(id)
	const profile = profileOf(id)
	Object.assign(profile, { shieldUntil: 0, outSince: null })
	api.setClientOption(id, "invincible", true)
	safe(() => api.removeEffect(id, "出撃シールド"))
	if (match.ready) {
		moveTo(id, lobbySpawn(), [0, 0, -1])
	}
	safe(() => api.setHealth(id, api.getClientOption(id, "maxHealth") || 100))
}

// 場に出た人へ、装備と短い無敵を与える
const deploy = (id, now) => {
	const profile = profileOf(id)
	waitingDeploy.delete(id)
	equip(id)
	profile.outSince = null
	profile.shieldUntil = now + CFG.spawnShieldSec * 1000
	api.setClientOption(id, "invincible", true)
	safe(() => api.applyEffect(id, "出撃シールド", CFG.spawnShieldSec * 1000, { icon: "HealthShield", displayName: "出撃シールド" }))
	safe(() => api.setCameraDirection(id, facingEnemy(teamOf[id])))
}
const endShield = (id) => {
	const profile = profileOf(id)
	if (profile.shieldUntil > 0) {
		profile.shieldUntil = 0
		api.setClientOption(id, "invincible", false)
		safe(() => api.removeEffect(id, "出撃シールド"))
	}
}
const joinMatch = (id, team, now) => {
	Object.assign(profileOf(id), { roundKills: 0, roundCaptures: 0 })
	setTeam(id, team)
	moveTo(id, baseSpawn(team))
	if (api.isAlive(id)) {
		api.setHealth(id, api.getClientOption(id, "maxHealth") || 100)
		deploy(id, now)
	} else {
		waitingDeploy.add(id)
	}
	say(id, `あなたは${TEAMS[team].name}です。矢印の拠点へ向かい、旗のそばに立って占領しましょう`, TEAMS[team].color)
}

const startMatch = (now) => {
	Object.assign(match, {
		phase: "playing", startAt: null, endsAt: now + CFG.matchSec * 1000, seconds: 0, emptySince: null,
		tickets: { red: CFG.initialTickets, blue: CFG.initialTickets }, hadPlayers: { red: false, blue: false },
	})
	clearPlacedBlocks()
	jetDesk.reset()
	mode.start()
	const first = Math.random() < 0.5 ? 0 : 1
	shuffled(api.getPlayerIds()).forEach((id, i) => safe(() => joinMatch(id, (i + first) % 2 ? "blue" : "red", now)))
	announce(`${mode.name} 開始！ 拠点を占領して相手のチケットを0にしよう`, "#ffd27a", "trumpetFlare")
}

const endMatch = (winner, now) => {
	Object.assign(match, { phase: "result", endsAt: now + CFG.resultSec * 1000 })
	match.result = winner === "draw" ? "引き分け" : TEAMS[winner].name + "の勝利"
	for (const id of api.getPlayerIds()) {
		if (!teamOf[id]) {
			continue
		}
		safe(() => {
			callVehicle("dismissJet", id)
			endShield(id)
			api.setClientOption(id, "invincible", true)
			const won = teamOf[id] === winner
			addStats(id, { coins: won ? CFG.coins.win : CFG.coins.join, wins: won ? 1 : 0 })
		})
	}
	saveAll()
	announce(match.result, winner === "draw" ? NEUTRAL.color : TEAMS[winner].color, "levelup")
	api.broadcastMessage(`残りチケット 赤 ${match.tickets.red} 対 青 ${match.tickets.blue}`, { color: "#d8e4ee" })
	const best = api.getPlayerIds().filter((id) => teamOf[id])
		.map((id) => ({ name: api.getEntityName(id), ...profileOf(id) }))
		.sort((a, b) => b.roundKills + b.roundCaptures * 2 - a.roundKills - a.roundCaptures * 2).slice(0, 3)
	best.forEach((p, i) => api.broadcastMessage(`${i + 1}位 ${p.name}  キル ${p.roundKills}  占領 ${p.roundCaptures}`, { color: "#ffd27a" }))
}

const returnToLobby = () => {
	Object.assign(match, { phase: "lobby", startAt: null, result: "" })
	mode.leave()
	jetDesk.reset()
	clearPlacedBlocks()
	for (const id of api.getPlayerIds()) {
		safe(() => enterLobby(id))
	}
}

const updateLobby = (now) => {
	if (!match.ready || builder.running) {
		match.startAt = null
		return
	}
	const count = api.getPlayerIds().length
	if (count < CFG.minPlayers) {
		match.startAt = null
	} else if (match.startAt === null) {
		match.startAt = now + CFG.lobbySec * 1000
	} else if (now >= match.startAt) {
		startMatch(now)
	} else if (match.startAt - now <= 5000) {
		api.getPlayerIds().forEach((id) => safe(() => api.playSound(id, "beep", 0.5, 1)))
	}
}

const updateMatch = (now) => {
	match.seconds++
	mode.second()
	for (const id of api.getPlayerIds()) {
		if (teamOf[id]) {
			safe(() => checkArea(id, now))
			safe(() => restoreSkillItem(id))
		}
	}
	const winner = mode.winner(now >= match.endsAt)
	if (winner) {
		endMatch(winner, now)
		return
	}
	// 片方のチームが全員抜けたら、残ったチームの勝ちにする
	const empty = ["red", "blue"].find((team) => match.hadPlayers[team] && teamMembers(team).length === 0)
	if (!empty) {
		match.emptySince = null
	} else if (match.emptySince === null) {
		match.emptySince = now
	} else if (now - match.emptySince >= CFG.emptyTeamSec * 1000) {
		endMatch(teamMembers(enemyOf(empty)).length > 0 ? enemyOf(empty) : "draw", now)
	}
}

// 戦場の外へ出た人を、警告してから自陣へ戻す
const checkArea = (id, now) => {
	const profile = profileOf(id)
	const pilot = callVehicle("isJetPilot", id)
	const pos = api.getPosition(id)
	if (!api.isAlive(id) || waitingDeploy.has(id) || inBattlefield(pos, pilot ? CFG.jetAreaMargin : 0)) {
		profile.outSince = null
		return
	}
	if (profile.outSince === null) {
		profile.outSince = now
	}
	const left = CFG.outOfAreaSec - Math.floor((now - profile.outSince) / 1000)
	if (left > 0 && !isBelowField(pos)) {
		api.sendFlyingMiddleMessage(id, [styled(`戦闘区域に戻ってください 残り${left}秒`, "#ff8f8f")], 100, 900)
		return
	}
	callVehicle("dismissJet", id)
	moveTo(id, baseSpawn(teamOf[id]))
	deploy(id, now)
	say(id, "戦闘区域を離れたため、自陣へ戻りました", "#ffcf6b")
}

// --- 倒した・攻撃した ---
const onKill = (attacker, victim) => {
	if (!playing() || !teamOf[attacker] || !teamOf[victim] || teamOf[attacker] === teamOf[victim]) {
		return
	}
	addStats(attacker, { kills: 1, roundKills: 1, coins: CFG.coins.kill })
	mode.onKill(attacker, victim)
}
const isDamageBlocked = (attacker, victim, now) => {
	if (!match.ready) {
		return false // 戦場が無いうちは、ふつうのワールドのまま
	}
	if (!playing() || !teamOf[victim] || now < profileOf(victim).shieldUntil) {
		return true
	}
	if (attacker === victim) {
		return false
	}
	if (!teamOf[attacker] || teamOf[attacker] === teamOf[victim]) {
		return true
	}
	endShield(attacker)
	return false
}

// --- 置いたブロックの管理 ---
const cellKey = (x, y, z) => x + "," + y + "," + z
const inProtectedArea = (x, y, z) =>
	match.ready && inBattlefield([x + 0.5, y, z + 0.5], 1) && y <= OY + CFG.map.lobby.y + 6
const canChangeBlock = (id, x, y, z, toBlock) => {
	if (!inProtectedArea(x, y, z) || (!playing() && isAdmin(id))) {
		return true
	}
	if (toBlock === "Air") {
		return placedBlocks.has(cellKey(x, y, z))
	}
	return playing() && CFG.placeableBlocks.includes(toBlock) && placedBlocks.size < CFG.maxPlacedBlocks
}
const clearPlacedBlocks = () => {
	for (const [x, y, z] of placedBlocks.values()) {
		safe(() => api.setBlock(x, y, z, "Air"))
	}
	placedBlocks.clear()
}

// ============================================================================
// 9. 兵器の出撃枠
// ============================================================================
// 兵器の種類ごとに1つ作る。戦車を足すときは createSortieDesk をもう1つ作り、globalThis に公開する
const createSortieDesk = ({ label, settings, zoneName, inZone }) => {
	const active = new Map() // 出撃中のプレイヤーID -> チーム
	const readyAt = new Map() // プレイヤーID -> 次に出撃できる時刻
	return {
		// 出撃できない理由。出撃できるなら ""
		refusal(id) {
			const team = teamOf[id]
			if (!match.ready) {
				return ""
			}
			if (!playing() || !team) {
				return `${label}は試合中だけ出撃できます`
			}
			const wait = Math.ceil(((readyAt.get(id) || 0) - api.now()) / 1000)
			if (wait > 0) {
				return `${label}を整備中です。残り${wait}秒`
			}
			if ([...active].filter(([other, side]) => other !== id && side === team).length >= settings.maxPerTeam) {
				return `${label}は1チーム同時に${settings.maxPerTeam}機までです`
			}
			return inZone(id, team) ? "" : `${label}は自陣の${zoneName}から出撃できます`
		},
		spawned(id) {
			if (teamOf[id]) {
				active.set(id, teamOf[id])
			}
		},
		lost(id, destroyed) {
			if (active.delete(id) && destroyed) {
				readyAt.set(id, api.now() + settings.lostCooldownSec * 1000)
			}
		},
		reset() {
			active.clear()
			readyAt.clear()
		},
	}
}
const jetDesk = createSortieDesk({
	label: "戦闘機", settings: CFG.jet, zoneName: "滑走路",
	inZone(id, team) {
		const { x1, x2, z1, z2 } = CFG.map.base.runway
		const [x, , z] = forTeam(team, toLocal(api.getPosition(id)))
		return !CFG.jet.runwayOnly || (x >= x1 - 2 && x <= x2 + 2 && z >= z1 - 8 && z <= z2 + 8)
	},
})
const launchJet = (id) => {
	const refusal = jetDesk.refusal(id)
	if (refusal) {
		say(id, refusal, "#ffcf6b")
	} else if (typeof globalThis.launchJetAt !== "function") {
		say(id, "戦闘機システム（jet_fighter.js）が入っていません", "#ffcf6b")
	} else {
		callVehicle("launchJetAt", id, standAt(forTeam(teamOf[id], CFG.map.base.jetPad)), facingEnemy(teamOf[id]))
	}
}

// 兵器コードから使う関数
globalThis.getWarTeam = (id) => teamOf[id]
globalThis.canSpawnWarJet = (id) => jetDesk.refusal(id) === ""
globalThis.getWarJetRefusal = (id) => jetDesk.refusal(id)
globalThis.onWarJetSpawned = (id) => jetDesk.spawned(id)
globalThis.onWarJetLost = (id, destroyed) => jetDesk.lost(id, destroyed)
globalThis.getWarHudRows = (id) => (playing() && teamOf[id] ? matchRows() : [])

// ============================================================================
// 10. 画面表示
// ============================================================================
// 前回と同じ内容なら送らない
const show = (id, key, value, send) => {
	const { shown } = profileOf(id)
	const text = JSON.stringify(value)
	if (shown[key] !== text) {
		shown[key] = text
		send(value)
	}
}
const showOption = (id, option, value) => show(id, option, value, (v) => api.setClientOption(id, option, v))

const matchRows = () => [
	["残り時間  " + clock(Math.max(0, Math.ceil((match.endsAt - api.now()) / 1000))), "#ffffff"],
	[`チケット  赤 ${match.tickets.red} 対 青 ${match.tickets.blue}`, "#ffffff"],
	[mode.status().map((part) => part.str).join(""), "#ffffff"],
]
const hudText = (id, now) => {
	const profile = profileOf(id)
	const line = (str, color) => styled(str + "\n", color || "#ffffff")
	const title = line("MODERN WARFARE", "#ffd27a")
	const coins = styled(`コイン  ${profile.coins}`, "#ffd86b")
	const kit = CLASSES[profile.classId].name
	if (builder.running) {
		return [title, line(`戦場を建築中  ${builder.percent()}%`), coins]
	}
	if (!match.ready) {
		return [title, line("戦場がまだありません"), line("管理者が !buildwar here で建築できます", "#c8d2dc"), coins]
	}
	if (match.phase === "result") {
		return [title, line(match.result, "#ffd27a"), line(`赤 ${match.tickets.red} 対 青 ${match.tickets.blue}`), coins]
	}
	if (!playing() || !teamOf[id]) {
		const count = api.getPlayerIds().length
		const state = match.startAt === null
			? `参加者を待っています  ${count} / ${CFG.minPlayers}`
			: `開始まで  ${Math.max(0, Math.ceil((match.startAt - now) / 1000))}秒`
		return [title, line(state), line("兵科  " + kit), line("!class で兵科を変更", "#c8d2dc"), line(`通算キル ${profile.kills}  占領 ${profile.captures}  勝利 ${profile.wins}`), coins]
	}
	const team = TEAMS[teamOf[id]]
	const { red, blue } = match.tickets
	return [
		title,
		line("残り時間  " + clock(Math.max(0, Math.ceil((match.endsAt - now) / 1000)))),
		styled("赤 ", TEAMS.red.color), styled(String(red), TEAMS.red.color), styled("  対  ", "#ffffff"), line(`青 ${blue}`, TEAMS.blue.color),
		...mode.status(), line(""),
		line(`${team.name}  ${kit}`, team.color),
		line(`キル ${profile.roundKills}  占領 ${profile.roundCaptures}`),
		coins,
	]
}
const LEADERBOARD = {
	name: { displayName: "名前", sortPriority: 0 },
	team: { displayName: "チーム", sortPriority: 1 },
	kit: { displayName: "兵科", sortPriority: 2 },
	kills: { displayName: "キル", sortPriority: 3 },
	captures: { displayName: "占領", sortPriority: 4 },
	wins: { displayName: "勝利", sortPriority: 5 },
	coins: { displayName: "コイン", sortPriority: 6 },
}
const updateScreen = (id, now) => {
	const profile = profileOf(id)
	const active = playing() && !!teamOf[id]
	if (callVehicle("isJetPilot", id)) {
		delete profile.shown.RightInfoText // 操縦中は戦闘機側が使う。降りたら書き直す
	} else {
		showOption(id, "RightInfoText", hudText(id, now))
	}
	showOption(id, "middleTextTop", active ? mode.topText(id) : "")
	showOption(id, "middleTextUpper", match.phase === "result" ? match.result : "")
	const target = active && api.isAlive(id) ? mode.target(id) : null
	show(id, "arrow", target, (goal) => {
		if (goal) {
			api.setDirectionArrow(id, ARROW_ID, goal.pos, goal.text, true, { color: goal.color })
		} else {
			api.clearDirectionArrow(id, ARROW_ID)
		}
	})
	// 試合中はその試合の成績、ロビーでは通算の成績を並べる
	const team = TEAMS[teamOf[id]]
	const values = {
		team: team ? team.short : "-", kit: CLASSES[profile.classId].name,
		kills: team ? profile.roundKills : profile.kills, captures: team ? profile.roundCaptures : profile.captures,
		wins: profile.wins, coins: profile.coins,
	}
	show(id, "board", values, (v) => api.setTargetedPlayerSettingForEveryone(id, "lobbyLeaderboardValues", v, true))
}

// ============================================================================
// 11. NPC
// ============================================================================
const npcs = [
	{ key: "lobby", name: "装備・兵科NPC", prompt: "兵科を選ぶ", pos: [0, CFG.map.lobby.y + 1, -7], face: [0, 0, 1], action: "class" },
	...["red", "blue"].flatMap((team) => [
		{ key: team + "Class", name: "装備・兵科NPC", prompt: "兵科を選ぶ", pos: forTeam(team, CFG.map.base.classNpc), face: [-TEAMS[team].side, 0, 0], action: "class" },
		{ key: team + "Jet", name: "戦闘機 出撃受付", prompt: "戦闘機で出撃する", pos: forTeam(team, CFG.map.base.jetNpc), face: [0, 0, TEAMS[team].side], action: "jet" },
	]),
].map((npc) => ({ ...npc, id: null, retryAt: 0 }))
let npcsDirty = false
let npcsSavedAt = 0

const createNpcs = (now) => {
	for (const npc of npcs) {
		if (npc.id !== null || now < npc.retryAt) {
			continue
		}
		npc.retryAt = now + 5000
		const id = api.attemptCreateMeshEntity("Person", { size: 1, pose: "standing", textures: { head: "general" } }, npc.name)
		if (id === null || id === undefined) {
			continue
		}
		npc.id = id
		npcsDirty = true
		const [x, y, z] = standAt(npc.pos)
		api.setPosition(id, x, y, z)
		api.setTargetedPlayerSettingForEveryone(id, "lockHeadToBody", true, true)
		api.setEntityRotation(id, 0, Math.atan2(npc.face[0], npc.face[2]), 0)
		api.setTargetedPlayerSettingForEveryone(id, "canAttack", false, true)
		api.setTargetedPlayerSettingForEveryone(id, "interactable", true, true)
		api.setTargetedPlayerSettingForEveryone(id, "interactionPrompt", npc.prompt, true)
	}
}
const removeNpcs = () => {
	for (const npc of npcs) {
		const { id } = npc
		npc.id = null
		if (id !== null) {
			safe(() => api.deleteMeshEntity(id))
		}
	}
	npcsDirty = true
}
// World Code を保存し直すと、変数は消えるのに NPC だけ残ることがある。IDを控えておき、次の起動時に消す
const saveNpcIds = (now) => {
	npcsDirty = false
	npcsSavedAt = now
	safe(() => api.setLobbyDbValue(DB_ENTITIES, JSON.stringify({ t: now, ids: npcs.map((n) => n.id).filter((id) => id !== null) })))
}
const removeOldNpcs = (now) => {
	const saved = safe(() => JSON.parse(api.getLobbyDbValue(DB_ENTITIES) || "null"), null)
	// 古い記録は別の起動のもので、IDが別の物を指しうるので使わない
	if (saved && Array.isArray(saved.ids) && now - saved.t < 180000) {
		saved.ids.forEach((id) => safe(() => api.deleteMeshEntity(id)))
	}
}
const useNpc = (id, npc, now) => {
	if (npc.action === "class") {
		api.openShop(id, false, SHOP_CLASS)
		return
	}
	// 押しっぱなしで何度も呼ばれるので、1秒に1回だけ受け付ける
	const profile = profileOf(id)
	if (now >= profile.npcReadyAt) {
		profile.npcReadyAt = now + 1000
		launchJet(id)
	}
}

// ============================================================================
// 12. 戦場の設計図
// ============================================================================
// [x1, y1, z1, x2, y2, z2, ブロック] を並べる。座標は origin からのずれで、y = 0 が地面のブロック
const createPlan = () => {
	const jobs = []
	const { halfX, halfZ, clearHeight, lobby, base } = CFG.map
	const fill = (x1, y1, z1, x2, y2, z2, block) =>
		jobs.push([Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2), Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2), block])
	// 中央を軸に180度回した場所にも同じ物を作り、両チームの条件をそろえる
	const both = (x1, y1, z1, x2, y2, z2, block, blueBlock) => {
		fill(x1, y1, z1, x2, y2, z2, block)
		fill(-x1, y1, -z1, -x2, y2, -z2, blueBlock || block)
	}
	const walls = (put, x1, y1, z1, x2, y2, z2, block, blueBlock) => {
		put(x1, y1, z1, x2, y2, z1, block, blueBlock)
		put(x1, y1, z2, x2, y2, z2, block, blueBlock)
		put(x1, y1, z1, x1, y2, z2, block, blueBlock)
		put(x2, y1, z1, x2, y2, z2, block, blueBlock)
	}
	const SANDBAG = "Sandstone"
	const sandbags = (put, x1, z1, x2, z2, y = 1) => {
		put(x1, y, z1, x2, y, z2, SANDBAG)
		// 両端を1段高くして、隠れる所と撃つ所を作る
		put(x1, y + 1, z1, x1, y + 1, z1, "Smooth Sandstone")
		put(x2, y + 1, z2, x2, y + 1, z2, "Smooth Sandstone")
	}
	// 1段ずつ跳んで上る階段。dx, dz の向きへ steps 段
	const stairs = (put, x, y, z, dx, dz, steps, block) => {
		for (let i = 0; i < steps; i++) {
			put(x + dx * i, y, z + dz * i, x + dx * i, y + i, z + dz * i, block)
		}
	}
	const circle = (put, cx, cz, r, y, block) => {
		for (let dz = -r; dz <= r; dz++) {
			const w = Math.round(Math.sqrt(r * r - dz * dz))
			put(cx - w, y, cz + dz, cx + w, y, cz + dz, block)
		}
	}

	const ground = () => {
		// 空にする作業は、4段ずつに分けて軽くする
		for (let y = 1; y <= clearHeight; y += 4) {
			fill(-halfX, y, -halfZ, halfX, Math.min(y + 3, clearHeight), halfZ, "Air")
		}
		fill(-halfX, -3, -halfZ, halfX, -1, halfZ, "Dirt")
		fill(-halfX, 0, -halfZ, halfX, 0, halfZ, "Grass Block")
		// 外周の壁
		walls(fill, -halfX, 1, -halfZ, halfX, 5, halfZ, "Stone Bricks")
		walls(fill, -halfX, 6, -halfZ, halfX, 6, halfZ, "Light Gray Concrete")
		// 基地から中央へ、中央から各拠点への道
		both(-64, 0, -2, -21, 0, 2, "Gravel")
		both(-52, 0, -24, -49, 0, -2, "Gravel")
		both(-31, 0, -21, -29, 0, -3, "Gravel")
	}

	// 赤の基地と、反対側の青の基地
	const bases = () => {
		both(-89, 0, -36, -65, 0, 52, "Light Gray Concrete")
		// 正面の低い壁。中央の門と、滑走路の前は開けておく
		for (const [z1, z2] of [[-59, -30], [-26, -5], [5, 36]]) {
			both(-64, 1, z1, -64, 3, z2, "White Concrete")
			both(-64, 4, z1, -64, 4, z2, "Red Concrete", "Blue Concrete")
		}
		both(-64, 1, 53, -64, 3, 59, "White Concrete")
		both(-64, 4, 53, -64, 4, 59, "Red Concrete", "Blue Concrete")
		sandbags(both, -61, -7, -61, -4)
		sandbags(both, -61, 4, -61, 7)

		// 司令部（復活する建物）
		both(-88, 0, -10, -74, 0, 10, "Smooth Stone")
		walls(both, -88, 1, -10, -74, 5, 10, "White Concrete")
		walls(both, -88, 6, -10, -74, 6, 10, "Red Concrete", "Blue Concrete")
		both(-88, 6, -10, -74, 6, 10, "Red Concrete", "Blue Concrete")
		both(-87, 6, -9, -75, 6, 9, "Light Gray Concrete")
		walls(both, -88, 7, -10, -74, 7, 10, "Stone Bricks")
		both(-74, 1, -2, -74, 3, 2, "Air")
		both(-84, 1, -10, -82, 3, -10, "Air")
		both(-84, 1, 10, -82, 3, 10, "Air")
		for (const z of [-7, 5]) {
			both(-74, 2, z, -74, 3, z + 2, "Glass")
		}
		both(-86, 0, -1, -75, 0, 1, "Red Concrete", "Blue Concrete")
		for (const z of [-8, 8]) {
			both(-87, 1, z, -87, 2, z, "Crate")
			both(-81, 5, z, -81, 5, z, "Glow Lamp")
		}
		const [nx, , nz] = base.classNpc
		both(nx, 1, nz, nx, 1, nz, "Red Concrete", "Blue Concrete")

		// 滑走路
		const { x1, x2, z1, z2 } = base.runway
		both(x1, 0, z1, x2, 0, z2, "Black Concrete")
		both(x1, 0, z1 - 1, x2, 0, z1 - 1, "Yellow Concrete")
		both(x1, 0, z2 + 1, x2, 0, z2 + 1, "Yellow Concrete")
		const mid = Math.floor((z1 + z2) / 2)
		for (let x = x1 + 6; x < x2 - 4; x += 5) {
			both(x, 0, mid, x + 2, 0, mid + 1, "White Concrete")
		}
		for (const z of [z1 + 1, z1 + 3, z2 - 3, z2 - 1]) {
			both(x1 + 1, 0, z, x1 + 3, 0, z, "White Concrete")
			both(x2 - 3, 0, z, x2 - 1, 0, z, "White Concrete")
		}
		const [jx, , jz] = base.jetNpc
		both(jx - 1, 1, jz, jx + 1, 1, jz, "Yellow Concrete")

		// 管制塔
		walls(both, -88, 1, 28, -84, 9, 32, "White Concrete")
		both(-89, 10, 27, -83, 10, 33, "Light Gray Concrete")
		walls(both, -88, 11, 28, -84, 12, 32, "Glass")
		both(-89, 13, 27, -83, 13, 33, "Red Concrete", "Blue Concrete")
		both(-86, 14, 30, -86, 17, 30, "Block of Iron")

		// 車両出撃エリア
		both(-87, 0, -34, -70, 0, -18, "Gray Concrete")
		for (const x of [-87, -81, -76, -70]) {
			both(x, 0, -34, x, 0, -18, "Yellow Concrete")
		}
		for (const x of [-87, -70]) {
			both(x, 1, -34, x, 5, -34, "Block of Iron")
			both(x, 1, -26, x, 5, -26, "Block of Iron")
		}
		both(-88, 6, -35, -69, 6, -25, "Green Concrete")
		both(-68, 1, -34, -67, 2, -30, "Crate")
	}

	// 四角い建物。windows と doors は壁に開け、ruin のときは角と屋根を崩す
	const house = (x1, z1, x2, z2, floors, wall, ruin) => {
		const cx = Math.floor((x1 + x2) / 2)
		const cz = Math.floor((z1 + z2) / 2)
		fill(x1, 0, z1, x2, 0, z2, "Smooth Stone")
		for (let f = 0; f < floors; f++) {
			const y = f * 5
			walls(fill, x1, y + 1, z1, x2, y + 4, z2, wall)
			fill(x1, y + 5, z1, x2, y + 5, z2, "Light Gray Concrete")
			// 窓。1階は撃ち合える高さの穴、2階から上も同じ並び
			for (let x = x1 + 2; x <= x2 - 3; x += 4) {
				fill(x, y + 2, z1, x + 1, y + 3, z1, "Air")
				fill(x, y + 2, z2, x + 1, y + 3, z2, "Air")
			}
			for (let z = z1 + 2; z <= z2 - 3; z += 4) {
				fill(x1, y + 2, z, x1, y + 3, z + 1, "Air")
				fill(x2, y + 2, z, x2, y + 3, z + 1, "Air")
			}
			// 上の階への階段。1階ごとに置く側を変え、頭がぶつからないよう天井を開ける
			const sz = f % 2 ? z2 - 1 : z1 + 1
			fill(x1 + 3, y + 5, sz, x1 + 6, y + 5, sz, "Air")
			stairs(fill, x1 + 3, y + 1, sz, 1, 0, 4, "Stone Bricks")
		}
		// 出入口は四方に開け、袋小路を作らない
		fill(cx, 1, z1, cx + 1, 3, z1, "Air")
		fill(cx, 1, z2, cx + 1, 3, z2, "Air")
		fill(x1, 1, cz, x1, 3, cz + 1, "Air")
		fill(x2, 1, cz, x2, 3, cz + 1, "Air")
		const top = floors * 5
		if (!ruin) {
			walls(fill, x1, top + 1, z1, x2, top + 1, z2, wall)
			return
		}
		fill(x2 - 2, top - 2, z2 - 3, x2, top, z2, "Air")
		fill(x2 - 1, top - 4, z2 - 1, x2, top - 3, z2, "Air")
		fill(x1, top - 1, z2 - 2, x1 + 1, top, z2, "Air")
		fill(x2 - 2, top - 1, z1, x2, top, z1 + 1, "Air")
		fill(x2 - 1, 1, z2 + 1, x2 + 1, 1, z2 + 2, "Cracked Stone Bricks")
		fill(x2, 2, z2 + 1, x2, 2, z2 + 1, "Messy Stone")
		fill(cx + 3, 1, cz - 1, cx + 3, 1, cz, "Cracked Stone Bricks")
	}

	const flagStand = ({ pos: [x, y, z] }) => {
		fill(x - 1, y, z - 1, x + 1, y, z + 1, "Smooth Stone")
		fill(x, y + 1, z, x, y + FLAG_POLE, z, "Block of Iron")
	}

	// 拠点A : 市街地廃墟
	const city = () => {
		const { pos: [cx, , cz], radius } = CFG.map.flags[0]
		fill(-62, 0, -57, -18, 0, -10, "Gray Concrete")
		circle(fill, cx, cz, radius, 0, "Stone Bricks")
		house(-61, -54, -51, -44, 2, "White Concrete", false)
		house(-46, -56, -35, -46, 2, "Bricks", true)
		house(-29, -54, -19, -44, 3, "Light Gray Concrete", false)
		house(-61, -37, -52, -26, 1, "Brown Concrete", true)
		house(-28, -37, -19, -27, 2, "White Concrete", true)
		house(-60, -19, -50, -11, 1, "Bricks", true)
		house(-45, -20, -34, -11, 2, "Light Gray Concrete", false)
		house(-29, -19, -19, -11, 1, "Brown Concrete", true)
		// 広場を囲む土嚢と、崩れた壁
		sandbags(fill, cx - 7, cz - 2, cx - 7, cz + 2)
		sandbags(fill, cx + 7, cz - 2, cx + 7, cz + 2)
		sandbags(fill, cx - 2, cz - 7, cx + 2, cz - 7)
		sandbags(fill, cx - 2, cz + 7, cx + 2, cz + 7)
		fill(cx - 4, 1, cz + 3, cx - 4, 2, cz + 4, "Cracked Stone Bricks")
		fill(cx + 4, 1, cz - 4, cx + 4, 2, cz - 3, "Cracked Stone Bricks")
		// 路地の荷物
		for (const [x, z] of [[-49, -50], [-32, -51], [-49, -15], [-31, -14], [-24, -41], [-56, -41]]) {
			fill(x, 1, z, x + 1, 2, z, "Crate")
			fill(x, 1, z + 1, x, 1, z + 1, "Hollow Crate")
		}
	}

	// 拠点B : 中央司令基地
	const command = () => {
		fill(-21, 0, -21, 21, 0, 21, "Light Gray Concrete")
		// ヘリポート
		circle(fill, 0, 0, 10, 0, "Yellow Concrete")
		circle(fill, 0, 0, 9, 0, "Gray Concrete")
		fill(-5, 0, -5, -4, 0, 5, "White Concrete")
		fill(4, 0, -5, 5, 0, 5, "White Concrete")
		fill(-3, 0, -1, 3, 0, 1, "White Concrete")
		// 周囲の低い壁。各辺の中央と、角の近くを開ける
		for (const [a, b] of [[-15, -5], [5, 15]]) {
			fill(a, 1, -21, b, 2, -21, "Stone Bricks")
			fill(a, 1, 21, b, 2, 21, "Stone Bricks")
			fill(-21, 1, a, -21, 2, b, "Stone Bricks")
			fill(21, 1, a, 21, 2, b, "Stone Bricks")
		}
		// 南北の指揮所。屋上へ上がれる
		both(-7, 0, -19, 7, 0, -13, "Smooth Stone")
		walls(both, -7, 1, -19, 7, 4, -13, "White Concrete")
		both(-7, 5, -19, 7, 5, -13, "Green Concrete")
		walls(both, -7, 6, -19, 7, 6, -13, SANDBAG)
		both(-1, 1, -13, 1, 3, -13, "Air")
		both(-1, 1, -19, 1, 3, -19, "Air")
		both(-7, 1, -17, -7, 3, -16, "Air")
		both(-5, 2, -13, -3, 3, -13, "Air")
		both(3, 2, -13, 5, 3, -13, "Air")
		stairs(both, 12, 1, -16, -1, 0, 5, "Stone Bricks")
		both(7, 6, -16, 7, 6, -16, "Air")
		// 四隅の見張り台
		for (const [x, z] of [[-18, -18], [-18, 18]]) {
			for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) {
				both(x + dx, 1, z + dz, x + dx, 7, z + dz, "Block of Iron")
			}
			both(x - 2, 7, z - 2, x + 2, 7, z + 2, "Green Concrete")
			walls(both, x - 2, 8, z - 2, x + 2, 8, z + 2, SANDBAG)
			const inward = z > 0 ? -1 : 1
			// 塔の内側の縁へ、広場の側から上る
			stairs(both, x + 2, 1, z + inward * 9, 0, -inward, 7, "Stone Bricks")
			both(x + 2, 8, z + inward * 2, x + 2, 8, z + inward * 2, "Air")
		}
		// コンテナと土嚢
		both(-14, 1, 3, -12, 2, 7, "Orange Concrete")
		both(-14, 1, -7, -12, 2, -4, "Green Concrete")
		sandbags(both, -8, -2, -8, 2)
		sandbags(both, -5, 8, -2, 8)
		sandbags(both, 2, 8, 5, 8)
	}

	// 拠点C : 丘陵通信基地。6段の高台
	const hill = () => {
		const { pos: [cx, , cz], radius } = CFG.map.flags[2]
		HILL_RADII.forEach((r, i) => {
			for (const [w, d] of hillSpans(r)) {
				fill(cx - w, i + 1, cz - d, cx + w, i + 1, cz + d, i > 3 ? "Rocky Dirt" : "Grass Block")
			}
		})
		const top = HILL_RADII.length
		circle(fill, cx, cz, radius, top, "Andesite Bricks")
		sandbags(fill, cx - 9, cz - 3, cx - 9, cz + 3, top + 1)
		sandbags(fill, cx + 9, cz - 3, cx + 9, cz + 3, top + 1)
		sandbags(fill, cx - 3, cz - 9, cx + 2, cz - 9, top + 1)
		sandbags(fill, cx - 3, cz + 9, cx + 2, cz + 9, top + 1)
		fill(cx - 4, top + 1, cz - 4, cx - 3, top + 2, cz - 4, "Stone")
		fill(cx + 4, top + 1, cz + 4, cx + 5, top + 2, cz + 4, "Stone")
		// 通信塔。北東の縁に立てる
		const [tx, tz] = [cx + 7, cz - 7]
		for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
			fill(tx + dx, top - 2, tz + dz, tx + dx, top + 14, tz + dz, "Block of Iron")
		}
		for (let y = top + 4; y <= top + 14; y += 5) {
			fill(tx - 1, y, tz - 1, tx + 1, y, tz + 1, "White Concrete")
		}
		fill(tx, top + 15, tz, tx, top + 19, tz, "Red Concrete")
		fill(tx - 2, top + 12, tz, tx - 2, top + 13, tz, "White Concrete")
		fill(tx + 2, top + 9, tz, tx + 2, top + 10, tz, "White Concrete")
		// 斜面の岩場
		for (const [dx, dz, block] of [[-15, -6, "Stone"], [-17, 5, "Messy Stone"], [-6, -16, "Andesite"], [8, 16, "Stone"], [16, 5, "Andesite"], [15, -7, "Messy Stone"], [-7, 15, "Stone"]]) {
			const y = hillHeight(cx + dx, cz + dz)
			fill(cx + dx, y, cz + dz, cx + dx + 2, y + 2, cz + dz + 1, block)
			fill(cx + dx + 1, y + 3, cz + dz, cx + dx + 1, y + 3, cz + dz + 1, block)
		}
	}

	// 拠点の間の平地に置く遮蔽物
	const midfield = () => {
		for (const [x, z] of [[-46, 6], [-38, 14], [-52, 20], [-30, 24], [-44, 32], [-22, 38], [-10, 30], [-34, 46], [-16, 52], [2, 40]]) {
			sandbags(both, x, z, x + 4, z)
		}
		for (const [x, z] of [[-56, 10], [-40, 24], [-26, 14], [-20, 30], [-50, 34], [-6, 46], [-28, 54], [8, 52]]) {
			both(x, 1, z, x + 2, 1, z + 2, "Messy Stone")
			both(x, 2, z, x + 1, 3, z + 1, "Stone")
		}
		for (const [x, z] of [[-30, 6], [-44, 26], [-12, 38]]) {
			both(x, 1, z, x + 5, 3, z + 1, "Gray Concrete")
			both(x, 2, z, x + 1, 2, z + 1, "Air")
		}
		for (const [x, z] of [[-34, 34], [-30, 56], [-26, 33], [-56, 28], [-4, 54]]) {
			both(x, 1, z, x, 5, z, "Maple Log")
			both(x - 2, 5, z - 2, x + 2, 6, z + 2, "Maple Leaves")
			both(x - 1, 7, z - 1, x + 1, 7, z + 1, "Maple Leaves")
		}
	}

	// 上空ロビー
	const skyLobby = () => {
		const { y, half } = lobby
		fill(-half, y + 1, -half, half, y + 5, half, "Air")
		fill(-half, y, -half, half, y, half, "Light Gray Concrete")
		fill(-half + 1, y, -half + 1, half - 1, y, half - 1, "Glass")
		walls(fill, -half, y + 1, -half, half, y + 4, half, "Glass")
		fill(-half, y + 5, -half, half, y + 5, half, "Glass")
		for (const x of [-half, half]) {
			for (const z of [-half, half]) {
				fill(x, y + 1, z, x, y + 5, z, x < 0 ? "Red Concrete" : "Blue Concrete")
			}
		}
		fill(-1, y, -7, 1, y, -7, "Light Gray Concrete")
		fill(0, y + 1, -7, 0, y + 1, -7, "Yellow Concrete")
		fill(-3, y, 0, 3, y, 5, "Light Gray Concrete")
	}

	ground()
	bases()
	city()
	hill()
	command()
	midfield()
	CFG.map.flags.forEach(flagStand)
	skyLobby()
	return jobs
}
const HILL_RADII = [22, 20, 18, 16, 14, 12]
// 半径 r の八角形を、3つの長方形で表す（中心からの半分の長さ）
const hillSpans = (r) => [[r, Math.round(r * 0.41)], [Math.round(r * 0.71), Math.round(r * 0.71)], [Math.round(r * 0.41), r]]
const hillHeight = (x, z) => {
	const [cx, , cz] = CFG.map.flags[2].pos
	return HILL_RADII.filter((r) => hillSpans(r).some(([w, d]) => Math.abs(x - cx) <= w && Math.abs(z - cz) <= d)).length
}

// ============================================================================
// 13. 建築（数tickに分けて進める）
// ============================================================================
const CHUNK = 32
const builder = {
	running: false,
	jobs: [],
	next: 0,
	by: null, // 建築を始めた管理者。遠い場所を読み込ませるため、作業場所の上空へ連れていく
	plan: null, // 確認待ちの建築 { word, origin, until }
	waitTicks: 0,
	saidPercent: 0,
	percent: () => Math.floor((builder.next / Math.max(1, builder.jobs.length)) * 100),
}
// 読み込みの単位（32ブロック四方）で切り分け、同じ場所の作業をまとめる。順番は同じ場所の中で保たれる
const splitJobs = (plan) => {
	const groups = new Map()
	for (const [x1, y1, z1, x2, y2, z2, block] of plan) {
		const lo = [OX + x1, OY + y1, OZ + z1]
		const hi = [OX + x2, OY + y2, OZ + z2]
		const [cx1, cy1, cz1] = lo.map((v) => Math.floor(v / CHUNK))
		const [cx2, cy2, cz2] = hi.map((v) => Math.floor(v / CHUNK))
		for (let cx = cx1; cx <= cx2; cx++) {
			for (let cz = cz1; cz <= cz2; cz++) {
				for (let cy = cy1; cy <= cy2; cy++) {
					const corner = [cx * CHUNK, cy * CHUNK, cz * CHUNK]
					const from = lo.map((v, i) => Math.max(v, corner[i]))
					const to = hi.map((v, i) => Math.min(v, corner[i] + CHUNK - 1))
					const key = cx + "," + cz
					if (!groups.has(key)) {
						groups.set(key, { cx, cz, jobs: [] })
					}
					groups.get(key).jobs.push({ from, to, block, size: to.reduce((n, v, i) => n * (v - from[i] + 1), 1) })
				}
			}
		}
	}
	// 隣へ隣へと進むよう、列ごとに向きを変えて並べる
	return [...groups.values()]
		.sort((a, b) => a.cx - b.cx || (a.cx % 2 ? b.cz - a.cz : a.cz - b.cz))
		.flatMap((group) => group.jobs)
}

const groundUnder = (id) => api.getBlockCoordinatesPlayerStandingOn(id)[0] || api.getPosition(id).map((v, i) => Math.floor(v) - (i === 1 ? 1 : 0))
// !buildwar は CFG.map.origin に、!buildwar here は足元の地面に建てる。どちらも2回目の入力で始まる
const requestBuild = (id, now, typed) => {
	const word = typed.toLowerCase() === "here" ? "here" : ""
	if (!isAdmin(id)) {
		say(id, "この命令は管理者だけが使えます。CFG.admins に名前を追加してください", "#ff8f8f")
		return
	}
	if (builder.running) {
		say(id, `建築中です。${builder.percent()}%`)
		return
	}
	if (match.phase !== "lobby") {
		say(id, "試合中は建築できません。!warend で試合を終えてから入力してください", "#ffcf6b")
		return
	}
	const { plan } = builder
	if (!plan || plan.word !== word || now > plan.until) {
		const origin = word === "here" ? groundUnder(id) : CFG.map.origin
		const { halfX, halfZ, clearHeight } = CFG.map
		builder.plan = { word, origin, until: now + 30000 }
		const range = (i, below, above) => `${origin[i] - below} から ${origin[i] + above}`
		say(id, `x ${range(0, halfX, halfX)}、z ${range(2, halfZ, halfZ)}、高さ ${range(1, 3, clearHeight)} と、上空のロビーを作り替えます。この中の今のブロックは消えます`, "#ffcf6b")
		say(id, `よければ30秒以内に、もう一度 !buildwar${word ? " " + word : ""} と入力してください`, "#ffcf6b")
		if (!word) {
			const [x, y, z] = groundUnder(id)
			say(id, `あなたの足元の地面は x ${x}, y ${y}, z ${z} です。ここを戦場の中心と地面の高さにするなら !buildwar here を使ってください`)
		}
		return
	}
	setOrigin(plan.origin)
	Object.assign(builder, { running: true, by: id, jobs: splitJobs(createPlan()), next: 0, waitTicks: 0, saidPercent: 0, plan: null })
	match.ready = false
	safe(() => api.deleteLobbyDbValue(DB_BUILT))
	removeNpcs()
	flags.forEach((flag) => (flag.painted = ""))
	// 作業場所の上空に浮かせておく
	callVehicle("dismissJet", id)
	api.setClientOptions(id, { invincible: true, gravityMultiplier: 0 })
	announce("戦場の建築を始めます", "#ffd27a", "trumpetNote1")
}

const tickBuilder = (now) => {
	let blocks = 0
	for (let n = 0; n < CFG.build.rectsPerTick && builder.next < builder.jobs.length; n++) {
		const job = builder.jobs[builder.next]
		if (!api.isBlockInLoadedChunk(job.from[0], job.from[1], job.from[2])) {
			loadPlace(job)
			return
		}
		if (blocks > 0 && (blocks + job.size > CFG.build.blocksPerTick || api.isNearInterrupt())) {
			break
		}
		api.setBlockRect(job.from, job.to, job.block)
		blocks += job.size
		builder.next++
		builder.waitTicks = 0
	}
	const percent = builder.percent()
	if (percent >= builder.saidPercent + 20 && percent < 100) {
		builder.saidPercent = percent
		api.broadcastMessage(`戦場を建築中 ${percent}%`, { color: "#d8e4ee" })
	}
	if (builder.next >= builder.jobs.length) {
		finishBuild(now)
	}
}
// 作業場所がまだ読み込まれていなければ、管理者をその上空へ連れていって待つ
const loadPlace = (job) => {
	builder.waitTicks++
	api.getBlock(job.from[0], job.from[1], job.from[2])
	if (!api.playerIsInGame(builder.by)) {
		builder.by = api.getPlayerIds().find(isAdmin) || null
		if (builder.by) {
			api.setClientOptions(builder.by, { invincible: true, gravityMultiplier: 0 })
		}
	}
	if (builder.by && api.isAlive(builder.by) && builder.waitTicks % 5 === 1) {
		const x = Math.floor(job.from[0] / CHUNK) * CHUNK + CHUNK / 2
		const z = Math.floor(job.from[2] / CHUNK) * CHUNK + CHUNK / 2
		api.setPosition(builder.by, x, clamp(job.from[1] + 20, OY + CFG.map.clearHeight + 2, OY + CFG.map.lobby.y - 3), z)
		api.setVelocity(builder.by, 0, 0, 0)
	}
	if (builder.waitTicks === 400 && builder.by) {
		say(builder.by, "この場所の読み込みを待っています。続くときは World Code を保存し直してから、もう一度 !buildwar を試してください", "#ffcf6b")
	}
}
// 建て終えた場所の記録（版,x,y,z）。版が違えば、建て直すまで試合を始めない
const loadBuiltPlace = () => {
	const [version, ...origin] = String(safe(() => api.getLobbyDbValue(DB_BUILT), null)).split(",").map(Number)
	match.ready = version === MAP_VERSION && origin.length === 3 && origin.every(Number.isInteger)
	if (match.ready) {
		setOrigin(origin)
	}
}
const finishBuild = () => {
	if (builder.by && api.playerIsInGame(builder.by)) {
		safe(() => api.setClientOptionToDefault(builder.by, "gravityMultiplier"))
	}
	Object.assign(builder, { running: false, jobs: [], next: 0 })
	match.ready = true
	safe(() => api.setLobbyDbValue(DB_BUILT, [MAP_VERSION, OX, OY, OZ].join(",")))
	announce("戦場が完成しました。ロビーへ移動します", "#ffd27a", "levelup")
	for (const id of api.getPlayerIds()) {
		safe(() => enterLobby(id))
	}
}

// ============================================================================
// 14. 毎tickの処理
// ============================================================================
const PLAYER_OPTIONS = {
	secsToRespawn: CFG.respawnSec,
	autoRespawn: true,
	respawnButtonText: "出撃する",
	canCraft: false,
	showKillfeed: true,
	lobbyLeaderboardInfo: LEADERBOARD,
}
const setUpPlayer = (id, now) => {
	const profile = loadProfile(id)
	api.setClientOptions(id, PLAYER_OPTIONS)
	markShopChoice(id, SHOP_CLASS, CLASSES, profile.classId)
	markShopChoice(id, SHOP_SPAWN, SPAWN_CHOICES, profile.spawn)
	if (!match.ready) {
		return
	}
	if (playing()) {
		joinMatch(id, smallerTeam(), now)
	} else {
		enterLobby(id)
		say(id, "MODERN WARFARE へようこそ。NPC か !class で兵科を選んで待ちましょう", "#ffd27a")
	}
}
// World Code の保存直後や、サーバーの起動時に1回だけ動く
const startUp = (now) => {
	started = true
	safe(createShops)
	removeOldNpcs(now)
	loadBuiltPlace()
	for (const id of api.getPlayerIds()) {
		safe(() => setUpPlayer(id, now))
	}
}

const everySecond = (now) => {
	if (match.phase === "lobby") {
		updateLobby(now)
	} else if (playing()) {
		updateMatch(now)
	} else if (now >= match.endsAt) {
		returnToLobby()
	}
	if (match.ready) {
		safe(() => createNpcs(now))
		flags.forEach((flag) => safe(() => paintFlag(flag)))
	}
	if (npcsDirty || now - npcsSavedAt > 60000) {
		saveNpcIds(now)
	}
	for (const id of api.getPlayerIds()) {
		safe(() => updateScreen(id, now))
	}
	if (now - savedAt >= 15000) {
		savedAt = now
		saveAll()
	}
}

const warTick = () => {
	const now = api.now()
	if (!started) {
		startUp(now)
	}
	if (builder.running) {
		tickBuilder(now)
	}
	for (const id of [...waitingDeploy]) {
		if (!playing() || !teamOf[id]) {
			waitingDeploy.delete(id)
		} else if (api.isAlive(id)) {
			safe(() => deploy(id, now))
		}
	}
	for (const [id, profile] of profiles) {
		if (profile.shieldUntil > 0 && now >= profile.shieldUntil) {
			safe(() => endShield(id))
		}
	}
	if (now >= nextSecondAt) {
		// 処理が遅れても、続けて何回分も進めない
		nextSecondAt = now - nextSecondAt > 1000 ? now + 1000 : nextSecondAt + 1000
		everySecond(now)
	}
}

// ============================================================================
// 15. チャットの命令
// ============================================================================
const findKey = (entries, word) => {
	const text = word.toLowerCase()
	return Object.keys(entries).find((key, i) => key.toLowerCase() === text || entries[key].name === word || String(i + 1) === text)
}
const adminOnly = (run) => (id, now, word) => {
	if (isAdmin(id)) {
		run(id, now, word)
	} else {
		say(id, "この命令は管理者だけが使えます", "#ff8f8f")
	}
}
const COMMANDS = {
	"!class": (id, now, word) => {
		const key = findKey(CLASSES, word)
		if (key) {
			chooseClass(id, key, now)
		} else {
			api.openShop(id, false, SHOP_CLASS)
			say(id, "!class 突撃兵 のように、名前か番号でも選べます（1 突撃兵 2 工兵 3 狙撃兵 4 衛生兵）")
		}
	},
	"!spawn": (id, now, word) => {
		const key = findKey(SPAWN_CHOICES, word)
		if (key) {
			chooseSpawn(id, key)
		} else {
			api.openShop(id, false, SHOP_SPAWN)
			say(id, "!spawn auto / base / A / B / C でも選べます")
		}
	},
	"!warhelp": (id) => {
		say(id, "!class 兵科を選ぶ   !spawn 出撃地点を選ぶ   !jet 滑走路で戦闘機を出す")
		say(id, "旗のそばに立つと拠点を占領できます。2つ以上の拠点を持つと、相手のチケットが減り続けます")
		if (isAdmin(id)) {
			say(id, "管理者: !buildwar here 足元に戦場を建築   !warstart すぐ開始   !warend 試合を終える")
		}
	},
	"!buildwar": requestBuild,
	"!warstart": adminOnly((id, now) => {
		if (!match.ready || match.phase !== "lobby") {
			say(id, match.ready ? "もう試合中です" : "先に !buildwar here で戦場を建築してください", "#ffcf6b")
		} else {
			startMatch(now)
		}
	}),
	"!warend": adminOnly((id, now) => {
		if (playing()) {
			endMatch(mode.winner(true), now)
		} else {
			say(id, "いまは試合中ではありません", "#ffcf6b")
		}
	}),
}

// ============================================================================
// 16. コールバック（戦闘機コードなどは、この下に貼るとこれらを残したまま動く）
// ============================================================================
tick = () => {
	safe(warTick)
}

onPlayerJoin = (playerId) => {
	if (started) {
		safe(() => setUpPlayer(playerId, api.now()))
	}
}

onPlayerLeave = (playerId) => {
	saveProfile(playerId)
	profiles.delete(playerId)
	waitingDeploy.delete(playerId)
	jetDesk.lost(playerId, false)
	delete teamOf[playerId]
}

onClose = () => {
	saveAll()
	removeNpcs()
}

onPlayerChat = (playerId, chatMessage) => {
	const [name, word = ""] = String(chatMessage).trim().split(/\s+/)
	const command = has(COMMANDS, name.toLowerCase()) && COMMANDS[name.toLowerCase()]
	if (command) {
		safe(() => command(playerId, api.now(), word))
		return false
	}
}

onPlayerBoughtShopItem = (playerId, categoryKey, itemKey) => {
	if (categoryKey === SHOP_CLASS && has(CLASSES, itemKey)) {
		safe(() => chooseClass(playerId, itemKey, api.now()))
	} else if (categoryKey === SHOP_SPAWN && has(SPAWN_CHOICES, itemKey)) {
		safe(() => chooseSpawn(playerId, itemKey))
	}
}

onPlayerAltAction = (playerId, x, y, z, block, targetEId) => {
	const npc = targetEId && npcs.find((n) => n.id === targetEId)
	if (npc) {
		safe(() => useNpc(playerId, npc, api.now()))
	}
}

// 回復キットは、アイテム本来の使い方を止めてスキルとして使う
onPlayerAttemptAltAction = (playerId, x, y, z, block, targetEId) => {
	const held = safe(() => api.getItemSlot(playerId, api.getSelectedInventorySlotI(playerId)), null)
	const custom = held && held.attributes && held.attributes.customAttributes
	if (custom && custom.warSkill && !npcs.some((n) => n.id !== null && n.id === targetEId)) {
		safe(() => useSkill(playerId, custom.warSkill, api.now()))
		return "preventAction"
	}
}

onRespawnRequest = (playerId) => {
	if (!match.ready) {
		return
	}
	return safe(() => {
		if (!playing() || !teamOf[playerId]) {
			return lobbySpawn()
		}
		waitingDeploy.add(playerId)
		return mode.spawnPoint(playerId) || baseSpawn(teamOf[playerId])
	}, lobbySpawn())
}

onPlayerDamagingOtherPlayer = (attackingPlayer, damagedPlayer) => {
	if (safe(() => isDamageBlocked(attackingPlayer, damagedPlayer, api.now()), false)) {
		return "preventDamage"
	}
}

// 倒された人の装備は、地面に落とさずに消す
onAttemptKillPlayer = (killedPlayer) => {
	if (teamOf[killedPlayer]) {
		safe(() => {
			endShield(killedPlayer)
			callVehicle("dismissJet", killedPlayer) // 預けていた持ち物が戻ってから消す
			disarm(killedPlayer)
		})
	}
}
onPlayerKilledOtherPlayer = (attackingPlayer, killedPlayer) => {
	safe(() => onKill(attackingPlayer, killedPlayer))
	return teamOf[killedPlayer] ? "keepInventory" : undefined
}

onPlayerDropItem = (playerId) => {
	if (teamOf[playerId]) {
		return "preventDrop"
	}
}

onPlayerAttemptChangeBlock = (playerId, x, y, z, fromBlock, toBlock) => {
	if (!safe(() => canChangeBlock(playerId, x, y, z, toBlock), true)) {
		return "preventChange"
	}
}
onPlayerChangeBlock = (playerId, x, y, z, fromBlock, toBlock) => {
	if (!playing() || !inProtectedArea(x, y, z)) {
		return
	}
	if (toBlock === "Air") {
		placedBlocks.delete(cellKey(x, y, z))
	} else {
		placedBlocks.set(cellKey(x, y, z), [x, y, z])
	}
}
onWorldAttemptChangeBlock = (x, y, z, fromBlock, toBlock, initiatorDbId, extraInfo) => {
	if (extraInfo && extraInfo.cause === "Explosion" && !CFG.breakableMap && inProtectedArea(x, y, z)) {
		return placedBlocks.delete(cellKey(x, y, z)) ? undefined : "preventChange"
	}
}

onEntityDeleted = (eId) => {
	const npc = npcs.find((n) => n.id === eId)
	if (npc) {
		npc.id = null
	}
}
})()
