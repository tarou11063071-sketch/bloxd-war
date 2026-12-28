// ============================================================================
// Bloxd.io World Code : MODERN WARFARE（拠点占領・チームデスマッチ・攻防戦）
//
// 使い方 : World Code（F8）にこのファイルを貼り付け、CFG.admins に自分の名前を入れて保存。
//          戦場の中心にしたい地面に立ち、チャットで !buildwar here を2回入力すると建築する。
//          2人以上集まると、ロビーの投票で決まったモードで試合が始まる。
//          前の版で建てた戦場があるときは、!buildwar を2回入力すると、同じ場所に広い新しい戦場を建て直す。
//          攻防戦は専用の要塞を使う。!buildwar のあとに !buildhq を2回入力すると建築し、投票で選べるようになる。
// 兵器   : jet_fighter.js を、このファイルの「下」にまるごと貼り付けると、戦闘機・攻撃機・輸送機・戦車が使える。
// 選択   : ロビーのNPCか、Bキーのショップで、兵科・モード投票・称号などを選ぶ
// 工作   : 試合中は、ブロックを置いたり掘ったりして、壁・塹壕・防空壕を作れる。物資は補給NPCからコインで買う。
//          爆発や採掘で壊れた戦場は自動で直り、試合が終わると全部元どおりになる
// 命令   : !class 兵科   !vote モード投票   !title 称号   !spawn 出撃地点   !chat 全体・チームチャットの切替   !warhelp 一覧
// 言語   : !lang で日本語と英語を切り替える。Bキーのショップでも選べ、選んだ言語は人ごとに保存される
// 管理者 : !buildwar here 足元に戦場を建築（!buildwar なら前と同じ場所に）   !buildhq 要塞を建築
//          !warstart すぐ開始   !warend 試合を終える
// ============================================================================
;(() => {
// ============================================================================
// 1. 設定
// ============================================================================
const CFG = {
	language: "ja", // まだ言語を選んでいない人に出す言語（ja 日本語 / en 英語）
	mode: "conquest", // だれも投票しなかったときのモード（conquest / deathmatch / hq_assault）

	// --- 管理者 ---
	admins: ["YourName"], // !buildwar などを使えるプレイヤー名
	ownerIsAdmin: true, // ワールドの所有者は、名前を書かなくても管理者として扱う

	// --- Bloxd.io のゲームモード（survival / survivaladventure / peaceful / peacefuladventure / creative） ---
	gamemodes: { lobby: "survivaladventure", match: "survival" },

	// --- 試合 ---
	minPlayers: 2,
	lobbySec: 60, // ロビーで、人数がそろってから試合が始まるまでの秒数
	matchSec: 12 * 60,
	resultSec: 10,
	emptyTeamSec: 20, // 片方のチームが全員抜けてから、この秒数で試合を終える

	// --- チームデスマッチ（deathmatch） ---
	deathmatchKills: 60, // チーム全体で、先にこの数だけ倒したほうの勝ち

	// --- 拠点占領（conquest）。Bloxd.io 公式の Frontline を参考に、拠点を持ち続けるほど有利にしてある ---
	conquest: {
		tickets: 300,
		killTickets: 1, // 1キルで減る、倒された側のチケット
		bleedSec: 4, // 拠点を持っているチームが、この秒数ごとに相手のチケットを減らす
		bleedByFlags: { 1: 1, 2: 2, 3: 3 }, // 持っている拠点の数 -> 減らす枚数。1つだけでも減らせる
		respawnSec: 5,
		rallySec: 20, // 拠点を占領したチームは、この秒数だけ復活が早くなる（ラリー）
		rallyRespawnSec: 2,
	},

	// --- 攻防戦（hq_assault）。赤が攻め、青が守り。3つの拠点を順番に攻める ---
	hqMatchSec: 15 * 60,
	hqDefenseTickets: 100, // 守り側のチケット。守り側が1人倒れるたびに1減り、0になると守り側は復活できなくなる
	hqDefenseTicketBonus: 35, // 拠点が1つ落ちるたびに、守り側へ足すチケット
	hqAttackRespawnSec: 5, // 攻め側は無限に復活できる
	hqDefenseRespawnSec: 3,
	hqCaptureRates: [4, 4, 2.5], // 第1・第2・第3拠点のゲージ（%）が、人数差1人につき1秒で進む量
	hqCaptureMaxLead: 3, // ゲージの速さに数える人数差の上限
	hqGaugeDecay: 2, // 拠点の中に攻め側がいないとき、ゲージが1秒で戻る量
	hqCaptureCoins: 30, // 拠点を落としたとき、攻略に参加した人がもらうコイン
	// 陣営ごとに使える兵器と、同時に出せる数（戦車は2種類の合計、戦闘機も2種類の合計で数える）
	hqSorties: { red: { tank: 3, lightTank: 3, car: 3, attacker: 2, stealth: 2, transport: 1 }, blue: { tank: 2, lightTank: 2, car: 3, stealth: 2 } },

	// --- 復活 ---
	respawnSec: 3, // チームデスマッチ
	// 試合の始めに、全員が持っているブロックと数。倒れても、使っていない分は残る
	startBlocks: { "Sandstone": 64, "Stone Bricks": 32 },
	spawnShieldSec: 3, // 復活直後の無敵時間。自分から攻撃すると切れる

	// --- 拠点 ---
	captureHeight: 8, // 旗の足元から上下これ以内にいれば、拠点の中とみなす
	captureRate: 2, // 拠点占領のゲージは1%ずつ動く。人数差1人につき、1秒に何%進むか（2なら、1人で50秒、5人で10秒）

	// --- コイン ---
	coins: { kill: 10, capture: 20, vehicle: 30, heal: 2, win: 50, join: 10 },

	// --- 衛生兵のスキル ---
	heal: { radius: 5, amount: 40, cooldownSec: 15 },

	// --- 兵器の出撃枠（jet は、ステルス戦闘機と対地攻撃機の合計） ---
	// 撃墜されるか空中で脱出すると、lostCooldownSec 秒で自動的に復活する。price のコインを払えば、待たずにすぐ出撃できる
	jet: { maxPerTeam: 3, lostCooldownSec: 120, price: { stealth: 60, attacker: 80 } },
	transport: { maxPerTeam: 1, lostCooldownSec: 60 },
	// 戦車（主力戦車と軽戦車の合計）は、lossesBeforeCooldown 両を失うまでは、すぐ次を出せる。その数に達すると復活待ちになり、数え直す
	tank: { maxPerTeam: 3, lostCooldownSec: 60, lossesBeforeCooldown: 2 },
	// 車は Bloxd.io にもとからある乗り物を使う。vehicle には Light Blue Car のほか、City Mini / Muscle Car / Police Car / Off Roader / Armored Car なども書ける
	// hp は爆発に耐える量。emptySec 秒のあいだ近くにだれもいなければ片付ける
	car: { vehicle: "Light Blue Car", hp: 120, maxPerTeam: 3, lostCooldownSec: 10, emptySec: 60 },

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
	sortieRange: 35, // 前線で、復活する場所や前線のNPCからこの距離までなら、戦車や戦闘機を出せる。自陣の基地なら、どこからでも出せる
	supplyRange: 8, // 補給NPCからこの距離までなら、物資を買える

	// --- 戦闘区域 ---
	outOfAreaSec: 10, // 戦闘区域の外に出たとき、自陣へ戻されるまでの秒数
	wallHeight: 48, // 戦場を囲む見えない壁の高さ。これより上は、外へ出た人をその場で押し戻す
	airWallGap: 5, // 航空機は、戦場の端からこの距離だけ内側で止まる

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
		halfX: 200,
		halfZ: 135,
		digDepth: 7, // 地面の下に敷く土と石の厚さ。いちばん下の1段は壊せない
		clearHeight: 34, // 地面からこの高さまでを、建築の前に空にする。ブロックを置けるのもここまで
		lobby: { y: 45, half: 13 },
		// pos 旗の位置、radius 占領できる範囲の半径、spawns その拠点から復活するときの場所
		flags: [
			{ id: "A", name: "市街地廃墟", pos: [-80, 0, -72], radius: 12, spawns: { red: [[-94, 0, -84], [-94, 0, -60]], blue: [[-66, 0, -84], [-66, 0, -60]] } },
			{ id: "B", name: "中央司令基地", pos: [0, 0, 62], radius: 12, spawns: { red: [[-24, 0, 71], [-24, 0, 53]], blue: [[24, 0, 53], [24, 0, 71]] } },
			{ id: "C", name: "丘陵通信基地", pos: [80, 6, -72], radius: 12, spawns: { red: [[66, 6, -69], [66, 6, -75]], blue: [[94, 6, -75], [94, 6, -69]] } },
		],
		flagNpc: [7, 0, 7], // 占領した拠点で物資を売るNPCの位置。旗からのずれ
		// 赤の基地。青は自動で反対側になる
		base: {
			front: -174, // 基地の正面の壁
			spawns: [[-193, 0, -4], [-193, 0, 0], [-193, 0, 4], [-190, 0, -4], [-190, 0, 0], [-190, 0, 4]],
			supplyNpc: [-186, 1, -6],
			jetNpc: [-191, 1, 37], // 滑走路の横の、黄色い台の位置
			jetPad: [-188, 0, 45], // 戦闘機が現れる場所。ここから敵陣の方向へ離陸する
			transportPad: [-171, 0, 45], // 輸送機は、滑走路の先で仲間を待つ
			runway: { x1: -198, x2: -164, z1: 40, z2: 49 },
			tankPads: [[-184, 0, -22], [-193, 0, -22], [-188, 0, -30]], // 先頭から順に、空いている所へ戦車が現れる
			motorPool: { x1: -197, x2: -180, z1: -34, z2: -18 },
			// ブロックを置くことも壊すこともできない範囲。復活する建物、滑走路、車両エリアと出口
			safe: [{ x1: -199, x2: -182, z1: -12, z2: 12 }, { x1: -199, x2: -163, z1: 35, z2: 51 }, { x1: -199, x2: -173, z1: -36, z2: -14 }],
		},
	},

	// --- 攻防戦の要塞（!buildhq で建てる） ---
	// 西の低地から東の司令部へ、2段の崖を上がっていく。座標は要塞の中心からのずれで、y は足元の地面の高さ
	hqMap: {
		offset: [0, 0, 320], // 上の戦場の中心から、要塞の中心までのずれ。戦場と重ならないようにする
		halfX: 240,
		halfZ: 125,
		digDepth: 7,
		clearHeight: 42,
		terraces: [{ x: 14, y: 8 }, { x: 124, y: 16 }], // この x から東の地面が、y の高さになる
		// 攻める順に並べた拠点
		//   radius 占領できる範囲、height その上下の幅、pole 旗ざおの高さ、npc 補給NPCの位置（旗からのずれ）
		//   attack, defense その拠点を攻めている間の、攻め側と守り側の復活地点（空なら基地）
		//   yard 前線の車両エリア。守り側が使い、拠点が落ちたあとは攻め側が使う
		//   guns 守り側の固定砲台。type は aa 対空砲、at 対戦車砲、mg 重機関銃。face は正面の向き（無ければ西の攻め側）
		flags: [
			{
				id: "1", label: "第1拠点", name: "前哨基地", pos: [-80, 6, -20], radius: 10, height: 8, pole: 8, npc: [5, 0, 7],
				attack: [], defense: [[-20, 0, -34], [-20, 0, -29], [-15, 0, -34], [-15, 0, -29]],
				yard: { x1: -54, x2: -35, z1: -22, z2: 1, y: 0, npc: [-50, 0, 4], pads: [[-48, 0, -16], [-40, 0, -16], [-44, 0, -5]] },
				guns: [{ type: "at", pos: [-93, 7, -20] }, { type: "mg", pos: [-90, 7, -29] }, { type: "mg", pos: [-90, 7, -7] }, { type: "aa", pos: [-67, 7, -20] }],
			},
			{
				id: "2", label: "第2拠点", name: "防衛要塞", pos: [40, 10, 14], radius: 10, height: 8, pole: 8, npc: [6, 0, -7],
				attack: [[-84, 6, -30], [-76, 6, -30], [-84, 6, -10], [-76, 6, -10]], defense: [[133, 16, -7], [134, 16, 2], [134, 16, 16], [134, 16, 21]],
				yard: { x1: 66, x2: 85, z1: -15, z2: 8, y: 8, npc: [64, 8, -5], pads: [[72, 8, -9], [80, 8, -9], [76, 8, 2]] },
				guns: [{ type: "at", pos: [28, 13, 3] }, { type: "mg", pos: [28, 13, 25] }, { type: "mg", pos: [52, 13, 25], face: [0, 0, 1] }, { type: "aa", pos: [52, 13, 3] }],
			},
			{
				id: "3", label: "第3拠点「司令部」", name: "司令部", pos: [150, 18, 0], radius: 10, height: 6, pole: 5, npc: [10, 0, 9],
				attack: [[32, 10, 9], [32, 10, 19], [36, 10, 22], [36, 10, 7]], defense: [],
				guns: [{ type: "at", pos: [133, 17, -12] }, { type: "mg", pos: [130, 17, 9] }, { type: "mg", pos: [144, 17, -21] }, { type: "aa", pos: [158, 28, -6] }],
			},
		],
		// 基地。項目の意味は map.base と同じで、無い項目の設備は使えない
		bases: {
			red: {
				front: -214,
				spawns: [[-233, 0, -4], [-233, 0, 0], [-233, 0, 4], [-230, 0, -4], [-230, 0, 0], [-230, 0, 4]],
				supplyNpc: [-226, 1, -6],
				jetNpc: [-231, 1, 27], // 滑走路の横の、黄色い台の位置
				jetPad: [-228, 0, 35],
				transportPad: [-211, 0, 35],
				runway: { x1: -238, x2: -204, z1: 30, z2: 39 },
				tankPads: [[-224, 0, -22], [-233, 0, -22], [-228, 0, -30]],
				motorPool: { x1: -237, x2: -220, z1: -34, z2: -18 },
				safe: [{ x1: -239, x2: -222, z1: -12, z2: 12 }, { x1: -239, x2: -203, z1: 25, z2: 41 }, { x1: -239, x2: -213, z1: -36, z2: -14 }],
			},
			blue: {
				front: 214,
				spawns: [[233, 16, -4], [233, 16, 0], [233, 16, 4], [230, 16, -4], [230, 16, 0], [230, 16, 4]],
				supplyNpc: [226, 17, -6],
				jetNpc: [231, 17, 27], // 滑走路の横の、黄色い台の位置
				jetPad: [228, 16, 35],
				runway: { x1: 204, x2: 238, z1: 30, z2: 39 },
				tankPads: [[224, 16, -22], [233, 16, -22], [228, 16, -30]],
				motorPool: { x1: 220, x2: 237, z1: -34, z2: -18 },
				safe: [{ x1: 222, x2: 239, z1: -12, z2: 12, y: 16 }, { x1: 203, x2: 239, z1: 25, z2: 41, y: 16 }, { x1: 213, x2: 239, z1: -36, z2: -14, y: 16 }],
			},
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
	gunner: {
		name: "機関銃兵", icon: "GPMG", armor: IRON_ARMOR,
		desc: "GPMG、弾薬160、食料3、スコップ、鉄防具。弾幕を張って敵を足止めする",
		items: [["GPMG|RequiresAmmo"], ["Steak", 3], ["Iron Spade"], ["Ammo", 160]],
	},
	breacher: {
		name: "突入兵", icon: "Striker-12", armor: IRON_ARMOR,
		desc: "Striker-12、手りゅう弾3、発煙弾2、食料4、スコップ、鉄防具。拠点の中や塹壕での近距離戦が得意",
		items: [["Striker-12|RequiresAmmo"], ["Frag Grenade", 3], ["Smoke Grenade", 2], ["Steak", 4], ["Iron Spade"], ["Ammo", 64]],
	},
	scout: {
		name: "偵察兵", icon: "Speed Potion", armor: LIGHT_ARMOR,
		desc: "Mini Izu、移動速度ポーション2、発煙弾3、食料4、スコップ、軽装防具。すばやく回り込んで拠点を取る",
		items: [["Mini Izu|RequiresAmmo"], ["Speed Potion", 2], ["Smoke Grenade", 3], ["Steak", 4], ["Iron Spade"], ["Ammo", 64]],
	},
	antitank: {
		name: "対戦車兵", icon: "RPG", armor: IRON_ARMOR,
		desc: "Block-19、RPG 8発、食料3、スコップ、鉄防具。戦車と航空機をねらう。歩兵との撃ち合いは苦手",
		items: [["RPG", 8], ["Block-19|RequiresAmmo"], ["Steak", 3], ["Iron Spade"], ["Ammo", 48]],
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
	stealth: { name: "ステルス戦闘機", group: "jet", icon: "fa-solid fa-rocket-launch", desc: "速い万能機。機銃・ミサイル・TNT爆弾40発" },
	attacker: { name: "対地攻撃機", group: "jet", icon: "fa-solid fa-fire", desc: "遅いが頑丈。ガトリング砲・対戦車ミサイル・クラスター爆弾" },
	transport: { name: "輸送機", group: "transport", icon: "fa-solid fa-person-falling-burst", desc: "6人乗り。仲間を運び、空からグライダーで降下させる" },
	tank: { name: "主力戦車", group: "tank", icon: "fa-solid fa-truck", desc: "2人乗り。頑丈で、120mm主砲と重機関銃を持つ" },
	lightTank: { name: "軽戦車", group: "tank", icon: "fa-solid fa-truck", desc: "1人乗り。速くて装填も早いが、装甲は薄い" },
	car: { name: "車", group: "car", icon: "fa-solid fa-gauge-high", desc: "速い移動用。武器は無い。壊れてもすぐ復活する" },
}

const SPAWN_CHOICES = {
	auto: { name: "自動", icon: "fa-solid fa-location-check", desc: "チームデスマッチと攻防戦では、前線の復活地点。拠点占領では、いつも自陣の基地" },
	base: { name: "自陣基地", icon: "fa-solid fa-house", desc: "いつも基地から出撃する。戦闘機や戦車に乗るときに選ぶ" },
}

const SHOP_CLASS = "warClass"
const SHOP_SUPPLY = "warSupply"
const SHOP_VOTE = "warVote"
const SHOP_TITLE = "warTitle"
const SHOP_SORTIE = "warSortie"
const SHOP_SPAWN = "warSpawn"
const SHOP_LANG = "warLang"
const ARROW_ID = "warFlag"
const SORTIE_ARROW_ID = "warSortie"
const DB_FIELDS = { coins: "war_coins", wins: "war_wins", kills: "war_kills", captures: "war_captures", vehicles: "war_vehicles" }
const DB_CLASS = "war_class"
const DB_TITLE = "war_title" // いま名乗っている称号
const DB_TITLES = "war_titles" // コインで解放した称号
const DB_LANG = "war_lang" // 選んだ言語。選ぶまでは保存しない
const DB_ENTITIES = "warEntities"

// ============================================================================
// 2. 状態
// ============================================================================
const teamOf = Object.create(null) // プレイヤーID -> "red" / "blue"。試合に出ていない人は無し
const profiles = new Map() // プレイヤーID -> 成績と、画面表示の控え
const waitingDeploy = new Set() // 復活ボタンを押し、まだ場に出ていない人
const votes = new Map() // プレイヤーID -> 次の試合で遊びたいモード
const match = {
	phase: "lobby", // lobby -> playing -> result -> lobby
	startAt: null, // 開始の時刻。人数が足りない間は null
	endsAt: 0,
	tickets: { red: 0, blue: 0 },
	hadPlayers: { red: false, blue: false },
	emptySince: null,
	seconds: 0,
	result: "",
	rallyUntil: { red: 0, blue: 0 }, // 復活が早くなる時間の終わり
	banner: { text: "", color: "", until: 0 }, // 画面中央に大きく出す知らせ
}
let started = false
let nextSecondAt = 0
let advancedAt = 0 // 占領ゲージを最後に進めた時刻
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
const isReady = () => FIELDS.war.ready // ロビーのある戦場が建築済みか。無いうちは、ふつうのワールドのまま
const isFlying = (id) => !!callVehicle("isJetPilot", id) // 航空機の乗員と乗客
const inVehicle = (id) => !!callVehicle("isInVehicle", id) || isFlying(id) // 戦車も含む
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key)
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const flatDistance = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])
const clock = (sec) => Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0")
const styled = (str, color) => ({ str, style: { color } })

// --- 言語 ---
// 文章はすべて日本語で組み立て、画面に出す直前に、見る人の言語へ置き換える。訳は最後の TEXTS にまとめてある
const LANGS = {
	ja: { name: "日本語", icon: "fa-solid fa-globe", desc: "画面とチャットの案内を日本語で表示します" },
	en: { name: "English", icon: "fa-solid fa-globe", desc: "Show menus and messages in English" },
}
const JAPANESE = /[\u3040-\u30ff\u4e00-\u9fff]/
const langOf = (id) => {
	const profile = profiles.get(id)
	return (profile && profile.lang) || CFG.language
}
// 訳の見出しの {0} は何にでも、{0#} は数にだけ当てはまる。文字の多い見出しから順に試す
const dictionaries = new Map()
const createDictionary = (texts) => {
	const dictionary = { exact: new Map(), patterns: [], done: new Map() }
	for (const [from, to] of Object.entries(texts)) {
		const parts = from.split(/\{\d#?\}/)
		if (parts.length === 1) {
			dictionary.exact.set(from, to)
			continue
		}
		const holes = from.match(/\{\d#?\}/g)
		const literal = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
		const source = parts.map((part, i) => literal(part) + (i < holes.length ? (holes[i].includes("#") ? "(-?\\d[\\d.,]*)" : "([^]+?)") : "")).join("")
		dictionary.patterns.push({ test: new RegExp("^" + source + "$"), start: parts[0], to, weight: parts.join("").length })
	}
	dictionary.patterns.sort((a, b) => b.weight - a.weight)
	return dictionary
}
const dictionaryOf = (lang) => {
	if (!dictionaries.has(lang)) {
		// 兵器コードの訳は、兵器コードの側にある
		const vehicleTexts = typeof globalThis.getWarVehicleTexts === "function" ? globalThis.getWarVehicleTexts(lang) : {}
		dictionaries.set(lang, createDictionary({ ...vehicleTexts, ...TEXTS[lang] }))
	}
	return dictionaries.get(lang)
}
const translateText = (lang, text) => {
	if (lang === "ja" || !JAPANESE.test(text)) {
		return text
	}
	const { exact, patterns, done } = dictionaryOf(lang)
	if (done.has(text)) {
		return done.get(text)
	}
	const core = text.trim()
	const at = text.indexOf(core)
	let result = exact.get(core)
	for (let i = 0; result === undefined && i < patterns.length; i++) {
		const { test, start, to } = patterns[i]
		const found = core.startsWith(start) && core.match(test)
		if (found) {
			result = to.replace(/\{(\d)\}/g, (_, n) => translateText(lang, found[Number(n) + 1]))
		}
	}
	const out = result === undefined ? text : text.slice(0, at) + result + text.slice(at + core.length)
	if (done.size > 800) {
		done.clear() // 残り時間などで増え続けないようにする
	}
	done.set(text, out)
	return out
}
// 文字だけでなく、色の付いた文や設定のまとまりも、中の文字を全部置き換える
const translate = (lang, value) => {
	if (typeof value === "string") {
		return translateText(lang, value)
	}
	if (lang === "ja" || !value || typeof value !== "object") {
		return value
	}
	return Array.isArray(value)
		? value.map((item) => translate(lang, item))
		: Object.fromEntries(Object.entries(value).map(([key, item]) => [key, translate(lang, item)]))
}
const localize = (id, value) => translate(langOf(id), value)

// 名札や「右クリックで乗る」などの、ほかの人にも見える文字。見る人の言語に合わせて、別々に送る
const labels = new Map() // エンティティID -> { 設定の名前: { value, extra } }
const sendLabel = (viewer, target, key, { value, extra }) =>
	safe(() => api.setOtherEntitySetting(viewer, target, key, extra && langOf(viewer) === CFG.language ? null : localize(viewer, value)))
const otherLanguageViewers = () => api.getPlayerIds().filter((id) => langOf(id) !== CFG.language)
const setLabel = (target, key, value) => {
	const label = { value, extra: false }
	labels.set(target, { ...labels.get(target), [key]: label })
	api.setTargetedPlayerSettingForEveryone(target, key, translate(CFG.language, value), true)
	otherLanguageViewers().forEach((viewer) => sendLabel(viewer, target, key, label))
}
// 標準の言語の人には要らず、ほかの言語の人にだけ重ねて送る文字
const setExtraLabel = (target, key, value) => {
	const label = { value, extra: true }
	labels.set(target, { ...labels.get(target), [key]: label })
	otherLanguageViewers().forEach((viewer) => sendLabel(viewer, target, key, label))
}
const showLabelsTo = (viewer) =>
	labels.forEach((settings, target) => Object.entries(settings).forEach(([key, label]) => sendLabel(viewer, target, key, label)))
// 兵器コードから使う関数
globalThis.localizeWar = localize
globalThis.setWarLabel = setLabel
globalThis.dropWarLabel = (target) => labels.delete(target)

const say = (id, text, color) => safe(() => api.sendMessage(id, localize(id, text), { color: color || "#d8e4ee" }))
const sayAll = (text, color) => {
	if (otherLanguageViewers().length === 0) {
		api.broadcastMessage(translate(CFG.language, text), { color })
	} else {
		api.getPlayerIds().forEach((id) => say(id, text, color))
	}
}
const flash = (id, text, color, ms) => api.sendFlyingMiddleMessage(id, [styled(localize(id, text), color)], 100, ms)
const playing = () => match.phase === "playing"
const teamMembers = (team) => api.getPlayerIds().filter((id) => teamOf[id] === team)
const isAdmin = (id) =>
	CFG.admins.includes(api.getEntityName(id)) ||
	(CFG.ownerIsAdmin && !!api.ownerDbId && api.getPlayerDbId(id) === api.ownerDbId)

const announce = (text, color, sound) => {
	sayAll(text, color)
	for (const id of api.getPlayerIds()) {
		safe(() => {
			flash(id, text, color, 2500)
			if (sound) {
				api.playSound(id, sound, 0.7, 1)
			}
		})
	}
}

// 知らせを、画面中央の大きな文字でも数秒出す
const announceBig = (text, color, sound) => {
	match.banner = { text, color, until: api.now() + 5000 }
	announce(text, color, sound)
}

// --- 戦場 ---
// 青の基地の座標を、赤の基地から左右反対にして作る
const flipSpot = ([x, y, z]) => [-x, y, z]
const flipZone = ({ x1, x2, z1, z2 }) => ({ x1: -x2, x2: -x1, z1, z2 })
const flipBase = (base) => ({
	front: -base.front,
	spawns: base.spawns.map(flipSpot),
	supplyNpc: flipSpot(base.supplyNpc),
	jetNpc: flipSpot(base.jetNpc),
	jetPad: flipSpot(base.jetPad),
	transportPad: flipSpot(base.transportPad),
	runway: flipZone(base.runway),
	tankPads: base.tankPads.map(flipSpot),
	motorPool: flipZone(base.motorPool),
	safe: base.safe.map(flipZone),
})
// 戦場は2つ。war は拠点占領とチームデスマッチで使い、上空にロビーがある。hq は攻防戦の要塞
//   version   形を変えたら1つ増やす。古い版で建てた戦場は、建て直すまで使わない
//   dbBuilt   建築が済んだ場所と版の記録     dbDamage  まだ直していない場所の記録。World Code を保存し直しても修復を続けるために使う
//   origin    戦場の中心     place  建てた場所（まだなら null）     ready  使える状態か
const createField = (info) => ({
	origin: [0, 0, 0], place: null, ready: false,
	walled: false, // 外周の見えない壁があるか
	damagedTiles: new Set(), // 試合の間に変わったことのある区画の番号
	savedDamage: "", damageSavedAt: 0,
	flags: info.map.flags.map((f) => ({
		...f,
		label: f.label || "拠点" + f.id,
		pole: f.pole || 8, // 旗ざおの高さ
		npcPos: f.pos.map((v, i) => v + (f.npc || info.map.flagNpc)[i]),
		center: f.pos, // 占領範囲の中心（ワールドの座標）
		charge: 0, // ゲージの次の1%までに、たまっている量
		progress: 0, // -100（青が占領）から +100（赤が占領）
		owner: null,
		inside: { red: [], blue: [] },
		painted: "", // いま旗に塗ってある羊毛
	})),
	safe: [...info.bases.red.safe, ...info.bases.blue.safe, ...info.map.flags.map((f) => f.yard).filter(Boolean)],
	guns: info.map.flags.flatMap((f) => (f.guns || []).map((gun) => gun.pos)),
	...info,
})
const FIELDS = {
	war: createField({
		key: "war", name: "戦場", command: "!buildwar", version: 3, dbBuilt: "warBuilt", dbDamage: "warDamage", map: CFG.map,
		bases: { red: CFG.map.base, blue: flipBase(CFG.map.base) }, createPlan: () => createPlan(),
	}),
	hq: createField({
		key: "hq", name: "要塞", command: "!buildhq", version: 4, dbBuilt: "hqBuilt", dbDamage: "hqDamage", map: CFG.hqMap,
		bases: CFG.hqMap.bases, createPlan: () => createHqPlan(),
	}),
}
let field = FIELDS.war // いま使っている戦場。攻防戦の間だけ hq になる
const baseOf = (team) => field.bases[team]
// 人が立つ位置。ずれの y は「地面の上に立つ高さ」を 0 とし、ブロックの真ん中に合わせる
const standIn = ({ origin }, [x, y, z]) => [origin[0] + x + 0.5, origin[1] + y + 1, origin[2] + z + 0.5]
const standAt = (spot) => standIn(field, spot)
const toLocal = (pos) => pos.map((v, i) => v - field.origin[i] - (i === 1 ? 1 : 0.5))
const setOrigin = (target, origin) => {
	target.origin = origin.slice()
	target.flags.forEach((flag) => (flag.center = standIn(target, flag.pos)))
}
const lobbySpawn = () => standIn(FIELDS.war, [0, CFG.map.lobby.y, 2])
const isBelowField = (pos) => pos[1] < field.origin[1] - field.map.digDepth - 1
const inBattlefield = (pos, margin) => {
	const [x, , z] = toLocal(pos)
	return Math.abs(x) <= field.map.halfX + 0.5 + margin && Math.abs(z) <= field.map.halfZ + 0.5 + margin && !isBelowField(pos)
}
const inBase = (team, pos) => (toLocal(pos)[0] - baseOf(team).front) * TEAMS[team].side <= 0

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
		lang: has(LANGS, text(DB_LANG)) ? text(DB_LANG) : null, // 自分で選んだ言語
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
		dead: false, // 倒れたことを数え終わり、まだ復活していない
		dirty: false,
		shown: {}, // 画面に最後に送った内容。変わったときだけ送る
	}
	for (const [stat, key] of Object.entries(DB_FIELDS)) {
		profile[stat] = number(key)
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
		for (const [stat, key] of Object.entries(DB_FIELDS)) {
			api.setPlayerDbValue(id, key, profile[stat])
		}
		if (profile.lang) {
			api.setPlayerDbValue(id, DB_LANG, profile.lang)
		}
		api.setPlayerDbValue(id, DB_CLASS, profile.classId)
		api.setPlayerDbValue(id, DB_TITLE, profile.title)
		api.setPlayerDbValue(id, DB_TITLES, profile.boughtTitles.join(","))
	})
}
const saveAll = () => [...profiles.keys()].forEach(saveProfile)
const addStats = (id, changes) => {
	const profile = profileOf(id)
	for (const [stat, amount] of Object.entries(changes)) {
		profile[stat] += amount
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
	cars.forEach((car, eId) => linkCar(id, eId, car))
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
		setLabel(id, "nameTagInfo", team ? {
			backgroundColor: team.tagColor,
			content: [styled(`[${team.short}] ${api.getEntityName(id)}`, team.color)],
			subtitle: [styled(name, color), styled("  " + CLASSES[classId].name, "#e8e8e8")],
		} : isReady() ? {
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
const skillAttributes = (id, skill) => ({
	customDisplayName: localize(id, SKILLS[skill].name),
	customDescription: localize(id, SKILLS[skill].desc),
	customAttributes: { warSkill: skill },
})
// スキルのアイテムが、本来の使い方で消費されてしまったときに戻す
const restoreSkillItem = (id) => {
	const { armed } = profileOf(id)
	const [item, amount, skill] = (armed && CLASSES[armed].items.find((entry) => entry[2])) || []
	if (skill && !inVehicle(id) && api.getInventoryItemAmount(id, item) === 0) {
		api.giveItem(id, item, amount, skillAttributes(id, skill))
	}
}
// 言語を選び直したとき、持っているスキルのアイテムの名前も書き直す
const renameSkillItem = (id) => {
	for (let slot = 0; slot < ARMOR_SLOT; slot++) {
		const item = api.getItemSlot(id, slot)
		const skill = item && item.attributes && item.attributes.customAttributes && item.attributes.customAttributes.warSkill
		if (has(SKILLS, skill)) {
			api.setItemSlot(id, slot, item.name, item.amount, skillAttributes(id, skill))
		}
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
		api.setItemSlot(id, slot, item, amount === undefined ? null : amount, skill ? skillAttributes(id, skill) : {})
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
	api.applyEffect(id, "回復キット準備中", CFG.heal.cooldownSec * 1000, { icon: "Healing Pulse", displayName: localize(id, "回復キット準備中") })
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
	return npcs.some((npc) => npc.action === "supply" && npc.field === field && canUseSupply(npc, teamOf[id]) && flatDistance(standAt(npc.pos), pos) <= CFG.supplyRange)
}
// 自陣のNPCと、自チームが占領している拠点のNPCだけが使える
const canUseSupply = (npc, team) => (npc.flag ? mode.uses(npc.flag) && npc.flag.owner === team : npc.team === team)
const buySupply = (id, key) => {
	const profile = profileOf(id)
	const { name, item, amount, price, keep } = SUPPLIES[key]
	const tell = (text, color) => {
		say(id, text, color)
		safe(() => api.sendOverShopInfo(id, localize(id, text)))
	}
	if (!playing() || !teamOf[id] || !api.isAlive(id) || spectators.has(id)) {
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
// ショップの商品は、World Code を保存し直しても残る。前の版にだけあった物を消す
const OLD_SHOP_ITEMS = [[SHOP_VOTE, "frontline"]]
const removeOldShopItems = () => {
	for (const [category, item] of OLD_SHOP_ITEMS) {
		try {
			api.deleteShopItem(category, item)
		} catch (error) {
			// もう無いときは、何もしなくてよい
		}
	}
}
const shopTexts = [] // 商品の文字の控え。言語を選んだ人へ、訳して送り直す
const showShopTexts = (id) => {
	for (const { key, texts, items } of shopTexts) {
		safe(() => api.configureShopCategoryForPlayer(id, key, localize(id, texts)))
		items.forEach(([itemKey, itemTexts]) => safe(() => api.updateShopItemForPlayer(id, key, itemKey, localize(id, itemTexts))))
	}
}
const createShops = () => {
	removeOldShopItems()
	const supplies = Object.fromEntries(Object.entries(SUPPLIES).map(([key, item]) =>
		[key, { ...item, icon: item.item, name: item.amount > 1 ? `${item.name} ${item.amount}個` : item.name }]))
	const addCategory = (key, title, description, sortPriority, entries, buyButtonText) => {
		const texts = { customTitle: title, description }
		api.configureShopCategory(key, { ...translate(CFG.language, texts), sortPriority, autoSelectCategory: key === SHOP_CLASS })
		const items = Object.entries(entries).map(([itemKey, item], i) => {
			const itemTexts = { customTitle: item.name, description: item.desc || "", buyButtonText: buyButtonText || `${item.price}コイン` }
			api.createShopItem(key, itemKey, { image: item.icon, ...translate(CFG.language, itemTexts), canBuy: true, sortPriority: 100 - i })
			return [itemKey, itemTexts]
		})
		shopTexts.push({ key, texts, items })
	}
	addCategory(SHOP_CLASS, "兵科", "選んだ兵科の装備（KIT）が、復活するたびに配られます", 6, CLASSES, "選ぶ")
	addCategory(SHOP_SUPPLY, "物資", "試合中に、自陣か占領した拠点の補給NPCのそばで買えます。ブロックと道具は、倒れても手元に残ります", 5, supplies)
	addCategory(SHOP_VOTE, "モード投票", "次の試合のモードを決めます。いちばん票の多いモードで始まります", 4, MODES, "投票")
	addCategory(SHOP_TITLE, "称号", "名札とランキングに出る称号を選びます", 3, TITLES, "名乗る")
	addCategory(SHOP_SORTIE, "兵器出撃", "試合中に選ぶと、すぐ乗って出撃します。自陣の基地ならどこからでも選べます。撃墜された戦闘機は、時間がたつと無料で復活し、コインを払えばすぐ使えます", 2, SORTIES, "出撃")
	addCategory(SHOP_SPAWN, "出撃地点", "復活する場所を選びます", 1, SPAWN_CHOICES, "選ぶ")
	addCategory(SHOP_LANG, "Language / 言語", "Choose your language. 表示する言語を選びます", 0, LANGS, "選ぶ")
}
const markShopChoice = (id, category, entries, chosen, offText = "選ぶ") => {
	for (const key of Object.keys(entries)) {
		safe(() => api.updateShopItemForPlayer(id, category, key, {
			isSelected: key === chosen, buyButtonText: localize(id, key === chosen ? "選択中" : offText),
		}))
	}
}

// ============================================================================
// 7. ゲームモード
// ============================================================================
// 旗を取り合うモードは createMode で、攻防戦は createHqMode で作る。MODES に足すと投票に出る。
//   name, icon, desc   投票画面の表示      goal, guide   開始時の全体の案内と、本人への案内
//   tickets            最初のチケット      flagIds       使う拠点
//   killGoal           これがあるモードはチケットを使わず、先にこの数だけ倒したチームの勝ち
//   bleed, bleedSec    持っている拠点の数 -> bleedSec 秒ごとに減らす相手のチケット
//   respawnSec         復活までの秒数     rally        true なら、占領したチームの復活がしばらく早くなる
//   outpostSpawn       true なら、自陣寄りの前哨地点から復活する。false なら、いつも自陣の基地から復活する
//   field              使う戦場。どちらのモードも、下の関数を同じ名前で持つ
//     uses, start, leave, second, advance, onCapture, onKill, onDeath, respawnSec, winner, spawnPoint, frontSpots, startPoint, target, topText
//     rows 乗り物に乗っている間も出す試合の状況   hudLines ふだんの右側の表示   score 結果の1行
const { flags } = FIELDS.war

const createMode = (info) => {
	const settings = Object.assign({ flagIds: [], bleed: {}, bleedSec: 1, outpostSpawn: false, respawnSec: CFG.respawnSec, rally: false, killGoal: 0 }, info)
	const { flagIds, bleed, bleedSec, outpostSpawn, respawnSec, rally, killGoal } = settings
	const used = flags.filter((f) => flagIds.includes(f.id))
	const held = (team) => used.filter((f) => f.owner === team).length
	// 拠点の持ち主を並べた1行
	const status = () => {
		if (used.length === 0) {
			return [styled(`先に${killGoal}キルで勝利`, NEUTRAL.color)]
		}
		return used.map((f, i) => {
			const side = TEAMS[f.owner] || NEUTRAL
			return styled(`${i ? " " : ""}[${f.id}:${side.short}]`, side.color)
		})
	}
	const clear = () => {
		flags.forEach((f) => Object.assign(f, { progress: 0, charge: 0, owner: null, inside: { red: [], blue: [] } }))
		match.rallyUntil = { red: 0, blue: 0 }
	}
	return {
		...info,
		field: "war",
		uses: (flag) => used.includes(flag),
		start: clear,
		leave: clear,
		// 毎秒の処理
		second() {
			used.forEach((flag) => (flag.inside = playersIn(flag)))
			for (const team of ["red", "blue"]) {
				if (match.seconds % bleedSec === 0) {
					loseTickets(enemyOf(team), bleed[held(team)] || 0)
				}
			}
		},
		// 1秒に何回か呼ばれる。占領ゲージを進め、中にいる人の画面へすぐに出す
		advance(sec) {
			for (const flag of used) {
				const before = flag.progress
				advanceFlag(flag, sec)
				if (flag.progress !== before) {
					flag.inside.red.concat(flag.inside.blue).filter((id) => teamOf[id] && api.playerIsInGame(id)).forEach((id) => showOption(id, "middleTextTop", this.topText(id)))
				}
			}
		},
		// 拠点を占領したとき
		onCapture(team, now) {
			if (rally) {
				match.rallyUntil[team] = now + CFG.conquest.rallySec * 1000
				teamMembers(team).forEach((id) => say(id, `ラリー発動。${CFG.conquest.rallySec}秒間、味方の復活が${CFG.conquest.rallyRespawnSec}秒に早まります`, "#8fe388"))
			}
		},
		respawnSec: (team, now) => (now < match.rallyUntil[team] ? CFG.conquest.rallyRespawnSec : respawnSec),
		onKill(attacker, victim) {
			if (killGoal === 0) {
				loseTickets(teamOf[victim], CFG.conquest.killTickets)
			} else if (Math.max(match.tickets.red, match.tickets.blue) < killGoal) {
				match.tickets[teamOf[attacker]]++ // このモードでは、チームのキル数を入れておく
			}
		},
		onDeath: () => undefined,
		// 勝ったチーム。まだ決まらなければ null
		winner(timeUp) {
			const { red, blue } = match.tickets
			const decided = killGoal > 0 ? Math.max(red, blue) >= killGoal : Math.min(red, blue) <= 0
			if (!timeUp && !decided) {
				return null
			}
			return red === blue ? "draw" : red > blue ? "red" : "blue"
		},
		// 前線の復活地点。基地から出すなら null
		spawnPoint(id) {
			return outpostSpawn && profileOf(id).spawn !== "base" ? outpostSpawnPoint(teamOf[id]) : null
		},
		frontSpots: (team) => (outpostSpawn ? outpostOf(team).spawns[team] : []), // 前線の復活地点
		startPoint: (id) => baseSpawn(teamOf[id]), // 試合の始まりは、いつも基地から
		rows: () => [
			[`${killGoal > 0 ? "キル" : "チケット"}  赤 ${match.tickets.red} 対 青 ${match.tickets.blue}`, "#ffffff"],
			[status().map((part) => part.str).join(""), "#ffffff"],
		],
		hudLines(id, now) {
			const { red, blue } = match.tickets
			const rallyLeft = Math.ceil((match.rallyUntil[teamOf[id]] - now) / 1000)
			return [
				styled("赤 ", TEAMS.red.color), styled(String(red), TEAMS.red.color), styled("  対  ", "#ffffff"), hudLine(`青 ${blue}`, TEAMS.blue.color),
				...status(), hudLine(""),
				hudLine(`${TEAMS[teamOf[id]].name}  ${CLASSES[profileOf(id).classId].name}`, TEAMS[teamOf[id]].color),
				...(rallyLeft > 0 ? [hudLine(`ラリー中  残り${rallyLeft}秒`, "#8fe388")] : []),
			]
		},
		score: () => `${killGoal > 0 ? "チームのキル" : "残りチケット"} 赤 ${match.tickets.red} 対 青 ${match.tickets.blue}`,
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
			return [styled(`拠点${flag.id} ${state} `, "#ffffff"), styled(gauge(percent, 10), side.color)]
		},
	}
}
// ゲージを length 個の印で表す
const gauge = (percent, length) => {
	const bars = Math.floor((percent / 100) * length + 0.5)
	return `[${"|".repeat(bars)}${".".repeat(length - bars)}] ${Math.floor(percent)}%`
}
const hudLine = (str, color) => styled(str + "\n", color || "#ffffff")
// 置かれたブロックの中に出てしまわないよう、体が入る高さまで上げる
const openSpot = ([x, y, z]) => {
	const solid = (h) => api.getBlockSolidity(Math.floor(x), y + h, Math.floor(z))
	let up = 0
	while (up < 12 && (solid(up) || solid(up + 1))) {
		up++
	}
	return [x, y + up, z]
}
// チームデスマッチの復活地点。赤は市街地、青は丘から出る。敵が近くにいれば基地に戻す
const outpostOf = (team) => flags[team === "red" ? 0 : flags.length - 1]
const outpostSpawnPoint = (team) => {
	const outpost = outpostOf(team)
	const danger = teamMembers(enemyOf(team)).some((id) => api.isAlive(id) && flatDistance(api.getPosition(id), outpost.center) < 25)
	return danger ? null : openSpot(standAt(pick(outpost.spawns[team])))
}

// --- 攻防戦 ---
// 攻め側（赤）が、3つの拠点を順番に落としていく。守り側（青）はチケットが尽きると復活できない
const createHqMode = (info) => {
	const points = FIELDS.hq.flags
	const roles = { red: "攻め側", blue: "守り側" }
	const state = { stage: 0, progress: 0, inside: { red: [], blue: [] }, helpers: new Map() } // helpers は、ゲージを進めた秒数
	const point = () => points[Math.min(state.stage, points.length - 1)]
	const setStage = (stage) => {
		Object.assign(state, { stage, progress: 0, inside: { red: [], blue: [] }, helpers: new Map() })
		const guns = stage < points.length ? points[stage].guns : []
		callVehicle("setWarTurrets", "blue", guns.map(({ type, pos, face }) => ({ type, pos: standAt(pos), dir: face || facingEnemy("blue") })))
	}
	const frontSpots = (team) => point()[team === "red" ? "attack" : "defense"]
	// いま攻めている拠点に合わせた復活地点。基地から出すなら null
	const spawnPoint = (id) => {
		const team = teamOf[id]
		const spots = profileOf(id).spawn === "base" ? [] : frontSpots(team)
		return spots.length > 0 ? safestSpot(team, spots) : null
	}
	const rows = (id) => [
		[`目標：${point().label} ${gauge(state.progress, 8)}`, "#ffb36b"],
		[`守り側の残りチケット  ${match.tickets.blue}`, match.tickets.blue > 20 ? TEAMS.blue.color : "#ff8f8f"],
		[teamOf[id] === "red" ? "陣営  攻め（無限復活）" : "陣営  守り", TEAMS[teamOf[id]].color],
	]
	const reward = (inside) => {
		for (const id of api.getPlayerIds()) {
			// 落とした瞬間に中にいた人と、3秒以上ゲージを進めた人
			if (teamOf[id] === "red" && (inside.includes(id) || (state.helpers.get(id) || 0) >= 3)) {
				addStats(id, { captures: 1, roundCaptures: 1, coins: CFG.hqCaptureCoins })
				say(id, `${point().label}の攻略に参加しました。コイン +${CFG.hqCaptureCoins}`, "#ffd27a")
			}
		}
	}
	const capture = (inside, now) => {
		const fallen = point()
		reward(inside)
		fallen.owner = "red"
		paintFlag(fallen)
		setStage(state.stage + 1)
		if (state.stage >= points.length) {
			announceBig(`${fallen.label}が陥落！ 攻め側がすべての拠点を落とした！`, "#ffb36b", "trumpetFlare")
			return
		}
		loseTickets("blue", -CFG.hqDefenseTicketBonus)
		announceBig(`${fallen.label}が陥落！ 次の目標は${point().label}！ 守り側チケット +${CFG.hqDefenseTicketBonus}`, "#ffb36b", "trumpetFlare")
		teamMembers("red").forEach((id) => say(id, `これからは${fallen.label}から復活します。${point().label}を攻めましょう`, TEAMS.red.color))
		teamMembers("blue").forEach((id) => say(id, `復活地点が${point().label}の奥へ下がり、固定砲台も${point().label}に移りました。前線に残って、背後から攻めてもかまいません`, TEAMS.blue.color))
		reviveSpectators(now)
	}
	return {
		...info,
		field: "hq",
		matchSec: CFG.hqMatchSec,
		sorties: CFG.hqSorties,
		roles,
		// 補給NPCを出しておく拠点。攻めている拠点と、その前後だけにして、メッシュを節約する
		uses: (flag) => Math.abs(points.indexOf(flag) - state.stage) <= 1,
		// 守り側は攻められている拠点の、攻め側はひとつ前に落とした拠点の車両エリアを使う
		yard: (team) => (points[team === "red" ? state.stage - 1 : state.stage] || {}).yard,
		start() {
			points.forEach((f) => (f.owner = "blue"))
			match.tickets = { red: 0, blue: CFG.hqDefenseTickets }
			setStage(0)
		},
		leave: () => removeGuns(),
		second() {
			const inside = playersIn(point())
			state.inside = inside
			const lead = Math.min(inside.red.length - inside.blue.length, CFG.hqCaptureMaxLead)
			if (lead > 0) {
				state.progress = Math.min(100, state.progress + CFG.hqCaptureRates[state.stage] * lead)
				inside.red.forEach((id) => state.helpers.set(id, (state.helpers.get(id) || 0) + 1))
			} else if (inside.red.length === 0) {
				state.progress = Math.max(0, state.progress - CFG.hqGaugeDecay)
			}
			if (state.progress >= 100) {
				capture(inside.red, api.now())
			}
		},
		onCapture: () => undefined,
		onKill: () => undefined,
		onDeath(id) {
			if (teamOf[id] !== "blue" || match.tickets.blue === 0) {
				return
			}
			loseTickets("blue", 1)
			if (match.tickets.blue === 0) {
				announceBig("守り側のチケットが尽きた！ 守り側はもう復活できない", "#ffb36b", "lowDrum1")
			}
		},
		canRespawn: (id) => teamOf[id] !== "blue" || match.tickets.blue > 0,
		joinTeam: (team) => (match.tickets.blue > 0 ? team : "red"), // チケットが尽きたあとに来た人は、攻め側に入れる
		respawnSec: (team) => (team === "red" ? CFG.hqAttackRespawnSec : CFG.hqDefenseRespawnSec),
		winner(timeUp) {
			if (state.stage >= points.length) {
				return "red"
			}
			// 復活待ちの人がいても、チケットが無ければもう出てこられない
			if (match.hadPlayers.blue && match.tickets.blue <= 0 && !teamMembers("blue").some(isFighting)) {
				return "red"
			}
			return timeUp ? "blue" : null
		},
		spawnPoint,
		frontSpots,
		startPoint: (id) => spawnPoint(id) || baseSpawn(teamOf[id]),
		target() {
			const { center, label, pole } = point()
			return { pos: [center[0], center[1] + pole / 2, center[2]], text: label, color: "#ffb36b" }
		},
		topText(id) {
			const { red, blue } = state.inside
			if (!red.includes(id) && !blue.includes(id)) {
				return ""
			}
			const word = red.length > blue.length ? "攻略中" : red.length === 0 ? "守り側が確保" : "攻防中"
			return [styled(`${point().label} ${word} `, "#ffffff"), styled(gauge(state.progress, 10), "#ffb36b")]
		},
		rows,
		hudLines: (id) => [...rows(id).map(([text, color]) => hudLine(text, color)), hudLine(`兵科  ${CLASSES[profileOf(id).classId].name}`)],
		score: () => `落ちた拠点 ${state.stage} / ${points.length}   守り側の残りチケット ${match.tickets.blue}`,
	}
}
// 候補のうち、近くに敵がいない所をでたらめに選ぶ。どこにも敵がいれば、いちばん離れた所にする
const safestSpot = (team, spots) => {
	const enemies = teamMembers(enemyOf(team)).filter(isFighting).map((id) => api.getPosition(id))
	const choices = spots.map((spot) => {
		const pos = standAt(spot)
		return { pos, gap: Math.min(1000, ...enemies.map((enemy) => flatDistance(enemy, pos))) }
	})
	const calm = choices.filter(({ gap }) => gap > 14)
	return openSpot(calm.length > 0 ? pick(calm).pos : choices.reduce((a, b) => (b.gap > a.gap ? b : a)).pos)
}

const MODES = {
	conquest: createMode({
		name: "拠点占領", icon: "fa-solid fa-flag", tickets: CFG.conquest.tickets, flagIds: ["A", "B", "C"],
		bleed: CFG.conquest.bleedByFlags, bleedSec: CFG.conquest.bleedSec, respawnSec: CFG.conquest.respawnSec, rally: true,
		desc: "敵を倒すか、拠点を持ち続けて相手のチケットを減らす。1つでも持っていれば減り、占領すると味方の復活が早くなる",
		goal: "敵を倒し、拠点を守り続けて、相手のチケットを0にしよう",
		guide: "矢印の拠点へ向かい、旗のそばに立って占領しましょう。拠点を多く、長く持つほど相手のチケットが減ります",
	}),
	deathmatch: createMode({
		name: "チームデスマッチ", icon: "fa-solid fa-swords", tickets: 0, killGoal: CFG.deathmatchKills, outpostSpawn: true,
		desc: `拠点は無し。チーム全体で先に${CFG.deathmatchKills}キルしたほうの勝ち`,
		goal: `チーム全体で、先に${CFG.deathmatchKills}キルしよう`,
		guide: `敵を倒すとチームのキル数が増えます。先に${CFG.deathmatchKills}キルで勝ちです`,
	}),
	hq_assault: createHqMode({
		name: "攻防戦", icon: "fa-solid fa-chess-rook", tickets: 0,
		desc: "赤が攻め、青が守る。攻め側は無限に復活でき、3つの拠点を順番に落とせば勝ち。守り側はチケットが尽きる前に、時間まで守り切れば勝ち",
		goal: "赤は3つの拠点を順番に落とせ。青は司令部を守り切れ",
		guide: { red: "矢印の拠点に味方と踏み込み、守り側より多い人数でゲージを100%にしましょう。何度でも復活できます", blue: "矢印の拠点を守りましょう。固定砲台は右クリックで使えます。1人倒れるたびにチケットが1減ります" },
	}),
}
// 戦場が建築済みで、いま選べるモードか
const isModeOpen = (key) => FIELDS[MODES[key].field].ready
const defaultMode = () => (has(MODES, CFG.mode) && isModeOpen(CFG.mode) ? MODES[CFG.mode] : MODES.conquest)
let mode = MODES.conquest

// --- モード投票 ---
const voteCount = (key) => [...votes.values()].filter((vote) => vote === key).length
const showVotes = (viewers = otherLanguageViewers()) => {
	for (const [key, info] of Object.entries(MODES)) {
		const state = isModeOpen(key) || !isReady() ? `いま${voteCount(key)}票` : "まだ選べません。管理者が !buildhq で要塞を建築すると遊べます"
		const texts = { description: `${info.desc}（${state}）` }
		safe(() => api.updateShopItem(SHOP_VOTE, key, translate(CFG.language, texts)))
		viewers.forEach((id) => safe(() => api.updateShopItemForPlayer(id, SHOP_VOTE, key, localize(id, texts))))
	}
}
const castVote = (id, key) => {
	if (isReady() && !isModeOpen(key)) {
		say(id, `${MODES[key].name}の戦場がまだありません。管理者が ${FIELDS[MODES[key].field].command} で建築すると選べます`, "#ffcf6b")
		return
	}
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
	const open = Object.keys(MODES).filter(isModeOpen)
	const most = Math.max(...open.map(voteCount))
	const winner = most > 0 ? MODES[pick(open.filter((key) => voteCount(key) === most))] : defaultMode()
	votes.clear()
	showVotes()
	api.getPlayerIds().forEach((id) => markShopChoice(id, SHOP_VOTE, MODES, null, "投票"))
	return winner
}

const loseTickets = (team, amount) => {
	match.tickets[team] = Math.max(0, match.tickets[team] - amount)
}

// 拠点の範囲の中にいる人。空を飛んでいる人は数えない
const playersIn = ({ center, radius, height }) => {
	const inside = { red: [], blue: [] }
	for (const id of api.getPlayerIds()) {
		if (!teamOf[id] || !api.isAlive(id) || waitingDeploy.has(id) || spectators.has(id) || isFlying(id)) {
			continue
		}
		const pos = api.getPosition(id)
		if (flatDistance(pos, center) <= radius && Math.abs(pos[1] - center[1]) <= (height || CFG.captureHeight)) {
			inside[teamOf[id]].push(id)
		}
	}
	return inside
}
// 占領ゲージを、1%ずつ動かす。人数差が大きいほど、次の1%までが短くなる
const advanceFlag = (flag, sec) => {
	const lead = flag.inside.red.length - flag.inside.blue.length
	const room = lead > 0 ? 100 - flag.progress : flag.progress + 100
	if (lead === 0 || room <= 0) {
		flag.charge = 0
		return
	}
	// 向きが変わったら、ためた分は捨てる
	flag.charge = (flag.charge * lead > 0 ? flag.charge : 0) + lead * CFG.captureRate * sec
	const steps = Math.trunc(flag.charge + Math.sign(lead) * 1e-6)
	flag.charge -= steps
	for (let n = Math.min(Math.abs(steps), room); n > 0; n--) {
		flag.progress += Math.sign(lead)
		updateOwner(flag)
	}
}
// ゲージに合わせて、拠点の持ち主を変える
const updateOwner = (flag) => {
	const { inside } = flag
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
	for (const id of inside[flag.owner].filter((other) => api.playerIsInGame(other))) {
		addStats(id, { captures: 1, roundCaptures: 1, coins: CFG.coins.capture })
		say(id, `拠点${flag.id}の占領に貢献しました。コイン +${CFG.coins.capture}`, "#ffd27a")
	}
}
// 旗と台座の色を、持ち主に合わせて塗り替える。まだ読み込まれていない場所なら、次の秒にやり直す
const paintFlag = (flag) => {
	const { wool } = TEAMS[flag.owner] || NEUTRAL
	const { pole } = flag
	const [x, y, z] = flag.pos.map((v, i) => v + field.origin[i])
	if (flag.painted === wool || !api.isBlockInLoadedChunk(x, y, z) || !api.isBlockInLoadedChunk(x + 4, y + pole, z)) {
		return
	}
	api.setBlockRect([x + 1, y + pole - 2, z], [x + 4, y + pole, z], wool)
	for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
		api.setBlock(x + dx, y + 1, z + dz, wool)
	}
	flag.painted = wool
}

// ============================================================================
// 8. 試合の進行
// ============================================================================
const moveTo = (id, pos, facing) => {
	safe(() => api.exitPlayerVehicle(id)) // 車に乗ったまま運ぶと、車も付いてきてしまう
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
const baseSpawn = (team) => standAt(pick(baseOf(team).spawns))
const spawnFor = (id) => mode.spawnPoint(id) || baseSpawn(teamOf[id])
const sideName = (team) => (mode.roles ? `${mode.roles[team]}（${TEAMS[team].name}）` : TEAMS[team].name)
const facingEnemy = (team) => [TEAMS[team].side, 0, 0]

// --- 観戦（攻防戦で、守り側のチケットが尽きたあと） ---
// 体は見えなくして戦場の上空に浮かせ、カメラだけを生き残っている味方に付ける
const spectators = new Map() // プレイヤーID -> { target 見ている味方, ready 準備が済んだか }
// 場に出ている（または、復活を認められて出る途中の）人か
const isFighting = (id) => !spectators.has(id) && (api.isAlive(id) || waitingDeploy.has(id))
const spectateSpot = (target) => {
	const pos = target ? api.getPosition(target) : standAt([0, 0, 0])
	return [pos[0], field.origin[1] + field.map.clearHeight - 2, pos[2]]
}
const startSpectating = (id) => {
	waitingDeploy.delete(id)
	spectators.set(id, { target: null, ready: false })
	say(id, "守り側のチケットが無いため、観戦に移ります。拠点が落ちてチケットが回復すると、また出撃できます", "#ffcf6b")
	return spectateSpot(null)
}
const updateSpectator = (id) => {
	const state = spectators.get(id)
	if (!api.isAlive(id)) {
		return
	}
	if (!state.ready) {
		state.ready = true
		api.setClientOptions(id, { invincible: true, gravityMultiplier: 0 })
		api.setTargetedPlayerSettingForEveryone(id, "opacity", 0, true)
	}
	const living = teamMembers(teamOf[id]).filter((other) => other !== id && isFighting(other) && api.isAlive(other))
	const target = living.includes(state.target) ? state.target : living[0] || null
	if (target !== state.target) {
		state.target = target
		api.setClientOption(id, "spectatingPlayer", target)
	}
	const [x, y, z] = spectateSpot(target) // 近くの景色しか読み込まれないので、味方の真上に付いていく
	api.setPosition(id, x, y, z)
	api.setVelocity(id, 0, 0, 0)
}
const resetSpectatorView = (id) =>
	safe(() => {
		api.setClientOption(id, "spectatingPlayer", null)
		api.setClientOptionToDefault(id, "gravityMultiplier")
		api.setTargetedPlayerSettingForEveryone(id, "opacity", 1, true)
	})
const stopSpectating = (id) => {
	if (spectators.delete(id)) {
		resetSpectatorView(id)
	}
}
// 守り側のチケットが回復したので、観戦していた人を復活させる
const reviveSpectators = (now) => {
	for (const id of [...spectators.keys()]) {
		stopSpectating(id)
		if (api.isAlive(id)) {
			safe(() => {
				moveTo(id, spawnFor(id))
				api.setHealth(id, api.getClientOption(id, "maxHealth") || 100)
				deploy(id, now)
			})
		} else {
			waitingDeploy.add(id)
			safe(() => api.forceRespawn(id, spawnFor(id)))
		}
		say(id, "チケットが回復したので、復活しました", "#8fe388")
	}
}
// 倒れた人を1回だけ数える。倒れた合図が届かなかったときは、復活の合図で数える
const noteDeath = (id) => {
	const profile = profileOf(id)
	if (playing() && teamOf[id] && !spectators.has(id) && !profile.dead) {
		profile.dead = true
		mode.onDeath(id)
	}
}

// ロビーと試合で、Bloxd.io のゲームモードを切り替える。モードを変えるとほかの設定まで戻ることがあるので、設定も送り直す。
// 切り替えるのは出入りのときだけなので、管理者がロビーで自分だけ別のモードにして作業できる
const setGamemode = (id, gamemode) =>
	safe(() => {
		if (api.getPlayerGamemode(id) !== gamemode) {
			api.setPlayerGamemode(id, gamemode)
			api.setClientOptions(id, localize(id, PLAYER_OPTIONS))
			profileOf(id).shown = {}
		}
	})
const enterLobby = (id) => {
	callVehicle("dismissJet", id)
	stopSpectating(id)
	if (isReady()) {
		setGamemode(id, CFG.gamemodes.lobby)
	}
	waitingDeploy.delete(id)
	setTeam(id, null)
	disarm(id)
	const profile = profileOf(id)
	Object.assign(profile, { shieldUntil: 0, outSince: null, dead: false, stash: {}, keepNames: new Set() })
	api.setClientOption(id, "invincible", true)
	safe(() => api.removeEffect(id, "出撃シールド"))
	if (isReady()) {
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
	profile.dead = false
	profile.shieldUntil = now + CFG.spawnShieldSec * 1000
	api.setClientOption(id, "invincible", true)
	safe(() => api.applyEffect(id, "出撃シールド", CFG.spawnShieldSec * 1000, { icon: "HealthShield", displayName: localize(id, "出撃シールド") }))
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
	const profile = profileOf(id)
	Object.assign(profile, { roundKills: 0, roundCaptures: 0 })
	// 最初に配るブロック。買った物資と同じ扱いで、倒れても手元に残る
	for (const [name, amount] of Object.entries(CFG.startBlocks)) {
		profile.keepNames.add(name)
		profile.stash[name] = amount
	}
	setGamemode(id, CFG.gamemodes.match)
	setTeam(id, team)
	moveTo(id, mode.startPoint(id))
	if (api.isAlive(id)) {
		api.setHealth(id, api.getClientOption(id, "maxHealth") || 100)
		deploy(id, now)
	} else {
		waitingDeploy.add(id)
	}
	say(id, `あなたは${sideName(team)}です。${mode.guide[team] || mode.guide}`, TEAMS[team].color)
	say(id, "チャット欄のボタンか !chat で、全体チャットとチームチャットを切り替えられます")
}

// 試合の途中に来た人を、人数の少ないチームへ入れる。同じ人数なら、チケットの少ない（負けている）チームにする
const joinLate = (id, now) => {
	const smaller = smallerTeam()
	const team = mode.joinTeam ? mode.joinTeam(smaller) : smaller
	joinMatch(id, team, now)
	const counts = `赤 ${teamMembers("red").length}人 対 青 ${teamMembers("blue").length}人`
	for (const other of api.getPlayerIds()) {
		say(other, `${other === id ? "試合の途中から、" : api.getEntityName(id) + " が途中参加で"}${sideName(team)}に入りました（${counts}）`, TEAMS[team].color)
	}
}

const startMatch = (now) => {
	mode = takeVoteResult()
	field = FIELDS[mode.field]
	Object.assign(match, {
		phase: "playing", startAt: null, endsAt: now + (mode.matchSec || CFG.matchSec) * 1000, seconds: 0, emptySince: null,
		tickets: { red: mode.tickets, blue: mode.tickets }, hadPlayers: { red: false, blue: false },
	})
	repairStage()
	resetSorties()
	removeGuns()
	mode.start()
	const first = Math.random() < 0.5 ? 0 : 1
	shuffled(api.getPlayerIds()).forEach((id, i) => safe(() => joinMatch(id, (i + first) % 2 ? "blue" : "red", now)))
	announce(`${mode.name} 開始！ ${mode.goal}`, "#ffd27a", "trumpetFlare")
}

// 固定砲台を、使っている人を降ろして全部消す。次のモードへ残さない
const removeGuns = () => callVehicle("setWarTurrets", "blue", [])
const endMatch = (winner, now) => {
	Object.assign(match, { phase: "result", endsAt: now + CFG.resultSec * 1000 })
	match.result = winner === "draw" ? "引き分け" : sideName(winner) + "の勝利"
	for (const id of api.getPlayerIds()) {
		if (!teamOf[id]) {
			continue
		}
		safe(() => {
			callVehicle("dismissJet", id)
			stopSpectating(id)
			endShield(id)
			api.setClientOption(id, "invincible", true)
			const won = teamOf[id] === winner
			addStats(id, { coins: won ? CFG.coins.win : CFG.coins.join, wins: won ? 1 : 0 })
		})
	}
	removeGuns()
	clearCars()
	repairStage()
	saveAll()
	announce(match.result, winner === "draw" ? NEUTRAL.color : TEAMS[winner].color, "levelup")
	sayAll(mode.score(), "#d8e4ee")
	const best = api.getPlayerIds().filter((id) => teamOf[id])
		.map((id) => ({ name: api.getEntityName(id), ...profileOf(id) }))
		.sort((a, b) => b.roundKills + b.roundCaptures * 2 - a.roundKills - a.roundCaptures * 2).slice(0, 3)
	best.forEach((p, i) => sayAll(`${i + 1}位 ${p.name}  キル ${p.roundKills}  占領 ${p.roundCaptures}`, "#ffd27a"))
}

const returnToLobby = () => {
	Object.assign(match, { phase: "lobby", startAt: null, result: "" })
	mode.leave()
	callVehicle("clearVehicles") // 途中で抜けた人が残した戦車も片付ける
	clearCars()
	resetSorties()
	repairStage()
	field = FIELDS.war // ロビーは、いつもこちらの上空にある
	for (const id of api.getPlayerIds()) {
		safe(() => enterLobby(id))
	}
}

const updateLobby = (now) => {
	if (!isReady() || builder.running) {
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
	} else if (match.startAt - now <= 3000) {
		api.getPlayerIds().forEach((id) => safe(() => api.playSound(id, "uiClick", 0.3, 1))) // 開始の3秒前から、小さなクリック音
	}
}

const updateMatch = (now) => {
	match.seconds++
	mode.second()
	for (const id of api.getPlayerIds()) {
		if (spectators.has(id)) {
			safe(() => updateSpectator(id))
		} else if (teamOf[id]) {
			safe(() => checkArea(id, now))
			Object.values(desks).forEach((desk) => desk.second(id, now))
			safe(() => restoreSkillItem(id))
		} else if (profiles.has(id)) {
			safe(() => joinLate(id, now)) // 参加したときの処理が失敗して、チームに入れていない人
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

// 戦場の端より外へ出た人を、その場ですぐ中へ押し戻す。グライダーで壁の上を越えようとしたときなどに働く
const holdInside = (id, now) => {
	const pos = api.getPosition(id)
	const slack = carRiders.has(id) ? 1 : 0 // 助手席の人は、車が壁に触れただけで少し外へ出ることがある
	const limit = [field.map.halfX, 0, field.map.halfZ]
	const local = toLocal(pos)
	const inside = pos.slice()
	const speed = api.getVelocity(id)
	for (const axis of [0, 2]) {
		if (Math.abs(local[axis]) > limit[axis] - 0.5 + slack) {
			const side = Math.sign(local[axis])
			inside[axis] = field.origin[axis] + 0.5 + side * (limit[axis] - 1.5)
			speed[axis] = -side * 4
		}
	}
	if (inside[0] === pos[0] && inside[2] === pos[2]) {
		return
	}
	const [x, y, z] = inside.map(Math.floor)
	const up = [0, 1, 2, 3, 4, 6, 8, 12, 16, 20, 24].find((n) => !api.getBlockSolidity(x, y + n, z) && !api.getBlockSolidity(x, y + n + 1, z))
	if (up === undefined) {
		return // 押し戻す先が埋まっているときは、checkArea が自陣へ戻す
	}
	safe(() => api.exitPlayerVehicle(id))
	api.setPosition(id, inside[0], up > 0 ? y + up : inside[1], inside[2])
	api.setVelocity(id, speed[0], speed[1], speed[2])
	const profile = profileOf(id)
	if (now >= (profile.wallNoticeAt || 0)) {
		profile.wallNoticeAt = now + 1500
		flash(id, "ここから先は戦場の外です", "#ff8f8f", 1200)
	}
}
const holdAllInside = (now) => {
	for (const id of Object.keys(teamOf)) {
		if (api.isAlive(id) && !waitingDeploy.has(id) && !spectators.has(id) && !inVehicle(id)) {
			safe(() => holdInside(id, now))
		}
	}
}
// 押し戻せないほど外や地面の下にいる人を、警告してから自陣へ戻す
const checkArea = (id, now) => {
	const profile = profileOf(id)
	const pos = api.getPosition(id)
	if (!api.isAlive(id) || waitingDeploy.has(id) || inBattlefield(pos, 1)) {
		profile.outSince = null
		return
	}
	if (profile.outSince === null) {
		profile.outSince = now
	}
	const left = CFG.outOfAreaSec - Math.floor((now - profile.outSince) / 1000)
	if (left > 0 && !isBelowField(pos)) {
		flash(id, `戦闘区域に戻ってください 残り${left}秒`, "#ff8f8f", 900)
		return
	}
	callVehicle("leaveVehicle", id)
	moveTo(id, mode.startPoint(id))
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
	if (!isReady()) {
		return false // 戦場が無いうちは、ふつうのワールドのまま
	}
	if (!playing() || !teamOf[victim] || spectators.has(victim) || now < profileOf(victim).shieldUntil) {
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
const localCell = (x, y, z) => [x - field.origin[0], y - field.origin[1], z - field.origin[2]]
// ブロックが、その戦場（上空のロビーも含む）の中にあるか
const isInField = ({ ready, origin, map }, x, y, z) => {
	const top = Math.max(map.lobby ? map.lobby.y + 7 : 0, map.clearHeight + 1, CFG.wallHeight)
	return ready && Math.abs(x - origin[0]) <= map.halfX + 1 && Math.abs(z - origin[2]) <= map.halfZ + 1 &&
		y - origin[1] >= -map.digDepth - 1 && y - origin[1] <= top
}
const inStage = (x, y, z) => isInField(field, x, y, z)
const inAnyField = (x, y, z) => Object.values(FIELDS).some((other) => isInField(other, x, y, z))
// 外周の壁、最下段、上空、復活地点と出撃エリア、旗、NPC の足元、固定砲台の周り。だれにも、どの爆発でも変えられない
const isProtected = (x, y, z) => {
	const [lx, ly, lz] = localCell(x, y, z)
	const { halfX, halfZ, digDepth, clearHeight } = field.map
	if (Math.abs(lx) >= halfX || Math.abs(lz) >= halfZ || ly <= -digDepth || ly > clearHeight) {
		return true
	}
	if (field.safe.some((zone) => ly >= (zone.y || 0) - 2 && lx >= zone.x1 && lx <= zone.x2 && lz >= zone.z1 && lz <= zone.z2)) {
		return true
	}
	const inFlag = field.flags.some(({ pos, pole }) => {
		const [dx, dy, dz] = [lx - pos[0], ly - pos[1], lz - pos[2]]
		return Math.abs(dz) <= 1 && dy >= -2 && dy <= pole + 1 && dx >= -1 && dx <= (dy >= pole - 2 ? 4 : 1)
	})
	const near = (pos, above) => Math.abs(lx - pos[0]) <= 1 && Math.abs(lz - pos[2]) <= 1 && ly >= pos[1] - 1 && ly <= pos[1] + above
	return inFlag || npcs.some((npc) => npc.field === field && near(npc.pos, 3)) || field.guns.some((pos) => near(pos, 2))
}
const isFull = (x, y, z) => changedBlocks.size >= CFG.blocks.maxChanged && !changedBlocks.has(cellKey(x, y, z))

// プレイヤーがブロックを変えられない理由。変えられるなら ""
const changeRefusal = (id, x, y, z) => {
	if (!inAnyField(x, y, z) || (!playing() && isAdmin(id))) {
		return "" // 管理者は、試合の外でなら戦場に手を加えられる
	}
	if (playing() && !inStage(x, y, z)) {
		return "いま使っていない戦場のブロックは変えられません"
	}
	if (spectators.has(id)) {
		return "観戦中は、ブロックを変えられません"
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
		return !inAnyField(x, y, z)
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
	if (isReady() && playing() && CFG.blocks.blastBreaks && radius > 0) {
		safe(() => blastBlocks(center.map(Math.floor), radius))
	}
	return isReady()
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
const repairQueue = [] // これから直すブロック
let wallGroups = [] // 見えない壁が無い古い戦場に、あとから足す壁
let restoreGroups = [] // World Code の保存し直しで控えを失った区画の、設計図からの建て直し

const tileOf = (lx, lz) => Math.floor((lx + field.map.halfX + 1) / TILE) * 100 + Math.floor((lz + field.map.halfZ + 1) / TILE)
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
	field.damagedTiles.add(tileOf(lx, lz))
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
	for (const target of Object.values(FIELDS)) {
		if (changedBlocks.size === 0 && restoreGroups.length === 0) {
			target.damagedTiles.clear()
		}
		const text = [...target.damagedTiles].join(",")
		if (text !== target.savedDamage && now - target.damageSavedAt >= 5000) {
			target.savedDamage = text
			target.damageSavedAt = now
			safe(() => api.setLobbyDbValue(target.dbDamage, text))
		}
	}
}
// 人や乗り物を埋めてしまわないように、近くにだれかいる所は後回しにする
const isOccupied = ({ x, y, z, kind }, positions) => {
	const range = kind === "dug" ? CFG.repair.dugKeepRange : 2
	const center = [x + 0.5, y + 0.5, z + 0.5]
	return positions.some((pos) => flatDistance(pos, center) < range && Math.abs(pos[1] + 0.9 - center[1]) < range + 1) ||
		(kind !== "final" && (isCarNear(center, 3) || !!callVehicle("isVehicleNear", center, 5)))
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
	if (restoreGroup(restoreGroups)) {
		repaintFlags()
	}
	if (restoreGroup(wallGroups)) {
		Object.values(FIELDS).filter((target) => target.ready && !target.walled && !wallGroups.some((jobs) => jobs.target === target)).forEach((target) => {
			target.walled = true
			saveBuiltPlace(target, target.version)
		})
	}
}
// 読み込まれている組を1つ選んで進める。組が終わったら true
const restoreGroup = (groups) => {
	const i = groups.findIndex((jobs) => jobs.every(({ from }) => api.isBlockInLoadedChunk(from[0], from[1], from[2])))
	if (i < 0) {
		return false
	}
	const jobs = groups[i]
	let left = CFG.build.rectsPerTick
	while (left > 0 && jobs.length > 0 && !api.isNearInterrupt()) {
		const { block } = jobs[0]
		const pieces = splitRect(jobs[0], CFG.build.rectBlocks)
		pieces.forEach((piece) => api.setBlockRect(piece.from, piece.to, block))
		left -= pieces.length
		jobs.shift()
	}
	if (jobs.length === 0) {
		groups.splice(i, 1)
		return true
	}
	return false
}
// 見えない壁が無かったころに建てた戦場には、近くに人が来た所から順に、設計図の外周だけを建て直して壁を足す。!buildwar はいらない
const addWalls = (target) => {
	if (!target.ready || target.walled) {
		return
	}
	const { halfX, halfZ } = target.map
	const parts = []
	for (const [x1, y1, z1, x2, y2, z2, block] of target.createPlan()) {
		for (const [left, near, right, far] of [[-halfX, -halfZ, -halfX, halfZ], [halfX, -halfZ, halfX, halfZ], [1 - halfX, -halfZ, halfX - 1, -halfZ], [1 - halfX, halfZ, halfX - 1, halfZ]]) {
			const part = [Math.max(x1, left), Math.max(y1, 1), Math.max(z1, near), Math.min(x2, right), y2, Math.min(z2, far), block]
			if (part[0] <= part[3] && part[1] <= part[4] && part[2] <= part[5] && block !== "Air") {
				parts.push(part)
			}
		}
	}
	const groups = groupJobs(parts, target.origin)
	groups.forEach((jobs) => (jobs.target = target))
	wallGroups.push(...groups)
}
// 建て直した旗は、次の秒に塗り直す
const repaintFlags = () => Object.values(FIELDS).forEach((target) => target.flags.forEach((flag) => (flag.painted = "")))
// 建て直す戦場の、直す予定だった物を忘れる
const forgetDamage = (target) => {
	for (const [key, cell] of [...changedBlocks]) {
		if (isInField(target, cell.x, cell.y, cell.z)) {
			changedBlocks.delete(key)
		}
	}
	target.damagedTiles.clear()
	repairQueue.length = 0
	wallGroups = wallGroups.filter((jobs) => jobs.target !== target)
	restoreGroups = restoreGroups.filter((jobs) => !jobs.some(({ from }) => isInField(target, from[0], from[1], from[2])))
}
const loadDamage = (target) => {
	const text = String(safe(() => api.getLobbyDbValue(target.dbDamage), "") || "")
	const tiles = text.split(",").filter(Boolean).map(Number).filter(Number.isInteger)
	if (!target.ready || tiles.length === 0) {
		return
	}
	target.savedDamage = text
	tiles.forEach((tile) => target.damagedTiles.add(tile))
	const { halfX, halfZ, lobby } = target.map
	const parts = []
	for (const [x1, y1, z1, x2, y2, z2, block] of target.createPlan()) {
		if (lobby && y1 >= lobby.y) {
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
	restoreGroups.push(...groupJobs(parts, target.origin))
}

// ============================================================================
// 9. 兵器の出撃枠
// ============================================================================
// 同時に出せる数。陣営ごとに使える兵器が決まっているモードでは、mode.sorties の数にする
const sortieLimit = (team, group, key, normal) => {
	if (!mode.sorties) {
		return normal
	}
	const keys = key ? [key] : Object.keys(SORTIES).filter((other) => SORTIES[other].group === group)
	return Math.max(0, ...keys.map((other) => mode.sorties[team][other] || 0))
}
// 出撃枠の種類ごとに1つ作る。group は jet / transport / tank / car
const createSortieDesk = ({ group, label, unit, settings }) => {
	const active = new Map() // 出撃中のプレイヤーID -> チーム
	const readyAt = new Map() // プレイヤーID -> 次に出撃できる時刻
	const losses = new Map() // プレイヤーID -> 前の復活待ちのあとに失った数
	const lossLimit = settings.lossesBeforeCooldown || 1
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
				say(id, `${label}が復活しました。自陣のどこからでも無料で出撃できます`, "#8fe388")
			}
		},
		// 出撃できない理由。出撃できるなら ""。key は機種
		refusal(id, key) {
			const team = teamOf[id]
			if (!isReady()) {
				return ""
			}
			if (!playing() || !team) {
				return `${label}は試合中だけ出撃できます`
			}
			if (spectators.has(id)) {
				return "観戦中は出撃できません"
			}
			const limit = sortieLimit(team, group, key, settings.maxPerTeam)
			if (limit === 0) {
				const names = Object.keys(mode.sorties[team]).map((other) => SORTIES[other].name).join("・")
				return `${key ? SORTIES[key].name : label}は、${mode.name}の${mode.roles[team]}では使えません。使えるのは、${names}です`
			}
			const wait = waitOf(id)
			if (wait > 0) {
				return `${label}は復活待ちです。残り${wait}秒${settings.price ? "。ショップの「兵器出撃」でコインを払えば、すぐ出撃できます" : ""}`
			}
			if ([...active].filter(([other, side]) => other !== id && side === team).length >= limit) {
				return `${label}は1チーム同時に${limit}${unit}までです`
			}
			return canSortieHere(id, team) ? "" : `ここからは${label}を出せません。自陣の基地に戻って選んでください`
		},
		spawned(id) {
			if (teamOf[id]) {
				active.set(id, teamOf[id])
			}
		},
		lost(id, destroyed) {
			if (!active.delete(id) || !destroyed) {
				return
			}
			const count = (losses.get(id) || 0) + 1
			if (count < lossLimit) {
				losses.set(id, count)
				say(id, `${label}を失いました。次はすぐ出撃できます。あと${lossLimit - count}${unit}失うと、${settings.lostCooldownSec}秒の復活待ちになります`, "#ffcf6b")
				return
			}
			losses.delete(id)
			readyAt.set(id, api.now() + settings.lostCooldownSec * 1000)
			say(id, `${label}を失いました。${settings.lostCooldownSec}秒後に復活します`, "#ffcf6b")
		},
		reset() {
			active.clear()
			readyAt.clear()
			losses.clear()
		},
	}
}
// 攻防戦で、そのチームがいま使える前線の車両エリア。無ければ null
const yardOf = (team) => (mode.yard && mode.yard(team)) || null
// 出撃できる場所か。自陣の基地ならどこでもよい。前線では、復活する場所か前線のNPCの近くに限る
const canSortieHere = (id, team) => {
	const pos = api.getPosition(id)
	const yard = yardOf(team)
	return inBase(team, pos) || [...mode.frontSpots(team), ...(yard ? [yard.npc] : [])].some((spot) => flatDistance(standAt(spot), pos) <= CFG.sortieRange)
}
// 車両が現れる場所の候補。前線で選んだときは、前線の車両エリアから出す
const vehiclePads = (id, team) => (yardOf(team) && !inBase(team, api.getPosition(id)) ? yardOf(team).pads : baseOf(team).tankPads)
const desks = {
	jet: createSortieDesk({ group: "jet", label: "戦闘機", unit: "機", settings: CFG.jet }),
	transport: createSortieDesk({ group: "transport", label: "輸送機", unit: "機", settings: CFG.transport }),
	tank: createSortieDesk({ group: "tank", label: "戦車", unit: "両", settings: CFG.tank }),
	car: createSortieDesk({ group: "car", label: "車", unit: "台", settings: CFG.car }),
}

// --- 車（Bloxd.io にもとからある乗り物） ---
// 走り・乗り降り・壊れ方はゲーム側に任せ、ここでは出す・片付ける・復活待ち・敵味方だけを受け持つ
const PAD_BLOCKED = "出撃する場所がふさがっています。前の車両がどくまで待ってください"
const cars = new Map() // 車のID -> { owner, team, hp, emptyAt }
const carRiders = new Map() // プレイヤーID -> 乗っている車のID
const isCarNear = (pos, range) => [...cars.keys()].some((eId) => {
	const at = safe(() => api.getPosition(eId), null)
	return !!at && flatDistance(at, pos) <= range && Math.abs(at[1] - pos[1]) <= range
})
// 味方は壊せず、敵は壊せるようにする。乗れる相手はゲーム側で選べないので、敵が乗ったら降ろす
const linkCar = (id, eId, car) => safe(() => api.setOtherEntitySettings(id, eId, { canAttack: !!teamOf[id] && teamOf[id] !== car.team }))
// 記録から外す。destroyed なら、出した人が復活待ちになる
const forgetCar = (eId, destroyed) => {
	const car = cars.get(eId)
	if (!car) {
		return
	}
	cars.delete(eId)
	npcsDirty = true
	for (const [id, riding] of [...carRiders]) {
		if (riding === eId) {
			carRiders.delete(id)
		}
	}
	desks.car.lost(car.owner, destroyed)
}
const removeCar = (eId, destroyed) => {
	forgetCar(eId, destroyed) // 先に記録を外し、片付けたときの通知で二重に数えないようにする
	safe(() => api.despawnVehicle(eId))
}
const clearCars = () => [...cars.keys()].forEach((eId) => removeCar(eId, false))
const launchCar = (id) => {
	const team = teamOf[id]
	const old = [...cars.keys()].find((eId) => cars.get(eId).owner === id)
	if (old !== undefined) {
		if ([...carRiders].some(([rider, eId]) => eId === old && rider !== id)) {
			say(id, "あなたが出した車を、味方が使っています", "#ffcf6b")
			return
		}
		removeCar(old, false)
	}
	const pos = (vehiclePads(id, team) || [baseOf(team).jetPad]).map(standAt).find((spot) => !isCarNear(spot, 5) && !callVehicle("isVehicleNear", spot, 6))
	if (!pos) {
		say(id, PAD_BLOCKED, "#ffcf6b")
		return
	}
	api.setCameraDirection(id, facingEnemy(team))
	const eId = safe(() => api.attemptSpawnVehicle(CFG.car.vehicle, pos[0], pos[1], pos[2], { spawnerId: id }), null)
	if (!eId) {
		say(id, "車を出せませんでした。少し待ってから試してください", "#ff8f8f")
		return
	}
	const car = { owner: id, team, hp: CFG.car.hp, emptyAt: 0 }
	cars.set(eId, car)
	npcsDirty = true
	desks.car.spawned(id)
	api.getPlayerIds().forEach((other) => linkCar(other, eId, car))
	safe(() => {
		api.setPlayerVehicle(id, eId, 0)
		carRiders.set(id, eId)
	})
	safe(() => api.openShop(id, true)) // 開いているショップを閉じて、運転できるようにする
	const seats = safe(() => api.getVehicleSeats(eId).length, 1)
	say(id, `車を出しました。${seats > 1 ? `味方もあと${seats - 1}人、右クリックで乗れます。` : ""}!eject でも降りられます`)
}
// だれも使っていない車を片付ける
const tickCars = (now) => {
	for (const [eId, car] of [...cars]) {
		const at = safe(() => api.getPosition(eId), null)
		if (!at) {
			forgetCar(eId, false)
		} else if ([...carRiders.values()].includes(eId) || api.getPlayerIds().some((id) => teamOf[id] && flatDistance(api.getPosition(id), at) < 6)) {
			car.emptyAt = 0
		} else if (!car.emptyAt) {
			car.emptyAt = now
		} else if (now - car.emptyAt >= CFG.car.emptySec * 1000) {
			removeCar(eId, false)
		}
	}
}
// 兵器コードから呼ばれる。爆発を受けた敵の車を傷つけ、当たった台数を返す
globalThis.blastWarCars = (point, radius, damage, attacker) => {
	let hits = 0
	for (const [eId, car] of [...cars]) {
		const at = safe(() => api.getPosition(eId), null)
		const dist = at ? Math.hypot(at[0] - point[0], at[1] + 0.8 - point[1], at[2] - point[2]) : Infinity
		if (dist > radius + 1.5 || teamOf[attacker] === car.team) {
			continue
		}
		hits++
		car.hp -= damage * (1 - (Math.max(0, dist - 1.5) / radius) * 0.8)
		if (car.hp <= 0) {
			removeCar(eId, true)
			globalThis.onWarVehicleDestroyed(attacker)
		}
	}
	return hits
}
// !eject で車から降りる。乗っていなければ false
globalThis.leaveWarCar = (id) => {
	if (!carRiders.has(id)) {
		return false
	}
	carRiders.delete(id)
	safe(() => api.exitPlayerVehicle(id))
	return true
}
onPlayerEnteredVehicle = (playerId, vehicleType, vehicleEId) => {
	const car = cars.get(vehicleEId)
	if (!car) {
		return
	}
	if (inVehicle(playerId) || teamOf[playerId] !== car.team) {
		safe(() => api.exitPlayerVehicle(playerId))
		if (!inVehicle(playerId)) {
			say(playerId, "敵の車には乗れません。攻撃して壊せます", "#ffcf6b")
		}
		return
	}
	carRiders.set(playerId, vehicleEId)
}
onPlayerExitedVehicle = (playerId) => {
	carRiders.delete(playerId)
}
onVehicleDespawned = (vehicleEId) => {
	safe(() => forgetCar(vehicleEId, true))
}
onPlayerBreakMeshEntity = (playerId, entityId) => {
	const car = cars.get(entityId)
	if (car) {
		safe(() => {
			forgetCar(entityId, true)
			if (teamOf[playerId] !== car.team) {
				globalThis.onWarVehicleDestroyed(playerId)
			}
		})
	}
}
const deskOf = (group) => desks[group] || desks.jet
const resetSorties = () => Object.values(desks).forEach((desk) => desk.reset())
const launch = (id, key) => {
	const { group } = SORTIES[key]
	// 味方の輸送機が離陸を待っていれば、それに乗る
	if (group === "transport" && playing() && teamOf[id] && !inVehicle(id) && canSortieHere(id, teamOf[id]) && callVehicle("joinWaitingJet", id, key)) {
		return
	}
	const refusal = inVehicle(id) ? "もう乗り物に乗っています" : deskOf(group).refusal(id, key)
	if (refusal) {
		say(id, refusal, "#ffcf6b")
	} else if (group === "car") {
		launchCar(id)
	} else if (typeof globalThis.launchJetAt !== "function") {
		say(id, "兵器のコード（jet_fighter.js）が入っていません", "#ffcf6b")
	} else if (isReady() && teamOf[id]) {
		const { jetPad, transportPad } = baseOf(teamOf[id])
		const pads = (group === "tank" ? vehiclePads(id, teamOf[id]) : [group === "transport" ? transportPad : jetPad]).map(standAt).filter((pos) => !isCarNear(pos, 5))
		if (pads.length > 0) {
			callVehicle("launchJetAt", id, pads, facingEnemy(teamOf[id]), key)
		} else {
			say(id, PAD_BLOCKED, "#ffcf6b")
		}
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
// 出撃ボタンの文字。復活待ちの間は値段、そのモードで使えない兵器には「使用不可」と出す
const showSortieShop = (id) => {
	for (const [key, sortie] of Object.entries(SORTIES)) {
		const desk = deskOf(sortie.group)
		const price = desk.priceOf(key)
		const active = playing() && !!teamOf[id]
		const text = active && sortieLimit(teamOf[id], sortie.group, key, 1) === 0 ? "使用不可" : active && price && desk.waitOf(id) ? `${price}コイン` : "出撃"
		show(id, "sortie:" + key, { buyButtonText: text }, (changes) => api.updateShopItemForPlayer(id, SHOP_SORTIE, key, changes))
	}
}

// 兵器コードから使う関数。group は jet / transport / tank / car、key は機種
globalThis.getWarTeam = (id) => teamOf[id]
globalThis.canSpawnWarJet = (id, group, key) => deskOf(group).refusal(id, key) === ""
globalThis.getWarJetRefusal = (id, group, key) => deskOf(group).refusal(id, key)
globalThis.onWarJetSpawned = (id, group) => {
	deskOf(group).spawned(id)
	if (group === "transport" && teamOf[id]) {
		for (const ally of teamMembers(teamOf[id])) {
			if (ally !== id) {
				say(ally, `${api.getEntityName(id)} が輸送機を出しました。自陣でショップの「輸送機」を選ぶと、一緒に乗れます`, "#8fd3ff")
			}
		}
	}
}
// チャットの命令での出撃。戦場で扱ったら true
globalThis.launchWarSortie = (id, key) => {
	const handled = isReady() && playing() && !!teamOf[id]
	if (handled) {
		launch(id, key)
	}
	return handled
}
globalThis.onWarJetLost = (id, destroyed, group) => deskOf(group).lost(id, destroyed)
globalThis.onWarVehicleDestroyed = (attacker) => {
	if (playing() && teamOf[attacker]) {
		addStats(attacker, { vehicles: 1, coins: CFG.coins.vehicle })
		say(attacker, `敵の兵器を撃破しました。コイン +${CFG.coins.vehicle}`, "#ffd27a")
	}
}
// 航空機を止める見えない壁の位置。無ければ null
globalThis.getWarAirWalls = (id) => {
	if (!playing() || !teamOf[id]) {
		return null
	}
	const [x, , z] = standAt([0, 0, 0])
	const [reachX, reachZ] = [field.map.halfX - CFG.airWallGap, field.map.halfZ - CFG.airWallGap]
	return { min: [x - reachX, 0, z - reachZ], max: [x + reachX, 0, z + reachZ] }
}
globalThis.getWarHudRows = (id) => (playing() && teamOf[id] ? matchRows(id) : [])

// ============================================================================
// 10. 画面表示
// ============================================================================
// 前回と同じ内容なら送らない
const show = (id, key, value, send) => {
	const { shown } = profileOf(id)
	const text = JSON.stringify(value)
	if (shown[key] !== text) {
		shown[key] = text
		send(localize(id, value))
	}
}
const showOption = (id, option, value) => show(id, option, value, (v) => api.setClientOption(id, option, v))

const matchRows = (id) => [
	["残り時間  " + clock(Math.max(0, Math.ceil((match.endsAt - api.now()) / 1000))), "#ffffff"],
	...mode.rows(id),
]
const hudText = (id, now) => {
	const profile = profileOf(id)
	const line = hudLine
	const title = line("MODERN WARFARE", "#ffd27a")
	const coins = styled(`コイン  ${profile.coins}`, "#ffd86b")
	const kit = CLASSES[profile.classId].name
	if (builder.running) {
		return [title, line(`${builder.target.name}を建築中  ${builder.percent()}%`), coins]
	}
	if (!isReady()) {
		return FIELDS.war.place
			? [title, line("戦場が広い新しい形になりました"), line("管理者が !buildwar で建て直せます", "#c8d2dc"), coins]
			: [title, line("戦場がまだありません"), line("管理者が !buildwar here で建築できます", "#c8d2dc"), coins]
	}
	if (match.phase === "result") {
		return [title, line(match.result, "#ffd27a"), line(mode.score()), coins]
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
			...Object.entries(MODES).map(([key, info]) => (isModeOpen(key)
				? line(`${info.name}  ${voteCount(key)}票${key === myVote ? "  投票済み" : ""}`, key === myVote ? "#8fe388" : "#ffffff")
				: line(`${info.name}  未建築（!buildhq）`, "#9aa4ae"))),
			line("兵科  " + kit), line("称号  " + TITLES[profile.title].name, TITLES[profile.title].color),
			line("NPC か Bキーのショップで変更", "#c8d2dc"),
			line(`通算キル ${profile.kills}  占領 ${profile.captures}  勝利 ${profile.wins}`), coins,
		]
	}
	const jetWait = desks.jet.waitOf(id)
	return [
		title,
		line("残り時間  " + clock(Math.max(0, Math.ceil((match.endsAt - now) / 1000)))),
		...mode.hudLines(id, now),
		...(spectators.has(id) ? [line("観戦中（チケットの回復待ち）", "#ffcf6b")] : []),
		...(!spectators.has(id) && canSortieHere(id, teamOf[id]) ? [line("Bキー  戦闘機・戦車に乗れます", "#8fe388")] : []),
		...(jetWait > 0 ? [line(`戦闘機  復活まで${jetWait}秒`, "#ffcf6b")] : []),
		line(`キル ${profile.roundKills}  占領 ${profile.roundCaptures}`),
		coins,
	]
}
// 兵器を出せる場所にいる間、いちばん近い「戦闘機・戦車に乗る」NPC の方向を示す
const sortieGuide = (id) => {
	const team = teamOf[id]
	if (inVehicle(id) || spectators.has(id) || !canSortieHere(id, team)) {
		return null
	}
	const from = api.getPosition(id)
	const spots = npcs.filter((npc) => npc.action === "sortie" && npc.team === team && npc.id !== null).map((npc) => standAt(npc.pos))
		.filter((pos) => flatDistance(pos, from) < 80).sort((a, b) => flatDistance(a, from) - flatDistance(b, from))
	return spots.length > 0 ? { pos: [spots[0][0], spots[0][1] + 2.4, spots[0][2]], text: "戦闘機・戦車に乗る", color: "#8fe388" } : null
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
	const tagFor = (other) => ({ prefixContent: [[styled(localize(other, `[${label}] `), color)]] })
	return Object.fromEntries(api.getPlayerIds().map((other) => [other, channel === "all" || teamOf[other] === channel ? tagFor(other) : false]))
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
	const { banner } = match
	showOption(id, "middleTextUpper", match.phase === "result" ? match.result : active && now < banner.until ? [styled(banner.text, banner.color)] : "")
	const target = active && (api.isAlive(id) || mode.roles) ? mode.target(id) : null
	show(id, "arrow", target, (goal) => {
		if (goal) {
			api.setDirectionArrow(id, ARROW_ID, goal.pos, goal.text, true, { color: goal.color })
		} else {
			api.clearDirectionArrow(id, ARROW_ID)
		}
	})
	show(id, "sortieArrow", active && api.isAlive(id) ? sortieGuide(id) : null, (goal) => {
		if (goal) {
			api.setDirectionArrow(id, SORTIE_ARROW_ID, goal.pos, goal.text, true, { color: goal.color })
		} else {
			api.clearDirectionArrow(id, SORTIE_ARROW_ID)
		}
	})
	// 試合中はその試合の成績、ロビーでは通算の成績を並べる
	const team = TEAMS[teamOf[id]]
	const values = {
		team: team ? team.short : "-", title: TITLES[profile.title].name, kit: CLASSES[profile.classId].name,
		kills: team ? profile.roundKills : profile.kills, captures: team ? profile.roundCaptures : profile.captures,
		wins: profile.wins, coins: profile.coins,
	}
	show(id, "board", values, () => setLabel(id, "lobbyLeaderboardValues", values))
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
const baseNpcs = (home, team) => {
	const base = home.bases[team]
	const [sx, sy, sz] = base.supplyNpc
	return [
		{ team, name: "補給NPC（物資・兵科）", prompt: "ブロックやアイテムを買う・兵科を選ぶ", pos: base.supplyNpc, face: [-TEAMS[team].side, 0, 0], action: "supply" },
		// 補給NPCと左右対称の位置に立つ
		{ team, name: "戦闘機・戦車に乗る", prompt: "乗る兵器を選ぶ", pos: [sx, sy - 1, -sz], face: [-TEAMS[team].side, 0, 0], action: "sortie" },
	]
}
const npcs = [
	...LOBBY_BOOTHS.map((booth) => ({ ...booth, field: FIELDS.war, inLobby: true, pos: [booth.x, CFG.map.lobby.y, 3 - CFG.map.lobby.half], face: [0, 0, 1] })),
	...Object.values(FIELDS).flatMap((home) => [
		...baseNpcs(home, "red"), ...baseNpcs(home, "blue"),
		// 占領しているチームだけが使える、拠点の補給NPC
		...home.flags.map((flag) => ({
			flag, name: `${flag.label} 補給NPC`, prompt: "ブロックやアイテムを買う", head: "trader_black", action: "supply", pos: flag.npcPos, face: [-1, 0, -1],
		})),
		...["red", "blue"].flatMap((team) => home.flags.filter((flag) => flag.yard).map(({ yard }) => ({
			team, yard, name: "戦闘機・戦車に乗る（前線）", prompt: "乗る兵器を選ぶ", pos: yard.npc, face: [1, 0, 0], action: "sortie",
		}))),
	].map((npc) => ({ ...npc, field: home }))),
].map((npc) => ({ ...npc, id: null, retryAt: 0 }))
let npcsDirty = false
let npcsSavedAt = 0

const deleteNpc = (npc) => {
	const { id } = npc
	npc.id = null
	if (id !== null) {
		npcsDirty = true
		labels.delete(id)
		safe(() => api.deleteMeshEntity(id))
	}
}
const updateNpcs = (now) => {
	for (const npc of npcs) {
		if (!!npc.inLobby !== (match.phase === "lobby") || npc.field !== field || (npc.flag && !mode.uses(npc.flag)) || (npc.yard && yardOf(npc.team) !== npc.yard)) {
			deleteNpc(npc)
			npc.retryAt = 0
			continue
		}
		if (npc.id !== null || now < npc.retryAt) {
			continue
		}
		npc.retryAt = now + 5000
		const id = api.attemptCreateMeshEntity("Person", { size: 1, pose: "standing", textures: { head: npc.head || "general" } }, translate(CFG.language, npc.name))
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
		setLabel(id, "interactionPrompt", npc.prompt)
		setExtraLabel(id, "nameTagInfo", { content: [styled(npc.name, "#ffffff")] })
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
	safe(() => api.setLobbyDbValue(DB_ENTITIES, JSON.stringify({ t: now, ids: npcs.map((n) => n.id).filter((id) => id !== null), cars: [...cars.keys()] })))
}
const removeOldNpcs = (now) => {
	const saved = safe(() => JSON.parse(api.getLobbyDbValue(DB_ENTITIES) || "null"), null)
	// 古い記録は別の起動のもので、IDが別の物を指しうるので使わない
	if (saved && Array.isArray(saved.ids) && now - saved.t < 180000) {
		saved.ids.forEach((id) => safe(() => api.deleteMeshEntity(id)))
		;(saved.cars || []).forEach((id) => safe(() => api.despawnVehicle(id)))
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
			say(id, npc.flag ? `${npc.flag.label}を占領すると、ここで物資を買えます` : "敵チームの補給NPCは使えません", "#ffcf6b")
		}
		return
	}
	if (NPC_SHOPS[npc.action]) {
		api.openShop(id, false, NPC_SHOPS[npc.action])
		return
	}
}

// ============================================================================
// 12. 戦場の設計図
// ============================================================================
// [x1, y1, z1, x2, y2, z2, ブロック] を並べる。座標は origin からのずれで、y = 0 が地面のブロック
const SANDBAG = "Sandstone"
const WALL_BLOCK = "Invisible Solid" // 見えないのに通れないブロック
// 2つの戦場で共通に使う、建築の部品
const createPlanTools = () => {
	const jobs = []
	const fill = (x1, y1, z1, x2, y2, z2, block) =>
		jobs.push([Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2), Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2), block])
	// 左右反対の場所にも同じ物を作り、両チームの条件をそろえる
	const both = (x1, y1, z1, x2, y2, z2, block, blueBlock) => {
		fill(x1, y1, z1, x2, y2, z2, block)
		fill(-x1, y1, z1, -x2, y2, z2, blueBlock || block)
	}
	// (dx, dz) を原点として置く
	const at = (put, dx, dz, dy = 0) => (x1, y1, z1, x2, y2, z2, ...blocks) => put(x1 + dx, y1 + dy, z1 + dz, x2 + dx, y2 + dy, z2 + dz, ...blocks)
	const walls = (put, x1, y1, z1, x2, y2, z2, block, blueBlock) => {
		put(x1, y1, z1, x2, y2, z1, block, blueBlock)
		put(x1, y1, z2, x2, y2, z2, block, blueBlock)
		put(x1, y1, z1, x1, y2, z2, block, blueBlock)
		put(x2, y1, z1, x2, y2, z2, block, blueBlock)
	}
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

	// 基地の建物（復活する所）。基地の正面を x = 0 とした座標
	const hall = (put) => {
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
	}
	const runway = (put, { x1, x2, z1, z2 }) => {
		put(x1, 0, z1, x2, 0, z2, "Black Concrete")
		put(x1, 0, z1 - 1, x2, 0, z1 - 1, "Yellow Concrete")
		put(x1, 0, z2 + 1, x2, 0, z2 + 1, "Yellow Concrete")
		const mid = Math.floor((z1 + z2) / 2)
		for (let x = x1 + 6; x < x2 - 4; x += 5) {
			put(x, 0, mid, x + 2, 0, mid + 1, "White Concrete")
		}
		for (const z of [z1 + 1, z1 + 3, z2 - 3, z2 - 1]) {
			put(x1 + 1, 0, z, x1 + 3, 0, z, "White Concrete")
			put(x2 - 3, 0, z, x2 - 1, 0, z, "White Concrete")
		}
	}
	// 戦車の車庫。奥の1両分だけ屋根がある
	const motorPool = (put, pool) => {
		put(pool.x1, 0, pool.z1, pool.x2, 0, pool.z2, "Gray Concrete")
		for (const x of [pool.x1, pool.x1 + 8, pool.x2]) {
			put(x, 0, pool.z1, x, 0, pool.z2, "Yellow Concrete")
		}
		for (const x of [pool.x1, pool.x2]) {
			put(x, 1, pool.z1, x, 5, pool.z1, "Block of Iron")
			put(x, 1, pool.z1 + 8, x, 5, pool.z1 + 8, "Block of Iron")
		}
		put(pool.x1 - 1, 6, pool.z1 - 1, pool.x2 + 1, 6, pool.z1 + 9, "Green Concrete")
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

	const flagStand = ({ pos, pole }) => {
		const [x, y, z] = pos
		fill(x - 1, y, z - 1, x + 1, y, z + 1, "Smooth Stone")
		fill(x, y + 1, z, x, y + (pole || 8), z, "Block of Iron")
	}
	// 平地に置く物の一覧（土のう・岩・トラック・木・コンテナ・建物）を並べる
	const scatter = (put, area) => {
		const { rocks, trees } = area
		const mounds = area.mounds || []
		const pines = area.pines || []
		const wrecks = area.wrecks || []
		const deadTrees = area.deadTrees || []
		const houses = area.houses || []
		const trucks = area.trucks || []
		const containers = area.containers || []
		// 小さな丘。1段ずつ上れて、戦車も越えられる
		for (const [x, z, r, h] of mounds) {
			for (let i = 0; i < h; i++) {
				for (const [w, d] of hillSpans(r - i * 2)) {
					put(x - w, i + 1, z - d, x + w, i + 1, z + d, "Grass Block")
				}
			}
		}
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
		// 針葉樹。h は木の高さ
		for (const [x, z, h] of pines) {
			put(x, 1, z, x, h - 1, z, "Pine Log")
			put(x - 2, h - 5, z - 1, x + 2, h - 5, z + 1, "Pine Leaves")
			put(x - 1, h - 5, z - 2, x + 1, h - 5, z + 2, "Pine Leaves")
			put(x - 1, h - 4, z - 1, x + 1, h - 3, z + 1, "Pine Leaves")
			put(x - 1, h - 1, z, x + 1, h - 1, z, "Pine Leaves")
			put(x, h - 1, z - 1, x, h - 1, z + 1, "Pine Leaves")
			put(x, h, z, x, h, z, "Pine Leaves")
		}
		// 砲撃で葉の落ちた木
		for (const [x, z, h] of deadTrees) {
			put(x, 1, z, x, h, z, "Barkless Maple Log")
			put(x + 1, h - 1, z, x + 1, h - 1, z, "Barkless Maple Log")
			put(x, h - 2, z - 1, x, h - 2, z - 1, "Barkless Maple Log")
		}
		// 焼けた戦車の残骸
		for (const [x, z] of wrecks) {
			put(x, 1, z, x + 5, 1, z + 3, "Black Concrete")
			put(x, 2, z, x + 5, 2, z + 3, "Gray Concrete")
			put(x + 1, 3, z + 1, x + 3, 3, z + 2, "Brown Concrete")
			put(x + 4, 3, z + 1, x + 7, 3, z + 1, "Gray Concrete")
			put(x, 2, z, x, 2, z, "Air")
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
	return { jobs, fill, both, at, walls, sandbags, stairs, circle, hall, runway, motorPool, house, flagStand, scatter }
}

// 拠点占領とチームデスマッチで使う戦場
const createPlan = () => {
	const { jobs, fill, both, at, walls, sandbags, stairs, circle, hall, runway, motorPool, house, flagStand, scatter } = createPlanTools()
	const { halfX, halfZ, clearHeight, digDepth, lobby, base } = CFG.map
	const { front } = base

	const ground = () => {
		// 空にする作業は、4段ずつに分けて軽くする
		for (let y = 1; y <= clearHeight; y += 4) {
			fill(-halfX, y, -halfZ, halfX, Math.min(y + 3, clearHeight), halfZ, "Air")
		}
		// 塹壕や防空壕を掘れるよう、地面の下を厚くしておく
		fill(-halfX, -digDepth, -halfZ, halfX, -4, halfZ, "Stone")
		fill(-halfX, -3, -halfZ, halfX, -1, halfZ, "Dirt")
		fill(-halfX, 0, -halfZ, halfX, 0, halfZ, "Grass Block")
		// 外周の壁。低い壁の上は、見えない壁にする
		walls(fill, -halfX, 1, -halfZ, halfX, CFG.wallHeight, halfZ, WALL_BLOCK)
		walls(fill, -halfX, 1, -halfZ, halfX, 5, halfZ, "Stone Bricks")
		walls(fill, -halfX, 6, -halfZ, halfX, 6, halfZ, "Light Gray Concrete")
		// 両方の基地を結ぶ道と、そこから各拠点へ入る道。南は滑走路の先から拠点Bへ続く
		both(front, 0, -3, 0, 0, 3, "Gravel")
		both(-83, 0, -44, -77, 0, -4, "Gravel")
		fill(-3, 0, 4, 3, 0, 33, "Gravel")
		both(-163, 0, 43, -60, 0, 47, "Gravel")
		both(-64, 0, 48, -60, 0, 64, "Gravel")
		both(-59, 0, 60, -29, 0, 64, "Gravel")
		// 南の集落の通りと、北の端を結ぶ道
		both(-92, 0, 48, -88, 0, 112, "Gravel")
		both(-166, 0, -112, 0, 0, -109, "Gravel")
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

		hall(put)
		const [nx, , nz] = base.supplyNpc
		both(nx, 1, nz, nx, 1, nz, "Red Concrete", "Blue Concrete")

		// 滑走路
		runway(both, base.runway)
		const [jx, , jz] = base.jetNpc
		both(jx - 1, 1, jz, jx + 1, 1, jz, "Yellow Concrete")

		// 管制塔
		walls(put, -24, 1, 28, -20, 9, 32, "White Concrete")
		put(-25, 10, 27, -19, 10, 33, "Light Gray Concrete")
		walls(put, -24, 11, 28, -20, 12, 32, "Glass")
		put(-25, 13, 27, -19, 13, 33, "Red Concrete", "Blue Concrete")
		put(-22, 14, 30, -22, 17, 30, "Block of Iron")

		// 車両出撃エリア
		motorPool(both, base.motorPool)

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
		scatter(both, FIELD)
		scatter(fill, HILL_SIDE)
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
// mounds は小さな丘 [x, z, 半径, 高さ]、pines は針葉樹 [x, z, 高さ]
const FIELD = {
	mounds: [[-54, -27, 7, 2], [-57, 13, 6, 2], [-156, 27, 7, 2], [-19, -38, 8, 2], [-97, 14, 8, 2], [-141, -20, 7, 2], [-78, 63, 8, 2], [-49, 88, 6, 2], [-75, 30, 6, 2], [-138, 110, 9, 3], [-150, -84, 7, 2], [-31, 112, 6, 2], [-120, -16, 10, 3]],
	sandbags: [[-119, -120], [-83, 10], [-101, 31], [-106, -127], [-13, -16], [-161, 103], [-73, -17], [-124, 52], [-30, -54], [-28, 126], [-166, -116], [-166, -37], [-137, -33], [-166, 128], [-116, 32], [-14, -88], [-19, -102], [-135, 53], [-96, 123], [-124, 33], [-126, 126], [-136, 59], [-82, 51], [-137, -60], [-142, 39], [-24, -93], [-35, -25], [-140, 25], [-14, -123], [-14, 96], [-86, 116], [-124, 112], [-154, 38], [-42, 40], [-148, -42], [-34, -10], [-98, -27], [-138, 123], [-113, 18], [-94, -34], [-24, -9], [-141, 11], [-125, -31], [-127, 6]],
	rocks: [[-10, -78], [-27, -125], [-123, -129], [-117, 84], [-76, 114], [-162, 52], [-106, 111], [-89, -15], [-44, 126], [-112, 70], [-73, -127], [-142, -99], [-121, 13], [-37, 6], [-96, 57], [-41, 44], [-44, 25], [-138, -55], [-148, -8], [-139, -73], [-96, -128], [-70, 118], [-35, -130], [-154, 8], [-156, -22], [-105, -121], [-110, 59], [-158, -55], [-133, 18], [-18, 117], [-45, 51], [-93, 28], [-136, -96]],
	trucks: [[-103, -13], [-136, -80], [-92, -21], [-25, -15], [-18, 27], [-149, -52], [-166, -96], [-13, -63], [-40, 15], [-160, 118]],
	trees: [[-109, -121], [-67, -22], [-154, 14], [-89, -28], [-57, -14], [-24, 17], [-66, -13], [-110, 126], [-137, -90], [-41, 70], [-15, -127], [-21, 102], [-93, -118], [-21, -21], [-67, 16], [-52, 77], [-52, 34], [-48, -11], [-23, 24], [-10, 22], [-141, -64], [-34, 25], [-45, 10], [-67, 81], [-78, -117], [-18, 126], [-127, 25], [-154, 129], [-27, -19], [-135, -45]],
	pines: [[-62, 88, 10], [-159, 92, 8], [-163, -103, 7], [-158, -45, 8], [-105, -25, 8], [-13, -118, 8], [-43, -31, 7], [-116, 119, 7], [-10, 10, 7], [-41, 105, 9], [-137, -39, 9], [-21, -53, 8], [-155, -102, 8], [-112, -128, 8], [-158, -121, 7], [-84, -118, 8], [-98, 67, 9], [-145, 15, 9], [-148, 9, 7], [-59, 123, 7], [-41, -13, 7], [-142, 63, 7], [-105, 67, 8], [-109, -32, 10], [-111, 86, 8], [-79, 121, 9], [-124, 116, 7], [-128, -124, 8], [-101, 125, 10], [-64, 27, 10], [-117, 65, 9], [-95, 119, 9], [-120, 78, 8], [-142, -56, 7]],
	containers: [[-150, 72, "Orange Concrete", "Green Concrete"], [-138, 72, "Green Concrete"], [-150, 81, "Blue Concrete"], [-138, 81, "Red Concrete", "Orange Concrete"], [-150, 90, "Green Concrete"], [-138, 90, "Orange Concrete"]],
	houses: [[-104, 74, -94, 84, 2, "Bricks", false], [-86, 76, -76, 85, 1, "White Concrete", true], [-104, 92, -94, 101, 1, "Brown Concrete", true], [-84, 96, -73, 106, 2, "Light Gray Concrete", false], [-62, 102, -52, 112, 1, "Bricks", true], [-150, -128, -140, -119, 1, "Brown Concrete", false], [-60, -129, -49, -119, 2, "Bricks", true], [-26, -78, -16, -69, 1, "White Concrete", true], [-158, -72, -148, -62, 2, "Light Gray Concrete", true]],
}
// 丘の周りにだけ置く物。左側では、同じ場所に市街地がある
const HILL_SIDE = {
	mounds: [[119, -81, 7, 2], [42, -57, 6, 2], [118, -53, 7, 2]],
	sandbags: [[39, -77], [52, -42], [112, -67], [97, -105], [34, -86], [106, -104], [68, -104]],
	rocks: [[87, -104], [62, -106], [36, -45], [125, -70], [76, -106], [44, -84], [55, -104]],
	trucks: [[40, -68], [39, -73]],
	trees: [[83, -104]],
	pines: [[48, -75, 7], [46, -46, 10], [40, -81, 8], [93, -104, 7], [120, -69, 9], [36, -68, 7], [43, -88, 7]],
	houses: [[36, -104, 46, -95, 1, "Bricks", true], [116, -102, 126, -93, 1, "White Concrete", false]],
}
const HILL_RADII = [26, 24, 22, 20, 18, 16]
// 半径 r の八角形を、3つの長方形で表す（中心からの半分の長さ）
const hillSpans = (r) => [[r, Math.round(r * 0.41)], [Math.round(r * 0.71), Math.round(r * 0.71)], [Math.round(r * 0.41), r]]
const hillHeight = (x, z) => {
	const [cx, , cz] = CFG.map.flags[2].pos
	return HILL_RADII.filter((r) => hillSpans(r).some(([w, d]) => Math.abs(x - cx) <= w && Math.abs(z - cz) <= d)).length
}

// 攻防戦の要塞。西（赤・攻め側）の低地から、東（青・守り側）の司令部へ、2段の崖を上がる
const createHqPlan = () => {
	const { jobs, fill, at, walls, sandbags, stairs, circle, hall, runway, motorPool, house, flagStand, scatter } = createPlanTools()
	const { halfX, halfZ, clearHeight, digDepth, terraces, flags: points, bases } = CFG.hqMap
	const random = createRandom(4127) // いつも同じ並びになるので、修復のときも同じ形に建つ
	const between = (a, b) => a + Math.floor(random() * (b - a + 1))
	const groundAt = (x) => (x >= terraces[1].x ? terraces[1].y : x >= terraces[0].x ? terraces[0].y : 0)
	const [low, high] = terraces // 1段目と2段目
	const [outpost, fort, bunker] = points
	const edge = halfZ - 21 // ここから外は南北の山

	const ground = () => {
		// 前の版の見えない壁が中に残らないように、壁の高さまで空にする
		const top = Math.max(clearHeight, CFG.wallHeight)
		for (let y = 1; y <= top; y += 4) {
			fill(-halfX, y, -halfZ, halfX, Math.min(y + 3, top), halfZ, "Air")
		}
		fill(-halfX, -digDepth, -halfZ, halfX, -4, halfZ, "Stone")
		fill(-halfX, -3, -halfZ, halfX, -1, halfZ, "Dirt")
		fill(-halfX, 0, -halfZ, halfX, 0, halfZ, "Grass Block")
		// 外周の見えない壁。見える所は、このあと岩山と基地の壁で隠れる
		walls(fill, -halfX, 1, -halfZ, halfX, CFG.wallHeight, halfZ, WALL_BLOCK)
		// 2段の崖。下は岩、上は土にする
		terraces.forEach(({ x, y }, i) => {
			const bottom = i > 0 ? terraces[i - 1].y : 0
			fill(x, bottom, -halfZ, halfX, y - 3, halfZ, "Stone")
			fill(x, y - 2, -halfZ, halfX, y - 1, halfZ, "Dirt")
			fill(x, y, -halfZ, halfX, y, halfZ, "Grass Block")
		})
		// 両方の基地の後ろの壁。南北は mountains の岩山がふさぐ
		for (const [x, y] of [[-halfX, 0], [halfX, high.y]]) {
			fill(x, y + 1, -halfZ, x, y + 5, halfZ, "Stone Bricks")
			for (const side of [-1, 1]) {
				fill(x, y + 6, side * (edge - 1), x, y + 14, side * halfZ, "Stone")
			}
			fill(x, y + 6, 2 - edge, x, y + 6, edge - 2, "Light Gray Concrete")
		}
	}

	// 南北の端の岩山。高い段ほど内側へ引っ込め、棚には草を残す
	const mountains = () => {
		const peak = (x, z, r, layers) => {
			let top = groundAt(x)
			for (let i = 0; i < layers; i++) {
				const low = i > 0 ? top + 1 : 1
				top += between(2, 4)
				const cap = random() < 0.75 - i * 0.25
				const rock = pick2(ROCKS, random)
				for (const [w, d] of hillSpans(r - i * 2)) {
					const [x1, x2] = [Math.max(x - w, 1 - halfX), Math.min(x + w, halfX - 1)]
					const [z1, z2] = [Math.max(z - d, 1 - halfZ), Math.min(z + d, halfZ - 1)]
					if (x1 <= x2 && z1 <= z2) {
						fill(x1, low, z1, x2, top, z2, rock)
						if (cap) {
							fill(x1, top, z1, x2, top, z2, "Grass Block")
						}
					}
				}
			}
		}
		for (const side of [-1, 1]) {
			for (let x = -halfX + 4; x < halfX; x += between(7, 10)) {
				const r = between(9, 12)
				peak(x, side * Math.max(halfZ - between(0, 7), edge + r), r, between(3, 6))
			}
			// いちばん奥の尾根。山を登っても、歩いては戦場の外へ出られない高さにする
			for (let x = -halfX; x <= halfX;) {
				const end = Math.min(halfX, x + between(2, 5))
				const top = groundAt(end) + between(13, 19)
				fill(x, groundAt(x), side * (halfZ - between(0, 4)), end, top, side * halfZ, pick2(ROCKS, random))
				if (random() < 0.4) {
					fill(x, top, side * (halfZ - 4), end, top, side * halfZ, "Grass Block")
				}
				x = end + 1
			}
		}
	}
	// 崖の表面。ところどころに岩を張り出させ、色の違う岩を混ぜる。道の前は開けておく
	const cliffs = () => {
		terraces.forEach(({ x, y }, i) => {
			const bottom = i > 0 ? terraces[i - 1].y : 0
			for (let z = 1 - edge; z < edge - 1;) {
				const end = z + between(1, 4)
				if (!CLIFF_PATHS[i].some(([z1, z2]) => z <= z2 + 1 && end >= z1 - 1)) {
					const out = between(0, 3)
					if (out > 0) {
						fill(x - out, bottom + 1, z, x - 1, bottom + between(4, 7), end, pick2(ROCKS, random))
					} else {
						fill(x, bottom + 1, z, x, y - 2, end, pick2(ROCKS, random))
					}
				}
				z = end + 1
			}
		})
	}
	// 荒れた地面と、砲弾の穴。道・陣地・建物は避ける
	const isOpenGround = (x, z, r) => !HQ_KEEP.some(([x1, z1, x2, z2]) => x + r >= x1 && x - r <= x2 && z + r >= z1 && z - r <= z2)
	const scars = () => {
		for (let n = 0; n < 240; n++) {
			const [x, z, r] = [between(-208, 208), between(4 - edge, edge - 4), between(2, 4)]
			circle(fill, x, z, r, groundAt(x), x < 0 ? pick2(MUD, random) : pick2(DRY, random))
		}
		for (let n = 0, made = 0; n < 1400 && made < 90; n++) {
			const x = n % 3 > 0 ? between(-208, -6) : between(20, 208) // 前線になる西の低地に多く作る
			const [z, r] = [between(4 - edge, edge - 4), between(2, 4)]
			if (!isOpenGround(x, z, r + 2)) {
				continue
			}
			made++
			const y = groundAt(x)
			circle(fill, x, z, r + 1, y, "Rocky Dirt")
			circle(fill, x, z, r, y, "Air")
			circle(fill, x, z, r, y - 1, "Dirt")
			if (r > 2) {
				circle(fill, x, z, r - 1, y - 1, "Air")
				circle(fill, x, z, r - 1, y - 2, "Gravel")
			}
		}
	}

	// 崖 x を上る坂。rise 段を、1段につき run ブロックの長さで上る
	const slope = (x, z1, z2, y, rise, run, block) => {
		for (let i = 0; i < rise; i++) {
			fill(x - run * (rise - i), y + 1, z1, x - 1, y + 1 + i, z2, block)
		}
	}
	const routes = () => {
		// 赤の門から坂の下まで続く舗装道路。中央の線はかすれ、砲撃で崩れた所がある
		fill(-213, 0, -3, -104, 0, 3, "Gravel")
		fill(-213, 0, -2, -124, 0, 2, "Gray Concrete")
		fill(-128, 0, 3, -122, 0, 16, "Gravel")
		fill(-123, 0, 8, -2, 0, 16, "Gravel")
		fill(-123, 0, 9, -2, 0, 15, "Gray Concrete")
		fill(-127, 0, 2, -123, 0, 15, "Gray Concrete")
		for (const [x1, x2, z] of [[-212, -128, 0], [-120, -4, 12]]) {
			for (let x = x1; x < x2; x += 5) {
				if (random() < 0.75) {
					fill(x, 0, z, x + 2, 0, z, "White Concrete")
				}
			}
			for (let n = 0; n < 10; n++) {
				circle(fill, between(x1 + 2, x2 - 2), z + between(-3, 3), 1, 0, pick2(MUD, random))
			}
		}
		fill(-7, 0, 38, -2, 0, 46, "Gravel")
		// 1段目への道。戦車が上れるのは、正面の坂と北の端の坂だけ。歩兵は北の階段と南の坂も使える
		slope(low.x, 10, 18, 0, low.y, 3, "Gravel")
		slope(low.x, -84, -76, 0, low.y, 3, "Gravel")
		slope(low.x, -44, -40, 0, low.y, 1, "Stone Bricks")
		slope(low.x, 40, 45, 0, low.y, 2, "Gravel")
		// 2段目への道。戦車が上れるのは、北寄りの坂と南の端の坂だけ。1段目とは反対の端なので、横へ大きく回り込むことになる
		slope(high.x, -24, -16, low.y, high.y - low.y, 3, "Gravel")
		slope(high.x, 76, 84, low.y, high.y - low.y, 3, "Gravel")
		slope(high.x, -4, 4, low.y, high.y - low.y, 1, "Stone Bricks")
		slope(high.x, -44, -40, low.y, high.y - low.y, 1, "Stone Bricks")
		slope(high.x, 40, 45, low.y, high.y - low.y, 1, "Stone Bricks")
		fill(low.x, low.y, 10, 25, low.y, 18, "Gravel")
		fill(low.x, low.y, -24, 100, low.y, -18, "Gravel")
		// 要塞の南をくぐって裏へ出る地下通路
		fill(low.x, 0, 29, 58, 4, 33, "Stone Bricks")
		fill(low.x, 1, 30, 57, 3, 32, "Air")
		for (let x = low.x + 4; x < 48; x += 8) {
			fill(x, 4, 31, x, 4, 31, "Glow Lamp")
		}
		fill(50, 1, 30, 57, low.y, 32, "Air")
		for (const z of [30, 31, 32]) {
			stairs(fill, 50, 1, z, 1, 0, low.y, "Stone Bricks")
		}
		// 崖の上の胸壁。守り側はすき間から撃ち下ろせる。道の前は開けておく
		terraces.forEach(({ x, y }, i) => {
			for (let z = 2 - edge; z < edge - 1; z++) {
				if (!CLIFF_PATHS[i].some(([z1, z2]) => z >= z1 - 1 && z <= z2 + 1)) {
					fill(x + 1, y + 1, z, x + 1, y + ((z + 200) % 5 < 2 ? 2 : 1), z, "Stone Bricks")
				}
			}
		})
	}

	// 第1拠点の手前の枯れ川。車両は3本の橋でしか渡れない
	const riverAt = (z) => -136 + Math.round(3 * Math.sin(z / 17))
	const river = () => {
		for (let z = -halfZ + 1; z < halfZ; z++) {
			const cx = riverAt(z)
			fill(cx - 5, -3, z, cx + 5, 0, z, "Air")
			fill(cx - 5, -4, z, cx + 5, -4, z, z % 7 < 2 ? "Rocky Dirt" : "Gravel")
			fill(cx - 6, -3, z, cx - 6, -1, z, pick2(ROCKS, random))
			fill(cx + 6, -3, z, cx + 6, -1, z, pick2(ROCKS, random))
		}
		// 落ちた車両のための坂。攻め側の岸へだけ戻れる
		for (const [z1, z2] of [[-38, -26], [29, 41]]) {
			const x = Math.min(riverAt(z1), riverAt(z2)) - 5
			for (let i = 0; i < 4; i++) {
				fill(x - i * 3 - 3, i - 3, z1, x - i * 3 + 6, 0, z2, "Air")
				fill(x - i * 3 - 3, i - 4, z1, x - i * 3 - 1, i - 4, z2, "Gravel")
			}
		}
		// 歩兵が守り側の岸へ上がる、細い階段
		for (const z1 of [-52, -14, 50]) {
			for (let z = z1; z < z1 + 3; z++) {
				const x = riverAt(z1 + 1) + 6
				fill(x - 2, -3, z, x + 3, 0, z, "Air")
				stairs(fill, x, -3, z, 1, 0, 3, "Stone Bricks")
			}
		}
		// 橋。黒曜石の芯があるので、爆撃でも落ちない
		for (const [z1, z2] of [[-4, 4], [-83, -77], [77, 83]]) {
			fill(-147, -1, z1, -126, -1, z2, "Obsidian")
			fill(-147, 0, z1, -126, 0, z2, "Gray Concrete")
			for (const z of [z1, z2]) {
				fill(-145, 1, z, -127, 1, z, "Stone Bricks")
			}
		}
		// 守り側の岸のトーチカと、橋をにらむ土のう
		for (const z of [-62, -36, 26, 62]) {
			gunBase({ type: "mg", pos: [-124, 1, z] }, 0)
		}
		for (const [z1, z2] of [[-92, -87], [-74, -69], [-12, -8], [70, 74], [86, 91]]) {
			sandbags(fill, -123, z1, -123, z2)
		}
	}

	// 崖の上のトーチカ、岩の壁、要塞の堀、司令部の外壁
	const defenses = () => {
		for (const [x, y, zs] of [[low.x + 4, low.y, [-66, -30, 54, 76]], [high.x + 4, high.y, [-62, -52, 56, 68]]]) {
			zs.forEach((z) => gunBase({ type: "mg", pos: [x, y + 1, z] }, y))
		}
		for (const [x, z, r] of HQ_CRAGS) {
			const y = groundAt(x)
			for (let i = 0; i < 3; i++) {
				for (const [w, d] of hillSpans(r - i * 2)) {
					fill(x - w, y + i * 2 - (i > 0 ? 0 : 3), z - d, x + w, y + i * 2 + 2, z + d, pick2(ROCKS, random))
				}
			}
			circle(fill, x, z, r - 5, y + 6, "Grass Block")
		}
		// 1段目の奥をふさぐ岩の尾根。坂と階段へ抜ける切れ目だけが通れる
		for (let z = 2 - edge; z < edge - 1;) {
			const end = Math.min(edge - 2, z + between(2, 5))
			if (!CLIFF_PATHS[1].some(([z1, z2]) => z <= z2 + 2 && end >= z1 - 2)) {
				fill(90 + between(0, 1), low.y - 1, z, 95 + between(0, 1), low.y + between(4, 6), end, pick2(ROCKS, random))
			}
			z = end + 1
		}
		// 要塞の堀。西は戦車が通れるように開け、北・東・南の三方を囲む。門の前にだけ橋がある
		for (const [x1, z1, x2, z2] of [[25, -9, 61, -6], [58, -9, 61, 40], [25, 37, 61, 40]]) {
			fill(x1, low.y - 2, z1, x2, low.y, z2, "Air")
			fill(x1, low.y - 3, z1, x2, low.y - 3, z2, "Gravel")
		}
		for (const [x1, z1, x2, z2] of [[36, -9, 44, -6], [58, 10, 61, 18], [36, 37, 44, 40]]) {
			fill(x1, low.y - 1, z1, x2, low.y - 1, z2, "Obsidian")
			fill(x1, low.y, z1, x2, low.y, z2, "Stone Bricks")
		}
		// 堀に落ちた人が上がる階段。どちらも要塞の外側へ出る
		for (const [z, dz] of [[-8, -1], [39, 1]]) {
			for (const x of [30, 31]) {
				fill(x, low.y - 2, z, x, low.y, z + dz * 2, "Air")
				stairs(fill, x, low.y - 2, z, 0, dz, 3, "Stone Bricks")
			}
		}
		// 司令部を囲む外壁。西は崖の胸壁につながり、北・南・東に門がある
		const [x1, x2, z1, z2] = [126, 178, -33, 33]
		const wall = (...box) => fill(box[0], high.y + 1, box[1], box[2], high.y + 4, box[3], "Gray Concrete")
		wall(x1, z1, x2, z1 + 1)
		wall(x1, z2 - 1, x2, z2)
		wall(x2 - 1, z1, x2, z2)
		for (const x of [x2 - 4, 140, 160]) {
			for (const z of [z1 - 1, z2 - 2]) {
				fill(x, high.y + 1, z, x + 3, high.y + 6, z + 3, "Light Gray Concrete")
			}
		}
		for (let x = x1 + 3; x < x2 - 6; x += 4) {
			for (const z of [z1, z2 - 1]) {
				fill(x, high.y + 2, z, x, high.y + 2, z + 1, "Air") // 銃眼
			}
		}
		for (const z of [z1, z2 - 1]) {
			fill(148, high.y + 1, z, 156, high.y + 4, z + 1, "Air")
		}
		for (const [from, to] of [[-26, -14], [-5, 5]]) {
			fill(x2 - 1, high.y + 1, from, x2, high.y + 4, to, "Air")
		}
		for (const z of [z1 + 6, z2 - 6]) {
			sandbags(fill, 149, z, 155, z, high.y + 1)
		}
	}

	// 前線の跡。赤の基地と第1拠点の間に、塹壕・対戦車障害物・壊れた村を置く
	const frontLine = () => {
		// 折れ曲がった塹壕。深さは1段で、土のうの陰に隠れられる。切れ目は戦車も通れる
		for (const [x, z1, z2] of [[-159, -102, -94], [-157, -93, -86], [-159, -72, -64], [-160, -56, -48], [-158, -47, -40], [-160, -39, -32], [-161, -13, -6], [-161, 19, 26], [-159, 47, 54], [-157, 55, 62], [-159, 74, 82], [-157, 83, 90]]) {
			fill(x, 0, z1, x + 1, 0, z2, "Air")
			fill(x, -1, z1, x + 1, -1, z2, "Maple Wood Planks")
			fill(x + 2, 1, z1 + 1, x + 2, 1, z2 - 1, SANDBAG)
			fill(x + 2, 1, z1 + 3, x + 2, 1, z1 + 4, "Air")
			fill(x - 1, 0, z1, x - 1, 0, z2, "Rocky Dirt")
		}
		// 対戦車障害物。人はすき間を通れる
		for (const [z1, z2] of [[-100, -88], [-66, -40], [-14, -6], [20, 27], [48, 66], [84, 100]]) {
			for (let z = z1; z <= z2; z += 3) {
				fill(-147 + (z % 2 ? 2 : 0), 1, z, -147 + (z % 2 ? 2 : 0), 2, z, "Light Gray Concrete")
			}
		}
		for (const [x, z] of [[-153, -12], [-151, -8], [-154, 22], [-152, 26], [-153, 52], [-151, 58], [-153, -60], [-151, -54]]) {
			fill(x - 1, 1, z, x + 1, 1, z, "Block of Iron")
			fill(x, 1, z - 1, x, 2, z + 1, "Block of Iron")
			fill(x, 2, z - 1, x, 2, z - 1, "Air")
			fill(x, 2, z + 1, x, 2, z + 1, "Air")
		}
		// 道路沿いの電柱。2本は折れている
		for (const [x, h] of [[-208, 7], [-194, 7], [-180, 3], [-166, 7], [-150, 7], [-112, 7], [-98, 2], [-84, 7], [-58, 7], [-32, 2], [-12, 7]]) {
			const z = x < -128 ? -5 : 18
			fill(x, 1, z, x, h, z, "Barkless Pine Log")
			if (h === 7) {
				fill(x, 6, z - 1, x, 6, z + 1, "Barkless Pine Log")
			} else {
				fill(x + 1, 1, z, x + 4, 1, z, "Barkless Pine Log")
			}
		}
		// 壊れた教会。鐘楼の上までは上れない
		const church = at(fill, -188, -82)
		church(0, 0, 0, 13, 0, 8, "Smooth Stone")
		walls(church, 0, 1, 0, 13, 6, 8, "Sandstone Bricks")
		walls(church, 0, 1, 0, 4, 12, 4, "Sandstone Bricks")
		church(0, 13, 0, 4, 13, 4, "Dark Red Brick")
		church(1, 14, 1, 3, 14, 3, "Dark Red Brick")
		church(1, 9, 0, 3, 11, 0, "Air")
		church(1, 9, 4, 3, 11, 4, "Air")
		church(4, 1, 1, 4, 3, 3, "Air")
		church(6, 1, 8, 7, 3, 8, "Air")
		church(13, 1, 3, 13, 3, 5, "Air")
		for (const x of [7, 10]) {
			church(x, 3, 0, x, 5, 0, "Air")
			church(x + 1, 3, 8, x + 1, 5, 8, "Air")
		}
		// 屋根は半分だけ残る
		church(5, 7, 0, 8, 7, 8, "Dark Red Brick")
		church(11, 4, 6, 13, 6, 8, "Air")
		church(12, 5, 0, 13, 6, 2, "Air")
		church(10, 1, 5, 12, 1, 6, "Messy Stone")
		church(11, 1, 9, 13, 1, 10, "Cracked Stone Bricks")
		church(12, 2, 9, 12, 2, 9, "Messy Stone")
	}
	// 青の拠点の奥。ヘリポート・燃料タンク・天幕・監視塔
	const rearArea = () => {
		const put = at(fill, 100, 0, high.y)
		circle(put, 94, -2, 9, 0, "Yellow Concrete")
		circle(put, 94, -2, 8, 0, "Gray Concrete")
		put(91, 0, -5, 91, 0, 1, "White Concrete")
		put(97, 0, -5, 97, 0, 1, "White Concrete")
		put(92, 0, -2, 96, 0, -2, "White Concrete")
		for (const [x, z] of [[86, -50], [95, -50], [104, -50]]) {
			circle(put, x, z, 4, 0, "Smooth Stone")
			for (let y = 1; y <= 5; y++) {
				circle(put, x, z, 3, y, y === 4 ? "Orange Concrete" : "White Concrete")
			}
			circle(put, x, z, 2, 6, "Light Gray Concrete")
		}
		put(86, 1, -46, 104, 1, -46, "Block of Iron")
		for (const [x, z] of [[84, -64], [92, -64], [100, -64], [84, -76], [92, -76]]) {
			// 天幕。東西の両側が開いている
			put(x, 0, z, x + 5, 0, z + 5, "Rocky Dirt")
			put(x, 1, z, x + 5, 2, z, "Green Wool")
			put(x, 1, z + 5, x + 5, 2, z + 5, "Green Wool")
			put(x, 3, z + 1, x + 5, 3, z + 4, "Green Wool")
			put(x, 4, z + 2, x + 5, 4, z + 3, "Green Wool")
			put(x + 2, 3, z + 2, x + 3, 3, z + 3, "Air")
			put(x + 2, 1, z + 1, x + 3, 1, z + 1, "Crate")
		}
		for (const [x, z] of [[76, -88], [76, 58], [104, 58]]) {
			for (const [dx, dz] of [[0, 0], [4, 0], [0, 4], [4, 4]]) {
				put(x + dx, 1, z + dz, x + dx, 6, z + dz, "Block of Iron")
			}
			put(x, 7, z, x + 4, 7, z + 4, "Green Concrete")
			walls(put, x, 8, z, x + 4, 8, z + 4, SANDBAG)
			for (const dx of [0, 4]) {
				put(x + dx, 9, z + dx, x + dx, 10, z + dx, "Block of Iron")
			}
			put(x, 11, z, x + 4, 11, z + 4, "Green Concrete")
		}
	}
	// 壁の傷み。面 [x1, y1, z1, x2, y2, z2] の所々を、古びたブロックに替える
	const weather = (x1, y1, z1, x2, y2, z2, blocks, count) => {
		for (let n = 0; n < count; n++) {
			const [x, y, z] = [between(x1, x2), between(y1, y2), between(z1, z2)]
			fill(x, y, z, Math.min(x2, x + (x1 === x2 ? 0 : between(0, 2))), y, Math.min(z2, z + (z1 === z2 ? 0 : between(0, 2))), pick2(blocks, random))
		}
	}
	const weatherAll = (x1, y1, z1, x2, y2, z2, blocks, count) => {
		weather(x1, y1, z1, x2, y2, z1, blocks, count)
		weather(x1, y1, z2, x2, y2, z2, blocks, count)
		weather(x1, y1, z1, x1, y2, z2, blocks, count)
		weather(x2, y1, z1, x2, y2, z2, blocks, count)
	}

	// 両チームの基地。座標は、赤の基地の向きで書く
	const camp = (team) => {
		const { side } = TEAMS[team]
		const y = team === "red" ? 0 : high.y
		const put = (x1, y1, z1, x2, y2, z2, block, blueBlock) => fill(side * x1, y1 + y, z1, side * x2, y2 + y, z2, team === "blue" && blueBlock ? blueBlock : block)
		const { front, runway: strip, motorPool: pool } = bases.red
		const inner = at(put, front, 0)
		inner(-25, 0, -37, 0, 0, 42, "Light Gray Concrete")
		// 正面の低い壁。車両エリア・中央の門・滑走路の前は開けておく
		for (const [z1, z2] of [[1 - halfZ, -38], [-14, -6], [6, 27], [43, halfZ - 1]]) {
			inner(0, 1, z1, 0, 3, z2, "White Concrete")
			inner(0, 4, z1, 0, 4, z2, "Red Concrete", "Blue Concrete")
		}
		hall(inner)
		const [nx, , nz] = bases.red.supplyNpc
		put(nx, 1, nz, nx, 1, nz, "Red Concrete", "Blue Concrete")
		runway(put, strip)
		const [jx, , jz] = bases.red.jetNpc
		put(jx - 1, 1, jz, jx + 1, 1, jz, "Yellow Concrete")
		// 兵舎
		inner(-23, 0, -48, -11, 0, -40, "Smooth Stone")
		walls(inner, -23, 1, -48, -11, 4, -40, "Green Concrete")
		inner(-23, 5, -48, -11, 5, -40, "Green Concrete")
		inner(-18, 1, -40, -16, 3, -40, "Air")
		inner(-21, 2, -40, -20, 3, -40, "Glass")
		inner(-14, 2, -40, -13, 3, -40, "Glass")
		inner(-17, 4, -44, -17, 4, -44, "Glow Lamp")
		motorPool(put, pool)
		if (team === "red") {
			return
		}
		// 守り側の兵舎の北には、迎撃用の陣地を置く。レーダーと土のう
		const radar = at(inner, 0, -36)
		radar(-23, 0, -34, -6, 0, -18, "Gray Concrete")
		radar(-18, 1, -30, -14, 2, -26, "White Concrete")
		radar(-16, 3, -28, -16, 7, -28, "Block of Iron")
		radar(-16, 8, -31, -16, 11, -25, "White Concrete")
		radar(-15, 9, -29, -15, 10, -27, "Block of Iron")
		for (const z of [-33, -23]) {
			sandbags(radar, -7, z, -7, z + 4)
		}
		radar(-22, 1, -21, -20, 2, -20, "Crate")
		radar(-11, 1, -33, -10, 1, -32, "Hollow Crate")
	}

	// 砲台の土台。aa と at は低い砲座、mg は、正面が大きく開いた屋根付きのトーチカにする。bottom はその下の地面
	const gunBase = ({ type, pos, face }, bottom) => {
		const [x, y, z] = pos
		const [fx, , fz] = face || [-1, 0, 0]
		// a は正面へ、b は横へのずれ
		const put = (a1, y1, b1, a2, y2, b2, block) => fill(x + fx * a1 + fz * b1, y + y1, z + fz * a1 + fx * b1, x + fx * a2 + fz * b2, y + y2, z + fz * a2 + fx * b2, block)
		if (type !== "mg") {
			// 砲座。左右を土のうで囲み、正面と後ろは開けておく
			fill(x - 2, bottom + 1, z - 2, x + 2, y, z + 2, "Gray Concrete")
			fill(x - 1, y, z - 1, x + 1, y, z + 1, "Rocky Dirt")
			for (const b of [-2, 2]) {
				put(-1, 1, b, 1, 1, b, SANDBAG)
			}
			return
		}
		fill(x - 2, bottom + 1, z - 2, x + 2, y, z + 2, "Stone Bricks")
		walls(put, -2, 1, -2, 2, 1, 2, "Gray Concrete")
		for (const a of [-2, 2]) {
			for (const b of [-2, 2]) {
				put(a, 2, b, a, 2, b, "Gray Concrete")
			}
		}
		put(-2, 3, -2, 2, 3, 2, "Gray Concrete")
		put(2, 1, -1, 2, 1, 1, "Air")
		put(-2, 1, -1, -2, 1, 1, "Air")
	}

	// 第1拠点 : 前哨基地。4段の丘。座標は旗を原点として書く
	const outpostHill = () => {
		const [cx, top, cz] = outpost.pos
		OUTPOST_RADII.forEach((r, i) => {
			for (const [w, d] of hillSpans(r)) {
				fill(cx - w, i + 1, cz - d, cx + w, i + 1, cz + d, i === top - 1 ? "Rocky Dirt" : i % 2 ? "Grass Block" : "Stone")
			}
		})
		// 2ブロックずつの段なので、上れるのは次の4か所だけ
		//   西の正面と東の裏手は戦車も通れる坂、北と南は歩兵の階段
		const lane = (x1, z1, x2, z2, h, block) => {
			fill(x1, 1, z1, x2, h, z2, block)
			fill(x1, h + 1, z1, x2, top + 3, z2, "Air")
		}
		lane(cx - 18, cz + 3, cx - 12, cz + 9, top, "Gravel")
		lane(cx + 12, cz - 13, cx + 16, cz - 6, top, "Gravel")
		for (let i = 0; i < top; i++) {
			lane(cx - 21 - i * 3, cz + 3, cx - 19 - i * 3, cz + 9, top - i, "Gravel")
			lane(cx + 17 + i * 3, cz - 13, cx + 19 + i * 3, cz - 6, top - i, "Gravel")
			lane(cx - 1, cz - 19 - i, cx + 2, cz - 19 - i, top - i, "Stone Bricks")
			lane(cx - 1, cz + 19 + i, cx + 2, cz + 19 + i, top - i, "Stone Bricks")
		}
		circle(fill, cx, cz, outpost.radius, top, "Andesite Bricks")
		outpost.guns.forEach((gun) => gunBase(gun, 0))
		const put = at(fill, cx, cz, top)
		sandbags(put, -13, 3, -13, 6)
		sandbags(put, -13, -6, -13, -3)
		sandbags(put, -4, -12, 0, -12)
		sandbags(put, 1, 12, 5, 12)
		sandbags(put, -7, -2, -7, 2)
		// 指揮所の跡。崩れた壁を残す
		put(3, 1, -8, 9, 3, -8, "Stone Bricks")
		put(9, 1, -8, 9, 3, -4, "Stone Bricks")
		put(5, 2, -8, 6, 3, -8, "Air")
		put(8, 3, -8, 9, 3, -7, "Air")
		put(4, 1, -6, 5, 2, -6, "Crate")
		put(-6, 1, 6, -5, 1, 7, "Crate")
		const [nx, ny, nz] = outpost.npc
		put(nx, ny, nz, nx, ny, nz, "White Concrete")
		// 丘の手前の塹壕。戦車も越えられる深さにする
		for (const [z1, z2] of [[-58, -42], [-32, -20], [20, 34], [42, 56]]) {
			fill(-119, 0, z1, -118, 0, z2, "Air")
			sandbags(fill, -117, z1 + 2, -117, z1 + 6)
		}
	}

	// 第2拠点 : 防衛要塞。壁に囲まれた高い台で、四方に門がある
	const fortress = () => {
		const [x1, z1, x2, z2] = [-6, 1, 22, 27]
		const [, y, cz] = fort.pos
		const cx = 8
		const dx = fort.pos[0] - cx // ここの x は、旗が x = 8 にあるものとして書く
		const put = at(fill, dx, 0)
		put(x1, low.y + 1, z1, x2, y - 1, z2, "Stone Bricks")
		put(x1, y, z1, x2, y, z2, "Smooth Stone")
		circle(put, cx, cz, fort.radius, y, "Stone Bricks")
		walls(put, x1, y + 1, z1, x2, y + 3, z2, "Stone Bricks")
		weatherAll(x1 + dx, low.y + 1, z1, x2 + dx, y + 3, z2, OLD_BRICKS, 26)
		// 銃眼
		for (let x = x1 + 6; x <= x2 - 6; x += 3) {
			put(x, y + 2, z1, x, y + 2, z1, "Air")
			put(x, y + 2, z2, x, y + 2, z2, "Air")
		}
		for (let z = z1 + 6; z <= z2 - 6; z += 3) {
			put(x1, y + 2, z, x1, y + 2, z, "Air")
			put(x2, y + 2, z, x2, y + 2, z, "Air")
		}
		// 門と、外の段。西の門は戦車も通れる
		put(x1 - 6, low.y + 1, 10, x1 - 1, low.y + 1, 18, "Gravel")
		put(x1 - 3, low.y + 2, 10, x1 - 1, y, 18, "Gravel")
		put(x1, y + 1, 10, x1, y + 3, 18, "Air")
		put(x2 + 1, low.y + 1, 11, x2 + 2, low.y + 1, 17, "Stone Bricks")
		put(x2 + 1, low.y + 2, 11, x2 + 1, y, 17, "Stone Bricks")
		put(x2, y + 1, 11, x2, y + 3, 17, "Air")
		for (const [edge, out] of [[z1, -1], [z2, 1]]) {
			put(6, low.y + 1, edge + out * 2, 10, low.y + 1, edge + out, "Stone Bricks")
			put(6, low.y + 2, edge + out, 10, y, edge + out, "Stone Bricks")
			put(6, y + 1, edge, 10, y + 3, edge, "Air")
		}
		// 四隅の塔。上に砲台があり、中から階段で上る
		for (const [tx, tz] of [[x1, z1], [x2 - 4, z1], [x1, z2 - 4], [x2 - 4, z2 - 4]]) {
			put(tx, y + 1, tz, tx + 4, y + 3, tz + 4, "Light Gray Concrete")
		}
		for (const [x, z] of [[x1, z1], [x1, z1 + 4], [x2, z1], [x2, z1 + 4]]) {
			put(x, y + 4, z, x, y + 4, z, SANDBAG)
		}
		fort.guns.forEach((gun) => gunBase(gun, y + (gun.type === "mg" ? 0 : 2)))
		for (const step of [-1, 0, 1]) {
			stairs(put, 1, y + 1, 3 + step, -1, 0, 3, "Stone Bricks")
			stairs(put, 1, y + 1, 25 + step, -1, 0, 3, "Stone Bricks")
			stairs(put, 15, y + 1, 3 + step, 1, 0, 3, "Stone Bricks")
			stairs(put, 20 + step, y + 1, 20, 0, 1, 3, "Stone Bricks")
		}
		// 中の遮蔽物
		sandbags(put, 2, 12, 2, 16, y + 1)
		sandbags(put, 14, 12, 14, 16, y + 1)
		sandbags(put, 5, 9, 8, 9, y + 1)
		sandbags(put, 8, 19, 11, 19, y + 1)
		put(-4, y + 1, 7, -3, y + 2, 7, "Crate")
		put(-4, y + 1, 20, -4, y + 1, 21, "Hollow Crate")
		put(19, y + 1, 8, 20, y + 2, 8, "Crate")
		put(14, y + 1, 25, 15, y + 1, 25, "Crate")
		fill(fort.pos[0] + fort.npc[0], y, cz + fort.npc[2], fort.pos[0] + fort.npc[0], y, cz + fort.npc[2], "White Concrete")
	}

	// 第3拠点 : 司令部。黒曜石を挟んだ厚い屋根があり、爆撃だけでは落とせない
	const headquarters = () => {
		const [x1, z1, x2, z2] = [50, -12, 74, 12]
		const [, y, cz] = bunker.pos
		const cx = 62
		const dx = bunker.pos[0] - cx // ここの x は、旗が x = 62 にあるものとして書く
		const put = at(fill, dx, 0)
		const roof = y + 8
		put(x1, high.y + 1, z1, x2, y, z2, "Smooth Stone")
		circle(put, cx, cz, bunker.radius, y, "Light Gray Concrete")
		walls(put, x1, y + 1, z1, x2, roof - 1, z2, "Gray Concrete")
		weatherAll(x1 + dx, high.y + 1, z1, x2 + dx, roof - 2, z2, ["Light Gray Concrete", "Smooth Andesite", "Smooth Stone"], 22)
		walls(put, x1, roof - 1, z1, x2, roof - 1, z2, "Blue Concrete")
		put(x1, roof, z1, x2, roof, z2, "Obsidian")
		put(x1, roof + 1, z1, x2, roof + 1, z2, "Gray Concrete")
		walls(put, x1, roof + 2, z1, x2, roof + 2, z2, SANDBAG)
		// 銃眼
		for (const x of [53, 65, 69]) {
			put(x, y + 2, z1, x + 1, y + 2, z1, "Air")
		}
		for (const x of [53, 57, 67]) {
			put(x, y + 2, z2, x + 1, y + 2, z2, "Air")
		}
		for (const z of [-9, -6, 5, 8]) {
			put(x1, y + 2, z, x1, y + 2, z + 1, "Air")
			put(x2, y + 2, z, x2, y + 2, z + 1, "Air")
		}
		// 四方の入口と、外の段
		for (const [x, out] of [[x1, -1], [x2, 1]]) {
			put(x, y + 1, -2, x, y + 3, 2, "Air")
			put(x + out, high.y + 1, -2, x + out * 2, high.y + 1, 2, "Stone Bricks")
			put(x + out, y, -2, x + out, y, 2, "Stone Bricks")
		}
		for (const [z, out, x] of [[z1, -1, 56], [z2, 1, 61]]) {
			put(x, y + 1, z, x + 3, y + 3, z, "Air")
			put(x, high.y + 1, z + out, x + 3, high.y + 1, z + out * 2, "Stone Bricks")
			put(x, y, z + out, x + 3, y, z + out, "Stone Bricks")
		}
		// 柱・仕切り・荷物
		for (const x of [57, 67]) {
			for (const z of [-6, 6]) {
				put(x, y + 1, z, x, roof - 1, z, "Block of Iron")
				put(x, roof - 1, z + Math.sign(z), x, roof - 1, z + Math.sign(z), "Glow Lamp")
			}
		}
		for (const z of [-11, 8]) {
			put(54, y + 1, z, 54, y + 3, z + 3, "Stone Bricks")
			put(70, y + 1, z, 70, y + 3, z + 3, "Stone Bricks")
		}
		sandbags(put, 55, -2, 55, 2, y + 1)
		sandbags(put, 69, -2, 69, 2, y + 1)
		sandbags(put, 60, -7, 64, -7, y + 1)
		sandbags(put, 60, 7, 64, 7, y + 1)
		put(52, y + 1, -10, 53, y + 2, -10, "Crate")
		put(52, y + 1, 10, 52, y + 1, 11, "Hollow Crate")
		put(66, y + 1, 10, 67, y + 1, 10, "Crate")
		put(65, y + 1, -10, 66, y + 1, -9, "Blue Concrete")
		fill(bunker.pos[0] + bunker.npc[0], y, cz + bunker.npc[2], bunker.pos[0] + bunker.npc[0], y, cz + bunker.npc[2], "White Concrete")
		// 屋上へ上がる、北の外階段
		for (const z of [z1 - 2, z1 - 1]) {
			stairs(put, 64, high.y + 1, z, 1, 0, 11, "Stone Bricks")
		}
		put(73, roof + 2, z1, 74, roof + 2, z1, "Air")
		bunker.guns.forEach((gun) => gunBase(gun, gun.pos[1] > roof ? roof + 1 : high.y))
		// 屋上の通信塔
		put(53, roof + 2, 8, 53, roof + 11, 8, "Block of Iron")
		put(52, roof + 6, 8, 54, roof + 6, 8, "White Concrete")
		put(53, roof + 12, 8, 53, roof + 13, 8, "Red Concrete")
		// 前庭と裏庭の土のう
		for (const [x, z] of [[47, -6], [47, 4], [78, -7], [78, 3]]) {
			sandbags(put, x, z, x, z + 3, high.y + 1)
		}
	}

	// 前線の車両エリア。東側に、燃料と弾薬の置き場がある
	const frontYards = () => {
		for (const { yard } of points.filter((f) => f.yard)) {
			const { x1, x2, z1, z2, y, npc } = yard
			fill(x1, y, z1, x2, y, z2, "Gray Concrete")
			for (const x of [x1, x2]) {
				fill(x, y, z1, x, y, z2, "Yellow Concrete")
			}
			fill(npc[0] - 1, y, npc[2] - 1, npc[0] + 1, y, npc[2] + 1, "Smooth Stone")
			fill(x2 + 2, y + 1, z1 + 3, x2 + 3, y + 2, z1 + 4, "Orange Concrete")
			fill(x2 + 2, y + 1, z1 + 6, x2 + 3, y + 1, z1 + 9, "Crate")
			sandbags(fill, x2 + 2, z2 - 6, x2 + 2, z2 - 2, y + 1)
		}
		// 第1拠点の守り側が出てくる宿営地
		fill(-23, 0, -37, -12, 0, -26, "Rocky Dirt")
		sandbags(fill, -25, -35, -25, -28)
		fill(-13, 1, -38, -10, 2, -38, "Crate")
		for (const z of [-46, -24]) {
			fill(-22, 1, z, -13, 2, z, "Green Wool")
			fill(-22, 3, z, -13, 3, z + 3, "Green Wool")
			fill(-22, 1, z + 3, -22, 2, z + 3, "Barkless Pine Log")
			fill(-13, 1, z + 3, -13, 2, z + 3, "Barkless Pine Log")
		}
	}

	// 広い平地に置く物を、道や陣地と重ならない所へ散らす。[種類, 数, 大きさ, 置く物を作る関数]
	const dress = ({ x1, x2, y, items: counts }) => {
		const used = HQ_CRAGS.map((crag) => crag.slice())
		const area = { mounds: [], sandbags: [], rocks: [], trucks: [], wrecks: [], deadTrees: [], pines: [], trees: [], containers: [], houses: [] }
		const kinds = [
			["houses", 6, (x, z) => [x - 5, z - 5, x + 5, z + 4, between(1, 2), pick2(["Bricks", "White Concrete", "Brown Concrete"], random), random() < 0.6]],
			["mounds", 11, (x, z) => [x, z, between(8, 10), between(2, 3)]],
			["containers", 5, (x, z) => [x - 4, z - 1, pick2(["Green Concrete", "Gray Concrete", "Blue Concrete"], random), random() < 0.4 ? "Orange Concrete" : ""]],
			["wrecks", 5, (x, z) => [x - 3, z - 2]],
			["trucks", 4, (x, z) => [x - 3, z - 1]],
			["pines", 3, (x, z) => [x, z, between(8, 10)]],
			["trees", 3, (x, z) => [x, z]],
			["deadTrees", 2, (x, z) => [x, z, between(4, 6)]],
			["sandbags", 3, (x, z) => [x - 2, z]],
			["rocks", 2, (x, z) => [x - 1, z - 1]],
		]
		const low = ["mounds", "sandbags", "rocks", "trucks", "wrecks"] // 飛び立つ機体の通り道にも置ける物
		for (const [kind, r, make] of kinds) {
			for (let n = 0, made = 0; n < 500 && made < (counts[kind] || 0); n++) {
				const [x, z] = [between(x1 + r, x2 - r), between(r - edge, edge - r)]
				const inAirway = Math.abs(x) > 110 && z + r > 24 && z - r < 46 && !low.includes(kind)
				if (!inAirway && isOpenGround(x, z, r) && !used.some(([ux, uz, ur]) => Math.max(Math.abs(x - ux), Math.abs(z - uz)) < r + ur + 2)) {
					made++
					used.push([x, z, r])
					area[kind].push(make(x, z))
				}
			}
		}
		scatter(at(fill, 0, 0, y), area)
	}

	ground()
	scars()
	mountains()
	cliffs()
	routes()
	river()
	frontLine()
	rearArea()
	camp("red")
	camp("blue")
	outpostHill()
	fortress()
	headquarters()
	defenses()
	frontYards()
	HQ_AREAS.forEach((area) => dress({ ...area, y: groundAt(area.x1) }))
	points.forEach(flagStand)
	return jobs
}
// 決まった順番で 0 以上 1 未満の数を返す関数を作る
const createRandom = (seed) => {
	let value = seed
	return () => {
		value = (value * 16807) % 2147483647
		return value / 2147483647
	}
}
const pick2 = (list, random) => list[Math.floor(random() * list.length)]
const ROCKS = ["Stone", "Stone", "Andesite", "Messy Stone", "Mossy Messy Stone"]
const MUD = ["Dirt", "Rocky Dirt", "Messy Dirt", "Gravel"] // 前線の荒れた地面
const DRY = ["Rocky Dirt", "Gravel", "Dirt"]
const OLD_BRICKS = ["Cracked Stone Bricks", "Mossy Stone Bricks", "Messy Stone"]
// 崖のうち、道が通っていて岩を置かない z の範囲。1段目と2段目
const CLIFF_PATHS = [
	[[-84, -76], [-44, -40], [10, 18], [29, 33], [40, 45]],
	[[-44, -40], [-24, -16], [-4, 4], [40, 45], [76, 84]],
]
// 砲弾の穴や木などを置かない範囲 [x1, z1, x2, z2]。基地と出口、道、前線、拠点、車両エリア、崖のふち、復活地点、奥の施設
const HQ_KEEP = [
	[-240, -125, -212, 125], [-214, -38, -180, 6], [-214, 26, -170, 42], [-214, -6, -102, 6], [-130, 0, -120, 18], [-130, 6, 14, 18],
	[-189, -84, -170, -68], [-163, -104, -143, 104], [-154, -125, -114, 125], [-120, -48, -42, 8], [-58, -48, -8, 6], [-14, -125, 22, 125],
	[16, -12, 64, 44], [14, -26, 126, -14], [58, -18, 92, 12], [86, -125, 138, 125], [124, -40, 184, 40],
	[174, -90, 210, 12], [174, 56, 210, 64], [180, -38, 214, 6], [186, 26, 214, 42], [210, -125, 240, 125],
]
const OUTPOST_RADII = [24, 24, 21, 21, 18, 18]
// 登れない岩山 [x, z, 半径]。見通しをさえぎり、攻め側の道を分ける
const HQ_CRAGS = [
	[-196, -46, 9], [-184, 60, 10], [-172, -100, 8], [-177, -36, 6], [-172, 17, 6], [-104, 74, 10], [-98, -76, 10],
	[-62, 48, 9], [-40, -76, 9], [-34, 66, 10], [44, -52, 9], [36, 66, 9], [74, 38, 8], [70, -78, 9], [150, 62, 8],
]
// 要塞の平地 x1 から x2 に散らす物の数。mounds は戦車が車体を隠せる丘、wrecks は戦車の残骸
const HQ_AREAS = [
	{ x1: -208, x2: -6, items: { houses: 9, mounds: 12, containers: 4, wrecks: 7, trucks: 5, pines: 30, trees: 16, deadTrees: 20, sandbags: 26, rocks: 22 } },
	{ x1: 18, x2: 106, items: { houses: 5, mounds: 6, containers: 6, wrecks: 4, trucks: 4, pines: 16, trees: 12, deadTrees: 6, sandbags: 16, rocks: 14 } },
	{ x1: 138, x2: 208, items: { houses: 1, mounds: 3, containers: 7, wrecks: 1, trucks: 4, pines: 12, trees: 10, sandbags: 14, rocks: 8 } },
]

// ============================================================================
// 13. 建築（数tickに分けて進める）
// ============================================================================
const CHUNK = 32
const builder = {
	running: false,
	target: null, // 建てている戦場
	jobs: [],
	next: 0,
	pieces: [], // いまの作業を、1回の命令で置ける大きさに切り分けた残り
	rectBlocks: 0,
	rectsPerTick: 0,
	failures: 0,
	by: null, // 建築を始めた管理者。遠い場所を読み込ませるため、作業場所の上空へ連れていく
	plan: null, // 確認待ちの建築 { target, word, origin, until }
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
const groupJobs = (plan, [ox, oy, oz]) => {
	const groups = new Map()
	for (const [x1, y1, z1, x2, y2, z2, block] of plan) {
		const lo = [ox + x1, oy + y1, oz + z1]
		const hi = [ox + x2, oy + y2, oz + z2]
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
// 建てる場所。here なら足元の地面、そうでなければ前に建てた場所。初めてなら設定の場所（要塞は、戦場からのずれ）
const buildPlace = (target, id, word) => {
	const { origin, offset } = target.map
	return word === "here" ? groundUnder(id) : target.place || (offset ? FIELDS.war.origin.map((v, i) => v + offset[i]) : origin)
}
// その場所に建てると重なってしまう、もう一方の戦場
const overlappedField = (target, origin) =>
	Object.values(FIELDS).find((other) => other !== target && other.ready &&
		Math.abs(origin[0] - other.origin[0]) <= target.map.halfX + other.map.halfX + 10 &&
		Math.abs(origin[2] - other.origin[2]) <= target.map.halfZ + other.map.halfZ + 10)
// 前に建てた場所に、見えない壁だけが残らないようにする
const oldWallJobs = ({ map, place }) => {
	const { halfX, halfZ } = map
	const top = CFG.wallHeight
	return groupJobs([
		[-halfX, 7, -halfZ, -halfX, top, halfZ, "Air"], [halfX, 7, -halfZ, halfX, top, halfZ, "Air"],
		[-halfX, 7, -halfZ, halfX, top, -halfZ, "Air"], [-halfX, 7, halfZ, halfX, top, halfZ, "Air"],
	], place).flat()
}
// !buildwar と !buildhq。どちらも、同じ命令を2回入力すると始まる
const requestBuild = (target) => (id, now, typed) => {
	const word = typed.toLowerCase() === "here" ? "here" : ""
	const command = target.command + (word ? " " + word : "")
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
	if (target !== FIELDS.war && !isReady()) {
		say(id, `先に !buildwar${FIELDS.war.place ? "" : " here"} で、ロビーのある戦場を建築してください`, "#ffcf6b")
		return
	}
	const { plan } = builder
	if (!plan || plan.target !== target || plan.word !== word || now > plan.until) {
		const origin = buildPlace(target, id, word)
		const { halfX, halfZ, clearHeight, digDepth, lobby } = target.map
		const other = overlappedField(target, origin)
		builder.plan = null
		if (other) {
			say(id, `${other.name}（x ${other.origin[0]}, z ${other.origin[2]} が中心）と重なるため、ここには建てられません。もっと離れた場所を使ってください`, "#ff8f8f")
			return
		}
		builder.plan = { target, word, origin, until: now + 30000 }
		const range = (i, below, above) => `${origin[i] - below} から ${origin[i] + above}`
		say(id, `${target.name}を建てます。x ${range(0, halfX, halfX)}、z ${range(2, halfZ, halfZ)}、高さ ${range(1, digDepth, clearHeight)}${lobby ? " と、上空のロビー" : ""}を作り替えます。この中の今のブロックは消えます`, "#ffcf6b")
		say(id, `よければ30秒以内に、もう一度 ${command} と入力してください`, "#ffcf6b")
		if (!word && !target.place && !target.map.offset) {
			const [x, y, z] = groundUnder(id)
			say(id, `あなたの足元の地面は x ${x}, y ${y}, z ${z} です。ここを戦場の中心と地面の高さにするなら !buildwar here を使ってください`)
		}
		return
	}
	forgetDamage(target)
	const oldWalls = target.place && target.walled && target.place.some((v, i) => v !== plan.origin[i]) ? oldWallJobs(target) : []
	target.walled = false
	setOrigin(target, plan.origin)
	Object.assign(builder, { running: true, target, by: id, jobs: [...oldWalls, ...groupJobs(target.createPlan(), target.origin).flat()], next: 0, pieces: [], rectBlocks: CFG.build.rectBlocks, rectsPerTick: CFG.build.rectsPerTick, failures: 0, waitTicks: 0, saidPercent: 0, plan: null })
	saveBuiltPlace(target, 0)
	removeNpcs()
	repaintFlags()
	callVehicle("dismissJet", id)
	hoverBuilder(id)
	announce(`${target.name}の建築を始めます`, "#ffd27a", "trumpetNote1")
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
		sayAll(`${builder.target.name}を建築中 ${percent}%`, "#d8e4ee")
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
		const { origin, map } = builder.target
		api.setPosition(builder.by, x, clamp(job.from[1] + 20, origin[1] + map.clearHeight + 2, origin[1] + (map.lobby ? map.lobby.y - 3 : map.clearHeight + 8)), z)
		api.setVelocity(builder.by, 0, 0, 0)
	}
	if (builder.waitTicks === 400 && builder.by) {
		say(builder.by, "この場所の読み込みを待っています。続くときは World Code を保存し直してから、もう一度 " + builder.target.command + " を試してください", "#ffcf6b")
	}
}
// 建てた場所の記録（版,x,y,z,見えない壁があるか）。版 0 は建築の途中
const saveBuiltPlace = (target, version) => {
	target.ready = version === target.version
	target.place = target.origin
	safe(() => api.setLobbyDbValue(target.dbBuilt, [version, ...target.origin, target.walled ? 1 : 0].join(",")))
}
const loadBuiltPlace = (target) => {
	const saved = String(safe(() => api.getLobbyDbValue(target.dbBuilt), null)).split(",").map(Number)
	const origin = saved.slice(1, 4)
	if (origin.length === 3 && origin.every(Number.isInteger)) {
		setOrigin(target, origin)
		target.place = target.origin
		target.ready = saved[0] === target.version
		target.walled = saved[4] === 1
	}
}
const finishBuild = () => {
	const { target } = builder
	if (builder.by && api.playerIsInGame(builder.by)) {
		safe(() => api.setClientOptionToDefault(builder.by, "gravityMultiplier"))
	}
	Object.assign(builder, { running: false, target: null, jobs: [], next: 0 })
	target.walled = true
	saveBuiltPlace(target, target.version)
	showVotes()
	announce(target === FIELDS.war ? "戦場が完成しました。ロビーへ移動します" : "要塞が完成しました。モード投票で「攻防戦」を選べます", "#ffd27a", "levelup")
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
const LANG_HINT = "Language: type !lang to switch to English / 言語は !lang か Bキーのショップで切り替えられます"
// 言語を選び直す。いま出ている文字も、その場で全部書き直す
const chooseLanguage = (id, lang) => {
	const profile = profileOf(id)
	profile.lang = lang
	profile.dirty = true
	profile.shown = {}
	saveProfile(id)
	const { respawnButtonText, cantChangeError, lobbyLeaderboardInfo } = PLAYER_OPTIONS
	api.setClientOptions(id, localize(id, { respawnButtonText, cantChangeError, lobbyLeaderboardInfo }))
	showShopTexts(id)
	showVotes([id])
	markShopChoice(id, SHOP_LANG, LANGS, lang)
	markShopChoice(id, SHOP_CLASS, CLASSES, profile.classId)
	markShopChoice(id, SHOP_SPAWN, SPAWN_CHOICES, profile.spawn)
	markShopChoice(id, SHOP_VOTE, MODES, votes.get(id) || null, "投票")
	showLabelsTo(id)
	callVehicle("refreshRideTexts", id)
	renameSkillItem(id)
	updateScreen(id, api.now())
	say(id, "表示を日本語にしました", "#8fe388")
}

const setUpPlayer = (id, now) => {
	const profile = loadProfile(id)
	api.setClientOptions(id, localize(id, PLAYER_OPTIONS))
	if (langOf(id) !== CFG.language) {
		showShopTexts(id)
		showVotes([id])
		showLabelsTo(id)
	}
	markShopChoice(id, SHOP_LANG, LANGS, langOf(id))
	if (!profile.lang) {
		say(id, LANG_HINT, "#8fd3ff")
	}
	resetSpectatorView(id) // 観戦中に World Code が保存し直されたときの後始末
	markShopChoice(id, SHOP_CLASS, CLASSES, profile.classId)
	markShopChoice(id, SHOP_SPAWN, SPAWN_CHOICES, profile.spawn)
	showTitleShop(id)
	if (!isReady()) {
		return
	}
	if (playing()) {
		joinLate(id, now)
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
	for (const target of Object.values(FIELDS)) {
		loadBuiltPlace(target)
		loadDamage(target)
		addWalls(target)
	}
	showVotes()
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
	if (isReady()) {
		safe(() => updateNpcs(now))
		safe(() => tickCars(now))
		field.flags.forEach((flag) => safe(() => paintFlag(flag)))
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
	for (const [id, state] of spectators) {
		if (!state.ready) {
			safe(() => updateSpectator(id))
		}
	}
	for (const [id, profile] of profiles) {
		if (profile.shieldUntil > 0 && now >= profile.shieldUntil) {
			safe(() => endShield(id))
		}
	}
	if (playing()) {
		holdAllInside(now)
	}
	if (now - advancedAt >= 100) {
		const sec = Math.min(0.25, (now - advancedAt) / 1000)
		advancedAt = now
		if (playing() && mode.advance) {
			safe(() => mode.advance(sec))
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
			say(id, "!class 突撃兵 のように、名前か番号でも選べます（1 突撃兵 2 工兵 3 狙撃兵 4 衛生兵 5 機関銃兵 6 突入兵 7 偵察兵 8 対戦車兵）")
		}
	},
	"!spawn": (id, now, word) => {
		const key = findKey(SPAWN_CHOICES, word)
		if (key) {
			chooseSpawn(id, key)
		} else {
			api.openShop(id, false, SHOP_SPAWN)
			say(id, "!spawn auto / base でも選べます")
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
	"!car": (id) => launch(id, "car"),
	"!lang": (id, now, word) => {
		const keys = Object.keys(LANGS)
		// 言葉が無ければ、次の言語へ切り替える
		const key = word ? keys.find((lang) => lang === word.toLowerCase() || LANGS[lang].name.toLowerCase() === word.toLowerCase()) : keys[(keys.indexOf(langOf(id)) + 1) % keys.length]
		if (key) {
			chooseLanguage(id, key)
		} else {
			say(id, "!lang ja 日本語   !lang en English")
		}
	},
	"!warhelp": (id) => {
		say(id, "!chat 全体チャットとチームチャットの切替。チャット欄のボタンでも選べます")
		say(id, "Bキーのショップ、またはロビーのNPCで、兵科・モード投票・称号・出撃地点・兵器を選べます")
		say(id, "!lang 日本語と英語の切替。Bキーのショップでも選べます")
		say(id, "!class 兵科   !vote モード投票   !title 称号   !spawn 出撃地点")
		say(id, "自陣で B キーか「戦闘機・戦車に乗る」NPC から出撃   チャットなら !jet stealth / !jet attacker / !jet transport / !tank / !tank light / !car   降りるときは F キーか !eject")
		say(id, "飛行機: 見ている方向へ自動で飛ぶ  W 全速  S 減速・停止  A/D 横移動  スペース 上昇  Shift 下降・着陸   戦車: W/A/S/D で見ている方向を基準に走る   飛行機の武器: 左クリック 爆弾  右クリック ミサイル  G 機銃   戦車の武器: 左クリック 主砲  右クリック 機銃  R フレア  V 視点  H 操作ガイドの表示")
		say(id, "旗のそばに立つと拠点を占領できます。戦車に乗ったままでも占領できます")
		say(id, "攻防戦では、守り側だけが固定砲台（対空砲・対戦車砲・重機関銃）を使えます。右クリックで乗り、クリックで撃ち、F キーで離れます。壊された砲台は直りません")
		say(id, "試合中はブロックを置いたり掘ったりできます。自陣か占領した拠点の補給NPCで、コインと交換に物資を買えます")
		if (isAdmin(id)) {
			say(id, "管理者: !buildwar here 足元に戦場を建築   !buildhq 攻防戦の要塞を建築   !warstart すぐ開始   !warend 試合を終える")
		}
	},
	"!buildwar": requestBuild(FIELDS.war),
	"!buildhq": requestBuild(FIELDS.hq),
	"!warstart": adminOnly((id, now) => {
		if (!isReady() || match.phase !== "lobby") {
			say(id, isReady() ? "もう試合中です" : `先に !buildwar${FIELDS.war.place ? "" : " here"} で戦場を建築してください`, "#ffcf6b")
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
	spectators.delete(playerId)
	carRiders.delete(playerId)
	Object.values(desks).forEach((desk) => desk.lost(playerId, false))
	if (votes.delete(playerId)) {
		showVotes()
	}
	delete teamOf[playerId]
	labels.delete(playerId)
}

onClose = () => {
	saveAll()
	clearCars()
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
	[SHOP_LANG]: [LANGS, chooseLanguage],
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
	if (!isReady()) {
		return
	}
	return safe(() => {
		if (!playing() || !teamOf[playerId]) {
			return lobbySpawn()
		}
		noteDeath(playerId)
		if (spectators.has(playerId) || (mode.canRespawn && !mode.canRespawn(playerId))) {
			return startSpectating(playerId)
		}
		waitingDeploy.add(playerId)
		return spawnFor(playerId)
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
			globalThis.leaveWarCar(killedPlayer)
			callVehicle("leaveVehicle", killedPlayer) // 預けていた持ち物が戻ってから消す
			disarm(killedPlayer) // 買った物資は預かり、復活したときに返す
			noteDeath(killedPlayer)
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
	safe(() => forgetCar(eId, true))
	const npc = npcs.find((n) => n.id === eId)
	if (npc) {
		npc.id = null
	}
}

// ============================================================================
// 17. 訳
// ============================================================================
// 日本語の文章 -> 訳。{0} は何にでも、{0#} は数にだけ当てはまり、訳の {0} の所に入る（中の言葉も訳される）。
// 上の日本語の文章を直したときは、ここの見出しも同じ文に直す。見出しが無い文章は、日本語のまま出る
const TEXTS = {
	en: {
		// --- 言語とチーム ---
		"表示を日本語にしました": "Language set to English",
		"!lang 日本語と英語の切替。Bキーのショップでも選べます": "!lang switches between Japanese and English. You can also pick it in the shop (B key)",
		"Language / 言語": "Language",
		"Choose your language. 表示する言語を選びます": "Choose your language",
		"画面とチャットの案内を日本語で表示します": "Show menus and messages in Japanese",
		"赤チーム": "Red Team", "青チーム": "Blue Team", "赤": "Red", "青": "Blue", "中立": "Neutral", "対": "vs",
		"攻め側": "Attackers", "守り側": "Defenders", "赤チーム  {0}": "Red Team  {0}", "青チーム  {0}": "Blue Team  {0}",
		"攻め側（赤チーム）": "Attackers (Red Team)", "守り側（青チーム）": "Defenders (Blue Team)",
		"[{0}] {1}": "[{0}] {1}", "[{0}]": "[{0}]",
		"{0}・{1}": "{0}, {1}",

		// --- 戦場と拠点 ---
		"市街地廃墟": "Ruined City", "中央司令基地": "Central Command", "丘陵通信基地": "Hilltop Radio Base",
		"前哨基地": "Outpost", "防衛要塞": "Fortress", "司令部": "Headquarters", "戦場": "battlefield", "要塞": "fortress",
		"第1拠点": "Point 1", "第2拠点": "Point 2", "第3拠点「司令部」": "Point 3 (HQ)",
		"拠点{0}": "Point {0}",
		"拠点{0} 確保済み": "Point {0}: Held", "拠点{0} 交戦中": "Point {0}: Contested", "拠点{0} 占領中": "Point {0}: Capturing", "拠点{0} 敵が占領中": "Point {0}: Enemy capturing",
		"[{0}:{1}]": "[{0}:{1}]", "[{0}:{1}] [{2}:{3}] [{4}:{5}]": "[{0}:{1}] [{2}:{3}] [{4}:{5}]",
		"{0}。占領していない間は基地になる": "{0}. You spawn at base while your team does not hold it",

		// --- 兵科 ---
		"兵科": "Class", "突撃兵": "Assault", "工兵": "Engineer", "狙撃兵": "Sniper", "衛生兵": "Medic", "機関銃兵": "Machine Gunner", "突入兵": "Breacher", "偵察兵": "Scout", "対戦車兵": "Anti-Tank",
		"GPMG、弾薬160、食料3、スコップ、鉄防具。弾幕を張って敵を足止めする": "GPMG, 160 ammo, 3 food, spade, iron armor. Pins enemies down with heavy fire",
		"Striker-12、手りゅう弾3、発煙弾2、食料4、スコップ、鉄防具。拠点の中や塹壕での近距離戦が得意": "Striker-12, 3 grenades, 2 smoke grenades, 4 food, spade, iron armor. Strong up close inside points and trenches",
		"Mini Izu、移動速度ポーション2、発煙弾3、食料4、スコップ、軽装防具。すばやく回り込んで拠点を取る": "Mini Izu, 2 speed potions, 3 smoke grenades, 4 food, spade, light armor. Flanks fast to capture points",
		"Block-19、RPG 8発、食料3、スコップ、鉄防具。戦車と航空機をねらう。歩兵との撃ち合いは苦手": "Block-19, 8 RPGs, 3 food, spade, iron armor. Hunts tanks and aircraft but weak against infantry",
		"AK-47、手りゅう弾2、食料4、スコップ、鉄防具。前線と拠点占領の主力": "AK-47, 2 grenades, 4 food, spade, iron armor. The main force for the front line and capturing points",
		"MP40、RPG 4発、石ブロック32、スコップとつるはし、鉄防具。兵器の撃破と陣地づくり担当": "MP40, 4 RPG rockets, 32 stone, spade and pickaxe, iron armor. Destroys vehicles and builds defenses",
		"AWP、M1911、食料3、スコップ、軽装防具。高台や遠くからの援護射撃担当": "AWP, M1911, 3 food, spade, light armor. Covers the team from high ground and long range",
		"TAR-21、味方回復キット、食料12、スコップ、鉄防具。前線の味方を回復して拠点を守る": "TAR-21, team heal kit, 12 food, spade, iron armor. Heals teammates and holds points",
		"味方回復キット": "Team Heal Kit",
		"右クリックで周囲{0#}ブロックの味方を{1#}回復（再使用まで{2#}秒）": "Right-click to heal teammates within {0} blocks by {1} ({2}s cooldown)",
		"兵科を{0}にしました。試合が始まると装備が配られます": "Class set to {0}. You get the kit when the match starts",
		"{0}の装備に着替えました": "Switched to the {0} kit",
		"兵科を{0}にしました。次の復活から装備が変わります": "Class set to {0}. Your kit changes on your next respawn",
		"出撃地点を「{0}」にしました。次の復活から使います": "Spawn point set to {0}. It is used from your next respawn",
		"回復キットは準備中です。残り{0#}秒": "Heal kit is recharging. {0}s left",
		"{0} が{1#}回復してくれました": "{0} healed you for {1}",
		"回復キット準備中": "Heal kit recharging",
		"味方{0#}人を回復しました": "Healed {0} teammate(s)",
		"回復キットを使いました": "Used the heal kit",
		"出撃シールド": "Spawn Shield",

		// --- 物資 ---
		"物資": "Supplies", "{0} {1#}個": "{0} x{1}", "{0#}コイン": "{0} coins",
		"土": "Dirt", "安い埋め戻し用。爆発には弱い": "Cheap filler. Weak against explosions",
		"木の板": "Wood Planks", "すばやく置ける足場や目隠しに。爆発には弱い": "Quick footing or cover. Weak against explosions",
		"土のう（砂岩）": "Sandbags (Sandstone)", "壁や塹壕のふちに。爆発に少し強いが、戦車には踏みつぶされる": "For walls and trench edges. Slightly blast resistant, but tanks crush it",
		"石レンガ": "Stone Bricks", "丈夫な壁に。爆発に少し強く、戦車も止められる": "For strong walls. Slightly blast resistant and stops tanks",
		"コンクリート": "Concrete", "防空壕の壁や床に。爆発に少し強い": "For bunker walls and floors. Slightly blast resistant",
		"鉄ブロック": "Iron Block", "防空壕の屋根に。爆弾や砲弾1発につき1枚ずつしか壊れない": "For bunker roofs. Each bomb or shell only breaks one layer",
		"黒曜石": "Obsidian", "どの爆発でも壊れない。掘るにはダイヤのつるはしが向く": "No explosion can break it. Use a diamond pickaxe to dig it",
		"ガラス": "Glass", "のぞき窓に。爆発には弱い": "For lookout windows. Weak against explosions",
		"はしご": "Ladder", "塹壕や見張り台の上り下りに": "For climbing trenches and watchtowers",
		"落とし戸": "Trapdoor", "防空壕の入口に": "For bunker entrances",
		"鉄のつるはし": "Iron Pickaxe", "石やコンクリートを早く掘れる": "Digs stone and concrete faster",
		"ダイヤのつるはし": "Diamond Pickaxe", "硬いブロックもすばやく掘れる": "Digs even hard blocks quickly",
		"ダイヤのスコップ": "Diamond Spade", "塹壕をすばやく掘れる": "Digs trenches quickly",
		"弾薬": "Ammo", "どの銃にも使える": "Works with every gun",
		"手りゅう弾": "Grenade", "投げると爆発する": "Explodes when thrown",
		"発煙弾": "Smoke Grenade", "煙で敵の視界をさえぎる": "Blocks the enemy's view with smoke",
		"戦車・航空機・陣地への攻撃に": "For attacking tanks, aircraft and defenses",
		"回復ポーション": "Healing Potion", "飲むとすぐに体力が回復する": "Restores health right away",
		"ステーキ": "Steak", "体力を回復する食料": "Food that restores health",
		"物資は、試合中に補給NPCのそばで買えます": "You can buy supplies near a supply NPC during a match",
		"乗り物から降りてから買ってください": "Leave your vehicle before buying",
		"物資は、自陣か、占領した拠点にいる補給NPCのそばで買えます": "Buy supplies near the supply NPC at your base or at a point your team holds",
		"コインが足りません。{0}は{1#}コインです（いま {2#}コイン）": "Not enough coins. {0} costs {1} coins (you have {2})",
		"持ち物がいっぱいです": "Your inventory is full",
		"{0}を{1#}個買いました（{2#}コイン、残り {3#}コイン）": "Bought {0} x{1} for {2} coins ({3} left)",

		// --- 称号 ---
		"称号": "Title", "新兵": "Rookie", "歩兵": "Soldier", "古参兵": "Veteran", "エース": "Ace", "突破隊員": "Raider", "前線司令官": "Front Commander",
		"歴戦の勝者": "Seasoned Winner", "英雄": "Hero", "戦車狩り": "Tank Hunter", "兵器破壊王": "Vehicle Destroyer", "傭兵": "Mercenary", "幽霊部隊": "Ghost Squad", "伝説の兵士": "Legendary Soldier",
		"解放済み。名札とランキングに表示されます": "Unlocked. Shown on your name tag and the leaderboard",
		"{0#}コインで解放（いま {1#}コイン）": "Unlock for {0} coins (you have {1})",
		"通算{0#}キルで解放（いま {1#}）": "Unlock with {0} total kills (now {1})",
		"通算{0#}拠点占領で解放（いま {1#}）": "Unlock with {0} total captures (now {1})",
		"通算{0#}勝利で解放（いま {1#}）": "Unlock with {0} total wins (now {1})",
		"通算{0#}兵器撃破で解放（いま {1#}）": "Unlock by destroying {0} vehicles (now {1})",
		"称号「{0}」は、まだ使えません。{1}": "The title {0} is locked. {1}",
		"{0#}コインで称号「{1}」を解放しました": "Unlocked the title {1} for {0} coins",
		"称号を「{0}」にしました": "Title set to {0}",
		"使用中": "In use", "名乗る": "Use", "未解放": "Locked", "選択中": "Selected", "選ぶ": "Select", "投票": "Vote", "出撃": "Deploy", "使用不可": "Unavailable",

		// --- 出撃する兵器 ---
		"ステルス戦闘機": "Stealth Fighter", "対地攻撃機": "Attack Jet", "輸送機": "Transport Plane", "主力戦車": "Main Battle Tank", "軽戦車": "Light Tank", "車": "Car", "戦車": "Tank", "戦闘機": "Fighter Jet",
		"速い万能機。機銃・ミサイル・TNT爆弾40発": "Fast all-rounder with a gun, missiles and 40 TNT bombs.",
		"遅いが頑丈。ガトリング砲・対戦車ミサイル・クラスター爆弾": "Slow but tough. Gatling gun, anti-tank missiles and cluster bombs.",
		"6人乗り。仲間を運び、空からグライダーで降下させる": "Seats 6. Carries teammates and drops them by glider.",
		"2人乗り。頑丈で、120mm主砲と重機関銃を持つ": "Seats 2. Tough, with a 120mm cannon and a heavy machine gun.",
		"1人乗り。速くて装填も早いが、装甲は薄い": "Seats 1. Fast with quick reloads, but thin armor.",
		"速い移動用。武器は無い。壊れてもすぐ復活する": "Fast transport with no weapons. Comes back quickly when destroyed.",
		"{0}が復活しました。自陣のどこからでも無料で出撃できます": "{0} is ready again. Deploy for free from anywhere in your base",
		"{0}は試合中だけ出撃できます": "{0} can only be deployed during a match",
		"観戦中は出撃できません": "You cannot deploy while spectating",
		"{0}は、{1}の{2}では使えません。使えるのは、{3}です": "{0} is not available to {2} in {1}. Available: {3}",
		"{0}は復活待ちです。残り{1#}秒": "{0} is not ready yet. {1}s left",
		"{0}は復活待ちです。残り{1#}秒。ショップの「兵器出撃」でコインを払えば、すぐ出撃できます": "{0} is not ready yet. {1}s left. Pay coins under Vehicles in the shop to deploy now",
		"{0}は1チーム同時に{1#}{2}までです": "{0}: only {1} per team at a time",
		"ここからは{0}を出せません。自陣の基地に戻って選んでください": "You cannot deploy this here: {0}. Go back to your base first",
		"{0}を失いました。次はすぐ出撃できます。あと{1#}{2}失うと、{3#}秒の復活待ちになります": "{0} lost. You can deploy the next one right away. Lose {1} more and you must wait {3}s",
		"{0}を失いました。{1#}秒後に復活します": "{0} lost. Ready again in {1}s",
		"出撃する場所がふさがっています。前の車両がどくまで待ってください": "The deploy area is blocked. Wait until the vehicle there moves",
		"あなたが出した車を、味方が使っています": "A teammate is using the car you deployed",
		"車を出せませんでした。少し待ってから試してください": "Could not deploy the car. Try again in a moment",
		"車を出しました。!eject でも降りられます": "Car deployed. You can also leave it with !eject",
		"車を出しました。味方もあと{0#}人、右クリックで乗れます。!eject でも降りられます": "Car deployed. {0} more teammate(s) can right-click to ride. You can also leave it with !eject",
		"敵の車には乗れません。攻撃して壊せます": "You cannot ride enemy cars, but you can destroy them",
		"もう乗り物に乗っています": "You are already in a vehicle",
		"兵器のコード（jet_fighter.js）が入っていません": "The vehicle code (jet_fighter.js) is not installed",
		"コインが足りません。{0}は{1#}コインです（いま {2#}コイン）。あと{3#}秒待てば無料で復活します": "Not enough coins. {0} costs {1} coins (you have {2}). It is free again in {3}s",
		"{0}を{1#}コインで買いました（残り {2#}コイン）": "Bought {0} for {1} coins ({2} left)",
		"{0} が輸送機を出しました。自陣でショップの「輸送機」を選ぶと、一緒に乗れます": "{0} deployed a transport plane. Select Transport Plane in the shop at your base to join",
		"敵の兵器を撃破しました。コイン +{0#}": "Enemy vehicle destroyed. Coins +{0}",

		// --- ショップ ---
		"選んだ兵科の装備（KIT）が、復活するたびに配られます": "You get the kit of your chosen class every time you respawn",
		"試合中に、自陣か占領した拠点の補給NPCのそばで買えます。ブロックと道具は、倒れても手元に残ります": "Buy during a match near the supply NPC at your base or a held point. You keep blocks and tools when you die",
		"モード投票": "Mode Vote", "次の試合のモードを決めます。いちばん票の多いモードで始まります": "Choose the next mode. The one with the most votes is played",
		"名札とランキングに出る称号を選びます": "Choose the title shown on your name tag and the leaderboard",
		"兵器出撃": "Vehicles", "試合中に選ぶと、すぐ乗って出撃します。自陣の基地ならどこからでも選べます。撃墜された戦闘機は、時間がたつと無料で復活し、コインを払えばすぐ使えます": "Select one during a match to deploy in it right away. Works anywhere in your base. A lost jet comes back free after a while, or right away for coins",
		"出撃地点": "Spawn Point", "復活する場所を選びます": "Choose where you respawn",
		"自動": "Auto", "チームデスマッチと攻防戦では、前線の復活地点。拠点占領では、いつも自陣の基地": "The forward spawn in Team Deathmatch and Assault. Always your base in Conquest",
		"自陣基地": "Home Base", "いつも基地から出撃する。戦闘機や戦車に乗るときに選ぶ": "Always spawn at base. Pick this to use jets or tanks",

		// --- モード ---
		"拠点占領": "Conquest", "チームデスマッチ": "Team Deathmatch", "攻防戦": "HQ Assault",
		"敵を倒すか、拠点を持ち続けて相手のチケットを減らす。1つでも持っていれば減り、占領すると味方の復活が早くなる": "Drain enemy tickets with kills or by holding points. Even one point drains them, and each capture speeds up your team's respawns",
		"敵を倒し、拠点を守り続けて、相手のチケットを0にしよう": "Get kills and hold points to bring enemy tickets to 0",
		"矢印の拠点へ向かい、旗のそばに立って占領しましょう。拠点を多く、長く持つほど相手のチケットが減ります": "Follow the arrow to a point and stand by the flag to capture it. The more points you hold and the longer, the faster enemy tickets drain",
		"拠点は無し。チーム全体で先に{0#}キルしたほうの勝ち": "No points. The first team to {0} kills wins",
		"チーム全体で、先に{0#}キルしよう": "Be the first team to {0} kills",
		"敵を倒すとチームのキル数が増えます。先に{0#}キルで勝ちです": "Every kill counts for your team. First to {0} kills wins",
		"赤が攻め、青が守る。攻め側は無限に復活でき、3つの拠点を順番に落とせば勝ち。守り側はチケットが尽きる前に、時間まで守り切れば勝ち": "Red attacks, Blue defends. Attackers respawn without limit and win by taking 3 points in order. Defenders win by holding until time runs out",
		"赤は3つの拠点を順番に落とせ。青は司令部を守り切れ": "Red: take the 3 points in order. Blue: hold the headquarters",
		"矢印の拠点に味方と踏み込み、守り側より多い人数でゲージを100%にしましょう。何度でも復活できます": "Push into the marked point with your team and outnumber the defenders to fill the gauge to 100%. You can respawn without limit",
		"矢印の拠点を守りましょう。固定砲台は右クリックで使えます。1人倒れるたびにチケットが1減ります": "Defend the marked point. Right-click a turret to use it. Each death costs 1 ticket",
		"{0}（いま{1#}票）": "{0} ({1} votes)",
		"{0}（まだ選べません。管理者が !buildhq で要塞を建築すると遊べます）": "{0} (Not available yet. An admin must build the fortress with !buildhq)",
		"{0}の戦場がまだありません。管理者が {1} で建築すると選べます": "There is no map for {0} yet. An admin can build it with {1}",
		"{0} が「{1}」に投票しました（{2#}票）": "{0} voted for {1} ({2} votes)",
		"先に{0#}キルで勝利": "First to {0} kills wins",
		"ラリー発動。{0#}秒間、味方の復活が{1#}秒に早まります": "Rally! Your team respawns in {1}s for the next {0}s",
		"キル  赤 {0#} 対 青 {1#}": "Kills  Red {0} vs Blue {1}", "チケット  赤 {0#} 対 青 {1#}": "Tickets  Red {0} vs Blue {1}",
		"チームのキル 赤 {0#} 対 青 {1#}": "Team kills: Red {0} vs Blue {1}", "残りチケット 赤 {0#} 対 青 {1#}": "Tickets left: Red {0} vs Blue {1}",
		"青 {0#}": "Blue {0}", "ラリー中  残り{0#}秒": "Rally  {0}s left",
		"拠点{0}が中立になった！": "Point {0} is now neutral!",
		"{0}が拠点{1}を占領した！": "{0} captured Point {1}!",
		"拠点{0}の占領に貢献しました。コイン +{1#}": "You helped capture Point {0}. Coins +{1}",

		// --- 攻防戦 ---
		"目標：{0} {1}": "Objective: {0} {1}", "守り側の残りチケット  {0#}": "Defender tickets  {0}",
		"陣営  攻め（無限復活）": "Side  Attack (unlimited respawns)", "陣営  守り": "Side  Defense",
		"{0}の攻略に参加しました。コイン +{1#}": "You helped take {0}. Coins +{1}",
		"{0}が陥落！ 攻め側がすべての拠点を落とした！": "{0} has fallen! The attackers took every point!",
		"{0}が陥落！ 次の目標は{1}！ 守り側チケット +{2#}": "{0} has fallen! Next objective: {1}! Defender tickets +{2}",
		"これからは{0}から復活します。{1}を攻めましょう": "You now respawn at {0}. Attack {1}",
		"復活地点が{0}の奥へ下がり、固定砲台も{1}に移りました。前線に残って、背後から攻めてもかまいません": "Your spawn moved back behind {0}, and the turrets moved to {1}. You may also stay and attack from behind",
		"守り側のチケットが尽きた！ 守り側はもう復活できない": "The defenders are out of tickets! They can no longer respawn",
		"{0} 攻略中": "{0}: Capturing", "{0} 守り側が確保": "{0}: Held by defenders", "{0} 攻防中": "{0}: Contested",
		"落ちた拠点 {0#} / {1#}   守り側の残りチケット {2#}": "Points taken {0} / {1}   Defender tickets {2}",
		"守り側のチケットが無いため、観戦に移ります。拠点が落ちてチケットが回復すると、また出撃できます": "The defenders have no tickets, so you are now spectating. You can deploy again when a point falls and tickets are added",
		"チケットが回復したので、復活しました": "Tickets were added, so you are back in the fight",

		// --- 試合の進行 ---
		"あなたは{0}です。{1}": "You are on: {0}. {1}",
		"チャット欄のボタンか !chat で、全体チャットとチームチャットを切り替えられます": "Use the chat buttons or !chat to switch between all chat and team chat",
		"赤 {0#}人 対 青 {1#}人": "Red {0} vs Blue {1}",
		"試合の途中から、{0}に入りました（{1}）": "You joined mid-match on: {0} ({1})",
		"{0} が途中参加で{1}に入りました（{2}）": "{0} joined mid-match on: {1} ({2})",
		"{0} 開始！ {1}": "{0} begins! {1}",
		"引き分け": "Draw", "{0}の勝利": "Victory: {0}",
		"{0#}位 {1}  キル {2#}  占領 {3#}": "#{0} {1}  Kills {2}  Captures {3}",
		"ここから先は戦場の外です": "This is the edge of the battlefield",
		"戦闘区域に戻ってください 残り{0#}秒": "Return to the combat area: {0}s",
		"戦闘区域を離れたため、自陣へ戻りました": "You left the combat area and were returned to base",
		"いま使っていない戦場のブロックは変えられません": "You cannot change blocks on a map that is not in use",
		"観戦中は、ブロックを変えられません": "You cannot change blocks while spectating",
		"ブロックの設置と破壊は、いま使えません": "Placing and breaking blocks is disabled right now",
		"ブロックを変えられるのは試合中だけです": "You can only change blocks during a match",
		"乗り物から降りてから作業してください": "Leave your vehicle first",
		"ここは復活地点・旗・NPC などを守るため、変えられません": "This area is protected (spawns, flags and NPCs)",
		"戦場で変わったブロックが上限に達しました。自動修復が進むまで待ってください": "Too many blocks have changed. Wait for the automatic repair",
		"ここのブロックは変えられません": "You cannot change blocks here",
		"出撃する": "Deploy",
		"MODERN WARFARE へようこそ。3人のNPC か Bキーのショップで、モード投票・兵科・称号を選べます": "Welcome to MODERN WARFARE. Use the 3 NPCs or the shop (B key) to vote for a mode and pick your class and title",

		// --- 右側の表示とランキング ---
		"残り時間  {0}": "Time left  {0}", "コイン  {0#}": "Coins  {0}",
		"{0}を建築中  {1#}%": "Building the {0}  {1}%", "{0}を建築中 {1#}%": "Building the {0}: {1}%",
		"戦場が広い新しい形になりました": "There is a new, larger battlefield", "管理者が !buildwar で建て直せます": "An admin can rebuild it with !buildwar",
		"戦場がまだありません": "There is no battlefield yet", "管理者が !buildwar here で建築できます": "An admin can build it with !buildwar here",
		"参加者を待っています  {0#} / {1#}": "Waiting for players  {0} / {1}", "開始まで  {0#}秒": "Starts in  {0}s",
		"次のモードの投票": "Vote for the next mode", "{0}  {1#}票": "{0}  {1} votes", "{0}  {1#}票  投票済み": "{0}  {1} votes  (yours)", "{0}  未建築（!buildhq）": "{0}  not built (!buildhq)",
		"兵科  {0}": "Class  {0}", "称号  {0}": "Title  {0}", "NPC か Bキーのショップで変更": "Change at the NPCs or shop (B key)",
		"通算キル {0#}  占領 {1#}  勝利 {2#}": "Total kills {0}  Captures {1}  Wins {2}", "キル {0#}  占領 {1#}": "Kills {0}  Captures {1}",
		"観戦中（チケットの回復待ち）": "Spectating (waiting for tickets)", "戦闘機  復活まで{0#}秒": "Fighter Jet  ready in {0}s",
		"名前": "Name", "チーム": "Team", "キル": "Kills", "占領": "Captures", "勝利": "Wins", "コイン": "Coins",

		// --- チャット ---
		"全体": "All",
		"!chat だけで切り替わります。!chat 全体 / !chat チーム でも選べます": "Type !chat to switch, or use !chat all / !chat team",
		"チームチャットは、試合が始まってチームが決まると使えます": "Team chat is available once the match starts and you have a team",
		"相手チームのチャットは使えません": "You cannot use the enemy team's chat",
		"チャットを「{0}」に切り替えました。味方だけに見えます": "Chat set to {0}. Only teammates can see it",
		"チャットを「{0}」に切り替えました。全員に見えます": "Chat set to {0}. Everyone can see it",

		// --- NPC ---
		"次のモードに投票する": "Vote for the next mode", "KIT変更（兵科）": "Change Kit (Class)", "兵科を選ぶ": "Choose a class", "称号変更": "Change Title", "称号を選ぶ": "Choose a title",
		"補給NPC（物資・兵科）": "Supply NPC (Supplies, Class)", "ブロックやアイテムを買う・兵科を選ぶ": "Buy blocks and items, or choose a class",
		"Bキー  戦闘機・戦車に乗れます": "B key  Jets and tanks", "戦闘機・戦車に乗る": "Jets and Tanks", "戦闘機・戦車に乗る（前線）": "Jets and Tanks (Front)", "乗る兵器を選ぶ": "Choose a vehicle",
		"{0} 補給NPC": "{0} Supply NPC", "ブロックやアイテムを買う": "Buy blocks and items",
		"{0}を占領すると、ここで物資を買えます": "Capture {0} to buy supplies here", "敵チームの補給NPCは使えません": "You cannot use the enemy's supply NPC",

		// --- 建築と管理者 ---
		"この命令は管理者だけが使えます。CFG.admins に名前を追加してください": "Only admins can use this command. Add your name to CFG.admins",
		"この命令は管理者だけが使えます": "Only admins can use this command",
		"建築中です。{0#}%": "Building: {0}%",
		"試合中は建築できません。!warend で試合を終えてから入力してください": "You cannot build during a match. End it with !warend first",
		"先に {0} で、ロビーのある戦場を建築してください": "First build the battlefield with the lobby using {0}",
		"{0}（x {1#}, z {2#} が中心）と重なるため、ここには建てられません。もっと離れた場所を使ってください": "You cannot build here because it overlaps the {0} (centered at x {1}, z {2}). Use a spot farther away",
		"{0#} から {1#}": "{0} to {1}",
		"{0}を建てます。x {1}、z {2}、高さ {3}を作り替えます。この中の今のブロックは消えます": "This builds the {0} over x {1}, z {2}, height {3}. All blocks in that area will be replaced",
		"{0}を建てます。x {1}、z {2}、高さ {3} と、上空のロビーを作り替えます。この中の今のブロックは消えます": "This builds the {0} over x {1}, z {2}, height {3}, plus the lobby above. All blocks in that area will be replaced",
		"よければ30秒以内に、もう一度 {0} と入力してください": "To confirm, type {0} again within 30 seconds",
		"あなたの足元の地面は x {0#}, y {1#}, z {2#} です。ここを戦場の中心と地面の高さにするなら !buildwar here を使ってください": "The ground under you is x {0}, y {1}, z {2}. Use !buildwar here to make this the center and ground level",
		"{0}の建築を始めます": "Building the {0}",
		"この場所の読み込みを待っています。続くときは World Code を保存し直してから、もう一度 {0} を試してください": "Waiting for this area to load. If this continues, save the World Code again and retry {0}",
		"戦場が完成しました。ロビーへ移動します": "The battlefield is ready. Moving to the lobby",
		"要塞が完成しました。モード投票で「攻防戦」を選べます": "The fortress is ready. You can now vote for HQ Assault",
		"もう試合中です": "A match is already running", "先に {0} で戦場を建築してください": "First build the battlefield with {0}", "いまは試合中ではありません": "No match is running",

		// --- 命令の説明 ---
		"!class 突撃兵 のように、名前か番号でも選べます（1 突撃兵 2 工兵 3 狙撃兵 4 衛生兵 5 機関銃兵 6 突入兵 7 偵察兵 8 対戦車兵）": "You can also type a number, like !class 1 (1 Assault  2 Engineer  3 Sniper  4 Medic  5 Machine Gunner  6 Breacher  7 Scout  8 Anti-Tank)",
		"!spawn auto / base でも選べます": "You can also type !spawn auto / base",
		"!vote 1 のように番号でも投票できます（{0}）": "You can also vote by number, like !vote 1 ({0})", "1 {0}  2 {1}  3 {2}": "1 {0}  2 {1}  3 {2}",
		"!chat 全体チャットとチームチャットの切替。チャット欄のボタンでも選べます": "!chat switches between all chat and team chat. You can also use the chat buttons",
		"Bキーのショップ、またはロビーのNPCで、兵科・モード投票・称号・出撃地点・兵器を選べます": "Use the shop (B key) or the lobby NPCs for classes, mode votes, titles, spawn points and vehicles",
		"!class 兵科   !vote モード投票   !title 称号   !spawn 出撃地点": "!class   !vote mode   !title   !spawn point",
		"自陣で B キーか「戦闘機・戦車に乗る」NPC から出撃   チャットなら !jet stealth / !jet attacker / !jet transport / !tank / !tank light / !car   降りるときは F キーか !eject": "At your base, press B or use the Jets and Tanks NPC   In chat: !jet stealth / !jet attacker / !jet transport / !tank / !tank light / !car   Leave with F or !eject",
		"飛行機: 見ている方向へ自動で飛ぶ  W 全速  S 減速・停止  A/D 横移動  スペース 上昇  Shift 下降・着陸   戦車: W/A/S/D で見ている方向を基準に走る   飛行機の武器: 左クリック 爆弾  右クリック ミサイル  G 機銃   戦車の武器: 左クリック 主砲  右クリック 機銃  R フレア  V 視点  H 操作ガイドの表示": "Aircraft: flies where you look  W full speed  S slow / stop  A/D strafe  Space up  Shift down / land   Tanks: W/A/S/D relative to where you look   Aircraft weapons: left-click bombs  right-click missile  G gun   Tank weapons: left-click cannon  right-click gun  R flares  V view  H controls guide",
		"旗のそばに立つと拠点を占領できます。戦車に乗ったままでも占領できます": "Stand near a flag to capture the point. This also works from a tank",
		"攻防戦では、守り側だけが固定砲台（対空砲・対戦車砲・重機関銃）を使えます。右クリックで乗り、クリックで撃ち、F キーで離れます。壊された砲台は直りません": "In HQ Assault only defenders can use turrets (anti-air, anti-tank, machine gun). Right-click to man one, click to fire, F to leave. Destroyed turrets do not come back",
		"試合中はブロックを置いたり掘ったりできます。自陣か占領した拠点の補給NPCで、コインと交換に物資を買えます": "You can place and dig blocks during a match. Buy supplies with coins from the supply NPC at your base or a held point",
		"管理者: !buildwar here 足元に戦場を建築   !buildhq 攻防戦の要塞を建築   !warstart すぐ開始   !warend 試合を終える": "Admin: !buildwar here builds the battlefield at your feet   !buildhq builds the HQ Assault fortress   !warstart starts now   !warend ends the match",
	},
}
})()

// ============================================================================
// Bloxd.io World Code : 戦闘機・対地攻撃機・輸送機・戦車（2種類）・固定砲台
//
// 使い方 : World Code（F8）の「一番下」に、このファイルをまるごと貼り付ける。
//          既存の tick / onPlayerChat などがあっても上書きせず、先に既存側を
//          呼んでからこちらの処理を行う。
// 召喚   : !jet（!jet stealth）ステルス戦闘機   !jet attacker 対地攻撃機
//          !jet transport（!transport）輸送機
//          !tank 主力戦車   !tank light 軽戦車
// 飛行機 : 見ている方向へ自動で飛ぶ。W 押している間は全速  S 減速・停止  A/D 横移動  スペース 上昇  Shift 下降・着陸
// 戦車   : W/A/S/D で、見ている方向を基準に走る
// 共通   : 左クリック 爆弾・主砲  右クリック ミサイル・機銃  G 航空機の機銃  R フレア・スモーク  V 視点  F 降りる  H 操作ガイドの表示を切り替え
// 降りる : F キーか !eject。空中なら、脱出してグライダーで降りる
// 砲台   : 対空砲・対戦車砲・重機関銃は、攻防戦の守り側の陣地に自動で置かれる。右クリックで使う
// 連携   : MODERN WARFARE（modern_warfare.js）の下に貼ると、味方撃ち無効・出撃枠・
//          試合情報の表示が自動で有効になる。単体でもそのまま動く
// ============================================================================
;(() => {
// ============================================================================
// 1. 設定
// ============================================================================
const CFG = {
	// --- 操作キー。名前は Bloxd の keycode（KeyA から KeyZ、ArrowUp、Space など）。下降は、しゃがみキー（Shift）で固定 ---
	keys: { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", up: "Space", flare: "KeyR", gun: "KeyG", view: "KeyV", exit: "KeyF", help: "KeyH" },

	// --- 飛行の手助け ---
	autoCruise: true, // 離陸後は、何も押さなくても巡航の速さで飛ぶ。false なら、キーを離したときの速さを保つ
	levelFlight: true, // 下を見ても高度を保って飛ぶ。飛んだまま地上をねらえる。下降は、しゃがみ（Shift）で行う
	bombAim: true, // 爆弾が、照準の指す地面へ向かって落ちる。false なら、機体の勢いのまま落ちる
	bombSteer: 28, // 爆弾の向きを変えられる強さ（ブロック毎秒）。大きいほど、離れた所をねらえる
	bombSnap: 9, // ねらった所からこの距離までに敵がいれば、そこへ落とす。0 なら合わせない
	autoAvoid: true, // 地面・山・建物にぶつかる前に、自動で上昇する。しゃがみ（Shift）で下降している間は、地面へ降りられる
	avoidHeight: 4, // 自動で保つ、地面からの高さ
	lockAngle: 9, // 照準からこの角度（度）までにいる敵の兵器を、ミサイルがねらう。0 なら追尾しない
	lockRange: 150,
	homingTurn: 1.3, // ミサイルが1秒に曲がれる角度（ラジアン）

	// --- 飛行（速度の単位はブロック毎秒） ---
	hoverSpeed: 4,
	cruiseSpeed: 20,
	afterburnerSpeed: 36,
	turnRate: 0.55, // 1tickで視線方向へ寄せる割合。1 で視線にぴったり合わせる
	accel: 0.14, // 1tickで目標速度へ寄せる割合
	spoolUp: 12, // エンジンの吹け上がり。1秒に増やせる速さの上限。小さいほど、ゆっくり加速する
	brake: 0.22, // S キーで減速するときの、1tickで寄せる割合
	spoolDown: 30, // 1秒に減らせる速さの上限
	sideSpeed: 10, // A と D で横へずれる速さ
	climbSpeed: 12, // スペースで上昇、しゃがみで下降する速さ
	maxAltitude: 220, // これより上には上昇できない

	// --- 機体 ---
	jetHp: 200,
	jetScale: 1.4, // 機体の大きさ。操縦席に体が収まるよう 1.3 以上を推奨
	incomingDamageMult: 1, // 乗員が受けるはずだったダメージを機体HPへ移すときの倍率
	crashDamagePerSpeed: 0.8, // 地形衝突ダメージ = 衝突時の速度 x この値
	pilotDamageOnDestroy: 30, // 撃破された乗員へのダメージ（0で無効）

	// --- 機銃 ---
	gunDamage: 6,
	gunIntervalMs: 100,
	gunRange: 120,
	gunHitRadius: 1.8, // 当たり判定の甘さ（ブロック）
	gunSpread: 0.008,

	// --- ミサイル ---
	missileDamage: 70, // 爆心のダメージ。端に向かって減衰する
	missileRadius: 6,
	missileKnockback: 14,
	missileSpeed: 55,
	missileLifeMs: 4000,
	missileCooldownMs: 5000,
	missileBreakBlocks: false, // true で着弾点のブロックを破壊する（MODERN WARFARE の戦場では、あちらの CFG.blocks.blastBreaks が優先）
	missileBreakRadius: 2.5,
	protectedWords: ["Bedrock", "Chest", "Board", "Code", "Unloaded"], // 名前にこれを含むブロックは、どの爆発でも壊さない

	// --- 爆弾 ---
	bombBlock: "Block Destroyer TNT", // 落とす爆弾の見た目に使うブロック
	bombDamage: 70,
	bombRadius: 7,
	bombKnockback: 14,
	bombGravity: 24, // 落ちる速さ（ブロック毎秒毎秒）
	bombLoad: 40, // 積める数
	bombRearmSec: 4, // 地面の近くで止まっているとき、空から満タンまで補給するのにかかる秒数
	bombAirRearmSec: 20, // 飛んでいる間の補給にかかる秒数。落としていない間に進む
	bombCooldownMs: 100, // 長押しでこの間隔ごとに連続投下
	bombBreakBlocks: false, // true で着弾点のブロックを破壊する（戦場では同上）
	bombBreakRadius: 3,
	bombSight: true, // 爆弾が残っている間、落ちる場所に赤い輪を出す

	// --- 爆発と遮へい物 ---
	coverDamageMult: 0.1, // 爆発との間がブロックで完全にふさがれている人へのダメージの倍率。防空壕や塹壕で身を守れる

	// --- フレア ---
	flareDurationMs: 2000,
	flareCooldownMs: 10000,
	flareDamageMult: 0.25, // フレア中に受けるダメージの倍率

	// --- 脱出 ---
	ejectUpSpeed: 14,
	gliderItem: "Iron Hang Glider", // 脱出後に持たせるグライダー（Wood / Iron / Gold / Diamond）
	gliderMaxMs: 300000, // 着地しなくてもグライダーを片付けるまでの時間

	// --- 対地攻撃機（!jet attacker） ---
	attacker: {
		hp: 320,
		hoverSpeed: 4,
		cruiseSpeed: 15,
		afterburnerSpeed: 26,
		scale: 1.3,
		gunDamage: 5, // 30mmガトリング砲。1秒に約20発
		gunTankMult: 0.5, // 戦車へのダメージ倍率
		gunIntervalMs: 50,
		gunRange: 130,
		gunHitRadius: 1.8,
		gunSpread: 0.018,
		missileDamage: 60, // 対戦車ミサイル
		missileTankMult: 3,
		missileRadius: 4,
		missileKnockback: 10,
		missileSpeed: 70,
		missileCooldownMs: 4500,
		clusterLoad: 10, // クラスター爆弾を積める数
		clusterCooldownMs: 400,
		clusterCount: 9, // 1発から散らばる子爆弾の数
		clusterSpread: 9, // 散らばる範囲の半径
		clusterDamage: 55, // 子爆弾1個のダメージ
		clusterRadius: 4,
		clusterBreakRadius: 1, // 戦場で、子爆弾1個が壊すブロックの半径
		missileBreakRadius: 2.5,
	},

	// --- 輸送機（!jet transport / !transport） ---
	transport: { hp: 420, hoverSpeed: 4, cruiseSpeed: 16, afterburnerSpeed: 23, scale: 1 },

	// --- 主力戦車（!tank） ---
	maxTanks: 6, // 同時に存在できる戦車の数（2種類の合計）
	tank: {
		hp: 900,
		maxSpeed: 12,
		reverseSpeed: 6,
		accel: 9, // 1秒で増える速さ
		brake: 18, // しゃがみキーで1秒に減る速さ
		turnRate: 1.6, // 車体が1秒に回る角度（ラジアン）
		turretRate: 3.4, // 砲塔が1秒に回る角度（ラジアン）
		bulletDamageMult: 0.06, // 銃弾や近接攻撃を受けたときの倍率。爆発はそのまま受ける
		cannonDamage: 160, // 120mm榴弾砲
		cannonTankMult: 1.5, // 敵の戦車と砲台に当てたときの倍率
		cannonRadius: 6,
		cannonBreakRadius: 3, // 戦場で、砲弾が壊すブロックの半径
		cannonKnockback: 14,
		cannonSpeed: 125,
		cannonGravity: 9,
		cannonRange: 160,
		cannonCooldownMs: 2800,
		coaxDamage: 7, // 同軸機銃
		coaxIntervalMs: 100,
		coaxRange: 90,
		mgDamage: 9, // 2番席の12.7mm重機関銃
		mgIntervalMs: 100,
		mgRange: 140,
		smokeMs: 5000, // スモークでダメージを減らす時間
		smokeCooldownMs: 12000,
		smokeDamageMult: 0.25,
		repairPerSec: 20, // しばらく撃たれていない戦車が、1秒に回復するHP（2種類とも）
		repairDelayMs: 8000, // 最後に撃たれてから、回復が始まるまでの時間
		views: [
			{ name: "標準", zoom: 11, lift: 2.5 },
			{ name: "遠め", zoom: 18, lift: 4.5 },
			{ name: "照準器", zoom: 0, lift: 0 }, // 自分の戦車は自分にだけ見えなくなる
		],
	},

	// --- 軽戦車（!tank light）。1人乗り。速いが、装甲と主砲は主力戦車より弱い ---
	lightTank: {
		hp: 520,
		maxSpeed: 17,
		reverseSpeed: 7,
		accel: 13,
		brake: 22,
		turnRate: 2.2,
		turretRate: 4.2,
		bulletDamageMult: 0.1,
		cannonDamage: 85,
		cannonTankMult: 1.4,
		cannonRadius: 4,
		cannonBreakRadius: 2,
		cannonKnockback: 9,
		cannonSpeed: 135,
		cannonGravity: 9,
		cannonRange: 150,
		cannonCooldownMs: 1400,
	},

	// --- 固定砲台（攻防戦で、守り側の陣地に置かれる。壊されると、その拠点では復活しない） ---
	turret: {
		bulletDamageMult: 0.35, // 銃弾や近接攻撃を受けたときの倍率。爆発はそのまま受ける
		repairPerSec: 5, // しばらく撃たれていない砲台が、1秒に回復するHP
		repairDelayMs: 15000, // 最後に撃たれてから、回復が始まるまでの時間
		// 対空砲。airMult は航空機に当てたときの倍率
		aa: { hp: 180, damage: 5, airMult: 2.4, intervalMs: 90, range: 150, hitRadius: 1.8, spread: 0.012 },
		// 対戦車砲。tankMult は戦車に当てたときの倍率
		at: { hp: 200, damage: 85, tankMult: 2.6, radius: 3.5, breakRadius: 1.5, knockback: 10, speed: 130, gravity: 6, range: 160, cooldownMs: 4000 },
		// 重機関銃トーチカ
		mg: { hp: 150, damage: 8, intervalMs: 90, range: 110, hitRadius: 1, spread: 0.014 },
	},

	// --- 運用 ---
	maxJets: 10, // 同時に存在できる航空機の数
	maxProjectiles: 60, // 同時に飛べるミサイルと爆弾の合計（1発につきメッシュ1個）
	boardRange: 6,
	parkedDespawnMs: 120000, // 誰も乗っていない機体が自動で消えるまでの時間
	keepJetWhenLanded: false, // true で、着陸して降りたときに機体を残す
	summonCooldownMs: 2000,
	ignorePvpSetting: true, // false で、canAttack が許可された相手にだけダメージを与える

	// --- 見た目・カメラ ---
	// 視点。視点切替のスロットを選ぶたびに上から順に切り替わる（増減・並べ替えも可。先頭が最初の視点）
	// zoom はカメラを後ろへ離す距離で、0 は一人称。lift は自機が照準に重ならないようカメラを上げる量
	views: [
		{ name: "標準", zoom: 18, lift: 4 },
		{ name: "遠め", zoom: 28, lift: 6.5 },
		{ name: "コックピット", zoom: 0, lift: 0 }, // 自分の機体は自分にだけ見えなくなる
	],
	hidePilot: true, // 移動中、ほかの人の画面でだけ乗員の体を隠す（通信の遅れで機体の外に見えるため）
	leadMs: 0, // 自機を先読みして描く時間。0 なら離陸時に通信の遅れを測って自動で決める
	renderDelayMs: 80, // 自動のときに上乗せする、画面に表示されるまでの遅れ。速く飛ぶと体が座席より前に出るなら増やし、後ろに出るなら減らす
	hideDist: 200,

	// --- ステルス戦闘機の操縦アイテム（スロット0から6） ---
	tools: [
		{ act: "throttle", item: "Motor", name: "スロットル切替", desc: "右クリックするたびに、低速・巡航・全速を切り替える。W を押している間は全速、S で減速" },
		{ act: "gun", item: "Ammo", name: "バルカン機銃", desc: "右クリック長押しで連射" },
		{ act: "missile", item: "Siege Core", name: "空対地ミサイル", desc: "照準に近い敵の戦闘機や戦車を追いかけ、当たると爆発" },
		{ act: "flare", item: "Radiant Spark", name: "フレア", desc: "追尾ミサイルをかわし、少しの間ダメージを軽減" },
		{ act: "leave", item: "Cotton", name: "緊急脱出", desc: "機体から脱出し、グライダーで降りる" },
		{ act: "bomb", item: "Bouncy Bomb", name: "TNT爆弾", desc: "赤い輪の所に落ちる。長押しで次々に投下。どの武器を選んでいても左クリックで落とせる" },
		{ act: "view", item: "Focus Lens", name: "視点切替", desc: "選ぶだけで視点が切り替わり、元の武器に戻る" },
	],
}

const VIEW_TOOL = { act: "view", item: "Focus Lens", name: "視点切替", desc: "選ぶだけで視点が切り替わり、元のスロットに戻る" }
const FLARE_TOOL = { act: "flare", item: "Radiant Spark", name: "フレア", desc: "追尾ミサイルをかわし、少しの間ダメージを軽減" }
const EJECT_TOOL = { act: "leave", item: "Cotton", name: "緊急脱出", desc: "機体から脱出し、グライダーで降りる" }
const THROTTLE_TOOL = { act: "throttle", item: "Motor", name: "スロットル切替", desc: "右クリックするたびに、低速・巡航・全速を切り替える。W を押している間は全速、S で減速" }
const TANK_EXIT_TOOL = { act: "leave", item: "Cotton", name: "降車", desc: "戦車から降りる" }
const ATTACKER_TOOLS = [
	THROTTLE_TOOL,
	{ act: "gun", item: "Ammo", name: "30mmガトリング砲", desc: "右クリック長押しで超高速連射。戦車に大ダメージ" },
	{ act: "missile", item: "Siege Core", name: "対戦車ミサイル", desc: "照準に近い敵の兵器を追いかける。戦車に特効" },
	FLARE_TOOL,
	EJECT_TOOL,
	{ act: "bomb", item: "Bouncy Bomb", name: "クラスター爆弾", desc: "着弾すると、広い範囲で続けて爆発する。どの武器を選んでいても左クリックで落とせる" },
	VIEW_TOOL,
]
const TRANSPORT_TOOLS = [THROTTLE_TOOL, FLARE_TOOL, EJECT_TOOL, VIEW_TOOL]
const PASSENGER_TOOLS = [{ act: "leave", item: "Cotton", name: "空挺降下", desc: "機体から飛び降り、グライダーで滑空する" }, VIEW_TOOL]
const TANK_TOOLS = [
	{ act: "cannon", item: "Siege Core", name: "120mm榴弾砲", desc: "主砲。着弾すると爆発する。わずかに落ちながら飛ぶ" },
	{ act: "gun", item: "Ammo", name: "同軸機銃", desc: "右クリック長押しで連射" },
	{ act: "flare", item: "Coal", name: "スモークランチャー", desc: "煙を張り、少しの間ダメージを軽減" },
	TANK_EXIT_TOOL,
	VIEW_TOOL,
]
const COMMANDER_TOOLS = [
	{ act: "gun", item: "Ammo", name: "12.7mm重機関銃", desc: "右クリック長押しで連射。見ている方向へ全周を撃てる" },
	TANK_EXIT_TOOL,
	VIEW_TOOL,
]
const LIGHT_TANK_TOOLS = [{ act: "cannon", item: "Siege Core", name: "75mm速射砲", desc: "主砲。威力は低めだが、装填が早い" }, ...TANK_TOOLS.slice(1)]
// 固定砲台の操作。どれも 1:撃つ 2:離れる 3:視点切替
const turretTools = (weapon) => [
	weapon,
	{ act: "leave", item: "Cotton", name: "砲台を離れる", desc: "砲台から降りる。砲台はその場に残り、味方がまた使える" },
	VIEW_TOOL,
]
const OPEN_VIEWS = [{ name: "標準", zoom: 7, lift: 1.6 }, { name: "照準器", zoom: 0, lift: 0 }] // 照準器では、自分の砲台は自分にだけ見えなくなる
const BUNKER_VIEWS = [OPEN_VIEWS[1], OPEN_VIEWS[0]] // トーチカの中は狭いので、照準器を先にする

const airModes = (c) => [
	{ name: "低速", speed: c.hoverSpeed, color: "#8fe388", engineVol: 0.25, engineRate: 0.7 },
	{ name: "巡航", speed: c.cruiseSpeed, color: "#8fd3ff", engineVol: 0.45, engineRate: 1 },
	{ name: "全速", speed: c.afterburnerSpeed, color: "#ff9a4d", engineVol: 0.8, engineRate: 1.5 },
]

// 弾と爆発物。size が無いものはメッシュを使わず、光と煙だけで描く
const BOMBLET = { blast: 0.7, damage: CFG.attacker.clusterDamage, radius: CFG.attacker.clusterRadius, knockback: 8, breakRadius: CFG.attacker.clusterBreakRadius }
// 戦車の主砲の弾。c は、その戦車の設定
const tankShell = (c) => ({
	label: "主砲", lifeMs: 6000, blast: 1.5, damage: c.cannonDamage, tankMult: c.cannonTankMult, radius: c.cannonRadius, knockback: c.cannonKnockback, breakRadius: c.cannonBreakRadius,
	gravity: c.cannonGravity, cooldownMs: c.cannonCooldownMs, speed: c.cannonSpeed, range: c.cannonRange, glowing: true,
})
const WEAPONS = {
	missile: {
		label: "ミサイル", size: [0.22, 0.22, 2], color: [225, 228, 234], lifeMs: CFG.missileLifeMs, blast: 1.3,
		damage: CFG.missileDamage, radius: CFG.missileRadius, knockback: CFG.missileKnockback, topSpeed: CFG.missileSpeed,
		cooldownMs: CFG.missileCooldownMs, breakBlocks: CFG.missileBreakBlocks, breakRadius: CFG.missileBreakRadius,
	},
	bomb: {
		label: "TNT爆弾", block: CFG.bombBlock, size: [1.1, 1.1, 1.1], color: [200, 50, 40], lifeMs: 10000, blast: 1.6,
		damage: CFG.bombDamage, radius: CFG.bombRadius, knockback: CFG.bombKnockback, gravity: CFG.bombGravity,
		load: CFG.bombLoad, cooldownMs: CFG.bombCooldownMs, breakBlocks: CFG.bombBreakBlocks, breakRadius: CFG.bombBreakRadius,
	},
	antiTank: {
		label: "対戦車ミサイル", lifeMs: 4000, blast: 1.2, damage: CFG.attacker.missileDamage, tankMult: CFG.attacker.missileTankMult,
		radius: CFG.attacker.missileRadius, knockback: CFG.attacker.missileKnockback, topSpeed: CFG.attacker.missileSpeed,
		cooldownMs: CFG.attacker.missileCooldownMs, breakRadius: CFG.attacker.missileBreakRadius,
	},
	cluster: {
		label: "クラスター爆弾", block: CFG.bombBlock, size: [1.3, 1.3, 1.3], color: [200, 50, 40], lifeMs: 10000, gravity: CFG.bombGravity, ...BOMBLET, blast: 1,
		load: CFG.attacker.clusterLoad, cooldownMs: CFG.attacker.clusterCooldownMs, scatter: BOMBLET,
	},
	shell: tankShell(CFG.tank),
	lightShell: tankShell(CFG.lightTank),
	fieldGun: { label: "対戦車砲", lifeMs: 5000, blast: 1.2, glowing: true, ...CFG.turret.at },
}

// 機関砲。exact なら、画面中央が指す壁や地面までの距離を測って弾を合わせる
const GUNS = {
	vulcan: {
		damage: CFG.gunDamage, intervalMs: CFG.gunIntervalMs, range: CFG.gunRange, hitRadius: CFG.gunHitRadius, spread: CFG.gunSpread,
		sound: "submachine_shot_01", volume: 0.35, rate: 1, hear: 80, tracer: [0.22, 0.3],
	},
	gatling: {
		damage: CFG.attacker.gunDamage, tankMult: CFG.attacker.gunTankMult, intervalMs: CFG.attacker.gunIntervalMs, range: CFG.attacker.gunRange,
		hitRadius: CFG.attacker.gunHitRadius, spread: CFG.attacker.gunSpread, exact: true, dust: true,
		sound: "submachine_shot_03", volume: 0.6, rate: 0.6, hear: 130, tracer: [0.3, 0.42],
	},
	coax: {
		damage: CFG.tank.coaxDamage, intervalMs: CFG.tank.coaxIntervalMs, range: CFG.tank.coaxRange, hitRadius: 0.9, spread: 0.012, exact: true,
		sound: "submachine_shot_02", volume: 0.4, rate: 0.9, hear: 80, tracer: [0.18, 0.24],
	},
	heavy: {
		damage: CFG.tank.mgDamage, intervalMs: CFG.tank.mgIntervalMs, range: CFG.tank.mgRange, hitRadius: 1.1, spread: 0.01, exact: true,
		sound: "rifle_shot_01", volume: 0.5, rate: 0.8, hear: 110, tracer: [0.24, 0.32],
	},
	antiAir: { ...CFG.turret.aa, exact: true, sound: "submachine_shot_03", volume: 0.55, rate: 0.75, hear: 140, tracer: [0.3, 0.4] },
	nest: { ...CFG.turret.mg, exact: true, sound: "rifle_shot_01", volume: 0.5, rate: 0.9, hear: 110, tracer: [0.24, 0.32] },
}

// 機体の部品。ローカル座標は +x が右、+y が上、+z が機首。rot は [ピッチ, ヨー, ロール]。
// spin は rot より先にかける回転で、尾翼を板の面の中で45度回して菱形にするのに使う。
const DEG = Math.PI / 180
const GRAY_DARK = [104, 113, 124]
const GRAY_LIGHT = [128, 137, 148]
const SEAT = [0, 0.36, 1.2] // 座席。ここに操縦者の首が来る
// 双発ステルス機。少ないメッシュで形を出す工夫:
//   胴体   幅の広い箱に吸気口とエンジンを収め、前は角を上に向けた角材2本で、機首へ向かって細くする
//   主翼   正方形の薄い板1枚を45度回し、左右の後退翼を兼ねる。水平尾翼も、小さい板1枚で同じように作る
//   尾翼   外へ26度開き、後ろへ傾けた2枚
const STEALTH_PARTS = [
	{ key: "body", size: [1.56, 0.66, 4.7], pos: [0, -0.04, -1.25], color: GRAY_DARK },
	{ key: "forebody", size: [0.66, 0.66, 3.5], pos: [0, 0, 1.55], rot: [2.5 * DEG, 0, 45 * DEG], color: GRAY_DARK },
	{ key: "nose", size: [0.4, 0.4, 1.5], pos: [0, -0.12, 3.85], rot: [4 * DEG, 0, 45 * DEG], color: GRAY_LIGHT },
	{ key: "seat", size: [0.56, 0.7, 0.13], pos: [0, 0.2, 0.92], rot: [-8 * DEG, 0, 0], color: [66, 62, 58] },
	{ key: "canopy", size: [0.8, 0.8, 1.9], pos: [0, 0.24, 1.5], rot: [7 * DEG, 0, 45 * DEG], color: [150, 176, 168], opacity: 0.4, flyingOpacity: 0.9 },
	{ key: "wing", size: [4.1, 0.13, 4.1], pos: [0, 0.08, -1.1], rot: [0, 45 * DEG, 0], color: GRAY_LIGHT },
	{ key: "tail", size: [2.5, 0.1, 2.5], pos: [0, 0, -2.95], rot: [0, 45 * DEG, 0], color: GRAY_DARK },
	{ key: "finR", size: [0.1, 1.35, 1.5], pos: [1.02, 0.78, -2.55], rot: [0, 0, -26 * DEG], spin: [-24 * DEG, 0, 0], color: GRAY_DARK },
	{ key: "finL", size: [0.1, 1.35, 1.5], pos: [-1.02, 0.78, -2.55], rot: [0, 0, 26 * DEG], spin: [-24 * DEG, 0, 0], color: GRAY_DARK },
	{ key: "nozzle", size: [1.3, 0.38, 0.7], pos: [0, 0, -3.8], color: [32, 33, 38] },
]
// 対地攻撃機。太い直線翼と、胴体の後ろの上に載せた2つのエンジン。機首の下からガトリング砲の砲身が出る
const CAMO_GREEN = [84, 97, 86]
const CAMO_GRAY = [104, 113, 106]
const ENGINE_DARK = [50, 54, 54]
const ATTACKER_PARTS = [
	{ key: "fuselage", size: [0.8, 0.8, 6.6], pos: [0, 0, -0.7], rot: [0, 0, 45 * DEG], color: CAMO_GREEN },
	{ key: "nose", size: [0.62, 0.62, 2], pos: [0, -0.06, 3.3], rot: [4 * DEG, 0, 45 * DEG], color: CAMO_GRAY },
	{ key: "gun", size: [0.24, 0.24, 1.5], pos: [0, -0.36, 3.95], rot: [0, 0, 45 * DEG], color: [36, 38, 40] },
	{ key: "canopy", size: [0.74, 0.74, 1.7], pos: [0, 0.3, 2.2], rot: [7 * DEG, 0, 45 * DEG], color: [120, 190, 220], opacity: 0.4, flyingOpacity: 0.9 },
	{ key: "wing", size: [9.4, 0.2, 1.65], pos: [0, -0.22, 0.3], color: CAMO_GRAY },
	{ key: "engineR", size: [0.8, 0.8, 2.2], pos: [0.98, 0.72, -1.75], rot: [3 * DEG, 0, 0], color: ENGINE_DARK },
	{ key: "engineL", size: [0.8, 0.8, 2.2], pos: [-0.98, 0.72, -1.75], rot: [3 * DEG, 0, 0], color: ENGINE_DARK },
	{ key: "tail", size: [3.9, 0.14, 1.1], pos: [0, 0.08, -3.5], color: CAMO_GRAY },
	{ key: "finR", size: [0.14, 1.5, 1.15], pos: [1.9, 0.5, -3.55], spin: [-8 * DEG, 0, 0], rot: [0, 0, 0], color: CAMO_GREEN },
	{ key: "finL", size: [0.14, 1.5, 1.15], pos: [-1.9, 0.5, -3.55], spin: [-8 * DEG, 0, 0], rot: [0, 0, 0], color: CAMO_GREEN },
]
// 輸送機。太い胴体に、少し傾けた長い角材を1本通し、前に出た所を機首、後ろに出た所を尾部にする
const TRANSPORT_PARTS = [
	{ key: "fuselage", size: [2.6, 2.5, 8.4], pos: [0, 0, 0.3], color: [120, 128, 132] },
	{ key: "spine", size: [1.9, 1.55, 14.2], pos: [0, 0.1, -1], rot: [4.6 * DEG, 0, 0], color: [104, 112, 118] },
	{ key: "wing", size: [14.6, 0.3, 2.1], pos: [0, 1.38, 0.9], color: [92, 100, 106] },
	...[2.9, -2.9, 5.2, -5.2].map((x, i) => ({ key: "engine" + (i + 1), size: [0.72, 0.78, 2.3], pos: [x, 1.02, 1.7], color: ENGINE_DARK })),
	{ key: "fin", size: [0.3, 3.3, 1.9], pos: [0, 2.3, -7], rot: [-14 * DEG, 0, 0], color: [120, 128, 132] },
	{ key: "tail", size: [5.8, 0.18, 1.4], pos: [0, 1.15, -7.3], color: [92, 100, 106] },
]
// 主力戦車。左右の履帯の上半分を側面の装甲で覆い、砲塔は45度回した箱でくさび形の前面にする。座標の原点は履帯の底の中央
// mount は、その部品が乗っている台。砲塔・主砲・機銃は、それぞれ別に向きが変わる
const OLIVE = [96, 102, 66]
const OLIVE_DARK = [76, 82, 56]
const STEEL = [62, 65, 60]
const TRACK_BLACK = [36, 36, 38]
const TANK_PARTS = [
	{ key: "trackR", size: [0.78, 1, 6], pos: [1.42, 0.52, 0], color: TRACK_BLACK },
	{ key: "trackL", size: [0.78, 1, 6], pos: [-1.42, 0.52, 0], color: TRACK_BLACK },
	{ key: "hull", size: [2.1, 0.82, 4.9], pos: [0, 0.76, -0.65], color: OLIVE_DARK },
	{ key: "deck", size: [3.74, 0.66, 5], pos: [0, 1.09, -0.6], color: OLIVE },
	{ key: "glacis", size: [2.5, 0.42, 1.95], pos: [0, 0.98, 2.35], rot: [23 * DEG, 0, 0], color: OLIVE },
	{ key: "turret", mount: "turret", size: [2.5, 0.7, 2.9], pos: [0, 0.4, -0.65], color: OLIVE },
	{ key: "wedge", mount: "turret", size: [1.76, 0.68, 1.76], pos: [0, 0.38, 0.8], rot: [0, 45 * DEG, 0], color: OLIVE },
	{ key: "barrel", mount: "gun", size: [0.22, 0.22, 4.7], pos: [0, 0, 3.4], rot: [0, 0, 45 * DEG], color: OLIVE_DARK },
	{ key: "sleeve", mount: "gun", size: [0.36, 0.36, 1], pos: [0, 0, 3.4], rot: [0, 0, 45 * DEG], color: STEEL },
	{ key: "mg", mount: "mg", size: [0.15, 0.17, 1.8], pos: [0, 0, 0.95], color: TRACK_BLACK },
]
// 台の位置。turret は車体から見た砲塔の回転の中心、gun と mg は砲塔から見た主砲と重機関銃の付け根
const TANK_MOUNTS = { turret: [0, 1.36, -0.1], gun: [0, 0.4, 0], mg: [-0.6, 1.14, -0.5] }
// 固定砲台。射手が回転の中心にいて、向きが変わっても体は動かない。座標の原点は足元の地面
// 対空砲。十字の脚で据えた旋回台に、機関部と長い砲身を左右に1組ずつ載せる
const AA_PARTS = [
	{ key: "base", size: [1.6, 0.24, 1.6], pos: [0, 0.14, 0], rot: [0, 45 * DEG, 0], color: STEEL },
	{ key: "legX", size: [3, 0.16, 0.3], pos: [0, 0.09, 0], color: OLIVE_DARK },
	{ key: "legZ", size: [0.3, 0.16, 3], pos: [0, 0.09, 0], color: OLIVE_DARK },
	{ key: "cradle", mount: "turret", size: [1.24, 1.08, 0.62], pos: [0, 0.78, 0.62], color: OLIVE },
	{ key: "sight", mount: "turret", size: [0.5, 0.36, 0.06], pos: [0, 1.6, 0.86], color: STEEL },
	{ key: "breechR", mount: "gun", size: [0.34, 0.42, 1.5], pos: [0.78, 0, 0.3], color: OLIVE },
	{ key: "breechL", mount: "gun", size: [0.34, 0.42, 1.5], pos: [-0.78, 0, 0.3], color: OLIVE },
	{ key: "barrelR", mount: "gun", size: [0.14, 0.14, 2.3], pos: [0.78, 0, 2.15], rot: [0, 0, 45 * DEG], color: TRACK_BLACK },
	{ key: "barrelL", mount: "gun", size: [0.14, 0.14, 2.3], pos: [-0.78, 0, 2.15], rot: [0, 0, 45 * DEG], color: TRACK_BLACK },
]
// 対戦車砲。2つの車輪と、後ろへ開く2本の脚。防盾は、砲身をはさむ2枚の板を斜めに向ける
const AT_PARTS = [
	{ key: "wheelR", mount: "turret", size: [0.26, 0.92, 0.92], pos: [1.62, 0.47, 0.8], color: TRACK_BLACK },
	{ key: "wheelL", mount: "turret", size: [0.26, 0.92, 0.92], pos: [-0.42, 0.47, 0.8], color: TRACK_BLACK },
	{ key: "trailR", mount: "turret", size: [0.2, 0.22, 2.9], pos: [1.3, 0.34, -0.5], rot: [-9 * DEG, -20 * DEG, 0], color: OLIVE_DARK },
	{ key: "trailL", mount: "turret", size: [0.2, 0.22, 2.9], pos: [0.48, 0.34, -0.5], rot: [-9 * DEG, 3 * DEG, 0], color: OLIVE_DARK },
	{ key: "shieldR", mount: "turret", size: [1.1, 1.15, 0.1], pos: [1.18, 1.22, 1.2], rot: [-10 * DEG, 20 * DEG, 0], color: OLIVE },
	{ key: "shieldL", mount: "turret", size: [1.1, 1.15, 0.1], pos: [0.02, 1.22, 1.2], rot: [-10 * DEG, -20 * DEG, 0], color: OLIVE },
	{ key: "breech", mount: "gun", size: [0.42, 0.44, 0.62], pos: [0, 0, -0.2], color: STEEL },
	{ key: "slide", mount: "gun", size: [0.34, 0.3, 1.7], pos: [0, -0.16, 0.9], color: OLIVE_DARK },
	{ key: "barrel", mount: "gun", size: [0.19, 0.19, 3.5], pos: [0, 0.02, 1.8], rot: [0, 0, 45 * DEG], color: OLIVE },
	{ key: "brake", mount: "gun", size: [0.42, 0.28, 0.4], pos: [0, 0.02, 3.65], color: STEEL },
]
// 重機関銃。三脚に載せ、左に弾薬箱を付ける
const MG_PARTS = [
	{ key: "legF", mount: "turret", size: [0.1, 0.1, 1.24], pos: [0, 0.56, 0.98], rot: [60 * DEG, 0, 0], color: STEEL },
	{ key: "legR", mount: "turret", size: [0.1, 0.1, 1.3], pos: [0.34, 0.56, 0.5], rot: [58 * DEG, 100 * DEG, 0], color: STEEL },
	{ key: "legL", mount: "turret", size: [0.1, 0.1, 1.3], pos: [-0.34, 0.56, 0.5], rot: [58 * DEG, -100 * DEG, 0], color: STEEL },
	{ key: "shield", mount: "gun", size: [0.96, 0.6, 0.06], pos: [0, 0.02, 0.62], rot: [-8 * DEG, 0, 0], color: OLIVE },
	{ key: "gun", mount: "gun", size: [0.2, 0.26, 0.95], pos: [0, 0, 0.15], color: TRACK_BLACK },
	{ key: "ammo", mount: "gun", size: [0.28, 0.3, 0.36], pos: [-0.26, -0.06, 0.2], color: OLIVE_DARK },
	{ key: "barrel", mount: "gun", size: [0.11, 0.11, 1.2], pos: [0, 0.03, 1.15], rot: [0, 0, 45 * DEG], color: STEEL },
]
// 軽戦車。主力戦車よりひと回り小さい、砂色の車体
const SAND_TAN = [150, 132, 92]
const SAND_DARK = [122, 106, 74]
const LIGHT_TANK_PARTS = [
	{ key: "trackR", size: [0.58, 0.84, 4.8], pos: [1.16, 0.44, 0], color: TRACK_BLACK },
	{ key: "trackL", size: [0.58, 0.84, 4.8], pos: [-1.16, 0.44, 0], color: TRACK_BLACK },
	{ key: "hull", size: [1.76, 0.8, 3.8], pos: [0, 0.68, -0.5], color: SAND_DARK },
	{ key: "deck", size: [2.98, 0.52, 3.9], pos: [0, 0.94, -0.55], color: SAND_TAN },
	{ key: "glacis", size: [2, 0.34, 1.8], pos: [0, 0.82, 1.85], rot: [24 * DEG, 0, 0], color: SAND_TAN },
	{ key: "turret", mount: "turret", size: [1.3, 0.64, 1.3], pos: [0, 0.34, 0.25], rot: [0, 45 * DEG, 0], color: SAND_TAN },
	{ key: "bustle", mount: "turret", size: [1.7, 0.56, 1.6], pos: [0, 0.34, -0.55], color: SAND_DARK },
	{ key: "barrel", mount: "gun", size: [0.17, 0.17, 3.2], pos: [0, 0, 2.3], rot: [0, 0, 45 * DEG], color: SAND_DARK },
	{ key: "brake", mount: "gun", size: [0.3, 0.24, 0.42], pos: [0, 0, 3.75], color: STEEL },
]
const LIGHT_TANK_MOUNTS = { turret: [0, 1.18, -0.2], gun: [0, 0.36, 0] }
// 地面と壁を調べる点 [右, 前]。1ブロックの柱も見落とさない間隔で、外周に並べる。length は前後の接地点の間隔
const createTrack = (length, width) => ({
	length, width,
	points: [
		...[-1, 1].flatMap((end) => [-1, -0.5, 0, 0.5, 1].map((side) => [(side * width) / 2, (end * length) / 2])),
		...[-1, 1].flatMap((side) => [-0.255, 0, 0.255].map((part) => [(side * width) / 2, part * length])),
	],
})

// --- 機種 ---
//   group      出撃枠の種類。戦闘機と対地攻撃機は同じ枠を使う
//   crew       席。先頭が操縦席。seat は首の位置、mount は席が乗っている台、leftAct は左クリックで使う武器
//              firstSlot は乗ったときに選ぶスロット（右クリックで使う）。左クリックが無いスマホでは mobileSlot を選ぶ
//   parkedY    駐機中の、地面から中心までの高さ     core  爆発や煙の中心
//   hit        当たり判定の箱 { at 中心, half 半分の長さ }     exits  地上で降りる場所の候補
//   flare      ダメージを軽減する装備     waitForCrew  乗っても、操縦士が加速するまで離陸しない
//   ground     地上の兵器     track  接地点     drive  走りの設定     crushes  土のうや木を踏みつぶす
//   fixed  動かない砲台     mountAt  砲塔や砲身が回る中心     cannon  単発の砲
const AIR_FLARE = { label: "フレア", durationMs: CFG.flareDurationMs, cooldownMs: CFG.flareCooldownMs, mult: CFG.flareDamageMult }
const TANK_SMOKE = { label: "スモーク", durationMs: CFG.tank.smokeMs, cooldownMs: CFG.tank.smokeCooldownMs, mult: CFG.tank.smokeDamageMult }
// 固定砲台に共通の形。fixed は動かず、だれも乗っていなくても消えない
const turretType = (info, crew) => ({
	noun: info.name, group: "turret", ground: true, fixed: true, scale: 1, bulletMult: CFG.turret.bulletDamageMult,
	parkedY: 0, core: [0, 0.9, 0], hit: [{ at: [0, 0.95, 0.1], half: [1.15, 0.95, 1.25] }],
	exits: [[0, 0, -3.2], [0, 0, -2], [2.2, 0, -1.6], [-2.2, 0, -1.6], [2.4, 0, 0], [-2.4, 0, 0]],
	...info,
	crew: [{ role: "射手", seat: [0, 1.6, 0], leftAct: crew.gun ? "gun" : "cannon", firstSlot: 0, ...crew }],
})
const AIR_KEYS = "見ている方向へ自動で飛びます。下を見ても高度は下がりません。W 全速  S 減速・停止  A/D 横移動  スペース 上昇  Shift 下降・着陸"
const TANK_KEYS = "W/A/S/D で、見ている方向を基準に走ります。A と D でその方向へ曲がり、S で下がります"
const PASSENGER_SEATS = [[0.6, 0.35, 1.7], [-0.6, 0.35, 0.9], [0.6, 0.35, -0.4], [-0.6, 0.35, -1.2], [0.6, 0.35, -2.5]]
const TYPES = {
	stealth: {
		name: "ステルス戦闘機", noun: "戦闘機", command: "!jet", group: "jet", scale: CFG.jetScale, hp: CFG.jetHp, modes: airModes(CFG),
		parts: STEALTH_PARTS, parkedY: 0.6, core: [0, 0, 0], hit: [{ at: [0, 0, 0], half: [2.9, 0.9, 4.4] }], blastInset: 2,
		glow: { part: 9, colors: [null, [64, 30, 18], [255, 84, 16]] }, // 噴射口の色。modes と同じ並び
		exhausts: [[0.62, 0, -3.8], [-0.62, 0, -3.8]], wingtips: [[2.95, 0.12, -1.25], [-2.95, 0.12, -1.25]], tailAt: [0, 0.1, -4],
		missile: WEAPONS.missile, missileAt: [1.6, -0.4, 1], bomb: WEAPONS.bomb, bombAt: [0, -0.7, -0.6], flare: AIR_FLARE, exits: [[1.8, 0, 0]],
		crew: [{
			role: "操縦士", seat: SEAT, tools: CFG.tools, views: CFG.views, viewSet: "air", leftAct: "bomb", firstSlot: 2, mobileSlot: 5,
			gun: GUNS.vulcan, muzzles: [[-0.25, -0.1, 4.7], [0.25, -0.1, 4.7]],
			guide: [`ステルス戦闘機に搭乗しました。${AIR_KEYS}`, "左クリック 爆弾（長押しで連続。赤い輪の所に落ちる）   右クリック 追尾ミサイル   G 機銃   R フレア   V 視点   F 降りる"],
		}],
	},
	attacker: {
		name: "対地攻撃機", noun: "対地攻撃機", command: "!jet attacker", group: "jet", scale: CFG.attacker.scale, hp: CFG.attacker.hp, modes: airModes(CFG.attacker),
		parts: ATTACKER_PARTS, parkedY: 0.62, core: [0, 0, 0],
		hit: [{ at: [0, 0.3, 0], half: [1.4, 0.9, 4.2] }, { at: [0, -0.2, 0.3], half: [4.7, 0.4, 1] }, { at: [0, 0.4, -3.5], half: [2, 0.9, 0.8] }],
		exhausts: [[0.92, 0.72, -2.9], [-0.92, 0.72, -2.9]], wingtips: [[4.7, -0.2, -0.4], [-4.7, -0.2, -0.4]], tailAt: [0, 0.6, -3],
		missile: WEAPONS.antiTank, missileAt: [2.6, -0.5, 0.8], bomb: WEAPONS.cluster, bombAt: [0, -0.9, 0], flare: AIR_FLARE, exits: [[1.8, 0, 2.4]],
		crew: [{
			role: "操縦士", seat: [0, 0.42, 1.95], tools: ATTACKER_TOOLS, views: CFG.views, viewSet: "air", leftAct: "bomb", firstSlot: 2, mobileSlot: 5,
			gun: GUNS.gatling, muzzles: [[0, -0.3, 4.4]],
			guide: [`対地攻撃機に搭乗しました。${AIR_KEYS}`, "左クリック クラスター爆弾（赤い輪の所に落ちる）   右クリック 追尾ミサイル   G ガトリング砲   R フレア   V 視点   F 降りる"],
		}],
	},
	transport: {
		name: "輸送機", noun: "輸送機", command: "!transport", group: "transport", scale: CFG.transport.scale, hp: CFG.transport.hp, modes: airModes(CFG.transport),
		parts: TRANSPORT_PARTS, parkedY: 1.3, core: [0, 0, 0], waitForCrew: true,
		hit: [{ at: [0, 0, -0.9], half: [1.4, 1.4, 7.2] }, { at: [0, 1.2, 1.1], half: [7.3, 0.6, 1.4] }, { at: [0, 2.2, -7.1], half: [2.9, 1.8, 1.1] }],
		exhausts: [], wingtips: [[7.2, 1.4, 0], [-7.2, 1.4, 0]], props: [2.9, -2.9, 5.2, -5.2].map((x) => [x, 1.02, 2.95]), tailAt: [0, 0.8, -8],
		door: [0, -0.6, -8.6], flare: AIR_FLARE, exits: [[2.6, 0, -1], [-2.6, 0, -1], [2.6, 0, 3], [-2.6, 0, 3], [0, 0, -9.5]],
		crew: [
			{
				role: "操縦士", seat: [0, 0.35, 3.4], tools: TRANSPORT_TOOLS, views: CFG.views, viewSet: "air", firstSlot: 0,
				guide: [`輸送機の操縦席に乗りました。仲間が乗るのを待ち、W かジャンプキーで離陸します。${AIR_KEYS}`, "R フレア   V 視点   F 降りる。着地して止まると、また仲間を乗せられます"],
			},
			...PASSENGER_SEATS.map((seat) => ({
				role: "乗客", seat, tools: PASSENGER_TOOLS, views: CFG.views, viewSet: "air", firstSlot: 0,
				guide: ["輸送機に乗りました。F キーで、いつでも飛び降りてグライダーで滑空できます。V で視点切替"],
			})),
		],
	},
	tank: {
		name: "主力戦車", noun: "戦車", command: "!tank", group: "tank", ground: true, scale: 1, hp: CFG.tank.hp, bulletMult: CFG.tank.bulletDamageMult,
		drive: CFG.tank, track: createTrack(5.9, 3.3), crushes: true,
		parts: TANK_PARTS, mountAt: TANK_MOUNTS, parkedY: 0, core: [0, 1.1, 0], cannon: { shell: WEAPONS.shell, muzzle: [0, 0, 5.7] },
		hit: [{ at: [0, 0.8, 0.1], half: [1.85, 0.85, 3.4] }, { at: [0, 1.95, -0.3], half: [1.35, 0.75, 1.7] }],
		flare: TANK_SMOKE,
		exits: [[2.7, 0, 0], [-2.7, 0, 0], [0, 0, -4.2], [0, 0, 4.4], [2.7, 0, 2.5], [-2.7, 0, 2.5]],
		crew: [
			{
				role: "操縦手兼砲手", seat: [0.25, 0.99, 0.1], mount: "turret", tools: TANK_TOOLS, views: CFG.tank.views, viewSet: "tank", leftAct: "cannon", firstSlot: 1, mobileSlot: 0,
				gun: GUNS.coax, muzzles: [[0.3, 0.1, 1.7]], gunMount: "gun",
				guide: [`戦車の操縦席に乗りました。${TANK_KEYS}`, "左クリック 主砲   右クリック 機銃   R スモーク   V 視点   F 降りる"],
			},
			{
				role: "車長兼副砲手", seat: [-0.6, 1.39, -0.55], mount: "turret", exposed: true, tools: COMMANDER_TOOLS, views: CFG.tank.views, viewSet: "tank", leftAct: "gun", firstSlot: 0,
				gun: GUNS.heavy, muzzles: [[0, 0.02, 1.9]], gunMount: "mg",
				guide: ["戦車の車長席に乗りました。クリック長押しで、見ている方向へ重機関銃を撃てます。V 視点   F 降りる"],
			},
		],
	},
	lightTank: {
		name: "軽戦車", noun: "軽戦車", command: "!tank light", group: "tank", ground: true, scale: 1, hp: CFG.lightTank.hp, bulletMult: CFG.lightTank.bulletDamageMult,
		drive: CFG.lightTank, track: createTrack(4.7, 2.7), crushes: true,
		parts: LIGHT_TANK_PARTS, mountAt: LIGHT_TANK_MOUNTS, parkedY: 0, core: [0, 1, 0], cannon: { shell: WEAPONS.lightShell, muzzle: [0, 0, 4] },
		hit: [{ at: [0, 0.7, 0.1], half: [1.55, 0.75, 2.7] }, { at: [0, 1.7, -0.4], half: [1, 0.65, 1.3] }],
		flare: TANK_SMOKE,
		exits: [[2.4, 0, 0], [-2.4, 0, 0], [0, 0, -3.6], [0, 0, 3.8], [2.4, 0, 2], [-2.4, 0, 2]],
		crew: [{
			role: "操縦手兼砲手", seat: [0.2, 0.92, 0], mount: "turret", tools: LIGHT_TANK_TOOLS, views: CFG.tank.views, viewSet: "tank", leftAct: "cannon", firstSlot: 1, mobileSlot: 0,
			gun: GUNS.coax, muzzles: [[0.24, 0.08, 1.3]], gunMount: "gun",
			guide: [`軽戦車に乗りました。${TANK_KEYS}`, "左クリック 速射砲   右クリック 機銃   R スモーク   V 視点   F 降りる"],
		}],
	},
	aa: turretType({
		name: "対空砲", hp: CFG.turret.aa.hp, parts: AA_PARTS, mountAt: { turret: [0, 0, 0], gun: [0, 1.3, 0.3] },
		aim: { turn: 4.5, low: -0.2, high: 1.45 }, status: "航空機に特効",
	}, {
		tools: turretTools({ act: "gun", item: "Ammo", name: "35mm対空機関砲", desc: "右クリック長押しで連射。航空機に大ダメージ" }),
		views: OPEN_VIEWS, viewSet: "turret", gun: GUNS.antiAir, muzzles: [[0.78, 0, 3.3], [-0.78, 0, 3.3]], gunMount: "gun",
		guide: ["対空砲につきました。飛んでいる敵機に照準を合わせ、クリック長押しで連射します。V 視点   F 離れる"],
	}),
	at: turretType({
		name: "対戦車砲", hp: CFG.turret.at.hp, parts: AT_PARTS, mountAt: { turret: [0, 0, 0], gun: [0.6, 1.12, 0.6] },
		aim: { turn: 1.8, low: -0.45, high: 0.35 }, cannon: { shell: WEAPONS.fieldGun, muzzle: [0, 0, 3.9] },
	}, {
		tools: turretTools({ act: "cannon", item: "Siege Core", name: "対戦車砲", desc: "右クリックで発射。戦車に大ダメージ。装填に4秒かかる" }),
		views: OPEN_VIEWS, viewSet: "turret",
		guide: ["対戦車砲につきました。敵の戦車に照準を合わせ、クリックで撃ちます。装填に時間がかかります。V 視点   F 離れる"],
	}),
	mg: turretType({
		name: "重機関銃", hp: CFG.turret.mg.hp, parts: MG_PARTS, mountAt: { turret: [0, 0, 0], gun: [0, 1.28, 0.6] },
		aim: { turn: 9, low: -0.6, high: 0.6 }, status: "歩兵の足止め向け",
	}, {
		tools: turretTools({ act: "gun", item: "Ammo", name: "重機関銃", desc: "右クリック長押しで連射" }),
		views: BUNKER_VIEWS, viewSet: "bunker", exposed: true, gun: GUNS.nest, muzzles: [[0, 0, 1.75]], gunMount: "gun",
		guide: ["重機関銃につきました。銃眼から、クリック長押しで連射します。V 視点   F 離れる"],
	}),
}

const EYE_HEIGHT = 1.5
const NECK_HEIGHT = 1.57 // プレイヤーの足元から首までの高さ（ゲーム画面の写真から計測）
// ゲーム側の回転は、縦とロールの向きがこのコードの計算と逆（ゲーム画面の写真と照合して確認済み）
const ROT_SIGN = [-1, 1, -1]
const MAX_ROLL = 1 // 旋回で機体を傾ける最大の角度（ラジアン）。大きいほど操縦者の体が座席からはみ出す
const TAKEOFF_SPEED = 5 // 離陸直後に最低限上昇する速さ
const HOLD_GAP_MS = 260 // この間隔以内の右クリックは「押しっぱなし」とみなす
const LEFT_HOLD_MS = 15000 // 左クリックを押しっぱなしにして撃ち続けられる時間
const TOOL_COUNT = 7 // 操縦アイテムを置く可能性があるスロットの数
const DB_BACKUP = "jetBackup"
const DB_ENTITIES = "jetEntities"
// 操縦中に書き換え、降機時に元へ戻すクライアントオプション
const OPTION_KEYS = [
	"gravityMultiplier",
	"fallDamage",
	"airFrictionScale",
	"airAccScale",
	"inventoryItemsMoveable",
	"cameraPositionOffset",
	"maxPlayerZoom",
	"cameraTint",
	"airJumpCount",
	"jumpAmount",
	"RightInfoText",
	"middleTextLower",
	"customButtons",
]
// 有効だと操縦を邪魔するので、操縦中だけ切るオプション。ジャンプ2回でゲーム側の飛行に切り替わるのと、
// 左クリックで撃つたびに近くのブロックを掘ってしまうのを防ぐ
const OFF_KEYS = ["creative", "canFly", "canChange"]
const GLIDER_KEYS = ["fallDamage", "inventoryItemsMoveable"] // グライダーで降りている間も維持する
// 乗っている間に使うキー。id の後ろの部分は CFG.keys の名前
const BUTTON_PREFIX = "ride_"
const rideButton = (key, icon, description) => ({ id: BUTTON_PREFIX + key, icon, keycode: CFG.keys[key], description })
const buttonsFor = ({ ground, fixed, flare, bomb }, index) => {
	const drives = index === 0 && !fixed
	return [
		...(drives ? [
			rideButton("forward", "arrow-up", ground ? "前へ" : "全速"),
			rideButton("back", "caret-down", ground ? "後ろへ" : "減速・停止"),
			rideButton("left", "arrow-left", "左へ"),
			rideButton("right", "arrow-right", "右へ"),
			...(ground ? [] : [rideButton("up", "arrow-up-from-line", "上昇")]),
			...(bomb ? [rideButton("gun", "Ammo", "機銃")] : []),
			rideButton("flare", ground ? "Coal" : "Radiant Spark", flare.label),
		] : []),
		rideButton("view", "Focus Lens", "視点切替"),
		rideButton("exit", "Cotton", fixed ? "離れる" : "降りる"),
		rideButton("help", "fa-solid fa-circle-question", "操作ガイド"),
	]
}

// ============================================================================
// 2. 状態
// ============================================================================
const jets = new Set() // 出ている機体・戦車・砲台。state は parked / active / wreck / removed
let turretSites = [] // 固定砲台の置き場所 { type, pos, yaw, team, jet, rebuildAt }
const riders = new Map() // プレイヤーID -> 乗員 { pid, jet, index, crew, ... }
const partJet = new Map() // メッシュID -> 機体
const projectiles = new Set() // 飛んでいる弾と爆弾
const bursts = [] // クラスター爆弾の、これから起きる爆発 { at, point, shot }
const gliders = new Map() // プレイヤーID -> { startedAt, until, opts, slots }
const altInput = new Map() // プレイヤーID -> { at, slot }
const lastSummonAt = new Map()
const lastView = new Map() // プレイヤーID -> 最後に選んだ視点 { air, tank }。次に乗ったときも使う
const hiddenHelp = new Set() // 操作ガイドを消している人。次に乗ったときも消したままにする
const joinChecks = [] // 参加直後に操縦アイテムの残りを片付ける予約
const liveEntities = new Set() // このコードが作って、まだ消していないエンティティ
let entitiesDirty = false
let entitiesSavedAt = 0
let tickCount = 0
let targetCache = null
let targetCacheTick = -1
let loggedErrors = 0

// ============================================================================
// 3. 汎用関数
// ============================================================================
// 同じ失敗が毎tick流れてチャットを埋めないよう、記録は最初の数件だけにする
const logError = (e) => {
	if (loggedErrors < 5) {
		loggedErrors++
		api.log("[JET] " + (e && e.message ? e.message : e))
	}
}
// 失敗しても全体を止めない呼び出し。後片付けの途中で例外が出ても残りを続けるために使う
const safe = (fn, fallback) => {
	try {
		return fn()
	} catch (e) {
		logError(e)
		return fallback
	}
}
// チーム戦の World Code が公開している関数を呼ぶ。無ければ undefined（単体でも動く）
const askWar = (name, ...args) => {
	const fn = globalThis[name]
	return typeof fn === "function" ? safe(() => fn(...args), undefined) : undefined
}
const isAlly = (a, b) => {
	const team = a && b && a !== b ? askWar("getWarTeam", a) : null
	return !!team && team === askWar("getWarTeam", b)
}
// 機体は、召喚した人のチームの物として扱う。持ち主が降りたり抜けたりしても変わらない
const isAllyJet = (id, jet) => !!id && !!jet.team && askWar("getWarTeam", id) === jet.team
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const add = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const len = (a) => Math.sqrt(dot(a, a))
const norm = (a, fallback) => {
	const l = len(a)
	return l > 1e-6 ? [a[0] / l, a[1] / l, a[2] / l] : fallback
}
const jitter = (d, amount) => norm(d.map((v) => v + (Math.random() - 0.5) * 2 * amount), d)

// 回転行列は R = Ry(yaw) * Rx(pitch) * Rz(roll)。正のピッチで機首が下がる
const eulerToMat = (x, y, z) => {
	const cx = Math.cos(x), sx = Math.sin(x)
	const cy = Math.cos(y), sy = Math.sin(y)
	const cz = Math.cos(z), sz = Math.sin(z)
	return [
		cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
		cx * sz, cx * cz, -sx,
		-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
	]
}
const matMul = (a, b) => {
	const r = new Array(9)
	for (let i = 0; i < 3; i++) {
		for (let j = 0; j < 3; j++) {
			r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]
		}
	}
	return r
}
const matVec = (m, v) => [
	m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
	m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
	m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
]
const matTVec = (m, v) => [
	m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
	m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
	m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
]
const matToEuler = (m) => [
	-Math.asin(clamp(m[5], -1, 1)),
	Math.atan2(m[2], m[8]),
	Math.atan2(m[3], m[4]),
]
// 角度が +180度 と -180度 の境目で一回転して見えないよう、前回値に近い表現へそろえる
const nearAngle = (a, prev) => a + Math.round((prev - a) / (Math.PI * 2)) * Math.PI * 2

for (const type of Object.values(TYPES)) {
	type.mats = type.parts.map((p) => {
		const m = p.rot ? eulerToMat(...p.rot) : null
		return m && p.spin ? matMul(m, eulerToMat(...p.spin)) : m
	})
	type.reach = Math.max(...type.hit.map(({ at, half }) => Math.abs(at[2]) + half[2])) * type.scale // 中心から先端まで
}

// from から dir 方向に maxDist まで進み、最初の固体ブロックまでの距離を返す（無ければ -1）
const blockDistance = (from, dir, maxDist) => {
	const cell = from.map(Math.floor)
	const step = dir.map((d) => (d > 0 ? 1 : -1))
	const delta = dir.map((d) => (Math.abs(d) < 1e-9 ? Infinity : Math.abs(1 / d)))
	const next = dir.map((d, i) =>
		Math.abs(d) < 1e-9 ? Infinity : (d > 0 ? cell[i] + 1 - from[i] : from[i] - cell[i]) * delta[i],
	)
	let t = 0
	while (t <= maxDist) {
		if (api.getBlockSolidity(cell[0], cell[1], cell[2])) {
			return t
		}
		const axis = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : next[1] < next[2] ? 1 : 2
		t = next[axis]
		next[axis] += delta[axis]
		cell[axis] += step[axis]
	}
	return -1
}

// 線分 from + dir * [0, maxDist] と、足元 feet から高さ h の縦線との最短距離が r 以下なら距離を返す
const hitLifeform = (from, dir, maxDist, feet, h, r) => {
	const rel = sub(feet, from)
	let y = h / 2
	let t = 0
	for (let i = 0; i < 3; i++) {
		t = clamp(dir[0] * rel[0] + dir[1] * (rel[1] + y) + dir[2] * rel[2], 0, maxDist)
		y = clamp(dir[1] * t - rel[1], 0, h)
	}
	const d = [dir[0] * t - rel[0], dir[1] * t - rel[1] - y, dir[2] * t - rel[2]]
	return dot(d, d) <= r * r ? t : -1
}

// 機体の傾きに合わせた箱との交差判定。当たらなければ -1
const hitJet = (from, dir, maxDist, jet, grow) => {
	const { hit, scale } = jet.type
	const origin = matTVec(jet.mat, sub(from, jet.center))
	const d = matTVec(jet.mat, dir)
	let best = -1
	for (const { at, half } of hit) {
		let near = 0
		let far = best >= 0 ? best : maxDist
		for (let i = 0; i < 3 && near <= far; i++) {
			const o = origin[i] - at[i] * scale
			const h = half[i] * scale + grow
			if (Math.abs(d[i]) < 1e-9) {
				far = Math.abs(o) > h ? -1 : far
				continue
			}
			const a = (-h - o) / d[i]
			const b = (h - o) / d[i]
			near = Math.max(near, Math.min(a, b))
			far = Math.min(far, Math.max(a, b))
		}
		if (near <= far) {
			best = near
		}
	}
	return best
}
// 爆心から機体の表面までの距離
const blastDistance = (point, jet) => {
	const { hit, scale, blastInset } = jet.type
	if (blastInset !== undefined) {
		return Math.max(0, len(sub(jet.center, point)) - blastInset * scale)
	}
	const local = matTVec(jet.mat, sub(point, jet.center))
	return Math.min(...hit.map(({ at, half }) => len(local.map((v, i) => Math.max(0, Math.abs(v - at[i] * scale) - half[i] * scale)))))
}

const sound = (name, volume, rate, pos, dist) =>
	api.broadcastSound(name, volume, rate, { playerIdOrPos: pos, maxHearDist: dist, refDistance: 10 })

const particles = (o) =>
	api.playParticleEffect({
		texture: o.texture || "square_particle",
		pos1: o.pos1,
		pos2: o.pos2 || o.pos1,
		dir1: o.dir1,
		dir2: o.dir2 || o.dir1,
		minLifeTime: o.life[0],
		maxLifeTime: o.life[1],
		minEmitPower: o.power[0],
		maxEmitPower: o.power[1],
		minSize: o.size[0],
		maxSize: o.size[1],
		manualEmitCount: o.count,
		gravity: o.gravity || [0, 0, 0],
		colorGradients: o.colors,
		velocityGradients: [{ timeFraction: 0, factor: 1, factor2: 1 }],
		blendMode: o.blend === undefined ? 1 : o.blend,
		hideDist: CFG.hideDist,
	})
const box = (c, r) => [c.map((v) => v - r), c.map((v) => v + r)]

const FIRE_COLORS = [
	{ timeFraction: 0, minColor: [255, 240, 170, 1], maxColor: [255, 200, 90, 1] },
	{ timeFraction: 0.4, minColor: [255, 120, 20, 0.9], maxColor: [255, 70, 10, 0.9] },
	{ timeFraction: 1, minColor: [70, 60, 60, 0], maxColor: [110, 100, 100, 0] },
]
// アフターバーナーの芯。青白く短く光らせ、その外側に FIRE_COLORS の炎を重ねる
const BURNER_CORE_COLORS = [
	{ timeFraction: 0, minColor: [215, 230, 255, 1], maxColor: [170, 200, 255, 1] },
	{ timeFraction: 1, minColor: [255, 170, 90, 0], maxColor: [255, 130, 60, 0] },
]
const VAPOR_COLORS = [
	{ timeFraction: 0, minColor: [245, 248, 255, 0.45], maxColor: [225, 235, 250, 0.45] },
	{ timeFraction: 1, minColor: [240, 245, 255, 0], maxColor: [225, 235, 250, 0] },
]
const SMOKE_COLORS = [
	{ timeFraction: 0, minColor: [225, 225, 225, 0.8], maxColor: [170, 170, 170, 0.8] },
	{ timeFraction: 1, minColor: [120, 120, 120, 0], maxColor: [90, 90, 90, 0] },
]
const DARK_SMOKE_COLORS = [
	{ timeFraction: 0, minColor: [70, 70, 70, 0.9], maxColor: [35, 35, 35, 0.9] },
	{ timeFraction: 1, minColor: [30, 30, 30, 0], maxColor: [20, 20, 20, 0] },
]
const WHITE_SMOKE_COLORS = [
	{ timeFraction: 0, minColor: [250, 250, 250, 0.95], maxColor: [225, 228, 230, 0.95] },
	{ timeFraction: 0.7, minColor: [235, 238, 240, 0.8], maxColor: [215, 218, 222, 0.8] },
	{ timeFraction: 1, minColor: [225, 228, 230, 0], maxColor: [205, 208, 212, 0] },
]
const DUST_COLORS = [
	{ timeFraction: 0, minColor: [150, 128, 96, 0.8], maxColor: [120, 102, 78, 0.8] },
	{ timeFraction: 1, minColor: [140, 122, 96, 0], maxColor: [115, 100, 80, 0] },
]
const PROP_COLORS = [{ timeFraction: 0, minColor: [70, 74, 78, 0.5], maxColor: [110, 114, 118, 0.35] }]
const TRACER_COLORS = [{ timeFraction: 0, minColor: [255, 235, 140, 1], maxColor: [255, 190, 70, 1] }]
const FLARE_COLORS = [
	{ timeFraction: 0, minColor: [255, 255, 235, 1], maxColor: [255, 230, 150, 1] },
	{ timeFraction: 1, minColor: [255, 140, 40, 0], maxColor: [255, 90, 20, 0] },
]

const SIGHT_COLORS = [{ timeFraction: 0, minColor: [255, 70, 50, 1], maxColor: [255, 70, 50, 1] }]

const explosionEffect = (pos, scale) => {
	const [lo, hi] = box(pos, 0.6 * scale)
	particles({
		pos1: lo, pos2: hi, dir1: [-1, -0.6, -1], dir2: [1, 1.2, 1], life: [0.3, 0.8],
		power: [4 * scale, 11 * scale], size: [0.6 * scale, 1.5 * scale], count: 60, colors: FIRE_COLORS,
	})
	particles({
		texture: "pixel_puff_6", pos1: lo, pos2: hi, dir1: [-1, 0, -1], dir2: [1, 1.5, 1], life: [0.8, 1.8],
		power: [2 * scale, 5 * scale], size: [0.9 * scale, 2 * scale], count: 35, colors: DARK_SMOKE_COLORS,
	})
	sound("cannonFire1", 1, 0.7, pos, 120)
	sound("firecracker2", 0.8, 0.5, pos, 120)
}

// ============================================================================
// 4. エンティティの作成と削除（400個の枠を漏らさないための管理）
// ============================================================================
const track = (id) => {
	liveEntities.add(id)
	entitiesDirty = true
	return id
}
// 日陰の面が真っ黒につぶれないよう、色の一部を自分で光る分に回す
const shade = (color) => ({
	diffuseColor: color.map((v) => Math.round(v * 0.6)),
	emissiveColor: color.map((v) => Math.round(v * 0.45)),
})
const createBox = (opts) => {
	const id = api.attemptCreateMeshEntity("Box", Object.assign({ hideDist: CFG.hideDist }, opts))
	return id === null || id === undefined ? null : track(id)
}
// 中心が pos に来るように箱を置く。ゲーム側の位置の基準は箱の底面なので、高さの半分だけ下げる
// ブロックそのものの見た目をした部品。作れなければ null
const createBlock = (blockName, size) => {
	const id = safe(() => api.attemptCreateMeshEntity("BloxdBlock", { blockName, size, hideDist: CFG.hideDist }), null)
	return id === null || id === undefined ? null : track(id)
}
const placeBox = (id, pos, height, rot) => {
	api.setPosition(id, pos[0], pos[1] - height / 2, pos[2])
	api.setEntityRotation(id, rot[0] * ROT_SIGN[0], rot[1] * ROT_SIGN[1], rot[2] * ROT_SIGN[2])
}
const deleteEntity = (id, isAudio) => {
	if (id === null) {
		return
	}
	partJet.delete(id)
	askWar("dropWarLabel", id)
	safe(() => (isAudio ? api.deleteAudioEntity(id) : api.deleteMeshEntity(id)))
	liveEntities.delete(id)
	entitiesDirty = true
}

// World Code を保存し直すと、変数は消えるのにメッシュだけ残ることがある。
// 作成済みIDをロビーDBに控えておき、次の起動時に消す。
const saveEntityList = (now) => {
	entitiesDirty = false
	entitiesSavedAt = now
	safe(() => {
		if (liveEntities.size === 0) {
			api.deleteLobbyDbValue(DB_ENTITIES)
		} else {
			api.setLobbyDbValue(DB_ENTITIES, JSON.stringify({ t: now, ids: [...liveEntities] }))
		}
	})
}
const cleanUpAfterReload = (now) => {
	const raw = safe(() => api.getLobbyDbValue(DB_ENTITIES), null)
	if (raw) {
		const saved = safe(() => JSON.parse(raw), null)
		// 古い記録は別の起動のもので、IDが別の物を指しうるので使わない
		if (saved && Array.isArray(saved.ids) && now - saved.t < 180000) {
			for (const id of saved.ids) {
				if (!safe(() => api.deleteMeshEntity(id), false)) {
					safe(() => api.deleteAudioEntity(id))
				}
			}
		}
		saveEntityList(now)
	}
	for (const pid of api.getPlayerIds()) {
		restoreFromBackup(pid, true)
	}
}

// ============================================================================
// 5. 持ち物とオプションの退避・復元
// ============================================================================
const isTool = (item) => !!(item && item.attributes && item.attributes.customAttributes && item.attributes.customAttributes.jetTool)

const saveBackup = (pid, backup) => safe(() => api.setPlayerDbValue(pid, DB_BACKUP, JSON.stringify(backup)))
const clearBackup = (pid) => safe(() => api.deletePlayerDbValue(pid, DB_BACKUP))

const restoreSlots = (pid, slots) => {
	for (let i = 0; i < TOOL_COUNT; i++) {
		safe(() => {
			const current = api.getItemSlot(pid, i)
			const saved = slots[i]
			if (!current || isTool(current)) {
				if (saved) {
					api.setItemSlot(pid, i, saved.name, saved.amount, saved.attributes)
				} else if (current) {
					api.setItemSlot(pid, i, "Air")
				}
			} else if (saved) {
				api.giveItem(pid, saved.name, saved.amount, saved.attributes)
			}
		})
	}
}
const restoreOptions = (pid, opts, keys) => {
	for (const key of keys) {
		const value = opts[key]
		if (value === undefined) {
			continue // 控えていない＝書き換えていない
		}
		safe(() => {
			if (value === null) {
				api.setClientOptionToDefault(pid, key)
			} else {
				api.setClientOption(pid, key, value)
			}
		})
	}
}
// 飛行中にコード更新・切断があったプレイヤーの後始末
const restoreFromBackup = (pid, withOptions) => {
	const raw = safe(() => api.getPlayerDbValue(pid, DB_BACKUP), null)
	if (!raw) {
		return
	}
	const backup = safe(() => JSON.parse(raw), null)
	if (backup) {
		let hasTool = false
		for (let i = 0; i < TOOL_COUNT; i++) {
			hasTool = hasTool || isTool(safe(() => api.getItemSlot(pid, i), null))
		}
		// 操縦アイテムが残っていなければ復元済み。二重に渡さない
		if (hasTool) {
			restoreSlots(pid, backup.slots || [])
		}
		if (withOptions) {
			restoreOptions(pid, backup.opts || {}, [...OPTION_KEYS, ...OFF_KEYS])
			resetPilotLook(pid)
			safe(() => api.preventFallDamageNextGrounding(pid))
		}
	}
	clearBackup(pid)
}
const resetPilotLook = (pid) => {
	safe(() => api.setPlayerPose(pid, "standing"))
	safe(() => api.setCameraZoom(pid, api.getClientOption(pid, "playerZoom") || 0))
	if (CFG.hidePilot) {
		safe(() => api.setTargetedPlayerSettingForEveryone(pid, "opacity", 1, true))
		safe(() => api.setPlayerOpacityForOnePlayer(pid, pid, 1))
	}
}

// ============================================================================
// 6. 機体
// ============================================================================
// MODERN WARFARE があれば、見る人が選んだ言語に置き換える。訳は最後の TEXTS にある
const localize = (pid, value) => (typeof globalThis.localizeWar === "function" ? globalThis.localizeWar(pid, value) : value)
const setPrompt = (id, text) => {
	if (typeof globalThis.setWarLabel === "function") {
		globalThis.setWarLabel(id, "interactionPrompt", text)
	} else {
		api.setTargetedPlayerSettingForEveryone(id, "interactionPrompt", text, true)
	}
}
const say = (pid, text, color) => safe(() => api.sendMessage(pid, localize(pid, text), { color: color || "#9fd8ff" }))
const crewOf = (jet) => jet.crew.filter(Boolean)

const partOpts = (jet, index, tint) => {
	const { size, color } = jet.type.parts[index]
	const [width, height, depth] = size.map((v) => v * jet.type.scale)
	return { width, height, depth, hideDist: CFG.hideDist, ...(tint ? { diffuseColor: tint, emissiveColor: tint } : shade(color)) }
}

// 風防の濃さ。飛行中は、ほかの人から見ると操縦者の体が遅れて機体の外に見えてしまうので体を隠し、
// 空の座席が目立たないよう風防も濃くする。操縦者本人には showPartTo で透けたまま見せる
const tintPart = (jet, index) => {
	const { opacity, flyingOpacity } = jet.type.parts[index]
	if (opacity) {
		safe(() => api.setPlayerOpacity(jet.parts[index].id, jet.pilot ? flyingOpacity : opacity))
	}
}
const createPart = (jet, index) => {
	const id = createBox(partOpts(jet, index, null))
	if (id === null) {
		return false
	}
	jet.parts[index] = { id, rot: [0, 0, 0] }
	partJet.set(id, jet)
	tintPart(jet, index)
	setPartInteraction(jet, id)
	for (const m of crewOf(jet)) {
		if (isCockpit(m) || jet.type.parts[index].opacity) {
			showPartTo(m, index, !isCockpit(m))
		}
	}
	return true
}
// 一人称では自分の機体が画面をふさぐので、本人にだけ見えなくする
const viewOf = (m) => m.crew.views[m.view]
const isCockpit = (m) => viewOf(m).zoom <= 0
const showPartTo = (m, index, visible) => {
	const p = m.jet.parts[index]
	if (p) {
		safe(() => api.setPlayerOpacityForOnePlayer(m.pid, p.id, visible ? m.jet.type.parts[index].opacity || 1 : 0))
	}
}
const showJetTo = (m, visible) => m.jet.type.parts.forEach((_, index) => showPartTo(m, index, visible))

const hasFreeSeat = (jet) => jet.state === "parked" || (jet.state === "active" && jet.crew.length > 1 && jet.crew.includes(null))
// 空席があれば右クリックで乗れる。操縦中は敵から撃てるが、乗員の照準は自機に吸われない
const setPartInteraction = (jet, id) => {
	safe(() => {
		const open = hasFreeSeat(jet)
		api.setTargetedPlayerSettingForEveryone(id, "canAttack", jet.state !== "wreck", true)
		api.setTargetedPlayerSettingForEveryone(id, "interactable", open, true)
		if (open) {
			setPrompt(id, jet.type.noun + (jet.type.fixed ? "を使う" : "に乗る"))
		}
		for (const m of crewOf(jet)) {
			api.setOtherEntitySettings(m.pid, id, { canAttack: false, interactable: false })
		}
	})
}
const refreshInteraction = (jet) => {
	jet.parts.forEach((p, index) => {
		if (p) {
			tintPart(jet, index)
			setPartInteraction(jet, p.id)
			if (jet.type.parts[index].opacity) {
				crewOf(jet).forEach((m) => showPartTo(m, index, !isCockpit(m)))
			}
		}
	})
}

// 部品や席が乗っている台の向きと位置。指定が無ければ機体そのもの
const NO_OFFSET = [0, 0, 0]
const mountOf = (jet, mount) => (mount ? jet.mounts[mount] : { mat: jet.mat, at: NO_OFFSET })
// 機体の座標を、機体の中心からのずれに直す
const offsetOf = (jet, local, mount) => {
	const { mat, at } = mountOf(jet, mount)
	return add(at, matVec(mat, local), jet.type.scale)
}
// いま描いている機体の上の点
const pointOn = (jet, local, mount) => add(jet.drawn, offsetOf(jet, local, mount), 1)
const coreOf = (jet) => add(jet.center, offsetOf(jet, jet.type.core), 1)
const seatNeck = (m, origin) => add(origin, offsetOf(m.jet, m.crew.seat, m.crew.mount), 1)

// 操縦者の首が座席に来るように、機体の中心を決める。機体は操縦者の首を軸に傾く
const seatPilot = (jet) => {
	jet.center = add(jet.neck, offsetOf(jet, jet.type.crew[0].seat), -1)
}

const placeJet = (jet) => {
	const { parts, mats, scale } = jet.type
	const origin = jet.state === "active" ? add(jet.center, jet.lead, 1) : jet.center
	jet.drawn = origin
	for (let i = 0; i < parts.length; i++) {
		const p = jet.parts[i]
		if (!p) {
			continue
		}
		const { mat } = mountOf(jet, parts[i].mount)
		const euler = matToEuler(mats[i] ? matMul(mat, mats[i]) : mat)
		for (let k = 0; k < 3; k++) {
			p.rot[k] = nearAngle(euler[k], p.rot[k])
		}
		placeBox(p.id, pointOn(jet, parts[i].pos, parts[i].mount), parts[i].size[1] * scale, p.rot)
	}
	if (jet.audio !== null) {
		api.setPosition(jet.audio, origin[0], origin[1], origin[2])
	}
}

const removeAudio = (jet) => {
	deleteEntity(jet.audio, true)
	jet.audio = null
}
const removeJet = (jet) => {
	for (const m of crewOf(jet)) {
		releaseRider(m, "none", api.now()) // 残っている乗員がいれば、必ず先に解放する
	}
	if (jets.delete(jet) && jet.state !== "wreck" && !jet.type.fixed) {
		askWar("onWarJetLost", jet.owner, false, jet.type.group)
	}
	jet.state = "removed"
	for (let i = 0; i < jet.parts.length; i++) {
		if (jet.parts[i]) {
			deleteEntity(jet.parts[i].id, false)
			jet.parts[i] = null
		}
	}
	removeAudio(jet)
}

// 足元付近の地面の高さを探す
const findGroundY = (x, y, z) => {
	const bx = Math.floor(x)
	const bz = Math.floor(z)
	for (let by = Math.floor(y) + 3; by >= Math.floor(y) - 6; by--) {
		if (api.getBlockSolidity(bx, by, bz) && !api.getBlockSolidity(bx, by + 1, bz)) {
			return by + 1
		}
	}
	return y
}

// 近くにある、空席のある味方の機体
const findNearby = (pid, type) => {
	const pos = api.getPosition(pid)
	let best = null
	for (const jet of jets) {
		const dist = len(sub(jet.center, pos))
		if (jet.type === type && hasFreeSeat(jet) && !isEnemyJet(pid, jet) && dist <= CFG.boardRange + type.reach && (!best || dist < best.dist)) {
			best = { jet, dist }
		}
	}
	return best && best.jet
}
const isEnemyJet = (pid, jet) => askWar("getWarTeam", pid) !== jet.team

// pad を渡すと、本人の前ではなく滑走路など決まった場所 { spots, dir } に出す。spots は候補の位置の一覧
const summon = (pid, typeId, now, pad) => {
	const type = TYPES[typeId]
	const { noun, group } = type
	if (riders.has(pid)) {
		say(pid, "すでに搭乗中です。降りるには !eject")
		return
	}
	if (!api.isAlive(pid)) {
		return
	}
	const pos = api.getPosition(pid)
	for (const jet of jets) {
		if (jet.owner === pid && jet.state === "parked" && jet.type.group === group && crewOf(jet).length === 0) {
			if (jet.type === type && len(sub(jet.center, pos)) <= CFG.boardRange + type.reach) {
				boardJet(pid, jet, now)
				return
			}
			removeJet(jet)
		}
	}
	// 複数人で乗る機体は、近くの味方の物に空席があればそこへ乗る
	const shared = type.crew.length > 1 && !pad ? findNearby(pid, type) : null
	if (shared) {
		boardJet(pid, shared, now)
		return
	}
	if (now - (lastSummonAt.get(pid) || 0) < CFG.summonCooldownMs) {
		say(pid, "少し待ってから召喚してください", "#ffcf6b")
		return
	}
	const limitOf = ({ ground }) => (ground ? "maxTanks" : "maxJets")
	const count = [...jets].filter((jet) => !jet.type.fixed && limitOf(jet.type) === limitOf(type)).length
	if (count >= CFG[limitOf(type)]) {
		say(pid, `ワールド内の${noun}が上限に達しています`, "#ff8f8f")
		return
	}
	const team = askWar("getWarTeam", pid)
	if (team && [...jets].some((jet) => jet.owner === pid && jet.state === "active" && jet.type.group === group)) {
		say(pid, `あなたが出した${noun}を、味方が使っています`, "#ffcf6b")
		return
	}
	if (askWar("canSpawnWarJet", pid, group, typeId) === false) {
		say(pid, askWar("getWarJetRefusal", pid, group, typeId) || `今は${noun}を出撃できません`, "#ffcf6b")
		return
	}
	const dir = (pad && pad.dir) || api.getPlayerFacingInfo(pid).dir
	const flat = norm([dir[0], 0, dir[2]], [0, 0, 1])
	const yaw = Math.atan2(flat[0], flat[2])
	const spots = pad ? pad.spots : [0, 1, -1, 2].map((turn) => {
		const angle = yaw + (turn * Math.PI) / 2
		return add(pos, [Math.sin(angle), 0, Math.cos(angle)], type.reach + 1.54)
	})
	const stand = type.ground ? findTankSpot(type, spots, yaw) : { spot: spots[0], y: findGroundY(spots[0][0], spots[0][1], spots[0][2]) }
	if (!stand) {
		say(pid, pad ? "出撃する場所がふさがっています。前の車両がどくまで待ってください" : `ここには${noun}を出せる広さがありません。平らな開けた場所で使ってください`, "#ffcf6b")
		return
	}
	const center = [stand.spot[0], stand.y + type.parkedY * type.scale, stand.spot[2]]
	const jet = createVehicle(type, { owner: pid, team, center, yaw, tops: stand.tops, parkedUntil: now + CFG.parkedDespawnMs })
	if (!jet) {
		say(pid, "メッシュの上限に達しているため召喚できません", "#ff8f8f")
		return
	}
	askWar("onWarJetSpawned", pid, group)
	lastSummonAt.set(pid, now)
	sound("carEngineStart", 0.6, 0.8, jet.center, 40)
	say(pid, `${noun}を召喚しました。機体を右クリック、または近くでもう一度 ${type.command} で搭乗`)
}
// 無人の機体を1つ置く。メッシュの上限で部品がそろわなければ、作った分を消して null を返す
const createVehicle = (type, { owner, team, center, yaw, tops, parkedUntil }) => {
	const jet = {
		type,
		owner,
		team,
		crew: new Array(type.crew.length).fill(null),
		pilot: null, // 操縦席にいる人のID
		state: "parked",
		hp: type.hp,
		bombs: type.bomb ? type.bomb.load : 0,
		center,
		lead: [0, 0, 0],
		vel: [0, 0, 0],
		speed: 0,
		forward: [Math.sin(yaw), 0, Math.cos(yaw)],
		yaw,
		roll: 0,
		mat: eulerToMat(0, yaw, 0),
		parts: new Array(type.parts.length).fill(null),
		audio: null,
		parkedUntil,
		rebuildAt: 0,
		errors: 0,
		lastBlast: null,
	}
	if (type.ground) {
		Object.assign(jet, { tops, pitch: 0, fall: 0, turretYaw: 0, gunPitch: 0, mgYaw: 0, mgPitch: 0, recoil: 0, settled: false })
		updateMounts(jet)
	}
	for (let i = 0; i < type.parts.length; i++) {
		if (!createPart(jet, i)) {
			removeJet(jet)
			return null
		}
	}
	jets.add(jet)
	placeJet(jet)
	return jet
}

// ============================================================================
// 7. 搭乗と降機
// ============================================================================
const isAirborne = (jet) => blockDistance(jet.center, [0, -1, 0], jet.type.parkedY * jet.type.scale + 3) < 0

const boardJet = (pid, jet, now) => {
	if ((jet.state !== "parked" && jet.state !== "active") || riders.has(pid) || !api.isAlive(pid)) {
		return
	}
	const { type } = jet
	const index = jet.crew.indexOf(null)
	const total = jet.crew.length
	if (index < 0) {
		say(pid, `満員です（${total}/${total}）`, "#ffcf6b")
		return
	}
	if (jet.state === "active" && (type.ground ? Math.abs(jet.speed) > 3 : jet.speed > 1 || isAirborne(jet))) {
		say(pid, `動いている${type.noun}には乗れません。止まってもらってから乗ってください`, "#ffcf6b")
		return
	}
	endGlide(pid)

	const crew = type.crew[index]
	const backup = { slots: [], opts: {} }
	for (let i = 0; i < crew.tools.length; i++) {
		const item = api.getItemSlot(pid, i)
		backup.slots.push(item && !isTool(item) ? { name: item.name, amount: item.amount, attributes: item.attributes } : null)
	}
	for (const key of OPTION_KEYS) {
		const value = safe(() => api.getClientOption(pid, key), null)
		backup.opts[key] = value === undefined ? null : value
	}
	const turnOff = OFF_KEYS.filter((key) => safe(() => api.getClientOption(pid, key), false) === true)
	for (const key of turnOff) {
		backup.opts[key] = true
	}
	saveBackup(pid, backup)
	safe(() => api.exitPlayerVehicle(pid)) // Bloxd.io の車に乗ったまま、こちらの席には座れない

	const mobile = !!safe(() => api.isMobile(pid), false)
	const firstSlot = mobile && crew.mobileSlot !== undefined ? crew.mobileSlot : crew.firstSlot
	const m = {
		pid, jet, index, crew, backup, mobile,
		view: 0, viewAt: 0, weaponSlot: firstSlot, hudText: "", helpText: null, mobile,
		gunUntil: 0, nextShotAt: 0, barrel: 1,
		leftUntil: 0, // 左クリックを押している間は、いまより後の時刻
		exitAskedAt: 0, // 空中で F キーを押した時刻。続けてもう一度押すと脱出する
		keys: new Set(), auto: false, // 押しているキーの名前と、戦車の自動前進
		link: newLink(), bodyShown: null,
	}
	jet.crew[index] = m
	riders.set(pid, m)
	if (index === 0) {
		jet.pilot = pid
		if (type.fixed) {
			Object.assign(jet, { state: "active", cannonReadyAt: Math.max(now + 500, jet.cannonReadyAt || 0) })
		} else if (type.ground) {
			startDriving(jet, now)
		} else {
			startFlying(jet, now)
		}
	}
	refreshInteraction(jet)

	const neck = seatNeck(m, jet.center)
	const floor = jet.center[1] - type.parkedY * type.scale
	const seat = [neck[0], Math.max(neck[1] - NECK_HEIGHT, floor + 0.1), neck[2]] // 足が地面に埋まらない高さ
	api.setPosition(pid, seat[0], seat[1], seat[2])
	if (index === 0 && !type.ground) {
		jet.neck = add(seat, [0, NECK_HEIGHT, 0], 1)
		jet.lastSeen = jet.neck
		seatPilot(jet)
	}
	// 乗る直前は機体を見下ろしているので、そのまま地面へ突っ込まないよう機首の少し上を向かせる
	safe(() => api.setCameraDirection(pid, norm([jet.forward[0], type.ground ? 0 : 0.12, jet.forward[2]], jet.forward)))

	api.setClientOptions(pid, {
		gravityMultiplier: 0,
		fallDamage: false,
		airFrictionScale: 0,
		airAccScale: 0,
		inventoryItemsMoveable: false,
		maxPlayerZoom: Math.max(15, ...crew.views.map((view) => view.zoom)),
		airJumpCount: 1000, // 空中でもジャンプキーを受け取るため
		jumpAmount: 1,
		customButtons: localize(pid, buttonsFor(type, index)),
		...Object.fromEntries(turnOff.map((key) => [key, false])),
	})
	giveTools(pid, crew)
	api.setSelectedInventorySlotI(pid, firstSlot)
	altInput.set(pid, { at: now, slot: firstSlot })
	safe(() => api.setPlayerPose(pid, crew.exposed ? "standing" : "sitting"))
	setView(m, (lastView.get(pid) || {})[crew.viewSet] || 0)
	if (!isCockpit(m)) {
		showJetTo(m, true)
	}
	showBody(m, false)
	crew.guide.forEach((line) => say(pid, line))
	for (const other of crewOf(jet)) {
		if (other !== m) {
			say(other.pid, `${api.getEntityName(pid)} が乗りました（${crewOf(jet).length}/${total}）`)
			safe(() => api.playSound(other.pid, "carDoorClose", 0.5, 1))
		}
	}
}
const giveTools = (pid, crew) =>
	crew.tools.forEach((tool, i) =>
		api.setItemSlot(pid, i, tool.item, 1, {
			customDisplayName: localize(pid, tool.name),
			customDescription: localize(pid, tool.desc),
			customAttributes: { jetTool: i + 1 },
		}),
	)
// 乗っている間に言語を選び直した人の、ボタンとアイテムと右側の表示を書き直す
globalThis.refreshRideTexts = (pid) => {
	const m = riders.get(pid)
	if (m) {
		m.hudText = ""
		m.helpText = null
		api.setClientOption(pid, "customButtons", localize(pid, buttonsFor(m.jet.type, m.index)))
		giveTools(pid, m.crew)
	}
}
const startEngine = (jet, name, volume, rate) => {
	removeAudio(jet)
	jet.audio = safe(() => {
		const c = jet.center
		const id = api.attemptCreateAudioEntity(c[0], c[1], c[2], name, volume, { refDistance: 10, maxHearDist: 90, rate })
		return id === null || id === undefined ? null : track(id)
	}, null)
}
const startFlying = (jet, now) => {
	const { modes, waitForCrew } = jet.type
	Object.assign(jet, {
		state: "active",
		hold: !!waitForCrew, // true の間は離陸せず、乗客を待つ
		mode: 0, // 炎や音に使う速さの段階
		throttle: 0, // キーを離している間の速さ
		height: Infinity, // 腹から地面までの高さ。自動で避ける設定のときだけ測る
		cruising: false, // 離陸を終え、自動の巡航を始めたか
		recoverUntil: 0, // 衝突のあと、この時刻まで自動で上昇する
		speed: 0,
		side: 0, // 横へずれる速さ
		climb: 0, // 上昇・下降の速さ
		roll: 0,
		lead: [0, 0, 0],
		ahead: [0, 0, 0],
		delayMs: CFG.leadMs ? Math.max(0, CFG.leadMs - CFG.renderDelayMs) : 150,
		order: [0, 0, 0],
		orders: [],
		flow: 1,
		lift: { y: 0, sent: 0, total: 0, count: 0 },
		braking: false,
		boostAt: 0,
		liftOffAt: now + 300, // 座席への移動が相手に届くのを待ってから浮く
		takeoffUntil: now + 1300,
		graceUntil: now + 2000,
		invulnUntil: 0,
		blockedTicks: 0,
		missileReadyAt: 0,
		bombReadyAt: 0,
		rearmAt: 0,
		flareReadyAt: 0,
		flareUntil: 0,
		missileSide: 1,
	})
	startEngine(jet, "rocketEngineLoop", modes[0].engineVol, modes[0].engineRate)
	setNozzleGlow(jet, 0)
}

const setView = (m, index) => {
	const wasCockpit = isCockpit(m)
	m.view = index
	const { zoom, lift } = viewOf(m)
	lastView.set(m.pid, { ...lastView.get(m.pid), [m.crew.viewSet]: index })
	safe(() => api.setClientOption(m.pid, "cameraPositionOffset", [0, lift, 0]))
	safe(() => api.setCameraZoom(m.pid, zoom))
	if (isCockpit(m) !== wasCockpit) {
		showJetTo(m, wasCockpit)
	}
}
// ほかの人の画面に、乗員の体を見せるかどうか。本人には、いつも座席の自分が見える
const showBody = (m, visible) => {
	if (CFG.hidePilot && m.bodyShown !== visible) {
		m.bodyShown = visible
		safe(() => api.setTargetedPlayerSettingForEveryone(m.pid, "opacity", visible ? 1 : 0, true))
		safe(() => api.setPlayerOpacityForOnePlayer(m.pid, m.pid, 1))
	}
}

// 乗員を席から外し、元の状態へ戻す。機体の処理は呼び出し側が行う
// how は "glide"（グライダーで飛び降りる）、"side"（機体の横へ降りる）、"none"（その場で解放するだけ）
const releaseRider = (m, how, now) => {
	const { pid, jet } = m
	riders.delete(pid)
	altInput.delete(pid)
	if (isCockpit(m)) {
		showJetTo(m, true) // 残骸や駐機中の機体は本人にも見えるように戻す
	}
	jet.crew[m.index] = null
	if (m.index === 0) {
		jet.pilot = null
	}
	const { slots, opts } = m.backup
	restoreSlots(pid, slots)
	resetPilotLook(pid)
	safe(() => api.preventFallDamageNextGrounding(pid))
	if (how === "glide") {
		restoreOptions(pid, opts, [...OPTION_KEYS.filter((k) => !GLIDER_KEYS.includes(k)), ...OFF_KEYS])
		startGlide(m, now)
		return
	}
	restoreOptions(pid, opts, [...OPTION_KEYS, ...OFF_KEYS])
	clearBackup(pid)
	if (how === "side") {
		safe(() => stepOut(m))
	}
}
// 機体の横の、立てる場所へ降ろす。無ければ機体の上に出す
const stepOut = ({ pid, jet, index }) => {
	const { type } = jet
	const { exits } = type
	const floor = jet.center[1] - type.parkedY * type.scale
	const flat = eulerToMat(0, jet.yaw, 0)
	api.setVelocity(pid, 0, 0, 0)
	for (let i = 0; i < exits.length; i++) {
		const local = exits[(i + index) % exits.length] // 席ごとに別の側から試し、同じ場所に重ならないようにする
		const [x, , z] = add(jet.center, matVec(flat, local), type.scale)
		const y = findGroundY(x, floor, z)
		const [bx, by, bz] = [x, y, z].map(Math.floor)
		if (Math.abs(y - floor) < 3 && !api.getBlockSolidity(bx, by, bz) && !api.getBlockSolidity(bx, by + 1, bz)) {
			api.setPosition(pid, x, y + 0.1, z)
			return
		}
	}
	const top = type.fixed ? 0.1 : type.ground ? 2.6 : 1.5 * type.scale
	api.setPosition(pid, jet.center[0], jet.center[1] + top, jet.center[2])
}

// 操縦士は上へ射出し、乗客は機体の後ろから飛び降りる。どちらもハンググライダーを持たせる。
// 落ち始めるとゲーム側の機能で滑空が始まる
const startGlide = (m, now) => {
	const { pid, jet, index, backup } = m
	const { forward, type } = jet
	// 着地まで借りるのは先頭のスロットだけなので、控えもその1個だけにする
	const kept = [backup.slots[0]]
	saveBackup(pid, { slots: kept, opts: backup.opts })
	gliders.set(pid, { startedAt: now, until: now + CFG.gliderMaxMs, opts: backup.opts, slots: kept })
	safe(() => {
		api.setItemSlot(pid, 0, CFG.gliderItem, null, {
			customDisplayName: localize(pid, index === 0 ? "脱出用グライダー" : "降下用グライダー"),
			customDescription: localize(pid, "持っている間、見ている方向へ滑空する。着地すると消える"),
			customAttributes: { jetTool: 99 },
		})
		api.setSelectedInventorySlotI(pid, 0)
		if (index > 0 && type.door) {
			const spread = [(index % 3) - 1, 0, 0]
			const out = add(jet.center, offsetOf(jet, add(type.door, spread, 1)), 1)
			// 後ろがふさがっていれば、機体の中からそのまま落ちる
			if (!api.getBlockSolidity(out.map(Math.floor)) && !api.getBlockSolidity(out.map((v, i) => Math.floor(i === 1 ? v + 1 : v)))) {
				api.setPosition(pid, out[0], out[1], out[2])
			}
			const speed = Math.max(4, jet.speed * 0.5)
			api.setVelocity(pid, forward[0] * speed, -2, forward[2] * speed)
		} else {
			api.setVelocity(pid, forward[0] * 6, CFG.ejectUpSpeed, forward[2] * 6)
		}
		const pos = api.getPosition(pid)
		sound("firecracker3", 0.7, 0.8, pos, 60)
		particles({
			texture: "pixel_puff_6", pos1: pos, dir1: [-1, -1, -1], dir2: [1, 0, 1], life: [0.4, 0.9],
			power: [2, 5], size: [0.5, 1], count: 20, colors: SMOKE_COLORS,
		})
	})
}
const endGlide = (pid) => {
	const glide = gliders.get(pid)
	if (!glide) {
		return
	}
	gliders.delete(pid)
	restoreSlots(pid, glide.slots)
	restoreOptions(pid, glide.opts, GLIDER_KEYS)
	safe(() => api.preventFallDamageNextGrounding(pid))
	clearBackup(pid)
}
const tickGlide = (pid, glide, now) => {
	if (!api.isAlive(pid) || now >= glide.until) {
		endGlide(pid)
		return
	}
	if (now - glide.startedAt < 500) {
		return
	}
	const standing = api.getBlockCoordinatesPlayerStandingOn(pid).length > 0
	if (standing || /Water|Lava/.test(api.getBlock(api.getPosition(pid).map(Math.floor)))) {
		endGlide(pid)
	}
}


// 操縦士以外の乗員を全員降ろす。空中なら全員がグライダーで飛び降りる
const evacuate = (jet, airborne, now) => {
	for (const m of crewOf(jet)) {
		if (m.index > 0) {
			releaseRider(m, airborne ? "glide" : "side", now)
			say(m.pid, airborne ? "機体を離れました。グライダーで見ている方向へ滑空できます" : `${jet.type.noun}から降りました`)
		}
	}
}

// 地面のそばならそのまま降り、空中なら射出する
const leaveJet = (pid, now) => {
	const m = riders.get(pid)
	if (!m) {
		return
	}
	const { jet } = m
	const { type } = jet
	if (type.ground) {
		leaveTank(m, now)
		return
	}
	if (m.index > 0) {
		const jump = isAirborne(jet)
		releaseRider(m, jump ? "glide" : "side", now)
		refreshInteraction(jet)
		say(pid, jump ? "空挺降下。グライダーで見ている方向へ滑空できます。着地すると自動で片付きます" : "輸送機から降りました")
		if (jump && jet.pilot) {
			say(jet.pilot, `${api.getEntityName(pid)} が降下しました（残り ${crewOf(jet).length}/${jet.crew.length}）`)
		}
		return
	}
	const feet = add(jet.neck, [0, 0.2 - NECK_HEIGHT, 0], 1)
	const ground = blockDistance(feet, [0, -1, 0], 2.5)
	if (ground < 0 || jet.speed > type.modes[0].speed + 4) {
		evacuate(jet, true, now)
		releaseRider(m, "glide", now)
		explosionEffect(jet.center, 0.7)
		askWar("onWarJetLost", jet.owner, true, type.group) // 空中で乗り捨てた機体は、撃墜と同じ扱いにする
		removeJet(jet)
		say(pid, "緊急脱出しました。グライダーで見ている方向へ滑空できます")
		return
	}
	api.setVelocity(pid, 0, 0, 0)
	evacuate(jet, false, now)
	if (!CFG.keepJetWhenLanded) {
		releaseRider(m, "none", now)
		removeJet(jet)
		say(pid, "降機しました。機体は格納されました")
		return
	}
	releaseRider(m, "none", now)
	removeAudio(jet)
	Object.assign(jet, {
		state: "parked", vel: [0, 0, 0], lead: [0, 0, 0], speed: 0, roll: 0,
		mat: eulerToMat(0, jet.yaw, 0), parkedUntil: now + CFG.parkedDespawnMs,
	})
	jet.center = [jet.center[0], feet[1] - ground + type.parkedY * type.scale, jet.center[2]]
	setNozzleGlow(jet, 0)
	refreshInteraction(jet)
	placeJet(jet)
	stepOut(m)
	say(pid, "降機しました")
}
// 戦車は、降りてもその場に残る。車長が残っていれば、機関銃はそのまま撃てる
const leaveTank = (m, now) => {
	const { pid, jet } = m
	releaseRider(m, "side", now)
	if (m.index === 0) {
		parkTank(jet, now)
		crewOf(jet).forEach((other) => say(other.pid, `${jet.type.crew[0].role}が降りました。操縦するには、一度降りてから乗り直してください`, "#ffcf6b"))
	}
	refreshInteraction(jet)
	say(pid, `${jet.type.noun}から${jet.type.fixed ? "離れました" : "降りました"}`)
}
const parkTank = (jet, now) => {
	removeAudio(jet)
	const parkedUntil = jet.type.fixed ? Infinity : now + CFG.parkedDespawnMs
	Object.assign(jet, { state: "parked", vel: [0, 0, 0], lead: [0, 0, 0], speed: 0, braking: false, parkedUntil })
}

// ============================================================================
// 8. ダメージと撃墜
// ============================================================================
const damageJet = (jet, amount, attackerId, now) => {
	if (jet.state === "wreck" || jet.state === "removed" || !(amount > 0) || now < (jet.invulnUntil || 0)) {
		return false
	}
	if (isAllyJet(attackerId, jet)) {
		return false
	}
	jet.hp -= now < (jet.flareUntil || 0) ? amount * jet.type.flare.mult : amount
	jet.hurtAt = now
	for (const m of crewOf(jet)) {
		safe(() => {
			api.shakePlayerCamera(m.pid, 0.25, 200)
			api.playSound(m.pid, "rpgMetalPot1", 0.6, 1)
			if (jet.hp > 0 && jet.hp < jet.type.hp * 0.3) {
				api.playSound(m.pid, "beep", 0.5, 1.6)
			}
		})
	}
	if (jet.hp <= 0) {
		destroyJet(jet, attackerId, now)
	}
	return true
}
// ゲーム側の武器で受けたダメージ。爆発は、部品や乗員の数だけ重ねて届くことがあるので、いちばん大きい1回分だけを数える
const EXPLOSIVE_ITEM = /RPG|Rocket|Grenade|Bomb|TNT|Dynamite|Launcher|Cannon/i
const damageFromGame = (jet, amount, attackerId, item, cause, now) => {
	if (cause !== "Explosion" && !(cause !== "Gun" && EXPLOSIVE_ITEM.test(item || ""))) {
		return damageJet(jet, amount * (jet.type.bulletMult || 1), attackerId, now)
	}
	const last = jet.lastBlast
	const same = last && last.by === attackerId && now - last.at < 100
	const extra = same ? amount - last.amount : amount
	if (extra <= 0) {
		return false
	}
	jet.lastBlast = { by: attackerId, at: now, amount }
	return damageJet(jet, extra, attackerId, now)
}

const destroyJet = (jet, attackerId, now) => {
	const { type } = jet
	const crew = crewOf(jet)
	explosionEffect(coreOf(jet), type.ground ? 1.7 : 1.2)
	for (const m of crew) {
		releaseRider(m, type.ground ? "side" : "glide", now)
		say(m.pid, `${type.ground ? type.noun : "機体"}が破壊されました`, "#ff8f8f")
		if (CFG.pilotDamageOnDestroy > 0) {
			hurt(attackerId || m.pid, m.pid, CFG.pilotDamageOnDestroy, "RPG", "Explosion", null)
		}
	}
	if (crew.length > 0 && attackerId && !crew.some((m) => m.pid === attackerId)) {
		say(attackerId, type.fixed ? `敵の${type.noun}を破壊しました` : type.ground ? `敵の${type.noun}を撃破しました` : "敵機を撃墜しました", "#ffd27a")
		askWar("onWarVehicleDestroyed", attackerId, type.group)
	} else if (type.fixed && attackerId) {
		say(attackerId, `無人の${type.noun}を破壊しました`, "#ffd27a")
	}
	removeAudio(jet)
	// 残骸は煙を引いて落ち（戦車はその場で燃え）、着地か時間切れで全メッシュを消す
	jet.state = "wreck"
	if (!type.fixed) {
		askWar("onWarJetLost", jet.owner, true, type.group)
	}
	jet.wreckUntil = now + (type.ground ? 5000 : 3000)
	refreshInteraction(jet)
	if (type.ground) {
		jet.gunPitch = -0.14 // 砲身を力なく下げ、車体を黒く焦がす
		updateMounts(jet)
		placeJet(jet)
		jet.parts.forEach((p, i) => p && safe(() => api.updateMeshEntity(p.id, "Box", partOpts(jet, i, i % 2 ? [26, 25, 24] : [38, 35, 32]))))
	}
}

const darkSmoke = (center, r, count) => {
	const [lo, hi] = box(center, r)
	particles({
		texture: "pixel_puff_6", pos1: lo, pos2: hi, dir1: [-0.4, 0.4, -0.4], dir2: [0.4, 1.4, 0.4],
		life: [0.6, 1.3], power: [1, 3], size: [0.7, 1.4], count, colors: DARK_SMOKE_COLORS,
	})
}
const tickWreck = (jet, now, dt) => {
	if (jet.type.ground) {
		if (now >= jet.wreckUntil) {
			explosionEffect(coreOf(jet), 1)
			removeJet(jet)
		} else if (tickCount % 2 === 0) {
			const core = coreOf(jet)
			darkSmoke(core, 0.9, 5)
			const [lo, hi] = box(core, 0.7)
			particles({ pos1: lo, pos2: hi, dir1: [-0.3, 1, -0.3], dir2: [0.3, 2, 0.3], life: [0.3, 0.7], power: [1, 3], size: [0.3, 0.7], count: 4, colors: FIRE_COLORS })
		}
		return
	}
	jet.vel = [jet.vel[0] * 0.98, jet.vel[1] - 22 * dt, jet.vel[2] * 0.98]
	const dist = len(jet.vel) * dt
	const dir = norm(jet.vel, [0, -1, 0])
	const hit = blockDistance(jet.center, dir, dist + 0.8)
	if (hit >= 0 || now >= jet.wreckUntil) {
		explosionEffect(jet.center, 1.4)
		removeJet(jet)
		return
	}
	jet.center = add(jet.center, jet.vel, dt)
	jet.forward = norm(add(jet.forward, dir, 0.12), dir)
	jet.roll += 5 * dt
	updateAttitude(jet)
	placeJet(jet)
	darkSmoke(jet.center, 0.6, 6)
}

// プレイヤー・モブへのダメージ。撃った本人がもういなければ自傷扱いにする
const hurt = (attackerId, targetId, amount, item, cause, dir) =>
	safe(() => {
		if (isAlly(attackerId, targetId)) {
			return false
		}
		const eId = api.playerIsInGame(attackerId) ? attackerId : targetId
		const opts = {
			eId, hitEId: targetId, attemptedDmgAmt: Math.max(1, Math.round(amount)), withItem: item,
			ignoreOtherEntitySettingCanAttack: CFG.ignorePvpSetting, damageCause: cause,
			horizontalKbMultiplier: 0, verticalKbMultiplier: 0,
		}
		if (dir) {
			opts.attackDir = dir
		}
		return api.attemptApplyDamage(opts)
	}, false)

// 撃てる相手の一覧。同じtickの中では使い回す
const getTargets = () => {
	if (targetCacheTick === tickCount && targetCache) {
		return targetCache
	}
	targetCacheTick = tickCount
	targetCache = []
	for (const id of api.getPlayerIds()) {
		if (!riders.has(id) && api.isAlive(id)) {
			targetCache.push({ id, feet: api.getPosition(id), h: 1.8 })
		}
	}
	for (const id of api.getMobIds()) {
		const feet = safe(() => api.getPosition(id), null)
		if (feet) {
			targetCache.push({ id, feet, h: 1.6 })
		}
	}
	return targetCache
}
// 線上で最も手前にいる相手を返す
const findTarget = (from, dir, maxDist, shooterId, ownJet, radius) => {
	let best = null
	for (const t of getTargets()) {
		if (t.id === shooterId || isAlly(shooterId, t.id)) {
			continue
		}
		const d = hitLifeform(from, dir, best ? best.dist : maxDist, t.feet, t.h, radius)
		if (d >= 0 && (!best || d < best.dist)) {
			best = { dist: d, id: t.id, jet: null }
		}
	}
	for (const jet of jets) {
		if (jet === ownJet || jet.state === "wreck" || isAllyJet(shooterId, jet)) {
			continue
		}
		const d = hitJet(from, dir, best ? best.dist : maxDist, jet, radius * 0.5)
		if (d >= 0 && (!best || d < best.dist)) {
			best = { dist: d, id: null, jet }
		}
	}
	return best
}

// ============================================================================
// 9. 武装
// ============================================================================
// 画面中央の線。start は、その線の上で機体の横にあたる位置
const aimLine = (m) => {
	const { jet, pid } = m
	const info = api.getPlayerFacingInfo(pid)
	const dir = norm(info.dir, jet.forward)
	// 返ってくる位置にカメラの上げ幅が入っていなければ足し、画面中央の線に弾を合わせる
	const { lift } = viewOf(m)
	const rel = sub(info.camPos, add(api.getPosition(pid), [0, EYE_HEIGHT, 0], 1))
	const raised = rel[1] - dot(rel, dir) * dir[1] > (lift * (1 - dir[1] * dir[1])) / 2
	const cam = raised ? info.camPos : add(info.camPos, [0, lift, 0], 1)
	return { start: add(cam, dir, Math.max(0, dot(sub(jet.center, cam), dir))), dir }
}
// 画面中央が指している地点。exact なら、壁や地面までの距離も測る
const aimPoint = (m, range, radius, exact) => {
	const { jet, pid } = m
	const { start, dir } = aimLine(m)
	const target = findTarget(start, dir, range, pid, jet, radius)
	const wall = exact ? blockDistance(start, dir, target ? target.dist : range) : -1
	return add(start, dir, wall >= 0 ? Math.max(wall, 2) : target ? Math.max(target.dist, 6) : range)
}
// 画面中央が指している地点へ、銃口から弾道を合わせる
const aimFrom = (m, muzzle, { range, hitRadius, exact }) => norm(sub(aimPoint(m, range, hitRadius, exact), muzzle), m.jet.forward)

const tickGun = (m, now) => {
	const left = now < m.leftUntil
	if (left && m.crew.leftAct === "cannon") {
		fireCannon(m, true, now)
	}
	if (m.crew.gun && (now < m.gunUntil || m.keys.has("gun") || (left && m.crew.leftAct === "gun")) && now >= m.nextShotAt) {
		m.nextShotAt = now + m.crew.gun.intervalMs - 5
		fireGun(m, now)
	}
}
const fireGun = (m, now) => {
	const { jet, pid, crew } = m
	const { gun, muzzles, gunMount } = crew
	m.barrel = (m.barrel + 1) % muzzles.length
	const muzzle = pointOn(jet, muzzles[m.barrel], gunMount)
	const dir = jitter(aimFrom(m, muzzle, gun), gun.spread)
	const target = findTarget(muzzle, dir, gun.range, pid, jet, gun.hitRadius)
	const reach = target ? target.dist : gun.range
	const wall = blockDistance(muzzle, dir, reach)
	const end = wall >= 0 ? wall : reach

	// 曳光弾はパーティクルで描き、メッシュの枠を使わない
	particles({
		pos1: muzzle, dir1: dir, life: [end / 170, end / 170], power: [170, 170],
		size: gun.tracer, count: 2, colors: TRACER_COLORS, blend: 2,
	})
	sound(gun.sound, gun.volume, gun.rate + Math.random() * 0.15, muzzle, gun.hear)

	const point = add(muzzle, dir, end)
	if (wall >= 0) {
		particles({
			pos1: point, dir1: [-1, -1, -1], dir2: [1, 1, 1], life: [0.1, 0.3], power: [1, 3],
			size: [0.1, 0.2], count: 4, colors: TRACER_COLORS, gravity: [0, -8, 0],
		})
		if (gun.dust) {
			particles({
				texture: "pixel_puff_6", pos1: point, dir1: [-0.6, 0.6, -0.6], dir2: [0.6, 1.8, 0.6], life: [0.4, 1],
				power: [1.5, 4], size: [0.5, 1.1], count: 4, colors: DUST_COLORS, gravity: [0, -3, 0],
			})
		}
	} else if (target) {
		const ok = target.jet
			? damageJet(target.jet, gun.damage * bulletMult(gun, target.jet), pid, now)
			: hurt(pid, target.id, gun.damage, "Minigun", "Gun", dir)
		if (ok) {
			api.sendHitmarker(pid, false)
			api.playSound(pid, "successfulBowHit", 0.5, 1.4)
			particles({
				texture: "critical_hit", pos1: point, dir1: [-1, -1, -1], dir2: [1, 1, 1], life: [0.15, 0.35],
				power: [2, 4], size: [0.15, 0.3], count: 5, colors: FLARE_COLORS,
			})
		}
	}
}
// 兵器に撃った弾の倍率。戦車や砲台では、対戦車用でない銃弾はほとんど防がれる。航空機には、対空砲だけが特効になる
const bulletMult = (gun, jet) => (jet.type.ground ? gun.tankMult : gun.airMult) || jet.type.bulletMult || 1

// 機体から弾を切り離す。同時数の上限なら null
const launch = (m, weapon, pos, vel, now) => {
	const { pid, jet } = m
	let id = null
	if (weapon.size) {
		const [width, height, depth] = weapon.size
		const flying = [...projectiles].filter((shot) => shot.id !== null).length
		if (flying < CFG.maxProjectiles) {
			id = (weapon.block && createBlock(weapon.block, weapon.size)) || createBox({ width, height, depth, ...shade(weapon.color) })
		}
		if (id === null) {
			say(pid, "同時に飛ばせるミサイルと爆弾の上限に達しています", "#ff8f8f")
			return null
		}
	}
	const shot = { id, weapon, owner: pid, jet, pos, vel, until: now + weapon.lifeMs }
	projectiles.add(shot)
	placeShot(shot)
	return shot
}
const placeShot = (shot) => {
	if (shot.id !== null) {
		const dir = norm(shot.vel, [0, -1, 0])
		if (shot.weapon.block) {
			// ブロックの形がよく見えるよう、水平に近いまま少しずつ傾けて落とす
			placeBox(shot.id, shot.pos, shot.weapon.size[1], [clamp(-dir[1], 0, 1) * 0.5, Math.atan2(dir[0], dir[2]), 0])
			return
		}
		placeBox(shot.id, shot.pos, shot.weapon.size[1], [-Math.asin(clamp(dir[1], -1, 1)), Math.atan2(dir[0], dir[2]), Math.PI / 4])
	}
}
const removeShot = (shot) => {
	projectiles.delete(shot)
	deleteEntity(shot.id, false)
}
const secondsLeft = (readyAt, now) => ((readyAt - now) / 1000).toFixed(1) + "秒"

// 照準にいちばん近い、敵の兵器。壁の向こうの物は選ばない
const lockTarget = (m) => {
	const { jet, pid } = m
	const from = coreOf(jet)
	const view = norm(api.getPlayerFacingInfo(pid).dir, jet.forward)
	let best = null
	let limit = Math.cos((CFG.lockAngle * Math.PI) / 180)
	for (const other of jets) {
		const gap = sub(coreOf(other), from)
		const dist = len(gap)
		if (CFG.lockAngle <= 0 || other === jet || other.state === "wreck" || dist < 8 || dist > CFG.lockRange || isAllyJet(pid, other)) {
			continue
		}
		const dir = norm(gap, view)
		const near = dot(dir, view)
		if (near > limit && blockDistance(add(from, dir, 4), dir, dist - 8) < 0) {
			best = other
			limit = near
		}
	}
	return best
}
// 追いかけている相手の方へ、少しずつ向きを変える。フレアを使われると見失う
const homeIn = (shot, now, dt) => {
	const { goal } = shot
	if (!goal || !jets.has(goal) || goal.state === "wreck" || now < (goal.flareUntil || 0)) {
		shot.goal = null
		return
	}
	const speed = len(shot.vel)
	const dir = norm(shot.vel, [0, 0, 1])
	const to = norm(sub(coreOf(goal), shot.pos), dir)
	const angle = Math.acos(clamp(dot(dir, to), -1, 1))
	if (angle > 1.4) {
		shot.goal = null // 通り過ぎた
	} else if (angle > 0.001) {
		shot.vel = norm(add(dir, sub(to, dir), Math.min(1, (CFG.homingTurn * dt) / angle)), dir).map((v) => v * speed)
	}
}
const fireMissile = (m, now) => {
	const { jet, pid } = m
	const { missile, missileAt } = jet.type
	if (now < jet.missileReadyAt) {
		say(pid, `${missile.label}再装填中 残り ${secondsLeft(jet.missileReadyAt, now)}`, "#ffcf6b")
		return
	}
	jet.missileSide = -jet.missileSide
	const muzzle = pointOn(jet, [missileAt[0] * jet.missileSide, missileAt[1], missileAt[2]])
	const speed = Math.max(jet.speed, 10) + 15
	const aim = aimFrom(m, muzzle, { range: CFG.gunRange, hitRadius: CFG.gunHitRadius, exact: !missile.size })
	const shot = launch(m, missile, muzzle, aim.map((v) => v * speed), now)
	if (shot) {
		shot.goal = lockTarget(m)
		jet.missileReadyAt = now + missile.cooldownMs
		sound("cannonFire2", 0.7, 1.4, shot.pos, 100)
		api.shakePlayerCamera(pid, 0.2, 200)
	}
}

// 戦車の主砲と対戦車砲。落ちる分だけ少し上へ向けて撃つので、画面中央が指す所に当たる
const fireCannon = (m, held, now) => {
	const { jet, pid } = m
	const { shell, muzzle: tip } = jet.type.cannon
	if (now < jet.cannonReadyAt) {
		if (!held) {
			say(pid, `${shell.label}を装填中 残り ${secondsLeft(jet.cannonReadyAt, now)}`, "#ffcf6b")
		}
		return
	}
	const muzzle = pointOn(jet, tip, "gun")
	const target = aimPoint(m, shell.range, 1, true)
	const gunMat = jet.mounts.gun.mat
	const barrel = [gunMat[2], gunMat[5], gunMat[8]]
	const wanted = norm(sub(target, muzzle), barrel)
	// 砲塔の旋回が視線に追いついていなければ、砲身の向きへそのまま飛ぶ
	const dir = dot(wanted, barrel) > 0.96 ? wanted : barrel
	const flightTime = len(sub(target, muzzle)) / shell.speed
	const vel = dir.map((v) => v * shell.speed)
	vel[1] += (shell.gravity * flightTime) / 2
	const shot = launch(m, shell, muzzle, vel, now)
	if (!shot) {
		return
	}
	jet.cannonReadyAt = now + shell.cooldownMs
	jet.recoil = 0.9
	sound("cannonFire1", 1, 0.5, muzzle, 160)
	sound("cannonFire3", 0.9, 0.6, muzzle, 160)
	for (const rider of crewOf(jet)) {
		safe(() => api.shakePlayerCamera(rider.pid, 0.8, 450))
	}
	const [lo, hi] = box(muzzle, 0.2)
	particles({ pos1: lo, pos2: hi, dir1: jitter(dir, 0.35), dir2: jitter(dir, 0.35), life: [0.08, 0.22], power: [6, 26], size: [0.5, 1.2], count: 26, colors: FIRE_COLORS })
	particles({
		texture: "pixel_puff_6", pos1: lo, pos2: hi, dir1: add(dir, [-0.5, -0.2, -0.5], 1), dir2: add(dir, [0.5, 0.6, 0.5], 1), life: [0.6, 1.5],
		power: [2, 8], size: [0.7, 1.6], count: 18, colors: SMOKE_COLORS,
	})
}

// 爆弾は機体の速度を引き継いで放物線で落ちる。待ち時間の間は何もしないので、長押しで連続投下になる
const dropBomb = (m, held, now) => {
	const { jet, pid } = m
	const { bomb, bombAt } = jet.type
	const empty = `${bomb.label}を使い切りました。少しずつ補給されます。地面の近くで止まると早くなります`
	if (jet.bombs <= 0) {
		if (!held) {
			say(pid, empty, "#ffcf6b")
		}
		return
	}
	if (now < jet.bombReadyAt) {
		return
	}
	jet.bombReadyAt = now + bomb.cooldownMs
	const from = pointOn(jet, bombAt)
	const shot = launch(m, bomb, from, bombVelocity(m, from), now)
	if (shot) {
		jet.bombs--
		jet.rearmAt = now
		sound("carDoorOpen", 0.6, 0.8, shot.pos, 50)
		if (jet.bombs === 0) {
			say(pid, empty, "#ffcf6b")
		}
	} else {
		jet.bombReadyAt = now + 1000 // 上限の知らせを何度も出さない
	}
}
// 地面の近くで停止している間だけ、1発ずつ積み直す
const rearmBombs = (jet, now) => {
	const { bomb } = jet.type
	if (!bomb || jet.bombs >= bomb.load) {
		return
	}
	const landed = jet.speed < 1 && blockDistance(jet.center, [0, -1, 0], 4) >= 0
	if (now - jet.rearmAt < ((landed ? CFG.bombRearmSec : CFG.bombAirRearmSec) * 1000) / bomb.load) {
		return
	}
	jet.rearmAt = now
	jet.bombs++
	if (landed) {
		safe(() => api.playSound(jet.pilot, "carDoorClose", 0.3, 0.8))
	}
}
// dt 秒で進む分。重力の分も含めた正確な放物線なので、照準の計算も同じ式で合う
const fallMove = (vel, gravity, dt) => [vel[0] * dt, vel[1] * dt - (gravity * dt * dt) / 2, vel[2] * dt]
// 爆弾の最初の速さ。照準の指す地面（近くに敵がいれば、その敵）へ届くように決める。空を見ているときは、機体の勢いのまま落とす
const bombVelocity = (m, from) => {
	const { jet, pid } = m
	const vel = jet.order.slice()
	if (!CFG.bombAim) {
		return vel
	}
	const { start, dir } = aimLine(m)
	const far = blockDistance(start, dir, 160)
	if (far < 0) {
		return vel
	}
	const { gravity } = jet.type.bomb
	vel[1] = Math.min(vel[1], 0)
	// from から at まで落ちる時間で、横に進むべき速さ。向きを変えられる強さを超える分は届かない
	const reach = (at) => {
		const drop = Math.max(from[1] - at[1], 1)
		const time = (vel[1] + Math.sqrt(vel[1] * vel[1] + 2 * gravity * drop)) / gravity
		const turn = [(at[0] - from[0]) / time - vel[0], 0, (at[2] - from[2]) / time - vel[2]]
		const power = len(turn)
		const out = add(vel, turn, power > CFG.bombSteer ? CFG.bombSteer / power : 1)
		return { out, spot: [from[0] + out[0] * time, at[1], from[2] + out[2] * time] }
	}
	const aimed = reach(add(start, dir, far))
	let best = null
	let limit = CFG.bombSnap
	const consider = (at) => {
		const gap = Math.hypot(at[0] - aimed.spot[0], at[2] - aimed.spot[2])
		if (gap < limit && at[1] < from[1] - 2 && Math.abs(at[1] - aimed.spot[1]) < 12) {
			limit = gap
			best = at
		}
	}
	getTargets().filter((t) => t.id !== pid && !isAlly(pid, t.id)).forEach((t) => consider(t.feet))
	for (const other of jets) {
		if (other !== jet && other.state !== "wreck" && !isAllyJet(pid, other)) {
			consider(other.center)
		}
	}
	return best ? reach(best).out : aimed.out
}
const drawBombSight = (m) => {
	const { jet } = m
	const { bomb, bombAt } = jet.type
	let pos = pointOn(jet, bombAt)
	const vel = bombVelocity(m, pos)
	for (let t = 0; t < 6; t += 0.15) {
		const move = fallMove(vel, bomb.gravity, 0.15)
		const dir = norm(move, [0, -1, 0])
		const hit = blockDistance(pos, dir, len(move))
		if (hit >= 0) {
			const point = add(add(pos, dir, hit), [0, 1, 0], 0.4)
			const radius = bomb.scatter ? CFG.attacker.clusterSpread * 0.6 : bomb.radius * 0.35
			for (let i = 0; i < 8; i++) {
				const spot = add(point, [Math.cos((i * Math.PI) / 4), 0, Math.sin((i * Math.PI) / 4)], radius)
				particles({
					texture: "glint", pos1: spot, dir1: [0, 1, 0], life: [0.2, 0.25], power: [0, 0], size: [0.7, 0.7],
					count: 1, colors: SIGHT_COLORS,
				})
			}
			return
		}
		pos = add(pos, move, 1)
		vel[1] -= bomb.gravity * 0.15
	}
}

const tickShot = (shot, now, dt) => {
	const { weapon } = shot
	let move
	if (weapon.gravity) {
		move = fallMove(shot.vel, weapon.gravity, dt)
		shot.vel[1] -= weapon.gravity * dt
	} else {
		homeIn(shot, now, dt)
		const speed = len(shot.vel)
		shot.vel = shot.vel.map((v) => (v * (speed + (weapon.topSpeed - speed) * 0.15)) / speed)
		move = shot.vel.map((v) => v * dt)
	}
	const step = len(move)
	const dir = norm(move, [0, -1, 0])
	const target = findTarget(shot.pos, dir, step, shot.owner, shot.jet, 0.8)
	const wall = blockDistance(shot.pos, dir, target ? target.dist : step)
	if (target || wall >= 0 || now >= shot.until) {
		const dist = wall >= 0 ? Math.max(0, wall - 0.2) : target ? target.dist : 0
		const point = add(shot.pos, dir, dist)
		removeShot(shot)
		explode(point, add(point, dir, 0.4), shot, weapon, now)
		if (weapon.scatter) {
			scatterBomblets(point, shot, now)
		}
		return
	}
	const prev = shot.pos
	shot.pos = add(shot.pos, move, 1)
	placeShot(shot)
	if (shot.id === null) {
		// メッシュの代わりに、次のtickまでの道のりを飛ぶ光の粒で見せる
		particles({ pos1: prev, dir1: dir, life: [dt, dt * 1.3], power: [step / dt, step / dt], size: weapon.glowing ? [0.35, 0.5] : [0.25, 0.35], count: 4, colors: TRACER_COLORS, blend: 2 })
	}
	if (weapon.gravity) {
		return
	}
	for (const s of [0.25, 0.75]) {
		const [lo, hi] = box(add(prev, dir, step * s - 0.8), 0.12)
		particles({
			texture: "pixel_puff_6", pos1: lo, pos2: hi, dir1: [-0.3, -0.3, -0.3], dir2: [0.3, 0.3, 0.3],
			life: [0.5, 1.1], power: [0.2, 0.8], size: [0.35, 0.7], count: 3, colors: SMOKE_COLORS,
		})
	}
}

// クラスター爆弾。着弾点のまわりに、少しずつ時間をずらして小さな爆発を起こす
const scatterBomblets = (point, shot, now) => {
	const { clusterCount, clusterSpread } = CFG.attacker
	for (let i = 0; i < clusterCount; i++) {
		const angle = i * 2.4 + Math.random() * 0.6 // 向きが偏らないように回しながら広げる
		const r = clusterSpread * Math.sqrt((i + 0.6) / clusterCount)
		bursts.push({ at: now + 120 + i * 110, point: add(point, [Math.cos(angle) * r, 5, Math.sin(angle) * r], 1), shot })
	}
}
const tickBursts = (now) => {
	for (let i = bursts.length - 1; i >= 0; i--) {
		const { at, point, shot } = bursts[i]
		if (now < at) {
			continue
		}
		bursts.splice(i, 1)
		safe(() => {
			const drop = api.getBlockSolidity(point.map(Math.floor)) ? 0 : blockDistance(point, [0, -1, 0], 14)
			const ground = add(point, [0, -1, 0], drop < 0 ? 5 : Math.max(0, drop - 0.2))
			explode(ground, add(ground, [0, -1, 0], 0.4), shot, shot.weapon.scatter, now)
		})
	}
}

const explode = (point, blockCenter, shot, weapon, now) => {
	const { damage, radius, knockback, blast, breakBlocks, breakRadius, tankMult } = weapon
	explosionEffect(point, blast)
	let hits = askWar("blastWarCars", point, radius, damage, shot.owner) || 0
	const open = sub(point, sub(blockCenter, point)) // 当たった面から少し手前。ここから見通せない人は、物陰にいるとみなす
	for (const t of getTargets().slice()) {
		if (t.id === shot.owner) {
			continue
		}
		const away = sub(add(t.feet, [0, 1, 0], t.h / 2), point)
		const dist = len(away)
		if (dist > radius) {
			continue
		}
		const power = (1 - (dist / radius) * 0.8) * (isCovered(open, t) ? CFG.coverDamageMult : 1)
		const push = norm(away, [0, 1, 0])
		if (hurt(shot.owner, t.id, damage * power, "RPG", "Explosion", push)) {
			hits++
			const k = knockback * power
			safe(() => api.applyImpulse(t.id, push[0] * k, Math.max(push[1], 0.45) * k, push[2] * k))
		}
	}
	for (const jet of [...jets]) {
		const dist = blastDistance(point, jet)
		if (jet !== shot.jet && dist <= radius) {
			const mult = (jet.type.ground && tankMult) || 1
			if (damageJet(jet, damage * mult * (1 - (dist / radius) * 0.8), shot.owner, now)) {
				hits++
			}
		}
	}
	if (hits > 0) {
		safe(() => {
			if (api.playerIsInGame(shot.owner)) {
				api.sendHitmarker(shot.owner, true)
				api.playSound(shot.owner, "successfulBowHit", 0.8, 0.8)
			}
		})
	}
	// 戦場では、ブロックの破壊とあとの修復を modern_warfare.js に任せる
	const warHandles = typeof globalThis.blastWarBlocks === "function" && safe(() => globalThis.blastWarBlocks(blockCenter, breakRadius || 0), false)
	if (breakBlocks && !warHandles) {
		clearBlocks(blockCenter, breakRadius)
	}
}
// 足元・胸・頭のどこも見通せなければ、爆風をさえぎる物の裏にいる
const isCovered = (from, { feet, h }) => {
	if (api.getBlockSolidity(from.map(Math.floor))) {
		return false
	}
	return [0.2, 0.55, 0.95].every((part) => {
		const to = sub(add(feet, [0, 1, 0], h * part), from)
		const dist = len(to)
		return dist > 0.5 && blockDistance(from, norm(to, [0, 1, 0]), dist) >= 0
	})
}
const clearBlocks = (c, r) => {
	const o = c.map(Math.floor)
	const reach = Math.floor(r)
	for (let x = -reach; x <= reach; x++) {
		for (let y = -reach; y <= reach; y++) {
			for (let z = -reach; z <= reach; z++) {
				if (x * x + y * y + z * z > r * r + 0.5) {
					continue
				}
				const name = api.getBlock(o[0] + x, o[1] + y, o[2] + z)
				if (name !== "Air" && !CFG.protectedWords.some((w) => name.includes(w))) {
					api.setBlock(o[0] + x, o[1] + y, o[2] + z, "Air")
				}
			}
		}
	}
}

// フレアとスモーク。少しの間、受けるダメージを減らす
const useFlare = (m, now) => {
	const { jet, pid } = m
	const { flare, ground } = jet.type
	if (now < jet.flareReadyAt) {
		say(pid, `${flare.label}準備中 残り ${secondsLeft(jet.flareReadyAt, now)}`, "#ffcf6b")
		return
	}
	jet.flareUntil = now + flare.durationMs
	jet.flareReadyAt = now + flare.cooldownMs
	if (!ground) {
		sound("firecracker3", 0.7, 1.3, jet.center, 70)
		return
	}
	sound("firecracker2", 0.8, 0.7, jet.center, 70)
	sound("cannonFire2", 0.4, 1.8, jet.center, 60)
	smokeRing(jet, 40)
}
const smokeRing = (jet, count) => {
	const core = coreOf(jet)
	particles({
		texture: "pixel_puff_6", pos1: add(core, [-3.5, -0.8, -3.5], 1), pos2: add(core, [3.5, 1.4, 3.5], 1), dir1: [-1, 0, -1], dir2: [1, 0.5, 1],
		life: [1.6, 2.8], power: [0.4, 1.6], size: [1.8, 3.4], count, colors: WHITE_SMOKE_COLORS,
	})
}

const setNozzleGlow = (jet, mode) => {
	const { glow } = jet.type
	const p = glow && jet.parts[glow.part]
	if (p) {
		api.updateMeshEntity(p.id, "Box", partOpts(jet, glow.part, glow.colors[mode]))
	}
}
// 速さの段階を変える。throttle を省くと、その段階の速さに合わせる
const setMode = (jet, mode, now, throttle = jet.type.modes[mode].speed) => {
	const pid = jet.pilot
	jet.mode = mode
	jet.throttle = throttle
	jet.graceUntil = now + 800
	setNozzleGlow(jet, mode)
	const m = jet.type.modes[mode]
	if (jet.audio !== null) {
		api.updateAudioEntity(jet.audio, { volume: m.engineVol, rate: m.engineRate })
	}
	if (mode === 2) {
		api.setClientOption(pid, "cameraTint", [1, 0.45, 0.1, 0.08])
		api.shakePlayerCamera(pid, 0.5, 600)
		sound("cannonFire3", 0.6, 0.6, jet.center, 100)
	} else {
		restoreOptions(pid, jet.crew[0].backup.opts, ["cameraTint"])
		api.playSound(pid, "carDoorClose", 0.4, 1.5)
	}
}
// 乗客を待っていた機体を離陸させる
const takeOff = (jet, now) => {
	Object.assign(jet, { hold: false, liftOffAt: now, takeoffUntil: now + 1300, graceUntil: now + 2000 })
	setMode(jet, 0, now, 0)
	jet.graceUntil = now + 2000
	refreshInteraction(jet)
	crewOf(jet).forEach((m) => say(m.pid, `離陸します（搭乗 ${crewOf(jet).length}/${jet.crew.length}）。見ている方向へ自動で飛びます`))
}

// ジャンプキー : 乗客を待つ輸送機の離陸と、戦車の自動前進の入り切り。スマホの航空機では、巡航と全速の切り替え
const onJump = (m, now) => {
	const { jet } = m
	if (m.index > 0 || now - jet.boostAt <= 300) {
		return
	}
	jet.boostAt = now
	if (jet.type.fixed) {
		return
	}
	if (jet.type.ground) {
		m.auto = !m.auto
		say(m.pid, m.auto ? "自動前進を始めます。見ている方向へ曲がります。もう一度ジャンプキーで止まります" : "自動前進を止めました")
	} else if (jet.hold) {
		takeOff(jet, now)
	} else if (m.mobile) {
		setMode(jet, jet.mode === 1 ? 2 : 1, now)
	}
}

// 右クリックで使う操縦アイテム。held は押しっぱなしの2回目以降
const TOOL_ACTIONS = {
	gun: (m, held, now) => (m.gunUntil = now + 200),
	// 押し続けている間は、次の知らせを待たずに落とし続ける
	bomb(m, held, now) {
		if (held) {
			m.bombUntil = now + 200
		} else {
			dropBomb(m, false, now)
		}
	},
	cannon: fireCannon,
	throttle(m, held, now) {
		if (!held) {
			const { jet } = m
			if (jet.hold) {
				takeOff(jet, now)
			} else {
				setMode(jet, (jet.mode + 1) % jet.type.modes.length, now)
			}
		}
	},
	missile: (m, held, now) => !held && fireMissile(m, now),
	flare: (m, held, now) => !held && useFlare(m, now),
	leave: (m, held, now) => !held && leaveJet(m.pid, now),
	view: (m, held, now) => !held && switchView(m, now),
}
// 操縦アイテムのスロットなら true。ほかのスロットの持ち物は、ふだんどおりに使える
const handleTool = (m, now) => {
	const slot = api.getSelectedInventorySlotI(m.pid)
	const tool = m.crew.tools[slot]
	if (!tool) {
		return false
	}
	const last = altInput.get(m.pid)
	const held = !!last && last.slot === slot && now - last.at < HOLD_GAP_MS
	altInput.set(m.pid, { at: now, slot })
	TOOL_ACTIONS[tool.act](m, held, now)
	return true
}

// 画面のボタンか、割り当てたキーを押したとき
const pressKey = (m, key, now) => {
	const { jet, pid } = m
	if (key === "view") {
		switchView(m, now)
	} else if (key === "help") {
		if (!hiddenHelp.delete(pid)) {
			hiddenHelp.add(pid)
		}
		showHelp(m)
	} else if (key === "flare") {
		useFlare(m, now)
	} else if (key !== "exit") {
		m.keys.add(key)
		if (key === "gun") {
			m.gunUntil = Math.max(m.gunUntil, now + 200) // 短く押しても1発は出す
		}
	} else if (m.index === 0 && !jet.type.ground && isAirborne(jet) && now - m.exitAskedAt > 2500) {
		// 空中で操縦席を離れると機体を失うので、押し間違いを防ぐ
		m.exitAskedAt = now
		api.sendFlyingMiddleMessage(pid, localize(pid, [{ str: "もう一度押すと、機体を捨てて脱出します", style: { color: "#ffcf6b" } }]), 100, 2000)
	} else {
		leaveJet(pid, now)
	}
}
// 押している間は撃ち続ける。離した知らせが届かないこともあるので、長くても LEFT_HOLD_MS で止める
const pressLeft = (m, now) => {
	m.leftUntil = now + LEFT_HOLD_MS
	if (m.crew.leftAct === "cannon") {
		fireCannon(m, false, now)
	} else if (m.crew.leftAct === "bomb") {
		if (!m.jet.hold) {
			dropBomb(m, false, now) // 短く押しても1発は落とす
		}
	} else {
		m.gunUntil = Math.max(m.gunUntil, now + 200) // 短いクリックでも最低1発は出す
	}
}

const switchView = (m, now) => {
	// 選んだときと右クリックの両方で呼ばれるので、続けて2回進まないようにする
	if (now - m.viewAt < 200) {
		return
	}
	m.viewAt = now
	setView(m, (m.view + 1) % m.crew.views.length)
	safe(() => api.playSound(m.pid, "carDoorClose", 0.3, 2))
	updateHud(m, now)
}
// 視点のスロットは選ぶだけで働き、すぐに直前の武器へ戻す
const onSelectSlot = (m, slot, now) => {
	const tool = m.crew.tools[slot]
	if (!tool || tool.act !== "view") {
		m.weaponSlot = slot
		return
	}
	switchView(m, now)
	api.setSelectedInventorySlotI(m.pid, m.weaponSlot)
}

// ============================================================================
// 10. 飛行
// ============================================================================
const updateAttitude = (jet) => {
	const f = jet.forward
	if (Math.hypot(f[0], f[2]) > 0.05) {
		jet.yaw = Math.atan2(f[0], f[2])
	}
	jet.mat = eulerToMat(-Math.asin(clamp(f[1], -1, 1)), jet.yaw, jet.roll)
}

// 離陸中の「上昇させたはずの高さ」と「実際に見えている高さ」の差から、通信の往復の遅れを測る
const measureDelay = (jet, y, order, dt) => {
	const lift = jet.lift
	if (lift.sent === 0) {
		lift.y = y
	}
	const risen = y - lift.y
	if (risen > 0.2 && order > 0) {
		lift.count++
		lift.total += (lift.sent - risen) / order
		jet.delayMs = clamp((lift.total / lift.count) * 1000, 0, 400)
	}
	lift.sent += order * dt
}

// 機体を描く位置を決める。
// サーバーが知っている操縦者の位置は通信の遅れの分だけ古く、そのまま描くと機体が画面の中で
// 前後左右に泳ぐ。まだ位置に表れていない速度指令は手元に残っているので、それを足して
// 「機体が画面に映る瞬間の、本人の位置」に合わせる。
const trackPosition = (jet, seen, want, now, dt) => {
	const moved = sub(seen, jet.lastSeen).map((v) => v / dt)
	jet.lastSeen = seen
	if (now < jet.takeoffUntil && !CFG.leadMs) {
		measureDelay(jet, seen[1], want[1], dt)
	}

	// いまの位置に表れている指令（expected）と、まだ表れていない指令の合計（pending）
	const pending = [0, 0, 0]
	let rest = jet.delayMs / 1000
	let expected = want
	for (const order of jet.orders) {
		const used = Math.min(rest, order.dt)
		for (let k = 0; k < 3; k++) {
			pending[k] += order.vel[k] * used
		}
		expected = order.vel
		rest -= used
		if (rest <= 0) {
			break
		}
	}
	jet.order = want
	jet.orders.unshift({ vel: want, dt })
	jet.orders.length = Math.min(jet.orders.length, 12)

	jet.vel = add(jet.vel, sub(moved, jet.vel), 0.3)
	const speed = len(expected)
	jet.flow += ((speed > 2 ? clamp(dot(moved, expected) / (speed * speed), 0, 2) : 1) - jet.flow) * 0.25
	// 壁などで止められている間は、指令どおりに進んでいないので先読みを弱める
	const flow = clamp(jet.flow * 2, 0, 1)

	// 受信する位置は細かく揺れるので、指令どおりに進めた位置へなだらかに寄せる
	const guess = add(jet.neck, expected, dt * flow)
	const error = sub(seen, guess)
	jet.neck = len(error) > 10 ? seen : add(guess, error, 0.3)
	seatPilot(jet)
	jet.lead = add(pending, want, CFG.renderDelayMs / 1000).map((v) => v * flow)
	jet.ahead = pending.map((v) => v * flow) // 送った指令がすべて届いたときの、いまの位置からのずれ
	return { moved, expected }
}

// --- 乗客と戦車の乗員 ---
// 操縦士以外は、毎tickの速度の指令だけで座席へ運ぶ。サーバーが知っている位置は通信の遅れの分だけ古いので、
// まだ表れていない指令を足して「指令がすべて届いたときの位置」を見積もり、座席の位置との差を埋める
const newLink = () => ({ delayMs: 150, orders: [], sent: [0, 0, 0], log: [], errors: new Array(LINK_STEPS).fill(0) })
const LINK_STEPS = 9 // 遅れの候補の数。1つ増えるごとに1tick分長い
const LINK_WINDOW = 10
// 実際に動いた量と、少し前に送った指令の合計を見比べ、いちばん合う遅れを探す
const measureLink = (link, feet) => {
	link.log.unshift({ feet, sent: link.sent })
	link.log.length = Math.min(link.log.length, LINK_STEPS + LINK_WINDOW)
	const { log, errors } = link
	if (log.length < LINK_STEPS + LINK_WINDOW) {
		return
	}
	const moved = sub(log[0].feet, log[LINK_WINDOW].feet)
	let best = 0
	for (let i = 0; i < LINK_STEPS; i++) {
		const miss = sub(moved, sub(log[i].sent, log[i + LINK_WINDOW].sent))
		errors[i] = errors[i] * 0.95 + dot(miss, miss)
		best = errors[i] < errors[best] ? i : best
	}
	// 止まっている間は差が出ないので、はっきり分かるときだけ更新する
	if (Math.max(...errors) > 1) {
		link.delayMs += (best * 50 - link.delayMs) * 0.2
	}
}
const followSeat = (m, target, vel, dt) => {
	const { pid, link } = m
	const feet = api.getPosition(pid)
	measureLink(link, feet)
	const ahead = feet.slice()
	let rest = link.delayMs / 1000
	for (const order of link.orders) {
		const used = Math.min(rest, order.dt)
		for (let k = 0; k < 3; k++) {
			ahead[k] += order.vel[k] * used
		}
		rest -= used
		if (rest <= 0) {
			break
		}
	}
	let miss = sub(target, ahead)
	if (len(miss) > 7) {
		// 壁に引っかかるなどして大きく離れたら、座席へ戻す
		api.setPosition(pid, target[0], target[1], target[2])
		Object.assign(link, { orders: [], log: [] })
		miss = [0, 0, 0]
	}
	const want = add(vel, miss, 5)
	api.setVelocity(pid, want[0], want[1], want[2])
	link.orders.unshift({ vel: want, dt })
	link.orders.length = Math.min(link.orders.length, 12)
	link.sent = add(link.sent, want, dt)
}
const seatFeet = (m, origin) => add(seatNeck(m, origin), [0, -NECK_HEIGHT, 0], 1)
// 退出したり倒れたりした乗員を外す
const dropLostRiders = (jet, now) => {
	for (const m of crewOf(jet)) {
		if (!api.playerIsInGame(m.pid) || !api.isAlive(m.pid)) {
			releaseRider(m, "none", now)
			refreshInteraction(jet)
		}
	}
}

// 戦場の端に見えない壁があるように、外へ向かう速さだけを消す。機体は壊れず、壁に沿って滑る。
// 壁の位置は戦場のコードが決める（単体で使うときは、どこまでも飛べる）
const keepInWar = (jet, seen, want, now) => {
	const walls = askWar("getWarAirWalls", jet.pilot)
	if (!walls) {
		return
	}
	const at = add(seen, jet.ahead, 1)
	let held = false
	for (const axis of [0, 2]) {
		// 壁に近づくほど遅くし、外へ出ていたら中へ押し戻す
		const v = clamp(want[axis], Math.min((walls.min[axis] - at[axis]) * 2, 12), Math.max((walls.max[axis] - at[axis]) * 2, -12))
		held = held || Math.abs(v - want[axis]) > 3
		want[axis] = v
	}
	if (held && now >= (jet.wallNoticeAt || 0)) {
		jet.wallNoticeAt = now + 1500
		safe(() => api.sendFlyingMiddleMessage(jet.pilot, localize(jet.pilot, [{ str: "ここから先は戦場の外です。向きを変えてください", style: { color: "#ff8f8f" } }]), 100, 1200))
	}
}

// 押しているキーから、前後・左右・上下の速さを決める。
// W は押している間だけ全速で、離すと巡航に戻る。S で止まり切ると、W を押すまでその場に浮く
const steerJet = (jet, m, now, dt) => {
	const { modes } = jet.type
	const top = modes[2].speed
	// 下降したまま地面の近くまで来たら、着陸するために止まる
	const landing = jet.height < 4 && !m.keys.has("forward") && api.isPlayerCrouching(m.pid)
	const slower = m.keys.has("back") || landing
	const faster = !slower && m.keys.has("forward")
	if (CFG.autoCruise && !jet.cruising && now >= jet.takeoffUntil) {
		jet.cruising = true
		jet.throttle = Math.max(jet.throttle, modes[1].speed)
	}
	jet.braking = slower
	const target = slower ? 0 : faster ? top : jet.throttle
	const change = (target - jet.speed) * (target < jet.speed ? CFG.brake : CFG.accel)
	jet.speed += clamp(change, -CFG.spoolDown * dt, CFG.spoolUp * dt)
	if (Math.abs(target - jet.speed) < 0.3) {
		jet.speed = target
	}
	if (slower || faster) {
		jet.throttle = !CFG.autoCruise ? jet.speed : slower && jet.speed === 0 ? 0 : modes[1].speed
	}
	const level = !CFG.autoCruise ? jet.throttle : slower ? jet.speed : target // 炎と音に使う、エンジンの強さ
	const mode = level > (modes[1].speed + top) / 2 ? 2 : level > (modes[0].speed + modes[1].speed) / 2 ? 1 : 0
	if (mode !== jet.mode) {
		setMode(jet, mode, now, jet.throttle)
	}
	const side = (m.keys.has("right") ? 1 : 0) - (m.keys.has("left") ? 1 : 0)
	const climb = (m.keys.has("up") ? 1 : 0) - (api.isPlayerCrouching(m.pid) ? 1 : 0)
	jet.side += (side * CFG.sideSpeed - jet.side) * 0.25
	jet.climb += (climb * CFG.climbSpeed - jet.climb) * 0.3
}

// 進む先の地面や壁を調べ、ぶつかりそうなら上昇させる。正面が近いほど、前へ進む速さも落とす
const avoidTerrain = (jet, m, seen, want, now) => {
	if (!CFG.autoAvoid || now < jet.takeoffUntil) {
		return
	}
	const speed = Math.hypot(want[0], want[2])
	const at = add(seen, jet.ahead, 1)
	const belly = at[1] - 1
	const below = blockDistance([at[0], belly, at[2]], [0, -1, 0], 20)
	jet.height = below < 0 ? Infinity : below
	want[1] = Math.max(want[1], -2 - jet.height * 1.5) // 地面に近いほど、ゆっくり降ろす
	if (speed < 3) {
		return
	}
	let climb = -Infinity
	// 真正面。機首と腹の2つの高さで調べる
	const ahead = [want[0] / speed, 0, want[2] / speed]
	const reach = speed * 1.1 + 5
	const gaps = [belly, at[1] + 1.5].map((y) => blockDistance([at[0], y, at[2]], ahead, reach)).filter((gap) => gap >= 0)
	if (gaps.length > 0) {
		const gap = Math.min(...gaps)
		climb = 18
		const slow = clamp((gap - 5) / (speed * 0.7), 0.1, 1)
		want[0] *= slow
		want[2] *= slow
	}
	// 少し先の足元。下降のキーを押している間は、着陸や低空飛行のために降りさせる
	if (!api.isPlayerCrouching(m.pid)) {
		for (const time of [0.15, 0.5, 0.9]) {
			const spot = [at[0] + want[0] * time, at[1] + 2, at[2] + want[2] * time]
			const drop = blockDistance(spot, [0, -1, 0], CFG.avoidHeight + 24)
			if (drop > 0) {
				climb = Math.max(climb, Math.min(18, (CFG.avoidHeight + 3 - drop) / Math.max(time, 0.3)))
			}
		}
	}
	want[1] = Math.max(want[1], climb)
}

const tickFlight = (jet, now, dt) => {
	const pid = jet.pilot
	if (!pid || !api.playerIsInGame(pid) || !api.isAlive(pid)) {
		evacuate(jet, isAirborne(jet), now)
		removeJet(jet)
		return
	}
	const m = jet.crew[0]
	if (jet.hold && (m.keys.has("forward") || m.keys.has("up"))) {
		takeOff(jet, now)
	}
	if (jet.hold) {
		Object.assign(jet, { cruising: false, liftOffAt: now + 100, takeoffUntil: now + 1100, graceUntil: now + 2000 })
	}
	let view = jet.hold ? jet.forward : norm(api.getPlayerFacingInfo(pid).dir, jet.forward)
	if (CFG.levelFlight && view[1] < 0) {
		// 真下を見ている間は、いまの向きのまま進む
		view = Math.hypot(view[0], view[2]) > 0.1 ? norm([view[0], 0, view[2]], jet.forward) : norm([jet.forward[0], 0, jet.forward[2]], [0, 0, 1])
	}

	// 視線方向へ機首を寄せ、曲がる側へ機体を傾ける
	const oldYaw = jet.yaw
	const mixed = add(jet.forward, sub(view, jet.forward), CFG.turnRate)
	jet.forward = len(mixed) < 0.1 ? view : norm(mixed, view)
	updateAttitude(jet)
	const turn = (nearAngle(jet.yaw - oldYaw, 0) / dt) * Math.hypot(jet.forward[0], jet.forward[2])
	jet.roll += (clamp(-turn * 0.5 - (jet.side / CFG.sideSpeed) * 0.35, -MAX_ROLL, MAX_ROLL) - jet.roll) * 0.3
	updateAttitude(jet)

	steerJet(jet, m, now, dt)
	const feet = api.getPosition(pid)
	const seen = [feet[0], feet[1] + NECK_HEIGHT, feet[2]]
	const want = add(jet.forward.map((v) => v * jet.speed), [Math.cos(jet.yaw), 0, -Math.sin(jet.yaw)], jet.side)
	want[1] += jet.climb
	if (now < jet.liftOffAt) {
		Object.assign(jet, { speed: 0, side: 0, climb: 0 })
		want.fill(0)
	} else if (now < jet.takeoffUntil) {
		want[1] = Math.max(want[1], TAKEOFF_SPEED)
	} else if (now < jet.recoverUntil) {
		want[1] = Math.max(want[1], CFG.climbSpeed)
	}
	avoidTerrain(jet, m, seen, want, now)
	if (seen[1] > CFG.maxAltitude) {
		want[1] = Math.min(want[1], 0)
	}
	if (now >= jet.liftOffAt) {
		keepInWar(jet, seen, want, now)
	}
	api.setVelocity(pid, want[0], want[1], want[2])

	const { moved, expected } = trackPosition(jet, seen, want, now, dt)
	placeJet(jet)
	const passengers = crewOf(jet).slice(1)
	if (passengers.length > 0) {
		const origin = add(jet.center, jet.ahead, 1)
		const vel = want.map((v) => v * clamp(jet.flow * 2, 0, 1))
		passengers.forEach((other) => followSeat(other, seatFeet(other, origin), vel, dt))
	}

	checkCrash(jet, moved, expected, seen, now)
	if (jet.state !== "active") {
		return
	}
	tickGun(m, now)
	const bombing = (now < m.leftUntil && m.crew.leftAct === "bomb") || now < (m.bombUntil || 0)
	if (jet.type.bomb && bombing && !jet.hold) {
		dropBomb(m, true, now)
	}
	flightEffects(jet, now)
	rearmBombs(jet, now)
	if (CFG.bombSight && tickCount % 4 === 0 && jet.type.bomb && jet.bombs > 0 && isAirborne(jet)) {
		drawBombSight(m)
	}
	if (tickCount % 5 === 0) {
		crewOf(jet).forEach((other) => updateHud(other, now))
	}
	if (tickCount % 10 === 0 && passengers.length > 0) {
		passengers.filter((other) => !api.playerIsInGame(other.pid) || !api.isAlive(other.pid)).forEach((other) => {
			releaseRider(other, "none", now)
			refreshInteraction(jet)
		})
	}
}

// 進みたい方向に進めず、かつ目の前に固体ブロックがあるときだけ衝突とみなす（回線の遅れと区別する）
const checkCrash = (jet, moved, expected, seen, now) => {
	const speed = len(expected)
	const progress = dot(moved, expected) / (speed * speed || 1)
	if (speed < jet.type.modes[0].speed + 5 || now < jet.graceUntil || progress > 0.35) {
		jet.blockedTicks = 0
		return
	}
	jet.blockedTicks++
	if (jet.blockedTicks < 4) {
		return
	}
	const dir = norm(expected, jet.forward)
	const near = [-1.47, -0.57, 0.13].some((h) => blockDistance([seen[0], seen[1] + h, seen[2]], dir, 2.2) >= 0)
	if (!near) {
		return
	}
	jet.blockedTicks = 0
	jet.speed = 0
	setMode(jet, 0, now, 0)
	jet.graceUntil = now + 1500
	jet.recoverUntil = now + (CFG.autoAvoid ? 1000 : 0)
	say(jet.pilot, "衝突しました。向きを変えて W で進めます", "#ffcf6b")
	sound("carCrash", 0.9, 0.9, jet.center, 80)
	api.shakePlayerCamera(jet.pilot, 0.8, 500)
	damageJet(jet, speed * CFG.crashDamagePerSpeed, null, now)
	jet.invulnUntil = now + 500
}

const flightEffects = (jet, now) => {
	const { exhausts, wingtips, props, tailAt } = jet.type
	const back = jet.forward.map((v) => -v)
	const at = (local) => pointOn(jet, local)
	const tail = at(tailAt)
	// 加算合成だと昼の空で白く飛ぶので、炎は通常の合成で描く。
	// 噴射の速さに幅を持たせ、1tickで進むぶんの隙間を埋めて炎をつなげる
	if (jet.mode === 2) {
		for (const spot of exhausts) {
			const [lo, hi] = box(at(spot), 0.1)
			particles({
				pos1: lo, pos2: hi, dir1: jitter(back, 0.05), dir2: jitter(back, 0.05), life: [0.08, 0.18],
				power: [2, 36], size: [0.22, 0.5], count: 8, colors: FIRE_COLORS,
			})
			particles({
				pos1: at(spot), dir1: back, life: [0.05, 0.09], power: [2, 24], size: [0.14, 0.26], count: 5,
				colors: BURNER_CORE_COLORS,
			})
		}
		if (tickCount % 20 === 0) {
			api.shakePlayerCamera(jet.pilot, 0.08, 900)
		}
	} else if (jet.mode === 1 && tickCount % 3 === 0) {
		for (const spot of exhausts) {
			particles({
				pos1: at(spot), dir1: back, life: [0.06, 0.14], power: [4, 8], size: [0.14, 0.26], count: 3,
				colors: FIRE_COLORS,
			})
		}
	}
	// プロペラ。エンジンの前に、回転する羽根の残像を描く
	if (props && tickCount % 2 === 0) {
		const angle = tickCount * 1.3
		const across = [Math.cos(angle), Math.sin(angle), 0]
		const dir = matVec(jet.mat, across)
		for (const spot of props) {
			const hub = at(spot)
			particles({ pos1: add(hub, dir, -0.95), pos2: add(hub, dir, 0.95), dir1: jet.order, life: [0.06, 0.1], power: [1, 1], size: [0.16, 0.24], count: 8, colors: PROP_COLORS })
		}
	}
	// 速く飛びながら大きく機体を傾けたときだけ、翼の両端から白い筋を引く
	if (jet.mode > 0 && Math.abs(jet.roll) > 0.55 && tickCount % 2 === 0) {
		for (const spot of wingtips) {
			particles({
				texture: "pixel_puff_6", pos1: at(spot), dir1: back, life: [0.5, 0.9], power: [0, 0.3], size: [0.15, 0.3],
				count: 2, colors: VAPOR_COLORS,
			})
		}
	}
	if (now < jet.flareUntil && tickCount % 2 === 0) {
		for (const side of [-1, 1]) {
			const out = matVec(jet.mat, [side * 0.8, -0.3, -1])
			particles({
				texture: "glint", pos1: tail, dir1: jitter(out, 0.25), dir2: jitter(out, 0.25), life: [0.7, 1.4],
				power: [8, 14], size: [0.4, 0.8], count: 4, colors: FLARE_COLORS, gravity: [0, -9, 0], blend: 2,
			})
		}
	}
	if (jet.hp < jet.type.hp * 0.35 && tickCount % 3 === 0) {
		particles({
			texture: "pixel_puff_6", pos1: tail, dir1: [-0.3, 0.2, -0.3], dir2: [0.3, 0.8, 0.3], life: [0.6, 1.2],
			power: [0.5, 1.5], size: [0.5, 1], count: 3, colors: DARK_SMOKE_COLORS,
		})
	}
}

// ============================================================================
// 11. 戦車の走行
// ============================================================================
// 戦車の位置はサーバーが計算し、地面のブロックに沿って動かす。乗員は座席へ運ばれるだけなので、
// 操縦手の通信が遅れても、車体が地面に埋まったり壁を抜けたりしない
const startDriving = (jet, now) => {
	Object.assign(jet, {
		state: "active", order: [0, 0, 0], braking: false, boostAt: 0, invulnUntil: 0,
		cannonReadyAt: now + 800, flareReadyAt: Math.max(now, jet.flareReadyAt || 0), flareUntil: jet.flareUntil || 0,
	})
	startEngine(jet, "carDriveLoop", 0.35, 0.6)
}
const DROP_SCAN = 14 // これより深い穴は、底が見つかるまで少しずつ落ちる
const solidAt = (x, y, z) => api.getBlockSolidity(x, y, z)
// 履帯の1点の足場。top は今の足場の高さ。1段なら上り、2段以上の壁なら null
const footing = (x, z, top, tall) => {
	const bx = Math.floor(x)
	const bz = Math.floor(z)
	if (solidAt(bx, top + 1, bz) || solidAt(bx, top + 2, bz) || (tall && solidAt(bx, top + 3, bz))) {
		return null
	}
	if (solidAt(bx, top, bz)) {
		return top + 1
	}
	for (let y = top - 1; y >= top - DROP_SCAN; y--) {
		if (solidAt(bx, y, bz)) {
			return y + 1
		}
	}
	return top - DROP_SCAN
}
const trackPoint = ([side, front], x, z, yaw) => {
	const c = Math.cos(yaw)
	const s = Math.sin(yaw)
	return [x + c * side + s * front, z - s * side + c * front]
}
// その位置に置いたときの、各点の足場。進めなければ null
const probeTracks = (points, x, z, yaw, tops, from) => {
	const out = []
	for (let i = 0; i < points.length; i++) {
		const tall = Math.abs(points[i][1]) < 2 // 乗員の頭が通る所は、上まで空いているか見る
		const [px, pz] = trackPoint(points[i], x, z, yaw)
		let top = footing(px, pz, tops[i], tall)
		if (top === null && from) {
			// もともと埋まっている点は無視して、壁際から動けなくなるのを防ぐ
			const [ox, oz] = trackPoint(points[i], from.x, from.z, from.yaw)
			top = footing(ox, oz, tops[i], tall) === null ? tops[i] : null
		}
		if (top === null) {
			return null
		}
		out.push(top)
	}
	return out
}
// 行く手をふさぐ土のうや木箱を踏みつぶす。何をつぶせるかは戦場のコードが決める（単体で使うときは、つぶさない）
const crushObstacles = (jet, x, z, yaw, tops) => {
	if (!jet.type.crushes || typeof globalThis.crushWarBlock !== "function") {
		return false
	}
	let crushed = false
	jet.type.track.points.forEach((point, i) => {
		const [bx, bz] = trackPoint(point, x, z, yaw).map(Math.floor)
		for (let y = tops[i] + 1; y <= tops[i] + 3; y++) {
			if (solidAt(bx, y, bz) && globalThis.crushWarBlock(bx, y, bz)) {
				crushed = true
			}
		}
	})
	return crushed
}
const findTankSpot = (type, spots, yaw) => {
	const { points } = type.track
	for (const spot of spots) {
		if ([...jets].some((jet) => jet.type.ground && len(sub(jet.center, spot)) < 6.5)) {
			continue
		}
		const y = Math.round(findGroundY(spot[0], spot[1], spot[2]))
		const tops = probeTracks(points, spot[0], spot[2], yaw, points.map(() => y), null)
		if (tops && tops.every((top) => Math.abs(top - y) <= 1)) {
			return { spot, y, tops }
		}
	}
	return null
}
const average = (list) => list.reduce((sum, v) => sum + v, 0) / list.length
// 足場から、車体の高さと傾きを決める。段差は少しずつ乗り越え、足場が無ければ重力で落ちる
const settleTank = (jet, dt) => {
	const { points, length, width } = jet.type.track
	const highest = Math.max(...jet.tops)
	const heights = jet.tops.map((top) => Math.max(top, highest - 2))
	const mean = (test) => average(heights.filter((_, i) => test(points[i])))
	const front = mean((point) => point[1] > 2)
	const rear = mean((point) => point[1] < -2)
	const right = mean((point) => point[0] > 1)
	const left = mean((point) => point[0] < -1)
	const y = (front + rear) / 2
	const pitch = -Math.atan2(front - rear, length)
	const roll = Math.atan2(right - left, width)
	const drop = jet.center[1] - y
	if (drop > 0.8) {
		jet.fall = Math.min(jet.fall + 22 * dt, 30)
		jet.center[1] = Math.max(y, jet.center[1] - jet.fall * dt)
	} else {
		if (jet.fall > 9) {
			sound("carCrash", 0.6, 0.7, jet.center, 60)
			crewOf(jet).forEach((m) => safe(() => api.shakePlayerCamera(m.pid, 0.6, 300)))
		}
		jet.fall = 0
		jet.center[1] -= drop * 0.35
	}
	jet.pitch += (pitch - jet.pitch) * 0.3
	jet.roll += (roll - jet.roll) * 0.3
	jet.settled = Math.abs(drop) < 0.01 && Math.abs(pitch - jet.pitch) < 0.005 && Math.abs(roll - jet.roll) < 0.005
}
const tooCloseToTank = (jet, x, z) =>
	[...jets].some((other) => {
		if (other === jet || !other.type.ground || Math.abs(other.center[1] - jet.center[1]) > 3) {
			return false
		}
		const gap = Math.hypot(other.center[0] - x, other.center[2] - z)
		return gap < 4.6 && gap < Math.hypot(other.center[0] - jet.center[0], other.center[2] - jet.center[2])
	})

// 操縦手の入力。前後と旋回を -1 から 1 で返す
// 前後と旋回を -1 から 1 で返す。キーの向きは、車体ではなくカメラが基準。
// 車体はその方向へ自動で曲がり、S のときは後ろ向きのまま下がる
const readTankInput = (jet) => {
	const m = jet.crew[0]
	if (!m) {
		return { move: 0, turn: 0 }
	}
	const key = (id) => (m.keys.has(id) ? 1 : 0)
	let ahead = key("forward") - key("back")
	const side = key("right") - key("left")
	jet.braking = api.isPlayerCrouching(m.pid)
	if (jet.braking || ahead !== 0 || side !== 0) {
		m.auto = false
	}
	if (m.auto) {
		ahead = 1
	}
	if (jet.braking || (ahead === 0 && side === 0)) {
		return { move: 0, turn: 0 }
	}
	const { dir } = api.getPlayerFacingInfo(m.pid)
	const back = ahead < 0
	const goal = Math.atan2(dir[0], dir[2]) + (back ? Math.atan2(-side, 1) : Math.atan2(side, ahead))
	const diff = nearAngle(goal - jet.yaw, 0)
	const wide = Math.abs(diff) > 1.2
	// 大きく曲がるときは、その場で回ってから走る。壁に当たって回れなければ、少し動いて抜け出す
	const pace = wide ? (jet.turnBlocked ? 0.4 : 0) : Math.max(0.4, Math.cos(diff))
	return { move: back ? -pace : pace, turn: clamp(diff * 2.5, -1, 1) }
}

// 車体から見た、乗員の視線の角度
const lookFrom = (jet, m) => {
	const d = matTVec(jet.mat, norm(api.getPlayerFacingInfo(m.pid).dir, jet.forward))
	return { yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(clamp(d[1], -1, 1)) }
}
const slew = (from, to, max) => from + clamp(nearAngle(to - from, 0), -max, max)
// 砲塔・主砲・重機関銃を、それぞれの乗員の視線へ向ける。角度は車体から見た向きで持つ
const aimTurrets = (jet, turned, dt) => {
	const [driver, commander] = jet.crew
	if (driver) {
		const { yaw, pitch } = lookFrom(jet, driver)
		// 車体が回った分を先に打ち消し、旋回中も砲塔が狙いを保つようにする
		jet.turretYaw = nearAngle(slew(jet.turretYaw - turned, yaw, jet.type.drive.turretRate * dt), 0)
		jet.gunPitch += clamp(clamp(pitch, -0.16, 0.42) - jet.gunPitch, -2.5 * dt, 2.5 * dt)
	}
	if (commander && jet.type.mountAt.mg) {
		const { yaw, pitch } = lookFrom(jet, commander)
		jet.mgYaw = nearAngle(slew(jet.mgYaw - turned, yaw, 8 * dt), 0)
		jet.mgPitch += (clamp(pitch, -0.4, 1.35) - jet.mgPitch) * 0.6
	}
	jet.recoil = jet.recoil < 0.02 ? 0 : jet.recoil * 0.72
	updateMounts(jet)
}
const updateMounts = (jet) => {
	if (!jet.type.mountAt) {
		return
	}
	const { turret, gun, mg } = jet.type.mountAt
	const turretMat = matMul(jet.mat, eulerToMat(0, jet.turretYaw, 0))
	const turretAt = matVec(jet.mat, turret)
	const gunMat = matMul(turretMat, eulerToMat(-jet.gunPitch, 0, 0))
	const gunAt = add(turretAt, matVec(turretMat, gun), 1)
	jet.mounts = {
		turret: { mat: turretMat, at: turretAt },
		gun: { mat: gunMat, at: add(gunAt, [gunMat[2], gunMat[5], gunMat[8]], -jet.recoil) }, // 撃った反動で砲身が下がる
		mg: mg ? { mat: matMul(jet.mat, eulerToMat(-jet.mgPitch, jet.mgYaw, 0)), at: add(turretAt, matVec(turretMat, mg), 1) } : null,
	}
}

// しばらく撃たれていない戦車と砲台を、少しずつ直す
const isRepairing = (jet, { repairDelayMs }, now) => jet.hp < jet.type.hp && now - (jet.hurtAt || 0) > repairDelayMs
const repairSlowly = (jet, settings, now) => {
	if (tickCount % 20 === 0 && jet.state !== "wreck" && isRepairing(jet, settings, now)) {
		jet.hp = Math.min(jet.type.hp, jet.hp + settings.repairPerSec)
	}
}
const tickTank = (jet, now, dt) => {
	repairSlowly(jet, CFG.tank, now)
	const c = jet.type.drive
	dropLostRiders(jet, now)
	const crew = crewOf(jet)
	if (!jet.pilot && jet.state === "active") {
		parkTank(jet, now)
	}
	if (tickCount % 20 === 0) {
		jet.settled = false // 止まっている間も、足元が崩れていないかをたまに見る
	}
	if (crew.length === 0 && jet.settled && jet.speed === 0) {
		return
	}

	const { move, turn } = readTankInput(jet)
	const wanted = move * (move > 0 ? c.maxSpeed : c.reverseSpeed)
	const rate = (jet.braking ? c.brake : wanted * jet.speed < 0 || wanted === 0 ? c.accel * 1.8 : c.accel) * dt
	jet.speed += clamp(wanted - jet.speed, -rate, rate)
	const spin = turn * c.turnRate * (1 - 0.35 * Math.min(1, Math.abs(jet.speed) / c.maxSpeed)) * dt

	const old = jet.center.slice()
	let turned = 0
	const from = { x: old[0], z: old[2], yaw: jet.yaw }
	const tryPlace = (yaw, dist, side = 0) => {
		const x = from.x + Math.sin(yaw) * dist + Math.cos(yaw) * side
		const z = from.z + Math.cos(yaw) * dist - Math.sin(yaw) * side
		const tops = dist !== 0 && tooCloseToTank(jet, x, z) ? null : probeTracks(jet.type.track.points, x, z, yaw, jet.tops, from)
		if (!tops) {
			return false
		}
		turned = yaw - from.yaw
		Object.assign(jet, { tops, yaw, center: [x, jet.center[1], z] })
		return true
	}
	const dist = jet.speed * dt
	const moving = spin !== 0 || dist !== 0
	if ((moving || !jet.settled) && !tryPlace(jet.yaw + spin, dist)) {
		// 角が当たって進めないときは、少し横や後ろへ押し出されながら曲がる。それも無理なら、進むだけ、曲がるだけの順に試す
		const push = 0.14
		const ahead = jet.yaw + spin
		if (moving && crushObstacles(jet, from.x + Math.sin(ahead) * dist, from.z + Math.cos(ahead) * dist, ahead, jet.tops)) {
			sound("carCrash", 0.35, 1.3, jet.center, 40)
		}
		const slid = moving && (
			tryPlace(ahead, dist) ||
			[push, -push].some((side) => tryPlace(jet.yaw + spin, dist * 0.6, side)) ||
			(spin !== 0 && [[0, 0], [-push, 0], [push, 0], [0, push], [0, -push]].some(([back, side]) => tryPlace(jet.yaw + spin, back, side))) ||
			(spin !== 0 && tryPlace(jet.yaw, dist)))
		if (slid) {
			jet.speed *= 0.9
		} else {
			if (Math.abs(jet.speed) > 4) {
				sound("carCrash", 0.6, 0.8, jet.center, 60)
				crew.forEach((m) => safe(() => api.shakePlayerCamera(m.pid, 0.4, 250)))
			}
			jet.speed = 0
		}
	}
	jet.turnBlocked = spin !== 0 && turned === 0
	settleTank(jet, dt)
	jet.mat = eulerToMat(jet.pitch, jet.yaw, jet.roll)
	jet.forward = matVec(jet.mat, [0, 0, 1])
	jet.vel = sub(jet.center, old).map((v) => v / dt)
	jet.lead = jet.vel.map((v) => (v * CFG.renderDelayMs) / 1000)
	aimTurrets(jet, turned, dt)
	placeJet(jet)

	for (const m of crew) {
		followSeat(m, seatFeet(m, jet.center), jet.vel, dt)
		showBody(m, !!m.crew.exposed && Math.abs(jet.speed) < 1) // 走っている間は、体が車体から遅れて見えるので隠す
		tickGun(m, now)
		if (tickCount % 5 === 0) {
			updateHud(m, now)
		}
	}
	tankEffects(jet, now)
}

const tankEffects = (jet, now) => {
	const pace = Math.abs(jet.speed) / jet.type.drive.maxSpeed
	const { length, width } = jet.type.track
	if (jet.audio !== null && tickCount % 6 === 0) {
		api.updateAudioEntity(jet.audio, { volume: 0.35 + pace * 0.35, rate: 0.55 + pace * 0.45 })
	}
	if (pace > 0.15 && tickCount % 3 === 0) {
		const end = (jet.speed > 0 ? -length : length) / 2
		for (const side of [-width * 0.42, width * 0.42]) {
			const [lo, hi] = box(pointOn(jet, [side, 0.15, end]), 0.25)
			particles({
				texture: "pixel_puff_6", pos1: lo, pos2: hi, dir1: [-0.4, 0.3, -0.4], dir2: [0.4, 1, 0.4], life: [0.5, 1.1],
				power: [0.5, 1.8], size: [0.5, 1], count: 2, colors: DUST_COLORS,
			})
		}
	}
	if (jet.pilot && tickCount % 8 === 0) {
		particles({
			texture: "pixel_puff_6", pos1: pointOn(jet, [0.8, 1.2, -length / 2 - 0.3]), dir1: [-0.2, 0.6, -0.2], dir2: [0.2, 1.2, 0.2], life: [0.5, 1],
			power: [0.4, 1], size: [0.3, 0.6], count: 2, colors: DARK_SMOKE_COLORS,
		})
	}
	if (now < jet.flareUntil && tickCount % 3 === 0) {
		smokeRing(jet, 9)
	}
	if (jet.hp < jet.type.hp * 0.35 && tickCount % 4 === 0) {
		darkSmoke(pointOn(jet, [0, 1.6, -length * 0.4]), 0.3, 3)
	}
}

// --- 固定砲台 ---
// 射手は回転の中心にいるので、砲台の向きだけを視線に合わせ、体はその場に留める
const tickTurret = (jet, now, dt) => {
	dropLostRiders(jet, now)
	const m = jet.crew[0]
	if (!m && jet.state === "active") {
		parkTank(jet, now)
		refreshInteraction(jet)
	}
	repairSlowly(jet, CFG.turret, now)
	if (jet.hp < jet.type.hp * 0.35 && tickCount % 5 === 0) {
		darkSmoke(coreOf(jet), 0.4, 3)
	}
	if (!m) {
		return
	}
	const { turn, low, high } = jet.type.aim
	const { yaw, pitch } = lookFrom(jet, m)
	jet.turretYaw = nearAngle(slew(jet.turretYaw, yaw, turn * dt), 0)
	jet.gunPitch += clamp(clamp(pitch, low, high) - jet.gunPitch, -4 * dt, 4 * dt)
	jet.recoil = jet.recoil < 0.02 ? 0 : jet.recoil * 0.72
	updateMounts(jet)
	placeJet(jet)
	followSeat(m, seatFeet(m, jet.center), NO_OFFSET, dt)
	showBody(m, true)
	tickGun(m, now)
	if (tickCount % 5 === 0) {
		updateHud(m, now)
	}
}
// 砲台を置く。壊された砲台は作り直さない
const updateTurretSites = (now) => {
	turretSites = turretSites.filter(({ jet }) => !jet || jet.state !== "removed" || jet.hp > 0)
	for (const site of turretSites) {
		if (site.jet && site.jet.state === "removed") {
			site.jet = null // 壊されたのではなく、不具合などで消えたとき
			site.rebuildAt = now + 5000
		}
		if (!site.jet && now >= site.rebuildAt) {
			const { type, team, pos, yaw } = site
			site.jet = createVehicle(type, { owner: null, team, center: pos, yaw, tops: [], parkedUntil: Infinity })
			site.rebuildAt = now + 5000 // メッシュが足りず作れなかったときは、少し待ってやり直す
		}
	}
}
const removeTurrets = () => {
	const old = turretSites
	turretSites = []
	old.forEach(({ jet }) => jet && removeJet(jet))
}

// ============================================================================
// 12. 右側の表示と、毎tickの処理
// ============================================================================
const GOOD = "#8fe388"
const WARN = "#ffb36b"
const readyRow = (label, readyAt, now) => [`${label}  ${now >= readyAt ? "READY" : secondsLeft(readyAt, now)}`, now >= readyAt ? GOOD : WARN]
const crewRow = (jet, label) => [`${label}  ${crewOf(jet).length}/${jet.crew.length}人`, "#ffffff"]
const flareRow = (jet, now) => {
	const [text, color] = readyRow(jet.type.flare.label + "CT", jet.flareReadyAt, now)
	return now < jet.flareUntil ? [jet.type.flare.label + "CT  作動中", color] : [text, color]
}
const airRows = (m, now) => {
	const { jet, index } = m
	const { missile, bomb, modes, crew } = jet.type
	const mode = modes[jet.mode]
	const speed = jet.hold ? ["搭乗待ち", "#ffd86b"] : jet.braking ? ["減速中", "#ffd86b"] : jet.speed < 1 ? ["停止中", GOOD] : [mode.name, mode.color]
	const rows = [
		[`速度  ${Math.round(jet.speed)}  ${speed[0]}`, speed[1]],
		...(index === 0 && jet.mode === 0 && !jet.hold ? [["発進・加速  Wキー", GOOD]] : []),
		["高度  " + Math.round(jet.neck[1] - NECK_HEIGHT), "#ffffff"],
	]
	if (crew.length > 1) {
		rows.push(crewRow(jet, "搭乗人数"))
	}
	if (index === 0) {
		const locked = missile ? lockTarget(m) : null
		if (locked) {
			rows.push([`ロックオン  ${locked.type.noun}`, "#ff9a4d"])
		}
		if (missile) {
			rows.push(readyRow(missile.label + "CT", jet.missileReadyAt, now))
		}
		if (bomb) {
			rows.push([`${bomb.label}  残り ${jet.bombs} / ${bomb.load}`, jet.bombs > 0 ? GOOD : "#ff7b7b"])
		}
		rows.push(flareRow(jet, now))
	}
	if (crew.length > 1) {
		const waiting = crewOf(jet).length - (jet.pilot ? 1 : 0)
		rows.push(...(index > 0
			? [["空挺降下  Fキー", GOOD]]
			: jet.hold
				? [["離陸  Wキー", GOOD]]
				: [[`空挺降下  乗客 ${waiting}人が降下できます`, waiting > 0 ? GOOD : "#c8d2dc"]]))
	}
	return rows
}
const tankRows = (m, now) => {
	const { jet, index } = m
	const { drive, cannon } = jet.type
	const state = jet.braking ? "  ブレーキ" : jet.crew[0] && jet.crew[0].auto ? "  自動前進" : ""
	const rows = [[`速度  ${Math.abs(jet.speed).toFixed(0)} / ${drive.maxSpeed}${state}`, "#ffffff"], crewRow(jet, "乗員")]
	rows.push(index === 0
		? readyRow(cannon.shell.label, jet.cannonReadyAt, now)
		: [jet.pilot ? "12.7mm重機関銃  全周射撃" : "操縦手がいません", jet.pilot ? GOOD : WARN])
	rows.push(flareRow(jet, now))
	if (isRepairing(jet, CFG.tank, now)) {
		rows.push(["自動修理中", GOOD])
	}
	return rows
}
const turretRows = (m, now) => {
	const { jet } = m
	const { cannon, status } = jet.type
	return [
		cannon ? readyRow(cannon.shell.label, jet.cannonReadyAt, now) : [`${m.crew.tools[0].name}  ${status}`, GOOD],
		["離れる  Fキー", "#c8d2dc"],
	]
}
// 操作ガイド。チャットの案内はすぐ流れて消えるので、乗っている間は画面の中央下に出し続ける
const helpLines = ({ pid, jet, index, crew, mobile }) => {
	if (hiddenHelp.has(pid)) {
		return []
	}
	const drives = index === 0 && !jet.type.fixed
	if (mobile) {
		return [...(drives && !jet.type.ground ? ["見ている方向へ自動で飛びます   ジャンプ 全速と巡航の切り替え"] : []), "移動・視点・降りる は画面のボタン   武器はスロットを選んでタップ"]
	}
	return [...(drives ? [jet.type.ground ? TANK_KEYS : AIR_KEYS] : []), crew.guide[crew.guide.length - 1], "H 操作ガイドを消す"]
}
const showHelp = (m) => {
	const lines = localize(m.pid, helpLines(m))
	const text = lines.join("\n")
	if (text !== m.helpText) {
		m.helpText = text
		api.setClientOption(m.pid, "middleTextLower", text && [{ str: text, style: { color: "#ffe9b0", fontSize: "15px" } }])
	}
}
const updateHud = (m, now) => {
	showHelp(m)
	const { jet, pid } = m
	const { type } = jet
	const hp = Math.max(0, Math.ceil(jet.hp))
	const hpColor = hp > type.hp * 0.6 ? GOOD : hp > type.hp * 0.3 ? "#ffd86b" : "#ff7b7b"
	const rows = [
		[`${type.group === "jet" ? "機体" : type.noun}HP  ${hp} / ${type.hp}`, hpColor],
		...(type.fixed ? turretRows(m, now) : type.ground ? tankRows(m, now) : airRows(m, now)),
		["視点  " + viewOf(m).name, "#ffffff"],
		...(askWar("getWarHudRows", pid) || []), // 試合の残り時間など
	]
	const key = JSON.stringify(rows)
	if (key !== m.hudText) {
		m.hudText = key
		api.setClientOption(
			pid, "RightInfoText",
			rows.map(([str, color], i) => ({ str: localize(pid, str) + (i < rows.length - 1 ? "\n" : ""), style: { color } })),
		)
	}
}

// 他の要因で部品メッシュが消されたときに作り直す
const repairParts = (jet, now) => {
	if (now < jet.rebuildAt || !jet.parts.includes(null)) {
		return
	}
	jet.rebuildAt = now + 1000
	for (let i = 0; i < jet.parts.length; i++) {
		if (!jet.parts[i]) {
			createPart(jet, i)
		}
	}
	if (jet.state === "active" && !jet.type.ground) {
		setNozzleGlow(jet, jet.mode)
	}
	placeJet(jet)
}

const tickJet = (jet, now, dt) => {
	if (jet.state === "wreck") {
		tickWreck(jet, now, dt)
	} else if (jet.type.fixed) {
		tickTurret(jet, now, dt)
	} else if (jet.type.ground) {
		tickTank(jet, now, dt)
	} else if (jet.state === "active") {
		tickFlight(jet, now, dt)
	}
	if (jet.state === "parked" && crewOf(jet).length === 0 && now >= jet.parkedUntil) {
		removeJet(jet)
	}
	if (jet.state === "active" || jet.state === "parked") {
		repairParts(jet, now)
	}
}

const jetTick = (ms) => {
	const now = api.now()
	const dt = (ms || 50) / 1000
	tickCount++
	if (tickCount === 1) {
		cleanUpAfterReload(now)
	}
	for (const jet of [...jets]) {
		try {
			tickJet(jet, now, dt)
			jet.errors = 0
		} catch (e) {
			logError(e)
			// 失敗が続く機体は、乗員を解放してから片付ける
			if (++jet.errors >= 20) {
				removeJet(jet)
			}
		}
	}
	if (tickCount % 10 === 0) {
		safe(() => updateTurretSites(now))
	}
	for (const shot of [...projectiles]) {
		try {
			tickShot(shot, now, dt)
		} catch (e) {
			logError(e)
			removeShot(shot)
		}
	}
	tickBursts(now)
	for (const [pid, glide] of [...gliders]) {
		try {
			tickGlide(pid, glide, now)
		} catch (e) {
			logError(e)
			endGlide(pid)
		}
	}
	while (joinChecks.length && joinChecks[0].at <= now) {
		const { pid } = joinChecks.shift()
		if (safe(() => api.playerIsInGame(pid), false) && !riders.has(pid)) {
			restoreFromBackup(pid, false)
		}
	}
	if ((entitiesDirty && now - entitiesSavedAt > 1000) || (liveEntities.size > 0 && now - entitiesSavedAt > 60000)) {
		saveEntityList(now)
	}
}

// ============================================================================
// 13. 入力とイベント
// ============================================================================
// チャットの命令で呼び出す。戦場では、ショップと同じ決まった場所から出し、そのまま乗せる
const callOut = (pid, typeId, now) => {
	if (findNearby(pid, TYPES[typeId]) || askWar("launchWarSortie", pid, typeId) !== true) {
		summon(pid, typeId, now)
	}
}
const COMMANDS = {
	"!jet": (pid, now, word) => {
		const typeId = word || "stealth"
		if (!Object.prototype.hasOwnProperty.call(TYPES, typeId) || TYPES[typeId].ground) {
			say(pid, "!jet stealth ステルス戦闘機   !jet attacker 対地攻撃機   !jet transport 輸送機", "#ffcf6b")
			return
		}
		callOut(pid, typeId, now)
	},
	"!transport": (pid, now) => callOut(pid, "transport", now),
	"!tank": (pid, now, word) => {
		if (word && word !== "light") {
			say(pid, "!tank 主力戦車   !tank light 軽戦車", "#ffcf6b")
			return
		}
		callOut(pid, word ? "lightTank" : "tank", now)
	},
	"!eject": (pid, now) => {
		if (riders.has(pid)) {
			leaveJet(pid, now)
		} else if (!askWar("leaveWarCar", pid)) {
			say(pid, "乗り物や砲台に乗っていません", "#ffcf6b")
		}
	},
}

// 右クリックで乗る機体を決める。メッシュを直接狙えていないときは視線と機体の交差で判定する
const findJetToBoard = (pid, targetEId) => {
	const direct = targetEId ? partJet.get(targetEId) : null
	if (direct) {
		return direct
	}
	const open = [...jets].filter(hasFreeSeat)
	if (open.length === 0) {
		return null
	}
	const eye = add(api.getPosition(pid), [0, EYE_HEIGHT, 0], 1)
	const dir = norm(api.getPlayerFacingInfo(pid).dir, [0, 0, 1])
	let best = null
	for (const jet of open) {
		const dist = hitJet(eye, dir, CFG.boardRange, jet, 0)
		if (dist >= 0 && (!best || dist < best.dist)) {
			best = { jet, dist }
		}
	}
	return best && best.jet
}
// 処理したら true
const onAlt = (pid, targetEId) => {
	const now = api.now()
	const own = riders.get(pid)
	if (own) {
		return handleTool(own, now)
	}
	const jet = findJetToBoard(pid, targetEId)
	if (!jet || (jet.state !== "parked" && !(jet.state === "active" && jet.crew.length > 1))) {
		return false
	}
	// 押しっぱなしの間は、同じ案内を何度も出さない
	const last = altInput.get(pid)
	altInput.set(pid, { at: now, slot: -1 })
	if (last && last.slot === -1 && now - last.at < HOLD_GAP_MS) {
		return true
	}
	if (isEnemyJet(pid, jet)) {
		say(pid, `敵チームの${jet.type.noun}${jet.type.fixed ? "は使えません" : "には乗れません"}`, "#ffcf6b")
		return true
	}
	boardJet(pid, jet, now)
	return true
}

const onLeave = (pid) => {
	const now = api.now()
	const m = riders.get(pid)
	if (m) {
		const { jet, backup, index } = m
		if (index === 0 && !jet.type.ground) {
			evacuate(jet, isAirborne(jet), now)
		}
		releaseRider(m, "none", now)
		// 退出時の復元が保存に間に合わない場合に備え、控えは次の参加まで残す
		saveBackup(pid, backup)
		if (index === 0 && jet.type.ground) {
			parkTank(jet, now)
		}
		if (index === 0 && !jet.type.ground) {
			removeJet(jet)
		} else {
			refreshInteraction(jet)
		}
	}
	removeOwnParked(pid, true)
	const glide = gliders.get(pid)
	if (glide) {
		endGlide(pid)
		saveBackup(pid, { slots: glide.slots, opts: glide.opts })
	}
	altInput.delete(pid)
	lastSummonAt.delete(pid)
	lastView.delete(pid)
	hiddenHelp.delete(pid)
	if (entitiesDirty) {
		saveEntityList(now)
	}
}
// その人が出した、無人の機体を片付ける
const removeOwnParked = (pid, withTanks) => {
	for (const jet of [...jets]) {
		if (jet.owner === pid && jet.state === "parked" && crewOf(jet).length === 0 && (withTanks || !jet.type.ground)) {
			removeJet(jet)
		}
	}
}
// その人を席やグライダーから外し、持ち物を元に戻す。操縦していた航空機は片付け、戦車はその場に残す
const leaveSeat = (pid, now) => {
	const m = riders.get(pid)
	if (m) {
		const { jet, index } = m
		api.setVelocity(pid, 0, 0, 0)
		if (index === 0 && !jet.type.ground) {
			evacuate(jet, isAirborne(jet), now)
		}
		releaseRider(m, "none", now)
		if (index > 0) {
			refreshInteraction(jet)
		} else if (jet.type.ground) {
			parkTank(jet, now)
			refreshInteraction(jet)
		} else {
			removeJet(jet)
		}
	}
	endGlide(pid)
}

const shutdown = () => {
	clearVehicles()
	for (const pid of [...gliders.keys()]) {
		endGlide(pid)
	}
	saveEntityList(api.now())
}

// ============================================================================
// 14. コールバック登録（既存の同名コールバックは残して先に呼ぶ）
// ============================================================================
// 対戦ゲーム側から使う関数
globalThis.isJetPilot = (id) => riders.has(id) && !riders.get(id).jet.type.ground // 航空機に乗っている（乗客も含む）
globalThis.isInVehicle = (id) => riders.has(id) // 戦車も含めて、何かに乗っている
// 滑走路などの決まった場所 pos（候補を並べた一覧でもよい）に、dir へ向けて出し、そのまま乗せる
globalThis.launchJetAt = (id, pos, dir, typeId = "stealth") => {
	const now = api.now()
	summon(id, typeId, now, { spots: Array.isArray(pos[0]) ? pos : [pos], dir })
	const jet = [...jets].find((j) => j.owner === id && j.state === "parked" && j.type === TYPES[typeId])
	if (jet) {
		boardJet(id, jet, now)
	}
}
// 乗り物やグライダーから降ろし、元の状態へ戻す。戦車はその場に残す
globalThis.leaveVehicle = (id) => {
	leaveSeat(id, api.now())
	removeOwnParked(id, false)
}
// 試合終了などで、その人の機体・戦車・グライダーをすべて片付けて元の状態へ戻す
globalThis.dismissJet = (id) => {
	leaveSeat(id, api.now())
	removeOwnParked(id, true)
}

// 乗客を待っている味方の機体に乗せる。乗れたら true
globalThis.joinWaitingJet = (id, typeId) => {
	const jet = [...jets].find((j) => j.type === TYPES[typeId] && j.state === "active" && j.hold && !!j.team && j.team === askWar("getWarTeam", id) && j.crew.includes(null))
	if (jet) {
		boardJet(id, jet, api.now())
	}
	return riders.has(id)
}
// その場所の近くに機体があるか。戦場の修復で、機体をブロックに埋めないために使う
globalThis.isVehicleNear = (pos, range) => [...jets].some((jet) => !jet.type.fixed && len(sub(jet.center, pos)) <= range)
// 固定砲台を team の物として並べる。前に置いた砲台は、使っている人をその場に降ろして片付ける
// list は { type: "aa" / "at" / "mg", pos: 足元の位置, dir: 正面の向き } の一覧
globalThis.setWarTurrets = (team, list) => {
	removeTurrets()
	turretSites = list.map(({ type, pos, dir }) => ({ type: TYPES[type], pos: pos.slice(), yaw: Math.atan2(dir[0], dir[2]), team, jet: null, rebuildAt: 0 }))
	updateTurretSites(api.now())
}
// 出ている機体・戦車・砲台・弾をすべて消す。乗っている人は降ろす
globalThis.clearVehicles = () => {
	removeTurrets()
	bursts.length = 0
	;[...projectiles].forEach(removeShot)
	;[...jets].forEach(removeJet)
}

const existing = (fn) => (typeof fn === "function" && !fn.isJetCallback ? fn : () => undefined)
const mark = (fn) => {
	fn.isJetCallback = true
	return fn
}

const prevTick = existing(typeof tick === "undefined" ? null : tick)
tick = mark((ms) => {
	prevTick(ms)
	jetTick(ms)
})

const prevChat = existing(typeof onPlayerChat === "undefined" ? null : onPlayerChat)
onPlayerChat = mark((playerId, message, channelName) => {
	const words = String(message).trim().toLowerCase().split(/\s+/)
	const name = words[0]
	const word = words[1] || ""
	const extra = words[2]
	if (Object.prototype.hasOwnProperty.call(COMMANDS, name) && extra === undefined && (word === "" || name === "!jet" || name === "!tank")) {
		safe(() => COMMANDS[name](playerId, api.now(), word))
		return false
	}
	return prevChat(playerId, message, channelName)
})

const prevAlt = existing(typeof onPlayerAltAction === "undefined" ? null : onPlayerAltAction)
onPlayerAltAction = mark((playerId, x, y, z, block, targetEId) => {
	if (!safe(() => onAlt(playerId, targetEId), false)) {
		return prevAlt(playerId, x, y, z, block, targetEId)
	}
})

const prevClickUp = existing(typeof onPlayerClickUp === "undefined" ? null : onPlayerClickUp)
onPlayerClickUp = mark((playerId, wasAltClick, x, y, z, block, targetEId) => {
	const m = riders.get(playerId)
	if (m && wasAltClick) {
		altInput.delete(playerId)
		// 短いクリックでも最低1発は出るよう、撃つ前なら止めない
		if (m.nextShotAt > m.gunUntil - 200) {
			m.gunUntil = 0
		}
	}
	if (m && !wasAltClick) {
		m.leftUntil = 0
	}
	return prevClickUp(playerId, wasAltClick, x, y, z, block, targetEId)
})

const prevJump = existing(typeof onPlayerJump === "undefined" ? null : onPlayerJump)
onPlayerJump = mark((playerId) => {
	const m = riders.get(playerId)
	if (m) {
		safe(() => onJump(m, api.now()))
	}
	return prevJump(playerId)
})

// 乗っている間のキー。走行と飛行は押している間だけ働き、ほかは押した瞬間に働く
const prevPressed = existing(typeof onPlayerPressedButton === "undefined" ? null : onPlayerPressedButton)
onPlayerPressedButton = mark((playerId, buttonId) => {
	const m = riders.get(playerId)
	if (m && String(buttonId).startsWith(BUTTON_PREFIX)) {
		safe(() => pressKey(m, buttonId.slice(BUTTON_PREFIX.length), api.now()))
		return
	}
	return prevPressed(playerId, buttonId)
})
const prevReleased = existing(typeof onPlayerReleasedButton === "undefined" ? null : onPlayerReleasedButton)
onPlayerReleasedButton = mark((playerId, buttonId) => {
	if (String(buttonId).startsWith(BUTTON_PREFIX)) {
		const m = riders.get(playerId)
		if (m) {
			m.keys.delete(buttonId.slice(BUTTON_PREFIX.length))
		}
		return
	}
	return prevReleased(playerId, buttonId)
})

// 左クリックは、どのスロットを選んでいても主な武器を撃つ。スマホでは右クリックと区別できないので使わない
const prevClick = existing(typeof onPlayerClick === "undefined" ? null : onPlayerClick)
onPlayerClick = mark((playerId, wasAltClick, x, y, z, block, targetEId) => {
	const m = riders.get(playerId)
	if (m && !wasAltClick && !m.mobile && m.crew.leftAct) {
		safe(() => pressLeft(m, api.now()))
	}
	return prevClick(playerId, wasAltClick, x, y, z, block, targetEId)
})

const prevSelect = existing(typeof onPlayerSelectInventorySlot === "undefined" ? null : onPlayerSelectInventorySlot)
onPlayerSelectInventorySlot = mark((playerId, slotIndex) => {
	const m = riders.get(playerId)
	if (m) {
		safe(() => onSelectSlot(m, slotIndex, api.now()))
	}
	return prevSelect(playerId, slotIndex)
})

const prevJoin = existing(typeof onPlayerJoin === "undefined" ? null : onPlayerJoin)
onPlayerJoin = mark((playerId, fromGameReset) => {
	prevJoin(playerId, fromGameReset)
	joinChecks.push({ pid: playerId, at: api.now() + 1000 })
})

const prevLeave = existing(typeof onPlayerLeave === "undefined" ? null : onPlayerLeave)
onPlayerLeave = mark((playerId, serverIsShuttingDown) => {
	safe(() => onLeave(playerId))
	return prevLeave(playerId, serverIsShuttingDown)
})

const prevClose = existing(typeof onClose === "undefined" ? null : onClose)
onClose = mark((serverIsShuttingDown) => {
	safe(shutdown)
	return prevClose(serverIsShuttingDown)
})

// 死亡時は、持ち物が落ちる前に操縦アイテムを元の持ち物へ戻す
const prevKill = existing(typeof onAttemptKillPlayer === "undefined" ? null : onAttemptKillPlayer)
onAttemptKillPlayer = mark((killedPlayer, attackingLifeform) => {
	const result = prevKill(killedPlayer, attackingLifeform)
	if (result !== "preventDeath") {
		safe(() => {
			const m = riders.get(killedPlayer)
			if (m && m.index === 0 && !m.jet.type.ground) {
				explosionEffect(m.jet.center, 1)
			}
			leaveSeat(killedPlayer, api.now())
		})
	}
	return result
})

// 搭乗中の人への攻撃は、機体HPが肩代わりする
const absorbDamage = (riderId, attackerId, damage, item, info) => {
	const m = riders.get(riderId)
	if (!m) {
		return false
	}
	const cause = info && info.cause
	if (cause !== "Fall") {
		safe(() => damageFromGame(m.jet, damage * CFG.incomingDamageMult, attackerId, item, cause, api.now()))
	}
	return true
}
const prevPvp = existing(typeof onPlayerDamagingOtherPlayer === "undefined" ? null : onPlayerDamagingOtherPlayer)
onPlayerDamagingOtherPlayer = mark((attacker, damaged, damage, withItem, bodyPart, damagerDbId, info) => {
	const result = prevPvp(attacker, damaged, damage, withItem, bodyPart, damagerDbId, info)
	if (result === "preventDamage") {
		return result
	}
	return absorbDamage(damaged, attacker, typeof result === "number" ? result : damage, withItem, info) ? "preventDamage" : result
})
const prevMobHit = existing(typeof onMobDamagingPlayer === "undefined" ? null : onMobDamagingPlayer)
onMobDamagingPlayer = mark((mobId, damaged, damage, withItem, info) => {
	const result = prevMobHit(mobId, damaged, damage, withItem, info)
	if (result === "preventDamage") {
		return result
	}
	return absorbDamage(damaged, null, typeof result === "number" ? result : damage, withItem, info) ? "preventDamage" : result
})
const prevMeshHit = existing(typeof onPlayerDamagingMeshEntity === "undefined" ? null : onPlayerDamagingMeshEntity)
onPlayerDamagingMeshEntity = mark((playerId, damagedId, damage, withItem) => {
	const jet = partJet.get(damagedId)
	if (jet && !(riders.has(playerId) && riders.get(playerId).jet === jet)) {
		safe(() => {
			if (damageFromGame(jet, damage, playerId, withItem, null, api.now())) {
				api.sendHitmarker(playerId, false)
			}
		})
	}
	return prevMeshHit(playerId, damagedId, damage, withItem)
})

const prevDeleted = existing(typeof onEntityDeleted === "undefined" ? null : onEntityDeleted)
onEntityDeleted = mark((eId, entityType) => {
	const jet = partJet.get(eId)
	if (jet) {
		partJet.delete(eId)
		liveEntities.delete(eId)
		entitiesDirty = true
		jet.parts = jet.parts.map((p) => (p && p.id === eId ? null : p))
	}
	return prevDeleted(eId, entityType)
})

const prevDrop = existing(typeof onPlayerDropItem === "undefined" ? null : onPlayerDropItem)
onPlayerDropItem = mark((playerId, x, y, z, itemName, itemAmount, fromIdx) => {
	const m = riders.get(playerId)
	if ((m && fromIdx < m.crew.tools.length) || (gliders.has(playerId) && fromIdx === 0)) {
		return "preventDrop"
	}
	return prevDrop(playerId, x, y, z, itemName, itemAmount, fromIdx)
})

// ============================================================================
// 15. 訳
// ============================================================================
// 日本語の文章 -> 訳。書き方は modern_warfare.js の TEXTS と同じ。日本語の文章を直したときは、ここも直す
const TEXTS = {
	en: {
		// --- 乗り物と席 ---
		"ステルス戦闘機": "Stealth Fighter", "戦闘機": "Fighter Jet", "対地攻撃機": "Attack Jet", "輸送機": "Transport Plane", "主力戦車": "Main Battle Tank", "戦車": "Tank", "軽戦車": "Light Tank",
		"対空砲": "Anti-Air Gun", "対戦車砲": "Anti-Tank Gun", "重機関銃": "Heavy Machine Gun", "機体": "Aircraft",
		"操縦士": "The pilot", "乗客": "A passenger", "操縦手兼砲手": "The driver", "車長兼副砲手": "The commander", "射手": "The gunner",
		"{0}に乗る": "Board {0}", "{0}を使う": "Use {0}",

		// --- 視点とボタン ---
		"標準": "Standard", "遠め": "Far", "照準器": "Gunsight", "コックピット": "Cockpit",
		"前へ": "Forward", "後ろへ": "Backward", "減速・停止": "Slow / Stop", "左へ": "Left", "右へ": "Right", "上昇": "Up", "視点切替": "Change View", "離れる": "Leave", "降りる": "Exit",
		"機銃": "Gun", "フレア": "Flares", "スモーク": "Smoke",
		"操作ガイド": "Controls Guide", "H 操作ガイドを消す": "H hides this guide",
		"見ている方向へ自動で飛びます   ジャンプ 全速と巡航の切り替え": "Flies by itself where you look   Jump switches full speed and cruise",
		"移動・視点・降りる は画面のボタン   武器はスロットを選んでタップ": "Use the on-screen buttons to move, change view and exit   Pick a weapon slot, then tap to fire",

		// --- 操縦アイテム ---
		"スロットル切替": "Throttle", "右クリックするたびに、低速・巡航・全速を切り替える。W を押している間は全速、S で減速": "Right-click to cycle slow, cruise and full speed. Hold W for full speed, S to slow down",
		"バルカン機銃": "Vulcan Gun", "右クリック長押しで連射": "Hold right-click for automatic fire",
		"空対地ミサイル": "Air-to-Ground Missile", "照準に近い敵の戦闘機や戦車を追いかけ、当たると爆発": "Homes in on the enemy vehicle near your crosshair and explodes on impact",
		"追尾ミサイルをかわし、少しの間ダメージを軽減": "Shakes off homing missiles and reduces damage for a short time",
		"緊急脱出": "Eject", "機体から脱出し、グライダーで降りる": "Eject from the aircraft and glide down",
		"TNT爆弾": "TNT Bomb", "赤い輪の所に落ちる。長押しで次々に投下。どの武器を選んでいても左クリックで落とせる": "Lands on the red ring. Hold to carpet-bomb. Left-click drops it with any weapon selected",
		"選ぶだけで視点が切り替わり、元の武器に戻る": "Select it to change the view, then you return to your weapon",
		"選ぶだけで視点が切り替わり、元のスロットに戻る": "Select it to change the view, then you return to your slot",
		"降車": "Exit Tank", "戦車から降りる": "Leave the tank",
		"30mmガトリング砲": "30mm Gatling Gun", "右クリック長押しで超高速連射。戦車に大ダメージ": "Hold right-click for very rapid fire. Heavy damage to tanks",
		"対戦車ミサイル": "Anti-Tank Missile", "照準に近い敵の兵器を追いかける。戦車に特効": "Homes in on the enemy vehicle near your crosshair. Extra damage to tanks",
		"クラスター爆弾": "Cluster Bomb", "着弾すると、広い範囲で続けて爆発する。どの武器を選んでいても左クリックで落とせる": "Sets off a series of blasts over a wide area. Left-click drops it with any weapon selected",
		"空挺降下": "Airdrop", "機体から飛び降り、グライダーで滑空する": "Jump out and glide down",
		"120mm榴弾砲": "120mm Cannon", "主砲。着弾すると爆発する。わずかに落ちながら飛ぶ": "Main gun. Explodes on impact. The shell drops slightly in flight",
		"同軸機銃": "Coaxial Machine Gun", "スモークランチャー": "Smoke Launcher", "煙を張り、少しの間ダメージを軽減": "Lays smoke and reduces damage for a short time",
		"12.7mm重機関銃": "12.7mm Machine Gun", "右クリック長押しで連射。見ている方向へ全周を撃てる": "Hold right-click for automatic fire in any direction you look",
		"75mm速射砲": "75mm Rapid Cannon", "主砲。威力は低めだが、装填が早い": "Main gun. Lower damage but fast reloads",
		"砲台を離れる": "Leave Turret", "砲台から降りる。砲台はその場に残り、味方がまた使える": "Leave the turret. It stays here for teammates to use",
		"35mm対空機関砲": "35mm Anti-Air Cannon", "右クリック長押しで連射。航空機に大ダメージ": "Hold right-click for automatic fire. Heavy damage to aircraft",
		"右クリックで発射。戦車に大ダメージ。装填に4秒かかる": "Right-click to fire. Heavy damage to tanks. Reloads in 4 seconds",
		"脱出用グライダー": "Escape Glider", "降下用グライダー": "Drop Glider", "持っている間、見ている方向へ滑空する。着地すると消える": "Glides where you look while held. Disappears when you land",

		// --- 乗ったときの案内 ---
		"見ている方向へ自動で飛びます。下を見ても高度は下がりません。W 全速  S 減速・停止  A/D 横移動  スペース 上昇  Shift 下降・着陸": "Flies by itself where you look and keeps its height when you look down. Hold W full speed  S slow / stop  A/D strafe  Space up  Shift down / land",
		"W/A/S/D で、見ている方向を基準に走ります。A と D でその方向へ曲がり、S で下がります": "W/A/S/D drive relative to where you look. A and D turn that way, S backs up",
		"ステルス戦闘機に搭乗しました。{0}": "You are flying the Stealth Fighter. {0}",
		"左クリック 爆弾（長押しで連続。赤い輪の所に落ちる）   右クリック 追尾ミサイル   G 機銃   R フレア   V 視点   F 降りる": "Left-click bombs (hold; they land on the red ring)   Right-click homing missile   G gun   R flares   V view   F exit",
		"対地攻撃機に搭乗しました。{0}": "You are flying the Attack Jet. {0}",
		"左クリック クラスター爆弾（赤い輪の所に落ちる）   右クリック 追尾ミサイル   G ガトリング砲   R フレア   V 視点   F 降りる": "Left-click cluster bombs (they land on the red ring)   Right-click homing missile   G gatling gun   R flares   V view   F exit",
		"輸送機の操縦席に乗りました。仲間が乗るのを待ち、W かジャンプキーで離陸します。{0}": "You are piloting the Transport Plane. Wait for teammates to board, then take off with W or jump. {0}",
		"R フレア   V 視点   F 降りる。着地して止まると、また仲間を乗せられます": "R flares   V view   F exit. Land and stop to pick up teammates again",
		"輸送機に乗りました。F キーで、いつでも飛び降りてグライダーで滑空できます。V で視点切替": "You boarded the Transport Plane. Press F at any time to jump out and glide. V changes the view",
		"戦車の操縦席に乗りました。{0}": "You are driving the Tank. {0}",
		"左クリック 主砲   右クリック 機銃   R スモーク   V 視点   F 降りる": "Left-click cannon   Right-click machine gun   R smoke   V view   F exit",
		"戦車の車長席に乗りました。クリック長押しで、見ている方向へ重機関銃を撃てます。V 視点   F 降りる": "You are in the commander's seat. Hold click to fire the heavy machine gun where you look. V view   F exit",
		"軽戦車に乗りました。{0}": "You are driving the Light Tank. {0}",
		"左クリック 速射砲   右クリック 機銃   R スモーク   V 視点   F 降りる": "Left-click rapid cannon   Right-click machine gun   R smoke   V view   F exit",
		"対空砲につきました。飛んでいる敵機に照準を合わせ、クリック長押しで連射します。V 視点   F 離れる": "You are on the Anti-Air Gun. Aim at enemy aircraft and hold click to fire. V view   F leave",
		"対戦車砲につきました。敵の戦車に照準を合わせ、クリックで撃ちます。装填に時間がかかります。V 視点   F 離れる": "You are on the Anti-Tank Gun. Aim at enemy tanks and click to fire. Reloading takes a while. V view   F leave",
		"重機関銃につきました。銃眼から、クリック長押しで連射します。V 視点   F 離れる": "You are on the Heavy Machine Gun. Hold click to fire through the slit. V view   F leave",

		// --- 召喚と乗り降り ---
		"すでに搭乗中です。降りるには !eject": "You are already in a vehicle. Type !eject to leave",
		"少し待ってから召喚してください": "Wait a moment before summoning again",
		"ワールド内の{0}が上限に達しています": "The world limit has been reached: {0}",
		"あなたが出した{0}を、味方が使っています": "A teammate is using the vehicle you deployed: {0}",
		"今は{0}を出撃できません": "You cannot deploy this right now: {0}",
		"出撃する場所がふさがっています。前の車両がどくまで待ってください": "The deploy area is blocked. Wait until the vehicle there moves",
		"ここには{0}を出せる広さがありません。平らな開けた場所で使ってください": "Not enough room here for: {0}. Use a flat, open area",
		"メッシュの上限に達しているため召喚できません": "Cannot summon: the mesh limit has been reached",
		"{0}を召喚しました。機体を右クリック、または近くでもう一度 {1} で搭乗": "{0} deployed. Right-click it, or type {1} again nearby, to get in",
		"満員です（{0}）": "It is full ({0})",
		"動いている{0}には乗れません。止まってもらってから乗ってください": "You cannot board while it is moving ({0}). Ask the driver to stop",
		"{0} が乗りました（{1}）": "{0} got in ({1})",
		"機体を離れました。グライダーで見ている方向へ滑空できます": "You left the aircraft. Glide where you look",
		"{0}から降りました": "You left: {0}", "{0}から離れました": "You left: {0}",
		"空挺降下。グライダーで見ている方向へ滑空できます。着地すると自動で片付きます": "Airdrop! Glide where you look. The glider is removed when you land",
		"輸送機から降りました": "You left the Transport Plane",
		"{0} が降下しました（残り {1}）": "{0} jumped out ({1} left)",
		"緊急脱出しました。グライダーで見ている方向へ滑空できます": "You ejected. Glide where you look",
		"降機しました。機体は格納されました": "You got out. The aircraft was stored", "降機しました": "You got out",
		"{0}が降りました。操縦するには、一度降りてから乗り直してください": "{0} got out. To take control, exit and board again",
		"離陸します（搭乗 {0}）。見ている方向へ自動で飛びます": "Taking off ({0} aboard). It flies where you look",
		"自動前進を始めます。見ている方向へ曲がります。もう一度ジャンプキーで止まります": "Auto-drive on. It steers where you look. Press jump again to stop",
		"自動前進を止めました": "Auto-drive off",
		"もう一度押すと、機体を捨てて脱出します": "Press again to abandon the aircraft and eject",
		"ここから先は戦場の外です。向きを変えてください": "This is the edge of the battlefield. Turn around",
		"衝突しました。向きを変えて W で進めます": "You crashed. Turn and press W to move on",
		"!jet stealth ステルス戦闘機   !jet attacker 対地攻撃機   !jet transport 輸送機": "!jet stealth Stealth Fighter   !jet attacker Attack Jet   !jet transport Transport Plane",
		"!tank 主力戦車   !tank light 軽戦車": "!tank Main Battle Tank   !tank light Light Tank",
		"乗り物や砲台に乗っていません": "You are not in a vehicle or turret",
		"敵チームの{0}は使えません": "You cannot use the enemy's {0}", "敵チームの{0}には乗れません": "You cannot board the enemy's {0}",

		// --- 戦闘 ---
		"{0}が破壊されました": "{0} destroyed",
		"敵の{0}を破壊しました": "You destroyed an enemy {0}", "敵の{0}を撃破しました": "You destroyed an enemy {0}", "敵機を撃墜しました": "You shot down an enemy aircraft",
		"無人の{0}を破壊しました": "You destroyed an empty {0}",
		"同時に飛ばせるミサイルと爆弾の上限に達しています": "Too many missiles and bombs are in the air",
		"{0}再装填中 残り {1#}秒": "{0} reloading: {1}s", "{0}を装填中 残り {1#}秒": "{0} loading: {1}s", "{0}準備中 残り {1#}秒": "{0} recharging: {1}s",
		"{0}を使い切りました。少しずつ補給されます。地面の近くで止まると早くなります": "Out of ammo: {0}. It reloads slowly, or quickly if you stop near the ground",

		// --- 右側の表示 ---
		"主砲": "Main Gun", "ミサイル": "Missile",
		"低速": "Slow", "巡航": "Cruise", "全速": "Full speed", "搭乗待ち": "Boarding", "減速中": "Slowing", "停止中": "Stopped",
		"{0}  READY": "{0}  READY", "{0}CT  READY": "{0} CD  READY", "{0}  {1#}秒": "{0}  {1}s", "{0}CT  {1#}秒": "{0} CD  {1}s", "{0}CT  作動中": "{0}  ACTIVE",
		"{0}HP  {1#} / {2#}": "{0} HP  {1} / {2}", "{0}  残り {1#} / {2#}": "{0}  {1} / {2} left",
		"搭乗人数  {0}人": "Aboard  {0}", "乗員  {0}人": "Crew  {0}",
		"速度  {0#}  {1}": "Speed  {0}  {1}", "速度  {0#} / {1#}": "Speed  {0} / {1}", "速度  {0#} / {1#}  ブレーキ": "Speed  {0} / {1}  Brake", "速度  {0#} / {1#}  自動前進": "Speed  {0} / {1}  Auto-drive",
		"発進・加速  Wキー": "Go / boost  W key", "ロックオン  {0}": "Lock-on  {0}", "高度  {0#}": "Altitude  {0}", "視点  {0}": "View  {0}",
		"空挺降下  Fキー": "Airdrop  F key", "離陸  Wキー": "Take off  W key", "空挺降下  乗客 {0#}人が降下できます": "Airdrop  {0} passenger(s) ready",
		"12.7mm重機関銃  全周射撃": "12.7mm Machine Gun  360 degrees", "操縦手がいません": "No driver", "自動修理中": "Repairing", "離れる  Fキー": "Leave  F key",
		"35mm対空機関砲  航空機に特効": "35mm Anti-Air Cannon  strong vs aircraft", "重機関銃  歩兵の足止め向け": "Heavy Machine Gun  strong vs infantry",
	},
}
globalThis.getWarVehicleTexts = (lang) => TEXTS[lang] || {}
})()
