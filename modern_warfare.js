// ============================================================================
// Bloxd.io World Code : MODERN WARFARE（フロントライン・コンクエスト・チームデスマッチ）
//
// 使い方 : World Code（F8）にこのファイルを貼り付け、CFG.admins に自分の名前を入れて保存。
//          戦場の中心にしたい地面に立ち、チャットで !buildwar here を2回入力すると建築する。
//          2人以上集まると、ロビーの投票で決まったモードで試合が始まる。
//          前の版で建てた戦場があるときは、!buildwar を2回入力すると、同じ場所に広い新しい戦場を建て直す。
// 兵器   : jet_fighter.js を、このファイルの「下」にまるごと貼り付けると、戦闘機・攻撃機・輸送機・戦車が使える。
// 選択   : ロビーのNPCか、Bキーのショップで、兵科・モード投票・称号などを選ぶ
// 工作   : 試合中は、ブロックを置いたり掘ったりして、壁・塹壕・防空壕を作れる。物資は補給NPCからコインで買う。
//          爆発や採掘で壊れた戦場は自動で直り、試合が終わると全部元どおりになる
// 命令   : !class 兵科   !vote モード投票   !title 称号   !spawn 出撃地点   !chat 全体・チームチャットの切替   !warhelp 一覧
// 管理者 : !buildwar here 足元に戦場を建築（!buildwar なら前と同じ場所に）   !warstart すぐ開始   !warend 試合を終える
// ============================================================================
;(() => {
// ============================================================================
// 1. 設定
// ============================================================================
const CFG = {
	mode: "frontline", // だれも投票しなかったときのモード（frontline / conquest / deathmatch）

	// --- 管理者 ---
	admins: ["YourName"], // !buildwar などを使えるプレイヤー名
	ownerIsAdmin: true, // ワールドの所有者は、名前を書かなくても管理者として扱う

	// --- 試合 ---
	minPlayers: 2,
	lobbySec: 20,
	matchSec: 12 * 60,
	resultSec: 10,
	emptyTeamSec: 20, // 片方のチームが全員抜けてから、この秒数で試合を終える
	initialTickets: 300, // コンクエスト
	deathmatchTickets: 75, // チームデスマッチ
	killTickets: 1, // 1キルで減る、倒された側のチケット
	bleedSec: 2, // 拠点の過半数を持つチームが、この秒数ごとに相手のチケットを減らす
	bleedByFlags: { 2: 1, 3: 2 }, // 持っている拠点の数 -> 減らす枚数

	// --- フロントライン（Bloxd.io 公式の Frontline を参考にした、拠点を持ち続けるほど有利になるモード） ---
	frontline: {
		tickets: 300,
		bleedSec: 4, // 拠点を持っているチームが、この秒数ごとに相手のチケットを減らす
		bleedByFlags: { 1: 1, 2: 2, 3: 3 }, // 持っている拠点の数 -> 減らす枚数。1つだけでも減らせる
		respawnSec: 5,
		rallySec: 20, // 拠点を占領したチームは、この秒数だけ復活が早くなる（ラリー）
		rallyRespawnSec: 2,
	},

	// --- 復活 ---
	respawnSec: 3, // フロントライン以外のモード
	spawnShieldSec: 3, // 復活直後の無敵時間。自分から攻撃すると切れる

	// --- 拠点 ---
	captureHeight: 8, // 旗の足元から上下これ以内にいれば、拠点の中とみなす
	captureRate: 10, // 人数差1人につき、1秒で動くゲージの量（100で占領）

	// --- コイン ---
	coins: { kill: 10, capture: 20, vehicle: 30, heal: 2, win: 50, join: 10 },

	// --- 衛生兵のスキル ---
	heal: { radius: 5, amount: 40, cooldownSec: 15 },

	// --- 兵器の出撃枠（jet は、ステルス戦闘機と対地攻撃機の合計） ---
	// 撃墜されるか空中で脱出すると、lostCooldownSec 秒で自動的に復活する。price のコインを払えば、待たずにすぐ出撃できる
	jet: { maxPerTeam: 2, lostCooldownSec: 120, runwayOnly: true, price: { stealth: 60, attacker: 80 } },
	transport: { maxPerTeam: 1, lostCooldownSec: 60 },
	tank: { maxPerTeam: 3, lostCooldownSec: 60 },

	// --- ブロックの設置と破壊 ---
	blocks: {
		playersCanBuild: true, // 試合中に、プレイヤーがブロックを置いたり壊したりできるか
		blastBreaks: true, // 爆弾・砲弾・手りゅう弾などの爆発で、戦場のブロックが壊れるか
		maxChanged: 12000, // 元の戦場から変わったブロックの上限
		tankCrushes: ["Sandstone", "Crate", "Log", "Leaves", "Planks", "Glass", "Ladder"], // 戦車が踏みつぶせるブロック。名前にこの言葉を含む物
	},

	// --- 戦場の自動修復（試合が終わると、置いたブロックも含めて全部元に戻る） ---
	repair: {
		blastSec: 45, // 爆発で壊れた所が直り始めるまでの秒数。0 なら試合の終わりまで直さない
		dugSec: 240, // プレイヤーが掘った所（塹壕など）が埋まり始めるまでの秒数。近くに人がいる間は埋まらない
		dugKeepRange: 7, // 掘った所を埋めずに待つ、人との距離
		blocksPerTick: 20, // 試合中に1tickで直す数
		finalBlocksPerTick: 400, // 試合のあとに1tickで直す数
	},
	supplyRange: 8, // 補給NPCからこの距離までなら、物資を買える

	// --- 戦闘区域 ---
	outOfAreaSec: 10, // 戦闘区域の外に出たとき、自陣へ戻されるまでの秒数
	jetAreaMargin: 80, // 戦闘機は、戦場の端からこの距離まで外に出てよい

	// --- 建築の速さ ---
	build: {
		rectBlocks: 360, // 1回の命令（setBlockRect）で置ける数。Bloxd の上限が360なので、これより増やさない
		rectsPerTick: 30, // 1tickに出す命令の数。建築中に重いときは減らす
	},

	// --- 戦場の座標 ---
	// origin のほかは、すべて origin からのずれ（ブロック）。origin の y が地面のブロックの高さになる。
	// 変えたあとは !buildwar で建て直す。!buildwar here なら、足元の地面を中心にする
	// 西が赤（x が小さい側）、東が青。青の基地は、赤の基地を左右反対にした形で自動的に作られる
	// 3つの拠点は、A と C が左右、B が手前になる三角形に並べる
	map: {
		origin: [0, 0, 0],
		halfX: 140,
		halfZ: 95,
		digDepth: 7, // 地面の下に敷く土と石の厚さ。いちばん下の1段は壊せない
		clearHeight: 34, // 地面からこの高さまでを、建築の前に空にする。ブロックを置けるのもここまで
		lobby: { y: 45, half: 13 },
		// pos 旗の位置、radius 占領できる範囲の半径、spawns その拠点から復活するときの場所
		flags: [
			{ id: "A", name: "市街地廃墟", pos: [-58, 0, -48], radius: 12, spawns: { red: [[-72, 0, -60], [-72, 0, -36]], blue: [[-44, 0, -60], [-44, 0, -36]] } },
			{ id: "B", name: "中央司令基地", pos: [0, 0, 44], radius: 12, spawns: { red: [[-24, 0, 53], [-24, 0, 35]], blue: [[24, 0, 35], [24, 0, 53]] } },
			{ id: "C", name: "丘陵通信基地", pos: [58, 6, -48], radius: 12, spawns: { red: [[44, 6, -45], [44, 6, -51]], blue: [[72, 6, -51], [72, 6, -45]] } },
		],
		flagNpc: [7, 0, 7], // 占領した拠点で物資を売るNPCの位置。旗からのずれ
		// 赤の基地。青は自動で反対側になる
		base: {
			front: -114, // 基地の正面の壁
			spawns: [[-133, 0, -4], [-133, 0, 0], [-133, 0, 4], [-130, 0, -4], [-130, 0, 0], [-130, 0, 4]],
			supplyNpc: [-126, 1, -6],
			jetNpc: [-131, 1, 37],
			jetPad: [-128, 0, 45], // 戦闘機が現れる場所。ここから敵陣の方向へ離陸する
			transportPad: [-111, 0, 45], // 輸送機は、滑走路の先で仲間を待つ
			runway: { x1: -138, x2: -104, z1: 40, z2: 49 },
			tankNpc: [-131, 0, -16],
			tankPads: [[-124, 0, -22], [-133, 0, -22], [-128, 0, -30]], // 先頭から順に、空いている所へ戦車が現れる
			motorPool: { x1: -137, x2: -120, z1: -34, z2: -18 },
			// ブロックを置くことも壊すこともできない範囲。復活する建物、滑走路、車両エリアと出口
			safe: [{ x1: -139, x2: -122, z1: -12, z2: 12 }, { x1: -139, x2: -103, z1: 35, z2: 51 }, { x1: -139, x2: -113, z1: -36, z2: -14 }],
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
		desc: "AK-47、手りゅう弾2、食料4、スコップ、鉄防具。前線と拠点占領の主力",
		items: [["AK-47|RequiresAmmo"], ["Frag Grenade", 2], ["Steak", 4], ["Iron Spade"], ["Ammo", 64]],
	},
	engineer: {
		name: "工兵", icon: "RPG", armor: IRON_ARMOR,
		desc: "MP40、RPG 4発、石ブロック32、スコップとつるはし、鉄防具。兵器の撃破と陣地づくり担当",
		items: [["MP40|RequiresAmmo"], ["RPG", 4], ["Stone", 32], ["Iron Spade"], ["Iron Pickaxe"], ["Ammo", 64]],
	},
	sniper: {
		name: "狙撃兵", icon: "fa-solid fa-crosshairs", armor: LIGHT_ARMOR,
		desc: "AWP、M1911、食料3、スコップ、軽装防具。高台や遠くからの援護射撃担当",
		items: [["AWP|RequiresAmmo"], ["M1911|RequiresAmmo"], ["Steak", 3], ["Iron Spade"], ["Ammo", 48]],
	},
	medic: {
		name: "衛生兵", icon: "Medkit", armor: IRON_ARMOR,
		desc: "TAR-21、味方回復キット、食料12、スコップ、鉄防具。前線の味方を回復して拠点を守る",
		items: [["TAR-21|RequiresAmmo"], ["Medkit", 1, "heal"], ["Steak", 6], ["Baked Potato", 6], ["Iron Spade"], ["Ammo", 64]],
	},
}
const DEFAULT_CLASS = "assault"
const SKILLS = {
	heal: { name: "味方回復キット", desc: `右クリックで周囲${CFG.heal.radius}ブロックの味方を${CFG.heal.amount}回復（再使用まで${CFG.heal.cooldownSec}秒）` },
}
// 補給NPCで買える物資。keep の物は、倒れても手元に残る
const SUPPLIES = {
	dirt: { name: "土", item: "Dirt", amount: 32, price: 4, keep: true, desc: "安い埋め戻し用。爆発には弱い" },
	planks: { name: "木の板", item: "Maple Wood Planks", amount: 32, price: 6, keep: true, desc: "すばやく置ける足場や目隠しに。爆発には弱い" },
	sandbag: { name: "土のう（砂岩）", item: "Sandstone", amount: 32, price: 10, keep: true, desc: "壁や塹壕のふちに。爆発に少し強いが、戦車には踏みつぶされる" },
	bricks: { name: "石レンガ", item: "Stone Bricks", amount: 32, price: 14, keep: true, desc: "丈夫な壁に。爆発に少し強く、戦車も止められる" },
	concrete: { name: "コンクリート", item: "Gray Concrete", amount: 32, price: 18, keep: true, desc: "防空壕の壁や床に。爆発に少し強い" },
	iron: { name: "鉄ブロック", item: "Block of Iron", amount: 16, price: 30, keep: true, desc: "防空壕の屋根に。爆弾や砲弾1発につき1枚ずつしか壊れない" },
	obsidian: { name: "黒曜石", item: "Obsidian", amount: 8, price: 45, keep: true, desc: "どの爆発でも壊れない。掘るにはダイヤのつるはしが向く" },
	glass: { name: "ガラス", item: "Glass", amount: 16, price: 6, keep: true, desc: "のぞき窓に。爆発には弱い" },
	ladder: { name: "はしご", item: "Maple Ladder", amount: 8, price: 5, keep: true, desc: "塹壕や見張り台の上り下りに" },
	trapdoor: { name: "落とし戸", item: "Maple Trapdoor", amount: 2, price: 5, keep: true, desc: "防空壕の入口に" },
	pickaxe: { name: "鉄のつるはし", item: "Iron Pickaxe", amount: 1, price: 10, keep: true, desc: "石やコンクリートを早く掘れる" },
	diamondPickaxe: { name: "ダイヤのつるはし", item: "Diamond Pickaxe", amount: 1, price: 40, keep: true, desc: "硬いブロックもすばやく掘れる" },
	diamondSpade: { name: "ダイヤのスコップ", item: "Diamond Spade", amount: 1, price: 25, keep: true, desc: "塹壕をすばやく掘れる" },
	ammo: { name: "弾薬", item: "Ammo", amount: 64, price: 8, desc: "どの銃にも使える" },
	grenade: { name: "手りゅう弾", item: "Frag Grenade", amount: 2, price: 12, desc: "投げると爆発する" },
	smoke: { name: "発煙弾", item: "Smoke Grenade", amount: 2, price: 8, desc: "煙で敵の視界をさえぎる" },
	rpg: { name: "RPG", item: "RPG", amount: 2, price: 30, desc: "戦車・航空機・陣地への攻撃に" },
	potion: { name: "回復ポーション", item: "Instant Healing Potion", amount: 1, price: 10, desc: "飲むとすぐに体力が回復する" },
	food: { name: "ステーキ", item: "Steak", amount: 6, price: 5, desc: "体力を回復する食料" },
}
// 爆発への強さ。[名前に含む言葉, 強さ]。上から順に見て、どれにも合わなければ 0（土・木・ガラスなど）。
// 強さ1につき、爆発で壊れる半径が1ブロック小さくなる
const BLAST_RESIST = [["Obsidian", 9], ["Block of", 3], ["Concrete", 2], ["Stone", 2], ["stone", 2], ["Brick", 2], ["Andesite", 2]]

// 称号。need は通算の成績、price はコインで解放する。どちらも無ければ最初から使える
const TITLES = {
	rookie: { name: "新兵", icon: "fa-solid fa-user", color: "#c8d2dc" },
	soldier: { name: "歩兵", icon: "fa-solid fa-person-military-pointing", color: "#b8e0a0", need: { kills: 10 } },
	veteran: { name: "古参兵", icon: "fa-solid fa-shield-halved", color: "#8fd3ff", need: { kills: 50 } },
	ace: { name: "エース", icon: "fa-solid fa-star", color: "#ffd86b", need: { kills: 200 } },
	raider: { name: "突破隊員", icon: "fa-solid fa-flag", color: "#b8e0a0", need: { captures: 10 } },
	commander: { name: "前線司令官", icon: "fa-solid fa-users-crown", color: "#ffb36b", need: { captures: 50 } },
	winner: { name: "歴戦の勝者", icon: "fa-solid fa-trophy", color: "#ffd86b", need: { wins: 5 } },
	hero: { name: "英雄", icon: "fa-solid fa-crown", color: "#ff9a4d", need: { wins: 20 } },
	hunter: { name: "戦車狩り", icon: "fa-solid fa-truck", color: "#ff8f8f", need: { vehicles: 5 } },
	destroyer: { name: "兵器破壊王", icon: "fa-solid fa-fire", color: "#ff6b6b", need: { vehicles: 25 } },
	mercenary: { name: "傭兵", icon: "fa-solid fa-coins", color: "#d8c08a", price: 300 },
	ghost: { name: "幽霊部隊", icon: "fa-solid fa-user-secret", color: "#c9a8ff", price: 1000 },
	legend: { name: "伝説の兵士", icon: "fa-solid fa-ranking-star", color: "#ffe27a", price: 3000 },
}
const DEFAULT_TITLE = "rookie"
const STAT_NAMES = { kills: "キル", captures: "拠点占領", wins: "勝利", vehicles: "兵器撃破" }

// 出撃できる兵器。group は出撃枠の種類、キーは jet_fighter.js の機種名
const SORTIES = {
	stealth: { name: "ステルス戦闘機", group: "jet", icon: "fa-solid fa-rocket-launch", desc: "速い万能機。機銃・ミサイル・爆弾8発。滑走路の近くで選ぶ" },
	attacker: { name: "対地攻撃機", group: "jet", icon: "fa-solid fa-fire", desc: "遅いが頑丈。ガトリング砲・対戦車ミサイル・クラスター爆弾。滑走路の近くで選ぶ" },
	transport: { name: "輸送機", group: "transport", icon: "fa-solid fa-person-falling-burst", desc: "6人乗り。仲間を運び、空からグライダーで降下させる。滑走路の近くで選ぶ" },
	tank: { name: "主力戦車", group: "tank", icon: "fa-solid fa-truck", desc: "2人乗り。120mm主砲と重機関銃。車両エリアの近くで選ぶ" },
}

const SPAWN_CHOICES = {
	auto: { name: "自動", icon: "fa-solid fa-location-check", desc: "前線にいちばん近い、自チームの拠点。無ければ基地" },
	base: { name: "自陣基地", icon: "fa-solid fa-house", desc: "いつも基地から出撃する。戦闘機や戦車に乗るときに選ぶ" },
	...Object.fromEntries(CFG.map.flags.map((f) => [f.id, { name: "拠点" + f.id, icon: "fa-solid fa-flag", desc: f.name + "。占領していない間は基地になる" }])),
}

const SHOP_CLASS = "warClass"
const SHOP_SUPPLY = "warSupply"
const SHOP_VOTE = "warVote"
const SHOP_TITLE = "warTitle"
const SHOP_SORTIE = "warSortie"
const SHOP_SPAWN = "warSpawn"
const ARROW_ID = "warFlag"
const DB_FIELDS = { coins: "war_coins", wins: "war_wins", kills: "war_kills", captures: "war_captures", vehicles: "war_vehicles" }
const DB_CLASS = "war_class"
const DB_TITLE = "war_title" // いま名乗っている称号
const DB_TITLES = "war_titles" // コインで解放した称号
const DB_BUILT = "warBuilt" // 建築が済んだ場所と版
const DB_ENTITIES = "warEntities"
const DB_DAMAGE = "warDamage" // まだ直していない場所。World Code を保存し直しても修復を続けるために使う
const MAP_VERSION = 2 // 戦場の形を変えたら1つ増やす。古い版の戦場では、建て直すまで試合を始めない

// ============================================================================
// 2. 状態
// ============================================================================
const teamOf = Object.create(null) // プレイヤーID -> "red" / "blue"。試合に出ていない人は無し
const profiles = new Map() // プレイヤーID -> 成績と、画面表示の控え
const waitingDeploy = new Set() // 復活ボタンを押し、まだ場に出ていない人
const votes = new Map() // プレイヤーID -> 次の試合で遊びたいモード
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
	rallyUntil: { red: 0, blue: 0 }, // 復活が早くなる時間の終わり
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
const isFlying = (id) => !!callVehicle("isJetPilot", id) // 航空機の乗員と乗客
const inVehicle = (id) => !!callVehicle("isInVehicle", id) || isFlying(id) // 戦車も含む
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
// 赤の基地の座標を、青なら左右反対にする
const forTeam = (team, [x, y, z]) => [x * TEAMS[team].side, y, z]
const lobbySpawn = () => standAt([0, CFG.map.lobby.y, 2])
const isBelowField = (pos) => pos[1] < OY - CFG.map.digDepth - 1
const inBattlefield = (pos, margin) => {
	const [x, , z] = toLocal(pos)
	return Math.abs(x) <= CFG.map.halfX + 0.5 + margin && Math.abs(z) <= CFG.map.halfZ + 0.5 + margin && !isBelowField(pos)
}
const inBase = (team, pos) => toLocal(pos)[0] * TEAMS[team].side <= CFG.map.base.front

// ============================================================================
// 4. プレイヤーの成績（保存と読み込み）
// ============================================================================
const loadProfile = (id) => {
	const number = (key) => Number(safe(() => api.getPlayerDbValue(id, key), 0)) || 0
	const text = (key) => String(safe(() => api.getPlayerDbValue(id, key), "") || "")
	const savedClass = text(DB_CLASS)
	const savedTitle = text(DB_TITLE)
	const profile = {
		classId: has(CLASSES, savedClass) ? savedClass : DEFAULT_CLASS,
		title: has(TITLES, savedTitle) ? savedTitle : DEFAULT_TITLE,
		boughtTitles: text(DB_TITLES).split(",").filter((key) => has(TITLES, key)),
		spawn: "auto",
		roundKills: 0,
		roundCaptures: 0,
		armed: null, // いま装備している兵科
		shieldUntil: 0,
		keepNames: new Set(), // 倒れても手元に残す物の名前。買った物資と、掘って手に入れたブロック
		stash: {}, // 装備を配り直すまで預かっている数
		skillReadyAt: 0,
		equipReadyAt: 0,
		npcReadyAt: 0,
		chatPicked: "all", // チャット欄で選んでいるチャンネル（all / team）
		chatForced: null, // !chat で切り替えたチャンネル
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
		api.setPlayerDbValue(id, DB_TITLE, profile.title)
		api.setPlayerDbValue(id, DB_TITLES, profile.boughtTitles.join(","))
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
		const { title, classId } = profileOf(id)
		const { name, color } = TITLES[title]
		const set = (key, value) => api.setTargetedPlayerSettingForEveryone(id, key, value, true)
		set("nameColour", team ? team.nameColour : "default")
		set("colorInLobbyLeaderboard", team ? team.color : "")
		set("nameTagInfo", team ? {
			backgroundColor: team.tagColor,
			content: [styled(`[${team.short}] ${api.getEntityName(id)}`, team.color)],
			subtitle: [styled(name, color), styled("  " + CLASSES[classId].name, "#e8e8e8")],
		} : match.ready ? {
			backgroundColor: "rgba(24, 28, 34, 0.75)",
			content: [styled(api.getEntityName(id), "#ffffff")],
			subtitle: [styled(name, color)],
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
	if (skill && !inVehicle(id) && api.getInventoryItemAmount(id, item) === 0) {
		api.giveItem(id, item, amount, skillAttributes(skill))
	}
}
// 兵科の装備に、その名前の物がいくつ入っているか
const kitAmount = (items, name) => {
	const entry = items.find((item) => item[0] === name)
	return entry ? entry[1] || 1 : 0
}
// 買った物資と掘ったブロックを数えて預かる。兵科の装備と同じ物は、配られる分を引いて増えないようにする
const stashSupplies = (id) => {
	const { armed, keepNames, stash } = profileOf(id)
	if (!armed) {
		return
	}
	for (const name of keepNames) {
		const inKit = kitAmount(CLASSES[armed].items, name)
		const amount = Math.max(0, api.getInventoryItemAmount(id, name) - inKit)
		stash[name] = (stash[name] || 0) + amount
	}
}
const equip = (id) => {
	const profile = profileOf(id)
	const kit = CLASSES[profile.classId]
	callVehicle("leaveVehicle", id) // 操縦アイテムやグライダーを先に返させる。戦車はその場に残る
	stashSupplies(id)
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
	for (const [name, amount] of Object.entries(profile.stash)) {
		if (amount > 0) {
			api.giveItem(id, name, amount)
		}
	}
	profile.stash = {}
	api.setSelectedInventorySlotI(id, 0)
	profile.armed = profile.classId
}
const disarm = (id) => {
	const profile = profileOf(id)
	if (profile.armed) {
		stashSupplies(id)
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
	const atBase = api.isAlive(id) && inBase(teamOf[id], api.getPosition(id)) && !inVehicle(id)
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

// --- 補給NPC の買い物 ---
const nearSupplyNpc = (id) => {
	const pos = api.getPosition(id)
	return npcs.some((npc) => npc.action === "supply" && canUseSupply(npc, teamOf[id]) && flatDistance(standAt(npc.pos), pos) <= CFG.supplyRange)
}
// 自陣のNPCと、自チームが占領している拠点のNPCだけが使える
const canUseSupply = (npc, team) => (npc.flag ? mode.uses(npc.flag) && npc.flag.owner === team : npc.team === team)
const buySupply = (id, key) => {
	const profile = profileOf(id)
	const { name, item, amount, price, keep } = SUPPLIES[key]
	const tell = (text, color) => {
		say(id, text, color)
		safe(() => api.sendOverShopInfo(id, text))
	}
	if (!playing() || !teamOf[id] || !api.isAlive(id)) {
		tell("物資は、試合中に補給NPCのそばで買えます", "#ffcf6b")
	} else if (inVehicle(id)) {
		tell("乗り物から降りてから買ってください", "#ffcf6b")
	} else if (!nearSupplyNpc(id)) {
		tell("物資は、自陣か、占領した拠点にいる補給NPCのそばで買えます", "#ffcf6b")
	} else if (profile.coins < price) {
		tell(`コインが足りません。${name}は${price}コインです（いま ${profile.coins}コイン）`, "#ffcf6b")
	} else {
		const given = api.giveItem(id, item, amount)
		if (given <= 0) {
			tell("持ち物がいっぱいです", "#ffcf6b")
			return
		}
		const paid = Math.ceil((price * given) / amount) // 入りきらなかった分の代金は取らない
		addStats(id, { coins: -paid })
		if (keep) {
			profile.keepNames.add(item)
		}
		tell(`${name}を${given}個買いました（${paid}コイン、残り ${profile.coins}コイン）`, "#8fe388")
	}
}

// --- 称号 ---
const isTitleOpen = (profile, key) => {
	const { need, price } = TITLES[key]
	return price ? profile.boughtTitles.includes(key) : Object.entries(need || {}).every(([stat, amount]) => profile[stat] >= amount)
}
const titleDesc = (profile, key) => {
	const { need, price } = TITLES[key]
	if (isTitleOpen(profile, key)) {
		return "解放済み。名札とランキングに表示されます"
	}
	return price
		? `${price}コインで解放（いま ${profile.coins}コイン）`
		: Object.entries(need).map(([stat, amount]) => `通算${amount}${STAT_NAMES[stat]}で解放（いま ${profile[stat]}）`).join("、")
}
const chooseTitle = (id, key) => {
	const profile = profileOf(id)
	const { name, price } = TITLES[key]
	if (!isTitleOpen(profile, key)) {
		if (!price || profile.coins < price) {
			say(id, `称号「${name}」は、まだ使えません。${titleDesc(profile, key)}`, "#ffcf6b")
			return
		}
		addStats(id, { coins: -price })
		profile.boughtTitles.push(key)
		say(id, `${price}コインで称号「${name}」を解放しました`, "#ffd27a")
	}
	profile.title = key
	profile.dirty = true
	saveProfile(id) // コインを使ったすぐあとに落ちても、解放した称号が残るようにする
	updateNameTag(id)
	showTitleShop(id)
	say(id, `称号を「${name}」にしました`, TITLES[key].color)
}
// 成績が変わると解放の状態も変わるので、変わった分だけショップの表示を直す
const showTitleShop = (id) => {
	const profile = profileOf(id)
	for (const key of Object.keys(TITLES)) {
		const open = isTitleOpen(profile, key)
		const { price } = TITLES[key]
		show(id, "title:" + key, {
			isSelected: key === profile.title,
			buyButtonText: key === profile.title ? "使用中" : open ? "名乗る" : price ? `${price}コイン` : "未解放",
			description: titleDesc(profile, key),
		}, (changes) => api.updateShopItemForPlayer(id, SHOP_TITLE, key, changes))
	}
}

// --- ショップ（Bキーで開く選択画面） ---
const createShops = () => {
	const supplies = Object.fromEntries(Object.entries(SUPPLIES).map(([key, item]) =>
		[key, { ...item, icon: item.item, name: item.amount > 1 ? `${item.name} ${item.amount}個` : item.name }]))
	const addCategory = (key, title, description, sortPriority, entries, buyButtonText) => {
		api.configureShopCategory(key, { customTitle: title, description, sortPriority, autoSelectCategory: key === SHOP_CLASS })
		Object.entries(entries).forEach(([itemKey, item], i) =>
			api.createShopItem(key, itemKey, {
				image: item.icon, customTitle: item.name, description: item.desc || "", buyButtonText: buyButtonText || `${item.price}コイン`, canBuy: true, sortPriority: 100 - i,
			}),
		)
	}
	addCategory(SHOP_CLASS, "兵科", "選んだ兵科の装備（KIT）が、復活するたびに配られます", 6, CLASSES, "選ぶ")
	addCategory(SHOP_SUPPLY, "物資", "試合中に、自陣か占領した拠点の補給NPCのそばで買えます。ブロックと道具は、倒れても手元に残ります", 5, supplies)
	addCategory(SHOP_VOTE, "モード投票", "次の試合のモードを決めます。いちばん票の多いモードで始まります", 4, MODES, "投票")
	addCategory(SHOP_TITLE, "称号", "名札とランキングに出る称号を選びます", 3, TITLES, "名乗る")
	addCategory(SHOP_SORTIE, "兵器出撃", "試合中に、自陣の滑走路や車両エリアの近くで選ぶと、乗って出撃します。撃墜された戦闘機は、時間がたつと無料で復活し、コインを払えばすぐ使えます", 2, SORTIES, "出撃")
	addCategory(SHOP_SPAWN, "出撃地点", "復活する場所を選びます", 1, SPAWN_CHOICES, "選ぶ")
}
const markShopChoice = (id, category, entries, chosen, offText = "選ぶ") => {
	for (const key of Object.keys(entries)) {
		safe(() => api.updateShopItemForPlayer(id, category, key, {
			isSelected: key === chosen, buyButtonText: key === chosen ? "選択中" : offText,
		}))
	}
}

// ============================================================================
// 7. ゲームモード
// ============================================================================
// どのモードも createMode で作り、MODES に足すと投票に出る。
//   name, icon, desc   投票画面の表示      goal, guide   開始時の全体の案内と、本人への案内
//   tickets            最初のチケット      flagIds       使う拠点（空なら、倒した数だけで勝負する）
//   bleed, bleedSec    持っている拠点の数 -> bleedSec 秒ごとに減らす相手のチケット
//   respawnSec         復活までの秒数     rally        true なら、占領したチームの復活がしばらく早くなる
//   flagSpawn          true なら、占領した拠点から復活する。false なら、自陣寄りの前哨地点から復活する
const flags = CFG.map.flags.map((f) => ({
	...f,
	center: standAt(f.pos), // 占領範囲の中心
	progress: 0, // -100（青が占領）から +100（赤が占領）
	owner: null,
	inside: { red: [], blue: [] },
	painted: "", // いま旗に塗ってある羊毛
}))
const FLAG_POLE = 8 // 旗ざおの高さ

const createMode = (info) => {
	const settings = Object.assign({ flagIds: [], bleed: {}, bleedSec: CFG.bleedSec, flagSpawn: false, respawnSec: CFG.respawnSec, rally: false }, info)
	const { flagIds, bleed, bleedSec, flagSpawn, respawnSec, rally } = settings
	const used = flags.filter((f) => flagIds.includes(f.id))
	const held = (team) => used.filter((f) => f.owner === team).length
	const clear = () => {
		flags.forEach((f) => Object.assign(f, { progress: 0, owner: null, inside: { red: [], blue: [] } }))
		match.rallyUntil = { red: 0, blue: 0 }
	}
	return {
		...info,
		uses: (flag) => used.includes(flag),
		start: clear,
		leave: clear,
		// 毎秒の処理
		second() {
			used.forEach(updateFlag)
			for (const team of ["red", "blue"]) {
				if (match.seconds % bleedSec === 0) {
					loseTickets(enemyOf(team), bleed[held(team)] || 0)
				}
			}
		},
		// 拠点を占領したとき
		onCapture(team, now) {
			if (rally) {
				match.rallyUntil[team] = now + CFG.frontline.rallySec * 1000
				teamMembers(team).forEach((id) => say(id, `ラリー発動。${CFG.frontline.rallySec}秒間、味方の復活が${CFG.frontline.rallyRespawnSec}秒に早まります`, "#8fe388"))
			}
		},
		respawnSec: (team, now) => (now < match.rallyUntil[team] ? CFG.frontline.rallyRespawnSec : respawnSec),
		onKill(attacker, victim) {
			loseTickets(teamOf[victim], CFG.killTickets)
		},
		// 勝ったチーム。まだ決まらなければ null
		winner(timeUp) {
			const { red, blue } = match.tickets
			if (!timeUp && red > 0 && blue > 0) {
				return null
			}
			return red === blue ? "draw" : red > blue ? "red" : "blue"
		},
		// 前線の復活地点。基地から出すなら null
		spawnPoint(id) {
			const { spawn } = profileOf(id)
			return spawn === "base" ? null : flagSpawn ? flagSpawnPoint(teamOf[id], spawn, used) : outpostSpawnPoint(teamOf[id])
		},
		// 右側の表示に出す1行
		status() {
			if (used.length === 0) {
				return [styled("敵を倒してチケットを減らす", NEUTRAL.color)]
			}
			return used.map((f, i) => {
				const side = TEAMS[f.owner] || NEUTRAL
				return styled(`${i ? " " : ""}[${f.id}:${side.short}]`, side.color)
			})
		},
		// 方向矢印の目標。無ければ null
		target(id) {
			const pos = api.getPosition(id)
			const goals = used.filter((f) => f.owner !== teamOf[id])
			if (goals.length === 0) {
				return null
			}
			const flag = goals.reduce((a, b) => (flatDistance(b.center, pos) < flatDistance(a.center, pos) ? b : a))
			return { pos: [flag.center[0], flag.center[1] + 4, flag.center[2]], text: "拠点" + flag.id, color: (TEAMS[flag.owner] || NEUTRAL).color }
		},
		// 画面上部の占領ゲージ。拠点の外なら ""
		topText(id) {
			const flag = used.find((f) => f.inside[teamOf[id]] && f.inside[teamOf[id]].includes(id))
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
}
const flagSpawnPoint = (team, choice, used) => {
	// 敵が踏み込んでいる拠点には出さない
	const usable = used.filter((f) => f.owner === team && f.inside[enemyOf(team)].length === 0)
	if (usable.length === 0) {
		return null
	}
	if (choice !== "auto") {
		const chosen = usable.find((f) => f.id === choice)
		return chosen ? openSpot(standAt(pick(chosen.spawns[team]))) : null
	}
	const goals = used.filter((f) => f.owner !== team)
	const gap = (f) => Math.min(...goals.map((g) => flatDistance(f.center, g.center)))
	const nearest = goals.length > 0 ? usable.reduce((a, b) => (gap(b) < gap(a) ? b : a)) : pick(usable)
	return openSpot(standAt(pick(nearest.spawns[team])))
}
// 置かれたブロックの中に出てしまわないよう、体が入る高さまで上げる
const openSpot = ([x, y, z]) => {
	const solid = (h) => api.getBlockSolidity(Math.floor(x), y + h, Math.floor(z))
	let up = 0
	while (up < 12 && (solid(up) || solid(up + 1))) {
		up++
	}
	return [x, y + up, z]
}
// 拠点から復活しないモードでは、赤は市街地、青は丘から出る。敵が近くにいれば基地に戻す
const outpostSpawnPoint = (team) => {
	const outpost = flags[team === "red" ? 0 : flags.length - 1]
	const danger = teamMembers(enemyOf(team)).some((id) => api.isAlive(id) && flatDistance(api.getPosition(id), outpost.center) < 25)
	return danger ? null : openSpot(standAt(pick(outpost.spawns[team])))
}

const MODES = {
	frontline: createMode({
		name: "フロントライン", icon: "fa-solid fa-crown", tickets: CFG.frontline.tickets, flagIds: ["A", "B", "C"],
		bleed: CFG.frontline.bleedByFlags, bleedSec: CFG.frontline.bleedSec, flagSpawn: true, respawnSec: CFG.frontline.respawnSec, rally: true,
		desc: "敵を倒すか、拠点を持ち続けて相手のチケットを減らす。1つでも持っていれば減り、占領すると味方の復活が早くなる",
		goal: "敵を倒し、拠点を守り続けて、相手のチケットを0にしよう",
		guide: "矢印の拠点へ向かい、旗のそばに立って占領しましょう。拠点を多く、長く持つほど相手のチケットが減ります",
	}),
	conquest: createMode({
		name: "コンクエスト", icon: "fa-solid fa-flag", tickets: CFG.initialTickets, flagIds: ["A", "B", "C"], bleed: CFG.bleedByFlags, flagSpawn: true,
		desc: "拠点の過半数を持つか、敵を倒して、相手のチケットを減らす",
		goal: "拠点を占領して相手のチケットを0にしよう",
		guide: "矢印の拠点へ向かい、旗のそばに立って占領しましょう",
	}),
	deathmatch: createMode({
		name: "チームデスマッチ", icon: "fa-solid fa-swords", tickets: CFG.deathmatchTickets,
		desc: "拠点は無し。敵を倒した数で勝負する",
		goal: `先に${CFG.deathmatchTickets}人倒そう`,
		guide: "敵を倒すと、相手のチケットが減ります",
	}),
}
let mode = MODES[CFG.mode] || MODES.frontline

// --- モード投票 ---
const voteCount = (key) => [...votes.values()].filter((vote) => vote === key).length
const showVotes = () => {
	for (const [key, info] of Object.entries(MODES)) {
		safe(() => api.updateShopItem(SHOP_VOTE, key, { description: `${info.desc}（いま${voteCount(key)}票）` }))
	}
}
const castVote = (id, key) => {
	if (votes.get(id) === key) {
		return
	}
	votes.set(id, key)
	showVotes()
	markShopChoice(id, SHOP_VOTE, MODES, key, "投票")
	const text = `${api.getEntityName(id)} が「${MODES[key].name}」に投票しました（${voteCount(key)}票）`
	for (const other of api.getPlayerIds()) {
		if (!teamOf[other] || other === id) {
			say(other, text, "#ffd27a")
		}
	}
}
// 票のいちばん多いモード。同じ票数なら抽選、だれも投票していなければ CFG.mode
const takeVoteResult = () => {
	const most = Math.max(...Object.keys(MODES).map(voteCount))
	const winner = most > 0 ? MODES[pick(Object.keys(MODES).filter((key) => voteCount(key) === most))] : MODES[CFG.mode] || MODES.frontline
	votes.clear()
	showVotes()
	api.getPlayerIds().forEach((id) => markShopChoice(id, SHOP_VOTE, MODES, null, "投票"))
	return winner
}

const loseTickets = (team, amount) => {
	match.tickets[team] = Math.max(0, match.tickets[team] - amount)
}

const updateFlag = (flag) => {
	const inside = { red: [], blue: [] }
	for (const id of api.getPlayerIds()) {
		if (!teamOf[id] || !api.isAlive(id) || waitingDeploy.has(id) || isFlying(id)) {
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
	mode.onCapture(flag.owner, api.now())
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
	Object.assign(profile, { shieldUntil: 0, outSince: null, stash: {}, keepNames: new Set() })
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
	say(id, `あなたは${TEAMS[team].name}です。${mode.guide}`, TEAMS[team].color)
	say(id, "チャット欄のボタンか !chat で、全体チャットとチームチャットを切り替えられます")
}

const startMatch = (now) => {
	mode = takeVoteResult()
	Object.assign(match, {
		phase: "playing", startAt: null, endsAt: now + CFG.matchSec * 1000, seconds: 0, emptySince: null,
		tickets: { red: mode.tickets, blue: mode.tickets }, hadPlayers: { red: false, blue: false },
	})
	repairStage()
	resetSorties()
	mode.start()
	const first = Math.random() < 0.5 ? 0 : 1
	shuffled(api.getPlayerIds()).forEach((id, i) => safe(() => joinMatch(id, (i + first) % 2 ? "blue" : "red", now)))
	announce(`${mode.name} 開始！ ${mode.goal}`, "#ffd27a", "trumpetFlare")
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
	repairStage()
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
	callVehicle("clearVehicles") // 途中で抜けた人が残した戦車も片付ける
	resetSorties()
	repairStage()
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
			Object.values(desks).forEach((desk) => desk.second(id, now))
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
	const pos = api.getPosition(id)
	if (!api.isAlive(id) || waitingDeploy.has(id) || inBattlefield(pos, isFlying(id) ? CFG.jetAreaMargin : 0)) {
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
	callVehicle("leaveVehicle", id)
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

// --- ブロックの設置・採掘・爆発 ---
const cellKey = (x, y, z) => x + "," + y + "," + z
// 元の戦場から変わったブロック。"x,y,z" -> { x, y, z, original 元のブロック, kind, at 変わった時刻 }
//   kind  blast 爆発で壊れた   dug 掘られた   placed プレイヤーが置いた   final 試合が終わり、すぐ直す
const changedBlocks = new Map()
const localCell = (x, y, z) => [x - OX, y - OY, z - OZ]
// 戦場と上空ロビーの範囲
const inStage = (x, y, z) => {
	if (!match.ready) {
		return false
	}
	const [lx, ly, lz] = localCell(x, y, z)
	const { halfX, halfZ, digDepth, lobby } = CFG.map
	return Math.abs(lx) <= halfX + 1 && Math.abs(lz) <= halfZ + 1 && ly >= -digDepth - 1 && ly <= lobby.y + 7
}
// 外周の壁、最下段、上空、復活地点と出撃エリア、旗、NPC の足元。だれにも、どの爆発でも変えられない
const isProtected = (x, y, z) => {
	const [lx, ly, lz] = localCell(x, y, z)
	const { halfX, halfZ, digDepth, clearHeight, base } = CFG.map
	if (Math.abs(lx) >= halfX || Math.abs(lz) >= halfZ || ly <= -digDepth || ly > clearHeight) {
		return true
	}
	if (ly >= -2 && base.safe.some(({ x1, x2, z1, z2 }) => -Math.abs(lx) >= x1 && -Math.abs(lx) <= x2 && lz >= z1 && lz <= z2)) {
		return true
	}
	const inFlag = flags.some(({ pos }) => {
		const [fx, fy, fz] = pos
		const [dx, dy, dz] = [lx - fx, ly - fy, lz - fz]
		return Math.abs(dz) <= 1 && dy >= -2 && dy <= FLAG_POLE + 1 && dx >= -1 && dx <= (dy >= FLAG_POLE - 2 ? 4 : 1)
	})
	return inFlag || npcs.some(({ pos }) => Math.abs(lx - pos[0]) <= 1 && Math.abs(lz - pos[2]) <= 1 && ly >= pos[1] - 1 && ly <= pos[1] + 3)
}
const isFull = (x, y, z) => changedBlocks.size >= CFG.blocks.maxChanged && !changedBlocks.has(cellKey(x, y, z))

// プレイヤーがブロックを変えられない理由。変えられるなら ""
const changeRefusal = (id, x, y, z) => {
	if (!inStage(x, y, z) || (!playing() && isAdmin(id))) {
		return "" // 管理者は、試合の外でなら戦場に手を加えられる
	}
	if (!playing() || !teamOf[id] || !CFG.blocks.playersCanBuild) {
		return playing() ? "ブロックの設置と破壊は、いま使えません" : "ブロックを変えられるのは試合中だけです"
	}
	if (inVehicle(id)) {
		return "乗り物から降りてから作業してください"
	}
	if (isProtected(x, y, z)) {
		return "ここは復活地点・旗・NPC などを守るため、変えられません"
	}
	return isFull(x, y, z) ? "戦場で変わったブロックが上限に達しました。自動修復が進むまで待ってください" : ""
}
const explainRefusal = (id, reason, now) => {
	const profile = profileOf(id)
	if (now - (profile.blockNoticeAt || 0) > 3000) {
		profile.blockNoticeAt = now
		say(id, reason, "#ffcf6b")
	}
}
// 掘ったブロックは地面に落とさず、そのまま持ち物に入れて資材にする
const takeDugBlock = (id, item) => {
	if (item && api.giveItem(id, item, 1) > 0) {
		profileOf(id).keepNames.add(item)
	}
}

const blastResist = (name) => (BLAST_RESIST.find(([word]) => name.includes(word)) || ["", 0])[1]
// 本物の爆発は1ブロックずつ届くので、硬いブロックほど壊れにくいよう確率で決める
const canBlastBreak = (x, y, z, name) => {
	if (!inStage(x, y, z)) {
		return true
	}
	return playing() && CFG.blocks.blastBreaks && !isProtected(x, y, z) && !isFull(x, y, z) && Math.random() < 1 - blastResist(name) * 0.25
}
const breakBlock = (x, y, z, name) => {
	noteChange(x, y, z, name, "Air", "blast")
	api.setBlock(x, y, z, "Air")
}
// 兵器の爆発。地面には、戦車でも抜け出せる坂のついたすり鉢状の穴を開ける
const blastBlocks = ([cx, cy, cz], radius) => {
	const reach = Math.ceil(radius)
	for (let dx = -reach; dx <= reach; dx++) {
		for (let dz = -reach; dz <= reach; dz++) {
			for (let dy = -reach; dy <= reach; dy++) {
				const distance = dy < 0 ? Math.hypot(dx, dz) - dy : Math.hypot(dx, dy, dz)
				if (distance > radius + 0.3) {
					continue
				}
				const [x, y, z] = [cx + dx, cy + dy, cz + dz]
				const name = api.getBlock(x, y, z)
				if (name === "Air" || name === "Unloaded" || distance > radius - blastResist(name) + 0.3 || !inStage(x, y, z) || isProtected(x, y, z) || isFull(x, y, z)) {
					continue
				}
				breakBlock(x, y, z, name)
			}
		}
	}
}
// 兵器コードから呼ばれる。戦場があるときは、ブロックの破壊をこちらで引き受けて true を返す
globalThis.blastWarBlocks = (center, radius) => {
	if (match.ready && playing() && CFG.blocks.blastBreaks && radius > 0) {
		safe(() => blastBlocks(center.map(Math.floor), radius))
	}
	return match.ready
}
// 戦車が土のうや木箱に乗り上げたときに呼ばれる。踏みつぶせたら true
globalThis.crushWarBlock = (x, y, z) => safe(() => {
	const canCrush = (name) => CFG.blocks.tankCrushes.some((word) => name.includes(word))
	const name = api.getBlock(x, y, z)
	if (!playing() || !canCrush(name) || !inStage(x, y, z) || isProtected(x, y, z) || isFull(x, y, z)) {
		return false
	}
	breakBlock(x, y, z, name)
	if (name.includes("Log")) {
		// 幹を倒したら、上に残る幹と葉も一緒に片付ける
		for (let dy = 1; dy <= 7; dy++) {
			for (let dx = -2; dx <= 2; dx++) {
				for (let dz = -2; dz <= 2; dz++) {
					const part = api.getBlock(x + dx, y + dy, z + dz)
					if (part.includes("Leaves") || (dx === 0 && dz === 0 && part.includes("Log"))) {
						breakBlock(x + dx, y + dy, z + dz, part)
					}
				}
			}
		}
	}
	return true
}, false)

// --- 戦場の自動修復 ---
const TILE = 8 // 壊れた場所を保存するときの、1区画の幅
const damagedTiles = new Set() // 試合の間に変わったことのある区画の番号
const repairQueue = [] // これから直すブロック
let restoreGroups = [] // World Code の保存し直しで控えを失った区画の、設計図からの建て直し
let savedDamage = ""
let damageSavedAt = 0

const tileOf = (lx, lz) => Math.floor((lx + CFG.map.halfX + 1) / TILE) * 100 + Math.floor((lz + CFG.map.halfZ + 1) / TILE)
const noteChange = (x, y, z, from, to, kind) => {
	const key = cellKey(x, y, z)
	const cell = changedBlocks.get(key)
	const original = cell ? cell.original : from
	if (to === original) {
		changedBlocks.delete(key)
		return
	}
	changedBlocks.set(key, { x, y, z, original, kind, at: api.now() })
	const [lx, , lz] = localCell(x, y, z)
	damagedTiles.add(tileOf(lx, lz))
}
// 試合の区切りで、置かれたブロックも含めて全部を元に戻し始める
const repairStage = () => {
	for (const cell of changedBlocks.values()) {
		cell.kind = "final"
	}
	repairQueue.length = 0
}
const isRepairDue = ({ kind, at }, now) => {
	const wait = { blast: CFG.repair.blastSec, dug: CFG.repair.dugSec }[kind] || 0
	return kind === "final" || (wait > 0 && now - at >= wait * 1000)
}
// 毎秒、直す時期が来たブロックを下から順に並べる
const planRepairs = (now) => {
	if (repairQueue.length === 0 && changedBlocks.size > 0) {
		for (const cell of changedBlocks.values()) {
			if (isRepairDue(cell, now)) {
				repairQueue.push(cell)
			}
		}
		repairQueue.sort((a, b) => b.y - a.y) // 後ろから取り出す
	}
	if (changedBlocks.size === 0 && restoreGroups.length === 0) {
		damagedTiles.clear()
	}
	const text = [...damagedTiles].join(",")
	if (text !== savedDamage && now - damageSavedAt >= 5000) {
		savedDamage = text
		damageSavedAt = now
		safe(() => api.setLobbyDbValue(DB_DAMAGE, text))
	}
}
// 人や乗り物を埋めてしまわないように、近くにだれかいる所は後回しにする
const isOccupied = ({ x, y, z, kind }, positions) => {
	const range = kind === "dug" ? CFG.repair.dugKeepRange : 2
	const center = [x + 0.5, y + 0.5, z + 0.5]
	return positions.some((pos) => flatDistance(pos, center) < range && Math.abs(pos[1] + 0.9 - center[1]) < range + 1) ||
		(kind !== "final" && !!callVehicle("isVehicleNear", center, 5))
}
const tickRepairs = () => {
	restoreTiles()
	if (repairQueue.length === 0) {
		return
	}
	const now = api.now()
	const positions = api.getPlayerIds().map((id) => api.getPosition(id))
	const limit = playing() ? CFG.repair.blocksPerTick : CFG.repair.finalBlocksPerTick
	for (let n = 0; n < limit && repairQueue.length > 0; n++) {
		const cell = repairQueue.pop()
		const { x, y, z, original } = cell
		const key = cellKey(x, y, z)
		// 並べたあとで、また掘られたり置かれたりした所は飛ばす
		if (changedBlocks.get(key) !== cell || !isRepairDue(cell, now) || !api.isBlockInLoadedChunk(x, y, z)) {
			continue
		}
		if (isOccupied(cell, positions)) {
			cell.at += 5000
			continue
		}
		api.setBlock(x, y, z, original)
		changedBlocks.delete(key)
	}
}
// 控えを失った区画を、読み込まれた所から1組ずつ設計図どおりに建て直す
const restoreTiles = () => {
	const i = restoreGroups.findIndex((jobs) => jobs.every(({ from }) => api.isBlockInLoadedChunk(from[0], from[1], from[2])))
	if (i < 0) {
		return
	}
	const jobs = restoreGroups[i]
	let left = CFG.build.rectsPerTick
	while (left > 0 && jobs.length > 0 && !api.isNearInterrupt()) {
		const { block } = jobs[0]
		const pieces = splitRect(jobs[0], CFG.build.rectBlocks)
		pieces.forEach((piece) => api.setBlockRect(piece.from, piece.to, block))
		left -= pieces.length
		jobs.shift()
	}
	if (jobs.length === 0) {
		restoreGroups.splice(i, 1)
		flags.forEach((flag) => (flag.painted = ""))
	}
}
const forgetDamage = () => {
	changedBlocks.clear()
	damagedTiles.clear()
	repairQueue.length = 0
	restoreGroups = []
}
const loadDamage = () => {
	const text = String(safe(() => api.getLobbyDbValue(DB_DAMAGE), "") || "")
	const tiles = text.split(",").filter(Boolean).map(Number).filter(Number.isInteger)
	if (!match.ready || tiles.length === 0) {
		return
	}
	savedDamage = text
	tiles.forEach((tile) => damagedTiles.add(tile))
	const { halfX, halfZ, lobby } = CFG.map
	const parts = []
	for (const [x1, y1, z1, x2, y2, z2, block] of createPlan()) {
		if (y1 >= lobby.y) {
			continue
		}
		for (const tile of tiles) {
			const left = Math.floor(tile / 100) * TILE - halfX - 1
			const near = (tile % 100) * TILE - halfZ - 1
			const part = [Math.max(x1, left), y1, Math.max(z1, near), Math.min(x2, left + TILE - 1), y2, Math.min(z2, near + TILE - 1), block]
			if (part[0] <= part[3] && part[2] <= part[5]) {
				parts.push(part)
			}
		}
	}
	restoreGroups = groupJobs(parts)
}

// ============================================================================
// 9. 兵器の出撃枠
// ============================================================================
// 出撃枠の種類ごとに1つ作る
const createSortieDesk = ({ label, unit, settings, zoneName, inZone }) => {
	const active = new Map() // 出撃中のプレイヤーID -> チーム
	const readyAt = new Map() // プレイヤーID -> 次に出撃できる時刻
	const waitOf = (id) => Math.max(0, Math.ceil(((readyAt.get(id) || 0) - api.now()) / 1000))
	return {
		label,
		waitOf, // 復活までの残り秒数。待っていなければ 0
		priceOf: (key) => (settings.price && settings.price[key]) || 0, // すぐ出撃するときの値段。0 なら買えない
		// 復活を待たずに run で出撃する。出撃できなければ、待ち時間を元に戻して false を返す
		skipWait(id, run) {
			const until = readyAt.get(id)
			readyAt.delete(id)
			try {
				run()
			} finally {
				if (!active.has(id) && until) {
					readyAt.set(id, until)
				}
			}
			return active.has(id)
		},
		// 待ち時間が終わったら知らせる
		second(id, now) {
			if (readyAt.has(id) && now >= readyAt.get(id)) {
				readyAt.delete(id)
				say(id, `${label}が復活しました。自陣の${zoneName}から無料で出撃できます`, "#8fe388")
			}
		},
		// 出撃できない理由。出撃できるなら ""
		refusal(id) {
			const team = teamOf[id]
			if (!match.ready) {
				return ""
			}
			if (!playing() || !team) {
				return `${label}は試合中だけ出撃できます`
			}
			const wait = waitOf(id)
			if (wait > 0) {
				return `${label}は復活待ちです。残り${wait}秒${settings.price ? "。ショップの「兵器出撃」でコインを払えば、すぐ出撃できます" : ""}`
			}
			if ([...active].filter(([other, side]) => other !== id && side === team).length >= settings.maxPerTeam) {
				return `${label}は1チーム同時に${settings.maxPerTeam}${unit}までです`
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
const inBaseZone = (id, team, { x1, x2, z1, z2 }, margin) => {
	const [x, , z] = forTeam(team, toLocal(api.getPosition(id)))
	return x >= x1 - margin && x <= x2 + margin && z >= z1 - margin && z <= z2 + margin
}
const onRunway = (id, team) => !CFG.jet.runwayOnly || inBaseZone(id, team, CFG.map.base.runway, 8)
const desks = {
	jet: createSortieDesk({ label: "戦闘機", unit: "機", settings: CFG.jet, zoneName: "滑走路", inZone: onRunway }),
	transport: createSortieDesk({ label: "輸送機", unit: "機", settings: CFG.transport, zoneName: "滑走路", inZone: onRunway }),
	tank: createSortieDesk({
		label: "戦車", unit: "両", settings: CFG.tank, zoneName: "車両エリア",
		inZone: (id, team) => inBaseZone(id, team, CFG.map.base.motorPool, 4),
	}),
}
const deskOf = (group) => desks[group] || desks.jet
const resetSorties = () => Object.values(desks).forEach((desk) => desk.reset())
const launch = (id, key) => {
	const { group } = SORTIES[key]
	const { jetPad, transportPad, tankPads } = CFG.map.base
	const refusal = inVehicle(id) ? "もう乗り物に乗っています" : deskOf(group).refusal(id)
	if (refusal) {
		say(id, refusal, "#ffcf6b")
	} else if (typeof globalThis.launchJetAt !== "function") {
		say(id, "兵器のコード（jet_fighter.js）が入っていません", "#ffcf6b")
	} else if (match.ready && teamOf[id]) {
		const pads = group === "tank" ? tankPads : [group === "transport" ? transportPad : jetPad]
		callVehicle("launchJetAt", id, pads.map((pad) => standAt(forTeam(teamOf[id], pad))), facingEnemy(teamOf[id]), key)
	}
}
// ショップでの出撃。復活待ちの間に選んだときは、コインを払ってすぐ出撃する
const buySortie = (id, key) => {
	const desk = deskOf(SORTIES[key].group)
	const price = desk.priceOf(key)
	if (!playing() || !teamOf[id] || inVehicle(id) || !price || !desk.waitOf(id)) {
		launch(id, key)
		return
	}
	const profile = profileOf(id)
	const { name } = SORTIES[key]
	if (profile.coins < price) {
		say(id, `コインが足りません。${name}は${price}コインです（いま ${profile.coins}コイン）。あと${desk.waitOf(id)}秒待てば無料で復活します`, "#ffcf6b")
	} else if (desk.skipWait(id, () => launch(id, key))) {
		addStats(id, { coins: -price })
		saveProfile(id)
		say(id, `${name}を${price}コインで買いました（残り ${profile.coins}コイン）`, "#8fe388")
	}
}
// 復活待ちの間だけ、出撃ボタンを値段の表示に変える
const showSortieShop = (id) => {
	for (const [key, sortie] of Object.entries(SORTIES)) {
		const desk = deskOf(sortie.group)
		const price = desk.priceOf(key)
		if (price) {
			show(id, "sortie:" + key, { buyButtonText: playing() && desk.waitOf(id) ? `${price}コイン` : "出撃" }, (changes) => api.updateShopItemForPlayer(id, SHOP_SORTIE, key, changes))
		}
	}
}

// 兵器コードから使う関数。group は jet / transport / tank
globalThis.getWarTeam = (id) => teamOf[id]
globalThis.canSpawnWarJet = (id, group) => deskOf(group).refusal(id) === ""
globalThis.getWarJetRefusal = (id, group) => deskOf(group).refusal(id)
globalThis.onWarJetSpawned = (id, group) => {
	deskOf(group).spawned(id)
	if (group === "transport" && teamOf[id]) {
		for (const ally of teamMembers(teamOf[id])) {
			if (ally !== id) {
				say(ally, `${api.getEntityName(id)} が輸送機を出しました。滑走路の先で右クリックすると乗れます`, "#8fd3ff")
			}
		}
	}
}
globalThis.onWarJetLost = (id, destroyed, group) => deskOf(group).lost(id, destroyed)
globalThis.onWarVehicleDestroyed = (attacker) => {
	if (playing() && teamOf[attacker]) {
		addStats(attacker, { vehicles: 1, coins: CFG.coins.vehicle })
		say(attacker, `敵の兵器を撃破しました。コイン +${CFG.coins.vehicle}`, "#ffd27a")
	}
}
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
		return builder.place
			? [title, line("戦場が広い新しい形になりました"), line("管理者が !buildwar で建て直せます", "#c8d2dc"), coins]
			: [title, line("戦場がまだありません"), line("管理者が !buildwar here で建築できます", "#c8d2dc"), coins]
	}
	if (match.phase === "result") {
		return [title, line(match.result, "#ffd27a"), line(`赤 ${match.tickets.red} 対 青 ${match.tickets.blue}`), coins]
	}
	if (!playing() || !teamOf[id]) {
		const count = api.getPlayerIds().length
		const state = match.startAt === null
			? `参加者を待っています  ${count} / ${CFG.minPlayers}`
			: `開始まで  ${Math.max(0, Math.ceil((match.startAt - now) / 1000))}秒`
		const myVote = votes.get(id)
		return [
			title, line(state),
			line("次のモードの投票", "#ffd27a"),
			...Object.entries(MODES).map(([key, info]) => line(`${info.name}  ${voteCount(key)}票${key === myVote ? "  投票済み" : ""}`, key === myVote ? "#8fe388" : "#ffffff")),
			line("兵科  " + kit), line("称号  " + TITLES[profile.title].name, TITLES[profile.title].color),
			line("NPC か Bキーのショップで変更", "#c8d2dc"),
			line(`通算キル ${profile.kills}  占領 ${profile.captures}  勝利 ${profile.wins}`), coins,
		]
	}
	const team = TEAMS[teamOf[id]]
	const { red, blue } = match.tickets
	const jetWait = desks.jet.waitOf(id)
	const rallyLeft = Math.ceil((match.rallyUntil[teamOf[id]] - now) / 1000)
	return [
		title,
		line("残り時間  " + clock(Math.max(0, Math.ceil((match.endsAt - now) / 1000)))),
		styled("赤 ", TEAMS.red.color), styled(String(red), TEAMS.red.color), styled("  対  ", "#ffffff"), line(`青 ${blue}`, TEAMS.blue.color),
		...mode.status(), line(""),
		line(`${team.name}  ${kit}`, team.color),
		...(rallyLeft > 0 ? [line(`ラリー中  残り${rallyLeft}秒`, "#8fe388")] : []),
		...(jetWait > 0 ? [line(`戦闘機  復活まで${jetWait}秒`, "#ffcf6b")] : []),
		line(`キル ${profile.roundKills}  占領 ${profile.roundCaptures}`),
		coins,
	]
}
const LEADERBOARD = {
	name: { displayName: "名前", sortPriority: 0 },
	team: { displayName: "チーム", sortPriority: 1 },
	title: { displayName: "称号", sortPriority: 2 },
	kit: { displayName: "兵科", sortPriority: 3 },
	kills: { displayName: "キル", sortPriority: 4 },
	captures: { displayName: "占領", sortPriority: 5 },
	wins: { displayName: "勝利", sortPriority: 6 },
	coins: { displayName: "コイン", sortPriority: 7 },
}
// --- チャット（全体・赤チーム・青チーム） ---
// 選べるのは、全体と自分のチームだけ。相手チームのチャットは、送ることも見ることもできない
const CHAT_ALL = { label: "全体", color: "#ffffff", bg: "rgba(70, 78, 88, 0.9)" }
const chatInfo = (channel) => (TEAMS[channel] ? { label: TEAMS[channel].name, color: TEAMS[channel].color, bg: TEAMS[channel].tagColor } : CHAT_ALL)
const showChatChannels = (id) =>
	showOption(id, "chatChannels", ["all", teamOf[id]].filter(Boolean).map((channel) => {
		const { label, bg } = chatInfo(channel)
		return { channelName: channel, elementContent: label, elementBgColor: bg }
	}))
// チャット欄で選ばれているチャンネルを覚える。選び直したら、!chat での切替は取り消す
const noteChatChannel = (id, channelName) => {
	const profile = profileOf(id)
	const picked = TEAMS[channelName] ? "team" : "all"
	if (picked !== profile.chatPicked) {
		profile.chatPicked = picked
		profile.chatForced = null
	}
}
const chatChannelOf = (id) => {
	const { chatPicked, chatForced } = profileOf(id)
	return (chatForced || chatPicked) === "team" && teamOf[id] ? teamOf[id] : "all"
}
const CHAT_WORDS = { all: "all", "全体": "all", team: "team", "チーム": "team", red: "red", "赤": "red", "赤チーム": "red", blue: "blue", "青": "blue", "青チーム": "blue" }
const switchChat = (id, word) => {
	const team = teamOf[id]
	const key = word.toLowerCase()
	const asked = has(CHAT_WORDS, key) ? CHAT_WORDS[key] : null
	if (word && !asked) {
		say(id, "!chat だけで切り替わります。!chat 全体 / !chat チーム でも選べます", "#ffcf6b")
	} else if (!team && asked !== "all") {
		say(id, "チームチャットは、試合が始まってチームが決まると使えます", "#ffcf6b")
	} else if (TEAMS[asked] && asked !== team) {
		say(id, "相手チームのチャットは使えません", "#ffcf6b")
	} else {
		const toTeam = asked ? asked !== "all" : chatChannelOf(id) === "all"
		profileOf(id).chatForced = toTeam ? "team" : "all"
		const { label, color } = chatInfo(toTeam ? team : "all")
		say(id, `チャットを「${label}」に切り替えました。${toTeam ? "味方だけに見えます" : "全員に見えます"}`, color)
	}
}
// だれに、どの印を付けて届けるか
const routeChat = (id) => {
	const channel = chatChannelOf(id)
	const { label, color } = chatInfo(channel)
	const tag = { prefixContent: [[styled(`[${label}] `, color)]] }
	return Object.fromEntries(api.getPlayerIds().map((other) => [other, channel === "all" || teamOf[other] === channel ? tag : false]))
}
const updateScreen = (id, now) => {
	const profile = profileOf(id)
	const active = playing() && !!teamOf[id]
	safe(() => showSortieShop(id))
	safe(() => showChatChannels(id))
	if (inVehicle(id)) {
		delete profile.shown.RightInfoText // 搭乗中は兵器側が使う。降りたら書き直す
	} else {
		showOption(id, "RightInfoText", hudText(id, now))
	}
	if (active) {
		showOption(id, "secsToRespawn", mode.respawnSec(teamOf[id], now))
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
		team: team ? team.short : "-", title: TITLES[profile.title].name, kit: CLASSES[profile.classId].name,
		kills: team ? profile.roundKills : profile.kills, captures: team ? profile.roundCaptures : profile.captures,
		wins: profile.wins, coins: profile.coins,
	}
	show(id, "board", values, (v) => api.setTargetedPlayerSettingForEveryone(id, "lobbyLeaderboardValues", v, true))
	showTitleShop(id)
}

// ============================================================================
// 11. NPC
// ============================================================================
// メッシュの枠を節約するため、ロビーの3人はロビーにいる間だけ、基地と拠点のNPCは試合の間だけ出す
const LOBBY_BOOTHS = [
	{ name: "モード投票", prompt: "次のモードに投票する", x: 0, color: "Yellow Concrete", head: "general", action: "vote" },
	{ name: "KIT変更（兵科）", prompt: "兵科を選ぶ", x: -8, color: "Green Concrete", head: "trader_black", action: "class" },
	{ name: "称号変更", prompt: "称号を選ぶ", x: 8, color: "Orange Concrete", head: "wizard", action: "title" },
]
const npcs = [
	...LOBBY_BOOTHS.map((booth) => ({ ...booth, inLobby: true, pos: [booth.x, CFG.map.lobby.y, 3 - CFG.map.lobby.half], face: [0, 0, 1] })),
	...["red", "blue"].flatMap((team) => [
		{ team, name: "補給NPC（物資・兵科）", prompt: "ブロックやアイテムを買う・兵科を選ぶ", pos: forTeam(team, CFG.map.base.supplyNpc), face: [-TEAMS[team].side, 0, 0], action: "supply" },
		{ team, name: "航空機 出撃受付", prompt: "乗る機体を選ぶ", pos: forTeam(team, CFG.map.base.jetNpc), face: [0, 0, 1], action: "sortie" },
		{ team, name: "戦車 出撃受付", prompt: "戦車で出撃する", pos: forTeam(team, CFG.map.base.tankNpc), face: [0, 0, 1], action: "tank" },
	]),
	// 占領しているチームだけが使える、拠点の補給NPC
	...flags.map((flag) => ({
		flag, name: `拠点${flag.id} 補給NPC`, prompt: "ブロックやアイテムを買う", head: "trader_black", action: "supply",
		pos: flag.pos.map((v, i) => v + CFG.map.flagNpc[i]), face: [-1, 0, -1],
	})),
].map((npc) => ({ ...npc, id: null, retryAt: 0 }))
let npcsDirty = false
let npcsSavedAt = 0

const deleteNpc = (npc) => {
	const { id } = npc
	npc.id = null
	if (id !== null) {
		npcsDirty = true
		safe(() => api.deleteMeshEntity(id))
	}
}
const updateNpcs = (now) => {
	for (const npc of npcs) {
		if (!!npc.inLobby !== (match.phase === "lobby") || (npc.flag && !mode.uses(npc.flag))) {
			deleteNpc(npc)
			npc.retryAt = 0
			continue
		}
		if (npc.id !== null || now < npc.retryAt) {
			continue
		}
		npc.retryAt = now + 5000
		const id = api.attemptCreateMeshEntity("Person", { size: 1, pose: "standing", textures: { head: npc.head || "general" } }, npc.name)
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
	npcs.forEach(deleteNpc)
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
const NPC_SHOPS = { class: SHOP_CLASS, vote: SHOP_VOTE, title: SHOP_TITLE, sortie: SHOP_SORTIE }
const useNpc = (id, npc, now) => {
	const profile = profileOf(id)
	if (npc.action === "supply") {
		if (canUseSupply(npc, teamOf[id])) {
			api.openShop(id, false, SHOP_SUPPLY)
		} else if (now >= profile.npcReadyAt) {
			profile.npcReadyAt = now + 1000
			say(id, npc.flag ? `拠点${npc.flag.id}を占領すると、ここで物資を買えます` : "敵チームの補給NPCは使えません", "#ffcf6b")
		}
		return
	}
	if (NPC_SHOPS[npc.action]) {
		api.openShop(id, false, NPC_SHOPS[npc.action])
		return
	}
	// 押しっぱなしで何度も呼ばれるので、1秒に1回だけ受け付ける
	if (now >= profile.npcReadyAt) {
		profile.npcReadyAt = now + 1000
		launch(id, npc.action)
	}
}

// ============================================================================
// 12. 戦場の設計図
// ============================================================================
// [x1, y1, z1, x2, y2, z2, ブロック] を並べる。座標は origin からのずれで、y = 0 が地面のブロック
const createPlan = () => {
	const jobs = []
	const { halfX, halfZ, clearHeight, digDepth, lobby, base } = CFG.map
	const { front } = base
	const fill = (x1, y1, z1, x2, y2, z2, block) =>
		jobs.push([Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2), Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2), block])
	// 左右反対の場所にも同じ物を作り、両チームの条件をそろえる
	const both = (x1, y1, z1, x2, y2, z2, block, blueBlock) => {
		fill(x1, y1, z1, x2, y2, z2, block)
		fill(-x1, y1, z1, -x2, y2, z2, blueBlock || block)
	}
	// (dx, dz) を原点として置く
	const at = (put, dx, dz) => (x1, y1, z1, x2, y2, z2, ...blocks) => put(x1 + dx, y1, z1 + dz, x2 + dx, y2, z2 + dz, ...blocks)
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
		// 塹壕や防空壕を掘れるよう、地面の下を厚くしておく
		fill(-halfX, -digDepth, -halfZ, halfX, -4, halfZ, "Stone")
		fill(-halfX, -3, -halfZ, halfX, -1, halfZ, "Dirt")
		fill(-halfX, 0, -halfZ, halfX, 0, halfZ, "Grass Block")
		// 外周の壁
		walls(fill, -halfX, 1, -halfZ, halfX, 5, halfZ, "Stone Bricks")
		walls(fill, -halfX, 6, -halfZ, halfX, 6, halfZ, "Light Gray Concrete")
		// 両方の基地を結ぶ道と、そこから各拠点へ入る道。南は滑走路の先から拠点Bへ続く
		both(front, 0, -3, 0, 0, 3, "Gravel")
		both(-61, 0, -20, -55, 0, -4, "Gravel")
		fill(-3, 0, 4, 3, 0, 15, "Gravel")
		both(-103, 0, 43, -29, 0, 47, "Gravel")
	}

	// 赤の基地と、左右反対の青の基地。基地の中の座標は、正面の壁を x = 0 として書く
	const bases = () => {
		const put = at(both, front, 0)
		put(-25, 0, -36, -1, 0, 52, "Light Gray Concrete")
		// 正面の低い壁。中央の門、滑走路の前、車両エリアの前は開けておく
		for (const [z1, z2] of [[1 - halfZ, -36], [-16, -6], [6, 36], [53, halfZ - 1]]) {
			put(0, 1, z1, 0, 3, z2, "White Concrete")
			put(0, 4, z1, 0, 4, z2, "Red Concrete", "Blue Concrete")
		}
		sandbags(put, 4, -9, 4, -6)
		sandbags(put, 4, 6, 4, 9)

		// 司令部（復活する建物）
		put(-24, 0, -10, -10, 0, 10, "Smooth Stone")
		walls(put, -24, 1, -10, -10, 5, 10, "White Concrete")
		walls(put, -24, 6, -10, -10, 6, 10, "Red Concrete", "Blue Concrete")
		put(-24, 6, -10, -10, 6, 10, "Red Concrete", "Blue Concrete")
		put(-23, 6, -9, -11, 6, 9, "Light Gray Concrete")
		walls(put, -24, 7, -10, -10, 7, 10, "Stone Bricks")
		put(-10, 1, -2, -10, 3, 2, "Air")
		put(-20, 1, -10, -18, 3, -10, "Air")
		put(-20, 1, 10, -18, 3, 10, "Air")
		for (const z of [-7, 5]) {
			put(-10, 2, z, -10, 3, z + 2, "Glass")
		}
		put(-22, 0, -1, -11, 0, 1, "Red Concrete", "Blue Concrete")
		for (const z of [-8, 8]) {
			put(-23, 1, z, -23, 2, z, "Crate")
			put(-17, 5, z, -17, 5, z, "Glow Lamp")
		}
		const [nx, , nz] = base.supplyNpc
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
		walls(put, -24, 1, 28, -20, 9, 32, "White Concrete")
		put(-25, 10, 27, -19, 10, 33, "Light Gray Concrete")
		walls(put, -24, 11, 28, -20, 12, 32, "Glass")
		put(-25, 13, 27, -19, 13, 33, "Red Concrete", "Blue Concrete")
		put(-22, 14, 30, -22, 17, 30, "Block of Iron")

		// 車両出撃エリア。奥の1両分だけ屋根がある
		const pool = base.motorPool
		both(pool.x1, 0, pool.z1, pool.x2, 0, pool.z2, "Gray Concrete")
		for (const x of [pool.x1, pool.x1 + 8, pool.x2]) {
			both(x, 0, pool.z1, x, 0, pool.z2, "Yellow Concrete")
		}
		for (const x of [pool.x1, pool.x2]) {
			both(x, 1, pool.z1, x, 5, pool.z1, "Block of Iron")
			both(x, 1, pool.z1 + 8, x, 5, pool.z1 + 8, "Block of Iron")
		}
		both(pool.x1 - 1, 6, pool.z1 - 1, pool.x2 + 1, 6, pool.z1 + 9, "Green Concrete")

		// 格納庫（滑走路の南）と、北の兵舎
		put(-24, 0, 58, -6, 0, 74, "Light Gray Concrete")
		walls(put, -24, 1, 58, -6, 7, 74, "Smooth Stone")
		put(-22, 1, 58, -8, 6, 58, "Air")
		put(-24, 8, 58, -6, 8, 74, "Red Concrete", "Blue Concrete")
		put(-23, 8, 60, -7, 8, 72, "Gray Concrete")
		put(-22, 1, 71, -19, 2, 72, "Crate")
		put(-11, 1, 70, -8, 1, 72, "Hollow Crate")
		for (const z of [-54, -72]) {
			put(-23, 0, z, -9, 0, z + 9, "Smooth Stone")
			walls(put, -23, 1, z, -9, 4, z + 9, "Green Concrete")
			put(-23, 5, z, -9, 5, z + 9, "Green Concrete")
			put(-17, 1, z + 9, -15, 3, z + 9, "Air")
			put(-9, 1, z + 4, -9, 3, z + 5, "Air")
			put(-21, 2, z + 9, -20, 3, z + 9, "Glass")
			put(-12, 2, z + 9, -11, 3, z + 9, "Glass")
			put(-17, 4, z + 5, -16, 4, z + 5, "Glow Lamp")
		}
	}

	// 四角い建物。窓と出入口を壁に開け、ruin のときは角と屋根を崩す
	const house = (put, x1, z1, x2, z2, floors, wall, ruin) => {
		const cx = Math.floor((x1 + x2) / 2)
		const cz = Math.floor((z1 + z2) / 2)
		put(x1, 0, z1, x2, 0, z2, "Smooth Stone")
		for (let f = 0; f < floors; f++) {
			const y = f * 5
			walls(put, x1, y + 1, z1, x2, y + 4, z2, wall)
			put(x1, y + 5, z1, x2, y + 5, z2, "Light Gray Concrete")
			// 窓。1階は撃ち合える高さの穴、2階から上も同じ並び
			for (let x = x1 + 2; x <= x2 - 3; x += 4) {
				put(x, y + 2, z1, x + 1, y + 3, z1, "Air")
				put(x, y + 2, z2, x + 1, y + 3, z2, "Air")
			}
			for (let z = z1 + 2; z <= z2 - 3; z += 4) {
				put(x1, y + 2, z, x1, y + 3, z + 1, "Air")
				put(x2, y + 2, z, x2, y + 3, z + 1, "Air")
			}
			// 上の階への階段。1階ごとに置く側を変え、頭がぶつからないよう天井を開ける
			const sz = f % 2 ? z2 - 1 : z1 + 1
			put(x1 + 3, y + 5, sz, x1 + 6, y + 5, sz, "Air")
			stairs(put, x1 + 3, y + 1, sz, 1, 0, 4, "Stone Bricks")
		}
		// 出入口は四方に開け、袋小路を作らない
		put(cx, 1, z1, cx + 1, 3, z1, "Air")
		put(cx, 1, z2, cx + 1, 3, z2, "Air")
		put(x1, 1, cz, x1, 3, cz + 1, "Air")
		put(x2, 1, cz, x2, 3, cz + 1, "Air")
		const top = floors * 5
		if (!ruin) {
			walls(put, x1, top + 1, z1, x2, top + 1, z2, wall)
			return
		}
		put(x2 - 2, top - 2, z2 - 3, x2, top, z2, "Air")
		put(x2 - 1, top - 4, z2 - 1, x2, top - 3, z2, "Air")
		put(x1, top - 1, z2 - 2, x1 + 1, top, z2, "Air")
		put(x2 - 2, top - 1, z1, x2, top, z1 + 1, "Air")
		put(x2 - 1, 1, z2 + 1, x2 + 1, 1, z2 + 2, "Cracked Stone Bricks")
		put(x2, 2, z2 + 1, x2, 2, z2 + 1, "Messy Stone")
		put(cx + 3, 1, cz - 1, cx + 3, 1, cz, "Cracked Stone Bricks")
	}

	const flagStand = ({ pos }) => {
		const [x, y, z] = pos
		fill(x - 1, y, z - 1, x + 1, y, z + 1, "Smooth Stone")
		fill(x, y + 1, z, x, y + FLAG_POLE, z, "Block of Iron")
	}

	// 拠点A : 市街地廃墟。座標は旗を原点として書く
	const city = () => {
		const { pos, radius } = CFG.map.flags[0]
		const [cx, , cz] = pos
		const put = at(fill, cx, cz)
		put(-46, 0, -33, 46, 0, 29, "Gray Concrete")
		circle(put, 0, 0, radius, 0, "Stone Bricks")
		for (const [x1, z1, x2, z2, floors, wall, ruin] of CITY_HOUSES) {
			house(put, x1, z1, x2, z2, floors, wall, ruin)
		}
		// 広場を囲む土嚢と、崩れた壁。角は戦車が入れる広さを開ける
		sandbags(put, -10, -2, -10, 2)
		sandbags(put, 10, -2, 10, 2)
		sandbags(put, -2, -10, 2, -10)
		sandbags(put, -2, 10, 2, 10)
		put(-5, 1, 4, -5, 2, 5, "Cracked Stone Bricks")
		put(5, 1, -5, 5, 2, -4, "Cracked Stone Bricks")
		// 路地の荷物
		for (const [x, z] of [[-11, -28], [10, -24], [7, 24], [9, 20], [31, -10], [-32, -2], [30, 20], [-32, 24]]) {
			put(x, 1, z, x + 1, 2, z, "Crate")
			put(x, 1, z + 1, x, 1, z + 1, "Hollow Crate")
		}
	}

	// 拠点B : 中央司令基地。座標は旗を原点として書く
	const command = () => {
		const { pos, radius } = CFG.map.flags[1]
		const [cx, , cz] = pos
		const put = at(fill, cx, cz)
		// 前後左右の4か所に同じ物を置く
		const four = (x1, y1, z1, x2, y2, z2, block) => {
			for (const side of [1, -1]) {
				put(x1, y1, z1 * side, x2, y2, z2 * side, block)
				put(-x1, y1, z1 * side, -x2, y2, z2 * side, block)
			}
		}
		put(-28, 0, -28, 28, 0, 28, "Light Gray Concrete")
		// ヘリポート
		circle(put, 0, 0, radius + 1, 0, "Yellow Concrete")
		circle(put, 0, 0, radius, 0, "Gray Concrete")
		four(5, 0, 0, 6, 0, 6, "White Concrete")
		four(0, 0, 0, 4, 0, 1, "White Concrete")
		// 周囲の低い壁。各辺の中央と、角の近くを開ける
		four(7, 1, 28, 20, 2, 28, "Stone Bricks")
		four(28, 1, 7, 28, 2, 20, "Stone Bricks")
		// 手前と奥の指揮所。屋上へ上がれる
		for (const side of [1, -1]) {
			const post = (x1, y1, z1, x2, y2, z2, block) => put(x1 * side, y1, z1 * side, x2 * side, y2, z2 * side, block)
			post(-8, 0, -25, 8, 0, -18, "Smooth Stone")
			walls(post, -8, 1, -25, 8, 4, -18, "White Concrete")
			post(-8, 5, -25, 8, 5, -18, "Green Concrete")
			walls(post, -8, 6, -25, 8, 6, -18, SANDBAG)
			post(-1, 1, -18, 1, 3, -18, "Air")
			post(-1, 1, -25, 1, 3, -25, "Air")
			post(-8, 1, -22, -8, 3, -21, "Air")
			post(-6, 2, -18, -4, 3, -18, "Air")
			post(4, 2, -18, 6, 3, -18, "Air")
			stairs(post, 13, 1, -21, -1, 0, 5, "Stone Bricks")
			post(8, 6, -21, 8, 6, -21, "Air")
		}
		// 四隅の見張り台。塔の内側の縁へ、広場の側から上る
		for (const [dx, dz] of [[22, 22], [26, 22], [22, 26], [26, 26]]) {
			four(dx, 1, dz, dx, 7, dz, "Block of Iron")
		}
		four(22, 7, 22, 26, 7, 26, "Green Concrete")
		walls(four, 22, 8, 22, 26, 8, 26, SANDBAG)
		stairs(four, 22, 1, 15, 0, 1, 7, "Stone Bricks")
		four(22, 8, 22, 22, 8, 22, "Air")
		// コンテナと土のう。戦車が左右から入れるよう、間を広く開ける
		put(-18, 1, 10, -16, 2, 14, "Orange Concrete")
		put(16, 1, 10, 18, 2, 14, "Blue Concrete")
		put(-18, 1, -14, -16, 2, -11, "Green Concrete")
		put(16, 1, -14, 18, 2, -11, "Red Concrete")
		for (const side of [1, -1]) {
			sandbags(put, 11 * side, -2, 11 * side, 2)
			for (const x of [-7, 4]) {
				sandbags(put, x, 11 * side, x + 3, 11 * side)
			}
		}
	}

	// 拠点C : 丘陵通信基地。6段の高台
	const hill = () => {
		const { pos, radius } = CFG.map.flags[2]
		const [cx, , cz] = pos
		HILL_RADII.forEach((r, i) => {
			for (const [w, d] of hillSpans(r)) {
				fill(cx - w, i + 1, cz - d, cx + w, i + 1, cz + d, i > 3 ? "Rocky Dirt" : "Grass Block")
			}
		})
		const top = HILL_RADII.length
		circle(fill, cx, cz, radius, top, "Andesite Bricks")
		sandbags(fill, cx - 11, cz - 2, cx - 11, cz + 2, top + 1)
		sandbags(fill, cx + 11, cz - 2, cx + 11, cz + 2, top + 1)
		sandbags(fill, cx - 3, cz - 11, cx + 2, cz - 11, top + 1)
		sandbags(fill, cx - 3, cz + 11, cx + 2, cz + 11, top + 1)
		fill(cx - 5, top + 1, cz - 5, cx - 4, top + 2, cz - 5, "Stone")
		fill(cx + 4, top + 1, cz + 5, cx + 5, top + 2, cz + 5, "Stone")
		// 通信塔。北東の縁に立てる
		const [tx, tz] = [cx + 9, cz - 9]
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
		for (const [dx, dz, block] of [[-19, -8, "Stone"], [-21, 7, "Messy Stone"], [-8, -20, "Andesite"], [10, 20, "Stone"], [20, 8, "Andesite"], [19, -9, "Messy Stone"], [-9, 19, "Stone"]]) {
			const y = hillHeight(cx + dx, cz + dz)
			fill(cx + dx, y, cz + dz, cx + dx + 2, y + 2, cz + dz + 1, block)
			fill(cx + dx + 1, y + 3, cz + dz, cx + dx + 1, y + 3, cz + dz + 1, block)
		}
	}

	// 拠点の間の平地。左右に同じ物を置き、丘の周りの空き地だけは別に埋める
	const midfield = () => {
		for (const [put, area] of [[both, FIELD], [fill, HILL_SIDE]]) {
			const { rocks, trees, houses } = area
			const trucks = area.trucks || []
			const containers = area.containers || []
			for (const [x, z] of area.sandbags) {
				sandbags(put, x, z, x + 4, z)
			}
			for (const [x, z] of rocks) {
				put(x, 1, z, x + 2, 1, z + 2, "Messy Stone")
				put(x, 2, z, x + 1, 3, z + 1, "Stone")
			}
			for (const [x, z] of trucks) {
				put(x, 1, z, x + 5, 3, z + 1, "Gray Concrete")
				put(x, 2, z, x + 1, 2, z + 1, "Air")
			}
			for (const [x, z] of trees) {
				put(x, 1, z, x, 5, z, "Maple Log")
				put(x - 2, 5, z - 2, x + 2, 6, z + 2, "Maple Leaves")
				put(x - 1, 7, z - 1, x + 1, 7, z + 1, "Maple Leaves")
			}
			// コンテナ置き場。戦車も通れる幅で並べる
			for (const [x, z, block, high] of containers) {
				put(x, 1, z, x + 7, 3, z + 2, block)
				if (high) {
					put(x, 4, z, x + 7, 6, z + 2, high)
				}
			}
			for (const [x1, z1, x2, z2, floors, wall, ruin] of houses) {
				house(put, x1, z1, x2, z2, floors, wall, ruin)
			}
		}
	}

	// 上空ロビー。北の壁に、NPC が立つ3つの受付を並べる
	const skyLobby = () => {
		const { y, half } = lobby
		fill(-half, y + 1, -half, half, y + 6, half, "Air")
		fill(-half, y, -half, half, y, half, "Light Gray Concrete")
		fill(-half + 1, y, -half + 1, half - 1, y, half - 1, "Glass")
		walls(fill, -half, y + 1, -half, half, y + 5, half, "Glass")
		fill(-half, y + 6, -half, half, y + 6, half, "Glass")
		walls(fill, -half, y + 6, -half, half, y + 6, half, "Light Gray Concrete")
		for (const x of [-half, half]) {
			for (const z of [-half, half]) {
				fill(x, y + 1, z, x, y + 6, z, x < 0 ? "Red Concrete" : "Blue Concrete")
			}
		}
		const back = 1 - half
		for (const { x, color } of LOBBY_BOOTHS) {
			fill(x - 3, y, back, x + 3, y, back + 4, "Smooth Stone")
			fill(x - 1, y, back + 5, x + 1, y, -4, "Light Gray Concrete")
			fill(x - 3, y + 1, back, x + 3, y + 4, back, "White Concrete")
			fill(x - 3, y + 4, back, x + 3, y + 4, back + 3, color)
			fill(x - 2, y + 1, back, x + 2, y + 1, back, color)
			fill(x - 3, y + 1, back + 3, x - 3, y + 3, back + 3, "Block of Iron")
			fill(x + 3, y + 1, back + 3, x + 3, y + 3, back + 3, "Block of Iron")
			fill(x, y + 4, back + 2, x, y + 4, back + 2, "Glow Lamp")
		}
		// 出現する場所と、受付までの通路
		fill(-9, y, -3, 9, y, -3, "Light Gray Concrete")
		fill(-4, y, -2, 4, y, 6, "Light Gray Concrete")
		fill(-3, y, -1, 3, y, 5, "Gray Concrete")
		// 赤と青の待機場所
		for (const [side, color] of [[-1, "Red Concrete"], [1, "Blue Concrete"]]) {
			fill(side * 11, y, 1, side * 7, y, 10, color)
			fill(side * 11, y + 1, 10, side * 7, y + 1, 10, "Sandstone")
			fill(side * 11, y + 1, 1, side * 11, y + 1, 2, "Crate")
			fill(side * 11, y + 2, 1, side * 11, y + 2, 1, "Crate")
		}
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
// 市街地の建物 [x1, z1, x2, z2, 階数, 壁, 廃墟か]。拠点Aの旗からのずれ
const CITY_HOUSES = [
	[-28, -30, -18, -20, 2, "White Concrete", false],
	[-6, -31, 5, -21, 2, "Bricks", true],
	[17, -30, 27, -20, 3, "Light Gray Concrete", false],
	[-28, -6, -19, 5, 1, "Brown Concrete", true],
	[19, -6, 28, 4, 2, "White Concrete", true],
	[-27, 17, -17, 25, 1, "Bricks", true],
	[-15, 18, -5, 27, 2, "Light Gray Concrete", false],
	[17, 17, 27, 25, 1, "Brown Concrete", true],
	[-44, -22, -34, -12, 2, "Bricks", false],
	[-44, 6, -34, 16, 1, "White Concrete", true],
	[34, -24, 44, -14, 2, "Light Gray Concrete", true],
	[34, 5, 43, 15, 1, "Bricks", false],
]
// 平地に置く物 [x, z]。赤の側（左）の位置で、右にも自動で左右反対に置かれる
const FIELD = {
	sandbags: [[-94, 9], [-74, 14], [-56, 9], [-44, 16], [-90, 28], [-60, 30], [-36, 32], [-100, 38], [-50, 51], [-104, 60], [-84, 84], [-28, 76], [-14, 84], [-24, 9], [-9, -8], [-32, -9], [-50, -12], [-80, -12], [-100, -9], [-8, -30], [-9, -50], [-8, -70], [-40, -88], [-72, -86], [-95, -90], [-9, -88]],
	rocks: [[-86, 14], [-66, 20], [-50, 24], [-38, 8], [-102, 26], [-78, 32], [-94, 54], [-108, 80], [-70, 88], [-40, 56], [-34, 88], [-18, 78], [-90, -11], [-38, -14], [-7, -22], [-6, -60], [-24, -90], [-84, -92], [-109, -60]],
	trucks: [[-84, 22], [-44, 38], [-104, 70], [-20, 90], [-73, -9], [-9, -40], [-56, -91]],
	trees: [[-107, 14], [-98, 18], [-70, 26], [-54, 36], [-88, 37], [-107, 57], [-96, 90], [-64, 52], [-46, 90], [-34, 26], [-80, 9], [-8, 91], [-16, -13], [-7, -80], [-32, -92], [-66, -92], [-108, -88], [-44, -8], [-108, -46]],
	containers: [[-90, 60, "Orange Concrete", "Green Concrete"], [-78, 60, "Green Concrete"], [-90, 69, "Blue Concrete"], [-78, 69, "Red Concrete", "Orange Concrete"], [-90, 78, "Green Concrete"], [-78, 78, "Orange Concrete"]],
	houses: [[-58, 62, -48, 72, 2, "Bricks", false], [-42, 64, -32, 73, 1, "White Concrete", true], [-58, 76, -48, 84, 1, "Brown Concrete", true]],
}
// 丘の周りにだけ置く物。左側では、同じ場所に市街地がある
const HILL_SIDE = {
	sandbags: [[16, -44], [92, -74], [90, -30], [18, -22]],
	rocks: [[22, -52], [92, -44], [98, -54], [26, -34]],
	trees: [[18, -31], [17, -58], [28, -78], [103, -42], [94, -64], [107, -70]],
	houses: [[14, -75, 24, -66, 1, "Bricks", true], [94, -86, 104, -77, 1, "White Concrete", false]],
}
const HILL_RADII = [26, 24, 22, 20, 18, 16]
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
	pieces: [], // いまの作業を、1回の命令で置ける大きさに切り分けた残り
	rectBlocks: 0,
	rectsPerTick: 0,
	failures: 0,
	by: null, // 建築を始めた管理者。遠い場所を読み込ませるため、作業場所の上空へ連れていく
	plan: null, // 確認待ちの建築 { word, origin, until }
	place: null, // 前に建てた場所。!buildwar で同じ場所に建て直すのに使う
	waitTicks: 0,
	saidPercent: 0,
	percent: () => Math.floor((builder.next / Math.max(1, builder.jobs.length)) * 100),
}
// 直方体を、1回の命令で置ける大きさに切り分ける。いちばん少ない数で済む切り方を選ぶ
const AXIS_ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]
const splitRect = ({ from, to }, limit) => {
	const size = from.map((v, i) => to[i] - v + 1)
	let step = null
	let fewest = Infinity
	for (const order of AXIS_ORDERS) {
		const lengths = [1, 1, 1]
		let room = limit
		for (const axis of order) {
			lengths[axis] = Math.min(size[axis], room)
			room = Math.floor(room / lengths[axis])
		}
		const count = size.reduce((n, v, i) => n * Math.ceil(v / lengths[i]), 1)
		if (count < fewest) {
			fewest = count
			step = lengths
		}
	}
	const pieces = []
	for (let y = from[1]; y <= to[1]; y += step[1]) {
		for (let x = from[0]; x <= to[0]; x += step[0]) {
			for (let z = from[2]; z <= to[2]; z += step[2]) {
				pieces.push({ from: [x, y, z], to: [x, y, z].map((v, i) => Math.min(v + step[i] - 1, to[i])) })
			}
		}
	}
	return pieces
}
// 読み込みの単位（32ブロック四方）で切り分け、同じ場所の作業を1つの組にまとめる。順番は同じ場所の中で保たれる
const groupJobs = (plan) => {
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
					groups.get(key).jobs.push({ from, to, block })
				}
			}
		}
	}
	// 隣へ隣へと進むよう、列ごとに向きを変えて並べる
	return [...groups.values()]
		.sort((a, b) => a.cx - b.cx || (a.cx % 2 ? b.cz - a.cz : a.cz - b.cz))
		.map((group) => group.jobs)
}

const groundUnder = (id) => api.getBlockCoordinatesPlayerStandingOn(id)[0] || api.getPosition(id).map((v, i) => Math.floor(v) - (i === 1 ? 1 : 0))
// !buildwar は前に建てた場所（初めてなら CFG.map.origin）に、!buildwar here は足元の地面に建てる。どちらも2回目の入力で始まる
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
		const origin = word === "here" ? groundUnder(id) : builder.place || CFG.map.origin
		const { halfX, halfZ, clearHeight, digDepth } = CFG.map
		builder.plan = { word, origin, until: now + 30000 }
		const range = (i, below, above) => `${origin[i] - below} から ${origin[i] + above}`
		say(id, `x ${range(0, halfX, halfX)}、z ${range(2, halfZ, halfZ)}、高さ ${range(1, digDepth, clearHeight)} と、上空のロビーを作り替えます。この中の今のブロックは消えます`, "#ffcf6b")
		say(id, `よければ30秒以内に、もう一度 !buildwar${word ? " " + word : ""} と入力してください`, "#ffcf6b")
		if (!word && !builder.place) {
			const [x, y, z] = groundUnder(id)
			say(id, `あなたの足元の地面は x ${x}, y ${y}, z ${z} です。ここを戦場の中心と地面の高さにするなら !buildwar here を使ってください`)
		}
		return
	}
	setOrigin(plan.origin)
	Object.assign(builder, { running: true, by: id, jobs: groupJobs(createPlan()).flat(), next: 0, pieces: [], rectBlocks: CFG.build.rectBlocks, rectsPerTick: CFG.build.rectsPerTick, failures: 0, waitTicks: 0, saidPercent: 0, plan: null })
	saveBuiltPlace(0)
	forgetDamage()
	removeNpcs()
	flags.forEach((flag) => (flag.painted = ""))
	callVehicle("dismissJet", id)
	hoverBuilder(id)
	announce("戦場の建築を始めます", "#ffd27a", "trumpetNote1")
}
// 建築する管理者を、作業場所の上空に浮かせておく
const hoverBuilder = (id) => api.setClientOptions(id, { invincible: true, gravityMultiplier: 0 })

// 1つ置く。Bloxd に断られたら false を返し、次の tick に量を減らしてやり直す
const placeRect = (from, to, block) => {
	try {
		api.setBlockRect(from, to, block)
		return true
	} catch (error) {
		builder.failures++
		const max = Number((/([0-9]+) is the max/.exec(String(error)) || [])[1])
		if (max > 0 && max < builder.rectBlocks) {
			builder.rectBlocks = max // 1回に置ける数の上限が変わったとき
		} else {
			builder.rectsPerTick = Math.max(1, Math.floor(builder.rectsPerTick / 2))
			builder.rectBlocks = builder.failures > 5 ? Math.max(1, Math.floor(builder.rectBlocks / 2)) : builder.rectBlocks
		}
		builder.pieces = []
		if (builder.failures === 1 || builder.failures === 20) {
			logError("建築の命令を断られたため、量を減らして続けます: " + error)
		}
		return false
	}
}
const tickBuilder = (now) => {
	for (let n = 0; n < builder.rectsPerTick && builder.next < builder.jobs.length; n++) {
		const job = builder.jobs[builder.next]
		if (!api.isBlockInLoadedChunk(job.from[0], job.from[1], job.from[2])) {
			loadPlace(job)
			return
		}
		if (n > 0 && api.isNearInterrupt()) {
			break
		}
		if (builder.pieces.length === 0) {
			builder.pieces = splitRect(job, builder.rectBlocks)
		}
		const { from, to } = builder.pieces[builder.pieces.length - 1]
		if (!placeRect(from, to, job.block)) {
			return
		}
		builder.pieces.pop()
		builder.waitTicks = 0
		if (builder.pieces.length === 0) {
			builder.next++
		}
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
			hoverBuilder(builder.by)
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
// 建てた場所の記録（版,x,y,z）。版 0 は建築の途中
const saveBuiltPlace = (version) => {
	match.ready = version === MAP_VERSION
	builder.place = [OX, OY, OZ]
	safe(() => api.setLobbyDbValue(DB_BUILT, [version, OX, OY, OZ].join(",")))
}
const loadBuiltPlace = () => {
	const saved = String(safe(() => api.getLobbyDbValue(DB_BUILT), null)).split(",").map(Number)
	const version = saved[0]
	const origin = saved.slice(1)
	if (origin.length === 3 && origin.every(Number.isInteger)) {
		setOrigin(origin)
		builder.place = origin
		match.ready = version === MAP_VERSION
	}
}
const finishBuild = () => {
	if (builder.by && api.playerIsInGame(builder.by)) {
		safe(() => api.setClientOptionToDefault(builder.by, "gravityMultiplier"))
	}
	Object.assign(builder, { running: false, jobs: [], next: 0 })
	saveBuiltPlace(MAP_VERSION)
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
	cantChangeError: "ここのブロックは変えられません",
	lobbyLeaderboardInfo: LEADERBOARD,
}
const setUpPlayer = (id, now) => {
	const profile = loadProfile(id)
	api.setClientOptions(id, PLAYER_OPTIONS)
	markShopChoice(id, SHOP_CLASS, CLASSES, profile.classId)
	markShopChoice(id, SHOP_SPAWN, SPAWN_CHOICES, profile.spawn)
	showTitleShop(id)
	if (!match.ready) {
		return
	}
	if (playing()) {
		joinMatch(id, smallerTeam(), now)
	} else {
		enterLobby(id)
		say(id, "MODERN WARFARE へようこそ。3人のNPC か Bキーのショップで、モード投票・兵科・称号を選べます", "#ffd27a")
	}
}
// World Code の保存直後や、サーバーの起動時に1回だけ動く
const startUp = (now) => {
	started = true
	safe(createShops)
	removeOldNpcs(now)
	loadBuiltPlace()
	loadDamage()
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
		safe(() => updateNpcs(now))
		flags.forEach((flag) => safe(() => paintFlag(flag)))
		safe(() => planRepairs(now))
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
	} else {
		safe(tickRepairs)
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
	"!vote": (id, now, word) => {
		const key = findKey(MODES, word)
		if (key) {
			castVote(id, key)
		} else {
			api.openShop(id, false, SHOP_VOTE)
			say(id, "!vote 1 のように番号でも投票できます（" + Object.values(MODES).map(({ name }, i) => `${i + 1} ${name}`).join("  ") + "）")
		}
	},
	"!title": (id, now, word) => {
		const key = findKey(TITLES, word)
		if (key) {
			chooseTitle(id, key)
		} else {
			api.openShop(id, false, SHOP_TITLE)
		}
	},
	"!chat": (id, now, word) => switchChat(id, word),
	"!warhelp": (id) => {
		say(id, "!chat 全体チャットとチームチャットの切替。チャット欄のボタンでも選べます")
		say(id, "Bキーのショップ、またはロビーのNPCで、兵科・モード投票・称号・出撃地点・兵器を選べます")
		say(id, "!class 兵科   !vote モード投票   !title 称号   !spawn 出撃地点")
		say(id, "滑走路で !jet stealth / !jet attacker / !jet transport   車両エリアで !tank   降りるときは !eject")
		say(id, "旗のそばに立つと拠点を占領できます。戦車に乗ったままでも占領できます")
		say(id, "試合中はブロックを置いたり掘ったりできます。自陣か占領した拠点の補給NPCで、コインと交換に物資を買えます")
		if (isAdmin(id)) {
			say(id, "管理者: !buildwar here 足元に戦場を建築   !warstart すぐ開始   !warend 試合を終える")
		}
	},
	"!buildwar": requestBuild,
	"!warstart": adminOnly((id, now) => {
		if (!match.ready || match.phase !== "lobby") {
			say(id, match.ready ? "もう試合中です" : `先に !buildwar${builder.place ? "" : " here"} で戦場を建築してください`, "#ffcf6b")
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
	Object.values(desks).forEach((desk) => desk.lost(playerId, false))
	if (votes.delete(playerId)) {
		showVotes()
	}
	delete teamOf[playerId]
}

onClose = () => {
	saveAll()
	removeNpcs()
}

onPlayerChat = (playerId, chatMessage, channelName) => {
	safe(() => noteChatChannel(playerId, channelName))
	const words = String(chatMessage).trim().split(/\s+/)
	const name = words[0]
	const word = words[1] || ""
	const command = has(COMMANDS, name.toLowerCase()) && COMMANDS[name.toLowerCase()]
	if (command) {
		safe(() => command(playerId, api.now(), word))
		return false
	}
	return safe(() => routeChat(playerId), false) // 失敗したときは、相手に漏れないよう送信をやめる
}

const SHOP_ACTIONS = {
	[SHOP_CLASS]: [CLASSES, (id, key) => chooseClass(id, key, api.now())],
	[SHOP_SUPPLY]: [SUPPLIES, buySupply],
	[SHOP_VOTE]: [MODES, castVote],
	[SHOP_TITLE]: [TITLES, chooseTitle],
	[SHOP_SPAWN]: [SPAWN_CHOICES, chooseSpawn],
	[SHOP_SORTIE]: [SORTIES, (id, key) => {
		buySortie(id, key)
		if (inVehicle(id)) {
			api.openShop(id, true) // 乗れたら、開いているショップを閉じて操縦できるようにする
		}
	}],
}
onPlayerBoughtShopItem = (playerId, categoryKey, itemKey) => {
	const [entries, run] = SHOP_ACTIONS[categoryKey] || []
	if (entries && has(entries, itemKey)) {
		safe(() => run(playerId, itemKey))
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
			callVehicle("leaveVehicle", killedPlayer) // 預けていた持ち物が戻ってから消す
			disarm(killedPlayer) // 買った物資は預かり、復活したときに返す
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
	const reason = safe(() => changeRefusal(playerId, x, y, z), "")
	if (reason !== "") {
		safe(() => explainRefusal(playerId, reason, api.now()))
		return "preventChange"
	}
}
onPlayerChangeBlock = (playerId, x, y, z, fromBlock, toBlock, droppedItem) => {
	if (playing() && teamOf[playerId] && inStage(x, y, z)) {
		safe(() => noteChange(x, y, z, fromBlock, toBlock, toBlock === "Air" ? "dug" : "placed"))
		if (toBlock === "Air") {
			safe(() => takeDugBlock(playerId, droppedItem))
			return "preventDrop"
		}
	}
}
// 本物の手りゅう弾やRPGの爆発と、ブロックが自然に変わる動き
onWorldAttemptChangeBlock = (x, y, z, fromBlock, toBlock, initiatorDbId, extraInfo) => {
	if (extraInfo && extraInfo.cause === "Explosion" && !safe(() => canBlastBreak(x, y, z, fromBlock), false)) {
		return "preventChange"
	}
}
onWorldChangeBlock = (x, y, z, fromBlock, toBlock) => {
	if (playing() && inStage(x, y, z)) {
		safe(() => noteChange(x, y, z, fromBlock, toBlock, "blast"))
		return "preventDrop"
	}
}

onEntityDeleted = (eId) => {
	const npc = npcs.find((n) => n.id === eId)
	if (npc) {
		npc.id = null
	}
}
})()
