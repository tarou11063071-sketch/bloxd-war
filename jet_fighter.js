// ============================================================================
// Bloxd.io World Code : 戦闘機システム
//
// 使い方 : World Code（F8）の「一番下」に、このファイルをまるごと貼り付ける。
//          既存の tick / onPlayerChat などがあっても上書きせず、先に既存側を
//          呼んでから戦闘機側の処理を行う。
// 召喚   : チャットで !jet    脱出 : !eject またはスロット4
// 連携   : MODERN WARFARE（modern_warfare.js）の下に貼ると、味方撃ち無効・出撃枠・
//          試合情報の表示が自動で有効になる。単体でもそのまま動く
// ============================================================================
;(() => {
// ============================================================================
// 1. 設定
// ============================================================================
const CFG = {
	// --- 飛行（速度の単位はブロック毎秒） ---
	hoverSpeed: 4,
	cruiseSpeed: 20,
	afterburnerSpeed: 36,
	turnRate: 0.55, // 1tickで視線方向へ寄せる割合。1 で視線にぴったり合わせる
	accel: 0.14, // 1tickで目標速度へ寄せる割合
	brake: 0.22, // しゃがみキーで減速するときの割合
	maxAltitude: 220, // これより上には上昇できない

	// --- 機体 ---
	jetHp: 200,
	jetScale: 1.4, // 機体の大きさ。操縦席に体が収まるよう 1.3 以上を推奨
	incomingDamageMult: 1, // パイロットが受けるはずだったダメージを機体HPへ移すときの倍率
	crashDamagePerSpeed: 2.5, // 地形衝突ダメージ = 衝突時の速度 x この値
	pilotDamageOnDestroy: 30, // 撃墜されたパイロットへのダメージ（0で無効）

	// --- 機銃 ---
	gunDamage: 6,
	gunIntervalMs: 100,
	gunRange: 120,
	gunHitRadius: 1.2, // 当たり判定の甘さ（ブロック）
	gunSpread: 0.008,

	// --- ミサイル ---
	missileDamage: 70, // 爆心のダメージ。端に向かって減衰する
	missileRadius: 6,
	missileKnockback: 14,
	missileSpeed: 55,
	missileLifeMs: 4000,
	missileCooldownMs: 5000,
	missileBreakBlocks: false, // true で着弾点のブロックを破壊する
	missileBreakRadius: 3,
	protectedWords: ["Bedrock", "Chest", "Board", "Code", "Unloaded"], // 名前にこれを含むブロックは、ミサイルでも爆弾でも壊さない

	// --- 爆弾 ---
	bombDamage: 90,
	bombRadius: 8,
	bombKnockback: 16,
	bombGravity: 24, // 落ちる速さ（ブロック毎秒毎秒）
	bombLoad: 8, // 積める数。F-22 が胴体内に積む小型爆弾（GBU-39）と同じ8発
	bombRearmMs: 1000, // 地面の近くで停止している間、この間隔で1発ずつ補給する
	bombCooldownMs: 400, // 長押しでこの間隔ごとに連続投下
	bombBreakBlocks: false, // true で着弾点のブロックを破壊する
	bombBreakRadius: 4,
	bombSight: true, // 爆弾を選んでいる間、着弾予想地点に赤い印を出す

	// --- フレア ---
	flareDurationMs: 2000,
	flareCooldownMs: 10000,
	flareDamageMult: 0.25, // フレア中に受けるダメージの倍率

	// --- 脱出 ---
	ejectUpSpeed: 14,
	gliderItem: "Iron Hang Glider", // 脱出後に持たせるグライダー（Wood / Iron / Gold / Diamond）
	gliderMaxMs: 300000, // 着地しなくてもグライダーを片付けるまでの時間

	// --- 運用 ---
	maxJets: 10, // 同時に存在できる機体数（1機につきメッシュ10個 + エンジン音1個）
	maxProjectiles: 20, // 同時に飛べるミサイルと爆弾の合計
	boardRange: 6,
	parkedDespawnMs: 120000, // 誰も乗っていない機体が自動で消えるまでの時間
	keepJetWhenLanded: false, // true で、着陸して降りたときに機体を残す
	summonCooldownMs: 2000,
	ignorePvpSetting: true, // false で、canAttack が許可された相手にだけダメージを与える

	// --- 見た目・カメラ ---
	// 視点。7キーを押すたびに上から順に切り替わる（増減・並べ替えも可。先頭が最初の視点）
	// zoom はカメラを後ろへ離す距離で、0 は一人称。lift は自機が照準に重ならないようカメラを上げる量
	views: [
		{ name: "標準", zoom: 18, lift: 4 },
		{ name: "遠め", zoom: 28, lift: 6.5 },
		{ name: "コックピット", zoom: 0, lift: 0 }, // 自分の機体は自分にだけ見えなくなる
	],
	hidePilot: true, // 飛行中、ほかの人の画面でだけ操縦者の体を隠す（通信の遅れで機体の外に見えるため）
	leadMs: 0, // 自機を先読みして描く時間。0 なら離陸時に通信の遅れを測って自動で決める
	renderDelayMs: 80, // 自動のときに上乗せする、画面に表示されるまでの遅れ。速く飛ぶと体が座席より前に出るなら増やし、後ろに出るなら減らす
	hideDist: 200,

	// --- 操縦アイテム（スロット0から6） ---
	tools: [
		{ item: "Motor", name: "スロットル切替", desc: "HOVER / CRUISE / AFTERBURNER。ジャンプキーでも切替" },
		{ item: "Ammo", name: "バルカン機銃", desc: "右クリック長押しで連射" },
		{ item: "Siege Core", name: "空対地ミサイル", desc: "ブロックや敵に当たると爆発" },
		{ item: "Radiant Spark", name: "フレア", desc: "少しの間ダメージを軽減" },
		{ item: "Cotton", name: "緊急脱出", desc: "機体から脱出し、グライダーで降りる" },
		{ item: "Bouncy Bomb", name: "爆弾", desc: "進む勢いのまま落ちる。長押しで連続投下" },
		{ item: "Focus Lens", name: "視点切替", desc: "選ぶだけで視点が切り替わり、元の武器に戻る" },
	],
}

const MODES = [
	{ name: "HOVER", speed: CFG.hoverSpeed, color: "#8fe388", engineVol: 0.25, engineRate: 0.7 },
	{ name: "CRUISE", speed: CFG.cruiseSpeed, color: "#8fd3ff", engineVol: 0.45, engineRate: 1 },
	{ name: "AFTERBURNER", speed: CFG.afterburnerSpeed, color: "#ff9a4d", engineVol: 0.8, engineRate: 1.5 },
]

const WEAPONS = {
	missile: {
		size: [0.22, 0.22, 2], color: [225, 228, 234], lifeMs: CFG.missileLifeMs, blast: 1.3,
		damage: CFG.missileDamage, radius: CFG.missileRadius, knockback: CFG.missileKnockback,
		breakBlocks: CFG.missileBreakBlocks, breakRadius: CFG.missileBreakRadius,
	},
	bomb: {
		size: [0.42, 0.42, 1.3], color: [70, 84, 62], lifeMs: 10000, blast: 1.8,
		damage: CFG.bombDamage, radius: CFG.bombRadius, knockback: CFG.bombKnockback,
		breakBlocks: CFG.bombBreakBlocks, breakRadius: CFG.bombBreakRadius,
	},
}

// 機体の部品（双発ステルス機。YF-23 と同じ菱形翼 + V字尾翼の構成）。
// ローカル座標は +x が右、+y が上、+z が機首。rot は [ピッチ, ヨー, ロール]。
// spin は rot より先にかける回転で、尾翼を板の面の中で45度回して菱形にするのに使う。
// 少ないメッシュで形を出す工夫:
//   胴体   角を上に向けた2本の角材をハの字に開き、細い首と左右のエンジンを作る
//   操縦席 太い角材1本に腰から下を沈め、背もたれと、透ける風防を重ねる
//   主翼   正方形の薄い板1枚を45度回し、左右の後退翼と、ノズルの間の尾部まで兼ねる
//   尾翼   斜めに寝かせた2枚で、水平尾翼と垂直尾翼を兼ねる
const DEG = Math.PI / 180
const GRAY_DARK = [104, 113, 124]
const GRAY_LIGHT = [128, 137, 148]
const SEAT = [0, 0.36, 1.2] // 座席。ここに操縦者の首が来る
const PARTS = [
	{ key: "bodyR", size: [0.42, 0.42, 6.9], pos: [0.35, 0, -0.25], rot: [1.5 * DEG, -6.2 * DEG, 45 * DEG], color: GRAY_DARK },
	{ key: "bodyL", size: [0.42, 0.42, 6.9], pos: [-0.35, 0, -0.25], rot: [1.5 * DEG, 6.2 * DEG, 45 * DEG], color: GRAY_DARK },
	{ key: "cockpit", size: [0.64, 0.64, 2.9], pos: [0, -0.08, 1.4], rot: [3 * DEG, 0, 45 * DEG], color: GRAY_DARK },
	{ key: "nose", size: [0.36, 0.36, 2.3], pos: [0, -0.14, 3.5], rot: [4 * DEG, 0, 45 * DEG], color: GRAY_DARK },
	{ key: "seat", size: [0.56, 0.7, 0.13], pos: [0, 0.2, 0.92], rot: [-8 * DEG, 0, 0], color: [66, 62, 58] },
	{ key: "canopy", size: [0.86, 0.86, 2], pos: [0, 0.2, 1.45], rot: [7 * DEG, 0, 45 * DEG], color: [120, 190, 220], opacity: 0.4, flyingOpacity: 0.9 },
	{ key: "wing", size: [4.2, 0.14, 4.2], pos: [0, 0.12, -1.2], rot: [0, 45 * DEG, 0], color: GRAY_LIGHT },
	{ key: "finR", size: [0.09, 1.75, 1.75], pos: [1.5, 0.75, -2.7], rot: [0, 0, -48 * DEG], spin: [45 * DEG, 0, 0], color: GRAY_DARK },
	{ key: "finL", size: [0.09, 1.75, 1.75], pos: [-1.5, 0.75, -2.7], rot: [0, 0, 48 * DEG], spin: [45 * DEG, 0, 0], color: GRAY_DARK },
	{ key: "nozzle", size: [1.5, 0.3, 0.4], pos: [0, 0, -3.5], color: [32, 33, 38] },
]
const EXHAUSTS = [[0.62, 0, -3.8], [-0.62, 0, -3.8]] // 左右の噴射口
const WINGTIPS = [[2.95, 0.12, -1.25], [-2.95, 0.12, -1.25]]
const NOZZLE_GLOW = [null, [64, 30, 18], [255, 84, 16]] // MODES と同じ並び

const EYE_HEIGHT = 1.5
const NECK_HEIGHT = 1.57 // プレイヤーの足元から首までの高さ（ゲーム画面の写真から計測）
const PARKED_CENTER_Y = 0.6 * CFG.jetScale // 駐機中の、地面から機体中心までの高さ
const HIT_HALF = [2.9, 0.9, 4.4].map((v) => v * CFG.jetScale) // 機体の当たり判定（中心からの半分の長さ）
// ゲーム側の回転は、縦とロールの向きがこのコードの計算と逆（ゲーム画面の写真と照合して確認済み）
const ROT_SIGN = [-1, 1, -1]
const MAX_ROLL = 1 // 旋回で機体を傾ける最大の角度（ラジアン）。大きいほど操縦者の体が座席からはみ出す
const TAKEOFF_SPEED = 5 // 離陸直後に最低限上昇する速さ
const HOLD_GAP_MS = 260 // この間隔以内の右クリックは「押しっぱなし」とみなす
const TOOL_COUNT = CFG.tools.length
const VIEW_SLOT = 6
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
]
// 有効だと操縦を邪魔するので、操縦中だけ切るオプション（ジャンプ2回でゲーム側の飛行に切り替わるのを防ぐ）
const OFF_KEYS = ["creative", "canFly"]
const GLIDER_KEYS = ["fallDamage", "inventoryItemsMoveable"] // グライダーで降りている間も維持する

// ============================================================================
// 2. 状態
// ============================================================================
const jets = new Set()
const pilotJet = new Map() // プレイヤーID -> 操縦中の機体
const partJet = new Map() // メッシュID -> 機体
const projectiles = new Set() // 飛んでいるミサイルと爆弾
const gliders = new Map() // プレイヤーID -> { startedAt, until, opts, slots }
const altInput = new Map() // プレイヤーID -> { at, slot }
const lastSummonAt = new Map()
const lastView = new Map() // プレイヤーID -> 最後に選んだ視点。次に乗ったときも使う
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

const PART_MATS = PARTS.map((p) => {
	const m = p.rot ? eulerToMat(...p.rot) : null
	return m && p.spin ? matMul(m, eulerToMat(...p.spin)) : m
})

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

// 機体の傾きに合わせた箱との交差判定
const hitJet = (from, dir, maxDist, jet, grow) => {
	const o = matTVec(jet.mat, sub(from, jet.center))
	const d = matTVec(jet.mat, dir)
	let near = 0
	let far = maxDist
	for (let i = 0; i < 3; i++) {
		const half = HIT_HALF[i] + grow
		if (Math.abs(d[i]) < 1e-9) {
			if (Math.abs(o[i]) > half) {
				return -1
			}
			continue
		}
		const a = (-half - o[i]) / d[i]
		const b = (half - o[i]) / d[i]
		near = Math.max(near, Math.min(a, b))
		far = Math.min(far, Math.max(a, b))
		if (near > far) {
			return -1
		}
	}
	return near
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
const placeBox = (id, pos, height, rot) => {
	api.setPosition(id, pos[0], pos[1] - height / 2, pos[2])
	api.setEntityRotation(id, rot[0] * ROT_SIGN[0], rot[1] * ROT_SIGN[1], rot[2] * ROT_SIGN[2])
}
const deleteEntity = (id, isAudio) => {
	if (id === null) {
		return
	}
	partJet.delete(id)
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
const say = (pid, text, color) => safe(() => api.sendMessage(pid, text, { color: color || "#9fd8ff" }))

const partOpts = (part, glow) => ({
	width: part.size[0] * CFG.jetScale,
	height: part.size[1] * CFG.jetScale,
	depth: part.size[2] * CFG.jetScale,
	hideDist: CFG.hideDist,
	...(glow ? { diffuseColor: glow, emissiveColor: glow } : shade(part.color)),
})

// 風防の濃さ。飛行中は、ほかの人から見ると操縦者の体が遅れて機体の外に見えてしまうので体を隠し、
// 空の座席が目立たないよう風防も濃くする。操縦者本人には showPartToPilot で透けたまま見せる
const tintPart = (jet, index) => {
	const { opacity, flyingOpacity } = PARTS[index]
	if (opacity) {
		safe(() => api.setPlayerOpacity(jet.parts[index].id, jet.pilot ? flyingOpacity : opacity))
	}
}
const createPart = (jet, index) => {
	const part = PARTS[index]
	const id = createBox(partOpts(part, null))
	if (id === null) {
		return false
	}
	jet.parts[index] = { id, rot: [0, 0, 0] }
	partJet.set(id, jet)
	tintPart(jet, index)
	setPartInteraction(jet, id)
	if (jet.pilot && (isCockpit(jet) || part.opacity)) {
		showPartToPilot(jet, index, !isCockpit(jet))
	}
	return true
}
// 一人称では自分の機体が画面をふさぐので、本人にだけ見えなくする
const isCockpit = (jet) => CFG.views[jet.view].zoom <= 0
const showPartToPilot = (jet, index, visible) => {
	const p = jet.parts[index]
	if (p) {
		safe(() => api.setPlayerOpacityForOnePlayer(jet.pilot, p.id, visible ? PARTS[index].opacity || 1 : 0))
	}
}
const showJetToPilot = (jet, visible) => PARTS.forEach((_, index) => showPartToPilot(jet, index, visible))
// 駐機中は右クリックで乗れる。操縦中は敵から撃てるが、自分の照準は自機に吸われない
const setPartInteraction = (jet, id) => {
	safe(() => {
		const parked = jet.state === "parked"
		api.setTargetedPlayerSettingForEveryone(id, "canAttack", jet.state !== "wreck", true)
		api.setTargetedPlayerSettingForEveryone(id, "interactable", parked, true)
		if (parked) {
			api.setTargetedPlayerSettingForEveryone(id, "interactionPrompt", "戦闘機に乗る", true)
		}
		if (jet.pilot) {
			api.setOtherEntitySettings(jet.pilot, id, { canAttack: false, interactable: false })
		}
	})
}
const refreshInteraction = (jet) => {
	PARTS.forEach((_, index) => jet.parts[index] && tintPart(jet, index))
	for (const p of jet.parts) {
		if (p) {
			setPartInteraction(jet, p.id)
		}
	}
}

// 操縦者の首が座席に来るように、機体の中心を決める。機体は操縦者の首を軸に傾く
const seatPilot = (jet) => {
	jet.center = add(jet.neck, matVec(jet.mat, SEAT), -CFG.jetScale)
}

const placeJet = (jet) => {
	const origin = jet.state === "flying" ? add(jet.center, jet.lead, 1) : jet.center
	for (let i = 0; i < PARTS.length; i++) {
		const p = jet.parts[i]
		if (!p) {
			continue
		}
		const offset = matVec(jet.mat, PARTS[i].pos)
		const pos = add(origin, offset, CFG.jetScale)
		const euler = matToEuler(PART_MATS[i] ? matMul(jet.mat, PART_MATS[i]) : jet.mat)
		for (let k = 0; k < 3; k++) {
			p.rot[k] = nearAngle(euler[k], p.rot[k])
		}
		placeBox(p.id, pos, PARTS[i].size[1] * CFG.jetScale, p.rot)
	}
	if (jet.audio !== null) {
		api.setPosition(jet.audio, origin[0], origin[1], origin[2])
	}
	jet.drawn = origin
}

const removeJet = (jet) => {
	if (jets.delete(jet) && jet.state !== "wreck") {
		askWar("onWarJetLost", jet.owner, false)
	}
	jet.state = "removed"
	for (let i = 0; i < jet.parts.length; i++) {
		if (jet.parts[i]) {
			deleteEntity(jet.parts[i].id, false)
			jet.parts[i] = null
		}
	}
	deleteEntity(jet.audio, true)
	jet.audio = null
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

// pad を渡すと、本人の前ではなく滑走路など決まった場所 { pos, dir } に出す
const summonJet = (pid, now, pad) => {
	if (pilotJet.has(pid)) {
		say(pid, "すでに搭乗中です。降りるには !eject")
		return
	}
	if (!api.isAlive(pid)) {
		return
	}
	const pos = api.getPosition(pid)
	for (const jet of jets) {
		if (jet.owner === pid && jet.state === "parked") {
			if (len(sub(jet.center, pos)) <= CFG.boardRange + HIT_HALF[2]) {
				boardJet(pid, jet, now)
				return
			}
			removeJet(jet)
		}
	}
	if (now - (lastSummonAt.get(pid) || 0) < CFG.summonCooldownMs) {
		say(pid, "少し待ってから召喚してください", "#ffcf6b")
		return
	}
	if (jets.size >= CFG.maxJets) {
		say(pid, "ワールド内の戦闘機が上限に達しています", "#ff8f8f")
		return
	}
	if (askWar("canSpawnWarJet", pid) === false) {
		say(pid, askWar("getWarJetRefusal", pid) || "今は戦闘機を出撃できません", "#ffcf6b")
		return
	}
	const dir = (pad && pad.dir) || api.getPlayerFacingInfo(pid).dir
	const flat = norm([dir[0], 0, dir[2]], [0, 0, 1])
	const spot = pad ? pad.pos : add(pos, flat, 5.5 * CFG.jetScale)
	const yaw = Math.atan2(flat[0], flat[2])
	const jet = {
		owner: pid,
		pilot: null,
		state: "parked",
		hp: CFG.jetHp,
		bombs: CFG.bombLoad,
		center: [spot[0], findGroundY(spot[0], pad ? spot[1] : pos[1], spot[2]) + PARKED_CENTER_Y, spot[2]],
		vel: [0, 0, 0],
		forward: flat,
		yaw,
		roll: 0,
		mat: eulerToMat(0, yaw, 0),
		parts: new Array(PARTS.length).fill(null),
		audio: null,
		parkedUntil: now + CFG.parkedDespawnMs,
		rebuildAt: 0,
		errors: 0,
	}
	for (let i = 0; i < PARTS.length; i++) {
		if (!createPart(jet, i)) {
			removeJet(jet)
			say(pid, "メッシュの上限に達しているため召喚できません", "#ff8f8f")
			return
		}
	}
	jets.add(jet)
	placeJet(jet)
	askWar("onWarJetSpawned", pid)
	lastSummonAt.set(pid, now)
	sound("carEngineStart", 0.6, 0.8, jet.center, 40)
	say(pid, "戦闘機を召喚しました。機体を右クリック、または近くでもう一度 !jet で搭乗")
}

// ============================================================================
// 7. 搭乗と降機
// ============================================================================
const boardJet = (pid, jet, now) => {
	if (jet.state !== "parked" || pilotJet.has(pid) || !api.isAlive(pid)) {
		return
	}
	endGlide(pid)

	const backup = { slots: [], opts: {} }
	for (let i = 0; i < TOOL_COUNT; i++) {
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

	Object.assign(jet, {
		pilot: pid,
		state: "flying",
		backup,
		mode: 1,
		speed: 0,
		roll: 0,
		lead: [0, 0, 0],
		delayMs: CFG.leadMs ? Math.max(0, CFG.leadMs - CFG.renderDelayMs) : 150,
		order: [0, 0, 0],
		orders: [],
		flow: 1,
		lift: { y: 0, sent: 0, total: 0, count: 0 },
		braking: false,
		boostAt: 0,
		view: 0,
		viewAt: 0,
		weaponSlot: 1,
		liftOffAt: now + 300, // 座席への移動が相手に届くのを待ってから浮く
		takeoffUntil: now + 1300,
		graceUntil: now + 2000,
		invulnUntil: 0,
		blockedTicks: 0,
		gunUntil: 0,
		nextShotAt: 0,
		missileReadyAt: 0,
		bombReadyAt: 0,
		rearmAt: 0,
		flareReadyAt: 0,
		flareUntil: 0,
		barrel: 1,
		hudText: "",
	})
	pilotJet.set(pid, jet)
	refreshInteraction(jet)

	const seat = add(jet.center, matVec(jet.mat, SEAT), CFG.jetScale)
	const floor = jet.center[1] - PARKED_CENTER_Y
	seat[1] = Math.max(seat[1] - NECK_HEIGHT, floor + 0.1) // 足が地面に埋まらない高さ
	api.setPosition(pid, seat[0], seat[1], seat[2])
	jet.neck = add(seat, [0, NECK_HEIGHT, 0], 1)
	jet.lastSeen = jet.neck
	seatPilot(jet)
	// 乗る直前は機体を見下ろしているので、そのまま地面へ突っ込まないよう機首の少し上を向かせる
	safe(() => api.setCameraDirection(pid, norm([jet.forward[0], 0.12, jet.forward[2]], jet.forward)))

	api.setClientOptions(pid, {
		gravityMultiplier: 0,
		fallDamage: false,
		airFrictionScale: 0,
		airAccScale: 0,
		inventoryItemsMoveable: false,
		maxPlayerZoom: Math.max(15, ...CFG.views.map((view) => view.zoom)),
		airJumpCount: 1000, // 空中でもジャンプキーを受け取るため
		jumpAmount: 1,
		...Object.fromEntries(turnOff.map((key) => [key, false])),
	})
	CFG.tools.forEach((tool, i) =>
		api.setItemSlot(pid, i, tool.item, 1, {
			customDisplayName: tool.name,
			customDescription: tool.desc,
			customAttributes: { jetTool: i + 1 },
		}),
	)
	api.setSelectedInventorySlotI(pid, 1)
	altInput.set(pid, { at: now, slot: 1 })
	safe(() => api.setPlayerPose(pid, "sitting"))
	setView(jet, lastView.get(pid) || 0)
	if (!isCockpit(jet)) {
		showJetToPilot(jet, true)
	}
	if (CFG.hidePilot) {
		safe(() => api.setTargetedPlayerSettingForEveryone(pid, "opacity", 0, true))
		safe(() => api.setPlayerOpacityForOnePlayer(pid, pid, 1)) // 本人には、座席に座った自分が見える
	}
	jet.audio = safe(() => {
		const c = jet.center
		const id = api.attemptCreateAudioEntity(c[0], c[1], c[2], "rocketEngineLoop", MODES[1].engineVol, {
			refDistance: 10, maxHearDist: 90, rate: MODES[1].engineRate,
		})
		return id === null || id === undefined ? null : track(id)
	}, null)
	setNozzleGlow(jet, 1)
	say(pid, "搭乗しました。見ている方向へ飛びます。しゃがみで減速・停止、ジャンプで加速切替")
	say(pid, "右クリックで 1:スロットル 2:機銃 3:ミサイル 4:フレア 5:脱出 6:爆弾。7キーで視点切替")
}

const setView = (jet, index) => {
	const wasCockpit = isCockpit(jet)
	const { zoom, lift } = CFG.views[index]
	jet.view = index
	lastView.set(jet.pilot, index)
	safe(() => api.setClientOption(jet.pilot, "cameraPositionOffset", [0, lift, 0]))
	safe(() => api.setCameraZoom(jet.pilot, zoom))
	if (isCockpit(jet) !== wasCockpit) {
		showJetToPilot(jet, wasCockpit)
	}
}

// 操縦を終わらせ、プレイヤーを元の状態へ戻す。機体の処理は呼び出し側が行う
const releasePilot = (jet, glide, now) => {
	const pid = jet.pilot
	pilotJet.delete(pid)
	altInput.delete(pid)
	if (isCockpit(jet)) {
		showJetToPilot(jet, true) // 残骸や駐機中の機体は本人にも見えるように戻す
	}
	jet.pilot = null
	const { slots, opts } = jet.backup
	restoreSlots(pid, slots)
	resetPilotLook(pid)
	safe(() => api.preventFallDamageNextGrounding(pid))
	if (glide) {
		restoreOptions(pid, opts, [...OPTION_KEYS.filter((k) => !GLIDER_KEYS.includes(k)), ...OFF_KEYS])
		startGlide(pid, slots, opts, jet.forward, now)
	} else {
		restoreOptions(pid, opts, [...OPTION_KEYS, ...OFF_KEYS])
		clearBackup(pid)
	}
}

// 上へ射出し、ハンググライダーを持たせる。落ち始めるとゲーム側の機能で滑空が始まる
const startGlide = (pid, slots, opts, forward, now) => {
	// 着地まで借りるのは先頭のスロットだけなので、控えもその1個だけにする
	const kept = [slots[0]]
	saveBackup(pid, { slots: kept, opts })
	gliders.set(pid, { startedAt: now, until: now + CFG.gliderMaxMs, opts, slots: kept })
	safe(() => {
		api.setItemSlot(pid, 0, CFG.gliderItem, null, {
			customDisplayName: "脱出用グライダー",
			customDescription: "持っている間、見ている方向へ滑空する。着地すると消える",
			customAttributes: { jetTool: 99 },
		})
		api.setSelectedInventorySlotI(pid, 0)
		api.setVelocity(pid, forward[0] * 6, CFG.ejectUpSpeed, forward[2] * 6)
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

// 地面のそばならそのまま降り、空中なら射出する
const leaveJet = (pid, now) => {
	const jet = pilotJet.get(pid)
	if (!jet) {
		return
	}
	const feet = add(jet.neck, [0, 0.2 - NECK_HEIGHT, 0], 1)
	const ground = blockDistance(feet, [0, -1, 0], 2.5)
	if (ground < 0 || jet.speed > CFG.hoverSpeed + 4) {
		releasePilot(jet, true, now)
		explosionEffect(jet.center, 0.7)
		removeJet(jet)
		say(pid, "緊急脱出しました。グライダーで見ている方向へ滑空できます")
		return
	}
	api.setVelocity(pid, 0, 0, 0)
	releasePilot(jet, false, now)
	if (!CFG.keepJetWhenLanded) {
		removeJet(jet)
		say(pid, "降機しました。機体は格納されました")
		return
	}
	deleteEntity(jet.audio, true)
	Object.assign(jet, {
		audio: null, state: "parked", vel: [0, 0, 0], roll: 0,
		mat: eulerToMat(0, jet.yaw, 0), parkedUntil: now + CFG.parkedDespawnMs,
	})
	jet.center = [jet.center[0], feet[1] - ground + PARKED_CENTER_Y, jet.center[2]]
	setNozzleGlow(jet, 0)
	refreshInteraction(jet)
	placeJet(jet)
	const side = matVec(jet.mat, [1.8 * CFG.jetScale, 0, 0])
	const exit = [feet[0] + side[0], feet[1] + 0.2, feet[2] + side[2]]
	if (!api.getBlockSolidity(exit.map(Math.floor)) && !api.getBlockSolidity(Math.floor(exit[0]), Math.floor(exit[1]) + 1, Math.floor(exit[2]))) {
		api.setPosition(pid, exit[0], exit[1], exit[2])
	}
	say(pid, "降機しました")
}

// ============================================================================
// 8. ダメージと撃墜
// ============================================================================
const damageJet = (jet, amount, attackerId, now) => {
	if (jet.state === "wreck" || jet.state === "removed" || !(amount > 0) || now < (jet.invulnUntil || 0)) {
		return false
	}
	if (isAlly(attackerId, jet.pilot || jet.owner)) {
		return false
	}
	jet.hp -= now < (jet.flareUntil || 0) ? amount * CFG.flareDamageMult : amount
	if (jet.pilot) {
		const pid = jet.pilot
		safe(() => {
			api.shakePlayerCamera(pid, 0.25, 200)
			api.playSound(pid, "rpgMetalPot1", 0.6, 1)
			if (jet.hp > 0 && jet.hp < CFG.jetHp * 0.3) {
				api.playSound(pid, "beep", 0.5, 1.6)
			}
		})
	}
	if (jet.hp <= 0) {
		destroyJet(jet, attackerId, now)
	}
	return true
}

const destroyJet = (jet, attackerId, now) => {
	const pid = jet.pilot
	explosionEffect(jet.center, 1.2)
	if (pid) {
		releasePilot(jet, true, now)
		say(pid, "機体が破壊されました", "#ff8f8f")
		if (attackerId && attackerId !== pid) {
			say(attackerId, "敵機を撃墜しました", "#ffd27a")
		}
		if (CFG.pilotDamageOnDestroy > 0) {
			hurt(attackerId || pid, pid, CFG.pilotDamageOnDestroy, "RPG", "Explosion", null)
		}
	}
	deleteEntity(jet.audio, true)
	jet.audio = null
	// 残骸は煙を引いて落ち、着地か時間切れで全メッシュを消す
	jet.state = "wreck"
	askWar("onWarJetLost", jet.owner, true)
	jet.wreckUntil = now + 3000
	refreshInteraction(jet)
}

const tickWreck = (jet, now, dt) => {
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
	const [lo, hi] = box(jet.center, 0.6)
	particles({
		texture: "pixel_puff_6", pos1: lo, pos2: hi, dir1: [-0.4, 0.4, -0.4], dir2: [0.4, 1.4, 0.4],
		life: [0.6, 1.3], power: [1, 3], size: [0.7, 1.4], count: 6, colors: DARK_SMOKE_COLORS,
	})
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
		if (!pilotJet.has(id) && api.isAlive(id)) {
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
		if (jet === ownJet || jet.state === "wreck" || isAlly(shooterId, jet.pilot || jet.owner)) {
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
// 画面中央が指している地点へ、機首側から弾道を合わせる
const aimFrom = (jet, muzzle, range) => {
	const info = api.getPlayerFacingInfo(jet.pilot)
	const dir = norm(info.dir, jet.forward)
	// 返ってくる位置にカメラの上げ幅が入っていなければ足し、画面中央の線に弾を合わせる
	const { lift } = CFG.views[jet.view]
	const rel = sub(info.camPos, add(api.getPosition(jet.pilot), [0, EYE_HEIGHT, 0], 1))
	const raised = rel[1] - dot(rel, dir) * dir[1] > (lift * (1 - dir[1] * dir[1])) / 2
	const cam = raised ? info.camPos : add(info.camPos, [0, lift, 0], 1)
	const start = add(cam, dir, Math.max(0, dot(sub(jet.center, cam), dir)))
	const target = findTarget(start, dir, range, jet.pilot, jet, CFG.gunHitRadius)
	return norm(sub(add(start, dir, target ? Math.max(target.dist, 6) : range), muzzle), dir)
}

const fireGun = (jet, now) => {
	const pid = jet.pilot
	jet.barrel = -jet.barrel
	const muzzle = add(jet.drawn, matVec(jet.mat, [0.25 * jet.barrel, -0.1, 4.7]), CFG.jetScale)
	const dir = jitter(aimFrom(jet, muzzle, CFG.gunRange), CFG.gunSpread)
	const target = findTarget(muzzle, dir, CFG.gunRange, pid, jet, CFG.gunHitRadius)
	const reach = target ? target.dist : CFG.gunRange
	const wall = blockDistance(muzzle, dir, reach)
	const end = wall >= 0 ? wall : reach

	// 曳光弾はパーティクルで描き、メッシュの枠を使わない
	particles({
		pos1: muzzle, dir1: dir, life: [end / 170, end / 170], power: [170, 170],
		size: [0.22, 0.3], count: 2, colors: TRACER_COLORS, blend: 2,
	})
	sound("submachine_shot_01", 0.35, 1 + Math.random() * 0.15, muzzle, 80)

	const point = add(muzzle, dir, end)
	if (wall >= 0) {
		particles({
			pos1: point, dir1: [-1, -1, -1], dir2: [1, 1, 1], life: [0.1, 0.3], power: [1, 3],
			size: [0.1, 0.2], count: 4, colors: TRACER_COLORS, gravity: [0, -8, 0],
		})
	} else if (target) {
		const ok = target.jet
			? damageJet(target.jet, CFG.gunDamage, pid, now)
			: hurt(pid, target.id, CFG.gunDamage, "Minigun", "Gun", dir)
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

// 機体から弾を切り離す。同時数の上限なら null
const launch = (jet, weapon, local, vel, now) => {
	const [width, height, depth] = weapon.size
	const id = projectiles.size < CFG.maxProjectiles ? createBox({ width, height, depth, ...shade(weapon.color) }) : null
	if (id === null) {
		say(jet.pilot, "同時に飛ばせるミサイルと爆弾の上限に達しています", "#ff8f8f")
		return null
	}
	const pos = add(jet.drawn, matVec(jet.mat, local), CFG.jetScale)
	const shot = { id, weapon, owner: jet.pilot, jet, pos, vel, until: now + weapon.lifeMs }
	projectiles.add(shot)
	placeShot(shot)
	return shot
}
const placeShot = (shot) => {
	const dir = norm(shot.vel, [0, -1, 0])
	placeBox(shot.id, shot.pos, shot.weapon.size[1], [-Math.asin(clamp(dir[1], -1, 1)), Math.atan2(dir[0], dir[2]), Math.PI / 4])
}
const removeShot = (shot) => {
	projectiles.delete(shot)
	deleteEntity(shot.id, false)
}

const fireMissile = (jet, now) => {
	const pid = jet.pilot
	if (now < jet.missileReadyAt) {
		say(pid, "ミサイル再装填中 残り " + ((jet.missileReadyAt - now) / 1000).toFixed(1) + "秒", "#ffcf6b")
		return
	}
	jet.barrel = -jet.barrel
	const local = [1.6 * jet.barrel, -0.4, 1]
	const muzzle = add(jet.drawn, matVec(jet.mat, local), CFG.jetScale)
	const speed = Math.max(jet.speed, 10) + 15
	const shot = launch(jet, WEAPONS.missile, local, aimFrom(jet, muzzle, CFG.gunRange).map((v) => v * speed), now)
	if (shot) {
		jet.missileReadyAt = now + CFG.missileCooldownMs
		sound("cannonFire2", 0.7, 1.4, shot.pos, 100)
		api.shakePlayerCamera(pid, 0.2, 200)
	}
}

// 爆弾は機体の速度を引き継いで放物線で落ちる。待ち時間の間は何もしないので、長押しで連続投下になる
const BOMB_BAY = [0, -0.7, -0.6]
const BOMBS_EMPTY = "爆弾を使い切りました。地面の近くでしゃがんで停止すると補給できます"
const dropBomb = (jet, held, now) => {
	if (jet.bombs <= 0) {
		if (!held) {
			say(jet.pilot, BOMBS_EMPTY, "#ffcf6b")
		}
		return
	}
	if (now < jet.bombReadyAt) {
		return
	}
	jet.bombReadyAt = now + CFG.bombCooldownMs
	const shot = launch(jet, WEAPONS.bomb, BOMB_BAY, jet.order.slice(), now)
	if (shot) {
		jet.bombs--
		jet.rearmAt = now + CFG.bombRearmMs
		sound("carDoorOpen", 0.6, 0.8, shot.pos, 50)
		if (jet.bombs === 0) {
			say(jet.pilot, BOMBS_EMPTY, "#ffcf6b")
		}
	}
}
// 地面の近くで停止している間だけ、1発ずつ積み直す
const rearmBombs = (jet, now) => {
	if (jet.bombs >= CFG.bombLoad || now < jet.rearmAt) {
		return
	}
	jet.rearmAt = now + CFG.bombRearmMs
	if (jet.speed < 1 && blockDistance(jet.center, [0, -1, 0], 4) >= 0) {
		jet.bombs++
		safe(() => api.playSound(jet.pilot, "carDoorClose", 0.5, 0.8))
	}
}
// dt 秒で進む分。重力の分も含めた正確な放物線なので、照準の計算も同じ式で合う
const bombMove = (vel, dt) => [vel[0] * dt, vel[1] * dt - (CFG.bombGravity * dt * dt) / 2, vel[2] * dt]
const drawBombSight = (jet) => {
	let pos = add(jet.drawn, matVec(jet.mat, BOMB_BAY), CFG.jetScale)
	const vel = jet.order.slice()
	for (let t = 0; t < 6; t += 0.15) {
		const move = bombMove(vel, 0.15)
		const dir = norm(move, [0, -1, 0])
		const hit = blockDistance(pos, dir, len(move))
		if (hit >= 0) {
			const point = add(add(pos, dir, hit), [0, 1, 0], 0.4)
			for (let i = 0; i < 8; i++) {
				const spot = add(point, [Math.cos((i * Math.PI) / 4), 0, Math.sin((i * Math.PI) / 4)], CFG.bombRadius * 0.35)
				particles({
					texture: "glint", pos1: spot, dir1: [0, 1, 0], life: [0.2, 0.25], power: [0, 0], size: [0.7, 0.7],
					count: 1, colors: SIGHT_COLORS,
				})
			}
			return
		}
		pos = add(pos, move, 1)
		vel[1] -= CFG.bombGravity * 0.15
	}
}

const tickShot = (shot, now, dt) => {
	const isBomb = shot.weapon === WEAPONS.bomb
	let move
	if (isBomb) {
		move = bombMove(shot.vel, dt)
		shot.vel[1] -= CFG.bombGravity * dt
	} else {
		const speed = len(shot.vel)
		shot.vel = shot.vel.map((v) => (v * (speed + (CFG.missileSpeed - speed) * 0.15)) / speed)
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
		explode(point, add(point, dir, 0.4), shot, now)
		return
	}
	const prev = shot.pos
	shot.pos = add(shot.pos, move, 1)
	placeShot(shot)
	if (isBomb) {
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

const explode = (point, blockCenter, shot, now) => {
	const { damage, radius, knockback, blast, breakBlocks, breakRadius } = shot.weapon
	explosionEffect(point, blast)
	let hits = 0
	for (const t of getTargets().slice()) {
		if (t.id === shot.owner) {
			continue
		}
		const away = sub(add(t.feet, [0, 1, 0], t.h / 2), point)
		const dist = len(away)
		if (dist > radius) {
			continue
		}
		const power = 1 - (dist / radius) * 0.8
		const push = norm(away, [0, 1, 0])
		if (hurt(shot.owner, t.id, damage * power, "RPG", "Explosion", push)) {
			hits++
			const k = knockback * power
			safe(() => api.applyImpulse(t.id, push[0] * k, Math.max(push[1], 0.45) * k, push[2] * k))
		}
	}
	for (const jet of [...jets]) {
		const dist = Math.max(0, len(sub(jet.center, point)) - 2 * CFG.jetScale)
		if (jet !== shot.jet && dist <= radius) {
			if (damageJet(jet, damage * (1 - (dist / radius) * 0.8), shot.owner, now)) {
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
	if (breakBlocks) {
		clearBlocks(blockCenter, breakRadius)
	}
}
const clearBlocks = (c, r) => {
	const o = c.map(Math.floor)
	for (let x = -r; x <= r; x++) {
		for (let y = -r; y <= r; y++) {
			for (let z = -r; z <= r; z++) {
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

const useFlare = (jet, now) => {
	if (now < jet.flareReadyAt) {
		say(jet.pilot, "フレア準備中 残り " + ((jet.flareReadyAt - now) / 1000).toFixed(1) + "秒", "#ffcf6b")
		return
	}
	jet.flareUntil = now + CFG.flareDurationMs
	jet.flareReadyAt = now + CFG.flareCooldownMs
	sound("firecracker3", 0.7, 1.3, jet.center, 70)
}

const setNozzleGlow = (jet, mode) => {
	const index = PARTS.length - 1
	const p = jet.parts[index]
	if (p) {
		api.updateMeshEntity(p.id, "Box", partOpts(PARTS[index], NOZZLE_GLOW[mode]))
	}
}
const setMode = (jet, mode, now) => {
	const pid = jet.pilot
	jet.mode = mode
	jet.graceUntil = now + 800
	setNozzleGlow(jet, mode)
	const m = MODES[mode]
	if (jet.audio !== null) {
		api.updateAudioEntity(jet.audio, { volume: m.engineVol, rate: m.engineRate })
	}
	if (mode === 2) {
		api.setClientOption(pid, "cameraTint", [1, 0.45, 0.1, 0.08])
		api.shakePlayerCamera(pid, 0.5, 600)
		sound("cannonFire3", 0.6, 0.6, jet.center, 100)
	} else {
		restoreOptions(pid, jet.backup.opts, ["cameraTint"])
		api.playSound(pid, "carDoorClose", 0.4, 1.5)
	}
}

// ジャンプキー : 加速の入り切り
const toggleBoost = (jet, now) => {
	if (now - jet.boostAt > 300) {
		jet.boostAt = now
		setMode(jet, jet.mode === 1 ? 2 : 1, now)
	}
}

const handleTool = (jet, now) => {
	const pid = jet.pilot
	const slot = api.getSelectedInventorySlotI(pid)
	const last = altInput.get(pid)
	const held = !!last && last.slot === slot && now - last.at < HOLD_GAP_MS
	altInput.set(pid, { at: now, slot })
	if (slot === 1) {
		jet.gunUntil = now + 200
		return
	}
	if (slot === 5) {
		dropBomb(jet, held, now)
		return
	}
	if (held) {
		return
	}
	if (slot === 0) {
		setMode(jet, (jet.mode + 1) % MODES.length, now)
	} else if (slot === 2) {
		fireMissile(jet, now)
	} else if (slot === 3) {
		useFlare(jet, now)
	} else if (slot === 4) {
		leaveJet(pid, now)
	} else if (slot === VIEW_SLOT) {
		switchView(jet, now)
	}
}

const switchView = (jet, now) => {
	// 選んだときと右クリックの両方で呼ばれるので、続けて2回進まないようにする
	if (now - jet.viewAt < 200) {
		return
	}
	jet.viewAt = now
	setView(jet, (jet.view + 1) % CFG.views.length)
	safe(() => api.playSound(jet.pilot, "carDoorClose", 0.3, 2))
	updateHud(jet, now)
}
// 視点のスロットは選ぶだけで働き、すぐに直前の武器へ戻す
const onSelectSlot = (jet, slot, now) => {
	if (slot !== VIEW_SLOT) {
		jet.weaponSlot = slot
		return
	}
	switchView(jet, now)
	api.setSelectedInventorySlotI(jet.pilot, jet.weaponSlot)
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
	return { moved, expected }
}

const tickFlight = (jet, now, dt) => {
	const pid = jet.pilot
	if (!api.playerIsInGame(pid) || !api.isAlive(pid)) {
		releasePilot(jet, false, now)
		removeJet(jet)
		return
	}
	const view = norm(api.getPlayerFacingInfo(pid).dir, jet.forward)

	// 視線方向へ機首を寄せ、曲がる側へ機体を傾ける
	const oldYaw = jet.yaw
	const mixed = add(jet.forward, sub(view, jet.forward), CFG.turnRate)
	jet.forward = len(mixed) < 0.1 ? view : norm(mixed, view)
	updateAttitude(jet)
	const turn = (nearAngle(jet.yaw - oldYaw, 0) / dt) * Math.hypot(jet.forward[0], jet.forward[2])
	jet.roll += (clamp(-turn * 0.5, -MAX_ROLL, MAX_ROLL) - jet.roll) * 0.3
	updateAttitude(jet)

	jet.braking = api.isPlayerCrouching(pid)
	const targetSpeed = jet.braking ? 0 : MODES[jet.mode].speed
	jet.speed += (targetSpeed - jet.speed) * (jet.braking ? CFG.brake : CFG.accel)

	const feet = api.getPosition(pid)
	const seen = [feet[0], feet[1] + NECK_HEIGHT, feet[2]]
	const want = jet.forward.map((v) => v * jet.speed)
	if (now < jet.liftOffAt) {
		jet.speed = 0
		want.fill(0)
	} else if (now < jet.takeoffUntil) {
		want[1] = Math.max(want[1], TAKEOFF_SPEED)
	}
	if (seen[1] > CFG.maxAltitude) {
		want[1] = Math.min(want[1], 0)
	}
	api.setVelocity(pid, want[0], want[1], want[2])

	const { moved, expected } = trackPosition(jet, seen, want, now, dt)
	placeJet(jet)

	checkCrash(jet, moved, expected, seen, now)
	if (jet.state !== "flying") {
		return
	}
	if (now < jet.gunUntil && now >= jet.nextShotAt) {
		jet.nextShotAt = now + CFG.gunIntervalMs - 5
		fireGun(jet, now)
	}
	flightEffects(jet, now)
	rearmBombs(jet, now)
	if (tickCount % 4 === 0 && CFG.bombSight && api.getSelectedInventorySlotI(pid) === 5) {
		drawBombSight(jet)
	}
	if (tickCount % 5 === 0) {
		updateHud(jet, now)
	}
}

// 進みたい方向に進めず、かつ目の前に固体ブロックがあるときだけ衝突とみなす（回線の遅れと区別する）
const checkCrash = (jet, moved, expected, seen, now) => {
	const speed = len(expected)
	const progress = dot(moved, expected) / (speed * speed || 1)
	if (speed < CFG.hoverSpeed + 5 || now < jet.graceUntil || progress > 0.35) {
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
	setMode(jet, 0, now)
	jet.graceUntil = now + 1500
	say(jet.pilot, "衝突しました。向きを変えてジャンプキーで再加速できます", "#ffcf6b")
	sound("carCrash", 0.9, 0.9, jet.center, 80)
	api.shakePlayerCamera(jet.pilot, 0.8, 500)
	damageJet(jet, speed * CFG.crashDamagePerSpeed, null, now)
	jet.invulnUntil = now + 500
}

const flightEffects = (jet, now) => {
	const back = jet.forward.map((v) => -v)
	const at = (local) => add(jet.drawn, matVec(jet.mat, local), CFG.jetScale)
	const tail = at([0, 0.1, -4])
	// 加算合成だと昼の空で白く飛ぶので、炎は通常の合成で描く。
	// 噴射の速さに幅を持たせ、1tickで進むぶんの隙間を埋めて炎をつなげる
	if (jet.mode === 2) {
		for (const spot of EXHAUSTS) {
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
		for (const spot of EXHAUSTS) {
			particles({
				pos1: at(spot), dir1: back, life: [0.06, 0.14], power: [4, 8], size: [0.14, 0.26], count: 3,
				colors: FIRE_COLORS,
			})
		}
	}
	// 速く飛びながら大きく機体を傾けたときだけ、翼の両端から白い筋を引く
	if (jet.mode > 0 && Math.abs(jet.roll) > 0.55 && tickCount % 2 === 0) {
		for (const spot of WINGTIPS) {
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
	if (jet.hp < CFG.jetHp * 0.35 && tickCount % 3 === 0) {
		particles({
			texture: "pixel_puff_6", pos1: tail, dir1: [-0.3, 0.2, -0.3], dir2: [0.3, 0.8, 0.3], life: [0.6, 1.2],
			power: [0.5, 1.5], size: [0.5, 1], count: 3, colors: DARK_SMOKE_COLORS,
		})
	}
}

const updateHud = (jet, now) => {
	const mode = MODES[jet.mode]
	const wait = (readyAt) => (now >= readyAt ? "READY" : ((readyAt - now) / 1000).toFixed(1) + "秒")
	const hp = Math.max(0, Math.ceil(jet.hp))
	const hpColor = hp > CFG.jetHp * 0.6 ? "#8fe388" : hp > CFG.jetHp * 0.3 ? "#ffd86b" : "#ff7b7b"
	const flare = now < jet.flareUntil ? "作動中" : wait(jet.flareReadyAt)
	const rows = [
		["機体HP  " + hp + " / " + CFG.jetHp, hpColor],
		["速度モード  " + (jet.braking ? "減速中" : mode.name), jet.braking ? "#ffd86b" : mode.color],
		["高度  " + Math.round(jet.neck[1] - NECK_HEIGHT), "#ffffff"],
		["ミサイルCT  " + wait(jet.missileReadyAt), now >= jet.missileReadyAt ? "#8fe388" : "#ffb36b"],
		["爆弾  残り " + jet.bombs + " / " + CFG.bombLoad, jet.bombs > 0 ? "#8fe388" : "#ff7b7b"],
		["フレアCT  " + flare, now >= jet.flareReadyAt ? "#8fe388" : "#ffb36b"],
		["視点  " + CFG.views[jet.view].name, "#ffffff"],
		...(askWar("getWarHudRows", jet.pilot) || []), // 試合の残り時間など
	]
	const key = JSON.stringify(rows)
	if (key !== jet.hudText) {
		jet.hudText = key
		api.setClientOption(
			jet.pilot, "RightInfoText",
			rows.map(([str, color], i) => ({ str: str + (i < rows.length - 1 ? "\n" : ""), style: { color } })),
		)
	}
}

// 他の要因で部品メッシュが消されたときに作り直す
const repairParts = (jet, now) => {
	if (now < jet.rebuildAt || !jet.parts.includes(null)) {
		return
	}
	jet.rebuildAt = now + 1000
	for (let i = 0; i < PARTS.length; i++) {
		if (!jet.parts[i]) {
			createPart(jet, i)
		}
	}
	if (jet.state === "flying") {
		setNozzleGlow(jet, jet.mode)
	}
	placeJet(jet)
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
			if (jet.state === "flying") {
				tickFlight(jet, now, dt)
			} else if (jet.state === "wreck") {
				tickWreck(jet, now, dt)
			} else if (now >= jet.parkedUntil) {
				removeJet(jet)
			}
			if (jet.state === "flying" || jet.state === "parked") {
				repairParts(jet, now)
			}
			jet.errors = 0
		} catch (e) {
			logError(e)
			// 失敗が続く機体は、パイロットを解放してから片付ける
			if (++jet.errors >= 20) {
				if (jet.pilot) {
					releasePilot(jet, false, now)
				}
				removeJet(jet)
			}
		}
	}
	for (const shot of [...projectiles]) {
		try {
			tickShot(shot, now, dt)
		} catch (e) {
			logError(e)
			removeShot(shot)
		}
	}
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
		if (safe(() => api.playerIsInGame(pid), false) && !pilotJet.has(pid)) {
			restoreFromBackup(pid, false)
		}
	}
	if ((entitiesDirty && now - entitiesSavedAt > 1000) || (liveEntities.size > 0 && now - entitiesSavedAt > 60000)) {
		saveEntityList(now)
	}
}

// ============================================================================
// 11. 入力とイベント
// ============================================================================
const ejectCommand = (pid, now) => {
	if (pilotJet.has(pid)) {
		leaveJet(pid, now)
	} else {
		say(pid, "戦闘機に搭乗していません", "#ffcf6b")
	}
}
const COMMANDS = new Map([["!jet", summonJet], ["!eject", ejectCommand]])

// 右クリックで乗る機体を決める。メッシュを直接狙えていないときは視線と機体の交差で判定する
const findJetToBoard = (pid, targetEId) => {
	const direct = targetEId ? partJet.get(targetEId) : null
	if (direct) {
		return direct
	}
	const parked = [...jets].filter((jet) => jet.state === "parked")
	if (parked.length === 0) {
		return null
	}
	const eye = add(api.getPosition(pid), [0, EYE_HEIGHT, 0], 1)
	const dir = norm(api.getPlayerFacingInfo(pid).dir, [0, 0, 1])
	let best = null
	for (const jet of parked) {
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
	const own = pilotJet.get(pid)
	if (own) {
		handleTool(own, now)
		return true
	}
	const jet = findJetToBoard(pid, targetEId)
	if (jet && jet.state === "parked") {
		if (askWar("getWarTeam", jet.owner) !== askWar("getWarTeam", pid)) {
			say(pid, "敵チームの戦闘機には乗れません", "#ffcf6b")
			return true
		}
		boardJet(pid, jet, now)
		return true
	}
	return false
}

const onLeave = (pid) => {
	const now = api.now()
	const jet = pilotJet.get(pid)
	if (jet) {
		const backup = jet.backup
		releasePilot(jet, false, now)
		// 退出時の復元が保存に間に合わない場合に備え、控えは次の参加まで残す
		saveBackup(pid, backup)
		removeJet(jet)
	}
	for (const other of [...jets]) {
		if (other.owner === pid && other.state === "parked") {
			removeJet(other)
		}
	}
	const glide = gliders.get(pid)
	if (glide) {
		endGlide(pid)
		saveBackup(pid, { slots: glide.slots, opts: glide.opts })
	}
	altInput.delete(pid)
	lastSummonAt.delete(pid)
	lastView.delete(pid)
	if (entitiesDirty) {
		saveEntityList(now)
	}
}

const shutdown = () => {
	const now = api.now()
	for (const shot of [...projectiles]) {
		removeShot(shot)
	}
	for (const jet of [...jets]) {
		if (jet.pilot) {
			releasePilot(jet, false, now)
		}
		removeJet(jet)
	}
	for (const pid of [...gliders.keys()]) {
		endGlide(pid)
	}
	saveEntityList(now)
}

// ============================================================================
// 12. コールバック登録（既存の同名コールバックは残して先に呼ぶ）
// ============================================================================
// 対戦ゲーム側から使う関数
globalThis.isJetPilot = (id) => pilotJet.has(id)
globalThis.launchJetAt = (id, pos, dir) => {
	const now = api.now()
	summonJet(id, now, { pos, dir })
	const jet = [...jets].find((j) => j.owner === id && j.state === "parked")
	if (jet) {
		boardJet(id, jet, now)
	}
}
// 試合終了などで、その人の機体とグライダーを片付けて元の状態へ戻す
globalThis.dismissJet = (id) => {
	const jet = pilotJet.get(id)
	if (jet) {
		api.setVelocity(id, 0, 0, 0)
		releasePilot(jet, false, api.now())
		removeJet(jet)
	}
	endGlide(id)
	for (const other of [...jets]) {
		if (other.owner === id && !other.pilot && other.state === "parked") {
			removeJet(other)
		}
	}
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
	const command = COMMANDS.get(String(message).trim().toLowerCase())
	if (command) {
		safe(() => command(playerId, api.now()))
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
	const jet = pilotJet.get(playerId)
	if (jet && wasAltClick) {
		altInput.delete(playerId)
		// 短いクリックでも最低1発は出るよう、撃つ前なら止めない
		if (jet.nextShotAt > jet.gunUntil - 200) {
			jet.gunUntil = 0
		}
	}
	return prevClickUp(playerId, wasAltClick, x, y, z, block, targetEId)
})

const prevJump = existing(typeof onPlayerJump === "undefined" ? null : onPlayerJump)
onPlayerJump = mark((playerId) => {
	const jet = pilotJet.get(playerId)
	if (jet) {
		safe(() => toggleBoost(jet, api.now()))
	}
	return prevJump(playerId)
})

const prevSelect = existing(typeof onPlayerSelectInventorySlot === "undefined" ? null : onPlayerSelectInventorySlot)
onPlayerSelectInventorySlot = mark((playerId, slotIndex) => {
	const jet = pilotJet.get(playerId)
	if (jet) {
		safe(() => onSelectSlot(jet, slotIndex, api.now()))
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
			const jet = pilotJet.get(killedPlayer)
			if (jet) {
				releasePilot(jet, false, api.now())
				explosionEffect(jet.center, 1)
				removeJet(jet)
			}
			endGlide(killedPlayer)
		})
	}
	return result
})

// 搭乗中のパイロットへの攻撃は、機体HPが肩代わりする
const absorbDamage = (pilotId, attackerId, damage, info) => {
	const jet = pilotJet.get(pilotId)
	if (!jet) {
		return false
	}
	if (!info || info.cause !== "Fall") {
		safe(() => damageJet(jet, damage * CFG.incomingDamageMult, attackerId, api.now()))
	}
	return true
}
const prevPvp = existing(typeof onPlayerDamagingOtherPlayer === "undefined" ? null : onPlayerDamagingOtherPlayer)
onPlayerDamagingOtherPlayer = mark((attacker, damaged, damage, withItem, bodyPart, damagerDbId, info) => {
	const result = prevPvp(attacker, damaged, damage, withItem, bodyPart, damagerDbId, info)
	if (result === "preventDamage") {
		return result
	}
	return absorbDamage(damaged, attacker, typeof result === "number" ? result : damage, info) ? "preventDamage" : result
})
const prevMobHit = existing(typeof onMobDamagingPlayer === "undefined" ? null : onMobDamagingPlayer)
onMobDamagingPlayer = mark((mobId, damaged, damage, withItem, info) => {
	const result = prevMobHit(mobId, damaged, damage, withItem, info)
	if (result === "preventDamage") {
		return result
	}
	return absorbDamage(damaged, null, typeof result === "number" ? result : damage, info) ? "preventDamage" : result
})
const prevMeshHit = existing(typeof onPlayerDamagingMeshEntity === "undefined" ? null : onPlayerDamagingMeshEntity)
onPlayerDamagingMeshEntity = mark((playerId, damagedId, damage, withItem) => {
	const jet = partJet.get(damagedId)
	if (jet && jet.pilot !== playerId) {
		safe(() => {
			if (damageJet(jet, damage, playerId, api.now())) {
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
	if ((pilotJet.has(playerId) && fromIdx < TOOL_COUNT) || (gliders.has(playerId) && fromIdx === 0)) {
		return "preventDrop"
	}
	return prevDrop(playerId, x, y, z, itemName, itemAmount, fromIdx)
})
})()
