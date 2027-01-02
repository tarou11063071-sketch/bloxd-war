// ============================================================================
// WW2 VEHICLES  第二次世界大戦風の戦闘機3種類と軍艦4種類（新規ワールド用・単体完結）
//
// 使い方（チャットに打つ）
//   !setupbase           いま立っている所のまわり150ブロック四方を、滑走路・桟橋・海に作り変える（新規ワールドで最初に1回）
//   !sealevel <Y>        海面の高さ（いちばん上の水ブロックの Y）を変える
//   !plane <1|2|3>       目の前に戦闘機を出す   1 軽戦闘機  2 重戦闘機  3 急降下爆撃機
//   !ship <1|2|3|4>      目の前の海に軍艦を出す 1 駆逐艦  2 軽巡洋艦  3 戦艦  4 航空母艦
//   !board / !exit       近くの機体・軍艦に乗る / 降りる（乗るのは右クリックでもよい）
//   !setdeck             ブロックで建てた空母の、発艦の場所を決める（甲板の後ろに立ち、艦首を向いて打つ。!setdeck off で取り消し）
//   !launch <1|2|3>      空母の甲板を滑走して発艦する。!setdeck をしていなければ、立っている所から向いている方向へ走る
//   !clearvehicles       機体・軍艦・弾をすべて消す
//
// 戦闘機  見ている方向へ飛ぶ。W 全速  S 減速・停止  A/D 横移動  Space 上昇  しゃがみ 下降・着陸
//         左クリック 爆弾（長押しで連続）  右クリック 追尾ミサイル  F 機銃  R フレア
//         地上では W で滑走し、機種ごとの速さ（takeoff）に達すると浮く。空母からは !launch で甲板を滑走して飛び出す
// 軍艦    W 前進  S 減速・後進  A/D 舵。舵を使わなければ、見ている方向へ曲がる
//         A/D を使ったあとと射撃中は、いまの針路を保つので、よそ見をして砲を向けられる。W を押し直すと、また視線の方へ曲がる
//         左クリック 主砲  右クリック 魚雷・対空砲
// ============================================================================
(() => {
const CFG = {
	seaLevel: 62, // 海面の高さ。いちばん上の水ブロックの Y。!sealevel や !setupbase で変えると、そちらを覚える

	// --- 数の上限 ---
	maxPlanes: 10, // 同時に出せる戦闘機の数
	maxShips: 6, // 同時に出せる軍艦の数
	maxNearbyMeshes: 100, // まわり nearbyRange ブロックの中に置くメッシュの数。ゲームが1人に見せるのは近い順に100個までなので、それを超える分は出さない
	nearbyRange: 320,
	maxShots: 50, // 同時に飛べる弾（爆弾・ミサイル・魚雷・砲弾）の数。機銃と対空砲は数えない
	maxMeshes: 380, // このコードが出すメッシュと音の合計。ゲームの上限は400
	idleRemoveSec: 600, // 無人のまま、この秒数がたった機体と軍艦を消す。0 なら消さない
	spawnCooldownMs: 1500,

	// --- 操作 ---
	// 名前は KeyA〜KeyZ、Digit0〜Digit9、ArrowUp など、Space。使えない名前や重なりがあれば、自動で KeyT・KeyV などに替える
	// KeyG は、ゲームがリーダーボードを開くキーなので使えない
	// down は、しゃがみのキーのほかに下降に使えるキー。exit は降りるキー（空中では2回押す）
	keys: { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", up: "Space", down: "KeyC", gun: "KeyF", flare: "KeyR", exit: "KeyX" },
	boardRange: 8, // この距離までの戦闘機に乗れる
	boardRangeShip: 25, // 軍艦は船体からこの距離まで

	// --- 戦闘機。速さはブロック毎秒、turn は1秒に曲がれる角度（ラジアン） ---
	// accel エンジン全開のときの加速。速くなるほど空気の抵抗で伸びが鈍り、boost で釣り合う  takeoff 滑走して浮く速さ
	// load 装弾数  reloadSec 撃ち切ってから満タンまでの秒数  intervalMs 次の1発までの間
	fighter_light: {
		hp: 260, cruise: 22, boost: 39, turn: 3.9, accel: 17, takeoff: 15, climb: 17, side: 15,
		gun: { damage: 5, intervalMs: 50, load: 500, reloadSec: 5, range: 130, hitRadius: 1.8, spread: 0.01 },
		bomb: { damage: 70, radius: 6, intervalMs: 300, load: 4, reloadSec: 8 },
		missile: { damage: 70, radius: 5, intervalMs: 900, load: 2, reloadSec: 12, speed: 58, turn: 1.9 },
	},
	fighter_heavy: {
		hp: 540, cruise: 21, boost: 36, turn: 2.8, accel: 15, takeoff: 18, climb: 15, side: 13,
		gun: { damage: 7, intervalMs: 100, load: 320, reloadSec: 6, range: 140, hitRadius: 1.8, spread: 0.012 },
		bomb: { damage: 80, radius: 6.5, intervalMs: 300, load: 4, reloadSec: 8 },
		missile: { damage: 130, radius: 7, intervalMs: 600, load: 6, reloadSec: 12, speed: 64, turn: 2.2 },
	},
	bomber: {
		hp: 380, cruise: 15, boost: 27, turn: 1.9, accel: 11, takeoff: 14, climb: 13, side: 11,
		gun: { damage: 5, intervalMs: 100, load: 240, reloadSec: 6, range: 120, hitRadius: 1.8, spread: 0.014 },
		bomb: { damage: 240, radius: 14, intervalMs: 400, load: 6, reloadSec: 10 },
		missile: { damage: 70, radius: 5, intervalMs: 1000, load: 2, reloadSec: 14, speed: 56, turn: 1.8 },
	},

	// --- 軍艦。main 左クリック、torpedo と aa 右クリック ---
	destroyer: {
		hp: 1200, speed: 17, reverse: 8, turn: 1.05, accel: 8,
		main: { damage: 70, radius: 4, intervalMs: 450, load: 12, reloadSec: 5, speed: 95, gravity: 14, turretRate: 4 },
		torpedo: { damage: 380, radius: 6, intervalMs: 700, load: 4, reloadSec: 14, speed: 22, range: 170 },
	},
	cruiser: {
		hp: 2100, speed: 13, reverse: 6.5, turn: 0.75, accel: 5.5,
		main: { damage: 75, radius: 5, intervalMs: 800, load: 8, reloadSec: 6, speed: 92, gravity: 14, turretRate: 3 },
		aa: { damage: 7, intervalMs: 50, load: 320, reloadSec: 6, range: 180, hitRadius: 3, spread: 0.012, airMult: 1.8, turretRate: 6 },
	},
	battleship: {
		hp: 4600, speed: 9, reverse: 4.5, turn: 0.45, accel: 3.2,
		main: { damage: 230, radius: 13, intervalMs: 1300, load: 3, reloadSec: 8, speed: 74, gravity: 16, turretRate: 1.7, mesh: true },
		aa: { damage: 5, intervalMs: 100, load: 200, reloadSec: 7, range: 140, hitRadius: 2.5, spread: 0.018, airMult: 1.6 },
	},
	carrier: {
		hp: 3200, speed: 11, reverse: 5, turn: 0.45, accel: 3.8,
		aa: { damage: 7, intervalMs: 50, load: 400, reloadSec: 6, range: 170, hitRadius: 3, spread: 0.014, airMult: 1.7, turretRate: 6 },
	},
	topUpSec: 4, // 撃ち残しがあっても、この秒数撃たなければ装填を始める

	// --- 飛行 ---
	autoAvoid: true, // 地面・海面・建物にぶつかる前に、自動で上昇する。しゃがみで下降している間は降りられる
	avoidHeight: 3, // 自動で保つ、地面や海面からの高さ
	engineSec: 0.6, // エンジンの回転が、止まった状態から全開になるまでの秒数
	airBrake: 22, // 空中で S を押したときの減速
	divePull: 9, // 急降下で増える速さ（真下のとき、1秒あたり）
	climbDrag: 5, // 上昇で失う速さ（真上のとき、1秒あたり）
	launchHoldMs: 1000, // 空母で、エンジンを全開にしてから走り出すまでの時間
	launchAccel: 9, // 空母の甲板を走るときの加速。建築した甲板が短いときは、飛び出す速さに届くよう自動で強くする
	launchMinDeck: 10, // 建築した甲板で、前方に必要な長さ
	maxAltitude: 240,
	crashDamagePerSpeed: 3, // 壁にぶつかったときのダメージ = 速さ x この値
	bombGravity: 22,

	// --- ミサイルとフレア ---
	lockAngle: 28, // 視線からこの角度（度）までにいる相手をねらう
	lockRange: 190,
	lockMobs: true, // ほかに相手がいないとき、モブもねらう（1人での試し撃ち用）
	missileLifeMs: 7000,
	flareCooldownSec: 9,
	flareSec: 2.5, // この間、ミサイルは自分をねらえない

	aimAssist: 5, // 画面中央からこの角度（度）までの敵に、機銃・主砲・対空砲・魚雷のねらいを自動で合わせる。0 なら切る
	gunShipMult: 0.3, // 戦闘機の機銃を軍艦に当てたときの倍率
	hurtPlayers: true, // 乗り物に乗っていないプレイヤーにもダメージを与える
	riderDamageMult: 1, // 乗っている人が受けるはずだったダメージを、機体や軍艦のHPから引くときの倍率

	shipHoldMs: 2500, // 軍艦で撃ったあと、視線の方へ曲がらずに針路を保つ時間

	// --- 表示とカメラ ---
	helpSec: 20, // 乗ってからこの秒数だけ、右側に操作の説明も出す
	camera: { // zoom 後ろへ離れる距離、lift 上げる高さ
		plane: { zoom: 13, lift: 3 }, destroyer: { zoom: 26, lift: 5 }, cruiser: { zoom: 31, lift: 6 }, battleship: { zoom: 38, lift: 7 }, carrier: { zoom: 40, lift: 8 },
	},
	renderDelayMs: 80, // 画面に表示されるまでの遅れ。速く飛ぶと機体が後ろへずれるなら増やし、前へずれるなら減らす
	hideDist: 320, // これより遠い機体・軍艦は見えなくなる

	// --- !setupbase で作る範囲（立っている所から見た距離）。この中にある地形や建物は消える ---
	base: { west: 50, east: 100, south: 45, north: 105, seaDepth: 3, clearHeight: 7, blocksPerTick: 1600 },
	// --- 管理者用のコマンド（!setupbase、!sealevel、!setdeck、!clearvehicles）---
	anyoneCanAdmin: false, // true にすると、だれでも使える。false なら、ワールドの持ち主と admins の人だけ
	admins: [], // プレイヤー名の一覧
}

// ============================================================================
// 1. 計算
// ============================================================================
const DEG = Math.PI / 180
const TWO_PI = Math.PI * 2
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const len = (a) => Math.sqrt(dot(a, a))
const norm = (a, fallback) => {
	const l = len(a)
	return l > 1e-6 ? scale(a, 1 / l) : fallback
}
const toward = (v, goal, step) => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step))
const nearAngle = (a, prev) => a + Math.round((prev - a) / TWO_PI) * TWO_PI
const angleGap = (to, from) => nearAngle(to - from, 0)
const jitter = (d, amount) => norm(d.map((v) => v + (Math.random() - 0.5) * 2 * amount), d)
const yawOf = (d) => Math.atan2(d[0], d[2])
const pitchOf = (d) => Math.asin(clamp(d[1], -1, 1)) // 上向きが +
const dirOf = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
// 回転の行列。縦（+ が下向き）、横、ロールの順に指定する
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
	const r = []
	for (let i = 0; i < 9; i += 3) {
		for (let j = 0; j < 3; j++) {
			r.push(a[i] * b[j] + a[i + 1] * b[3 + j] + a[i + 2] * b[6 + j])
		}
	}
	return r
}
const matVec = (m, v) => [
	m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
	m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
	m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
]
const matTVec = (m, v) => [ // 逆向きの回転
	m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
	m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
	m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
]
const matToEuler = (m) => [-Math.asin(clamp(m[5], -1, 1)), Math.atan2(m[2], m[8]), Math.atan2(m[3], m[4])]

// ============================================================================
// 2. 状態と、失敗しても止まらないための関数
// ============================================================================
const DB_IDS = "ww2_vehicles_standalone_v1" // 出ているメッシュと音の控え
const DB_SEA = "ww2_sea_level_v1"
const DB_DECK = "ww2_launch_deck_v1"
const DB_RIDER = "ww2_rider_options_v1" // 乗る前の画面の設定の控え（プレイヤーごと）

const vehicles = new Set() // 出ている機体と軍艦
const riders = new Map() // プレイヤーID -> 乗っている人 { pid, v, keys, link, ... }
const partOwner = new Map() // メッシュID -> 機体・軍艦
const shots = new Set() // 飛んでいる弾
const bursts = [] // 少しあとに起こす爆発の演出 { at, pos, size }
const liveIds = new Set() // このコードが作って、まだ消していないメッシュと音
const lastSpawn = new Map()
const lastAlt = new Map() // 右クリックの押しっぱなしを見分けるための時刻
let builder = null // 建築の進み具合
const taught = new Set() // 操作の説明を見せた人と乗り物
let deckSpot = null // !setdeck で決めた発艦の場所 { at: [x, 甲板の上の面, z], yaw }
let seaByHand = false // 海面の高さを、だれかが決めたか
let booted = false
let idsDirty = false // 控えが古い
let idsAdded = false // 新しく作ったものが、まだ控えにない。消し忘れを防ぐため、すぐ保存する
let tickCount = 0
let serial = 0

const logged = new Set()
const logError = (error) => {
	const text = String(error && error.message ? error.message : error)
	if (!logged.has(text) && logged.size < 12) {
		logged.add(text)
		try {
			console.log("[WW2] " + text)
		} catch (ignored) {
			return
		}
	}
}
const safe = (fn, fallback) => {
	try {
		return fn()
	} catch (error) {
		logError(error)
		return fallback
	}
}
const say = (pid, text, color = "#cfe3f2") => safe(() => api.playerIsInGame(pid) && api.sendMessage(pid, text, { color }))
const WARN = "#ffcf6b"
const BAD = "#ff8a7a"
const GOOD = "#9be29b"

// ============================================================================
// 3. 地形と海
// ============================================================================
const SEA_BLOCKS = ["Water", "Placed Water", "River Water"]
const waterline = () => CFG.seaLevel + 0.9 // 水ブロックの上の面
const isWater = (x, z) => SEA_BLOCKS.includes(api.getBlock(Math.floor(x), CFG.seaLevel, Math.floor(z)))
const solidAt = (x, y, z) => api.getBlockSolidity(Math.floor(x), Math.floor(y), Math.floor(z))

// from から dir へ maxDist まで進み、最初のブロックまでの距離を返す。無ければ -1
const blockDistance = (from, dir, maxDist) => {
	const cell = from.map(Math.floor)
	const step = dir.map((d) => (d > 0 ? 1 : -1))
	const delta = dir.map((d) => (Math.abs(d) < 1e-9 ? Infinity : Math.abs(1 / d)))
	const next = dir.map((d, i) => (Math.abs(d) < 1e-9 ? Infinity : (d > 0 ? cell[i] + 1 - from[i] : from[i] - cell[i]) * delta[i]))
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
// x, z の、高さ y から下で最初に当たる面 { y, ship }。地面・海面・軍艦の上面のうち、いちばん高いもの。無ければ null
const surfaceUnder = (x, y, z, maxDrop) => {
	let top = -Infinity
	let ship = null
	for (const v of vehicles) {
		if (v.type.ship && Math.abs(v.center[0] - x) < v.type.reach && Math.abs(v.center[2] - z) < v.type.reach) {
			const local = matTVec(v.flat, [x - v.center[0], 0, z - v.center[2]])
			for (const b of v.type.hit) {
				const roof = v.center[1] + b.at[1] + b.half[1]
				if (Math.abs(local[0] - b.at[0]) <= b.half[0] && Math.abs(local[2] - b.at[2]) <= b.half[2] && roof > top && roof > y - maxDrop) {
					top = roof
					ship = b.deck ? v : null
				}
			}
		}
	}
	const sea = waterline()
	if (sea > top && sea <= y + 3 && sea > y - maxDrop && isWater(x, z)) {
		top = sea
		ship = null
	}
	for (let by = Math.floor(y); by >= Math.max(top, y - maxDrop) - 1; by--) {
		if (solidAt(x, by, z)) {
			if (by + 1 > top) {
				return { y: by + 1, ship: null }
			}
			break
		}
	}
	return top > -Infinity ? { y: top, ship } : null
}

// at から真下へ depth まで見て、水面があれば海面の高さをそこに合わせる。見つけたら true
const matchSea = (at, depth, pid) => {
	const [x, top, z] = at.map(Math.floor)
	for (let y = top; y > top - depth; y--) {
		if (SEA_BLOCKS.includes(api.getBlock(x, y, z))) {
			if (y !== CFG.seaLevel) {
				CFG.seaLevel = y
				say(pid, "海面の高さを " + y + " に合わせました（!sealevel で変えられます）")
			}
			return true
		}
		if (solidAt(x, y, z)) {
			return false
		}
	}
	return false
}

// ============================================================================
// 4. 光と煙と音
// ============================================================================
const sound = (name, volume, rate, pos, dist) => safe(() => api.broadcastSound(name, volume, rate, { playerIdOrPos: pos, maxHearDist: dist, refDistance: 12 }))
const particles = (o) => safe(() => api.playParticleEffect({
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
	blendMode: o.blend || 1,
	hideDist: CFG.hideDist,
}))
// 始めの色と終わりの色（[赤, 緑, 青, 濃さ]）から、色の変わり方を作る
const fade = (a, b, c, d) => [
	{ timeFraction: 0, minColor: a, maxColor: b },
	{ timeFraction: 1, minColor: c, maxColor: d },
]
const FIRE = [
	{ timeFraction: 0, minColor: [255, 240, 170, 1], maxColor: [255, 200, 90, 1] },
	{ timeFraction: 0.4, minColor: [255, 120, 20, 0.9], maxColor: [255, 70, 10, 0.9] },
	{ timeFraction: 1, minColor: [70, 60, 60, 0], maxColor: [110, 100, 100, 0] },
]
const SMOKE = fade([225, 225, 225, 0.75], [175, 175, 175, 0.75], [120, 120, 120, 0], [90, 90, 90, 0])
const DARK_SMOKE = fade([70, 70, 70, 0.85], [35, 35, 35, 0.85], [30, 30, 30, 0], [20, 20, 20, 0])
const SPRAY = fade([245, 250, 255, 0.85], [205, 228, 245, 0.85], [230, 240, 250, 0], [200, 220, 240, 0])
const TRACER = [{ timeFraction: 0, minColor: [255, 235, 140, 1], maxColor: [255, 190, 70, 1] }]
const FLARE = fade([255, 255, 235, 1], [255, 230, 150, 1], [255, 140, 40, 0], [255, 90, 20, 0])
const RING = [{ timeFraction: 0, minColor: [255, 40, 30, 1], maxColor: [255, 60, 40, 1] }]

const around = (pos, r) => [pos.map((v) => v - r), pos.map((v) => v + r)]
const puff = (pos, r, count, colors, life, size, up = 1) => {
	const b = around(pos, r)
	particles({ texture: "pixel_puff_6", pos1: b[0], pos2: b[1], dir1: [-0.6, 0, -0.6], dir2: [0.6, up, 0.6], life, power: [0.5, 2], size, count, colors })
}
const splash = (pos, size) => {
	const b = around(pos, 0.4 * size)
	particles({ texture: "pixel_puff_6", pos1: b[0], pos2: b[1], dir1: [-0.35, 1, -0.35], dir2: [0.35, 2.2, 0.35], life: [0.5, 1.2], power: [3 * size, 6 * size], size: [0.5 * size, 1.1 * size], count: 26, colors: SPRAY, gravity: [0, -14, 0] })
	sound("splash1", 0.8, clamp(1.3 - size * 0.3, 0.5, 1.5), pos, 90)
}
// size は 1 が小さめの爆発
const explosion = (pos, size) => {
	const b = around(pos, 0.6 * size)
	particles({ pos1: b[0], pos2: b[1], dir1: [-1, -0.6, -1], dir2: [1, 1.2, 1], life: [0.3, 0.8], power: [4 * size, 11 * size], size: [0.6 * size, 1.5 * size], count: 55, colors: FIRE })
	particles({ texture: "pixel_puff_6", pos1: b[0], pos2: b[1], dir1: [-1, 0, -1], dir2: [1, 1.5, 1], life: [0.8, 2], power: [2 * size, 5 * size], size: [0.9 * size, 2 * size], count: 30, colors: DARK_SMOKE })
	sound("cannonFire1", 1, clamp(0.95 - size * 0.12, 0.5, 1), pos, 90 + size * 40)
}
const shakeNear = (pos, size) => {
	for (const pid of api.getPlayerIds()) {
		const d = len(sub(api.getPosition(pid), pos))
		const reach = 14 + size * 14
		if (d < reach) {
			safe(() => api.shakePlayerCamera(pid, clamp((1 - d / reach) * 0.35 * size, 0.05, 1), 350))
		}
	}
}

// ============================================================================
// 5. メッシュの生成と削除（すべてのIDをロビーDBにも控える）
// ============================================================================
const track = (id) => {
	if (id === null || id === undefined) {
		return null
	}
	liveIds.add(id)
	idsDirty = true
	idsAdded = true
	return id
}
const saveIds = () => {
	idsDirty = false
	idsAdded = false
	safe(() => (liveIds.size > 0 ? api.setLobbyDbValue(DB_IDS, JSON.stringify([...liveIds])) : api.deleteLobbyDbValue(DB_IDS)))
}
// 日陰の面が真っ黒につぶれないよう、色の一部を自分で光る分に回す
const paint = (color, glow) => {
	const k = glow ? [0.35, 0.85] : [0.64, 0.38]
	return { diffuseColor: color.map((v) => Math.round(v * k[0])), emissiveColor: color.map((v) => Math.round(v * k[1])) }
}
const createBox = (size, color, glow) => {
	if (liveIds.size >= CFG.maxMeshes) {
		return null
	}
	return track(api.attemptCreateMeshEntity("Box", Object.assign({ width: size[0], height: size[1], depth: size[2], hideDist: CFG.hideDist }, paint(color, glow))))
}
const deleteEntity = (id) => {
	if (id === null || id === undefined) {
		return
	}
	partOwner.delete(id)
	if (!safe(() => api.deleteMeshEntity(id), false)) {
		safe(() => api.deleteAudioEntity(id))
	}
	liveIds.delete(id)
	idsDirty = true
}
// 前回のコードが残したメッシュを、控えを見て消す
const clearLeftovers = () => {
	const text = safe(() => api.getLobbyDbValue(DB_IDS), null)
	const old = text ? safe(() => JSON.parse(text), null) : null
	if (Array.isArray(old)) {
		old.forEach(deleteEntity)
	}
	saveIds()
}
// 箱の中心が pos に来るように置く。ゲーム側の基準は箱の底。縦とロールの向きは、このコードの計算と逆
const placeBox = (id, pos, height, rot) => {
	api.setPosition(id, pos[0], pos[1] - height / 2, pos[2])
	api.setEntityRotation(id, -rot[0], rot[1], -rot[2])
}

// ============================================================================
// 6. 機体と軍艦の形
//
// parts の pos は部品の中心で [右, 上, 前]。機体は機体の中心、軍艦は水面の高さが原点
//   prop … プロペラとして回る   gearUp … しまう位置。しまい終えるとメッシュを消す   payload … 爆弾を持っている間だけメッシュを出す
//   turret … 砲塔の番号。砲塔と一緒に回る   gun … true なら砲身として上下にも動く
// ============================================================================
// 2点を結ぶ棒。w は太さ（横）、h は太さ（縦）
const bar = (from, to, w, h, color, more) => {
	const d = sub(to, from)
	const flat = Math.sqrt(d[0] * d[0] + d[2] * d[2])
	return Object.assign({
		size: [w, h, len(d)], pos: scale(add(from, to), 0.5), rot: [-Math.atan2(d[1], flat), Math.atan2(d[0], d[2]), 0], color,
	}, more)
}
const both = (make) => [make(1), make(-1)] // 左右対称の部品

const GLASS = [52, 84, 112]
const BLACK = [40, 42, 46]
const SEAT = [0, 0.4, 0.3]

const ZERO_GREEN = [136, 150, 126]
const MARK_RED = [206, 38, 34]
const LIGHT_PARTS = [
	{ size: [0.6, 0.68, 5], pos: [0, 0.02, -0.35], rot: [1.5 * DEG, 0, 0], color: ZERO_GREEN },
	{ size: [0.86, 0.86, 0.9], pos: [0, 0, 2.15], color: BLACK },
	{ size: [0.44, 0.42, 1.6], pos: [0, 0.48, 0.2], color: GLASS, glow: true },
	{ size: [7, 0.12, 1.25], pos: [0, -0.2, 0.75], color: ZERO_GREEN },
	...both((s) => ({ size: [0.78, 0.15, 0.78], pos: [2.35 * s, -0.2, 0.75], color: MARK_RED })),
	{ size: [0.64, 0.46, 0.46], pos: [0, 0.06, -1.35], rot: [1.5 * DEG, 0, 0], color: MARK_RED },
	{ size: [2.5, 0.1, 0.72], pos: [0, 0.14, -2.45], color: ZERO_GREEN },
	{ size: [0.1, 1, 0.8], pos: [0, 0.72, -2.5], rot: [-10 * DEG, 0, 0], color: ZERO_GREEN },
	{ size: [0.2, 2.1, 0.07], pos: [0, 0, 2.68], color: [92, 74, 58], prop: true },
	...both((s) => ({ size: [0.17, 0.84, 0.36], pos: [1.1 * s, -0.68, 1.05], color: BLACK, gearUp: [0.15 * s, 0, 2.15] })),
]
const SILVER = [176, 182, 188]
const HEAVY_GRAY = [92, 99, 108]
const HEAVY_PARTS = [
	{ size: [0.74, 0.82, 4.9], pos: [0, 0.03, -0.45], rot: [1.5 * DEG, 0, 0], color: SILVER },
	{ size: [0.92, 0.98, 1.5], pos: [0, -0.02, 2], color: HEAVY_GRAY },
	{ size: [0.52, 0.46, 1.2], pos: [0, 0.6, 0.15], color: GLASS, glow: true },
	{ size: [6.6, 0.17, 1.5], pos: [0, -0.22, 0.6], color: SILVER },
	...both((s) => ({ size: [0.36, 0.34, 1.5], pos: [1.95 * s, -0.46, 0.85], color: HEAVY_GRAY })),
	{ size: [2.8, 0.12, 0.85], pos: [0, 0.16, -2.5], color: HEAVY_GRAY },
	{ size: [0.13, 1.2, 0.98], pos: [0, 0.78, -2.5], rot: [-8 * DEG, 0, 0], color: HEAVY_GRAY },
	{ size: [0.25, 2.1, 0.08], pos: [0, 0, 2.82], color: BLACK, prop: true },
	...both((s) => ({ size: [0.2, 0.84, 0.4], pos: [1.15 * s, -0.68, 0.95], color: BLACK, gearUp: [0.15 * s, -0.02, 2] })),
]
const OLIVE = [104, 110, 70]
const OLIVE_DARK = [74, 84, 54]
const BOMBER_PARTS = [
	{ size: [0.74, 0.82, 5.5], pos: [0, 0.02, -0.2], rot: [1.5 * DEG, 0, 0], color: OLIVE },
	{ size: [0.54, 0.5, 2.3], pos: [0, 0.62, 0.1], color: GLASS, glow: true },
	{ size: [3, 0.2, 1.5], pos: [0, -0.48, 0.7], color: OLIVE },
	...both((s) => bar([1.38 * s, -0.5, 0.68], [3.75 * s, 0.1, 0.6], 1.4, 0.14, OLIVE_DARK)),
	{ size: [2.9, 0.12, 0.85], pos: [0, 0.22, -2.5], color: OLIVE_DARK },
	{ size: [0.13, 1.05, 0.95], pos: [0, 0.82, -2.5], color: OLIVE },
	{ size: [0.22, 2.05, 0.08], pos: [0, 0, 2.66], color: BLACK, prop: true },
	...both((s) => ({ size: [0.34, 0.66, 0.95], pos: [1.44 * s, -0.77, 0.75], color: OLIVE_DARK })),
	{ size: [0.46, 0.46, 1.6], pos: [0, -0.72, 0.5], rot: [0, 0, 45 * DEG], color: [70, 74, 78], payload: true },
]

const HULL = [116, 124, 133]
const HULL_DARK = [84, 91, 99]
const HOUSE = [148, 156, 163]
const TURRET = [104, 112, 121]
const BARREL = [66, 71, 77]
const DECK_WOOD = [150, 130, 100]
const WHITE = [236, 238, 238]
// 細い艦首。左右の板を先で合わせて、とがらせる
const bow = (from, to, w, h) => both((s) => bar([from[0] * s, from[1], from[2]], [to[0] * s, to[1], to[2]], w, h, HULL))
const DESTROYER_PARTS = [
	{ size: [2.8, 1.9, 11.4], pos: [0, 0, -3.3], color: HULL },
	...bow([0.82, 0.1, 2], [0.06, 0.4, 9], 1.16, 2),
	{ size: [1.8, 1.15, 4.4], pos: [0, 1.48, 1.7], color: HOUSE },
	{ size: [1.35, 1, 1.5], pos: [0, 2.5, 1.35], color: HOUSE },
	{ size: [0.72, 1.9, 1.15], pos: [0, 1.75, -1.7], rot: [-8 * DEG, 0, 0], color: HULL_DARK },
	{ size: [1.25, 0.36, 2.3], pos: [0, 1.15, -4.3], color: BARREL },
	...[0, 1].reduce((list, n) => list.concat([
		{ size: [1, 0.72, 1.25], pos: [0, 0.36, 0], color: TURRET, turret: n },
		{ size: [0.17, 0.17, 2.1], pos: [0, 0, 1], color: BARREL, turret: n, gun: true },
	]), []),
]
const CRUISER_PARTS = [
	{ size: [3.6, 2.2, 15], pos: [0, 0.1, -4.4], color: HULL },
	...bow([1.07, 0.22, 2.6], [0.07, 0.62, 12], 1.46, 2.3),
	{ size: [2.5, 1.35, 6.2], pos: [0, 1.82, 2], color: HOUSE },
	{ size: [1.7, 2, 1.8], pos: [0, 3.45, 2], color: HOUSE },
	...[-2.1, -4.3].map((z) => ({ size: [0.95, 2.1, 1.35], pos: [0, 2.15, z], rot: [-7 * DEG, 0, 0], color: HULL_DARK })),
	...[0, 1].reduce((list, n) => list.concat([
		{ size: [1.6, 0.84, 1.8], pos: [0, 0.42, 0], color: TURRET, turret: n },
		...both((s) => ({ size: [0.19, 0.19, 2.7], pos: [0.38 * s, 0, 1.3], color: BARREL, turret: n, gun: true })),
	]), []),
	{ size: [0.8, 0.5, 2], pos: [0, 0, 0.6], color: BARREL, turret: 2, gun: true },
]
const BATTLESHIP_PARTS = [
	{ size: [5.6, 2.7, 27], pos: [0, 0.15, -2.5], color: HULL },
	{ size: [3.96, 2.68, 3.96], pos: [0, 0.15, 11], rot: [0, 45 * DEG, 0], color: HULL },
	{ size: [3.6, 1.8, 8.4], pos: [0, 2.2, -1.8], color: HOUSE },
	{ size: [2, 5.4, 2.1], pos: [0, 5.3, 0.5], color: HOUSE },
	{ size: [1.5, 3, 2], pos: [0, 4.1, -3.3], rot: [-12 * DEG, 0, 0], color: BARREL },
	...[0, 1, 2].reduce((list, n) => list.concat([
		{ size: [2.7, n === 1 ? 2.1 : 1.1, 2.9], pos: [0, n === 1 ? 0.05 : 0.55, 0], color: TURRET, turret: n },
		...[-0.75, 0, 0.75].map((x) => ({ size: [0.32, 0.32, 4], pos: [x, 0, 1.9], color: BARREL, turret: n, gun: true })),
	]), []),
]
const DECK_LANE = -1.35 // 発艦する機体が走る線。翼が右の艦橋に当たらないよう、左へ寄せる
const CARRIER_PARTS = [
	{ size: [5.4, 4.3, 33], pos: [0, 1, -1.5], color: HULL },
	{ size: [3.8, 4.28, 3.8], pos: [0, 1, 15], rot: [0, 45 * DEG, 0], color: HULL },
	{ size: [9, 0.35, 40], pos: [0, 3.3, 0], color: DECK_WOOD },
	{ size: [0.3, 0.06, 38], pos: [DECK_LANE, 3.48, 0], color: WHITE },
	{ size: [1.5, 2, 5], pos: [3.75, 4.45, 3], color: HOUSE },
	{ size: [1.25, 1.5, 2.2], pos: [3.75, 6.1, 3.9], color: HOUSE },
	{ size: [1.1, 2, 1.7], pos: [3.95, 6, 1.5], rot: [0, 0, -12 * DEG], color: BARREL },
	...[0, 1, 2].map((n) => ({ size: [0.9, 0.5, 2.2], pos: [0, 0, 0.5], color: BARREL, turret: n, gun: true })),
]

// --- 種類ごとの設定 ---
// hit は当たり判定の箱。deck が付いた箱の上には、戦闘機が降りられる
// turrets … at 砲塔の位置、home 正面の向き、arc そこから回れる角度、gunAt 砲身の付け根、muzzles 砲口
const PLANE_SCALE = 1.15
const PLANE_HIT = [{ at: [0, 0.1, -0.2], half: [0.6, 0.65, 2.9] }, { at: [0, -0.15, 0.7], half: [3.4, 0.35, 0.8] }]
const TAIL_DOWN = 0.1 // 地上で止まっているとき、尾部を下げて機首を上げる角度
const FEET_GAP = 0.15 // 地上にいるときの、足元と地面のすき間
const NECK = 1.57 // 足元から首までの高さ
const plane = (key, name, parts, bombAt) => ({
	key, name, parts, bombAt, cfg: CFG[key], plane: true, scale: PLANE_SCALE, seat: SEAT, hit: PLANE_HIT, camera: CFG.camera.plane,
	parkedY: NECK + FEET_GAP - SEAT[1] * PLANE_SCALE, // 地面から機体の中心までの高さ
})
const turret = (kind, at, home, arc, gunAt, muzzles) => ({ kind, at, home, arc, gunAt, muzzles })
const ship = (key, name, parts, seat, hit, turrets, more) => Object.assign({
	key, name, parts, seat, hit, turrets, cfg: CFG[key], ship: true, scale: 1, camera: CFG.camera[key],
}, more)
const BACK = Math.PI
const TYPES = {
	fighter_light: plane("fighter_light", "軽戦闘機（零戦風）", LIGHT_PARTS, [0, -0.6, 0.3]),
	fighter_heavy: plane("fighter_heavy", "重戦闘機（P-51風）", HEAVY_PARTS, [0, -0.9, 0.3]),
	bomber: plane("bomber", "急降下爆撃機（スツーカ風）", BOMBER_PARTS, [0, -0.72, 0.5]),
	destroyer: ship("destroyer", "駆逐艦", DESTROYER_PARTS, [0, 4.6, 1.2], [
		{ at: [0, 0, 0], half: [1.45, 1, 9] }, { at: [0, 1.9, -1.6], half: [0.95, 1, 3.8] },
	], [
		turret("main", [0, 0.9, 4.7], 0, 2.5, [0, 0.42, 0.5], [[0, 0, 2.1]]),
		turret("main", [0, 0.95, -7.6], BACK, 2.5, [0, 0.42, 0.5], [[0, 0, 2.1]]),
	], { beam: 1.4, half: 9, funnels: [[0, 2.7, -1.9]] }),
	cruiser: ship("cruiser", "軽巡洋艦", CRUISER_PARTS, [0, 6, 1.8], [
		{ at: [0, 0.1, 0], half: [1.85, 1.2, 12] }, { at: [0, 2.6, -0.9], half: [1.3, 1.4, 4.4] },
	], [
		turret("main", [0, 1.15, 6.4], 0, 2.5, [0, 0.45, 0.7], [[0.38, 0, 2.7], [-0.38, 0, 2.7]]),
		turret("main", [0, 1.2, -9.4], BACK, 2.5, [0, 0.45, 0.7], [[0.38, 0, 2.7], [-0.38, 0, 2.7]]),
		turret("aa", [0, 1.2, -6.5], 0, 4, [0, 0.5, 0.1], [[0.2, 0, 1.7], [-0.2, 0, 1.7]]),
	], { beam: 1.8, half: 12, funnels: [[0, 3.4, -2.3], [0, 3.4, -4.5]] }),
	battleship: ship("battleship", "戦艦", BATTLESHIP_PARTS, [0, 9.7, 0.5], [
		{ at: [0, 0.1, -1], half: [2.8, 1.5, 15] }, { at: [0, 4.2, -1.4], half: [1.7, 2.8, 3.8] },
	], [
		turret("main", [0, 1.5, 9], 0, 2.5, [0, 0.6, 1.1], [[0, 0, 4], [0.75, 0, 4], [-0.75, 0, 4]]),
		turret("main", [0, 2.35, 4.9], 0, 2.4, [0, 0.55, 1.1], [[0, 0, 4], [0.75, 0, 4], [-0.75, 0, 4]]),
		turret("main", [0, 1.5, -9.4], BACK, 2.5, [0, 0.6, 1.1], [[0, 0, 4], [0.75, 0, 4], [-0.75, 0, 4]]),
	], { beam: 2.8, half: 14.5, funnels: [[0, 5.7, -3.7]], aaAt: [[1.9, 3.4, -1], [-1.9, 3.4, -1]] }),
	carrier: ship("carrier", "航空母艦", CARRIER_PARTS, [3.75, 8.4, 3.9], [
		{ at: [0, 1.15, -0.5], half: [3, 2.3, 18.5] }, { at: [0, 3.3, 0], half: [4.5, 0.18, 20], deck: true }, { at: [3.85, 5.2, 2.8], half: [0.9, 1.9, 2.8] },
	], [
		turret("aa", [-4.7, 2.7, 10.5], 0, 4, [0, 0.72, 0], [[0.2, 0, 1.8], [-0.2, 0, 1.8]]),
		turret("aa", [-4.7, 2.7, -10.5], 0, 4, [0, 0.72, 0], [[0.2, 0, 1.8], [-0.2, 0, 1.8]]),
		turret("aa", [4.7, 2.7, -11.5], 0, 4, [0, 0.72, 0], [[0.2, 0, 1.8], [-0.2, 0, 1.8]]),
	], { beam: 3, half: 19, funnels: [[4.2, 7, 1.5]], deckY: 3.48, launchAt: [DECK_LANE, 3.48, -13] }),
}
const PLANE_LIST = ["fighter_light", "fighter_heavy", "bomber"]
const SHIP_LIST = ["destroyer", "cruiser", "battleship", "carrier"]
for (const key of Object.keys(TYPES)) {
	const type = TYPES[key]
	type.extras = type.parts.map((p, i) => (p.gearUp || p.payload ? i : -1)).filter((i) => i >= 0) // 出したり消したりする部品
	type.mats = type.parts.map((p) => (p.rot ? eulerToMat(p.rot[0], p.rot[1], p.rot[2]) : null))
	type.reach = Math.max(...type.hit.map((b) => len([Math.abs(b.at[0]) + b.half[0], 0, Math.abs(b.at[2]) + b.half[2]]))) * type.scale
	if (type.ship) { // 船体のふちに、2ブロックほどの間隔で並べた点。陸や桟橋との当たりを調べる
		const steps = Math.ceil(type.half)
		type.rim = [[0, 0, type.half]]
		for (let i = 0; i < steps; i++) {
			const z = type.half * (1 - ((i + 0.5) * 2) / steps)
			const x = type.beam * Math.min(1, 0.15 + (1 - z / type.half) * 2.2) // 艦首に向かって細くなる
			type.rim.push([x, 0, z], [-x, 0, z])
		}
	}
	type.radius = Math.max(...type.hit.map((b) => len(b.at.map((v, i) => Math.abs(v) + b.half[i])))) * type.scale // 全体を包む球の大きさ
}
const WEAPON_KEYS = ["gun", "bomb", "missile", "main", "torpedo", "aa"]

// ============================================================================
// 7. 機体と軍艦の配置
// ============================================================================
const updateMat = (v) => {
	v.flat = eulerToMat(0, v.yaw, 0)
	v.mat = eulerToMat(-v.pitch, v.yaw, v.roll)
	v.forward = dirOf(v.yaw, v.pitch)
}
// 機体・軍艦の中の位置を、いま描いている場所での世界の位置に直す
const pointOn = (v, local) => add(v.drawn, matVec(v.mat, scale(local, v.type.scale)))
const coreOf = (v) => (v.type.plane ? v.center : add(v.center, [0, 1.2, 0]))
const turretMats = (v, n) => {
	const t = v.turrets[n]
	const turn = matMul(v.mat, eulerToMat(0, t.yaw, 0))
	return { turn, aim: matMul(turn, eulerToMat(-t.pitch, 0, 0)) }
}
const muzzleOf = (v, n, index) => {
	const def = v.type.turrets[n]
	const mats = turretMats(v, n)
	const base = add(add(v.drawn, matVec(v.mat, def.at)), matVec(mats.turn, def.gunAt))
	return add(base, matVec(mats.aim, def.muzzles[index % def.muzzles.length]))
}
const openPart = (v, id) => { // 空いていれば右クリックで乗れて、だれからでも攻撃できるようにする。自分の機体には照準が吸われない
	api.setTargetedPlayerSettingForEveryone(id, "canAttack", true, true)
	api.setTargetedPlayerSettingForEveryone(id, "interactable", v.rider === null, true)
	if (v.rider === null) {
		api.setTargetedPlayerSettingForEveryone(id, "interactionPrompt", v.type.name + "に乗る", true)
	} else {
		api.setOtherEntitySettings(v.rider.pid, id, { canAttack: false, interactable: false })
	}
}
// しまった車輪と、落とし終えた爆弾はメッシュごと消し、また使うときに作る
const syncParts = (v) => {
	for (const i of v.type.extras) {
		const p = v.type.parts[i]
		const show = p.gearUp ? v.gear > 0.05 : v.ammo.bomb.left > 0
		if (!show && v.parts[i] !== null) {
			deleteEntity(v.parts[i])
			v.parts[i] = null
		} else if (show && v.parts[i] === null && tickCount >= v.partRetry) {
			const id = liveIds.size < CFG.maxMeshes ? safe(() => createBox(scale(p.size, v.type.scale), p.color, p.glow), null) : null
			v.parts[i] = id
			if (id === null) {
				v.partRetry = tickCount + 20
			} else {
				partOwner.set(id, v)
				safe(() => openPart(v, id))
			}
		}
	}
}
const placeVehicle = (v) => {
	syncParts(v)
	const { parts, mats } = v.type
	const k = v.type.scale
	const turrets = v.turrets.map((t, n) => turretMats(v, n))
	const spin = eulerToMat(0, 0, v.spin)
	for (let i = 0; i < parts.length; i++) {
		const id = v.parts[i]
		if (id === null) {
			continue
		}
		const p = parts[i]
		let mat = v.mat
		let at = null
		if (p.turret !== undefined) {
			const def = v.type.turrets[p.turret]
			const t = turrets[p.turret]
			at = add(add(v.drawn, matVec(v.mat, def.at)), matVec(t.turn, p.gun ? def.gunAt : p.pos))
			mat = p.gun ? t.aim : t.turn
			if (p.gun) {
				at = add(at, matVec(mat, [p.pos[0], p.pos[1], p.pos[2] - v.turrets[p.turret].recoil]))
			}
		} else {
			let pos = p.pos
			if (p.gearUp && v.gear < 1) {
				pos = add(p.gearUp, sub(p.pos, p.gearUp), v.gear)
			}
			at = add(v.drawn, matVec(v.mat, scale(pos, k)))
			mat = p.prop ? matMul(v.mat, spin) : v.mat
		}
		const raw = matToEuler(mats[i] ? matMul(mat, mats[i]) : mat)
		const e = v.eulers[i]
		for (let n = 0; n < 3; n++) {
			e[n] = nearAngle(raw[n], e[n]) // 1周して値が飛ぶと逆回りに見えるので、前の値に近い数え方を続ける
		}
		placeBox(id, at, p.size[1] * k, e)
	}
	if (v.audio !== null) {
		api.setPosition(v.audio, v.drawn[0], v.drawn[1], v.drawn[2])
	}
}

const createVehicle = (key, pos, yaw, owner, now) => {
	const type = TYPES[key]
	const v = {
		type, owner, n: ++serial, hp: type.cfg.hp, state: type.ship ? "sea" : "ground", rider: null, parts: [], eulers: type.parts.map(() => [0, 0, 0]), audio: null,
		center: pos.slice(), drawn: pos.slice(), yaw, pitch: type.plane ? TAIL_DOWN : 0, roll: 0, speed: 0, vel: [0, 0, 0], spin: 0, gear: 1,
		turrets: (type.turrets || []).map((t) => ({ yaw: t.home, pitch: 0, recoil: 0, onTarget: false })),
		ammo: {}, barrel: 0, idleSince: now, deck: null, home: null, errors: 0, safeUntil: now + 1000,
		flareReadyAt: 0, flareUntil: 0, yawRate: 0, throttle: 0, power: 0, run: null, dipUntil: 0, arriveUntil: 0, partRetry: 0, side: 0, climb: 0, gap: 0, blocked: 0, graceUntil: 0, takeoffUntil: 0, recoverUntil: 0, catapultUntil: 0, noticeAt: 0, moving: true,
	}
	for (const w of WEAPON_KEYS) {
		if (type.cfg[w]) {
			v.ammo[w] = { left: type.cfg[w].load, readyAt: 0, reloadAt: 0, lastAt: 0 }
		}
	}
	updateMat(v)
	if (liveIds.size + type.parts.length + 1 > CFG.maxMeshes) {
		return null
	}
	for (const p of type.parts) {
		const id = safe(() => createBox(scale(p.size, type.scale), p.color, p.glow), null)
		if (id === null) {
			v.parts.forEach(deleteEntity)
			return null // ほかのコードがメッシュを使っていて足りないとき
		}
		v.parts.push(id)
		partOwner.set(id, v)
	}
	vehicles.add(v)
	placeVehicle(v)
	refreshInteraction(v)
	return v
}
const refreshInteraction = (v) => {
	for (const id of v.parts) {
		if (id !== null) {
			safe(() => openPart(v, id))
		}
	}
}
const removeVehicle = (v, how) => {
	if (!vehicles.delete(v)) {
		return
	}
	if (v.rider) {
		releaseRider(v.rider, how || "drop")
	}
	for (const other of [...vehicles]) {
		if (other.deck && other.deck.ship === v) {
			liftOff(other, api.now()) // 甲板がなくなるので、乗っている人がいれば飛び立ち、無人なら海へ落ちる
		}
		if (other.home === v) {
			other.home = null
		}
	}
	v.parts.forEach(deleteEntity)
	v.parts = []
	deleteEntity(v.audio)
	v.audio = null
	for (const shot of shots) {
		if (shot.goal && shot.goal.v === v) {
			shot.goal = null
		}
	}
}
const countOf = (isPlane) => [...vehicles].filter((v) => !!v.type.plane === isPlane).length
// pos のまわりにある、このコードのメッシュの数
const nearMeshes = (pos) => {
	let count = 0
	for (const v of vehicles) {
		count += len(sub(v.center, pos)) < CFG.nearbyRange ? v.type.parts.length : 0 // しまってある部品の分も空けておく
	}
	for (const shot of shots) {
		count += shot.id !== null && len(sub(shot.pos, pos)) < CFG.nearbyRange ? 1 : 0
	}
	return count
}

// ============================================================================
// 8. 当たり判定とダメージ
// ============================================================================
// from から dir への線が、足元 feet・高さ h・太さ r の体に当たる距離。外れなら -1
const rayBody = (from, dir, maxDist, feet, h, r) => {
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
// 傾いた箱の集まりとの交差。grow は箱を太らせる量。外れなら -1
const rayVehicle = (from, dir, maxDist, v, grow) => {
	const gap = sub(v.center, from)
	const off = sub(gap, scale(dir, clamp(dot(gap, dir), 0, maxDist)))
	if (len(off) > v.type.radius + grow) {
		return -1
	}
	const origin = matTVec(v.mat, sub(from, v.center))
	const d = matTVec(v.mat, dir)
	const k = v.type.scale
	let best = -1
	for (const b of v.type.hit) {
		let near = 0
		let far = best >= 0 ? best : maxDist
		for (let i = 0; i < 3 && near <= far; i++) {
			const o = origin[i] - b.at[i] * k
			const h = b.half[i] * k + grow
			if (Math.abs(d[i]) < 1e-9) {
				far = Math.abs(o) > h ? -1 : far
				continue
			}
			const p = (-h - o) / d[i]
			const q = (h - o) / d[i]
			near = Math.max(near, Math.min(p, q))
			far = Math.min(far, Math.max(p, q))
		}
		if (near <= far) {
			best = near
		}
	}
	return best
}
// 点から、機体・軍艦の表面までの距離
const surfaceDistance = (point, v) => {
	const k = v.type.scale
	const local = matTVec(v.mat, sub(point, v.center))
	return Math.min(...v.type.hit.map((b) => len(local.map((p, i) => Math.max(0, Math.abs(p - b.at[i] * k) - b.half[i] * k)))))
}
// 線が海面に届くまでの距離。届かないか、そこが海でなければ -1
const seaDistance = (from, dir, maxDist) => {
	const drop = from[1] - waterline()
	if (drop <= 0 || dir[1] > -1e-6 || drop > -dir[1] * maxDist) {
		return -1
	}
	const t = drop / -dir[1]
	return isWater(from[0] + dir[0] * t, from[2] + dir[2] * t) ? t : -1
}
// 乗り物に乗っていない人とモブ。同じ tick の中では使い回す
let bodies = []
let bodiesTick = -1
const getBodies = () => {
	if (bodiesTick === tickCount) {
		return bodies
	}
	bodiesTick = tickCount
	bodies = []
	for (const id of api.getPlayerIds()) {
		if (CFG.hurtPlayers && !riders.has(id) && api.isAlive(id)) {
			bodies.push({ id, feet: api.getPosition(id), h: 1.8 })
		}
	}
	for (const id of api.getMobIds()) {
		const feet = safe(() => api.getPosition(id), null)
		if (feet) {
			bodies.push({ id, feet, h: 1.6, mob: true })
		}
	}
	return bodies
}
// 線の上で最初に当たるもの { dist, id（人・モブ）、v（機体・軍艦）、sea、wall }。何も無ければ null
// open なら、時間のかかるブロックの判定を省く
const firstHit = (from, dir, maxDist, by, grow, open) => {
	let best = null
	let limit = maxDist
	const take = (dist, hit) => {
		if (dist >= 0 && dist <= limit) {
			limit = dist
			best = hit
			best.dist = dist
		}
	}
	for (const b of getBodies()) {
		if (b.id !== by.pid) {
			take(rayBody(from, dir, limit, b.feet, b.h, Math.max(grow, 0.4)), { id: b.id })
		}
	}
	for (const v of vehicles) {
		if (v !== by.v) {
			take(rayVehicle(from, dir, limit, v, grow * 0.5), { v })
		}
	}
	take(seaDistance(from, dir, limit), { sea: true })
	if (!open) {
		take(blockDistance(from, dir, limit), { wall: true })
	}
	return best
}

const nameOf = (pid) => safe(() => api.getEntityName(pid), "") || "だれか"
const hitMark = (pid, big) => safe(() => {
	if (pid && api.playerIsInGame(pid)) {
		api.sendHitmarker(pid, big)
		api.playSound(pid, "successfulBowHit", big ? 0.8 : 0.4, big ? 0.8 : 1.4)
	}
})
const hurtBody = (by, id, amount, item, cause, dir) => safe(() => api.attemptApplyDamage({
	eId: by && api.playerIsInGame(by) ? by : id, hitEId: id, attemptedDmgAmt: Math.max(1, Math.round(amount)), withItem: item,
	attackDir: dir, horizontalKbMultiplier: 0.3, verticalKbMultiplier: 0.3, ignoreOtherEntitySettingCanAttack: true, damageCause: cause,
}), false)
const hurtVehicle = (v, amount, by, now) => {
	if (!vehicles.has(v) || now < v.safeUntil || !(amount > 0)) {
		return false
	}
	v.hp -= amount
	if (v.hp <= 0) {
		wreckVehicle(v, by)
	} else if (v.rider && amount >= 30) {
		safe(() => api.shakePlayerCamera(v.rider.pid, clamp((amount / v.type.cfg.hp) * 2, 0.15, 0.8), 300))
	}
	return true
}
// 撃破。大きく爆発し、乗っている人を降ろして、メッシュをすべて消す
const wreckVehicle = (v, by) => {
	const { type, center } = v
	const victim = v.rider ? nameOf(v.rider.pid) + " の" : ""
	const killer = by && (!v.rider || by !== v.rider.pid) ? "（攻撃 " + nameOf(by) + "）" : ""
	const size = type.plane ? 1.8 : 2 + type.half / 8
	const now = api.now()
	explosion(coreOf(v), size)
	sound("cannonFire3", 1, 0.5, center, 260)
	shakeNear(center, size)
	if (type.ship) {
		for (let i = 0; i < 7; i++) { // 船体に沿って、続けて爆発させる
			bursts.push({ at: now + 150 + i * 220, pos: pointOn(v, [(Math.random() - 0.5) * type.beam * 2, 1.5, type.half * (((i * 3) % 7) / 3.5 - 0.9)]), size: size * 0.6 })
		}
	}
	safe(() => api.broadcastMessage("[撃破] " + victim + type.name + "が撃破されました" + killer, { color: BAD }))
	removeVehicle(v, "drop")
}

// ============================================================================
// 9. 乗り降り
// ============================================================================
// --- キー ---
const FALLBACK_KEYS = ["KeyT", "KeyV", "KeyB", "KeyN", "KeyZ", "KeyH", "KeyJ"]
const isKey = (code) => /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space)$/.test(code) && code !== "KeyG"
const keys = {} // 実際に使うキー
const keyOwners = new Map()
for (const name of Object.keys(CFG.keys)) {
	const wanted = [CFG.keys[name], ...FALLBACK_KEYS]
	keys[name] = wanted.find((code) => isKey(code) && !keyOwners.has(code)) || "Digit9"
	keyOwners.set(keys[name], name)
}
const keyName = (name) => keys[name].replace(/^(Key|Digit|Arrow)/, "")
const button = (name, icon, description) => ({ id: "ww2_" + name, icon, keycode: keys[name] || "Digit0", description })
const buttonsFor = (v, mobile) => {
	const isPlane = !!v.type.plane
	const list = [button("forward", "arrow-up", isPlane ? "全速" : "前進"), button("back", "arrow-down", isPlane ? "減速・停止" : "減速・後進")]
	if (isPlane) {
		list.push(
			button("left", "arrow-left", "左へ"), button("right", "arrow-right", "右へ"), button("up", "arrow-up-from-line", "上昇"),
			button("down", "caret-down", "下降・着陸"), button("gun", "Ammo", "機銃"), button("flare", "Radiant Spark", "フレア"),
		)
	} else {
		list.push(button("left", "arrow-left", "左へ舵"), button("right", "arrow-right", "右へ舵"))
	}
	if (mobile) { // スマホは右クリックと左クリックを区別できないので、ボタンで撃つ
		list.push({ id: "ww2_first", icon: "bomb", keycode: "Digit8", description: isPlane ? "爆弾" : "主砲" })
		list.push({ id: "ww2_second", icon: "Siege Core", keycode: "Digit9", description: isPlane ? "ミサイル" : "副武装" })
	}
	list.push(button("exit", "door-open", "降りる"))
	return list
}

// --- 乗っている間だけ変える設定 ---
const OPTION_KEYS = [
	"gravityMultiplier", "fallDamage", "airFrictionScale", "airAccScale", "cameraPositionOffset", "maxPlayerZoom", "airJumpCount", "jumpAmount",
	"RightInfoText", "middleTextLower", "customButtons", "creative", "canFly", "canChange", "invincible", "minChunkAddDist",
]
const saveOptions = (pid, names) => {
	const old = {}
	for (const key of names) {
		const value = safe(() => api.getClientOption(pid, key), null)
		old[key] = value === undefined ? null : value
	}
	safe(() => api.setPlayerDbValue(pid, DB_RIDER, JSON.stringify(old))) // 途中でコードが入れ替わっても戻せるようにする
	return old
}
const restoreOptions = (pid, old) => {
	for (const key of OPTION_KEYS) {
		if (old && old[key] !== undefined) {
			safe(() => (old[key] === null ? api.setClientOptionToDefault(pid, key) : api.setClientOption(pid, key, old[key])))
		}
	}
	safe(() => api.deletePlayerDbValue(pid, DB_RIDER))
}
const resetLook = (pid) => {
	safe(() => api.setPlayerPose(pid, "standing"))
	safe(() => api.setCameraZoom(pid, api.getClientOption(pid, "playerZoom") || 0))
	safe(() => api.setTargetedPlayerSettingForEveryone(pid, "opacity", 1, true))
	safe(() => api.setPlayerOpacityForOnePlayer(pid, pid, 1))
	safe(() => api.preventFallDamageNextGrounding(pid))
}
// 乗っている途中でコードが入れ替わった人や、切断した人の設定を戻す
const restoreLeftRider = (pid) => {
	const text = safe(() => api.getPlayerDbValue(pid, DB_RIDER), null)
	if (text && !riders.has(pid) && !(builder && builder.pid === pid)) {
		restoreOptions(pid, safe(() => JSON.parse(text), null))
		resetLook(pid)
	}
}

const seatFeet = (v, origin) => {
	const neck = add(origin, matVec(v.mat, scale(v.type.seat, v.type.scale)))
	return [neck[0], neck[1] - NECK, neck[2]]
}
const boardVehicle = (pid, v, now) => {
	if (riders.has(pid) || !api.isAlive(pid) || (builder && builder.pid === pid)) {
		return
	}
	if (v.rider) {
		say(pid, v.type.name + "には、もう " + nameOf(v.rider.pid) + " が乗っています", WARN)
		return
	}
	const { type } = v
	const mobile = !!safe(() => api.isMobile(pid), false)
	const old = saveOptions(pid, OPTION_KEYS)
	const m = {
		pid, v, old, mobile, keys: new Set(), link: newLink(), hud: "", warned: false, warnAt: 0, helpUntil: now + CFG.helpSec * 1000, noticeText: "", exitAskedAt: 0, lock: null,
		holdCourse: false, holdUntil: 0, // 軍艦の針路を保つか
		leftUntil: 0, leftOnce: 0, altUntil: 0, // この時刻まで、左クリック・右クリックの武器を撃つ
	}
	v.rider = m
	riders.set(pid, m)
	refreshInteraction(v)
	safe(() => api.exitPlayerVehicle(pid)) // ゲームの車に乗っていたら降ろす

	const feet = seatFeet(v, v.drawn)
	api.setPosition(pid, feet[0], feet[1], feet[2])
	api.setVelocity(pid, 0, 0, 0)
	if (type.plane) {
		Object.assign(v, { neck: [feet[0], feet[1] + NECK, feet[2]], lastSeen: [feet[0], feet[1] + NECK, feet[2]], flow: 1, arriveUntil: now + 1000, throttle: 0, power: 0, run: null, speed: 0, side: 0, climb: 0, graceUntil: now + 1500, blocked: 0 })
	}
	safe(() => api.setCameraDirection(pid, norm(dirOf(v.yaw, type.plane ? 0.08 : -0.06), v.forward)))
	const { zoom, lift } = type.camera
	api.setClientOptions(pid, {
		gravityMultiplier: 0, fallDamage: false, airFrictionScale: 0, airAccScale: 0,
		cameraPositionOffset: [0, lift, 0], maxPlayerZoom: Math.max(15, zoom),
		airJumpCount: 0, jumpAmount: 1, // 上昇の Space で、体が跳ねないようにする
		creative: false, canFly: false, canChange: false, // Space 2回の飛行への切り替えと、左クリックの採掘を防ぐ
		customButtons: buttonsFor(v, mobile),
	})
	safe(() => api.setCameraZoom(pid, zoom))
	safe(() => api.setPlayerPose(pid, type.plane ? "sitting" : "standing"))
	if (type.plane) { // 体はいつもまっすぐ立つので、傾いた機体からはみ出さないよう隠す
		safe(() => api.setTargetedPlayerSettingForEveryone(pid, "opacity", 0, true))
		safe(() => api.setPlayerOpacityForOnePlayer(pid, pid, 0))
	}
	safe(() => { // 手に持った物が働かないよう、空いている枠を選ぶ
		for (let i = 0; i < 9; i++) {
			if (!api.getItemSlot(pid, i)) {
				api.setSelectedInventorySlotI(pid, i)
				return
			}
		}
	})
	lastAlt.set(pid, now)
	v.audio = safe(() => track(liveIds.size >= CFG.maxMeshes ? null : api.attemptCreateAudioEntity(v.drawn[0], v.drawn[1], v.drawn[2], type.plane ? "carDriveLoop" : "vanIdleLoop", 0.5, { refDistance: 10, maxHearDist: 90, rate: type.plane ? 1.5 : 0.6 })), null)
	sound("carEngineStart", 0.7, type.plane ? 1.2 : 0.6, v.drawn, 50)
	say(pid, type.name + "に乗りました", GOOD)
	const lesson = pid + (type.plane ? "/plane" : "/" + type.key)
	if (taught.has(lesson)) { // 操作の説明は、初めて乗ったときだけ
		return
	}
	taught.add(lesson)
	if (type.plane) {
		say(pid, "見ている方向へ飛びます。" + keyName("forward") + " 離陸・全速   " + keyName("back") + " 減速・停止   " + keyName("left") + "/" + keyName("right") + " 横移動   " + keyName("up") + " 上昇   しゃがみ（または " + keyName("down") + "） 下降・着陸")
		say(pid, (mobile ? "画面のボタンで 爆弾・ミサイル・機銃・フレア" : "左クリック 爆弾（長押しで連続）   右クリック 追尾ミサイル   " + keyName("gun") + " 機銃   " + keyName("flare") + " フレア") + "   降りる !exit か " + keyName("exit"))
	} else {
		const first = type.cfg.main ? "主砲" : "対空砲"
		const second = type.cfg.torpedo ? "魚雷" : "対空砲"
		say(pid, keyName("forward") + " 前進   " + keyName("back") + " 減速・後進   " + keyName("left") + "/" + keyName("right") + " 舵（使わなければ見ている方向へ曲がる）   " + (mobile ? "画面のボタンで " + first + "・" + second : "左クリック " + first + "   右クリック " + second) + "   降りる !exit か " + keyName("exit"))
		if (type.deckY) {
			say(pid, "!launch 1 軽戦闘機   !launch 2 重戦闘機   !launch 3 急降下爆撃機   を打つと、甲板を滑走して発艦します")
		}
	}
}
// 乗っている人を外す。how が "drop" なら安全な所へ降ろし、"none" ならその場で放すだけ
const releaseRider = (m, how) => {
	const { pid, v } = m
	riders.delete(pid)
	v.rider = null
	v.idleSince = api.now()
	deleteEntity(v.audio)
	v.audio = null
	if (!api.playerIsInGame(pid)) {
		return
	}
	restoreOptions(pid, m.old)
	resetLook(pid)
	safe(() => api.setVelocity(pid, 0, 0, 0))
	if (how !== "none") {
		safe(() => stepOut(pid, v))
	}
	if (vehicles.has(v)) {
		refreshInteraction(v)
	}
}
// 立てる場所か。足元 y に床があり、体の分が空いている
const canStand = (x, y, z) => solidAt(x, y - 0.5, z) && !solidAt(x, y + 0.1, z) && !solidAt(x, y + 1.1, z)
const stepOut = (pid, v) => {
	const host = v.deck ? v.deck.ship : v // 甲板はメッシュで立てないので、空母から降りるのと同じにする
	if (host.type.plane && v.state !== "ground") {
		return // 空中。落下ダメージなしで、そのまま落ちる
	}
	const side = host.type.plane ? 2.2 : host.type.beam + 2
	const from = host.type.plane ? host.center : [host.center[0], waterline(), host.center[2]]
	let water = null
	for (const out of host.type.plane ? [side, side + 2] : [side, side + 4, side + 9, side + 15]) {
		for (const s of [-1, 1]) {
			for (const along of host.type.plane ? [0, -2.5, 2.5] : [0, 0.35, -0.35, 0.7, -0.7]) {
				const at = add(from, matVec(host.flat, [out * s, 0, along * (host.type.half || 1)]))
				const under = surfaceUnder(at[0], from[1] + 3, at[2], 9)
				if (under && !under.ship && canStand(at[0], under.y, at[2])) {
					api.setPosition(pid, at[0], under.y + 0.05, at[2])
					return
				}
				water = water || (isWater(at[0], at[2]) ? [at[0], waterline(), at[2]] : null)
			}
		}
	}
	const last = water || add(host.center, [0, 3, 0])
	api.setPosition(pid, last[0], last[1], last[2])
}
const exitVehicle = (pid, v) => {
	const onDeck = !!v.deck
	releaseRider(v.rider, "drop")
	say(pid, v.type.name + "から降りました" + (onDeck ? "。甲板の上は歩けないので、船の横へ降ろしました" : ""))
}
// いちばん近い、空いている機体・軍艦
const findNear = (pid) => {
	const at = add(api.getPosition(pid), [0, 1, 0])
	let best = null
	let limit = Infinity
	for (const v of vehicles) {
		const range = v.type.plane ? CFG.boardRange : CFG.boardRangeShip
		const d = surfaceDistance(at, v)
		if (!v.rider && d <= range && d / range < limit) {
			best = v
			limit = d / range
		}
	}
	return best
}
// 右クリックで指した機体・軍艦
const findPointed = (pid, targetId) => {
	const direct = targetId ? partOwner.get(targetId) : null
	if (direct) {
		return direct
	}
	const eye = add(api.getPosition(pid), [0, 1.5, 0])
	const dir = norm(api.getPlayerFacingInfo(pid).dir, [0, 0, 1])
	let best = null
	let limit = Infinity
	for (const v of vehicles) {
		const d = rayVehicle(eye, dir, v.type.plane ? CFG.boardRange : CFG.boardRangeShip, v, 0.2)
		if (d >= 0 && d < limit && !v.rider) {
			best = v
			limit = d
		}
	}
	return best
}

// ============================================================================
// 10. 通信の遅れを補う
//
// サーバーが知っている位置は、通信の往復の分だけ古い。まだ位置に表れていない速度の指令を足して、
// 「いまの本人の位置」を見積もる。これをしないと、画面の中で機体や船が体からずれる
// ============================================================================
const LINK_STEPS = 9 // 遅れの候補の数。1つごとに1tick分長い
const LINK_WINDOW = 10
const newLink = () => ({ delayMs: 150, orders: [], sent: [0, 0, 0], log: [], errors: new Array(LINK_STEPS).fill(0) })
// 実際に動いた量と、少し前までに送った指令の合計を見比べて、いちばん合う遅れを探す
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
	if (Math.max(...errors) > 1) { // 止まっている間は差が出ないので、はっきり分かるときだけ
		let part = 0
		if (best > 0 && best < LINK_STEPS - 1) { // 両隣との差から、1tickより細かく求める
			const a = errors[best - 1], b = errors[best], c = errors[best + 1]
			part = a - 2 * b + c > 1e-6 ? clamp((a - c) / (2 * (a - 2 * b + c)), -0.5, 0.5) : 0
		}
		link.delayMs += ((best + part) * 50 - link.delayMs) * 0.15
	}
}
// まだ位置に表れていない指令の合計 pending と、いま表れている指令 expected
const unseen = (link) => {
	const pending = [0, 0, 0]
	let expected = [0, 0, 0]
	let rest = link.delayMs / 1000
	for (const order of link.orders) {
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
	return { pending, expected }
}
const sendVelocity = (m, vel, dt) => {
	const { link } = m
	api.setVelocity(m.pid, vel[0], vel[1], vel[2])
	link.orders.unshift({ vel, dt })
	link.orders.length = Math.min(link.orders.length, 12)
	link.sent = add(link.sent, vel, dt)
}
// 軍艦の乗員を、速度の指令だけで持ち場 target に保つ
const followSeat = (m, target, vel, dt) => {
	const feet = api.getPosition(m.pid)
	measureLink(m.link, feet)
	let miss = sub(target, add(feet, unseen(m.link).pending))
	if (len(miss) > 7) { // 何かに引っかかって大きく離れたとき
		api.setPosition(m.pid, target[0], target[1], target[2])
		Object.assign(m.link, { orders: [], log: [] })
		miss = [0, 0, 0]
	}
	sendVelocity(m, add(vel, miss, 5), dt)
}

// ============================================================================
// 11. 戦闘機
// ============================================================================
// 向き from を to へ、最大 step ラジアンだけ回す
const turnToward = (from, to, step) => {
	const angle = Math.acos(clamp(dot(from, to), -1, 1))
	if (angle <= step || angle < 1e-4) {
		return to
	}
	if (angle > 3.1) { // ほぼ真後ろ。水平に回り始める
		return norm(add(from, [from[2], 0, -from[0]], step), from)
	}
	const s = Math.sin(angle)
	return norm(add(scale(from, Math.sin(angle - step) / s), to, Math.sin(step) / s), to)
}
// 船の上の点 pos が、船と一緒に動く速さ
const carryOf = (host, pos) => {
	const r = sub(pos, host.center)
	return [host.vel[0] + host.yawRate * r[2], 0, host.vel[2] - host.yawRate * r[0]]
}
const liftOff = (v, now) => {
	Object.assign(v, { state: "air", deck: null, run: null, throttle: v.type.cfg.cruise, takeoffUntil: now + 900, graceUntil: now + 2000, blocked: 0 })
}
// 甲板の端から飛び出す。船の速さも乗せ、少し沈んでから昇る
const leaveDeck = (v, now) => {
	v.speed += v.deck ? Math.max(0, dot(v.deck.ship.vel, dirOf(v.yaw, 0))) : 0
	liftOff(v, now)
	Object.assign(v, { dipUntil: now + 450, catapultUntil: now + 1500, takeoffUntil: now + 1900, graceUntil: now + 3000 })
}
const touchDown = (v, host) => {
	Object.assign(v, { state: "ground", throttle: 0, run: null, climb: 0, side: 0 })
	v.deck = host ? { ship: host, at: [0, 0, 0], yaw: 0 } : null
	sound("carDoorClose", 0.6, 0.7, v.drawn, 40)
	puff(add(v.drawn, [0, -1, 0]), 0.8, 8, SMOKE, [0.3, 0.7], [0.3, 0.6], 0.5)
	if (v.rider) {
		say(v.rider.pid, (host ? "空母に着艦しました。" : "着陸しました。") + keyName("forward") + " で滑走して離陸、" + keyName("up") + " で真上に離陸", GOOD)
	}
}
// 甲板の機体の、船から見た場所を覚える
const pinToDeck = (v) => {
	const host = v.deck.ship
	v.deck.at = matTVec(host.flat, sub(v.center, host.drawn))
	v.deck.at[1] = host.type.deckY + v.type.parkedY
	v.deck.yaw = v.yaw - host.yaw
}

// 下の面と、進む先の地形を調べて、ぶつからないように速度 want を直す
const keepSafe = (v, at, want, down, now) => {
	const feet = at[1] - NECK
	const under = surfaceUnder(at[0], feet + 1.6, at[2], 30)
	v.gap = under ? feet - FEET_GAP - under.y : Infinity
	v.over = under ? under.ship : null
	v.canLand = !!under && (!!under.ship || solidAt(at[0], under.y - 0.5, at[2]))
	if (under) { // 近いほど、ゆっくり降ろす
		want[1] = Math.max(want[1], -(v.gap - (v.canLand ? 0 : 0.9)) * 4)
	}
	const speed = Math.sqrt(want[0] * want[0] + want[2] * want[2])
	if (!CFG.autoAvoid || speed < 3 || now < v.takeoffUntil) {
		return
	}
	let climb = -Infinity
	const ahead = [want[0] / speed, 0, want[2] / speed]
	const reach = speed * 1.1 + 5
	const gaps = [feet + 0.6, feet + 2.6].map((y) => blockDistance([at[0], y, at[2]], ahead, reach)).filter((gap) => gap >= 0)
	if (gaps.length > 0) { // 正面に壁。上昇しながら、近いほど前進を遅くする
		const slow = clamp((Math.min(...gaps) - 5) / (speed * 0.7), 0.1, 1)
		climb = 18
		want[0] *= slow
		want[2] *= slow
	}
	if (!down) {
		for (const time of [0.15, 0.5, 0.9]) {
			const spot = surfaceUnder(at[0] + want[0] * time, feet + 2, at[2] + want[2] * time, CFG.avoidHeight + 24)
			if (spot) {
				climb = Math.max(climb, Math.min(18, (CFG.avoidHeight + spot.y - feet) / Math.max(time, 0.3)))
			}
		}
	}
	want[1] = Math.max(want[1], climb)
}

// 操縦している人の位置を読み、遅れを補った「いまの位置」at を出す
const trackPilot = (v, m, dt) => {
	const feet = api.getPosition(m.pid)
	let seen = [feet[0], feet[1] + NECK, feet[2]]
	const arriving = api.now() < v.arriveUntil && len(sub(seen, v.neck)) > 2.5 // 乗り移った直後は、まだ前にいた場所が届く
	if (arriving) {
		seen = v.neck
	} else {
		v.arriveUntil = 0
		measureLink(m.link, seen)
	}
	const { pending, expected } = unseen(m.link)
	const moved = arriving ? expected : scale(sub(seen, v.lastSeen), 1 / dt)
	v.lastSeen = seen
	const speed = len(expected)
	// 壁などで止められている間は、指令どおりに進んでいないので先読みを弱める
	v.flow += ((speed > 2 ? clamp(dot(moved, expected) / (speed * speed), 0, 2) : 1) - v.flow) * 0.25
	const flow = clamp(v.flow * 2, 0, 1)
	// 受信する位置は細かく揺れるので、指令どおりに進めた位置へなだらかに寄せる
	const guess = add(v.neck, expected, dt * flow)
	const miss = sub(seen, guess)
	v.neck = len(miss) > 10 ? seen : add(guess, miss, 0.3)
	return { seen, moved, expected, flow, at: add(v.neck, pending, flow) }
}

// エンジンの回転。goal（0〜1）へ、少し遅れて付いていく
const spool = (v, goal, dt) => {
	v.power = toward(v.power, goal, dt / CFG.engineSec)
}
// 地上と甲板の上。W で滑走し、離陸できる速さになると浮く
const steerGround = (v, m, view, now, dt) => {
	const { cfg } = v.type
	const host = v.deck && v.deck.ship
	if (v.run) {
		return runDeck(v, m, host, now, dt)
	}
	const go = m.keys.has("forward") && !m.keys.has("back")
	spool(v, go ? 1 : 0.15, dt)
	if (go) {
		const drag = (v.speed / cfg.boost) * (v.speed / cfg.boost)
		v.speed += cfg.accel * (host ? 1.4 : 1) * Math.max(0, v.power - drag) * dt
	} else {
		v.speed = toward(v.speed, 0, 12 * dt)
	}
	const carried = host ? host.yawRate * dt : 0
	const gap = Math.sqrt(view[0] * view[0] + view[2] * view[2]) > 0.1 ? angleGap(yawOf(view), v.yaw) : 0
	v.yaw += carried + clamp(gap * 0.25, -1.6 * dt, 1.6 * dt)
	v.pitch += (TAIL_DOWN * clamp(1 - v.speed / (cfg.takeoff * 0.6), 0, 1) - v.pitch) * 0.15 // 速くなると尾部が持ち上がる
	v.roll *= 0.7
	const want = scale(dirOf(v.yaw, 0), v.speed)
	const carry = host ? carryOf(host, v.center) : [0, 0, 0]
	if ((go && v.speed >= cfg.takeoff) || m.keys.has("up")) {
		liftOff(v, now)
		sound("carDriveLoop", 0.5, 2, v.drawn, 60)
	}
	return add(want, carry)
}
// 空母からの発艦。甲板の後ろでエンジンを全開にし、まっすぐ走って艦首から飛び出す。host が無ければ、ブロックで建てた甲板
const runDeck = (v, m, host, now, dt) => {
	const { run } = v
	v.yaw = nearAngle(host ? host.yaw : run.yaw, v.yaw)
	const start = host ? add(host.center, matVec(host.flat, host.type.launchAt)) : run.start
	const local = matTVec(eulerToMat(0, v.yaw, 0), sub(v.center, start)) // 走り始めた所から見た位置
	v.roll = 0
	spool(v, 1, dt)
	if (now < run.at) {
		v.speed = 0
		if (m.keys.has("back")) {
			v.run = null
			notice(m, "発艦をやめました。" + keyName("forward") + " で滑走できます", now)
		} else if (tickCount % 3 === 0) { // プロペラの風で流れる煙
			puff(add(v.drawn, matVec(v.flat, [0, -0.6, -2.5])), 0.5, 3, SMOKE, [0.4, 1], [0.3, 0.8])
		}
	} else {
		if (!run.going) {
			run.going = true
			sound("cannonFire2", 0.6, 0.6, v.drawn, 90)
			safe(() => api.shakePlayerCamera(m.pid, 0.3, 500))
			puff(add(v.drawn, matVec(v.flat, [0, -0.8, -3])), 0.8, 14, SMOKE, [0.5, 1.4], [0.6, 1.3])
		}
		v.speed += run.accel * clamp((now - run.at) / 500, 0.2, 1) * (1 - (v.speed / v.type.cfg.boost) * (v.speed / v.type.cfg.boost)) * dt
	}
	v.pitch += (TAIL_DOWN * clamp(1 - v.speed / 8, 0, 1) - v.pitch) * 0.2
	const ahead = dirOf(v.yaw, 0)
	const want = add(scale(ahead, v.speed), [ahead[2], 0, -ahead[0]], clamp(-local[0] * 2, -2, 2)) // 線の上からずれない
	const carry = host ? carryOf(host, v.center) : [0, 0, 0]
	const atEdge = !run.wall && local[2] > run.length
	if (atEdge || v.speed > (run.wall ? v.type.cfg.takeoff + 3 : v.type.cfg.boost * 0.85)) { // 長い甲板や、先にブロックがある所では、端まで行かずに浮く
		if (atEdge) {
			leaveDeck(v, now)
		} else {
			liftOff(v, now)
		}
		sound("carDriveLoop", 0.5, 2, v.drawn, 60)
	}
	return add(want, carry)
}
// 空中。見ている方向へ機首を向けて進む
const steerAir = (v, m, view, down, now, dt) => {
	const { cfg } = v.type
	const catapult = now < v.catapultUntil
	const goal = catapult ? dirOf(v.yaw, now < v.dipUntil ? 0 : 0.16) : view
	const angle = Math.acos(clamp(dot(v.forward, goal), -1, 1))
	const old = v.yaw
	const dir = turnToward(v.forward, goal, Math.min(cfg.turn * dt, angle * (catapult ? 0.15 : 0.55)))
	if (Math.sqrt(dir[0] * dir[0] + dir[2] * dir[2]) > 0.05) {
		v.yaw = nearAngle(yawOf(dir), v.yaw)
	}
	v.pitch = pitchOf(dir)
	const turning = (angleGap(v.yaw, old) / dt) * Math.cos(v.pitch)
	// W は押している間だけ全開。S で止まり切ると、W を押すまでその場に浮く
	const landing = down && v.gap < 6 && !m.keys.has("forward")
	const slow = !catapult && (m.keys.has("back") || landing)
	const fast = catapult || (!slow && m.keys.has("forward"))
	if (slow || (!fast && v.throttle === 0)) {
		const target = landing && !m.keys.has("back") && v.gap > 1 ? 5 : 0
		spool(v, 0.35, dt)
		v.speed = toward(v.speed, target, clamp(Math.abs(target - v.speed) * 3, 3, CFG.airBrake) * dt)
		v.throttle = v.speed < 0.5 ? 0 : cfg.cruise
	} else { // 推力と空気の抵抗の差で加速する。降下で速くなり、上昇と急旋回で遅くなる
		const level = (cfg.cruise / cfg.boost) * (cfg.cruise / cfg.boost) // 巡航の速さを保つ回転
		spool(v, fast ? 1 : clamp(level + (cfg.cruise - v.speed) * 0.06, level * 0.4, 1), dt)
		const drag = (v.speed / cfg.boost) * (v.speed / cfg.boost)
		const slope = dir[1] * (dir[1] < 0 ? CFG.divePull : CFG.climbDrag)
		v.speed = clamp(v.speed + (cfg.accel * (v.power - drag) - slope - Math.abs(turning) * 0.4) * dt, 0, cfg.boost * 1.25)
		v.throttle = cfg.cruise
	}
	const side = (m.keys.has("right") ? 1 : 0) - (m.keys.has("left") ? 1 : 0)
	const climb = (m.keys.has("up") ? 1 : 0) - (down ? 1 : 0)
	v.side += (side * cfg.side - v.side) * 0.4
	v.climb += (climb * cfg.climb - v.climb) * 0.45
	v.roll += (clamp(-turning * 0.5 - (v.side / cfg.side) * 0.45, -1, 1) - v.roll) * 0.3
	const want = add(scale(dirOf(v.yaw, v.pitch), v.speed), [Math.cos(v.yaw), 0, -Math.sin(v.yaw)], v.side)
	want[1] += v.climb
	return want
}
const tickPlane = (v, now, dt) => {
	const m = v.rider
	const { cfg } = v.type
	const down = m.keys.has("down") || api.isPlayerCrouching(m.pid)
	const view = norm(api.getPlayerFacingInfo(m.pid).dir, v.forward)
	const track = trackPilot(v, m, dt)
	const { at } = track
	let want
	if (v.state === "ground") {
		want = steerGround(v, m, view, now, dt)
	} else {
		want = steerAir(v, m, view, down, now, dt)
	}
	updateMat(v)
	if (v.state === "ground") {
		const speed = want.slice()
		keepSafe(v, at, speed, true, now)
		if (v.gap > 1.2) { // 段差や甲板の端から出た
			if (v.deck || v.run) {
				leaveDeck(v, now)
			} else {
				liftOff(v, now)
			}
		} else {
			want[1] = clamp(-v.gap * 6, -5, 5)
			if (v.over !== (v.deck && v.deck.ship)) {
				v.deck = v.over ? { ship: v.over, at: [0, 0, 0], yaw: 0 } : null
			}
		}
	} else {
		if (now < v.dipUntil) {
			want[1] = -1.6
		} else if (now < v.takeoffUntil) {
			want[1] = Math.max(want[1], 3.5)
		}
		if (now < v.recoverUntil) {
			want[1] = Math.max(want[1], cfg.climb)
		}
		keepSafe(v, at, want, down, now)
		if (v.over && v.gap < 6 && v.speed < 8) { // 甲板の上では、船と一緒に動く
			want = add(want, carryOf(v.over, at))
		}
		if (at[1] > CFG.maxAltitude) {
			want[1] = Math.min(want[1], 0)
		}
		if (down && v.canLand && v.gap < 0.45 && now >= v.takeoffUntil && !m.keys.has("forward")) {
			touchDown(v, v.over)
		} else if (down && !v.canLand && v.gap < 1.5 && v.speed < 6) {
			notice(m, "海の上には着陸できません。陸か滑走路、空母の甲板に降りてください", now)
		}
	}
	sendVelocity(m, want, dt)
	v.vel = want
	v.center = sub(add(at, want, (track.flow * CFG.renderDelayMs) / 1000), matVec(v.mat, scale(v.type.seat, v.type.scale)))
	v.drawn = v.center
	if (v.deck) {
		pinToDeck(v)
	}
	// プロペラ。1tick に1ラジアン以上回すと、途中の向きが飛んで逆回りに見える
	v.spin = (v.spin + Math.min(0.95, (v.state === "air" ? 0.6 : 0.2) + v.power * 0.75)) % TWO_PI
	v.gear = toward(v.gear, v.state === "ground" || (down && v.gap < 12) || v.gap < 2.5 ? 1 : 0, dt * 1.6)
	placeVehicle(v)
	checkCrash(v, m, track, now)
	if (v.rider !== m) {
		return
	}
	if (tickCount % 3 === 0 && v.state === "air" && v.speed > cfg.cruise + 3) { // 全速のときの排気
		for (const s of [-1, 1]) {
			const from = pointOn(v, [0.45 * s, -0.1, 1.6])
			particles({ texture: "pixel_puff_6", pos1: from, dir1: [-0.2, 0, -0.2], dir2: [0.2, 0.3, 0.2], life: [0.2, 0.5], power: [0.2, 0.8], size: [0.15, 0.35], count: 2, colors: SMOKE })
		}
	}
	if (!seaByHand && (tickCount + v.n) % 20 === 0 && countOf(false) === 0) { // 海面の高さが決まっていなければ、飛びながら真下の海に合わせる
		matchSea(v.center, 80, m.pid)
	}
	if (v.hp < cfg.hp * 0.35 && tickCount % 4 === 0) { // 傷んでいるときの黒煙
		puff(pointOn(v, [0, 0.2, 1.2]), 0.2, 3, DARK_SMOKE, [0.6, 1.3], [0.4, 0.9])
	}
}
// 進みたい方向に進めず、目の前に固体ブロックがあるときだけ衝突とみなす（通信の遅れと区別する）
const checkCrash = (v, m, track, now) => {
	const speed = len(track.expected)
	const progress = dot(track.moved, track.expected) / (speed * speed || 1)
	if (speed < 12 || v.state === "ground" || now < v.graceUntil || progress > 0.35) {
		v.blocked = 0
		return
	}
	v.blocked++
	const dir = norm(track.expected, v.forward)
	if (v.blocked < 4 || ![-1.47, -0.57, 0.13].some((h) => blockDistance(add(track.seen, [0, h, 0]), dir, 2.2) >= 0)) {
		return
	}
	Object.assign(v, { blocked: 0, speed: 0, throttle: 0, graceUntil: now + 1500, recoverUntil: now + (CFG.autoAvoid ? 900 : 0) })
	notice(m, "衝突しました。向きを変えて " + keyName("forward") + " で進めます", now)
	sound("carCrash", 0.9, 0.9, v.drawn, 80)
	safe(() => api.shakePlayerCamera(m.pid, 0.8, 500))
	hurtVehicle(v, speed * CFG.crashDamagePerSpeed, null, now)
}
// 無人の戦闘機。空中なら、ゆっくり降りて止まる
const tickEmptyPlane = (v, now, dt) => {
	if (v.deck) {
		const host = v.deck.ship
		if (host.moving || v.settle) {
			v.settle = false
			v.yaw = host.yaw + v.deck.yaw
			v.center = add(host.drawn, matVec(host.flat, v.deck.at))
			v.drawn = v.center
			updateMat(v)
			placeVehicle(v)
		}
		return
	}
	if (v.state === "ground") {
		if ((tickCount + v.n) % 20 === 0) {
			const under = surfaceUnder(v.center[0], v.center[1], v.center[2], 4)
			if (!under || v.center[1] - v.type.parkedY - under.y > 0.6) {
				v.state = "air" // 足元のブロックがなくなった
			}
		}
		return
	}
	v.vel = [v.vel[0] * 0.94, toward(Math.min(v.vel[1], 4), -11, 9 * dt), v.vel[2] * 0.94]
	v.pitch *= 0.9
	v.roll *= 0.9
	v.gear = toward(v.gear, 1, dt * 1.6)
	v.spin = (v.spin + 0.5) % TWO_PI
	const next = add(v.center, v.vel, dt)
	const under = surfaceUnder(next[0], v.center[1] + 0.5, next[2], 30)
	const floor = under ? under.y + v.type.parkedY : -Infinity
	if (next[1] <= floor) {
		next[1] = floor
		if (!under.ship && !solidAt(next[0], under.y - 0.5, next[2])) {
			splash(next, 1.6)
			removeVehicle(v) // 海に落ちて沈む
			return
		}
		Object.assign(v, { state: "ground", pitch: 0, roll: 0, gear: 1, vel: [0, 0, 0], deck: under.ship ? { ship: under.ship, at: [0, 0, 0], yaw: 0 } : null })
	} else if (next[1] < -200) {
		removeVehicle(v)
		return
	}
	v.center = next
	v.drawn = next
	updateMat(v)
	if (v.deck) {
		pinToDeck(v)
	}
	placeVehicle(v)
}

// ============================================================================
// 12. 軍艦
// ============================================================================
// 船体のふちの点のうち、陸・ほかの船・海でない所に重なっている数。enough 個見つけたら、そこで数え終える
const hullContacts = (v, center, yaw, enough = 99) => {
	const turn = eulerToMat(0, yaw, 0)
	let count = 0
	for (const p of v.type.rim) {
		if (count >= enough) {
			break
		}
		const at = add(center, matVec(turn, p))
		if (!isWater(at[0], at[2]) || solidAt(at[0], CFG.seaLevel + 1, at[2])) {
			count++
			continue
		}
		for (const other of vehicles) {
			if (other !== v && other.type.ship) {
				const local = matTVec(other.flat, sub(at, other.center))
				if (Math.abs(local[0]) < other.type.beam + 0.3 && Math.abs(local[2]) < other.type.half + 0.3) {
					count++
					break
				}
			}
		}
	}
	return count
}
// 進み方の候補 [曲がる, 進む, 横へずれる速さ, 前後へずれる速さ]。岸や桟橋に触れて動けないときは、次の候補で少し逃げながら曲がる
const SHIP_MOVES = [
	[1, 1, 0, 0], [1, 1, 2, 0], [1, 1, -2, 0], [1, 0, 2, 0], [1, 0, -2, 0], [1, 0, 0, -3], [1, 0, 2, -3], [1, 0, -2, -3], [1, 0, 0, 3],
	[0, 1, 0, 0], [0, 1, 1.5, 0], [0, 1, -1.5, 0],
]
const tickShip = (v, now, dt) => {
	const { cfg } = v.type
	const m = v.rider
	const go = m ? (m.keys.has("forward") ? 1 : 0) - (m.keys.has("back") ? 1 : 0) : 0
	const goal = go > 0 ? cfg.speed : go < 0 ? -cfg.reverse : 0
	const oldSpeed = v.speed
	v.speed = toward(v.speed, goal, cfg.accel * (go === 0 ? 0.3 : go * v.speed < 0 ? 2.2 : 1) * dt) // 離すと、惰性で少しずつ止まる
	// 舵。A/D が最優先。使ったあとと射撃中は針路を保ち、それ以外は見ている方向へ曲がる
	let turn = 0
	const view = m ? norm(api.getPlayerFacingInfo(m.pid).dir, v.forward) : null
	const rudder = m ? (m.keys.has("right") ? 1 : 0) - (m.keys.has("left") ? 1 : 0) : 0
	const grip = cfg.turn * clamp((Math.abs(v.speed) / cfg.speed) * 1.4, 0.5, 1)
	if (rudder !== 0) {
		m.holdCourse = true
		turn = rudder * grip
	} else if (view && !m.holdCourse && now >= m.holdUntil && Math.sqrt(view[0] * view[0] + view[2] * view[2]) > 0.1) {
		turn = clamp(angleGap(yawOf(view), v.yaw) * 2, -1, 1) * grip
	}
	v.yawRate = toward(v.yawRate, turn, cfg.turn * 2.5 * dt)
	if (Math.abs(v.yawRate) < 0.002 && turn === 0) {
		v.yawRate = 0
	}
	const sea = waterline()
	const wasMoving = v.moving
	v.moving = v.speed !== 0 || v.yawRate !== 0 || v.center[1] !== sea
	if (v.moving) {
		const from = [v.center[0], sea, v.center[2]]
		const contacts = hullContacts(v, v.center, v.yaw)
		const free = SHIP_MOVES.some(([turned, moved, side, slide]) => {
			const yaw = v.yaw + v.yawRate * dt * turned
			const center = add(add(from, dirOf(yaw, 0), (v.speed * moved + slide) * dt), [Math.cos(yaw), 0, -Math.sin(yaw)], side * dt)
			if (hullContacts(v, center, yaw, contacts + 1) > contacts) {
				return false
			}
			v.yaw = yaw
			v.center = center
			v.speed *= moved ? 1 : 0.9
			return true
		})
		if (!free) {
			const hard = Math.abs(v.speed) > 4
			if (hard) {
				sound("carCrash", 0.7, 0.5, v.center, 60)
				if (m) {
					safe(() => api.shakePlayerCamera(m.pid, 0.35, 400))
				}
			}
			if (m && go !== 0) {
				notice(m, "陸か、ほかの船に当たっています。" + keyName(v.speed > 0 ? "back" : "forward") + " で離れてください", now)
			}
			v.speed = hard ? -v.speed * 0.25 : 0
			v.yawRate = 0
			v.center[1] = sea
		}
	}
	v.vel = scale(dirOf(v.yaw, 0), v.speed)
	v.roll = v.type.deckY ? 0 : v.roll + (clamp(v.yawRate * 0.13, -0.07, 0.07) - v.roll) * 0.05 // 曲がるときに外へ少し傾く
	v.pitch = v.type.deckY ? 0 : v.pitch + (clamp(((v.speed - oldSpeed) / dt) * 0.004, -0.025, 0.025) - v.pitch) * 0.08 // 加速で艦首が上がり、減速で下がる
	updateMat(v)
	v.drawn = add(v.center, v.vel, CFG.renderDelayMs / 1000)
	const aimed = m ? aimTurrets(v, m, dt) : false
	if (v.moving || wasMoving || aimed || m) {
		placeVehicle(v)
	}
	if (m) {
		const feet = seatFeet(v, v.center)
		followSeat(m, feet, carryOf(v, feet), dt)
	}
	if (tickCount % 4 === v.n % 4) {
		if (Math.abs(v.speed) > 1.2) { // 引き波
			const k = Math.abs(v.speed) / cfg.speed
			const y = sea + 0.1 - v.center[1]
			for (const s of [-1, 1]) {
				const side = matVec(v.flat, [s, 0.35, -0.2])
				particles({ texture: "pixel_puff_6", pos1: add(v.drawn, matVec(v.flat, [v.type.beam * 0.5 * s, y, v.type.half * 0.8])), dir1: side, dir2: scale(side, 1.6), life: [0.5, 1.1], power: [1, 2.5 * k + 1], size: [0.4, 0.5 + k * 0.7], count: 4, colors: SPRAY })
			}
			const a = add(v.drawn, matVec(v.flat, [-v.type.beam * 0.7, y, -v.type.half]))
			const b = add(v.drawn, matVec(v.flat, [v.type.beam * 0.7, y, -v.type.half - 1]))
			particles({ texture: "pixel_puff_6", pos1: a.map((n, i) => Math.min(n, b[i])), pos2: a.map((n, i) => Math.max(n, b[i])), dir1: [-0.3, 0.1, -0.3], dir2: [0.3, 0.4, 0.3], life: [1, 2.4], power: [0.2, 0.9], size: [0.7, 1.4], count: 7, colors: SPRAY })
		}
		if (m || v.hp < cfg.hp * 0.35) { // 煙突の煙。傷むと黒くなる
			const hurt = v.hp < cfg.hp * 0.35
			for (const at of v.type.funnels) {
				puff(pointOn(v, at), 0.25, hurt ? 4 : 1, DARK_SMOKE, [1, 2.2], hurt ? [0.8, 1.6] : [0.4, 0.9], 1.6)
			}
		}
	}
}

// ============================================================================
// 13. 武器
// ============================================================================
const notice = (m, text, now) => {
	if (now >= m.v.noticeAt && (text !== m.noticeText || now >= m.v.noticeAt + 8000)) { // 同じ知らせを、押している間じゅう出さない
		m.v.noticeAt = now + 1800
		m.noticeText = text
		say(m.pid, text, WARN)
	}
}
// --- 弾数と装填 ---
const ready = (v, name, now) => {
	const a = v.ammo[name]
	return !!a && a.left > 0 && now >= a.readyAt
}
const spend = (v, name, now) => {
	const a = v.ammo[name]
	const c = v.type.cfg[name]
	a.left--
	a.lastAt = now
	a.readyAt = now + c.intervalMs - 5
	a.reloadAt = a.left <= 0 ? now + c.reloadSec * 1000 : 0
}
const tickAmmo = (v, now) => {
	for (const name of WEAPON_KEYS) {
		const a = v.ammo[name]
		if (!a) {
			continue
		}
		const c = v.type.cfg[name]
		if (a.reloadAt > 0 && now >= a.reloadAt) {
			a.left = c.load
			a.reloadAt = 0
			if (v.rider && c.reloadSec >= 4) {
				safe(() => api.playSound(v.rider.pid, "carDoorClose", 0.3, 1.6))
			}
		} else if (a.reloadAt === 0 && a.left < c.load && now - a.lastAt > CFG.topUpSec * 1000) {
			a.reloadAt = now + c.reloadSec * 1000 * (1 - a.left / c.load)
		}
	}
}

// --- ねらい ---
// 画面中央の線。start は、その線の上で機体・船の横にあたる位置
const aimLine = (m) => {
	const info = api.getPlayerFacingInfo(m.pid)
	const dir = norm(info.dir, m.v.forward)
	const { lift } = m.v.type.camera
	const rel = sub(info.camPos, add(api.getPosition(m.pid), [0, 1.5, 0]))
	// 返ってくる位置に、カメラを上げた分が入っていなければ足す
	const raised = rel[1] - dot(rel, dir) * dir[1] > (lift * (1 - dir[1] * dir[1])) / 2
	const cam = raised ? info.camPos : add(info.camPos, [0, lift, 0])
	return { start: add(cam, dir, Math.max(0, dot(sub(m.v.center, cam), dir))), dir }
}
// 画面中央のすぐ近くにいる敵。地形の陰にいる相手は除く
const assistTarget = (m, start, dir, range) => {
	let best = null
	let least = CFG.aimAssist * DEG
	const consider = (pos, size, vel) => {
		const gap = sub(pos, start)
		const dist = len(gap)
		if (dist < 5 || dist > range) {
			return
		}
		const off = Math.acos(clamp(dot(gap, dir) / dist, -1, 1)) - Math.atan(size / dist)
		if (off < least && blockDistance(start, scale(gap, 1 / dist), dist - 3) < 0) {
			least = off
			best = { pos, vel }
		}
	}
	for (const other of vehicles) {
		if (!isMine(m.v, other)) {
			consider(coreOf(other), other.type.plane ? 1 : other.type.beam, other.vel)
		}
	}
	for (const b of getBodies()) {
		if (b.id !== m.pid) {
			consider(add(b.feet, [0, 1, 0]), 0.5, null)
		}
	}
	return best
}
// 画面中央が指している地点。敵が近くにいれば、そちらへ寄せる。相手の動く速さは m.aimVel に入れる
const aimPoint = (m, range, grow, open) => {
	const { start, dir } = aimLine(m)
	const hit = firstHit(start, dir, range, m, grow, open)
	m.aimVel = hit && hit.v ? hit.v.vel : null
	if (CFG.aimAssist > 0 && !(hit && (hit.v || hit.id))) {
		const near = assistTarget(m, start, dir, range)
		if (near) {
			m.aimVel = near.vel
			return near.pos
		}
	}
	return add(start, dir, hit ? Math.max(hit.dist, 5) : range)
}
// 動く相手に、速さ speed の弾が着くころの位置
const leadPoint = (from, at, vel, speed) => {
	let point = at
	for (let i = 0; vel && i < 3; i++) {
		point = add(at, vel, Math.min(len(sub(point, from)) / speed, 8))
	}
	return point
}
// 速さ speed・重力 g の弾が、横 flat・高さ up の所へ届く角度。届かなければ、いちばん遠くへ飛ぶ角度
const arcPitch = (flat, up, speed, g) => {
	const s2 = speed * speed
	const root = s2 * s2 - g * (g * flat * flat + 2 * up * s2)
	return root >= 0 && flat > 0.1 ? Math.atan((s2 - Math.sqrt(root)) / (g * flat)) : 45 * DEG
}
// 砲塔を、画面中央が指す地点へ回す。動いたら true
const aimTurrets = (v, m, dt) => {
	if (v.turrets.length === 0) {
		return false
	}
	const { cfg, turrets } = v.type
	if (!m.aim || (tickCount + v.n) % 3 === 0) {
		m.aim = aimPoint(m, 320, 2, !cfg.main)
		m.aim = cfg.main ? leadPoint(v.center, m.aim, m.aimVel, cfg.main.speed * 0.95) : m.aim // 船が動く先をねらう
	}
	let moved = false
	v.turrets.forEach((t, n) => {
		const def = turrets[n]
		const gun = cfg[def.kind]
		const base = add(add(v.drawn, matVec(v.mat, def.at)), [0, def.gunAt[1], 0])
		const to = sub(m.aim, base)
		const flat = Math.sqrt(to[0] * to[0] + to[2] * to[2])
		const rel = t.yaw - def.home
		const want = angleGap(yawOf(to) - v.yaw, def.home)
		const goal = def.arc > Math.PI ? nearAngle(want, rel) : clamp(want, -def.arc, def.arc)
		const yaw = def.home + toward(rel, goal, gun.turretRate * dt)
		const pitch = toward(t.pitch, clamp(gun.gravity ? arcPitch(flat, to[1], gun.speed, gun.gravity) : Math.atan2(to[1], flat), -0.12, 1.3), gun.turretRate * dt)
		t.recoil = t.recoil > 0.02 ? t.recoil * 0.8 : 0
		moved = moved || Math.abs(yaw - t.yaw) + Math.abs(pitch - t.pitch) > 0.001 || t.recoil > 0
		t.yaw = yaw
		t.pitch = pitch
		t.onTarget = (def.arc > Math.PI || Math.abs(goal - want) < 0.05) && Math.abs(goal - (yaw - def.home)) < 0.12
	})
	return moved
}

// --- 弾 ---
const SHOT_LOOKS = {
	bomb: { size: [0.5, 0.5, 1.5], color: [66, 74, 62] },
	bigBomb: { size: [0.8, 0.8, 2.3], color: [62, 66, 64] },
	missile: { size: [0.26, 0.26, 1.7], color: [225, 225, 220] },
	torpedo: { size: [0.46, 0.4, 2.8], color: [70, 78, 86] },
	shell: { size: [0.5, 0.5, 1.3], color: [255, 170, 70], glow: true },
}
// 弾を1つ出す。上限いっぱいなら false。メッシュを置けないときは、光の粒だけで見せる
const launch = (m, kind, cfg, pos, vel, now, more) => {
	if (shots.size >= CFG.maxShots) {
		notice(m, "飛んでいる弾が多すぎます。少し待ってください", now)
		return false
	}
	const look = kind === "light" ? null : SHOT_LOOKS[kind]
	const shot = Object.assign({
		kind, cfg, pos: pos.slice(), vel: vel.slice(), pid: m.pid, v: m.v, until: now + 15000, goal: null, look, euler: [0, 0, 0],
		id: look && nearMeshes(pos) < CFG.maxNearbyMeshes ? safe(() => createBox(look.size, look.color, look.glow), null) : null,
	}, more)
	shots.add(shot)
	placeShot(shot)
	return true
}
const placeShot = (shot) => {
	if (shot.id === null) {
		return
	}
	const d = norm(shot.vel, [0, 0, 1])
	const raw = [-pitchOf(d), yawOf(d), 0]
	shot.euler = raw.map((a, i) => nearAngle(a, shot.euler[i]))
	placeBox(shot.id, shot.pos, shot.look.size[1], shot.euler)
}
const removeShot = (shot) => {
	if (shots.delete(shot)) {
		deleteEntity(shot.id)
	}
}
// dt 秒で進む分。重力の分も含めた正確な放物線なので、照準の輪も同じ式で着弾点に合う
const fallMove = (vel, gravity, dt) => [vel[0] * dt, vel[1] * dt - (gravity * dt * dt) / 2, vel[2] * dt]

const isMine = (v, other) => other === v || other === v.home || (!!v.home && !!other.deck && other.deck.ship === v.home)
const goalPos = (goal) => {
	if (goal.decoy) {
		return goal.decoy
	}
	if (goal.v) {
		return vehicles.has(goal.v) ? coreOf(goal.v) : null
	}
	const body = getBodies().find((b) => b.id === goal.id)
	return body ? add(body.feet, [0, 1, 0]) : null
}
// 視線の前にいる、いちばん近い敵。ほかに相手がいなければモブ
const findLock = (v, pid, view, now) => {
	const from = coreOf(v)
	const limit = Math.cos(CFG.lockAngle * DEG)
	const list = []
	const consider = (pos, goal, late) => {
		const gap = sub(pos, from)
		const dist = len(gap)
		if (dist > 6 && dist < CFG.lockRange && dot(gap, view) / dist > limit) {
			list.push({ goal, dist, dir: scale(gap, 1 / dist), order: dist + (late ? 1000 : 0) })
		}
	}
	for (const other of vehicles) {
		if (!isMine(v, other) && now >= other.flareUntil) {
			consider(coreOf(other), { v: other, name: other.type.name })
		}
	}
	for (const b of getBodies()) {
		if (b.id !== pid && (!b.mob || CFG.lockMobs)) {
			consider(add(b.feet, [0, 1, 0]), { id: b.id, name: b.mob ? "モブ" : nameOf(b.id) }, b.mob)
		}
	}
	list.sort((a, b) => a.order - b.order)
	// 地形の陰にいる相手は、ねらえない
	const found = list.slice(0, 6).find((c) => blockDistance(add(from, c.dir, 3), c.dir, Math.max(0, c.dist - 6)) < 0)
	return found ? Object.assign({ dist: found.dist }, found.goal) : null
}

// --- 戦闘機の武器 ---
const GUN_PODS = [[1.5, -0.25, 1.5], [-1.5, -0.25, 1.5]]
const fireGun = (v, m, now) => {
	const gun = v.type.cfg.gun
	spend(v, "gun", now)
	v.barrel++
	const muzzle = pointOn(v, GUN_PODS[v.barrel % 2])
	const aim = norm(sub(aimPoint(m, gun.range, gun.hitRadius, true), muzzle), v.forward)
	shootRay(v, m, gun, muzzle, jitter(turnToward(v.forward, aim, 0.35), gun.spread), now)
	if (v.barrel % 2 === 0) {
		sound("submachine_shot_0" + (1 + (v.barrel % 9)), 0.5, 0.9 + Math.random() * 0.15, muzzle, 90)
	}
}
// すぐ届く弾を1発撃つ。曳光弾は光の粒で描き、メッシュを使わない
const shootRay = (v, m, gun, from, dir, now) => {
	const hit = firstHit(from, dir, gun.range, m, gun.hitRadius)
	let reach = hit ? hit.dist : gun.range
	if (gun.airMult) { // 対空砲は、飛んでくるミサイルも撃ち落とせる
		for (const shot of shots) {
			if (shot.kind === "missile" && shot.v !== v && rayBody(from, dir, reach, add(shot.pos, [0, -0.5, 0]), 1, 2.4) >= 0) {
				puff(shot.pos, 0.4, 14, FIRE, [0.2, 0.6], [0.4, 0.9])
				sound("firecracker2", 0.7, 0.9, shot.pos, 90)
				removeShot(shot)
				hitMark(m.pid, true)
				break
			}
		}
	}
	reach = Math.max(reach, 1)
	particles({ pos1: from, dir1: dir, life: [reach / 190, reach / 190], power: [190, 190], size: gun.airMult ? [0.26, 0.38] : [0.18, 0.28], count: 2, colors: TRACER, blend: 2 })
	if (!hit) {
		return
	}
	const point = add(from, dir, hit.dist)
	if (hit.sea) {
		particles({ texture: "pixel_puff_6", pos1: point, dir1: [-0.2, 1, -0.2], dir2: [0.2, 2, 0.2], life: [0.2, 0.5], power: [1, 3], size: [0.2, 0.5], count: 3, colors: SPRAY, gravity: [0, -8, 0] })
		return
	}
	particles({ pos1: point, dir1: [-1, -1, -1], dir2: [1, 1, 1], life: [0.1, 0.3], power: [1, 3], size: [0.1, 0.25], count: 4, colors: TRACER, gravity: [0, -8, 0] })
	const mult = !hit.v ? 1 : hit.v.type.ship ? (gun.airMult ? 0.5 : CFG.gunShipMult) : hit.v.state === "air" ? gun.airMult || 1 : 1
	if (hit.v ? hurtVehicle(hit.v, gun.damage * mult, m.pid, now) : hit.id && hurtBody(m.pid, hit.id, gun.damage, "Minigun", "Gun", dir)) {
		hitMark(m.pid, false)
	}
}
const dropBomb = (v, m, now) => {
	if (v.state !== "air") {
		notice(m, "爆弾は、飛んでいるときだけ落とせます", now)
		return false
	}
	const cfg = v.type.cfg.bomb
	const at = pointOn(v, v.type.bombAt)
	if (!launch(m, v.type.key === "bomber" ? "bigBomb" : "bomb", cfg, at, v.vel, now, { gravity: CFG.bombGravity })) {
		return false
	}
	spend(v, "bomb", now)
	sound("carDoorOpen", 0.6, 0.8, at, 50)
	return true
}
const fireMissile = (v, m, now) => {
	const cfg = v.type.cfg.missile
	const view = norm(api.getPlayerFacingInfo(m.pid).dir, v.forward)
	const goal = findLock(v, m.pid, view, now)
	v.barrel++
	const from = pointOn(v, [v.barrel % 2 ? 1.9 : -1.9, -0.6, 1])
	const dir = goal ? turnToward(v.forward, norm(sub(goalPos(goal), from), view), 0.5) : view
	if (!launch(m, "missile", cfg, from, scale(dir, Math.max(18, v.speed + 6)), now, { goal, until: now + CFG.missileLifeMs })) {
		return false
	}
	spend(v, "missile", now)
	sound("cannonFire2", 0.7, 1.7, from, 110)
	if (goal && goal.v && goal.v.rider) {
		warnMissile(goal.v.rider, now)
	}
	return true
}
// フレア。後ろへ光をまき、追ってきているミサイルをそちらへ引きつける
const flares = [] // { pos, vel, until }
const useFlare = (v, m, now) => {
	if (now < v.flareReadyAt) {
		notice(m, "フレアの準備中です。残り時間は右側に出ています", now)
		return
	}
	v.flareReadyAt = now + CFG.flareCooldownSec * 1000
	v.flareUntil = now + CFG.flareSec * 1000
	const mine = []
	for (let i = 0; i < 8; i++) {
		const side = (i % 2 ? 1 : -1) * (3 + i)
		const vel = add(scale(v.vel, 0.35), matVec(v.mat, [side, 2 + (i % 3) * 2.5, -9 - i]))
		mine.push({ pos: pointOn(v, [0, -0.3, -2]), vel, until: now + 1900 + i * 90 })
	}
	flares.push(...mine)
	sound("firecracker3", 0.9, 1.2, v.drawn, 80)
	let fooled = 0
	for (const shot of shots) {
		if (shot.goal && shot.goal.v === v) {
			shot.goal = { flare: mine[fooled % mine.length], decoy: mine[fooled % mine.length].pos }
			fooled++
		}
	}
	if (fooled > 0) {
		say(m.pid, "ミサイルをかわしました（" + fooled + "発）", GOOD)
	}
}
const tickFlares = (now, dt) => {
	for (let i = flares.length - 1; i >= 0; i--) {
		const f = flares[i]
		if (now >= f.until) {
			flares.splice(i, 1)
			continue
		}
		f.pos = add(f.pos, f.vel, dt)
		f.vel = [f.vel[0] * 0.96, f.vel[1] - 7 * dt, f.vel[2] * 0.96]
		const b = around(f.pos, 0.1)
		particles({ pos1: b[0], pos2: b[1], dir1: [-0.4, -0.4, -0.4], dir2: [0.4, 0.4, 0.4], life: [0.15, 0.45], power: [0.2, 1], size: [0.5, 0.95], count: 4, colors: FLARE, blend: 2 })
		if (tickCount % 2 === 0) {
			puff(f.pos, 0.1, 1, SMOKE, [0.6, 1.2], [0.3, 0.6])
		}
	}
}
// 爆弾がいま落とされたら当たる地点に、赤い輪を出す
const drawBombRing = (v) => {
	const cfg = v.type.cfg.bomb
	let pos = pointOn(v, v.type.bombAt)
	const vel = v.vel.slice()
	for (let t = 0; t < 9; t += 0.1) {
		const move = fallMove(vel, CFG.bombGravity, 0.1)
		const step = len(move)
		const dir = norm(move, [0, -1, 0])
		const hit = firstHit(pos, dir, step, v.rider, 0.5)
		if (hit) {
			const center = add(add(pos, dir, hit.dist), [0, 0.45, 0])
			v.ring = center
			drawRing(center, clamp(cfg.radius * 0.4, 2.2, 6), clamp(len(sub(center, v.center)) / 45, 0.8, 2.2), [v.vel[0], 0, v.vel[2]])
			return
		}
		pos = add(pos, move)
		vel[1] -= CFG.bombGravity * 0.1
	}
	v.ring = null
}
// 輪の粒は、次に描くまでの間も機体と同じ速さで進むので、止まらずになめらかに動いて見える
const drawRing = (center, radius, size, vel) => {
	const count = Math.round(8 + radius * 1.5)
	const speed = len(vel)
	const dir = norm(vel, [0, 1, 0])
	for (let i = 0; i <= count; i++) {
		const a = (i / count) * TWO_PI
		const spot = i === count ? center : add(center, [Math.cos(a) * radius, 0, Math.sin(a) * radius])
		particles({ texture: "glint", pos1: spot, dir1: dir, life: [0.21, 0.24], power: [speed, speed], size: [size, size], count: 1, colors: RING })
	}
}

// --- 軍艦の武器 ---
// 主砲。相手を向いている砲塔から順に1基ずつ撃つ
const fireMain = (v, m, now) => {
	const cfg = v.type.cfg.main
	const count = v.turrets.length
	for (let i = 1; i <= count; i++) {
		const n = (v.barrel + i) % count
		const t = v.turrets[n]
		const def = v.type.turrets[n]
		if (def.kind !== "main" || !t.onTarget) {
			continue
		}
		const big = !!cfg.mesh
		let fired = false
		for (let k = 0; k < def.muzzles.length; k++) {
			const from = muzzleOf(v, n, k)
			const to = sub(m.aim, from)
			const pitch = arcPitch(Math.sqrt(to[0] * to[0] + to[2] * to[2]), to[1], cfg.speed, cfg.gravity)
			const dir = jitter(dirOf(yawOf(to), pitch), big ? 0.012 : 0.005)
			fired = launch(m, big ? "shell" : "light", cfg, from, scale(dir, cfg.speed), now, { gravity: cfg.gravity }) || fired
			particles({ pos1: from, dir1: add(scale(dir, 1), [-0.25, -0.25, -0.25]), dir2: add(scale(dir, 1), [0.25, 0.25, 0.25]), life: [0.08, 0.25], power: [3, big ? 14 : 8], size: big ? [0.6, 1.5] : [0.3, 0.8], count: big ? 14 : 8, colors: FIRE })
			puff(add(from, dir, big ? 1.5 : 0.8), big ? 0.5 : 0.2, big ? 8 : 4, SMOKE, [0.6, 1.6], big ? [0.8, 1.8] : [0.4, 0.9], 0.8)
		}
		if (!fired) {
			return false
		}
		v.barrel = n
		t.recoil = big ? 0.9 : 0.45
		spend(v, "main", now)
		sound(big ? "cannonFire3" : "cannonFire1", 1, big ? 0.55 : v.type.key === "destroyer" ? 1.35 : 1, pointOn(v, def.at), big ? 260 : 170)
		safe(() => api.shakePlayerCamera(m.pid, big ? 0.35 : 0.12, big ? 350 : 150))
		return true
	}
	return false
}
const fireTorpedo = (v, m, now) => {
	const cfg = v.type.cfg.torpedo
	const view = api.getPlayerFacingInfo(m.pid).dir
	let dir = norm([view[0], 0, view[2]], dirOf(v.yaw, 0))
	const at = aimPoint(m, cfg.range, 2, true)
	if (m.aimVel) { // ねらっている船が動く先へ走らせる
		const to = sub(leadPoint(v.center, at, m.aimVel, cfg.speed), v.center)
		dir = norm([to[0], 0, to[2]], dir)
	}
	const from = add(pointOn(v, [0, 0, -2]), dir, 2.5)
	from[1] = waterline() - 0.12
	if (!launch(m, "torpedo", cfg, from, scale(dir, cfg.speed), now, { until: now + (cfg.range / cfg.speed) * 1000 })) {
		return false
	}
	spend(v, "torpedo", now)
	splash(add(from, dir, 1), 0.8)
	return true
}
const fireAA = (v, m, now) => {
	const gun = v.type.cfg.aa
	v.barrel++
	const points = []
	v.type.turrets.forEach((def, n) => {
		if (def.kind === "aa" && v.turrets[n].onTarget) {
			points.push(muzzleOf(v, n, v.barrel))
			v.turrets[n].recoil = 0.15
		}
	})
	if (points.length === 0) { // 砲塔のない船は、相手に近い側の銃座から撃つ
		(v.type.aaAt || []).forEach((at) => points.push(pointOn(v, at)))
		points.sort((a, b) => len(sub(a, m.aim)) - len(sub(b, m.aim)))
		points.length = Math.min(points.length, 1)
	}
	if (points.length === 0) {
		return false
	}
	spend(v, "aa", now)
	const from = points[v.barrel % points.length]
	const aim = aimPoint(m, gun.range, gun.hitRadius, true)
	shootRay(v, m, gun, from, jitter(norm(sub(aim, from), v.forward), gun.spread), now)
	sound("rifle_shot_0" + (1 + (v.barrel % 4)), 0.6, 0.8 + Math.random() * 0.15, from, 130)
	return true
}

// --- 弾の動き ---
const tickShot = (shot, now, dt) => {
	const { kind, cfg } = shot
	let move
	if (shot.gravity) {
		move = fallMove(shot.vel, shot.gravity, dt)
		shot.vel[1] -= shot.gravity * dt
	} else {
		if (kind === "missile") {
			homeIn(shot, dt)
		}
		move = scale(shot.vel, dt)
	}
	const step = len(move)
	const dir = norm(move, [0, -1, 0])
	const hit = firstHit(shot.pos, dir, step, shot, 0.5)
	if (hit) {
		explodeShot(shot, add(shot.pos, dir, Math.max(0, hit.dist - (hit.wall ? 0.2 : 0))), hit, now)
		return
	}
	const before = shot.pos
	shot.pos = add(shot.pos, move)
	const goal = kind === "missile" && shot.goal ? goalPos(shot.goal) : null
	if (goal && len(sub(goal, shot.pos)) < 2.2) { // 近づいたら爆発する
		explodeShot(shot, shot.pos, {}, now)
		return
	}
	if (now >= shot.until || shot.pos[1] < -250) {
		if (kind === "missile") {
			explodeShot(shot, shot.pos, {}, now)
		} else {
			removeShot(shot)
		}
		return
	}
	if (kind === "torpedo") {
		if (!isWater(shot.pos[0], shot.pos[2])) { // 岸に着いた
			explodeShot(shot, before, {}, now)
			return
		}
		particles({ texture: "pixel_puff_6", pos1: add(before, [-0.2, 0.15, -0.2]), pos2: add(before, [0.2, 0.25, 0.2]), dir1: [-0.2, 0.1, -0.2], dir2: [0.2, 0.4, 0.2], life: [0.7, 1.6], power: [0.1, 0.6], size: [0.4, 0.8], count: 4, colors: SPRAY })
	}
	placeShot(shot)
	if (shot.id === null) { // メッシュの代わりに、次の tick までの道のりを飛ぶ光の粒で見せる
		particles({ pos1: before, dir1: dir, life: [dt, dt * 1.3], power: [step / dt, step / dt], size: [0.4, 0.55], count: 3, colors: TRACER, blend: 2 })
	}
	if (kind === "missile") {
		for (const s of [0.2, 0.7]) {
			puff(add(before, dir, step * s - 1), 0.1, 2, SMOKE, [0.5, 1.2], [0.3, 0.7], 0.3)
		}
		particles({ pos1: add(shot.pos, dir, -1), dir1: scale(dir, -1), life: [0.06, 0.14], power: [2, 5], size: [0.3, 0.55], count: 3, colors: FIRE })
	} else if (kind === "shell" && tickCount % 2 === 0) {
		puff(before, 0.15, 2, SMOKE, [0.4, 0.9], [0.3, 0.7], 0.2)
	}
}
// 相手の方へ、少しずつ向きを変えて追う
const homeIn = (shot, dt) => {
	const speed = len(shot.vel)
	let dir = norm(shot.vel, [0, 0, 1])
	if (shot.goal && shot.goal.flare) {
		shot.goal.decoy = shot.goal.flare.pos
	}
	const at = shot.goal ? goalPos(shot.goal) : null
	if (at) {
		const to = norm(sub(at, shot.pos), dir)
		if (dot(dir, to) < 0.1) {
			shot.goal = null // 通り過ぎた
		} else {
			dir = turnToward(dir, to, shot.cfg.turn * dt)
		}
	} else {
		shot.goal = null
	}
	shot.vel = scale(dir, speed + (shot.cfg.speed - speed) * 0.15)
}
const explodeShot = (shot, point, hit, now) => {
	removeShot(shot)
	const { cfg, kind, pid } = shot
	const size = kind === "light" ? 0.55 : clamp(cfg.radius / 5, 0.9, 2.8)
	if (hit.sea || kind === "torpedo") {
		splash(point, kind === "light" ? 0.8 : size * 1.4)
	}
	explosion(point, hit.sea ? size * 0.7 : size)
	if (cfg.radius >= 10) { // 特大の爆発
		bursts.push({ at: now + 90, pos: add(point, [2.5, 1.5, 1]), size: size * 0.7 }, { at: now + 180, pos: add(point, [-2, 2.5, -2]), size: size * 0.6 })
	}
	shakeNear(point, size)
	let count = 0
	for (const b of getBodies().slice()) {
		const away = sub(add(b.feet, [0, b.h / 2, 0]), point)
		const dist = Math.max(0, len(away) - 0.6)
		if (b.id !== pid && dist <= cfg.radius && hurtBody(pid, b.id, cfg.damage * (1 - (dist / cfg.radius) * 0.8), "RPG", "Explosion", norm(away, [0, 1, 0]))) {
			count++
		}
	}
	for (const v of [...vehicles]) {
		const dist = v === shot.v ? Infinity : surfaceDistance(point, v)
		if (dist <= cfg.radius && hurtVehicle(v, cfg.damage * (1 - (dist / cfg.radius) * 0.8), pid, now)) {
			count++
		}
	}
	if (count > 0) {
		hitMark(pid, true)
	}
}

// --- 引き金 ---
const tickWeapons = (v, m, now) => {
	const first = now < m.leftUntil || now < m.leftOnce
	const second = now < m.altUntil
	if (v.type.plane) {
		if (first && ready(v, "bomb", now) && dropBomb(v, m, now)) {
			m.leftOnce = 0
		}
		if (second && ready(v, "missile", now)) {
			fireMissile(v, m, now)
			m.altUntil = m.keys.has("second") ? Infinity : 0
		}
		if (m.keys.has("gun") && ready(v, "gun", now)) {
			fireGun(v, m, now)
		}
		return
	}
	const { cfg } = v.type
	if (first || second) {
		m.holdUntil = now + CFG.shipHoldMs
	}
	if (first && cfg.main && ready(v, "main", now)) {
		if (fireMain(v, m, now)) {
			m.leftOnce = 0
		} else if (!v.turrets.some((t) => t.onTarget)) {
			notice(m, "砲塔を回しています。狙った所を向くと撃ちます", now)
		}
	}
	if (second && cfg.torpedo && ready(v, "torpedo", now)) {
		fireTorpedo(v, m, now)
		m.altUntil = m.keys.has("second") ? Infinity : 0
	}
	if ((second || (first && !cfg.main)) && cfg.aa && ready(v, "aa", now)) {
		if (fireAA(v, m, now)) {
			m.leftOnce = 0
		}
	}
}

// ============================================================================
// 14. 表示（HUD）と警告
// ============================================================================
const seconds = (until, now) => Math.max(0, (until - now) / 1000).toFixed(1) + "秒"
const ammoText = (v, name, now) => {
	const a = v.ammo[name]
	return a.left <= 0 ? "装填中 " + seconds(a.reloadAt, now) : a.left + " / " + v.type.cfg[name].load + (a.reloadAt > 0 ? "  補充中" : "")
}
const ammoColor = (v, name) => (v.ammo[name].left > 0 ? "#ffffff" : WARN)
const hudRows = (v, m, now) => {
	const { type } = v
	const { cfg } = type
	const hp = Math.max(0, Math.ceil(v.hp))
	const rows = [
		[type.name, "#ffe9a8"],
		["HP  " + hp + " / " + cfg.hp, hp > cfg.hp * 0.6 ? GOOD : hp > cfg.hp * 0.3 ? WARN : BAD],
	]
	const help = []
	const key = (mouse, mobile) => (m.mobile ? mobile : mouse)
	if (type.plane) {
		const mode = v.run ? (v.run.going ? "発艦" : "発艦準備") : v.state === "ground" ? (v.speed > 1 ? "滑走" : v.deck ? "甲板" : "地上") : v.speed < 1 ? "ホバリング" : v.speed > cfg.cruise + 2 ? "全速" : "飛行中"
		rows.push(["速度  " + Math.round(v.speed) + "  " + mode + "   高度  " + (v.gap < 99 ? Math.max(0, Math.round(v.gap)) : Math.round(v.center[1] - waterline())), "#ffffff"])
		rows.push(["爆弾 [" + key("左クリック", "ボタン") + "]  " + ammoText(v, "bomb", now), ammoColor(v, "bomb")])
		rows.push(["ミサイル [" + key("右クリック", "ボタン") + "]  " + ammoText(v, "missile", now), ammoColor(v, "missile")])
		rows.push(["機銃 [" + keyName("gun") + "]  " + ammoText(v, "gun", now), ammoColor(v, "gun")])
		rows.push(["フレア [" + keyName("flare") + "]  " + (now < v.flareUntil ? "作動中" : now < v.flareReadyAt ? "準備中 " + seconds(v.flareReadyAt, now) : "READY"), now < v.flareReadyAt ? WARN : GOOD])
		rows.push(m.lock ? ["ロックオン  " + m.lock.name + "  " + Math.round(m.lock.dist) + "m", BAD] : ["ロックオン  なし", "#b8c4cc"])
		help.push([v.state === "ground" ? keyName("forward") + " 滑走して離陸（速度 " + cfg.takeoff + "）   " + keyName("up") + " 真上に離陸" : keyName("forward") + " 全速  " + keyName("back") + " 停止  " + keyName("up") + " 上昇  しゃがみ 下降", "#b8c4cc"])
	} else {
		rows.push(["速度  " + Math.abs(v.speed).toFixed(1) + (v.speed < -0.1 ? "  後進" : ""), "#ffffff"])
		if (cfg.main) {
			rows.push(["主砲 [" + key("左クリック", "ボタン") + "]  " + ammoText(v, "main", now), ammoColor(v, "main")])
		}
		if (cfg.torpedo) {
			rows.push(["魚雷 [" + key("右クリック", "ボタン") + "]  " + ammoText(v, "torpedo", now), ammoColor(v, "torpedo")])
		}
		if (cfg.aa) {
			rows.push(["対空砲 [" + key(cfg.main ? "右クリック" : "左右クリック", "ボタン") + "]  " + ammoText(v, "aa", now), ammoColor(v, "aa")])
		}
		if (type.deckY) {
			rows.push(["発艦  !launch 1 / 2 / 3", GOOD])
		}
		const held = m.holdCourse || now < m.holdUntil
		rows.push(["針路  " + (!held ? "視線の方へ曲がる" : m.holdCourse ? "保持（" + keyName("forward") + " を押し直すと視線の方へ）" : "射撃中のため保持"), held ? WARN : GOOD])
		help.push([keyName("forward") + " 前進  " + keyName("back") + " 後進  " + keyName("left") + "/" + keyName("right") + " 舵", "#b8c4cc"])
	}
	help.push(["降りる  !exit か " + keyName("exit"), "#b8c4cc"])
	return now < m.helpUntil || v.state === "ground" ? rows.concat(help) : rows
}
const updateHud = (v, m, now) => {
	if (v.type.plane) {
		m.lock = v.state === "air" ? findLock(v, m.pid, norm(api.getPlayerFacingInfo(m.pid).dir, v.forward), now) : null
	}
	const rows = hudRows(v, m, now)
	const text = JSON.stringify(rows)
	if (text !== m.hud) {
		m.hud = text
		api.setClientOption(m.pid, "RightInfoText", rows.map((row, i) => ({ str: row[0] + (i < rows.length - 1 ? "\n" : ""), style: { color: row[1] } })))
	}
}
// ミサイルに追われている間、警告を出し続ける
const warningText = (v) => "[WARNING] MISSILE INCOMING!" + (v.type.plane ? " Press " + keyName("flare") + " for FLARE" : v.type.cfg.aa ? " 対空砲で撃ち落とせます" : "")
const warnMissile = (m, now) => {
	if (!m.warned) {
		m.warned = true
		safe(() => api.setClientOption(m.pid, "middleTextLower", [{ str: warningText(m.v), style: { color: "#ff4a3d" } }]))
		safe(() => api.sendFlyingMiddleMessage(m.pid, [{ str: warningText(m.v), style: { color: "#ff4a3d" } }], 100, 1500)) // 流れるのは、追われ始めの1回だけ
	}
	if (now >= m.warnAt) {
		m.warnAt = now + 600
		safe(() => api.playSound(m.pid, "beep", 0.6, 1.6))
	}
}
const tickWarning = (v, m, now) => {
	for (const shot of shots) {
		if (shot.kind === "missile" && shot.goal && shot.goal.v === v) {
			warnMissile(m, now)
			return
		}
	}
	if (m.warned) {
		m.warned = false
		const old = m.old.middleTextLower
		safe(() => (old ? api.setClientOption(m.pid, "middleTextLower", old) : api.setClientOption(m.pid, "middleTextLower", "")))
	}
}

// ============================================================================
// 15. テスト用の滑走路・桟橋・海（!setupbase）
// ============================================================================
const CHUNK = 32
// 大きな範囲を、1回で置ける大きさ（最大 max 個）に分ける。1つのチャンクに収まるよう、境目でも切る
const splitRect = (a, b, max) => {
	const out = []
	const work = [{ a, b }]
	while (work.length > 0) {
		const r = work.pop()
		const size = [0, 1, 2].map((i) => r.b[i] - r.a[i] + 1)
		let axis = -1, cut = 0
		for (let i = 0; i < 3 && axis < 0; i++) {
			const edge = (Math.floor(r.a[i] / CHUNK) + 1) * CHUNK
			if (edge <= r.b[i]) {
				axis = i
				cut = edge
			}
		}
		if (axis < 0 && size[0] * size[1] * size[2] > max) {
			axis = size[0] >= size[1] && size[0] >= size[2] ? 0 : size[2] >= size[1] ? 2 : 1
			cut = r.a[axis] + Math.floor(size[axis] / 2)
		}
		if (axis < 0) {
			out.push(r)
			continue
		}
		const end = r.b.slice(), start = r.a.slice()
		end[axis] = cut - 1
		start[axis] = cut
		work.push({ a: start, b: r.b }, { a: r.a, b: end })
	}
	return out
}
// 掘って海を作れる深さがあるか。岩盤や空洞があれば、地面の上に海を作る
const canDig = (o, bottom) => {
	const { west, east, south, north } = CFG.base
	return [[0, 0], [-west, -south], [east, -south], [-west, north], [east, north], [east / 2, 0]].every((p) => {
		for (let y = o[1] - 1; y >= bottom - 1; y--) {
			const name = api.getBlock(Math.floor(o[0] + p[0]), y, Math.floor(o[2] + p[1]))
			if (/bedrock|unbreakable/i.test(name) || name === "Air") {
				return false
			}
		}
		return true
	})
}
// 立っている所を原点にした、建てる順の一覧。東が +x、北が +z
const planBase = (o, top) => {
	const { west, east, south, north, seaDepth, clearHeight } = CFG.base
	const jobs = []
	const bottom = top - seaDepth - 1
	const put = (x1, x2, y1, y2, z1, z2, block) => jobs.push({ a: [o[0] + x1, y1, o[2] + z1], b: [o[0] + x2, y2, o[2] + z2], block })
	const half = 12 // 滑走路のある島の、横幅の半分
	const s = -south + 12, n = north - 30
	// 島と滑走路
	put(-half, half, bottom, top - 1, s, n, "Stone")
	put(-half, half, top, top, s, n, "Stone")
	put(-half, half, top + 1, top + clearHeight, s, n, "Air")
	put(-6, 6, top, top, s + 1, n - 1, "Smooth Stone")
	for (const x of [-7, 7]) {
		put(x, x, top, top, s + 1, n - 1, "Stone Bricks")
	}
	for (let z = s + 8; z + 4 < n - 6; z += 9) {
		put(0, 0, top, top, z, z + 4, "White Concrete")
	}
	for (const x of [-5, -3, 3, 5]) { // 両端の白いしま
		put(x, x, top, top, s + 2, s + 6, "White Concrete")
		put(x, x, top, top, n - 6, n - 2, "White Concrete")
	}
	// 海。島のまわりを囲む4つの範囲
	for (const r of [[half + 1, east, -south, north], [-west, -half - 1, -south, north], [-half, half, -south, s - 1], [-half, half, n + 1, north]]) {
		put(r[0], r[1], bottom, bottom, r[2], r[3], "Sand")
		put(r[0], r[1], bottom + 1, top - 1, r[2], r[3], "Water")
		put(r[0], r[1], top, top + clearHeight, r[2], r[3], "Air")
	}
	// 海のふち
	put(-west - 1, east + 1, bottom, top, -south - 1, -south - 1, "Stone")
	put(-west - 1, east + 1, bottom, top, north + 1, north + 1, "Stone")
	put(-west - 1, -west - 1, bottom, top, -south, north, "Stone")
	put(east + 1, east + 1, bottom, top, -south, north, "Stone")
	// 桟橋。島から東へのび、先が左右に広がる
	for (let x = half + 4; x <= half + 28; x += 6) {
		for (const z of [-2, 2]) {
			put(x, x, bottom + 1, top, z, z, "Maple Log")
		}
	}
	put(half + 1, half + 30, top, top, -2, 2, "Maple Wood Planks")
	put(half + 26, half + 30, top, top, -14, 14, "Maple Wood Planks")
	return jobs
}
const startBuild = (pid) => {
	const p = api.getPosition(pid)
	const o = [Math.floor(p[0]), Math.floor(p[1]) - 1, Math.floor(p[2])]
	for (let i = 0; i < 40 && !solidAt(o[0], o[1], o[2]); i++) { // 空中にいるときは、真下の地面に合わせる
		o[1]--
	}
	if (!solidAt(o[0], o[1], o[2])) {
		o[1] = Math.floor(p[1]) - 1
	}
	const dig = canDig(o, o[1] - CFG.base.seaDepth - 1)
	const top = dig ? o[1] : o[1] + CFG.base.seaDepth + 1
	const old = saveOptions(pid, OPTION_KEYS)
	builder = { pid, old, o, top, jobs: planBase(o, top), next: 0, pieces: [], max: 343, wait: 0, said: 0, fails: 0 }
	api.setClientOptions(pid, { invincible: true, gravityMultiplier: 0, fallDamage: false, minChunkAddDist: [4, 3] })
	api.setPosition(pid, p[0], top + 14, p[2])
	api.setVelocity(pid, 0, 0, 0)
	say(pid, "滑走路・桟橋・海を作っています。30秒ほど、そのままお待ちください", WARN)
}
const endBuild = (text, color, done) => {
	const { pid, old, o, top } = builder
	builder = null
	if (!api.playerIsInGame(pid)) {
		return
	}
	restoreOptions(pid, old)
	safe(() => api.preventFallDamageNextGrounding(pid))
	if (done) {
		api.setPosition(pid, o[0] + 0.5, top + 1.05, o[2] - CFG.base.south + 20.5)
		safe(() => api.setCameraDirection(pid, [0, 0, 1]))
	}
	say(pid, text, color)
}
const tickBuilder = () => {
	const b = builder
	if (!api.playerIsInGame(b.pid)) {
		builder = null
		return
	}
	let blocks = 0
	while (b.next < b.jobs.length && blocks < CFG.base.blocksPerTick) {
		if (blocks > 0 && api.isNearInterrupt()) {
			break
		}
		const job = b.jobs[b.next]
		if (b.pieces.length === 0) {
			b.pieces = splitRect(job.a, job.b, b.max)
		}
		const r = b.pieces[b.pieces.length - 1]
		if (!api.isBlockInLoadedChunk(r.a[0], r.a[1], r.a[2])) {
			waitForChunk(b, r)
			return
		}
		try {
			api.setBlockRect(r.a, r.b, job.block)
		} catch (error) { // 1回に置ける数の上限が変わったときは、小さく分けてやり直す
			logError(error)
			b.fails++
			b.max = Math.max(1, Math.floor(b.max * 0.7))
			b.pieces = []
			if (b.fails > 60) {
				endBuild("ブロックを置く命令が断られ続けたので、中止しました", BAD, false)
			}
			return
		}
		b.wait = 0
		blocks += (r.b[0] - r.a[0] + 1) * (r.b[1] - r.a[1] + 1) * (r.b[2] - r.a[2] + 1)
		b.pieces.pop()
		if (b.pieces.length === 0) {
			b.next++
		}
	}
	const percent = Math.floor((b.next / b.jobs.length) * 100)
	if (b.next >= b.jobs.length) {
		setSea(b.top - 1)
		endBuild("完成しました（海面の高さ " + CFG.seaLevel + "）。ここは滑走路で、右手（東）に桟橋があります。 !plane 1〜3 で戦闘機、海を向いて !ship 1〜4 で軍艦を出せます", GOOD, true)
	} else if (percent >= b.said + 25) {
		b.said = percent
		say(b.pid, "建築中 " + percent + "%")
	}
}
// まだ読み込まれていない所は、建てる人をその上空へ運んで待つ
const waitForChunk = (b, r) => {
	b.wait++
	if (b.wait % 10 === 1) {
		api.setPosition(b.pid, (r.a[0] + r.b[0]) / 2, b.top + 14, (r.a[2] + r.b[2]) / 2)
		api.setVelocity(b.pid, 0, 0, 0)
	}
	if (b.wait > 600) {
		endBuild("建てる場所を読み込めませんでした。もう一度 !setupbase を試してください", BAD, true)
	}
}
const setSea = (y) => {
	CFG.seaLevel = y
	seaByHand = true
	safe(() => api.setLobbyDbValue(DB_SEA, y))
}

// ============================================================================
// 16. コマンド
// ============================================================================
const isAdmin = (pid) => {
	const owner = api.ownerDbId
	return CFG.anyoneCanAdmin || !owner || safe(() => api.getPlayerDbId(pid), null) === owner || CFG.admins.includes(nameOf(pid))
}
const flatView = (pid) => {
	const d = api.getPlayerFacingInfo(pid).dir
	return norm([d[0], 0, d[2]], [0, 0, 1])
}
// 目の前の、平らで空いている場所
const findPlaneSpot = (pid, type) => {
	const p = api.getPosition(pid)
	const yaw = yawOf(flatView(pid))
	const turn = eulerToMat(0, yaw, 0)
	for (const dist of [7, 9, 12]) {
		for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) {
			const c = add(p, dirOf(yaw + off, 0), dist)
			const floors = [[0, 0], [3.6, 0.8], [-3.6, 0.8], [0, 2.9], [0, -2.9]].map((q) => {
				const at = add(c, matVec(turn, [q[0], 0, q[1]]))
				const under = surfaceUnder(at[0], p[1] + 3, at[2], 9)
				return under && !under.ship && canStand(at[0], under.y, at[2]) ? under.y : NaN
			})
			const high = Math.max(...floors)
			if (high - Math.min(...floors) <= 1.1) { // NaN があれば、ここは必ず false
				const pos = [c[0], high + type.parkedY, c[2]]
				if (![...vehicles].some((v) => surfaceDistance(pos, v) < 3.6)) {
					return { pos, yaw }
				}
			}
		}
	}
	return null
}
// 視線の先の水面を探し、海面の高さを合わせる。だれかが決めた後は変えない
const detectSea = (pid) => {
	const p = api.getPosition(pid)
	const dir = flatView(pid)
	for (let d = 2; d <= 62; d += 4) {
		if (matchSea(add(add(p, dir, d), [0, 4, 0]), 44, pid)) {
			return
		}
	}
}
const findShipSpot = (pid, type) => {
	const p = api.getPosition(pid)
	const yaw = yawOf(flatView(pid))
	const fits = (at, turn) => hullContacts({ type }, at, yaw + turn, 1) === 0
	let narrow = null
	for (let dist = type.beam + 5; dist < 90; dist += 3) {
		for (const off of [0, 0.3, -0.3, 0.6, -0.6]) {
			const at = add([p[0], waterline(), p[2]], dirOf(yaw + off, 0), dist)
			const side = fits(at, Math.PI / 2)
			const along = (side || !narrow) && fits(at, 0)
			if (side && along) { // 横向きに出すと乗りやすい。その場で向きを変えられる広さもある。艦首は、先が開けている方へ向ける
				const open = [Math.PI / 2, -Math.PI / 2].find((t) => fits(add(at, dirOf(yaw + t, 0), type.half * 2), t))
				return { pos: at, yaw: yaw + (open || Math.PI / 2) }
			}
			narrow = narrow || (side || along ? { pos: at, yaw: yaw + (side ? Math.PI / 2 : 0) } : null)
		}
	}
	return narrow
}
const spawnCheck = (pid, type, now) => {
	const isPlane = !!type.plane
	const max = isPlane ? CFG.maxPlanes : CFG.maxShips
	if (builder) {
		return "建築が終わるまで待ってください"
	}
	if (now - (lastSpawn.get(pid) || 0) < CFG.spawnCooldownMs) {
		return "少し待ってから、もう一度打ってください"
	}
	if (countOf(isPlane) >= max) {
		return (isPlane ? "戦闘機" : "軍艦") + "は同時に " + max + (isPlane ? " 機" : " 隻") + "までです。!clearvehicles で片付けられます"
	}
	if (nearMeshes(api.getPosition(pid)) + type.parts.length > CFG.maxNearbyMeshes) {
		return "近くの機体と軍艦が多く、これ以上は画面に映しきれません（1人に見えるメッシュは100個まで）。離れた所で出すか、!clearvehicles で片付けてください"
	}
	return ""
}
const pick = (list, word) => TYPES[list[Number(word) - 1]] || null
const spawn = (pid, type, now) => {
	const m = riders.get(pid)
	if (m) {
		say(pid, m.v.type.deckY && type.plane ? "空母からは !launch 1〜3 で発艦できます" : "先に !exit で降りてください", WARN)
		return
	}
	const why = spawnCheck(pid, type, now)
	if (why) {
		say(pid, why, WARN)
		return
	}
	if (type.ship && !seaByHand && countOf(false) === 0) {
		detectSea(pid)
	}
	const spot = type.plane ? findPlaneSpot(pid, type) : findShipSpot(pid, type)
	if (!spot) {
		say(pid, type.plane ? "目の前に、戦闘機を置ける平らな場所（幅9ブロックほど）がありません" : "視線の先に、軍艦が浮かべる海がありません。海の方を向くか、!setupbase で海を作るか、!sealevel <Y> で海面の高さを合わせてください（いま " + CFG.seaLevel + "）", WARN)
		return
	}
	const v = createVehicle(type.key, spot.pos, spot.yaw, pid, now)
	if (!v) {
		say(pid, "メッシュの数がいっぱいで出せません。!clearvehicles で片付けてください", WARN)
		return
	}
	lastSpawn.set(pid, now)
	saveIds()
	say(pid, type.name + "を出しました。近くで右クリックするか、!board で乗れます", GOOD)
}
// 建築した甲板の、at から yaw の向きへ走れる長さ。先が段差なら wall
const measureDeck = (at, yaw) => {
	const ahead = dirOf(yaw, 0)
	let y = at[1]
	for (let d = 1; d <= 150; d++) {
		const p = add(at, ahead, d)
		const under = surfaceUnder(p[0], y + 1.5, p[2], 3)
		if (!under || under.y < y - 1.1 || !solidAt(p[0], under.y - 0.5, p[2])) {
			return { length: d - 1, wall: false }
		}
		if (under.y > y + 0.6) {
			return { length: d - 1, wall: true }
		}
		y = under.y
	}
	return { length: 150, wall: false }
}
// 立っている甲板の場所と、向いている方向。東西南北に近ければ、ぴったり合わせる
const standingDeck = (pid) => {
	const p = api.getPosition(pid)
	const under = surfaceUnder(p[0], p[1] + 0.5, p[2], 3)
	if (!under || under.ship || !solidAt(p[0], under.y - 0.5, p[2])) {
		return null
	}
	const yaw = yawOf(flatView(pid))
	const square = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2)
	return { at: [p[0], under.y, p[2]], yaw: Math.abs(yaw - square) < 15 * DEG ? square : yaw }
}
const deckTrouble = (deck) => (deck.length >= CFG.launchMinDeck ? "" : deck.wall
	? "前方 " + deck.length + " ブロックの所に段差や壁があります。じゃまな物をどけるか、立つ場所を変えてください"
	: "前方の甲板が " + deck.length + " ブロックしかありません。" + CFG.launchMinDeck + " ブロック以上あけて、後ろの方に立ってください")
const setDeck = (pid, word) => {
	if (word === "off") {
		deckSpot = null
		safe(() => api.deleteLobbyDbValue(DB_DECK))
		say(pid, "発艦の場所を取り消しました。!launch は、立っている所から向いている方向へ発艦します", GOOD)
		return
	}
	const spot = riders.has(pid) ? null : standingDeck(pid)
	if (!spot) {
		say(pid, "降りて、甲板の後ろの方に立ち、艦首の方を向いて打ってください", WARN)
		return
	}
	const deck = measureDeck(spot.at, spot.yaw)
	const trouble = deckTrouble(deck)
	if (trouble) {
		say(pid, trouble, WARN)
		return
	}
	deckSpot = spot
	safe(() => api.setLobbyDbValue(DB_DECK, JSON.stringify(spot)))
	say(pid, "発艦の場所を決めました（前方の甲板 " + deck.length + " ブロック）。!launch 1〜3 で、ここから発艦します", GOOD)
}
// 空母の甲板から、戦闘機に乗り移って発艦する。3Dメッシュの空母に乗っていなければ、ブロックで建てた甲板を使う
const launchFromCarrier = (pid, type, now) => {
	const m = riders.get(pid)
	let host = m ? (m.v.type.deckY ? m.v : m.v.deck ? m.v.deck.ship : null) : null
	if (m && !host) {
		say(pid, "先に !exit で降りてください", WARN)
		return
	}
	if (!m) {
		host = [...vehicles].find((v) => v.type.deckY && surfaceDistance(api.getPosition(pid), v) <= CFG.boardRangeShip) || null
	}
	let spot = null
	let deck = null
	if (!host) {
		if (deckSpot && !api.isBlockInLoadedChunk(...deckSpot.at.map(Math.floor))) {
			say(pid, "発艦の場所が遠すぎます。空母に近づいてから打ってください", WARN)
			return
		}
		spot = deckSpot || standingDeck(pid)
		if (!spot) {
			say(pid, "空母の甲板の後ろの方に立ち、艦首の方を向いて打ってください", WARN)
			return
		}
		deck = measureDeck(spot.at, spot.yaw)
		const trouble = deckTrouble(deck)
		if (trouble) {
			say(pid, trouble, WARN)
			return
		}
	}
	const why = spawnCheck(pid, type, now)
	if (why) {
		say(pid, why, WARN)
		return
	}
	const pos = host ? add(host.drawn, matVec(host.flat, host.type.launchAt)) : spot.at.slice()
	pos[1] += type.parkedY
	if ([...vehicles].some((v) => v.type.plane && surfaceDistance(pos, v) < 4)) {
		say(pid, "甲板の発艦する場所に、ほかの機体がいます", WARN)
		return
	}
	const v = createVehicle(type.key, pos, host ? host.yaw : spot.yaw, pid, now)
	if (!v) {
		say(pid, "メッシュの数がいっぱいで出せません。!clearvehicles で片付けてください", WARN)
		return
	}
	lastSpawn.set(pid, now)
	saveIds()
	if (m) {
		releaseRider(m, "none")
	}
	v.home = host // 自分の空母は、ミサイルでねらわない
	boardVehicle(pid, v, now)
	if (!v.rider) {
		removeVehicle(v)
		return
	}
	v.run = { at: now + CFG.launchHoldMs, going: false, start: pos, yaw: v.yaw, accel: CFG.launchAccel, length: 0, wall: false }
	if (host) {
		v.deck = { ship: host, at: [0, 0, 0], yaw: 0 }
		pinToDeck(v)
		v.run.length = host.type.half - host.type.launchAt[2]
	} else {
		const goal = Math.max(type.cfg.takeoff + 4, type.cfg.cruise) // 端までに、この速さに届かせる
		Object.assign(v.run, { length: deck.length, wall: deck.wall, accel: clamp((goal * goal) / (1.1 * deck.length), CFG.launchAccel, 26) })
	}
	sound("carEngineStart", 0.8, 1.5, pos, 80)
	say(pid, "発艦します。エンジン全開のあと、自動で甲板を走って飛び出します（" + keyName("back") + " で中止）", GOOD)
}
// すべて消す
const clearAll = () => {
	for (const shot of [...shots]) {
		removeShot(shot)
	}
	flares.length = 0
	bursts.length = 0
	for (const v of [...vehicles]) {
		removeVehicle(v, "drop")
	}
	for (const id of [...liveIds]) { // 念のため、控えに残っているものも消す
		deleteEntity(id)
	}
	partOwner.clear()
	saveIds()
}
const HELP = [
	"!setupbase 滑走路・桟橋・海を作る   !sealevel <Y> 海面の高さ",
	"!plane <1|2|3> 1 軽戦闘機  2 重戦闘機  3 急降下爆撃機",
	"!ship <1|2|3|4> 1 駆逐艦  2 軽巡洋艦  3 戦艦  4 航空母艦",
	"!launch <1|2|3> 空母から発艦   !setdeck 建築した空母の発艦の場所を決める（甲板の後ろで艦首を向いて打つ）",
	"!board 乗る   !exit 降りる   !clearvehicles すべて消す",
]
const COMMANDS = {
	"!setupbase": (pid) => {
		if (riders.has(pid) || builder) {
			say(pid, builder ? "いま建築中です" : "先に !exit で降りてください", WARN)
			return
		}
		startBuild(pid)
	},
	"!sealevel": (pid, now, word) => {
		const y = Number(word)
		if (word === "" || !Number.isInteger(y) || Math.abs(y) > 1000) {
			say(pid, "いまの海面の高さは " + CFG.seaLevel + " です。変えるには !sealevel <Y>（いちばん上の水ブロックの Y、整数）", WARN)
			return
		}
		setSea(y)
		say(pid, "海面の高さを " + y + " にしました", GOOD)
	},
	"!plane": (pid, now, word) => {
		const type = pick(PLANE_LIST, word)
		if (!type) {
			say(pid, HELP[1], WARN)
			return
		}
		spawn(pid, type, now)
	},
	"!ship": (pid, now, word) => {
		const type = pick(SHIP_LIST, word)
		if (!type) {
			say(pid, HELP[2], WARN)
			return
		}
		spawn(pid, type, now)
	},
	"!board": (pid, now) => {
		if (riders.has(pid)) {
			say(pid, "もう乗っています。!exit で降りられます", WARN)
			return
		}
		const v = findNear(pid)
		if (!v) {
			say(pid, "近くに、空いている機体や軍艦がありません", WARN)
			return
		}
		boardVehicle(pid, v, now)
	},
	"!exit": (pid) => {
		const m = riders.get(pid)
		if (!m) {
			say(pid, "何にも乗っていません", WARN)
			return
		}
		exitVehicle(pid, m.v)
	},
	"!launch": (pid, now, word) => {
		const type = pick(PLANE_LIST, word)
		if (!type) {
			say(pid, "!launch <1|2|3> 1 軽戦闘機  2 重戦闘機  3 急降下爆撃機", WARN)
			return
		}
		launchFromCarrier(pid, type, now)
	},
	"!setdeck": (pid, now, word) => setDeck(pid, word),
	"!clearvehicles": (pid) => {
		const count = vehicles.size
		clearAll()
		say(pid, "機体・軍艦 " + count + " と、飛んでいる弾をすべて消しました", GOOD)
	},
	"!ww2": (pid) => HELP.forEach((line) => say(pid, line)),
}
const ADMIN_ONLY = ["!setupbase", "!sealevel", "!setdeck", "!clearvehicles"]

// ============================================================================
// 17. 毎tick の処理
// ============================================================================
const boot = () => {
	booted = true
	clearLeftovers()
	const sea = safe(() => api.getLobbyDbValue(DB_SEA), null)
	if (typeof sea === "number") {
		CFG.seaLevel = sea
		seaByHand = true
	}
	deckSpot = safe(() => JSON.parse(api.getLobbyDbValue(DB_DECK)), null)
	for (const pid of api.getPlayerIds()) {
		restoreLeftRider(pid)
	}
}
const tickVehicle = (v, now, dt) => {
	const m = v.rider
	if (m && (!api.playerIsInGame(m.pid) || !api.isAlive(m.pid))) {
		releaseRider(m, "none")
		refreshInteraction(v)
	}
	if (v.type.ship) {
		tickShip(v, now, dt)
	} else if (v.rider) {
		tickPlane(v, now, dt)
	} else {
		tickEmptyPlane(v, now, dt)
	}
	if (!vehicles.has(v)) {
		return
	}
	tickAmmo(v, now)
	if (v.rider) {
		tickWarning(v, v.rider, now)
		tickWeapons(v, v.rider, now)
		if ((tickCount + v.n) % 5 === 0) {
			updateHud(v, v.rider, now)
		}
		if (v.type.plane && v.state === "air" && (tickCount + v.n) % 4 === 0) {
			drawBombRing(v)
		}
	} else if (CFG.idleRemoveSec > 0 && now - v.idleSince > CFG.idleRemoveSec * 1000) {
		removeVehicle(v)
	}
}
const mainTick = (ms) => {
	const now = api.now()
	const dt = clamp((ms || 50) / 1000, 0.01, 0.2)
	tickCount++
	if (builder) {
		tickBuilder()
	}
	// 軍艦を先に動かし、甲板の戦闘機が同じ tick の位置に付いていけるようにする
	for (const v of [...vehicles].sort((a, b) => (b.type.ship ? 1 : 0) - (a.type.ship ? 1 : 0))) {
		try {
			if (vehicles.has(v)) {
				tickVehicle(v, now, dt)
				v.errors = 0
			}
		} catch (error) {
			logError(error)
			if (++v.errors >= 20) { // 失敗が続くものは、乗っている人を降ろして片付ける
				removeVehicle(v, "drop")
			}
		}
	}
	for (const shot of [...shots]) {
		try {
			if (shots.has(shot)) {
				tickShot(shot, now, dt)
			}
		} catch (error) {
			logError(error)
			removeShot(shot)
		}
	}
	tickFlares(now, dt)
	for (let i = bursts.length - 1; i >= 0; i--) {
		if (now >= bursts[i].at) {
			explosion(bursts[i].pos, bursts[i].size)
			bursts.splice(i, 1)
		}
	}
	if (idsDirty && tickCount % 10 === 0) {
		saveIds()
	}
}

// ============================================================================
// 18. 入力とイベント（すべて try / catch で守る）
// ============================================================================
const guard = (fn) => (...args) => {
	try {
		if (!booted) { // 前回の残りを、何かを出す前に必ず片付ける
			boot()
		}
		return fn(...args)
	} catch (error) {
		logError(error)
		return undefined
	} finally {
		if (idsAdded) {
			saveIds()
		}
	}
}

tick = guard(mainTick)

onPlayerChat = guard((playerId, message) => {
	const words = String(message).trim().toLowerCase().split(/\s+/)
	const name = words[0]
	if (!Object.prototype.hasOwnProperty.call(COMMANDS, name)) {
		return undefined
	}
	if (ADMIN_ONLY.includes(name) && !isAdmin(playerId)) {
		say(playerId, name + " は、ワールドの持ち主だけが使えます", WARN)
	} else {
		safe(() => COMMANDS[name](playerId, api.now(), words[1] || ""))
	}
	return false // コマンドはチャットに流さない
})

// 右クリック。押している間は 50〜150ms ごとに届く
onPlayerAltAction = guard((playerId, x, y, z, block, targetId) => {
	const now = api.now()
	const last = lastAlt.get(playerId) || 0
	lastAlt.set(playerId, now)
	const m = riders.get(playerId)
	if (m) {
		if (!m.mobile) {
			m.altUntil = Math.max(m.altUntil, now + (m.v.type.plane || m.v.type.cfg.torpedo ? 90 : 260))
		}
		return
	}
	if (now - last < 260) { // 押しっぱなしの続き
		return
	}
	const v = findPointed(playerId, targetId)
	if (v) {
		boardVehicle(playerId, v, now)
	}
})
// 左クリック。押してから離すまで撃ち続ける
onPlayerClick = guard((playerId, wasAltClick) => {
	const m = riders.get(playerId)
	if (m && !wasAltClick && !m.mobile) {
		const now = api.now()
		m.leftUntil = now + 15000
		m.leftOnce = now + (m.v.type.plane ? 200 : 1500) // すぐ離しても1発は出るように、少しの間おぼえておく
	}
})
onPlayerClickUp = guard((playerId, wasAltClick) => {
	const m = riders.get(playerId)
	if (m && !m.mobile) {
		if (wasAltClick) {
			m.altUntil = Math.min(m.altUntil, api.now() + 60)
		} else {
			m.leftUntil = 0
		}
	}
})
onPlayerPressedButton = guard((playerId, buttonId) => {
	const m = riders.get(playerId)
	const name = String(buttonId).replace(/^ww2_/, "")
	if (!m || name === buttonId) {
		return
	}
	const now = api.now()
	m.keys.add(name)
	if (name === "forward") {
		m.holdCourse = false // 軍艦は、また視線の方へ曲がる
	}
	if (name === "flare" && m.v.type.plane) {
		useFlare(m.v, m, now)
	} else if (name === "first") {
		m.leftUntil = Infinity
		m.leftOnce = now + (m.v.type.plane ? 200 : 1500)
	} else if (name === "second") {
		m.altUntil = Infinity
	} else if (name === "exit") {
		if (m.v.type.plane && m.v.state === "air" && m.v.gap > 3 && now - m.exitAskedAt > 2500) {
			m.exitAskedAt = now
			say(playerId, "空中です。もう一度 " + keyName("exit") + " を押すと飛び降ります（落下ダメージなし）", WARN)
			return
		}
		exitVehicle(playerId, m.v)
	}
})
onPlayerReleasedButton = guard((playerId, buttonId) => {
	const m = riders.get(playerId)
	if (!m) {
		return
	}
	const name = String(buttonId).replace(/^ww2_/, "")
	m.keys.delete(name)
	if (name === "first") {
		m.leftUntil = 0
	} else if (name === "second") {
		m.altUntil = 0
	}
})

onPlayerJoin = guard((playerId) => {
	restoreLeftRider(playerId)
	say(playerId, "WW2 の戦闘機と軍艦で遊べます。コマンドの一覧は !ww2")
})
onPlayerLeave = guard((playerId) => {
	const m = riders.get(playerId)
	if (m) {
		const old = JSON.stringify(m.old)
		releaseRider(m, "none")
		refreshInteraction(m.v)
		safe(() => api.setPlayerDbValue(playerId, DB_RIDER, old)) // 設定が戻りきらなくても、次の参加で戻せるようにする
	}
	if (builder && builder.pid === playerId) {
		builder = null
	}
	lastAlt.delete(playerId)
	lastSpawn.delete(playerId)
})
onClose = guard(() => {
	clearAll()
	if (builder) {
		endBuild("建築を中止しました", WARN, false)
	}
})

// 倒れる人は、先に機体・軍艦から外して設定を戻す
onAttemptKillPlayer = guard((killedPlayer) => {
	const m = riders.get(killedPlayer)
	if (m) {
		releaseRider(m, "none")
	}
})
// 乗っている人への攻撃は、機体・軍艦のHPが受ける
const absorb = (riderId, damage, by, info) => {
	const m = riders.get(riderId)
	if (!m) {
		return undefined
	}
	if (by !== riderId && !(info && info.cause === "Fall")) {
		safe(() => hurtVehicle(m.v, damage * CFG.riderDamageMult, by, api.now()))
	}
	return "preventDamage"
}
onPlayerDamagingOtherPlayer = guard((attacker, damaged, damage, withItem, bodyPart, damagerDbId, info) => absorb(damaged, damage, attacker, info))
onMobDamagingPlayer = guard((mobId, damaged, damage, withItem, info) => absorb(damaged, damage, null, info))
// ふつうの武器や素手で、機体・軍艦を攻撃したとき
onPlayerDamagingMeshEntity = guard((playerId, damagedId, damage) => {
	const v = partOwner.get(damagedId)
	if (v && !(v.rider && v.rider.pid === playerId) && hurtVehicle(v, damage, playerId, api.now())) {
		hitMark(playerId, false)
	}
})
// ほかの原因でメッシュが消えたとき、控えからも外す
onEntityDeleted = guard((entityId) => {
	const v = partOwner.get(entityId)
	if (v) {
		partOwner.delete(entityId)
		v.parts = v.parts.map((id) => (id === entityId ? null : id))
	}
	if (liveIds.delete(entityId)) {
		idsDirty = true
	}
})
})()
