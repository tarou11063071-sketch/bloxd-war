// ============================================================================
// THE MOB WAR  人類 vs モブ軍団・全面戦争（極限シネマティック版）
// 全6セット・全6チャプター、約3分40秒の戦争アニメを自動で撮影・再生する World Code
// 撮影専用の単独ファイル。ゲーム本体とは別の、何もないワールドに、このファイルだけを貼る
//
// 使い方（チャットに打つ）
//   !buildset              6つの撮影セットを自動で建てる（最初に1回）
//   !chapter 1 〜 6        その章だけを再生。後ろに short を付けると縦画面 9:16 用の寄りになる
//   !playall [short]       第1章から第6章までを続けて再生
//   !sub on / !sub off     字幕を出す / 出さない（最初は出さない）
//   !stop                  途中で止めて、メッシュ・カメラマン・壊れたブロックをすべて元に戻す
//   !resetset              壊れた町・橋・要塞をすぐに直す
//
// 座標はすべて「各セットの中心から見た位置」[x, y, z]。地面に立つ高さが y = 1、モブ軍の領土は +z（北）の方向
// ============================================================================
(() => {
const CFG = {
	origin: [0, 20, 0], // 全セットの基準。ここから x が -115〜133、z が -111〜93 の範囲を使う。変えたら !buildset で建て直す
	directors: [], // 撮影できる人の名前。ワールドの持ち主は書かなくても使える
	anyoneCanDirect: false, // true にすると、だれでも撮影できる

	subtitles: false, // 字幕の初期設定。編集で付けるため、最初は出さない。!sub on / off で切り替えると、そちらを覚える
	music: true, // 章ごとの音楽。動画の編集で曲を付けるときは false
	musicVolume: 0.32,
	repairAfterSec: 3, // 終わってから、セットの修復とカメラマンの復元までの秒数

	camera: {
		handheld: 1, // 地上戦の手ブレの強さ。0 で無し
		blastShake: 1, // 爆発・離陸の揺れの強さ
		shortCloser: 0.72, // short のとき、被写体までの距離を何倍にするか
		shortFov: 1.16, // short のとき、縦に広げる画角の倍率
		letterbox: true, // 横画面で上下に映画の黒帯を出す
		cutBlinkSec: 0.1, // 場面が変わる瞬間に暗くする秒数。メッシュが出そろうまでを隠す
		delaySec: 0.1, // 人や乗り物が画面に出るまでの遅れ。炎や筋を機体に合わせるのに使う
	},
	slowRate: 0.22, // バレットタイムの速さ（1 が普通）
	flash: { fire: [1, 0.55, 0.15, 0.22], white: [1, 0.97, 0.9, 0.4], purple: [0.62, 0.25, 1, 0.3], sec: 0.15 }, // 衝撃の瞬間に画面へ重ねる色
	shake: { small: [0.25, 350], mid: [0.6, 650], huge: [1, 1100] }, // 揺れの3段階 [強さ, ミリ秒]

	mobs: {
		real: true, // 本物のモブを呼び出して動かす。false にすると、すべて3Dメッシュの模型で作る
		march: { zombie: 10, skeleton: 6, gorilla: 4, golem: 2, magma: 2 }, // 第2章の行軍
		street: { zombie: 11, skeleton: 5, gorilla: 2 }, // 第3章の市街戦
		bridge: { zombie: 12, gorilla: 3, golem: 4, magma: 2 }, // 第4章の橋
		fort: { zombie: 9, skeleton: 6, gorilla: 1, golem: 2, magma: 1 }, // 第4章の要塞戦
		final: { zombie: 7, skeleton: 3, gorilla: 1, golem: 3, magma: 2 }, // 第5章の決戦
	},
	soldiers: { street: 6, rampart: 5, final: 7, legSwing: 0.95 }, // 兵士の人数と、走る足の振り（0 にするとゲーム任せ）

	// 字幕。t は章が始まってからの秒数、sec は表示する長さ
	subs: {
		1: [
			{ t: 1.2, sec: 7.8, text: "かつて、このブロック大陸の町には、穏やかな日常が広がっていた。" },
			{ t: 25.2, sec: 4.4, text: "――だが、その平和は長くは続かなかった。" },
		],
		2: [
			{ t: 3, sec: 7, text: "北の暗黒城に『モブの王』が覚醒。" },
			{ t: 27.4, sec: 7.2, text: "ゾンビ、スケルトン、ゴーレムを率いた大軍勢が、人類の領土へと侵攻を開始した。" },
		],
		3: [{ t: 1.5, sec: 8, text: "人類連合は直ちに空軍を出撃。国境の町は、激しい戦火に包まれた。" }],
		4: [],
		5: [
			{ t: 11, sec: 7, text: "空挺部隊の投入により、戦いはさらなる激化を見せる。" },
			{ t: 25, sec: 9, text: "人類とモブ軍団――大陸の覇権を懸けた全面戦争は、今まさに最高潮を迎えていた。" },
		],
		6: [{ t: 12.8, sec: 10.4, text: "この戦いに、まだ終わりは見えない。ブロック世界の未来を懸けた戦争は、これからも続いていく。" }],
	},
	songs: { 1: "TownTheme", 2: "Tower of Doom", 3: "Epic1", 4: "Epic2", 5: "Epic2", 6: "Emotional Epic" },

	blocksPerTick: 260, // 壊す・直すときに1tickで変えるブロックの数
	rectsPerTick: 14, // 建築の速さ
	meshLimit: 96, // 1つのカットで出すメッシュの上限（画面に出せるのは100体まで）
}

const DEG = Math.PI / 180
const TICK = 0.05
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const lerp = (a, b, k) => a + (b - a) * k
// 動きのなめらかさ。smooth = smoothstep、cubic = easeInOutCubic（加速と減速が強い）、drift = ほぼ一定の速さで流れる
const smooth = (k) => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c) }
const cubic = (k) => { const c = clamp(k, 0, 1), r = 2 - 2 * c; return c < 0.5 ? 4 * c * c * c : 1 - (r * r * r) / 2 }
const EASE = { smooth, cubic, linear: (k) => clamp(k, 0, 1), drift: (k) => clamp(k, 0, 1) * 0.65 + smooth(k) * 0.35 }
// ベジェ曲線。点が4つなら3次。2つなら直線になる
const bezier = (points, k) => {
	let list = points
	while (list.length > 1) {
		const next = []
		for (let i = 0; i + 1 < list.length; i++) {
			next.push(mix(list[i], list[i + 1], k))
		}
		list = next
	}
	return list[0]
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
const len = (v) => Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
const norm = (v) => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
const rnd = (a, b) => a + Math.random() * (b - a)
const pick = (list) => list[Math.floor(Math.random() * list.length)]
// 場所ごとに毎回同じ値になる乱数。建て直しても同じセットになる
const hash = (x, z, seed = 0) => { const s = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s) }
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
const matToEuler = (m) => [-Math.asin(clamp(m[5], -1, 1)), Math.atan2(m[2], m[8]), Math.atan2(m[3], m[4])]
const nearAngle = (a, prev) => a + Math.round((prev - a) / (Math.PI * 2)) * Math.PI * 2
const yawTo = (d) => Math.atan2(d[0], d[2])
const pitchTo = (d) => -Math.atan2(d[1], Math.sqrt(d[0] * d[0] + d[2] * d[2]))

// 時刻つきの点の間を、速さが途切れない曲線でつなぐ
const curve = (keys, t, get) => {
	const last = keys.length - 1
	if (t <= keys[0].t) {
		return get(keys[0])
	}
	if (t >= keys[last].t) {
		return get(keys[last])
	}
	let i = 0
	while (keys[i + 1].t <= t) {
		i++
	}
	const p1 = get(keys[i]), p2 = get(keys[i + 1])
	const h = keys[i + 1].t - keys[i].t
	const k = (t - keys[i].t) / h
	// 端の点では止まらずに抜けるよう、端の傾きは隣との傾きにする
	const slope = (a, b, c) => {
		if (a < 0) {
			return p2.map((v, n) => (v - p1[n]) / h)
		}
		if (c > last) {
			return p2.map((v, n) => (v - p1[n]) / h)
		}
		const pa = get(keys[a]), pb = get(keys[b]), pc = get(keys[c])
		const d1 = keys[b].t - keys[a].t, d2 = keys[c].t - keys[b].t
		return pb.map((v, n) => (((v - pa[n]) / d1) * d2 + ((pc[n] - v) / d2) * d1) / (d1 + d2))
	}
	const m1 = slope(i - 1, i, i + 1), m2 = slope(i, i + 1, i + 2)
	const k2 = k * k, k3 = k2 * k
	return p1.map((v, n) => (2 * k3 - 3 * k2 + 1) * v + (k3 - 2 * k2 + k) * h * m1[n] + (-2 * k3 + 3 * k2) * p2[n] + (k3 - k2) * h * m2[n])
}

// ============================================================================
// 2. 共通の道具（通知・メッシュ・モブ・粒・音）
// ============================================================================
const DB_IDS = "mobwar_anim_ids" // 出ているメッシュとモブの控え。保存し直しで変数が消えても、次の起動で消せる
const DB_SET = "mobwar_set" // 建てた場所と、壊れたままかどうか
const DB_SUB = "mobwar_sub" // !sub の設定
const DB_PLAYER = "mobwar_restore" // カメラマンを元に戻すための控え

let show = null // 再生中の情報
let builder = null
let setInfo = null // { o: 原点, built, dirty }
let booted = false
let subsOn = CFG.subtitles

const logged = new Set()
const safeLog = (text) => {
	try {
		api.log("THE MOB WAR: " + text)
	} catch (error) { /* ログが出せないだけなら続ける */ }
}
const safe = (fn) => {
	try {
		return fn()
	} catch (error) {
		const text = String(error)
		if (!logged.has(text) && logged.size < 20) {
			logged.add(text)
			safeLog(text)
		}
		return undefined
	}
}
const say = (id, text, color = "#d8e4ee") => {
	safe(() => {
		if (api.playerIsInGame(id)) {
			api.sendMessage(id, text, { color })
		}
	})
}

// 6つのセットの置き場所（原点から見た中心）。続けて映るセットほど近くに置き、切り替えの前に地形が届くようにしてある
const SETS = {
	A: { at: [60, -18, -20], box: { x: [-16, 16], y: [-2, 23], z: [-14, 14] } }, // 司令室（地下）
	B: { at: [-75, 0, -45], box: { x: [-38, 38], y: [-3, 30], z: [-36, 38] } }, // 国境の町
	C: { at: [75, 0, -76], box: { x: [-32, 32], y: [-3, 38], z: [-35, 30] } }, // 暗黒城
	D: { at: [0, 0, -50], box: { x: [-30, 30], y: [-3, 26], z: [-44, 44] } }, // 空軍基地
	E: { at: [97, 0, 45], box: { x: [-36, 36], y: [-17, 22], z: [-42, 42] } }, // 巨大橋
	F: { at: [0, 0, 45], box: { x: [-48, 48], y: [-4, 30], z: [-38, 48] } }, // 最終要塞
}
let base = SETS.B.at // いま映しているセットの中心
const world = (p) => [p[0] + base[0] + CFG.origin[0], p[1] + base[1] + CFG.origin[1], p[2] + base[2] + CFG.origin[2]]

const meshes = new Set() // いま出ているメッシュと音
const mobIds = new Set() // いま出ている本物のモブ
let idsDirty = false
const saveIds = () => {
	if (!idsDirty) {
		return
	}
	idsDirty = false
	safe(() => (meshes.size + mobIds.size > 0 ? api.setLobbyDbValue(DB_IDS, JSON.stringify({ mesh: [...meshes], mob: [...mobIds] })) : api.deleteLobbyDbValue(DB_IDS)))
}
const dropMesh = (id) => {
	if (id === null || id === undefined) {
		return
	}
	safe(() => api.deleteMeshEntity(id))
	safe(() => api.deleteAudioEntity(id))
	meshes.delete(id)
	rots.delete(id)
	idsDirty = true
}
const dropMob = (id) => {
	safe(() => api.despawnMob(id))
	mobIds.delete(id)
	rots.delete(id)
	idsDirty = true
}
const dropAll = () => {
	for (const id of [...meshes]) {
		dropMesh(id)
	}
	for (const id of [...mobIds]) {
		dropMob(id)
	}
	rots.clear()
	idsDirty = true
	saveIds()
}
const clearLeftovers = () => {
	safe(() => {
		const text = api.getLobbyDbValue(DB_IDS)
		if (text) {
			const old = JSON.parse(text)
			old.mesh.forEach((id) => {
				safe(() => api.deleteMeshEntity(id))
				safe(() => api.deleteAudioEntity(id))
			})
			const alive = new Set(api.getMobIds())
			old.mob.forEach((id) => alive.has(id) && safe(() => api.despawnMob(id)))
			api.deleteLobbyDbValue(DB_IDS)
		}
	})
}
const track = (id) => {
	if (id === null || id === undefined) {
		return null
	}
	meshes.add(id)
	idsDirty = true
	return id
}
const HIDE = 400
const create = (type, opts) => (meshes.size >= CFG.meshLimit ? null : track(safe(() => api.attemptCreateMeshEntity(type, Object.assign({ hideDist: HIDE }, opts)))))
// 日陰の面が真っ黒につぶれないよう、色の一部を自分で光る分に回す
const paint = (c, glow = 0.42) => ({ diffuseColor: c.map((v) => Math.round(v * 0.62)), emissiveColor: c.map((v) => Math.round(v * glow)) })
const createBox = (size, color, glow) => create("Box", Object.assign({ width: size[0], height: size[1], depth: size[2] }, paint(color, glow)))
const createBlock = (name, size) => create("BloxdBlock", { blockName: name, size: [size, size, size] })

// ゲーム側の回転は、縦とロールの向きがこのコードの計算と逆
const ROT_SIGN = [-1, 1, -1]
const rots = new Map()
const setRot = (id, r) => {
	const p = rots.get(id)
	const q = p ? r.map((v, i) => nearAngle(v, p[i])) : r
	if (!p || Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) > 0.002) {
		rots.set(id, q)
		api.setEntityRotation(id, q[0] * ROT_SIGN[0], q[1] * ROT_SIGN[1], q[2] * ROT_SIGN[2])
	}
}
// 箱の中心が p に来るように置く。ゲーム側の基準は箱の底なので、高さの半分だけ下げる
const place = (id, p, height, rot) => {
	if (id === null) {
		return
	}
	const w = world(p)
	safe(() => {
		api.setPosition(id, w[0], w[1] - height / 2, w[2])
		setRot(id, rot)
	})
}

// 部品を集めた模型。parts は { mount, size, pos, rot, color, glow }。mount ごとに動かせる
const createModel = (parts, scale) => parts.map((part) => ({
	part, scale, id: createBox(part.size.map((v) => v * scale), part.color, part.glow),
	mat: part.rot ? eulerToMat(part.rot[0], part.rot[1], part.rot[2]) : null,
}))
// frames は mount の名前 → { p: 位置, m: 向きの行列 }
const poseModel = (model, frames) => {
	for (const item of model) {
		if (item.id === null) {
			continue
		}
		const f = frames[item.part.mount || "main"]
		const m = item.mat ? matMul(f.m, item.mat) : f.m
		place(item.id, add(f.p, matVec(f.m, item.part.pos), item.scale), item.part.size[1] * item.scale, matToEuler(m))
	}
}
const dropModel = (model) => model.forEach((item) => dropMesh(item.id))
const childFrame = (f, pos, scale, rot) => ({ p: add(f.p, matVec(f.m, pos), scale), m: matMul(f.m, eulerToMat(rot[0], rot[1], rot[2])) })
const at = (f, pos, scale = 1) => add(f.p, matVec(f.m, pos), scale)

const shade = (t, a, b) => ({ timeFraction: t, minColor: a, maxColor: b || a })
const C = {
	fire: [shade(0, [255, 238, 165, 1], [255, 190, 75, 1]), shade(0.3, [255, 135, 30, 0.95], [255, 88, 14, 0.95]), shade(0.65, [170, 52, 18, 0.7], [90, 40, 30, 0.7]), shade(1, [70, 55, 50, 0], [110, 95, 90, 0])],
	flash: [shade(0, [255, 250, 215, 1], [255, 215, 120, 1]), shade(1, [255, 120, 20, 0])],
	core: [shade(0, [205, 225, 255, 1], [150, 185, 255, 1]), shade(1, [90, 130, 255, 0])],
	burner: [shade(0, [255, 190, 110, 0.95], [255, 150, 60, 0.95]), shade(1, [255, 70, 15, 0])],
	vapor: [shade(0, [250, 252, 255, 0.5]), shade(1, [235, 242, 252, 0])],
	black: [shade(0, [62, 58, 56, 0.95], [28, 27, 28, 0.95]), shade(0.6, [42, 40, 40, 0.75], [24, 24, 25, 0.75]), shade(1, [40, 40, 42, 0], [22, 22, 24, 0])],
	white: [shade(0, [245, 243, 238, 0.95], [215, 212, 205, 0.95]), shade(1, [205, 202, 196, 0], [170, 168, 165, 0])],
	dust: [shade(0, [152, 126, 92, 0.75], [116, 94, 68, 0.75]), shade(1, [142, 120, 92, 0], [112, 94, 72, 0])],
	mud: [shade(0, [96, 72, 48, 1], [62, 46, 32, 1]), shade(1, [74, 56, 40, 0.9], [50, 38, 28, 0.9])],
	rubble: [shade(0, [178, 168, 152, 1], [104, 98, 92, 1]), shade(1, [150, 142, 130, 0.9], [90, 86, 82, 0.9])],
	snow: [shade(0, [250, 252, 255, 0.95]), shade(1, [235, 242, 252, 0.6])],
	tracer: [shade(0, [255, 236, 150, 1], [255, 170, 60, 1])],
	brass: [shade(0, [235, 190, 80, 1], [200, 150, 50, 1])],
	arrow: [shade(0, [214, 200, 170, 1], [150, 122, 84, 1])],
	ember: [shade(0, [255, 200, 90, 1], [255, 120, 30, 1]), shade(1, [255, 60, 10, 0])],
	purple: [shade(0, [214, 150, 255, 1], [150, 60, 255, 1]), shade(0.5, [150, 50, 240, 0.9], [96, 24, 190, 0.9]), shade(1, [70, 16, 140, 0], [40, 10, 90, 0])],
	bolt: [shade(0, [250, 236, 255, 1], [214, 160, 255, 1]), shade(1, [140, 50, 255, 0])],
	water: [shade(0, [225, 242, 255, 0.95], [165, 210, 245, 0.9]), shade(1, [190, 225, 250, 0])],
	soul: [shade(0, [120, 150, 130, 0.9], [70, 84, 78, 0.9]), shade(1, [60, 70, 70, 0])],
}
// バレットタイムの間は、粒もゆっくり動いて長く残る
const particles = (o) => {
	const p1 = world(o.a), p2 = world(o.b || o.a)
	const r = show ? show.rate : 1
	safe(() => api.playParticleEffect({
		texture: o.tex || "square_particle",
		pos1: p1.map((v, i) => Math.min(v, p2[i])), pos2: p1.map((v, i) => Math.max(v, p2[i])),
		dir1: o.d1, dir2: o.d2 || o.d1,
		minLifeTime: o.life[0] / r, maxLifeTime: o.life[1] / r,
		minEmitPower: o.power[0] * r, maxEmitPower: o.power[1] * r,
		minSize: o.size[0], maxSize: o.size[1],
		manualEmitCount: o.n, gravity: (o.g || [0, 0, 0]).map((v) => v * r * r),
		colorGradients: o.c, velocityGradients: [{ timeFraction: 0, factor: 1, factor2: 1 }, { timeFraction: 1, factor: o.slow || 1, factor2: o.slow || 1 }],
		blendMode: o.add ? 2 : 1, hideDist: HIDE,
	}))
}
const around = (p, r) => ({ a: add(p, [-r, -r, -r]), b: add(p, [r, r, r]) })
const cone = (d, spread) => ({ d1: d.map((v) => v - spread), d2: d.map((v) => v + spread) })
const UP = { d1: [-0.3, 0.8, -0.3], d2: [0.3, 1.5, 0.3] }
const FLAT = { d1: [-1, 0.03, -1], d2: [1, 0.25, 1] }

// 音はカメラマンの耳に直接届ける。遠い音ほど小さく、バレットタイムの間は低くする
const hear = (name, volume, rate, p) => {
	const near = p && show && show.camPos ? clamp(1.25 - len(sub(p, show.camPos)) / 90, 0.25, 1) : 1
	const slow = show && show.rate < 1 ? 0.6 : 1
	safe(() => api.playSound(show.by, name, clamp(volume * near, 0, 1), clamp(rate * slow, 0.5, 4)))
}
const loopSound = (name, volume, rate) => {
	const p = world(show.camPos)
	return track(safe(() => api.attemptCreateAudioEntity(p[0], p[1], p[2], name, volume, { refDistance: 200, maxHearDist: 400, rate })))
}
const tuneSound = (id, volume, rate) => {
	if (id !== null) {
		safe(() => api.updateAudioEntity(id, { volume: clamp(volume, 0, 1), rate: clamp(rate, 0.5, 4) }))
	}
}
// 揺れの3段階（small / mid / huge）。ゲームの揺れと、カメラ自身の揺れを重ねる
const shake = (level, gain = 1) => {
	const s = CFG.shake[level]
	const power = clamp(s[0] * gain * CFG.camera.blastShake, 0, 1)
	show.kicks.push({ t: show.t, sec: s[1] / 1000, power: power * 1.7 })
	safe(() => api.shakePlayerCamera(show.by, power, s[1]))
}
// 衝撃の瞬間だけ画面の色を変える。元の色へは tickTint が戻す
const flash = (kind) => {
	show.flash = { color: CFG.flash[kind], until: show.t + CFG.flash.sec }
}
// その場面で1回だけ起こすこと
const once = (a, key, now, fn) => {
	if (now && !a.done[key]) {
		a.done[key] = true
		fn()
	}
}
// every 秒ごとに起こすこと
const often = (a, key, s, every, fn) => {
	if (s >= (a.next[key] || 0)) {
		a.next[key] = s + every
		fn()
	}
}

// ============================================================================
// 3. 爆発・発砲の見た目
// ============================================================================
const muzzleFlash = (p, d, scale) => {
	particles(Object.assign({ a: p, b: add(p, d, 0.25 * scale), life: [0.05, 0.1], power: [2 * scale, 7 * scale], size: [0.1 * scale, 0.3 * scale], n: 9, c: C.flash, add: true }, cone(d, 0.35)))
	particles(Object.assign({ a: p, life: [0.04, 0.07], power: [0, 0.5], size: [0.34 * scale, 0.52 * scale], n: 1, c: C.flash, add: true }, cone(d, 0.1)))
}
const tracer = (from, to, colors, speed, size) => {
	const d = norm(sub(to, from))
	const time = clamp(len(sub(to, from)) / speed, 0.06, 1.2)
	particles({ a: from, b: add(from, d, 2.6), d1: d, life: [time, time], power: [speed, speed], size: [size * 0.8, size], n: 14, c: colors, add: true })
}
// 土の爆発。黒い土の柱を高く上げ、輪のように広がる砂煙と、放物線で落ちる土くれを足す
const mudBlast = (p, s) => {
	const fire = around(p, 0.7 * s), low = around(add(p, [0, 0.2, 0]), 0.8 * s)
	particles(Object.assign({ d1: [-0.9, 0.1, -0.9], d2: [0.9, 1.5, 0.9], life: [0.18, 0.5], power: [5 * s, 13 * s], size: [0.9 * s, 2.1 * s], n: 60, c: C.fire }, fire))
	particles(Object.assign({ d1: [-0.28, 0.8, -0.28], d2: [0.28, 1.5, 0.28], life: [0.7, 1.5], power: [9 * s, 17 * s], size: [0.35 * s, 1 * s], n: 90, c: C.mud, g: [0, -20, 0] }, low))
	particles(Object.assign({ d1: [-1, 0.35, -1], d2: [1, 1.2, 1], life: [0.8, 1.5], power: [6 * s, 14 * s], size: [0.12 * s, 0.34 * s], n: 70, c: C.mud, g: [0, -22, 0] }, low))
	particles(Object.assign({ tex: "pixel_puff_6", d1: [-0.5, 0.5, -0.5], d2: [0.5, 1.4, 0.5], life: [1.2, 2.6], power: [3.5 * s, 8 * s], size: [1 * s, 2.3 * s], n: 24, c: C.black, slow: 0.25 }, fire))
	particles(Object.assign({ tex: "pixel_puff_6", d1: [-1, 0.02, -1], d2: [1, 0.2, 1], life: [0.6, 1.2], power: [5 * s, 9 * s], size: [0.6 * s, 1.4 * s], n: 26, c: C.dust, slow: 0.15 }, low))
}
// 建物や橋の爆発。火の玉、炎の柱、黒煙、がれき、火の粉
const houseBlast = (p, s, out) => {
	const c = around(p, 1.1 * s)
	const side = (k, up, wide) => ({ d1: [out[0] * k - wide, up * 0.2, out[2] * k - wide], d2: [out[0] * k + wide, up, out[2] * k + wide] })
	particles(Object.assign({ life: [0.06, 0.12], power: [0, 1], size: [3.4 * s, 5 * s], n: 2, c: C.flash, add: true }, side(0, 0.2, 0.2), around(p, 0.3)))
	particles(Object.assign({ life: [0.35, 0.95], power: [6 * s, 15 * s], size: [0.9 * s, 2.4 * s], n: 80, c: C.fire, slow: 0.3 }, side(0.7, 1.3, 0.9), c))
	particles(Object.assign({ d1: [-0.22, 0.9, -0.22], d2: [0.22, 1.6, 0.22], life: [0.6, 1.3], power: [9 * s, 17 * s], size: [0.8 * s, 2 * s], n: 56, c: C.fire, slow: 0.4 }, c))
	particles(Object.assign({ tex: "pixel_puff_6", life: [1.2, 2.6], power: [4 * s, 9 * s], size: [1.5 * s, 3.2 * s], n: 26, c: C.black, slow: 0.25 }, side(0.4, 1.5, 0.7), c))
	particles(Object.assign({ life: [0.9, 2], power: [8 * s, 21 * s], size: [0.18 * s, 0.6 * s], n: 110, c: C.rubble, g: [0, -21, 0] }, side(0.9, 1.4, 0.8), c))
	particles(Object.assign({ life: [1, 2.4], power: [5 * s, 15 * s], size: [0.08 * s, 0.2 * s], n: 60, c: C.ember, g: [0, -6, 0], add: true }, side(0.6, 1.6, 1), c))
	particles(Object.assign({ tex: "pixel_puff_6", d1: [-1, 0.02, -1], d2: [1, 0.25, 1], life: [0.8, 1.6], power: [6 * s, 11 * s], size: [1 * s, 2.2 * s], n: 28, c: C.dust, slow: 0.12 }, around([p[0] + out[0] * 2, 1.6, p[2] + out[2] * 2], 1)))
}
const boom = (p, power) => {
	hear("cannonFire1", 1 * power, 0.6, p)
	hear("firecracker2", 0.9 * power, 0.5, p)
	hear("bigDrumSwish2", 0.9 * power, 0.6, p)
}
// 燃え続ける場所。カットが変わるまで炎と黒煙を出す
const burn = (p, size) => show.fires.push({ p, size, next: 0 })
const tickFires = (s) => {
	for (const f of show.fires) {
		if (s < f.next) {
			continue
		}
		f.next = s + 0.14
		const b = { a: add(f.p, [-f.size, -0.3, -0.4 * f.size]), b: add(f.p, [f.size, 0.5, 0.4 * f.size]) }
		particles(Object.assign({ d1: [-0.2, 0.7, -0.2], d2: [0.2, 1.4, 0.2], life: [0.35, 0.8], power: [2, 4.5], size: [0.5 * f.size, 1.15 * f.size], n: 8, c: C.fire }, b))
		particles(Object.assign({ tex: "pixel_puff_6", d1: [-0.35, 0.9, -0.2], d2: [0.15, 1.5, 0.2], life: [1.8, 3.4], power: [3, 6], size: [1.1 * f.size, 2.6 * f.size], n: 4, c: C.black }, b))
	}
}
// 要塞や町から立ちのぼる、遠くの黒煙
const smokePlume = (p, size) => particles({ tex: "pixel_puff_6", a: add(p, [-size * 0.4, 0, -size * 0.4]), b: add(p, [size * 0.4, 1, size * 0.4]), d1: [-0.12, 0.9, -0.1], d2: [0.3, 1.3, 0.1], life: [4, 7], power: [2.2, 4.2], size: [size, size * 2.2], n: 3, c: C.black })
const dustRing = (p, s, colors) => particles(Object.assign({ tex: "pixel_puff_6", life: [0.6, 1.2], power: [4 * s, 9 * s], size: [0.6 * s, 1.4 * s], n: 26, c: colors || C.dust, slow: 0.15 }, FLAT, around(add(p, [0, 0.4, 0]), 0.4 * s)))
// 紫の落雷。折れ線にそって光の粒を並べる
const lightning = (p, height) => {
	let from = add(p, [rnd(-6, 6), height, rnd(-3, 3)])
	const steps = 9
	for (let i = 1; i <= steps; i++) {
		const k = i / steps
		const to = i === steps ? p : add(mix(from, p, 1 / (steps - i + 1)), [rnd(-2.2, 2.2) * (1 - k), 0, rnd(-2.2, 2.2) * (1 - k)])
		const d = sub(to, from)
		for (let j = 0; j < 4; j++) {
			const q = add(from, d, (j + 0.5) / 4)
			particles(Object.assign({ life: [0.16, 0.34], power: [0, 0.4], size: [0.7, 1.15], n: 3, c: C.bolt, add: true }, UP, around(q, 0.12)))
		}
		if (i === 4 || i === 6) { // 枝分かれ
			const side = [rnd(-1, 1), -0.6, rnd(-1, 1)]
			particles({ a: to, b: add(to, side, 0.3), d1: side, d2: side, life: [0.12, 0.22], power: [6, 26], size: [0.25, 0.45], n: 16, c: C.bolt, add: true })
		}
		from = to
	}
	particles(Object.assign({ life: [0.4, 1.1], power: [5, 14], size: [0.2, 0.55], n: 60, c: C.purple, g: [0, -9, 0] }, UP, around(p, 0.5)))
	dustRing(p, 1.1, C.purple)
	hear("zapAccent" + (1 + Math.floor(Math.random() * 2)), 1, 0.6, p)
	hear("cannonFire3", 1, 0.5, p)
	hear("hauntedHorrorImpact", 0.9, 0.7, p)
}
// 地面を広がる紫の衝撃波の輪。reach まで届く
const shockRing = (p, reach) => {
	const n = 30
	for (let i = 0; i < n; i++) {
		const a = (i / n) * Math.PI * 2
		const d = [Math.sin(a), 0, Math.cos(a)]
		const q = add(p, d, 1.2)
		particles({ a: add(q, [-0.2, 0, -0.2]), b: add(q, [0.2, 0.5, 0.2]), d1: add(d, [-0.06, 0, -0.06]), d2: add(d, [0.06, 0.12, 0.06]), life: [0.75, 1], power: [reach * 1.15, reach * 1.35], size: [0.4, 0.9], n: 7, c: C.purple, slow: 0.6 })
		if (i % 2 === 0) {
			particles({ a: q, d1: add(d, [-0.05, 0.02, -0.05]), d2: add(d, [0.05, 0.3, 0.05]), life: [0.35, 0.6], power: [reach * 1.5, reach * 2], size: [0.3, 0.6], n: 5, c: C.bolt, add: true, slow: 0.5 })
		}
	}
	particles(Object.assign({ life: [0.6, 1.3], power: [8, 20], size: [0.5, 1.4], n: 70, c: C.purple, g: [0, -12, 0] }, UP, around(p, 0.8)))
	particles(Object.assign({ life: [0.5, 1.2], power: [9, 20], size: [0.2, 0.6], n: 60, c: C.mud, g: [0, -20, 0] }, UP, around(p, 0.9)))
}
// 弓兵の群れが放つ矢の雨。from から to のあたりへ、山なりに降る
const arrowRain = (from, to, n) => {
	const time = 1.35, g = 16
	for (let i = 0; i < n; i++) {
		const a = add(from, [rnd(-5, 5), rnd(1.4, 2), rnd(-2, 2)]), b = add(to, [rnd(-7, 7), 0, rnd(-3, 3)])
		const v = [(b[0] - a[0]) / time, (b[1] - a[1]) / time + 0.5 * g * time, (b[2] - a[2]) / time]
		const speed = len(v), d = norm(v)
		particles({ a, b: add(a, d, 0.9), d1: d, life: [time, time], power: [speed, speed], size: [0.13, 0.17], n: 7, c: C.arrow, g: [0, -g, 0] })
	}
	hear("bow", 0.9, rnd(0.8, 1.1), from)
}
// 空から舞い落ちる雪や灰
const fallAround = (p, colors, n) => particles({ a: add(p, [-16, 5, -16]), b: add(p, [16, 13, 16]), d1: [-0.4, -1, -0.3], d2: [0.3, -0.7, 0.3], life: [3, 5], power: [1.6, 3], size: [0.07, 0.17], n, c: colors })

// ============================================================================
// 4. セットの設計図
// ============================================================================
// 砲弾の穴 [x, z, 半径, 深さ]（要塞の前の荒野）
const CRATERS = [
	[-9, 2, 3, 2], [7, 7, 3.2, 2], [-20, 9, 3.4, 2], [19, 1, 2.8, 1], [-3, 17, 3.2, 2], [14, 20, 3.4, 2], [-30, -1, 2.8, 1], [30, 12, 3.2, 2],
	[-15, 26, 3, 2], [4, 29, 2.8, 1], [26, 28, 3, 2], [-34, 20, 3, 2], [37, 1, 2.6, 1], [-26, 34, 2.6, 1],
]
const KING_HILL = { x: 0, z: 40, r: 13, h: 9 }
const craterTop = (x, z) => {
	for (const c of CRATERS) {
		const d = Math.sqrt((x + 0.5 - c[0]) * (x + 0.5 - c[0]) + (z + 0.5 - c[1]) * (z + 0.5 - c[1]))
		if (d < c[2] * 0.55) {
			return -c[3]
		}
		if (d < c[2]) {
			return -1
		}
	}
	return 0
}
const hillTop = (x, z) => {
	const d = Math.sqrt((x - KING_HILL.x) * (x - KING_HILL.x) + (z - KING_HILL.z) * (z - KING_HILL.z))
	return Math.max(0, Math.round(KING_HILL.h * (1 - smooth((d - 3) / (KING_HILL.r - 3)))))
}
// いまのセットで足をつく高さ。穴のふちで急に落ちないよう、まわりとならす
const NEAR5 = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]
const footY = (x, z) => {
	if (!show || show.set !== "F") {
		return 1
	}
	let sum = 0
	for (const o of NEAR5) {
		sum += craterTop(Math.floor(x + o[0]), Math.floor(z + o[1])) + hillTop(x + o[0], z + o[1])
	}
	return 1 + sum / 5
}

// 町の建物。空爆で壊れるのは cottage・bakery・inn の3棟。out は通りの側
const HOUSES = {
	cottage: { x: [-18, -8], z: [-21, -11], h: 8, out: [1, 0, 0] },
	bakery: { x: [8, 18], z: [-20, -10], h: 9, out: [-1, 0, 0] },
	inn: { x: [-24, -13], z: [3, 14], h: 12, out: [1, 0, 0] },
	shop: { x: [13, 24], z: [3, 14], h: 9, out: [-1, 0, 0] },
}
// 壊れることがある範囲（セットの中心から見た位置）。この外側のブロックは決して壊さない
const ZONES = Object.keys(HOUSES).map((k) => {
	const h = HOUSES[k]
	return { set: "B", x: [h.x[0] - 4, h.x[1] + 4], y: [1, h.h + 7], z: [h.z[0] - 4, h.z[1] + 4] }
}).concat([
	{ set: "E", x: [-9, 9], y: [-7, 12], z: [-25, 25] },
	{ set: "F", x: [-22, 22], y: [1, 14], z: [-18, -7] },
]).map((q) => {
	const o = SETS[q.set].at
	return { set: q.set, x: q.x.map((v) => v + o[0]), y: q.y.map((v) => v + o[1]), z: q.z.map((v) => v + o[2]) }
})
const inAnyZone = (x, y, z) => ZONES.some((q) => x >= q.x[0] && x <= q.x[1] && y >= q.y[0] && y <= q.y[1] && z >= q.z[0] && z <= q.z[1])
// 原点から見たマスの番号
const cellKey = (x, y, z) => (x + 512) * 1048576 + (y + 64) * 2048 + (z + 512)

const plan = { jobs: [], map: new Map(), step: 0 } // 設計図。重いので、1tick に1セットずつ作る
const kit = (name) => {
	const o = SETS[name].at
	const fill = (x1, y1, z1, x2, y2, z2, block) => {
		const a = [Math.min(x1, x2) + o[0], Math.min(y1, y2) + o[1], Math.min(z1, z2) + o[2]]
		const b = [Math.max(x1, x2) + o[0], Math.max(y1, y2) + o[1], Math.max(z1, z2) + o[2]]
		plan.jobs.push({ a, b, block })
		for (const q of ZONES) {
			if (q.set !== name || b[0] < q.x[0] || a[0] > q.x[1] || b[1] < q.y[0] || a[1] > q.y[1] || b[2] < q.z[0] || a[2] > q.z[1]) {
				continue
			}
			for (let x = Math.max(a[0], q.x[0]); x <= Math.min(b[0], q.x[1]); x++) {
				for (let z = Math.max(a[2], q.z[0]); z <= Math.min(b[2], q.z[1]); z++) {
					for (let y = Math.max(a[1], q.y[0]); y <= Math.min(b[1], q.y[1]); y++) {
						if (block === "Air") {
							plan.map.delete(cellKey(x, y, z))
						} else {
							plan.map.set(cellKey(x, y, z), block)
						}
					}
				}
			}
		}
	}
	const k = {
		fill, dot: (x, y, z, block) => fill(x, y, z, x, y, z, block),
		walls: (x1, y1, z1, x2, y2, z2, block) => {
			fill(x1, y1, z1, x2, y2, z1, block)
			fill(x1, y1, z2, x2, y2, z2, block)
			fill(x1, y1, z1, x1, y2, z2, block)
			fill(x2, y1, z1, x2, y2, z2, block)
		},
		// 上を空にしてから土台を敷く
		clear: (from) => {
			const b = SETS[name].box
			for (let y = from; y <= b.y[1]; y += 7) {
				plan.jobs.push({ a: [b.x[0] + o[0], y + o[1], b.z[0] + o[2]], b: [b.x[1] + o[0], Math.min(b.y[1], y + 6) + o[1], b.z[1] + o[2]], block: "Air" })
			}
		},
		// セットの端を隠す丘
		hill: (x1, z1, x2, z2, height, blocks) => {
			for (let x = x1; x <= x2; x += 3) {
				for (let z = z1; z <= z2; z += 3) {
					const h = Math.round(height(x + 1, z + 1) + hash(x, z, 9) * 2)
					if (h > 0) {
						fill(x, 1, z, Math.min(x + 2, x2), h, Math.min(z + 2, z2), blocks[Math.floor(hash(x, z, 5) * blocks.length)])
					}
				}
			}
		},
		// 地面の色をまだらにする
		speckle: (n, x, z, blocks, seed) => {
			for (let i = 0; i < n; i++) {
				const px = Math.floor(lerp(x[0], x[1] - 3, hash(i, seed))), pz = Math.floor(lerp(z[0], z[1] - 3, hash(i, seed + 1)))
				fill(px, 0, pz, px + Math.floor(hash(i, seed + 2) * 4), 0, pz + Math.floor(hash(i, seed + 3) * 4), blocks[Math.floor(hash(i, seed + 4) * blocks.length)])
			}
		},
		tree: (x, z, h, log, leaf) => {
			fill(x, 1, z, x, h, z, log)
			fill(x - 2, h - 1, z - 1, x + 2, h, z + 1, leaf)
			fill(x - 1, h - 1, z - 2, x + 1, h, z + 2, leaf)
			fill(x - 1, h + 1, z - 1, x + 1, h + 1, z + 1, leaf)
			fill(x, h + 2, z, x, h + 2, z, leaf)
		},
		deadTree: (x, z, h) => {
			fill(x, 1, z, x, h, z, "Barkless Cedar Log")
			fill(x, h - 1, z - 2, x, h - 1, z - 1, "Barkless Cedar Log")
			fill(x + 1, h - 2, z, x + 2, h - 2, z, "Barkless Cedar Log")
		},
	}
	return k
}

// ===== セットA：司令室。地下の広い部屋の中央に、作戦机がある =====
const buildA = () => {
	const k = kit("A")
	const { fill, dot } = k
	fill(-16, -2, -14, 16, 23, 14, "Darkstone Bricks")
	fill(-14, 1, -12, 14, 21, 12, "Air")
	fill(-14, 0, -12, 14, 0, 12, "Smooth Darkstone")
	fill(-12, 0, -10, 12, 0, 10, "Blue Wool")
	fill(-11, 0, -9, 11, 0, 9, "Smooth Darkstone")
	for (const x of [-14, -7, 7, 14]) { // 柱と明かり
		for (const z of [-12, 12]) {
			fill(x, 1, z, x, 21, z, "Engraved Darkstone")
			for (const y of [5, 11, 17]) {
				dot(x, y, z, "Glow Lamp")
			}
		}
	}
	for (const z of [-6, 0, 6]) {
		for (const x of [-14, 14]) {
			fill(x, 1, z, x, 21, z, "Engraved Darkstone")
			dot(x, 5, z, "Glow Lamp")
			dot(x, 13, z, "Glow Lamp")
		}
	}
	for (const x of [-11, -3, 3, 11]) { // 壁の軍旗
		fill(x - 1, 6, 12, x + 1, 13, 12, "Blue Wool")
		fill(x, 8, 12, x, 11, 12, "White Wool")
		fill(x - 1, 10, 12, x + 1, 10, 12, "White Wool")
	}
	for (const x of [-10, 0, 10]) { // 壁ぎわの通信機
		fill(x - 2, 1, -12, x + 2, 2, -12, "Gray Concrete")
		fill(x - 2, 3, -12, x + 2, 4, -12, "Black Concrete")
		fill(x - 1, 3, -12, x + 1, 4, -12, x === 0 ? "Light Blue Neon" : "Green Neon")
	}
	fill(-10, 1, -7, 10, 3, 7, "Cedar Wood Planks") // 作戦机。上に大陸のミニチュアが載る
	fill(-10, 3, -7, 10, 3, 7, "Pine Wood Planks")
	fill(-9, 1, -7, 9, 1, -7, "Dark Red Brick")
}

// ===== セットB：平和な国境の町 =====
const buildB = () => {
	const k = kit("B")
	const { fill, dot, walls } = k
	k.clear(1)
	fill(-38, -3, -36, 38, -1, 38, "Dirt")
	fill(-38, 0, -36, 38, 0, 38, "Grass Block")
	const STONES = ["Stone Bricks", "Messy Stone", "Andesite Bricks", "Smooth Andesite"]
	fill(-5, 0, -36, 5, 0, 20, "Stone Bricks") // 石畳の大通り
	fill(-34, 0, 6, 34, 0, 10, "Stone Bricks")
	for (let i = 0; i < 150; i++) {
		const x = Math.floor(lerp(-4, 4, hash(i, 41))), z = Math.floor(lerp(-36, 20, hash(i, 42)))
		fill(x, 0, z, Math.min(4, x + Math.floor(hash(i, 43) * 3)), 0, z, STONES[Math.floor(hash(i, 44) * 4)])
	}
	for (const x of [-5, 5]) {
		fill(x, 0, -36, x, 0, -3, "Smooth Stone")
	}
	for (let z = -4; z <= 20; z++) { // 丸い中央広場
		const w = Math.floor(Math.sqrt(Math.max(0, 144 - (z - 8) * (z - 8))))
		if (w > 0) {
			fill(-w, 0, z, w, 0, z, "Andesite Bricks")
			const inner = Math.floor(Math.sqrt(Math.max(0, 81 - (z - 8) * (z - 8))))
			if (inner > 0) {
				fill(-inner, 0, z, inner, 0, z, "Granite Bricks")
				const core = Math.floor(Math.sqrt(Math.max(0, 36 - (z - 8) * (z - 8))))
				if (core > 0) {
					fill(-core, 0, z, core, 0, z, "Diorite Bricks")
				}
			}
		}
	}
	// 噴水
	fill(-3, 1, 5, 3, 1, 11, "Stone Bricks")
	fill(-2, 1, 6, 2, 1, 10, "Water")
	for (const c of [[-3, 5], [-3, 11], [3, 5], [3, 11]]) {
		dot(c[0], 1, c[1], "Air")
	}
	fill(0, 1, 8, 0, 3, 8, "Block of Quartz")
	dot(0, 4, 8, "Glow Lamp")

	// 階ごとに床と窓と家具がある建物。壊れたときに中の部屋が見える
	const house = (h, o) => {
		const x1 = h.x[0], x2 = h.x[1], z1 = h.z[0], z2 = h.z[1]
		walls(x1, 1, z1, x2, h.h, z2, o.wall)
		fill(x1 + 1, 0, z1 + 1, x2 - 1, 0, z2 - 1, o.floor)
		walls(x1, 1, z1, x2, 1, z2, o.foot)
		for (let y = 0; y < h.h - 2; y += 4) {
			if (y > 0) {
				fill(x1 + 1, y, z1 + 1, x2 - 1, y, z2 - 1, o.floor)
				walls(x1, y, z1, x2, y, z2, o.trim)
			}
			for (let x = x1 + 2; x + 1 < x2; x += 4) {
				fill(x, y + 2, z1, x + 1, y + 3, z1, o.glass)
				fill(x, y + 2, z2, x + 1, y + 3, z2, o.glass)
			}
			for (let z = z1 + 2; z + 1 < z2; z += 3) {
				fill(x1, y + 2, z, x1, y + 3, z + 1, o.glass)
				fill(x2, y + 2, z, x2, y + 3, z + 1, o.glass)
			}
			fill(x1 + 4, y + 1, z1 + 1, x1 + 4, y + 3, z1 + 3, "White Baked Clay") // 間仕切り・机・棚・寝台
			fill(x2 - 3, y + 1, z2 - 4, x2 - 3, y + 1, z2 - 2, o.furniture)
			fill(x1 + 2, y + 1, z2 - 2, x1 + 3, y + 1, z2 - 1, "Red Wool")
			fill(x1 + 1, y + 1, z1 + 1, x1 + 1, y + 2, z1 + 2, o.furniture)
			dot(x2 - 2, y + 3, z1 + 2, "Dim Lamp On")
		}
		for (const c of [[x1, z1], [x1, z2], [x2, z1], [x2, z2]]) {
			fill(c[0], 1, c[1], c[0], h.h, c[1], o.trim)
		}
		fill(x1, h.h, z1, x2, h.h, z2, o.trim)
		const face = h.out[0] > 0 ? x2 : x1, mid = Math.floor((z1 + z2) / 2) // 通り側の扉
		fill(face, 1, mid, face, 2, mid + 1, "Cedar Wood Planks")
	}
	// 棟が z 方向の三角屋根
	const gable = (h, roof, wall) => {
		const w = h.x[1] - h.x[0], n = Math.floor(w / 2) + 1
		for (let i = 0; i <= n; i++) {
			const l = h.x[0] - 1 + i, r = h.x[1] + 1 - i
			if (l > r) {
				break
			}
			fill(l, h.h + 1 + i, h.z[0] - 1, l, h.h + 1 + i, h.z[1] + 1, roof)
			fill(r, h.h + 1 + i, h.z[0] - 1, r, h.h + 1 + i, h.z[1] + 1, roof)
			if (l + 1 <= r - 1 && i > 0) {
				fill(l + 1, h.h + i, h.z[0], r - 1, h.h + i, h.z[0], wall)
				fill(l + 1, h.h + i, h.z[1], r - 1, h.h + i, h.z[1], wall)
			}
		}
	}
	const H = HOUSES
	house(H.cottage, { wall: "White Baked Clay", trim: "Cedar Wood Planks", foot: "Messy Stone", floor: "Pine Wood Planks", glass: "Light Blue Glass", furniture: "Maple Wood Planks" })
	gable(H.cottage, "Dark Red Brick", "White Baked Clay")
	fill(-15, 9, -13, -14, 15, -12, "Bricks") // 煙突
	house(H.bakery, { wall: "Yellow Baked Clay", trim: "Pine Wood Planks", foot: "Bricks", floor: "Maple Wood Planks", glass: "Glass", furniture: "Cedar Wood Planks" })
	gable(H.bakery, "Orange Baked Clay", "Yellow Baked Clay")
	for (let z = -20; z <= -10; z++) { // パン屋の日よけ
		fill(6, 4, z, 7, 4, z, z % 2 === 0 ? "Red Wool" : "White Wool")
	}
	fill(7, 1, -19, 7, 1, -17, "Hay Bale")
	house(H.inn, { wall: "Bricks", trim: "Sandstone Bricks", foot: "Stone Bricks", floor: "Pine Wood Planks", glass: "Light Blue Glass", furniture: "Maple Wood Planks" })
	gable(H.inn, "Gray Concrete", "Bricks")
	fill(-12, 4, 5, -12, 4, 12, "Sandstone Bricks") // 宿屋のバルコニー
	fill(-12, 5, 5, -12, 5, 12, "Cedar Wood Planks")
	house(H.shop, { wall: "Sandstone Bricks", trim: "Cedar Wood Planks", foot: "Stone Bricks", floor: "Maple Wood Planks", glass: "Glass", furniture: "Crate" })
	gable(H.shop, "Blue Concrete", "Sandstone Bricks")
	for (let z = 3; z <= 14; z++) {
		fill(11, 4, z, 12, 4, z, z % 2 === 0 ? "Blue Wool" : "White Wool")
	}
	// 奥の町役場と時計塔（壊れない背景）
	walls(-10, 1, 25, 10, 9, 34, "Sandstone Bricks")
	fill(-11, 10, 24, 11, 10, 35, "Smooth Sandstone")
	for (let i = 0; i < 4; i++) {
		fill(-10 + i * 2, 11 + i, 25 + i, 10 - i * 2, 11 + i, 34 - i, "Dark Red Brick")
	}
	for (let x = -9; x <= 9; x += 3) {
		fill(x, 1, 23, x, 9, 23, "Block of Quartz")
		if (x < 9) {
			fill(x + 1, 3, 25, x + 2, 5, 25, "Light Blue Glass")
			fill(x + 1, 7, 25, x + 2, 8, 25, "Light Blue Glass")
		}
	}
	fill(-10, 10, 22, 10, 10, 24, "Smooth Sandstone")
	fill(-1, 1, 25, 1, 4, 25, "Cedar Wood Planks")
	fill(-3, 11, 24, 3, 18, 30, "Sandstone Bricks")
	fill(-4, 19, 23, 4, 19, 31, "Smooth Sandstone")
	fill(-3, 20, 24, 3, 20, 30, "Dark Red Brick")
	fill(-2, 21, 25, 2, 22, 29, "Dark Red Brick")
	fill(-1, 23, 26, 1, 24, 28, "Dark Red Brick")
	fill(-1, 14, 24, 1, 16, 24, "White Concrete")
	fill(0, 15, 24, 0, 16, 24, "Black Concrete")
	// 背景の家
	const back = (x1, z1, x2, z2, h, wall, roof) => {
		walls(x1, 1, z1, x2, h, z2, wall)
		for (let y = 2; y + 1 < h; y += 4) {
			for (let x = x1 + 2; x + 1 < x2; x += 3) {
				fill(x, y, z1, x + 1, y + 1, z1, "Light Blue Glass")
				fill(x, y, z2, x + 1, y + 1, z2, "Light Blue Glass")
			}
			for (let z = z1 + 2; z + 1 < z2; z += 3) {
				fill(x1, y, z, x1, y + 1, z + 1, "Light Blue Glass")
				fill(x2, y, z, x2, y + 1, z + 1, "Light Blue Glass")
			}
		}
		gable({ x: [x1, x2], z: [z1, z2], h }, roof, wall)
		fill(x1, h, z1, x2, h, z2, "Pine Wood Planks")
	}
	back(-25, -34, -15, -26, 7, "Light Gray Baked Clay", "Blue Concrete")
	back(15, -34, 25, -25, 8, "Orange Baked Clay", "Gray Concrete")
	back(-33, -22, -24, -12, 8, "Yellow Baked Clay", "Dark Red Brick")
	back(24, -22, 33, -12, 7, "White Baked Clay", "Dark Red Brick")
	back(-32, 20, -21, 31, 9, "Sandstone Bricks", "Gray Concrete")
	back(20, 20, 32, 31, 8, "Light Gray Baked Clay", "Orange Baked Clay")
	// 街灯・街路樹・屋台・ベンチ・花
	for (const p of [[-6, -31], [6, -31], [-6, -6], [6, -6], [-9, 17], [9, 17]]) {
		fill(p[0], 1, p[1], p[0], 4, p[1], "Black Concrete")
		dot(p[0], 5, p[1], "Glow Lamp")
		dot(p[0], 6, p[1], "Black Concrete")
	}
	for (const p of [[-12, -5, 5], [12, -5, 5], [-10, 20, 5], [10, 20, 5], [-21, -3, 6], [21, -3, 6], [-28, 12, 6], [29, 13, 6], [-30, -29, 6], [30, -29, 6]]) {
		k.tree(p[0], p[1], p[2], "Maple Log", "Maple Leaves")
	}
	for (const p of [[-11, -1, "Red Wool"], [11, -1, "Yellow Wool"]]) { // 市場の屋台
		const x = p[0], z = p[1]
		fill(x - 1, 1, z, x + 1, 1, z, "Pine Wood Planks")
		fill(x - 1, 2, z, x - 1, 3, z, "Cedar Wood Planks")
		fill(x + 1, 2, z, x + 1, 3, z, "Cedar Wood Planks")
		fill(x - 1, 4, z - 1, x + 1, 4, z + 1, p[2])
		fill(x, 4, z - 1, x, 4, z + 1, "White Wool")
	}
	fill(-7, 1, 12, -7, 1, 14, "Pine Wood Planks")
	fill(7, 1, 12, 7, 1, 14, "Pine Wood Planks")
	const FLOWERS = ["Red Tulip", "Pink Tulip", "White Tulip", "Orange Tulip"]
	for (let i = 0; i < 90; i++) {
		const x = Math.floor(lerp(-33, 33, hash(i, 51))), z = Math.floor(lerp(-32, 34, hash(i, 52)))
		if (Math.abs(x) > 6 && (Math.abs(x) > 13 || z < -4 || z > 21) && Math.abs(z - 8) > 3 && !(Math.abs(x) < 26 && (z > -36 && z < -8 || z > 1 && z < 36)) && !(Math.abs(x) > 19 && Math.abs(x) < 35 && (z > -24 && z < -10 || z > 18 && z < 33))) {
			dot(x, 1, z, FLOWERS[i % 4])
		}
	}
	const GREEN = ["Grass Block", "Grass Block", "Green Concrete"]
	k.hill(-38, -36, -35, 38, (x) => 3 + (-34 - x) * 1.2, GREEN)
	k.hill(35, -36, 38, 38, (x) => 3 + (x - 34) * 1.2, GREEN)
	k.hill(-34, 36, 34, 38, () => 5, GREEN)
	k.hill(-34, -36, -7, -35, () => 5, GREEN)
	k.hill(7, -36, 34, -35, () => 5, GREEN)
	for (const p of [[-36, -26], [-36, -8], [-36, 9], [-36, 27], [36, -28], [36, -10], [36, 8], [36, 26]]) {
		fill(p[0], 5, p[1], p[0], 11, p[1], "Pine Log")
		for (let i = 0; i < 4; i++) {
			const r = 3 - Math.floor(i * 0.8)
			fill(p[0] - r, 8 + i * 2, p[1] - r, p[0] + r, 8 + i * 2, p[1] + r, "Pine Leaves")
		}
		fill(p[0], 15, p[1], p[0], 16, p[1], "Pine Leaves")
	}
}

// ===== セットC：北の暗黒城。長い石段の上に玉座、左右に城門 =====
const STAIR_Z = -16 // 石段の始まり。2ブロック進むごとに1段上がる
const THRONE_Y = 14 // 玉座の前に立つ高さ
const GATE_X = 14 // 左右の城門の中心
const buildC = () => {
	const k = kit("C")
	const { fill, dot } = k
	k.clear(1)
	fill(-32, -3, -35, 32, 0, 30, "Packed Snow")
	k.speckle(90, [-32, 32], [-35, 6], ["Snowy Messy Stone", "Packed Snow", "Darkstone"], 61)
	for (let z = -35; z < STAIR_Z; z++) { // 石段へ続く黒い道
		fill(-5, 0, z, 5, 0, z, hash(z, 62) < 0.5 ? "Darkstone Bricks" : "Cracked Darkstone Bricks")
	}
	for (const x of [-GATE_X, GATE_X]) {
		fill(x - 3, 0, -20, x + 3, 0, 26, "Cracked Darkstone Bricks")
	}
	// 城壁
	fill(-31, 1, 8, 31, 16, 12, "Darkstone Bricks")
	fill(-31, 1, 7, 31, 2, 7, "Molten Darkstone Bricks")
	fill(-31, 13, 7, -10, 13, 7, "Obsidian")
	fill(10, 13, 7, 31, 13, 7, "Obsidian")
	for (let x = -31; x <= 31; x += 2) {
		if (Math.abs(x) > 9) { // 玉座の前は、王を見上げるカメラのために空けておく
			fill(x, 17, 8, x, 18, 8, "Obsidian")
		}
	}
	for (const x of [-30, -24, -18, -12, 12, 18, 24, 30]) { // 壁の柱と、紫の細い明かり
		fill(x, 1, 6, x, 15, 7, "Obsidian")
		fill(x, 5, 6, x, 9, 6, "Purple Neon")
	}
	for (let i = 0; i < 60; i++) {
		const x = Math.floor(lerp(-30, 29, hash(i, 63))), y = 3 + Math.floor(hash(i, 64) * 10)
		fill(x, y, 8, x + Math.floor(hash(i, 65) * 3), y, 8, hash(i, 66) < 0.4 ? "Magma" : "Cracked Darkstone Bricks")
	}
	// 城門と、軍勢が待つ通路
	for (const x of [-GATE_X, GATE_X]) {
		fill(x - 6, 1, 13, x + 6, 11, 28, "Darkstone Bricks")
		fill(x - 5, 1, 6, x + 5, 12, 7, "Obsidian")
		fill(x - 3, 1, 6, x + 3, 9, 26, "Air")
		fill(x - 3, 1, 27, x + 3, 9, 27, "Black Concrete")
		fill(x - 4, 1, 5, x - 4, 10, 5, "Purple Neon")
		fill(x + 4, 1, 5, x + 4, 10, 5, "Purple Neon")
		fill(x - 4, 10, 5, x + 4, 10, 5, "Purple Neon")
		fill(x - 1, 11, 5, x + 1, 12, 5, "Obsidian")
		dot(x, 13, 5, "Magma")
		for (const z of [14, 20, 26]) {
			dot(x - 3, 8, z, "Purple Neon")
			dot(x + 3, 8, z, "Purple Neon")
		}
	}
	// 四隅の塔
	for (const x of [-27, 27]) {
		fill(x - 4, 1, 4, x + 4, 22, 14, "Darkstone Bricks")
		fill(x - 5, 20, 3, x + 5, 21, 15, "Obsidian")
		for (let i = 0; i < 5; i++) {
			fill(x - 4 + i, 23 + i * 3, 4 + i, x + 4 - i, 25 + i * 3, 14 - i, i % 2 === 0 ? "Obsidian" : "Darkstone Bricks")
		}
		for (const y of [6, 13, 24]) {
			fill(x - 1, y, 3, x + 1, y + 3, 3, "Obsidian")
			fill(x, y, 3, x, y + 3, 3, "Purple Neon")
		}
	}
	// 長い石段
	for (let i = 0; i < 13; i++) {
		const z = STAIR_Z + i * 2
		fill(-5, 1, z, 5, i + 1, 12, i % 2 === 0 ? "Smooth Darkstone" : "Darkstone Bricks")
		fill(-1, i + 1, z, 1, i + 1, z + 1, "Purple Wool")
		fill(-7, 1, z, -6, i + 2, z + 1, "Obsidian")
		fill(6, 1, z, 7, i + 2, z + 1, "Obsidian")
		if (i % 3 === 1) {
			for (const x of [-7, 7]) {
				fill(x, i + 3, z, x, i + 4, z, "Obsidian")
				dot(x, i + 5, z, "Purple Neon")
				dot(x, i + 3, z + 1, "Magma")
			}
		}
	}
	// 玉座の間
	fill(-9, 1, 10, 9, THRONE_Y - 1, 24, "Darkstone Bricks")
	fill(-8, THRONE_Y - 1, 10, 8, THRONE_Y - 1, 22, "Smooth Darkstone")
	fill(-1, THRONE_Y - 1, 10, 1, THRONE_Y - 1, 17, "Purple Wool")
	fill(-9, 17, 10, 9, 18, 24, "Air")
	fill(-9, THRONE_Y, 8, 9, 16, 20, "Air")
	fill(-3, THRONE_Y, 18, 3, THRONE_Y, 21, "Obsidian")
	fill(-2, THRONE_Y + 1, 19, 2, THRONE_Y + 1, 21, "Obsidian")
	fill(-3, THRONE_Y + 1, 18, -3, THRONE_Y + 3, 21, "Obsidian")
	fill(3, THRONE_Y + 1, 18, 3, THRONE_Y + 3, 21, "Obsidian")
	fill(-3, THRONE_Y + 1, 21, 3, THRONE_Y + 11, 22, "Obsidian")
	fill(-1, THRONE_Y + 3, 21, 1, THRONE_Y + 9, 21, "Purple Neon")
	fill(-4, THRONE_Y + 1, 21, -4, THRONE_Y + 13, 22, "Darkstone Bricks")
	fill(4, THRONE_Y + 1, 21, 4, THRONE_Y + 13, 22, "Darkstone Bricks")
	// 玉座の後ろにそびえる城の本体と、紫の光の輪
	for (let i = 0; i < 6; i++) {
		fill(-9 + i, i * 6 + 1, 24, 9 - i, i * 6 + 6, 29, i % 2 === 0 ? "Darkstone Bricks" : "Obsidian")
	}
	for (let i = 0; i < 40; i++) {
		const a = (i / 40) * Math.PI * 2
		dot(Math.round(Math.sin(a) * 6), Math.round(THRONE_Y + 10 + Math.cos(a) * 6), 23, "Purple Neon")
	}
	for (const x of [-8, 8]) {
		fill(x, THRONE_Y, 11, x, THRONE_Y + 6, 11, "Obsidian")
		dot(x, THRONE_Y + 7, 11, "Purple Neon")
	}
	// 雪原に突き出た黒い岩と枯れ木
	for (const p of [[-21, -24, 6], [-26, -12, 8], [-11, -29, 4], [22, -22, 7], [27, -10, 9], [10, -31, 5], [-22, -4, 5], [23, -3, 5]]) {
		fill(p[0], 1, p[1], p[0] + 1, p[2], p[1] + 1, "Obsidian")
		fill(p[0] - 1, 1, p[1], p[0] - 1, Math.floor(p[2] * 0.6), p[1] + 1, "Darkstone")
		fill(p[0], 1, p[1] - 1, p[0] + 1, Math.floor(p[2] * 0.4), p[1] - 1, "Darkstone")
	}
	for (const p of [[-17, -18, 6], [18, -29, 6], [-28, -22, 5], [28, -26, 6], [-9, -21, 4]]) {
		k.deadTree(p[0], p[1], p[2])
	}
	const WHITE = ["Packed Snow", "Packed Snow", "Snowy Messy Stone"]
	k.hill(-32, -35, -30, 3, () => 6, WHITE)
	k.hill(30, -35, 32, 3, () => 6, WHITE)
	k.hill(-32, 16, -22, 30, () => 12, WHITE)
	k.hill(22, 16, 32, 30, () => 12, WHITE)
}

// ===== セットD：空軍基地。滑走路は z 方向に60ブロック =====
const buildD = () => {
	const k = kit("D")
	const { fill, dot, walls } = k
	k.clear(1)
	fill(-30, -3, -44, 30, -1, 44, "Dirt")
	fill(-30, 0, -44, 30, 0, 44, "Grass Block")
	fill(-26, 0, -36, 22, 0, 24, "Light Gray Concrete") // 駐機場
	for (let x = -26; x <= 20; x += 8) {
		fill(x, 0, -36, x, 0, 24, "Smooth Stone")
	}
	fill(-6, 0, -36, 6, 0, 36, "Gray Concrete") // 滑走路
	fill(-6, 0, -36, -6, 0, 36, "White Concrete")
	fill(6, 0, -36, 6, 0, 36, "White Concrete")
	for (let z = -24; z <= 24; z += 6) {
		fill(0, 0, z, 0, 0, z + 2, "White Concrete")
	}
	for (const z of [-34, 31]) {
		for (let x = -4; x <= 4; x += 2) {
			fill(x, 0, z, x, 0, z + 3, "White Concrete")
		}
	}
	for (let x = -6; x <= 6; x += 2) { // 両端の赤い誘導灯
		dot(x, 0, -37, "Red Neon")
		dot(x, 0, 37, "Red Neon")
		dot(x, 0, -30, "Red Neon")
		dot(x, 0, 30, "Red Neon")
	}
	for (let z = -36; z <= 36; z += 6) {
		dot(-7, 0, z, "White Neon")
		dot(7, 0, z, "White Neon")
	}
	// 丸屋根の格納庫。滑走路の側が開いている
	for (const z of [-24, -4]) {
		for (let i = 0; i < 14; i++) {
			const h = Math.round(4 + 6 * Math.sqrt(Math.max(0, 1 - ((i - 6.5) / 7.5) * ((i - 6.5) / 7.5))))
			fill(-28, 1, z + i, -15, h, z + i, "Light Gray Concrete")
			fill(-27, 1, z + i, -15, h - 1, z + i, i === 0 || i === 13 ? "Gray Concrete" : "Air")
		}
		fill(-28, 1, z + 1, -28, 8, z + 12, "Gray Concrete")
		fill(-27, 9, z + 6, -15, 9, z + 7, "White Neon")
		fill(-26, 1, z + 2, -24, 2, z + 4, "Crate")
		fill(-26, 1, z + 10, -25, 3, z + 11, "Green Concrete")
	}
	// 管制塔
	fill(13, 1, 4, 19, 13, 10, "White Concrete")
	fill(13, 5, 4, 19, 5, 10, "Blue Concrete")
	fill(13, 11, 4, 19, 11, 10, "Blue Concrete")
	fill(15, 2, 3, 17, 3, 4, "Light Blue Glass")
	fill(12, 14, 3, 20, 14, 11, "Gray Concrete")
	walls(12, 15, 3, 20, 17, 11, "Cyan Glass")
	fill(13, 15, 4, 19, 17, 10, "Air")
	fill(11, 18, 2, 21, 18, 12, "Gray Concrete")
	fill(16, 19, 7, 16, 23, 7, "Black Concrete")
	dot(16, 24, 7, "Red Neon")
	fill(14, 19, 5, 15, 20, 6, "White Concrete")
	// 兵舎・燃料・コンテナ・レーダー
	walls(13, 1, -24, 24, 5, -14, "Sandstone Bricks")
	fill(12, 6, -25, 25, 6, -13, "Green Concrete")
	fill(13, 7, -22, 24, 7, -16, "Green Concrete")
	for (let z = -22; z <= -16; z += 3) {
		fill(13, 2, z, 13, 3, z + 1, "Light Blue Glass")
	}
	for (const z of [-6, -2]) {
		fill(16, 1, z, 22, 3, z + 2, "Block of Iron")
		fill(16, 2, z, 22, 2, z + 2, "Red Concrete")
	}
	fill(12, 1, 16, 15, 3, 18, "Green Concrete")
	fill(17, 1, 15, 20, 3, 17, "Orange Concrete")
	fill(17, 4, 15, 20, 5, 17, "Blue Concrete")
	fill(-20, 1, 18, -20, 6, 18, "Gray Concrete")
	fill(-22, 6, 17, -18, 9, 17, "White Concrete")
	fill(-21, 7, 16, -19, 8, 16, "Light Gray Concrete")
	const GREEN = ["Grass Block", "Green Concrete", "Grass Block"]
	k.hill(-30, -44, -29, 44, () => 4, GREEN)
	k.hill(27, -44, 30, 44, () => 5, GREEN)
	k.hill(-28, -44, -10, -42, () => 5, GREEN)
	k.hill(10, -44, 28, -42, () => 5, GREEN)
	for (const p of [[-24, 30], [-17, 36], [-13, 41], [15, 28], [20, 36], [13, 41], [24, 24], [-26, 40]]) {
		k.tree(p[0], p[1], 6, "Pine Log", "Pine Leaves")
	}
}

// ===== セットE：国境の巨大橋と渓谷。橋は z 方向 =====
const buildE = () => {
	const k = kit("E")
	const { fill, dot } = k
	const FLOOR = -15
	k.clear(FLOOR + 1)
	const LAYERS = [[-17, -13, "Brown Baked Clay"], [-12, -10, "Red Sandstone"], [-9, -7, "Orange Baked Clay"], [-6, -4, "Smooth Red Sandstone"], [-3, -1, "Red Sandstone"], [0, 0, "Red Sand"]]
	fill(-36, -17, -42, 36, FLOOR, 42, "Brown Baked Clay")
	fill(-30, FLOOR, -5, 30, FLOOR, 5, "Water") // 谷底の川
	for (let x = -36; x <= 36; x += 3) { // 段々に広がる崖
		const closed = Math.abs(x + 1) > 30
		LAYERS.forEach((l, i) => {
			const wide = 17 + i * 1.6
			const n = Math.round(wide + (hash(x, 71) - 0.5) * 4), s = Math.round(wide + (hash(x, 72) - 0.5) * 4)
			const block = hash(x, i, 73) < 0.18 ? "Sandstone" : l[2]
			if (closed) {
				fill(x, l[0], -42, Math.min(36, x + 2), l[1], 42, block)
				return
			}
			// 橋の付け根は、まっすぐに切りそろえる
			const near = Math.abs(x + 1) < 11 ? 27 : 0
			fill(x, l[0], Math.max(n, near), Math.min(36, x + 2), l[1], 42, block)
			fill(x, l[0], -42, Math.min(36, x + 2), l[1], -Math.max(s, near), block)
		})
	}
	for (const s of [-1, 1]) {
		fill(-10, -17, s * 27, 10, 0, s * 42, "Smooth Red Sandstone")
		fill(-10, 0, s * 27, 10, 0, s * 42, "Red Sand")
		fill(-5, 0, s * 27, 5, 0, s * 42, "Stone Bricks")
	}
	// 橋げたと、3つの石のアーチ
	fill(-6, 0, -27, 6, 0, 27, "Stone Bricks")
	fill(-6, -1, -27, 6, -1, 27, "Andesite Bricks")
	for (let i = 0; i < 70; i++) {
		const x = Math.floor(lerp(-4, 4, hash(i, 74))), z = Math.floor(lerp(-27, 27, hash(i, 75)))
		dot(x, 0, z, hash(i, 76) < 0.5 ? "Cracked Stone Bricks" : "Andesite Bricks")
	}
	fill(-5, 0, -27, -5, 0, 27, "Smooth Stone")
	fill(5, 0, -27, 5, 0, 27, "Smooth Stone")
	for (const c of [-9, 9]) {
		fill(-6, FLOOR, c - 1, 6, -2, c + 1, "Stone Bricks")
		fill(-7, FLOOR, c - 2, 7, -12, c + 2, "Andesite Bricks")
	}
	for (let z = -27; z <= 27; z++) {
		const u = (Math.abs(z) <= 9 ? z : Math.abs(z) - 18) / 8.5
		const drop = Math.round(7 * u * u)
		if (drop > 0) {
			fill(-6, -1 - drop, z, 6, -2, z, "Stone Bricks")
		}
	}
	// 欄干
	for (const x of [-6, 6]) {
		fill(x, 1, -27, x, 1, 27, "Stone Bricks")
		fill(x, 2, -27, x, 2, 27, "Smooth Stone")
		for (let z = -26; z <= 26; z += 4) {
			fill(x, 1, z, x, 3, z, "Block of Iron")
		}
	}
	// 橋の上にかかる鉄のアーチ
	for (let z = -26; z <= 26; z++) {
		const h = Math.round(14 * (1 - (z / 26) * (z / 26)))
		const next = Math.round(14 * (1 - ((Math.abs(z) + 1) / 26) * ((Math.abs(z) + 1) / 26)))
		if (h < 1) {
			continue
		}
		for (const x of [-7, 7]) {
			fill(x, Math.max(1, Math.min(h, next + 1)), z, x, h + 1, z, "Block of Iron")
			if (z % 8 === 0 && h > 3) {
				fill(x, 1, z, x, h, z, "Gray Concrete")
			}
		}
		if (z % 8 === 0 && h > 8) {
			fill(-7, h + 1, z, 7, h + 1, z, "Block of Iron")
		}
	}
	// 両岸の門塔
	for (const s of [-1, 1]) {
		for (const x of [-10, 10]) {
			fill(x - 2, 1, s * 29, x + 2, 11, s * 33, "Stone Bricks")
			fill(x - 3, 10, s * 28, x + 3, 10, s * 34, "Smooth Stone")
			fill(x - 2, 12, s * 29, x + 2, 12, s * 33, "Andesite Bricks")
			for (let i = -2; i <= 2; i += 2) {
				dot(x + i, 13, s * 29, "Stone Bricks")
				dot(x + i, 13, s * 33, "Stone Bricks")
			}
			fill(x, 5, s * 29, x, 7, s * 29, "Black Concrete")
			fill(x, 14, s * 31, x, 18, s * 31, "Gray Concrete")
			fill(x, 16, s * 31, x + 2, 18, s * 31, s < 0 ? "Blue Wool" : "Purple Wool")
		}
	}
	const ROCK = ["Red Sandstone", "Smooth Red Sandstone", "Orange Baked Clay"]
	k.hill(-36, -42, -31, 42, (x) => 4 + (-30 - x) * 1.1, ROCK)
	k.hill(31, -42, 36, 42, (x) => 4 + (x - 30) * 1.1, ROCK)
	k.hill(-30, 36, -13, 42, () => 7, ROCK)
	k.hill(13, 36, 30, 42, () => 7, ROCK)
	k.hill(-30, -42, -13, -36, () => 7, ROCK)
	k.hill(13, -42, 30, -36, () => 7, ROCK)
}

// ===== セットF：ムーンストーン最終要塞。北（+z）の荒野に向いて立つ =====
const WALL_Y = 8 // 城壁の上に立つ高さ
const GUNS_F = [[-21, 9, -9.5], [0, 9, -9.5], [21, 9, -9.5]] // 3基の固定砲台
const buildF = () => {
	const k = kit("F")
	const { fill, dot } = k
	k.clear(1)
	fill(-48, -4, -38, 48, 0, 48, "Messy Dirt")
	k.speckle(300, [-48, 48], [-10, 48], ["Dirt", "Rocky Dirt", "Gravel", "Brown Concrete", "Dirt"], 81)
	for (const c of CRATERS) {
		for (let z = Math.floor(c[1] - c[2] - 1); z <= c[1] + c[2] + 1; z++) {
			for (let x = Math.floor(c[0] - c[2] - 1); x <= c[0] + c[2] + 1; x++) {
				const top = craterTop(x, z)
				if (top < 0 && hillTop(x + 0.5, z + 0.5) === 0) {
					fill(x, top + 1, z, x, 0, z, "Air")
					dot(x, top, z, hash(x, z) < 0.6 ? "Rocky Dirt" : "Gravel")
				}
			}
		}
	}
	// モブの王が立つ丘
	for (let z = 26; z <= 48; z += 2) {
		for (let x = -14; x <= 14; x += 2) {
			const h = hillTop(x + 1, z + 1)
			if (h > 0) {
				fill(x, 1, z, x + 1, h, Math.min(48, z + 1), hash(x, z, 5) < 0.55 ? "Messy Dirt" : "Rocky Dirt")
			}
		}
	}
	// 1段目の城壁
	const wall = (x1, z1, x2, z2, top, main) => {
		fill(x1, 1, z1, x2, top, z2, main)
		fill(x1, 1, z2, x2, 1, z2, "Smooth Stone")
		fill(x1, top, z2, x2, top, z2, "Smooth Stone")
	}
	wall(-34, -22, 34, -12, 7, "Gray Concrete")
	fill(-34, 4, -12, 34, 4, -12, "Block of Moonstone")
	for (let x = -34; x <= 34; x += 4) { // 柱と銃眼
		fill(x, 1, -11, x, 7, -11, "Light Gray Concrete")
		dot(x, 6, -11, "Light Blue Neon")
		if (x < 34) {
			fill(x + 1, 2, -12, x + 3, 2, -12, "Black Concrete")
		}
	}
	for (let x = -34; x <= 34; x++) { // 胸壁
		if (((x % 4) + 4) % 4 < 2) {
			dot(x, 8, -12, "Light Gray Concrete")
		}
	}
	// 2段目・3段目
	wall(-26, -32, 26, -21, 13, "Light Gray Concrete")
	fill(-26, 10, -21, 26, 10, -21, "Block of Moonstone")
	for (let x = -24; x <= 24; x += 6) {
		fill(x - 1, 9, -21, x + 1, 9, -21, "Black Concrete")
		fill(x - 1, 11, -21, x + 1, 12, -21, "Light Blue Glass")
		fill(x, 14, -21, x, 14, -21, "Light Gray Concrete")
	}
	wall(-14, -38, 14, -30, 21, "Gray Concrete")
	fill(-14, 20, -30, 14, 20, -30, "Block of Moonstone")
	for (const x of [-14, -7, 7, 14]) {
		fill(x, 14, -29, x, 24, -29, "Block of Moonstone")
		dot(x, 25, -29, "Light Blue Neon")
	}
	for (let i = 0; i <= 3; i++) { // ひし形の紋章
		fill(-i, 17 - 3 + i, -29, i, 17 - 3 + i, -29, "Pure Moonstone Ore")
		fill(-i, 17 + 3 - i, -29, i, 17 + 3 - i, -29, "Pure Moonstone Ore")
	}
	fill(0, 22, -34, 0, 29, -34, "Black Concrete")
	fill(1, 25, -34, 5, 28, -34, "Blue Wool")
	fill(1, 26, -34, 5, 26, -34, "White Wool")
	// 3つの砲台陣地
	for (const g of GUNS_F) {
		const x = Math.round(g[0])
		fill(x - 4, 1, -11, x + 4, 8, -8, "Light Gray Concrete")
		fill(x - 3, 1, -7, x + 3, 8, -7, "Light Gray Concrete")
		fill(x - 4, 5, -8, x + 4, 5, -8, "Block of Moonstone")
		fill(x - 3, 5, -7, x + 3, 5, -7, "Block of Moonstone")
		fill(x - 3, 8, -11, x + 3, 8, -8, "Smooth Stone")
		for (let i = -3; i <= 3; i++) { // 土のう
			if (Math.abs(i) > 0) {
				dot(x + i, 9, -7, hash(x, i, 82) < 0.5 ? "Sandstone" : "Smooth Sandstone")
			}
		}
		fill(x - 4, 9, -10, x - 4, 9, -8, "Smooth Sandstone")
		fill(x + 4, 9, -10, x + 4, 9, -8, "Sandstone")
	}
	// 見張り台
	for (const x of [-40, 40]) {
		for (const c of [[-3, -18], [3, -18], [-3, -12], [3, -12]]) {
			fill(x + c[0], 1, c[1], x + c[0], 13, c[1], "Block of Iron")
		}
		fill(x - 3, 7, -18, x + 3, 7, -12, "Gray Concrete")
		fill(x - 4, 13, -19, x + 4, 13, -11, "Light Gray Concrete")
		k.walls(x - 4, 14, -19, x + 4, 14, -11, "Smooth Sandstone")
		fill(x - 4, 18, -19, x + 4, 18, -11, "Gray Concrete")
		for (const c of [[-4, -19], [4, -19], [-4, -11], [4, -11]]) {
			fill(x + c[0], 15, c[1], x + c[0], 17, c[1], "Block of Iron")
		}
		dot(x, 19, -15, "Light Blue Neon")
	}
	// 荒野の土のう・戦車止め・焼けた木・くずれた壁
	for (let x = -30; x <= 30; x++) {
		if (Math.abs(x) > 5 && craterTop(x, -3) === 0 && hash(x, 83) < 0.72) {
			fill(x, 1, -3, x, hash(x, 84) < 0.4 ? 2 : 1, -3, hash(x, 85) < 0.5 ? "Sandstone" : "Smooth Sandstone")
		}
	}
	for (const p of [[-25, 4], [12, 13], [25, 6], [-12, 11], [33, 20], [-37, 10]]) {
		fill(p[0] - 1, 1, p[1], p[0] + 1, 1, p[1], "Gray Concrete")
		fill(p[0], 1, p[1] - 1, p[0], 2, p[1] + 1, "Gray Concrete")
		dot(p[0], 3, p[1], "Gray Concrete")
	}
	for (const p of [[-28, 16, 7], [23, 15, 6], [34, 7, 6], [-36, 4, 7], [-22, 22, 5], [31, 30, 6], [-39, 27, 6]]) {
		k.deadTree(p[0], p[1], p[2])
	}
	for (const w of [[-30, 7, 4], [27, 21, 5], [16, 28, 4], [-20, 17, 4]]) {
		for (let i = 0; i < w[2]; i++) {
			fill(w[0] + i, 1, w[1], w[0] + i, 1 + Math.floor(hash(w[0] + i, w[1], 3) * 3), w[1], hash(i, w[0], 4) < 0.5 ? "Cracked Stone Bricks" : "Mossy Stone Bricks")
		}
	}
	const DIRT = ["Messy Dirt", "Rocky Dirt", "Messy Dirt"]
	k.hill(-48, -10, -43, 48, (x) => 3 + (-42 - x) * 1.1, DIRT)
	k.hill(43, -10, 48, 48, (x) => 3 + (x - 42) * 1.1, DIRT)
	k.hill(-42, 45, -14, 48, () => 6, DIRT)
	k.hill(15, 45, 42, 48, () => 6, DIRT)
}
const PLAN_STEPS = [buildA, buildB, buildC, buildD, buildE, buildF]
// 設計図を1セットぶん進める。全部できていれば true
const planReady = () => {
	if (plan.step < PLAN_STEPS.length) {
		PLAN_STEPS[plan.step]()
		plan.step++
	}
	return plan.step >= PLAN_STEPS.length
}

// ============================================================================
// 5. 壊す・崩す・直す
// ============================================================================
let broken = [] // 爆発で変わった場所の控え { x, y, z, prevBlock }（ワールドの座標）。直すときはこれをそのまま戻す
const changed = new Map() // 壊した後のブロック（原点から見たマスの番号 → 名前）
let blockQueue = [] // これから置くブロック [x, y, z, 名前]
let sweeping = null // 控えが消えているときに、設計図と見比べて直す
let repairing = null // 直し終わったら知らせる相手 { by }

const planned = (k) => plan.map.get(k) || "Air"
const current = (k) => { const d = changed.get(k); return d === undefined ? planned(k) : d }
const markDirty = (dirty) => {
	if (setInfo && setInfo.dirty !== dirty) {
		setInfo.dirty = dirty
		safe(() => api.setLobbyDbValue(DB_SET, JSON.stringify(setInfo)))
	}
}
// x・y・z は原点から見た位置
const setCell = (x, y, z, block) => {
	const k = cellKey(x, y, z)
	if (current(k) === block) {
		return
	}
	const w = [x + CFG.origin[0], y + CFG.origin[1], z + CFG.origin[2]]
	if (!changed.has(k)) {
		const now = safe(() => api.getBlock(w[0], w[1], w[2]))
		broken.push({ x: w[0], y: w[1], z: w[2], prevBlock: now && now !== "Unloaded" ? now : planned(k) })
	}
	changed.set(k, block)
	blockQueue.push([w[0], w[1], w[2], block])
}
// 球の形にえぐる。ふちは不規則に残し、吹き飛んだブロックの種類を返す。p はセットの中心から見た位置
const carve = (p, r) => {
	markDirty(true)
	const c = add(p, base)
	const cells = []
	for (let x = Math.floor(c[0] - r); x <= c[0] + r; x++) {
		for (let y = Math.floor(c[1] - r); y <= c[1] + r; y++) {
			for (let z = Math.floor(c[2] - r); z <= c[2] + r; z++) {
				const d = len([x + 0.5 - c[0], (y + 0.5 - c[1]) * 0.9, z + 0.5 - c[2]])
				if (d < r * (0.72 + 0.28 * hash(x * 3 + y, z * 5 + y, 11)) && inAnyZone(x, y, z)) {
					const block = current(cellKey(x, y, z))
					if (block !== "Air") {
						cells.push([d, x, y, z, block])
					}
				}
			}
		}
	}
	cells.sort((a, b) => a[0] - b[0])
	cells.forEach((q) => setCell(q[1], q[2], q[3], "Air"))
	return cells.map((q) => q[4])
}
// 支えを失ったブロックを1段落とす。くり返すと、上の階が下へ崩れていく
const slump = (h, p, reach) => {
	// ひさしや看板も落ちるよう、建物より2つ外側まで見る
	const x1 = Math.max(h.x[0] - 2, Math.ceil(p[0] - reach)), x2 = Math.min(h.x[1] + 2, Math.floor(p[0] + reach))
	const z1 = Math.max(h.z[0] - 2, Math.ceil(p[2] - reach)), z2 = Math.min(h.z[1] + 2, Math.floor(p[2] + reach))
	for (let x = x1 + base[0]; x <= x2 + base[0]; x++) {
		for (let z = z1 + base[2]; z <= z2 + base[2]; z++) {
			let here = current(cellKey(x, 1, z))
			for (let y = 1; y < h.h + 8; y++) {
				const above = current(cellKey(x, y + 1, z))
				if (here === "Air" && above !== "Air") {
					setCell(x, y, z, Math.random() < 0.16 ? "Air" : Math.random() < 0.12 ? "Messy Stone" : above)
					setCell(x, y + 1, z, "Air")
					here = "Air"
				} else {
					here = above
				}
			}
		}
	}
}
// 橋に穴があいているか。穴の上に来たモブは谷へ落ちる
const holeAt = (x, z) => show.set === "E" && changed.get(cellKey(Math.floor(x) + base[0], base[1], Math.floor(z) + base[2])) === "Air"

// p の前方に穴があれば、いちばん近い通れる列の x を返す。通れる所がなければ null
const freeLane = (p) => {
	const clear = (x) => {
		for (let z = 0.4; z < 3.8; z += 0.8) {
			if (holeAt(x - 0.45, p[2] - z) || holeAt(x + 0.45, p[2] - z)) {
				return false
			}
		}
		return true
	}
	if (clear(p[0])) {
		return p[0]
	}
	let best = null
	for (let x = -4.8; x < 5; x += 1.2) {
		if ((best === null || Math.abs(x - p[0]) < Math.abs(best - p[0])) && clear(x)) {
			best = x
		}
	}
	return best
}

const tickBlocks = () => {
	let left = CFG.blocksPerTick
	let i = 0
	const later = []
	while (i < blockQueue.length && left > 0 && !(i % 32 === 31 && api.isNearInterrupt())) {
		const b = blockQueue[i]
		i++
		left--
		// 遠くてまだ読み込まれていない所は、読み込みを頼んで後回しにする
		if (!api.isBlockInLoadedChunk(b[0], b[1], b[2])) {
			api.getBlock(b[0], b[1], b[2])
			b[4] = (b[4] || 0) + 1
			if (b[4] < 300) {
				later.push(b)
			}
			continue
		}
		safe(() => api.setBlock(b[0], b[1], b[2], b[3]))
	}
	if (i > 0) {
		blockQueue = blockQueue.slice(i).concat(later)
	}
	if (blockQueue.length > 0) {
		return
	}
	if (sweeping) {
		tickSweep(left)
		return
	}
	if (repairing) {
		const by = repairing.by
		repairing = null
		markDirty(false)
		if (by) {
			say(by, "壊れたセットを元どおりに直しました", "#8fd18a")
		}
	}
}
// 控えた { x, y, z, prevBlock } を下の段から順に戻す。sweep が true なら、そのあと設計図とも見比べる
const repairSet = (by, sweep) => {
	broken.sort((a, b) => a.y - b.y)
	blockQueue = broken.map((b) => [b.x, b.y, b.z, b.prevBlock])
	broken = []
	changed.clear()
	repairing = { by }
	sweeping = sweep ? { zone: 0, n: 0, wait: 0 } : null
}
const tickSweep = (budget) => {
	if (!planReady()) {
		return
	}
	for (let i = 0; i < 900; i++) {
		if (sweeping.zone >= ZONES.length) {
			sweeping = null
			return
		}
		if (i % 32 === 31 && api.isNearInterrupt() || budget <= 0) {
			return
		}
		const q = ZONES[sweeping.zone]
		const w = q.x[1] - q.x[0] + 1, d = q.z[1] - q.z[0] + 1, h = q.y[1] - q.y[0] + 1
		const n = sweeping.n
		const x = q.x[0] + (n % w), z = q.z[0] + (Math.floor(n / w) % d), y = q.y[0] + Math.floor(n / (w * d))
		const p = [x + CFG.origin[0], y + CFG.origin[1], z + CFG.origin[2]]
		if (n % 512 === 0 && !api.isBlockInLoadedChunk(p[0], p[1], p[2])) {
			api.getBlock(p[0], p[1], p[2])
			sweeping.wait++
			if (sweeping.wait < 200) {
				return
			}
		}
		const want = planned(cellKey(x, y, z))
		const now = api.getBlock(p[0], p[1], p[2])
		if (now !== "Unloaded" && now !== want) {
			safe(() => api.setBlock(p[0], p[1], p[2], want))
			budget--
		}
		sweeping.n++
		if (sweeping.n >= w * d * h) {
			sweeping.zone++
			sweeping.n = 0
			sweeping.wait = 0
		}
	}
}

// ============================================================================
// 6. 自動建築
// ============================================================================
const CHUNK = 32
// 大きな範囲を、1回で置ける大きさ（最大 max 個）に分ける。置く場所が1つのチャンクに収まるよう、チャンクの境目でも切る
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
		const mid1 = r.b.slice(), mid2 = r.a.slice()
		mid1[axis] = cut - 1
		mid2[axis] = cut
		work.push({ a: mid2, b: r.b }, { a: r.a, b: mid1 })
	}
	return out
}
const startBuild = (id) => {
	setInfo = { o: CFG.origin.slice(), built: false, dirty: false }
	safe(() => api.setLobbyDbValue(DB_SET, JSON.stringify(setInfo)))
	broken = []
	blockQueue = []
	changed.clear()
	sweeping = null
	repairing = null
	backupPlayer(id)
	api.setClientOptions(id, { invincible: true, gravityMultiplier: 0, minChunkAddDist: [4, 3] })
	builder = { by: id, next: 0, pieces: [], rects: CFG.rectsPerTick, max: 343, wait: 0, said: 0, fails: 0 }
	say(id, "6つの撮影セットを建てています（1分ほど）。完成までそのままお待ちください", "#ffd27a")
}
const stopBuild = (text) => {
	const id = builder.by
	builder = null
	if (api.playerIsInGame(id)) {
		restorePlayer(id)
		say(id, text, "#ffcf6b")
	}
}
const tickBuilder = () => {
	if (!planReady()) {
		return
	}
	const jobs = plan.jobs
	for (let n = 0; n < builder.rects && builder.next < jobs.length; n++) {
		if (n > 0 && api.isNearInterrupt()) {
			break
		}
		const job = jobs[builder.next]
		if (builder.pieces.length === 0) {
			builder.pieces = splitRect(add(job.a, CFG.origin), add(job.b, CFG.origin), builder.max)
		}
		const r = builder.pieces[builder.pieces.length - 1]
		if (!api.isBlockInLoadedChunk(r.a[0], r.a[1], r.a[2])) {
			waitForChunk(r)
			return
		}
		try {
			api.setBlockRect(r.a, r.b, job.block)
		} catch (error) {
			builder.fails++
			if (builder.fails > 200) {
				safeLog(String(error))
				stopBuild("建築の命令が断られ続けたため、中止しました")
				return
			}
			// 1回に置ける数の上限が変わったときは、小さく分けてやり直す
			builder.max = Math.max(1, Math.floor(builder.max * 0.7))
			builder.rects = Math.max(2, builder.rects - 1)
			builder.pieces = []
			return
		}
		builder.wait = 0
		builder.pieces.pop()
		if (builder.pieces.length === 0) {
			builder.next++
		}
	}
	const percent = Math.floor((builder.next / jobs.length) * 100)
	if (percent >= builder.said + 20 && percent < 100) {
		builder.said = percent
		say(builder.by, "建築中 " + percent + "%")
	}
	if (builder.next >= jobs.length) {
		setInfo.built = true
		safe(() => api.setLobbyDbValue(DB_SET, JSON.stringify(setInfo)))
		stopBuild("6つの撮影セットが完成しました。!playall で全編、!chapter 1 〜 !chapter 6 で章ごとに再生できます（後ろに short で縦画面用）")
	}
}
// 遠くてまだ読み込まれていない所は、建てる人をその上空へ運んで待つ
const waitForChunk = (r) => {
	builder.wait++
	api.getBlock(r.a[0], r.a[1], r.a[2])
	if (builder.wait % 10 === 1) {
		api.setPosition(builder.by, (r.a[0] + r.b[0]) / 2, Math.max(r.b[1], CFG.origin[1]) + 25, (r.a[2] + r.b[2]) / 2)
		api.setVelocity(builder.by, 0, 0, 0)
	}
	if (builder.wait === 600) {
		stopBuild("建てる場所を読み込めませんでした。もう一度 !buildset を試してください")
	}
}

// ============================================================================
// 7. カメラマンの準備と復元
// ============================================================================
const SAVED_OPTIONS = [
	"invincible", "gravityMultiplier", "speedMultiplier", "minChunkAddDist", "cameraTint", "cameraRoll", "cameraRollTransitionMs", "dialogue",
	"fogBlockDistanceOverride", "fogColourOverride", "fogOnSkybox", "skyLightColourOverride", "visionMinLightColour", "music", "musicVolumeLevel",
]
const backupPlayer = (id) => {
	if (safe(() => api.getPlayerDbValue(id, DB_PLAYER))) {
		return // 前の控えがまだ戻っていない。上書きすると本当の設定を失う
	}
	const opts = {}
	SAVED_OPTIONS.forEach((k) => {
		const v = safe(() => api.getClientOption(id, k))
		opts[k] = v === undefined ? null : v
	})
	safe(() => api.setPlayerDbValue(id, DB_PLAYER, JSON.stringify({ pos: api.getPosition(id), opts })))
}
const restorePlayer = (id) => {
	safe(() => api.setClientOption(id, "gameCamera", { mode: "default" }))
	const text = safe(() => api.getPlayerDbValue(id, DB_PLAYER))
	if (!text) {
		return
	}
	const saved = safe(() => JSON.parse(text))
	if (saved) {
		Object.keys(saved.opts).forEach((k) => safe(() => {
			if (saved.opts[k] === null) {
				api.setClientOptionToDefault(id, k)
			} else {
				api.setClientOption(id, k, saved.opts[k])
			}
		}))
		safe(() => api.setPosition(id, saved.pos[0], saved.pos[1], saved.pos[2]))
		safe(() => api.setVelocity(id, 0, 0, 0))
	}
	safe(() => api.setPlayerOpacity(id, 1))
	safe(() => api.deletePlayerDbValue(id, DB_PLAYER))
}

// ============================================================================
// 8. カメラ
//
// カットの cam は、カメラの動きの一覧。1つずつが次の形
//   { t: [始まり, 終わり], pos, look, fov: [始め, 終わり], ease, near, tight, roll }
//   pos・look … 点の一覧（4つで3次ベジェ、2つで直線）か、(k, s) => 位置 の関数。k は 0〜1 の進み具合、s はカット内の時間（スロー込み）
//   ease … "smooth"（smoothstep）/ "cubic"（easeInOutCubic）/ "drift"（ほぼ一定）/ "linear"
//   near … short のとき、寄る量を決める被写体までの距離の上限（遠くの景色を見るときに、寄りすぎて物にぶつかるのを防ぐ）
//   posV・lookV … 縦画面のときだけ使う pos・look（横に広い構図を、縦に収まるように組み直す）
//   roll … (s) => カメラの傾き（ラジアン）
// orbit() は回り込み、chase() は動く物をわずかに遅れて追いかけるドローンの動き
// ============================================================================
const orbit = (c, r, h, deg) => (k) => {
	const a = lerp(deg[0], deg[1], k) * DEG, d = lerp(r[0], r[1], k)
	return [c[0] + Math.sin(a) * d, lerp(h[0], h[1], k), c[2] + Math.cos(a) * d]
}
// where は (s) => { p, v }。off は追いかける位置の一覧（ベジェ）[右, 上, 前]
const chase = (where, off, lag) => (k, s) => {
	const f = where(s - lag)
	const o = bezier(off, k)
	return at({ p: f.p, m: eulerToMat(pitchTo(f.v) * 0.45, yawTo(f.v), 0) }, o)
}
const chaseLook = (where, ahead) => (k, s) => { const f = where(s); return add(f.p, f.v, ahead) }

// スローモーション。slow の区間だけ、カットの中の時間がゆっくり進む。区間の端は 0.12 秒かけてなめらかに変える
const RAMP = 0.12
const slowArea = (u, sec) => (u <= 0 ? 0 : u < RAMP ? (u * u) / (2 * RAMP) : u < sec - RAMP ? u - RAMP / 2 : u < sec ? sec - RAMP - ((sec - u) * (sec - u)) / (2 * RAMP) : sec - RAMP)
const slowed = (cut, t) => (cut.slow || []).reduce((sum, q) => sum - (1 - CFG.slowRate) * slowArea(t - q.t, q.sec), t)
const rateAt = (cut, t) => {
	for (const q of cut.slow || []) {
		const u = t - q.t
		if (u > 0 && u < q.sec) {
			return 1 - (1 - CFG.slowRate) * clamp(Math.min(u, q.sec - u) / RAMP, 0, 1)
		}
	}
	return 1
}
const wave = (t, seed) => Math.sin(t * 5.3 + seed) * 0.5 + Math.sin(t * 9.1 + seed * 2.3) * 0.3 + Math.sin(t * 15.7 + seed * 4.1) * 0.2
const segAt = (cut, t) => {
	let n = 0
	while (n + 1 < cut.cam.length && t >= cut.cam[n + 1].t[0] - 0.001) {
		n++
	}
	return n
}
const cameraAt = (cut, vertical, time) => {
	const t = clamp(time, 0, cut.sec)
	const seg = cut.cam[segAt(cut, t)]
	const s = slowed(cut, t)
	const k = EASE[seg.ease || "drift"]((t - seg.t[0]) / (seg.t[1] - seg.t[0]))
	const point = (v) => (typeof v === "function" ? v(k, s) : bezier(v, k))
	let pos = point(vertical && seg.posV || seg.pos)
	const look = point(vertical && seg.lookV || seg.look)
	let fov = lerp(seg.fov[0], seg.fov[seg.fov.length - 1], k)
	const away = sub(look, pos)
	if (vertical) { // 縦画面は、被写体までの距離を縮めて画面の中央に大きく収める
		const d = len(away)
		pos = add(pos, norm(away), (1 - CFG.camera.shortCloser) * Math.min(d, seg.near || 14) * (seg.tight === undefined ? 1 : seg.tight))
		fov = Math.min(84, fov * CFG.camera.shortFov)
	}
	let dir = norm(sub(look, pos))
	// 手持ちカメラのかすかな揺れと、爆発の衝撃
	const hand = CFG.camera.handheld * (seg.hand === undefined ? cut.handheld || 0.4 : seg.hand)
	const move = 0.035 * hand, turn = 0.0085 * hand
	let kick = 0
	for (const q of show.kicks) {
		const u = (time - q.t) / q.sec
		if (u >= 0 && u < 1) {
			kick += q.power * (1 - u) * (1 - u)
		}
	}
	kick = Math.min(kick, 2.4)
	const j = (seed) => Math.sin(time * 71 + seed * 5.1) * 0.6 + Math.sin(time * 47 + seed * 9.7) * 0.4
	pos = add(pos, [wave(t, 1) * move + j(1) * kick * 0.12, wave(t, 2) * move + j(2) * kick * 0.15, wave(t, 3) * move + j(3) * kick * 0.12])
	dir = norm(add(dir, [wave(t, 4) * turn + j(4) * kick * 0.036, wave(t, 5) * turn + j(5) * kick * 0.045, wave(t, 6) * turn + j(6) * kick * 0.036]))
	return { pos, dir, fov, roll: seg.roll ? seg.roll(s) : 0 }
}
const round3 = (v) => v.map((n) => Math.round(n * 1000) / 1000)
// 毎tick 呼ぶ。1tick 先の位置を渡し、コマの間は画面側がなめらかにつなぐ
// 撮影者の体も同じ道を動かす。地形を先に届けるためと、gameCamera が効かない場合でも視点が通り道をたどるようにするため
const EYE = 1.6
const moveCamera = (cut, t) => {
	const c = cameraAt(cut, show.vertical, t)
	const jump = t < TICK * 0.5 || segAt(cut, t) !== segAt(cut, t - TICK) // カメラの位置が飛ぶ瞬間は、つながずに切り替える
	show.camPos = c.pos
	safe(() => api.setClientOption(show.by, "gameCamera", {
		mode: "fixed", position: round3(world(c.pos)), lookDirection: round3(c.dir), fov: Math.round(c.fov * 100) / 100,
		blendInMs: jump ? 0 : 100, blendEasing: "linear", letterbox: !show.vertical && CFG.camera.letterbox, hideHud: true,
	}))
	const roll = Math.round(c.roll * 1000) / 1000
	if (roll !== show.roll) {
		show.roll = roll
		safe(() => api.setClientOption(show.by, "cameraRoll", roll))
	}
	const next = t + TICK < cut.sec && segAt(cut, t + TICK) === segAt(cut, t) ? cameraAt(cut, show.vertical, t + TICK).pos : c.pos
	const feet = (p) => world([p[0], Math.max(footY(p[0], p[2]), p[1] - EYE), p[2]])
	const a = feet(c.pos), b = feet(next)
	safe(() => {
		api.setPosition(show.by, a[0], a[1], a[2])
		api.setVelocity(show.by, (b[0] - a[0]) / TICK, (b[1] - a[1]) / TICK, (b[2] - a[2]) / TICK)
		api.setCameraDirection(show.by, c.dir)
	})
}
// 画面に重ねる色。章の始まりと終わりの暗転、衝撃の光、場面の色あいを1つにまとめ、変わったときだけ送る
const tickTint = (cut, t, black) => {
	let c = cut.tint ? cut.tint(t) : [0, 0, 0, 0]
	if (show.flash && show.t < show.flash.until) {
		c = show.flash.color
	}
	const blink = t < CFG.camera.cutBlinkSec ? 1 : 0
	const dark = clamp(Math.max(black, blink), 0, 1)
	if (dark > 0) {
		c = [c[0] * (1 - dark), c[1] * (1 - dark), c[2] * (1 - dark), lerp(c[3], 1, dark)]
	}
	const text = c.map((v) => v.toFixed(3)).join()
	if (text !== show.tint) {
		show.tint = text
		safe(() => api.setClientOption(show.by, "cameraTint", c.map((v) => Math.round(v * 1000) / 1000)))
	}
}

// ============================================================================
// 9. 人（軍服の兵士と、町の住民）
// ============================================================================
const SUIT = { helmet: [70, 78, 52], vest: [58, 66, 48], pack: [66, 64, 44], pants: [82, 84, 62], band: [40, 96, 220] } // 青い腕章が人類軍の目印
const GUN_BLACK = [40, 42, 46], GUN_STEEL = [66, 70, 76]
// 銃。原点は右肩、+z が銃口の方向
const RIFLE = [
	{ size: [0.1, 0.17, 0.62], pos: [0, 0, 0.42], color: GUN_STEEL }, // 本体
	{ size: [0.06, 0.07, 0.72], pos: [0, 0.03, 1.06], color: GUN_BLACK }, // 銃身
	{ size: [0.08, 0.34, 0.15], pos: [0, -0.22, 0.52], rot: [-0.3, 0, 0], color: GUN_BLACK }, // マガジン
	{ size: [0.09, 0.2, 0.32], pos: [0, -0.03, -0.03], color: GUN_BLACK }, // ストック
]
// 遠くの兵士は、銃を2部品にしてメッシュを節約する
const RIFLE_FAR = [
	{ size: [0.1, 0.19, 0.95], pos: [0, 0, 0.26], color: GUN_BLACK },
	{ size: [0.07, 0.09, 0.72], pos: [0, 0.03, 1.06], color: GUN_BLACK },
]
const MUZZLE = [0, 0.03, 1.46]
const SHOULDER = [0.33, 1.53, 0.12]
const STEP_SEC = 0.44 // 左右の足を1回ずつ出す時間

const attach = (id, node, size, offset, color, glow) =>
	safe(() => api.updateEntityNodeMeshAttachment(id, node, "Box", Object.assign({ width: size[0], height: size[1], depth: size[2] }, paint(color, glow)), offset, [0, 0, 0]))
const HEADS = ["head_0", "head_1_0", "head_4_0"]
const createPerson = (textures, pose) => {
	const id = create("Person", { size: 1, pose, textures })
	if (id !== null) {
		safe(() => api.setTargetedPlayerSettingForEveryone(id, "lockHeadToBody", true, true))
	}
	return id
}
// far: true で遠景用（3メッシュ）、なしで近景用（6メッシュ）
const createSoldier = (o) => {
	const id = createPerson({ head: pick(HEADS), body: "body_0_5", legs: "legs_0_0", shoes: "shoes_0_0" }, "zombie") // zombie は両腕を前へ出す標準の姿勢。銃を構える腕に使う
	if (id === null) {
		return null
	}
	attach(id, "HeadMesh", [0.68, 0.32, 0.7], [0, 0.46, 0], SUIT.helmet)
	attach(id, "TorsoNode", [0.6, 0.48, 0.42], [0, 0.36, 0], SUIT.vest)
	attach(id, "ArmLeftMesh", [0.32, 0.2, 0.32], [0.06, -0.1, 0], SUIT.band, 0.6)
	attach(id, "ArmRightMesh", [0.32, 0.2, 0.32], [-0.06, -0.1, 0], SUIT.band, 0.6)
	attach(id, "LegLeftMesh", [0.3, 0.46, 0.31], [0, -0.24, 0], SUIT.pants)
	attach(id, "LegRightMesh", [0.3, 0.46, 0.31], [0, -0.24, 0], SUIT.pants)
	return Object.assign({
		id, pack: o.far ? null : createBox([0.46, 0.52, 0.26], SUIT.pack), gun: o.noGun ? [] : createModel(o.far ? RIFLE_FAR : RIFLE, 1),
		p: [0, 1, 0], v: [0, 0, 0], yaw: 0, lean: 0, roll: 0, aim: [0, 0, 1], recoil: 0, nextShot: rnd(0, 0.5), burst: 0, clock: 0, phase: Math.random() * STEP_SEC, mode: "stand",
	}, o)
}
// 走る足の動き。画面側で再生されるので、とてもなめらか。swing は振りの大きさ
const animateLegs = (s, on, swing) => {
	const a = swing === undefined ? CFG.soldiers.legSwing : swing
	if (a <= 0 || s.id === null) {
		return
	}
	s.swing = a
	if (on) {
		show.walkers.add(s) // 速さが変わったときに、足の動きも合わせ直す
	} else {
		show.walkers.delete(s)
	}
	const leg = (k) => ({ timeline: [0, 0.25, 0.5, 0.75, 1].map((f) => ({ timeFraction: f, rotation: [Math.sin(f * Math.PI * 2) * a * k, 0, 0] })) })
	safe(() => (on
		? api.animateEntity(s.id, { animationDurationMs: (s.stepSec || STEP_SEC) * 1000, loop: true, nodeAnimations: { LegLeftMesh: leg(1), LegRightMesh: leg(-1) } }, (s.phase / STEP_SEC) % 1, show.rate < 1 ? CFG.slowRate : 1)
		: api.animateEntity(s.id, null, 0, 1)))
}
const drawSoldier = (s) => {
	const m = eulerToMat(s.lean, s.yaw, s.roll)
	const body = { p: s.p, m }
	const w = world(s.p)
	safe(() => {
		api.setPosition(s.id, w[0], w[1], w[2])
		setRot(s.id, [s.lean, s.yaw, s.roll])
	})
	if (s.pack) {
		place(s.pack, at(body, [0, 1.13, -0.33]), 0.52, matToEuler(m))
	}
	if (s.gun.length === 0) {
		return
	}
	if (s.loose) {
		poseModel(s.gun, { main: s.loose.frame })
		return
	}
	const kick = s.recoil
	const g = { p: at(body, add(SHOULDER, [0, 0, -0.13 * kick])), m: eulerToMat(pitchTo(s.aim) - 0.05 * kick, yawTo(s.aim), 0) }
	s.muzzle = at(g, MUZZLE)
	poseModel(s.gun, { main: g })
}
const aimAt = (s, target) => {
	s.aim = norm(mix(s.aim, norm(sub(target, add(s.p, [0, 1.5, 0]))), 0.5))
}
// 数発ずつ撃つ。撃った瞬間に銃と体が後ろへはね、光・曳光弾・薬きょう・音が出る
const shootSoldier = (s, now, target, volume) => {
	s.recoil = Math.max(0, s.recoil - show.ds * 9)
	if (now < s.nextShot || !s.muzzle) {
		return
	}
	s.burst = s.burst > 0 ? s.burst - 1 : Math.floor(rnd(2, 5))
	s.nextShot = now + (s.burst > 0 ? 0.1 : rnd(0.25, 0.7))
	s.recoil = 1
	const mouth = add(s.muzzle, s.v, -CFG.camera.delaySec)
	muzzleFlash(mouth, s.aim, 1)
	tracer(add(mouth, s.aim, 0.4), add(target, [rnd(-0.9, 0.9), rnd(-0.6, 0.8), rnd(-0.6, 0.6)]), C.tracer, 95, 0.085)
	particles({ a: add(mouth, s.aim, -0.95), d1: [0.6, 0.8, -0.2], d2: [1, 1.3, 0.2], life: [0.4, 0.6], power: [2, 3.2], size: [0.05, 0.08], n: 1, c: C.brass, g: [0, -14, 0] })
	hear(pick(["rifle_shot_01", "rifle_shot_02", "semiAuto_shot_01", "semiAuto_shot_03"]), volume, rnd(0.88, 1.08), s.p)
}
// 足をつく高さ。floor を持つ兵士は城壁の上に立つ（壁の外へ飛ばされたら地面まで落ちる）
const standY = (s) => (s.floor !== undefined && s.p[2] < -11 ? s.floor : footY(s.p[0], s.p[2]))
// 前かがみで、一歩ごとに体がはね、左右へ揺れながら走る。足元から土煙が上がる
const runSoldier = (s, v) => {
	s.clock += show.ds
	const beat = ((s.clock + s.phase) / STEP_SEC) * Math.PI * 2
	s.v = v
	s.p[0] += v[0] * show.ds
	s.p[2] += v[2] * show.ds
	s.p[1] = standY(s) + Math.abs(Math.sin(beat)) * 0.13
	s.yaw = nearAngle(yawTo(v), s.yaw) + Math.sin(beat) * 0.05
	s.lean = 0.26 + Math.sin(beat * 2) * 0.03 - s.recoil * 0.07
	s.roll = Math.sin(beat) * 0.055
	const side = Math.sin(beat) > 0 ? 1 : -1
	if (side !== s.side) {
		s.side = side
		const f = { p: s.p, m: eulerToMat(0, s.yaw, 0) }
		const back = matVec(f.m, [0, 0, -1])
		particles(Object.assign({ tex: "pixel_puff_6", a: at(f, [side * 0.13, 0.05, -0.2]), life: [0.35, 0.75], power: [0.8, 2], size: [0.28, 0.6], n: 4, c: C.dust }, cone([back[0], 0.5, back[2]], 0.4)))
		if (!s.far) {
			particles(Object.assign({ a: at(f, [side * 0.13, 0.05, -0.1]), life: [0.25, 0.5], power: [1.5, 3.2], size: [0.05, 0.12], n: 4, c: C.mud, g: [0, -14, 0] }, cone([back[0], 1, back[2]], 0.4)))
		}
	}
}
const standSoldier = (s, crouch) => {
	s.v = [0, 0, 0]
	s.clock += show.ds
	s.p[1] = standY(s) - (crouch || 0)
	s.yaw = nearAngle(yawTo(s.aim), s.yaw)
	s.lean = 0.12 + Math.sin(s.clock * 2 + s.phase * 9) * 0.015 - s.recoil * 0.09
	s.roll = 0
}
// 爆風で宙に飛ばす。push は飛ばす向きの追加分。銃は手を離れて別に回る
const blowSoldier = (s, from, push, power) => {
	const away = norm([s.p[0] - from[0] + push[0], 0, s.p[2] - from[2] + push[2]])
	const g = power || 1
	s.mode = "fly"
	s.v = [away[0] * 4.6 * g, rnd(8.6, 10) * g, away[2] * 4.6 * g]
	s.spin = [rnd(5, 7) * (away[2] > 0 ? 1 : -1), rnd(2, 4), rnd(-3, 3)]
	s.recoil = 0
	animateLegs(s, false)
	safe(() => api.updateMeshEntity(s.id, "Person", { size: 1, pose: "standing", hideDist: HIDE }))
	if (s.gun.length > 0) {
		s.loose = { frame: { p: add(s.p, [0.3, 1.4, 0.3]), m: eulerToMat(0, s.yaw, 0) }, v: [away[0] * 1.6, rnd(8, 10) * g, away[2] * 1.8], r: [0, s.yaw, 0], spin: [9, 4, 6] }
	}
	hear("hit" + (1 + Math.floor(Math.random() * 3)), 0.6, 0.8, s.p)
}
const flySoldier = (s) => {
	const dt = show.ds
	if (s.mode === "fly") {
		s.v[1] -= 19 * dt
		s.p = add(s.p, s.v, dt)
		s.lean += s.spin[0] * dt
		s.yaw += s.spin[1] * dt
		s.roll += s.spin[2] * dt
		const ground = standY(s)
		if (s.v[1] < 0 && s.p[1] <= ground + 0.25) {
			// あおむけに倒れこむ。どちら向きの回転で落ちても、近いほうの寝た角度へ合わせる
			s.mode = "down"
			s.p[1] = ground + 0.2
			s.landLean = nearAngle(-Math.PI / 2, s.lean)
			s.landRoll = nearAngle(0, s.roll)
			s.slide = 0.35
			particles(Object.assign({ tex: "pixel_puff_6", life: [0.5, 1.1], power: [1.5, 3.5], size: [0.5, 1.1], n: 16, c: C.dust, slow: 0.2 }, FLAT, around(s.p, 0.6)))
			hear("stone2", 0.8, 0.7, s.p)
		}
	} else {
		s.lean = lerp(s.lean, s.landLean, clamp(dt * 9, 0, 1))
		s.roll = lerp(s.roll, s.landRoll, clamp(dt * 9, 0, 1))
		s.slide = Math.max(0, s.slide - dt)
		s.p = add(s.p, [s.v[0], 0, s.v[2]], dt * s.slide)
	}
	const g = s.loose
	if (g && (g.frame.p[1] > footY(g.frame.p[0], g.frame.p[2]) + 0.1 || g.v[1] > 0)) {
		g.v[1] -= 19 * dt
		g.r = add(g.r, g.spin, dt)
		g.frame = { p: add(g.frame.p, g.v, dt), m: eulerToMat(g.r[0], g.r[1], g.r[2]) }
	}
	drawSoldier(s)
}
const isDown = (s) => s.mode === "fly" || s.mode === "down"

// 町の住民。path は (s) => [x, z, 向き, 歩いているか]
const FOLK = [
	{ head: "head_2_1", body: "body_1_2", legs: "legs_1_1", shoes: "shoes_1_0" }, { head: "head_5_0", body: "body_3_1", legs: "legs_0_2", shoes: "shoes_0_1" },
	{ head: "farmer", body: "body_4_3", legs: "legs_2_0", shoes: "shoes_2_0" }, { head: "chef" }, { head: "head_7_2", body: "body_2_4", legs: "legs_1_3", shoes: "shoes_1_2" },
	{ head: "head_3_3", body: "body_5_1", legs: "legs_0_3", shoes: "shoes_0_2" },
]
const createFolk = (i, path, size) => {
	const id = create("Person", { size: size || 1, pose: "standing", textures: FOLK[i] })
	if (id === null) {
		return null
	}
	safe(() => api.setTargetedPlayerSettingForEveryone(id, "lockHeadToBody", true, true))
	return { id, path, p: [0, 1, 0], yaw: 0, lean: 0, phase: i * 0.13, stepSec: 0.8, gun: [], moving: null, roll: 0 }
}
// 穏やかに歩き、立ち話では身ぶりのように体を揺らす。alarm の時刻を過ぎると、立ち止まって北の空を見上げる
const tickFolk = (f, s, i, alarm) => {
	const looking = s > alarm + i * 0.16
	const q = f.path(Math.min(s, alarm + i * 0.16))
	const walking = q[3] && !looking
	if (walking !== f.moving) {
		f.moving = walking
		animateLegs(f, walking, 0.55)
	}
	const beat = (s / f.stepSec + f.phase) * Math.PI * 2
	f.p = [q[0], 1 + (walking ? Math.abs(Math.sin(beat)) * 0.06 : 0), q[1]]
	const want = looking ? 0 : q[2]
	f.yaw = lerp(f.yaw, nearAngle(want, f.yaw), looking ? 0.22 : 0.3)
	f.lean = lerp(f.lean, looking ? -0.24 : walking ? 0.03 : Math.sin(s * 2.2 + i * 2) * 0.035, 0.18)
	f.roll = walking ? Math.sin(beat) * 0.025 : 0
	drawSoldier(f)
}

// ============================================================================
// 10. モブ軍団
//
// ふだんは本物のモブを呼び出し、考える動き（AI）を止めて、位置と向きを毎tick こちらで決める
// 1つの部屋に出せるモブの数には上限があるので、断られたぶんは同じ形の3Dメッシュの模型で補う
// ============================================================================
const STONE = [112, 116, 118], STONE_DARK = [84, 88, 92], MOSS = [92, 112, 74], ROCK_RED = [74, 40, 36], LAVA = [255, 120, 30], FUR = [52, 50, 54], FUR_DARK = [36, 35, 39]
const golemParts = (body, dark, spot, glow) => [
	{ size: [1.14, 0.8, 0.8], pos: [0, 1.68, 0], color: body },
	{ size: [0.96, 0.6, 0.5], pos: [0, 0.98, 0], color: dark },
	{ size: [0.88, 0.7, 0.72], pos: [0, 2.35, 0], color: spot, glow },
	{ mount: "armR", size: [0.52, 1.3, 0.54], pos: [-0.8, -0.38, 0], color: body },
	{ mount: "armL", size: [0.52, 1.3, 0.54], pos: [0.8, -0.38, 0], color: body },
	{ mount: "legR", size: [0.46, 0.8, 0.54], pos: [-0.33, -0.36, 0], color: dark },
	{ mount: "legL", size: [0.46, 0.8, 0.54], pos: [0.33, -0.36, 0], color: dark },
]
const GORILLA_PARTS = [
	{ size: [1.3, 1.1, 0.62], pos: [0, 1.3, -0.1], rot: [0.35, 0, 0], color: FUR },
	{ size: [0.62, 0.62, 0.66], pos: [0, 1.98, 0.22], color: FUR_DARK },
	{ mount: "armR", size: [0.38, 1.1, 0.38], pos: [-0.66, -0.42, 0.16], color: FUR_DARK },
	{ mount: "armL", size: [0.38, 1.1, 0.38], pos: [0.66, -0.42, 0.16], color: FUR_DARK },
	{ mount: "legR", size: [0.36, 0.62, 0.38], pos: [-0.3, -0.3, 0], color: FUR_DARK },
	{ mount: "legL", size: [0.36, 0.62, 0.38], pos: [0.3, -0.3, 0], color: FUR_DARK },
]
// height は当たり判定ではなく、狙う高さと煙の大きさに使う
const MOBS = {
	zombie: { type: "Draugr Zombie", looks: ["default", "longHairClothed", "shortHairClothed", "longHairChestplate", "corrupted", "vine"], scale: 1.05, height: 1.9, voice: ["ZombieGrunt1", "ZombieGrunt2", "ZombieGrunt3"], pain: "ZombieHurt1", person: { head: "zombie" }, pose: "zombie" },
	skeleton: { type: "Draugr Skeleton", looks: ["default"], scale: 1.05, height: 1.9, voice: ["skeletonRattle1", "skeletonRattle2", "skeletonRattle3"], pain: "skeletonRattle4", person: { head: "head_0" }, pose: "zombie", bones: true },
	gorilla: { type: "Gorilla", looks: ["default"], scale: 1.45, height: 2.8, voice: ["gorillaRoar1", "gorillaIdle2"], pain: "gorillaIdle4", parts: GORILLA_PARTS, hip: 0.66, arm: 1.7 },
	golem: { type: "Cave Golem", looks: ["default", "corrupted"], scale: 1.4, height: 3.8, voice: ["golemGrunt1"], pain: "golemGrunt2", parts: golemParts(STONE, STONE_DARK, MOSS), hip: 0.76, arm: 1.95 },
	magma: { type: "Magma Golem", looks: ["default"], scale: 1.6, height: 4.3, voice: ["golemGrunt2"], pain: "golemGrunt1", parts: golemParts(ROCK_RED, [48, 28, 28], LAVA, 0.8), hip: 0.76, arm: 1.95 },
}
const BONE = [214, 208, 188]
const trySpawn = (k, p) => {
	if (!CFG.mobs.real || show.mobsFull) {
		return null
	}
	const w = world(p)
	const id = safe(() => api.attemptSpawnMob(k.type, w[0], w[1], w[2], { variation: pick(k.looks), playSoundOnSpawn: false, physicsOpts: { collidesEntities: false } }))
	if (id === null || id === undefined) {
		show.mobsFull = true // 上限まで出た。残りは模型で補う
		return null
	}
	mobIds.add(id)
	idsDirty = true
	safe(() => api.setMobAiState(id, "disabled", null, { hold: true }))
	safe(() => api.setTargetedPlayerSettingForEveryone(id, "lockHeadToBody", true, true))
	safe(() => api.setLifeformScale(id, k.scale))
	return id
}
const createMob = (kind, o) => {
	const k = MOBS[kind]
	const m = Object.assign({ kind, k, real: null, id: null, model: [], gun: [], p: [0, 1, 0], v: [0, 0, 0], yaw: Math.PI, lean: 0, roll: 0, clock: Math.random() * 2, phase: Math.random() * STEP_SEC, mode: "walk", stepSec: 0.6 }, o)
	m.real = trySpawn(k, m.p)
	if (m.real !== null) {
		return m
	}
	if (k.person) {
		m.id = createPerson(k.person, k.pose)
		if (m.id === null) {
			return null
		}
		if (k.bones) { // 骨の色の部品で包んで、スケルトンにする
			attach(m.id, "HeadMesh", [0.6, 0.6, 0.6], [0, 0.3, 0], BONE)
			attach(m.id, "TorsoNode", [0.54, 0.7, 0.28], [0, 0.35, 0], [168, 160, 140])
			attach(m.id, "ArmLeftMesh", [0.27, 0.8, 0.27], [0.06, -0.36, 0], BONE)
			attach(m.id, "ArmRightMesh", [0.27, 0.8, 0.27], [-0.06, -0.36, 0], BONE)
			attach(m.id, "LegLeftMesh", [0.27, 0.78, 0.27], [0, -0.38, 0], BONE)
			attach(m.id, "LegRightMesh", [0.27, 0.78, 0.27], [0, -0.38, 0], BONE)
		}
		return m
	}
	m.model = createModel(k.parts, k.scale)
	return m.model.some((item) => item.id !== null) ? m : null
}
// counts は { 種類: 数 }。spot(i, kind) が隊列の中の場所と動き方を返す。大きいモブから作る（メッシュが足りないときに主役を残すため）
const createArmy = (counts, spot) => {
	const list = []
	let i = 0
	for (const kind of ["magma", "golem", "gorilla", "skeleton", "zombie"]) {
		for (let n = 0; n < (counts[kind] || 0); n++) {
			const m = createMob(kind, spot(i, kind, n))
			i++
			if (m) {
				list.push(m)
			}
		}
	}
	return list
}
const drawMob = (m) => {
	if (m.mode === "gone") {
		return
	}
	if (m.real !== null) {
		const w = world(m.p)
		safe(() => {
			api.setPosition(m.real, w[0], w[1], w[2])
			api.setVelocity(m.real, m.v[0] * show.rate, m.mode === "fly" ? m.v[1] * show.rate : 0, m.v[2] * show.rate) // 歩く動きは、画面側がこの速さから作る
			setRot(m.real, [0, m.yaw, 0])
		})
		return
	}
	if (m.id !== null) {
		drawSoldier(m)
		return
	}
	const s = m.k.scale, body = { p: m.p, m: eulerToMat(m.lean, m.yaw, m.roll) }
	const beat = (m.clock / m.stepSec) * Math.PI * 2
	const swing = m.mode === "walk" ? Math.sin(beat) * 0.6 : 0
	const slam = m.slam || 0
	poseModel(m.model, {
		main: body,
		armR: childFrame(body, [0, m.k.arm, 0], s, [-swing - slam * 2.6, 0, 0]), armL: childFrame(body, [0, m.k.arm, 0], s, [swing - slam * 2.6, 0, 0]),
		legR: childFrame(body, [0, m.k.hip, 0], s, [swing, 0, 0]), legL: childFrame(body, [0, m.k.hip, 0], s, [-swing, 0, 0]),
	})
}
// 隊列を保って進む。v は [x, 0, z] の速さ
const walkMob = (m, v) => {
	const dt = show.ds
	m.clock += dt
	m.v = v
	m.p[0] += v[0] * dt
	m.p[2] += v[2] * dt
	const moving = len(v) > 0.2
	if (moving) {
		m.yaw = lerp(m.yaw, nearAngle(yawTo(v), m.yaw), clamp(dt * 8, 0, 1))
	}
	const heavy = m.model.length > 0 || m.k.height > 2.5
	const beat = ((m.clock + m.phase) / m.stepSec) * Math.PI * 2
	m.p[1] = footY(m.p[0], m.p[2]) + (moving && m.real === null ? Math.abs(Math.sin(beat / 2)) * 0.08 : 0)
	m.roll = m.real === null && moving ? Math.sin(beat / 2) * 0.05 : 0
	m.lean = m.real === null && moving ? 0.1 : 0
	const mode = moving ? "walk" : "stand"
	if (mode !== m.mode) {
		m.mode = mode
	}
	if (m.id !== null && m.legs !== moving) {
		m.legs = moving
		animateLegs(m, moving, 0.7)
	}
	if (moving && heavy) { // 重いモブは、一歩ごとに地面から煙が上がる
		const side = Math.sin(beat / 2) > 0 ? 1 : -1
		if (side !== m.side) {
			m.side = side
			particles(Object.assign({ tex: "pixel_puff_6", life: [0.4, 0.9], power: [1, 2.6], size: [0.35, 0.9], n: 5, c: show.set === "C" ? C.snow : C.dust, slow: 0.3 }, FLAT, around(add(m.p, [side * 0.4, 0.2, 0]), 0.3)))
		}
	}
	if (holeAt(m.p[0], m.p[2])) {
		m.mode = "fly"
		m.v = [v[0], 0, v[2]]
		m.fell = true
	}
}
// 爆発で宙へ飛ばす
const blowMob = (m, from, power) => {
	if (m.mode === "fly" || m.mode === "gone") {
		return
	}
	const away = norm([m.p[0] - from[0] + rnd(-0.4, 0.4), 0, m.p[2] - from[2] + rnd(-0.2, 0.6)])
	const light = m.k.height > 2.5 ? 0.72 : 1
	m.mode = "fly"
	m.v = [away[0] * rnd(4, 8) * power, rnd(7, 11.5) * power * light, away[2] * rnd(4, 8) * power]
	m.spin = [rnd(-6, 6), rnd(-7, 7), rnd(-4, 4)]
	if (m.id !== null) {
		animateLegs(m, false, 0.7)
	}
	particles(Object.assign({ life: [0.5, 1], power: [3, 9], size: [0.1, 0.3], n: 14, c: m.kind === "magma" ? C.ember : m.k.height > 2.5 ? C.rubble : C.soul, g: [0, -14, 0] }, UP, around(add(m.p, [0, m.k.height * 0.5, 0]), 0.4)))
	hear(m.k.pain, 0.7, rnd(0.8, 1.1), m.p)
}
// 消えるときは、魂のような煙を残す
const endMob = (m) => {
	m.mode = "gone"
	show.walkers.delete(m)
	particles(Object.assign({ tex: "pixel_puff_6", life: [0.6, 1.2], power: [1, 3], size: [0.4, 1], n: 10, c: C.soul, slow: 0.3 }, UP, around(add(m.p, [0, 0.6, 0]), 0.5)))
	if (m.real !== null) {
		dropMob(m.real)
	}
	dropMesh(m.id)
	dropModel(m.model)
}
const flyMob = (m) => {
	const dt = show.ds
	m.v[1] -= 19 * dt
	m.p = add(m.p, m.v, dt)
	if (m.spin) {
		m.lean += m.spin[0] * dt
		m.yaw += m.spin[1] * dt
		m.roll += m.spin[2] * dt
	}
	const overPit = show.set === "E" && (Math.abs(m.p[0]) > 6.5 || m.fell || holeAt(m.p[0], m.p[2]))
	const ground = overPit ? -13 : footY(m.p[0], m.p[2])
	if (m.v[1] < 0 && m.p[1] <= ground) {
		m.p[1] = ground
		dustRing(m.p, 0.5, overPit ? C.water : undefined)
		endMob(m)
	}
}
// 軍団をまとめて動かす。move(m, i) が歩く速さ [x, 0, z] を返す
const tickArmy = (army, s, move) => {
	army.forEach((m, i) => {
		if (m.mode === "gone") {
			return
		}
		if (m.mode === "fly") {
			flyMob(m)
		} else {
			walkMob(m, move(m, i))
			if (m.dieAt !== undefined && s >= m.dieAt) {
				blowMob(m, add(m.p, m.v, 0.4), 0.55) // 弾に倒れる
			}
		}
		drawMob(m)
	})
}
const alive = (army) => army.filter((m) => m.mode === "walk" || m.mode === "stand")
const blastArmy = (army, p, radius, power) => alive(army).forEach((m) => { if (len(sub(m.p, p)) < radius) { blowMob(m, p, power) } })
const growl = (army) => {
	const list = alive(army)
	if (list.length > 0) {
		const m = pick(list)
		hear(pick(m.k.voice), 0.55, rnd(0.75, 1), m.p)
	}
}

// ----- モブの王 -----
// 高さ約3.4ブロックの形を、大きさ K 倍で作る。手足・マント・大剣は別々に動く
const BLACK_STEEL = [44, 40, 56], DARK_STEEL = [66, 60, 82], GOLD = [255, 196, 52], VIOLET = [176, 64, 255], CAPE = [40, 14, 62]
const KING_PARTS = [
	{ size: [1.2, 0.5, 0.78], pos: [0, 1.28, 0], color: DARK_STEEL },
	{ size: [1.56, 1.1, 0.9], pos: [0, 2, 0], color: BLACK_STEEL },
	{ size: [0.6, 0.6, 0.12], pos: [0, 2.08, 0.45], rot: [0, 0, 45 * DEG], color: VIOLET, glow: 1 }, // 胸に埋めこまれた魔石
	{ size: [0.86, 0.5, 1], pos: [1.08, 2.52, 0], rot: [0, 0, -0.25], color: DARK_STEEL },
	{ size: [0.86, 0.5, 1], pos: [-1.08, 2.52, 0], rot: [0, 0, 0.25], color: DARK_STEEL },
	{ size: [0.74, 0.72, 0.74], pos: [0, 2.94, 0.05], color: [74, 92, 72] },
	{ size: [0.54, 0.12, 0.06], pos: [0, 2.98, 0.43], color: [230, 90, 255], glow: 1 }, // 光る目
	{ size: [0.9, 0.2, 0.9], pos: [0, 3.36, 0.05], color: GOLD, glow: 0.7 }, // 黄金の王冠
	{ size: [0.2, 0.46, 0.2], pos: [0, 3.64, 0.4], color: GOLD, glow: 0.75 },
	{ size: [0.18, 0.36, 0.18], pos: [0.36, 3.58, 0.3], color: GOLD, glow: 0.7 },
	{ size: [0.18, 0.36, 0.18], pos: [-0.36, 3.58, 0.3], color: GOLD, glow: 0.7 },
	{ size: [0.18, 0.36, 0.18], pos: [0.36, 3.58, -0.28], color: GOLD, glow: 0.7 },
	{ size: [0.18, 0.36, 0.18], pos: [-0.36, 3.58, -0.28], color: GOLD, glow: 0.7 },
	{ mount: "armR", size: [0.46, 1.4, 0.5], pos: [0, -0.62, 0], color: BLACK_STEEL },
	{ mount: "armL", size: [0.46, 1.4, 0.5], pos: [0, -0.62, 0], color: BLACK_STEEL },
	{ mount: "legR", size: [0.52, 1.1, 0.58], pos: [0, -0.55, 0], color: BLACK_STEEL },
	{ mount: "legL", size: [0.52, 1.1, 0.58], pos: [0, -0.55, 0], color: BLACK_STEEL },
	{ mount: "cape", size: [1.9, 1.3, 0.1], pos: [0, -0.62, 0], color: CAPE },
	{ mount: "hem", size: [2.25, 1.35, 0.1], pos: [0, -0.62, 0], color: [54, 20, 84] },
	{ mount: "sword", size: [0.66, 0.14, 3.2], pos: [0, 0, 2.1], color: VIOLET, glow: 1 }, // 紫に光る大剣
	{ mount: "sword", size: [0.24, 0.2, 3.6], pos: [0, 0, 2.2], color: [240, 205, 255], glow: 1 },
	{ mount: "sword", size: [1.3, 0.22, 0.24], pos: [0, 0, 0.42], color: DARK_STEEL },
]
const KING_SIZE = 1.75
const createKing = (p, yaw) => ({ p, yaw, parts: createModel(KING_PARTS, KING_SIZE), raise: 0, swing: 0, walk: 0, tip: p })
// raise 0〜1 で剣を天に掲げ、swing 0〜1 で前へ振り下ろす
const poseKing = (k, s) => {
	const S = KING_SIZE
	const breath = Math.sin(s * 1.6) * 0.02
	const body = { p: add(k.p, [0, breath, 0]), m: eulerToMat(k.swing * 0.35 - k.raise * (1 - k.swing) * 0.12, k.yaw, 0) }
	const arm = lerp(lerp(-0.35, -2.95, k.raise), -0.95, k.swing)
	const armR = childFrame(body, [-1.12, 2.42, 0], S, [arm, 0, 0.12])
	const tilt = lerp(lerp(0.95, 0.15, k.raise), 0.35, k.swing) // 腕に対する剣の角度
	const sword = childFrame(armR, [0, -1.3, 0.12], S, [90 * DEG - tilt, 0, 0])
	const step = Math.sin(s * 5) * 0.45 * k.walk
	const flap = 0.22 + Math.sin(s * 2.3) * 0.09 + k.walk * 0.2 + k.raise * 0.12
	const cape = childFrame(body, [0, 2.56, -0.5], S, [flap, 0, 0])
	poseModel(k.parts, {
		main: body, armR, sword, armL: childFrame(body, [1.12, 2.42, 0], S, [-0.15 + k.raise * -0.5 + step * 0.6, 0, -0.16]),
		legR: childFrame(body, [-0.32, 1.1, 0], S, [step, 0, 0]), legL: childFrame(body, [0.32, 1.1, 0], S, [-step, 0, 0]),
		cape, hem: childFrame(cape, [0, -1.24, 0], S, [0.12 + Math.sin(s * 2.3 - 0.9) * 0.13, 0, 0]),
	})
	k.tip = at(sword, [0, 0, 3.5], S)
	k.blade = at(sword, [0, 0, 1.8], S)
	k.head = at(body, [0, 2.9, 0], S)
}
// 大剣にまとわりつく紫の炎
const kingAura = (k, a, s) => often(a, "aura", s, 0.1, () => {
	particles(Object.assign({ life: [0.35, 0.8], power: [0.6, 2], size: [0.18, 0.5], n: 7, c: C.purple }, UP, { a: k.blade, b: k.tip }))
	particles(Object.assign({ life: [0.8, 1.6], power: [0.5, 1.6], size: [0.14, 0.34], n: 4, c: C.purple }, UP, around(add(k.p, [0, 0.8, 0]), 1.7)))
})

// ============================================================================
// 11. 飛び散るブロック・砲台・戦車・航空機
// ============================================================================
// 放物線で飛び、地面で止まる
const debris = (p, names, n, speed, out, big) => {
	for (let i = 0; i < n; i++) {
		const size = rnd(0.3, big || 0.95)
		const id = createBlock(names.length > 0 ? pick(names) : "Messy Stone", size)
		if (id === null) {
			return
		}
		show.debris.push({
			id, size, p: add(p, [rnd(-1.5, 1.5), rnd(-1, 1.5), rnd(-1.5, 1.5)]), r: [rnd(0, 6), rnd(0, 6), rnd(0, 6)], spin: [rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)],
			v: [out[0] * rnd(0.3, 1.1) * speed + rnd(-0.5, 0.5) * speed, rnd(0.45, 1.15) * speed, out[2] * rnd(0.3, 1.1) * speed + rnd(-0.5, 0.5) * speed],
		})
	}
}
const tickDebris = () => {
	const dt = show.ds
	for (const d of show.debris) {
		if (d.rest) {
			continue
		}
		d.v[1] -= 20 * dt
		d.p = add(d.p, d.v, dt)
		d.r = add(d.r, d.spin, dt)
		const pit = show.set === "E" && Math.abs(d.p[0]) > 7
		const floor = (pit ? -14 : footY(d.p[0], d.p[2])) + d.size / 2
		if (d.p[1] <= floor) {
			d.p[1] = floor
			if (d.v[1] < -7 && !pit) {
				d.v = [d.v[0] * 0.45, -d.v[1] * 0.28, d.v[2] * 0.45]
				d.spin = d.spin.map((v) => v * 0.5)
			} else {
				d.rest = true
				d.r = [0, d.r[1], 0]
			}
		}
		place(d.id, d.p, d.size, d.r)
	}
}

const OLIVE = [98, 104, 64], OLIVE_DARK = [74, 80, 50], CAMO_BROWN = [104, 86, 58], TRACK_BLACK = [38, 37, 36], STEEL = [70, 74, 78], NAVY = [44, 52, 72]
const MG_PARTS = [
	{ size: [0.7, 0.9, 0.7], pos: [0, 0.45, 0], rot: [0, 45 * DEG, 0], color: STEEL },
	{ mount: "gun", size: [0.9, 0.7, 0.08], pos: [0, 0.1, 0.42], color: NAVY },
	{ mount: "gun", size: [0.26, 0.28, 1], pos: [0, 0, 0], color: GUN_STEEL },
	{ mount: "gun", size: [0.11, 0.11, 1.5], pos: [0, 0.03, 1.2], color: GUN_BLACK },
]
const AT_PARTS = [
	{ size: [2.3, 0.7, 0.9], pos: [0, 0.4, 0], color: STEEL },
	{ mount: "gun", size: [2.1, 1.15, 0.14], pos: [0, 0.12, 0.35], rot: [-0.2, 0, 0], color: NAVY },
	{ mount: "gun", size: [0.5, 0.5, 1.3], pos: [0, 0, -0.2], color: GUN_STEEL },
	{ mount: "gun", size: [0.24, 0.24, 3.4], pos: [0, 0.04, 2], rot: [0, 0, 45 * DEG], color: GUN_BLACK },
	{ mount: "gun", size: [0.4, 0.34, 0.5], pos: [0, 0.04, 3.6], color: GUN_STEEL },
]
const TURRETS = {
	mg: { parts: MG_PARTS, pivot: [0, 1.15, 0], muzzle: [0, 0.03, 2], gap: 0.08, flash: 1.7 },
	at: { parts: AT_PARTS, pivot: [0, 1.05, 0], muzzle: [0, 0.04, 3.95], gap: 1.25, flash: 3.4 },
}
const createTurret = (kind, p) => ({ kind: TURRETS[kind], heavy: kind === "at", p, recoil: 0, next: rnd(0, 0.6), model: createModel(TURRETS[kind].parts, 1) })
// 首をわずかに振って目標を追いながら撃ち続ける
const tickTurret = (g, s, target) => {
	const goal = add(target, [Math.sin(s * 2.1 + g.p[0]) * 3.2, Math.sin(s * 3.3) * 0.6, Math.cos(s * 1.7 + g.p[0]) * 3])
	const stand = { p: g.p, m: eulerToMat(0, yawTo(sub(goal, g.p)), 0) }
	const d = norm(sub(goal, at(stand, g.kind.pivot)))
	g.recoil = Math.max(0, g.recoil - show.ds * (g.heavy ? 2.4 : 12))
	const gun = { p: add(at(stand, g.kind.pivot), d, -(g.heavy ? 0.7 : 0.12) * g.recoil), m: eulerToMat(pitchTo(d), yawTo(d), 0) }
	poseModel(g.model, { main: stand, gun })
	if (s < g.next) {
		return
	}
	g.next = s + g.kind.gap
	g.recoil = 1
	const m = at(gun, g.kind.muzzle)
	muzzleFlash(m, d, g.kind.flash)
	tracer(m, add(goal, [rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5)]), C.tracer, g.heavy ? 130 : 105, g.heavy ? 0.2 : 0.11)
	if (g.heavy) {
		particles(Object.assign({ tex: "pixel_puff_6", a: m, life: [0.6, 1.3], power: [2, 6], size: [0.8, 1.7], n: 14, c: C.white, slow: 0.2 }, cone(d, 0.5)))
		hear("cannonFire2", 0.8, 0.8, g.p)
	} else {
		hear("submachine_shot_01", 0.45, 0.7, g.p)
	}
}

// ----- 主力戦車（9部品）-----
const TANK_SCALE = 1.12
const TANK_PARTS = [
	{ size: [0.8, 0.96, 6.1], pos: [1.44, 0.5, 0], color: TRACK_BLACK }, // 履帯
	{ size: [0.8, 0.96, 6.1], pos: [-1.44, 0.5, 0], color: TRACK_BLACK },
	{ size: [3.92, 0.88, 5.3], pos: [0, 0.97, -0.4], color: OLIVE }, // 車体の上半分と、履帯を覆うサイドスカート
	{ size: [2.3, 0.5, 2.2], pos: [0, 0.94, 2.5], rot: [0.42, 0, 0], color: OLIVE_DARK }, // 傾いた前面装甲
	{ size: [2.2, 0.3, 1.7], pos: [0, 1.46, -2.15], color: CAMO_BROWN }, // 後ろの機関室
	{ mount: "turret", size: [2.5, 0.74, 2.7], pos: [0, 0.4, -0.75], color: OLIVE },
	{ mount: "turret", size: [1.8, 0.68, 1.8], pos: [0, 0.38, 0.72], rot: [0, 45 * DEG, 0], color: CAMO_BROWN }, // くさび形の砲塔前面
	{ mount: "gun", size: [0.27, 0.27, 5.2], pos: [0, 0, 3.5], rot: [0, 0, 45 * DEG], color: OLIVE_DARK }, // 120mm の長い砲身
	{ mount: "turret", size: [0.17, 0.2, 1.7], pos: [-0.6, 1.06, 0.4], color: GUN_BLACK },
]
const createTank = (x, z) => ({ x, z, gone: 0, recoil: 0, dip: 0, dust: 0, turn: 0, model: createModel(TANK_PARTS, TANK_SCALE) })
// speed で前（+z）へ進み、砲塔は target へ向く。走行の振動・砂煙・砲身の後退と復帰つき
const tickTank = (k, s, speed, target, settle) => {
	const dt = show.ds
	k.z += speed * dt
	k.gone += speed * dt
	k.recoil = Math.max(0, k.recoil - dt * 1.7)
	k.dip *= Math.pow(0.05, dt)
	const z = k.gone + k.x
	const bump = Math.sin(z * 3.1) * 0.03 + Math.sin(z * 7.3) * 0.018 + Math.sin(s * 34 + k.x) * 0.007
	const ground = footY(k.x, k.z)
	const hull = { p: [k.x, ground + bump + 0.03, k.z], m: eulerToMat(Math.sin(z * 2.3) * 0.02 - k.dip * 0.085, 0, Math.sin(z * 1.7 + 1) * 0.014) }
	const aim = sub(target, add(hull.p, [0, 2, 0]))
	k.turn = lerp(k.turn, yawTo(aim), clamp(dt * (settle || 3), 0, 1))
	const turret = childFrame(hull, [0, 1.38, -0.1], TANK_SCALE, [0, k.turn, 0])
	const gun = childFrame(turret, [0, 0.4, 0.4 - k.recoil * k.recoil * 1.15], TANK_SCALE, [pitchTo(aim), 0, 0])
	poseModel(k.model, { main: hull, turret, gun })
	k.hull = hull
	k.muzzle = at(gun, [0, 0, 6.2], TANK_SCALE)
	k.dir = norm(sub(k.muzzle, gun.p))
	if (speed > 0.3 && s >= k.dust) {
		k.dust = s + 0.06
		for (const side of [1.6, -1.6]) {
			const p = at(hull, [side, 0.25, -3.2], TANK_SCALE)
			particles({ tex: "pixel_puff_6", a: add(p, [-0.35, 0, -0.2]), b: add(p, [0.35, 0.5, 0.2]), d1: [-0.6, 0.25, -1], d2: [0.6, 0.95, -0.5], life: [0.8, 1.7], power: [1.4, 3.4], size: [0.5, 1.3], n: 3, c: C.dust, slow: 0.3 })
		}
		particles({ tex: "pixel_puff_6", a: at(hull, [0.7, 1.7, -3], TANK_SCALE), d1: [-0.2, 0.7, -0.5], d2: [0.2, 1.3, -0.2], life: [0.6, 1.2], power: [0.8, 1.8], size: [0.3, 0.7], n: 1, c: C.black })
	}
}
// 主砲を撃つ。砲身が後退し、巨大な火球と煙が出る
const fireTank = (k) => {
	k.recoil = 1
	k.dip = 1
	const m = k.muzzle, d = k.dir
	muzzleFlash(m, d, 7)
	particles(Object.assign({ a: m, b: add(m, d, 2.4), life: [0.12, 0.36], power: [8, 26], size: [0.8, 2.3], n: 60, c: C.fire, slow: 0.2 }, cone(d, 0.3)))
	particles(Object.assign({ tex: "pixel_puff_6", a: m, b: add(m, d, 1.5), life: [0.6, 1.4], power: [4, 12], size: [0.7, 1.7], n: 22, c: C.white, slow: 0.12 }, cone(d, 0.42)))
	particles(Object.assign({ tex: "pixel_puff_6", a: [m[0] - 1.5, m[1] - 1.4, m[2] - 3], b: [m[0] + 1.5, m[1] - 1.2, m[2] + 1], life: [0.5, 1.1], power: [4, 8], size: [0.4, 1], n: 20, c: C.dust, slow: 0.15 }, FLAT))
	boom(m, 1)
	hear("cannonFire2", 1, 0.5)
	shake("mid")
	flash("fire")
}

// ----- ステルス戦闘機（YF-23風、8部品）-----
const JET_SCALE = 1.75
const JET_DARK = [62, 68, 78], JET_LIGHT = [92, 99, 110]
const JET_PARTS = [
	{ size: [1.6, 0.64, 5], pos: [0, -0.04, -1.2], color: JET_DARK },
	{ size: [0.66, 0.66, 4.6], pos: [0, -0.02, 2.1], rot: [2.5 * DEG, 0, 45 * DEG], color: JET_LIGHT },
	{ size: [0.62, 0.62, 1.8], pos: [0, 0.3, 1.5], rot: [7 * DEG, 0, 45 * DEG], color: [150, 118, 50] },
	{ size: [4.2, 0.13, 4.2], pos: [0, 0.06, -1.1], rot: [0, 45 * DEG, 0], color: JET_LIGHT },
	{ size: [0.11, 1.5, 1.6], pos: [1.12, 0.78, -2.7], rot: [-0.34, 0, -0.6], color: JET_DARK },
	{ size: [0.11, 1.5, 1.6], pos: [-1.12, 0.78, -2.7], rot: [-0.34, 0, 0.6], color: JET_DARK },
	{ size: [0.52, 0.36, 0.7], pos: [0.42, 0, -3.85], color: [255, 132, 52], glow: 0.85 },
	{ size: [0.52, 0.36, 0.7], pos: [-0.42, 0, -3.85], color: [255, 132, 52], glow: 0.85 },
]
const BOMB_PARTS = [
	{ size: [0.52, 0.52, 1.9], pos: [0, 0, 0], rot: [0, 0, 45 * DEG], color: [74, 82, 58] },
	{ size: [0.9, 0.9, 0.42], pos: [0, 0, -0.95], color: [48, 52, 44] },
]
// 道順 keys（時刻 t と位置 p）の上の、時刻 s での位置・速度・傾き。傾き（バンク）は曲がり具合から決まる
const flightAt = (keys, s) => {
	const last = keys[keys.length - 1].t
	const where = (u) => {
		if (u < keys[0].t) { // 始まりより前と終わりより後は、同じ速さでまっすぐ
			return add(keys[0].p, sub(curve(keys, keys[0].t + 0.05, (k) => k.p), keys[0].p), (u - keys[0].t) / 0.05)
		}
		if (u > last) {
			return add(keys[keys.length - 1].p, sub(keys[keys.length - 1].p, curve(keys, last - 0.05, (k) => k.p)), (u - last) / 0.05)
		}
		return curve(keys, u, (k) => k.p)
	}
	const p = where(s)
	const v = sub(where(s + 0.03), where(s - 0.03)).map((n) => n / 0.06)
	const v1 = sub(where(s - 0.25), where(s - 0.35)), v2 = sub(where(s + 0.35), where(s + 0.25))
	const right = [Math.cos(yawTo(v)), 0, -Math.sin(yawTo(v))]
	const pull = (sub(v2, v1)[0] * right[0] + sub(v2, v1)[2] * right[2]) / 0.1 / 0.6
	return { p, v, bank: -Math.atan2(pull, 13) * 1.05 }
}
const jetFrame = (f) => ({ p: f.p, m: eulerToMat(pitchTo(f.v), yawTo(f.v), f.bank) })
const createJet = (keys) => ({ keys, model: createModel(JET_PARTS, JET_SCALE), last: null })
// power は排気の強さ 0〜1。翼端の白い筋は曲がるほど濃い
const flyJet = (j, s, power) => {
	const f = flightAt(j.keys, s)
	j.frame = jetFrame(f)
	j.v = f.v
	poseModel(j.model, { main: j.frame })
	// 機体は少し遅れて画面に出る。炎と筋は、いま見えている位置から出す
	const seen = jetFrame(flightAt(j.keys, s - CFG.camera.delaySec * show.rate))
	const back = matVec(seen.m, [0, 0, -1])
	const step = j.last ? sub(j.last, seen.p) : [0, 0, 0]
	if (power > 0.02) {
		for (const side of [0.42, -0.42]) { // 左右のノズル。青白い芯と、外側のオレンジの炎
			const n = at(seen, [side, 0, -4.3], JET_SCALE)
			particles(Object.assign({ a: n, b: add(n, back, 0.6 + 1.6 * power), life: [0.05, 0.1], power: [2, 10 * power + 1], size: [0.4 + 0.2 * power, 0.55 + 0.45 * power], n: 7, c: C.core }, cone(back, 0.05)))
			particles(Object.assign({ a: n, b: add(n, step, 0.55), life: [0.08, 0.2], power: [2, 9 * power + 1], size: [0.4, 0.6 + 0.6 * power], n: 9, c: C.burner }, cone(back, 0.1)))
		}
	}
	if (j.last && len(step) > 0.8) {
		for (const side of [2.95, -2.95]) {
			const n = at(seen, [side, 0.06, -1.1], JET_SCALE)
			for (let k = 0; k < 2; k++) {
				const q = add(n, step, k / 2)
				particles({ a: q, b: add(q, step, 0.5), d1: [-0.05, -0.05, -0.05], d2: [0.05, 0.05, 0.05], life: [0.5, 1.1], power: [0, 0.3], size: [0.16, 0.34], n: 5, c: C.vapor })
			}
		}
	}
	j.last = seen.p
}
// 爆弾倉から落とす。target に落ちるまで time 秒かける
const dropBomb = (j, target, time, side, scale) => {
	const p = at(j.frame, [side, -0.7, -0.6], JET_SCALE)
	hear("carDoorClose", 0.6, 0.6)
	show.bombs.push({ from: p, v: j.v, to: target, t: 0, time, model: createModel(scale < 1 ? BOMB_PARTS.slice(0, 1) : BOMB_PARTS, scale) })
}
// 落ちていく爆弾。着いたら hit(b) を呼ぶ
const tickBombs = (hit) => {
	for (const b of show.bombs) {
		if (b.done) {
			continue
		}
		b.t += show.ds
		const k = clamp(b.t / b.time, 0, 1)
		const mid = add(b.from, b.v, b.time * 0.36)
		const where = (u) => bezier([b.from, [mid[0], b.from[1], mid[2]], b.to], u)
		const p = where(k)
		const d = sub(where(Math.min(1, k + 0.02)), where(Math.max(0, k - 0.02)))
		poseModel(b.model, { main: { p, m: eulerToMat(pitchTo(d), yawTo(d), b.t * 3) } })
		if (k >= 1) {
			b.done = true
			dropModel(b.model)
			hit(b)
		}
	}
}
// まっすぐ飛ぶ砲弾（lava は溶岩の岩で、山なりに飛ぶ）。着いたら hit() を呼ぶ
const launch = (from, to, time, lava, hit) => show.shells.push({
	from, to, time, lava, hit, t: 0, id: lava ? createBox([1.2, 1.2, 1.2], LAVA, 0.9) : createBox([0.34, 0.34, 1.5], [255, 206, 110], 1), size: lava ? 1.2 : 0.34,
})
const tickShells = () => {
	for (const b of show.shells) {
		if (b.done) {
			continue
		}
		b.t += show.ds
		const k = clamp(b.t / b.time, 0, 1)
		const p = mix(b.from, b.to, k)
		if (b.lava) {
			p[1] += Math.sin(k * Math.PI) * len(sub(b.to, b.from)) * 0.16
		}
		const d = norm(sub(b.to, b.from))
		place(b.id, p, b.size, b.lava ? [b.t * 7, b.t * 5, 0] : [pitchTo(d), yawTo(d), b.t * 14])
		particles(Object.assign({ a: add(p, d, -1), b: add(p, d, -0.2), life: [0.12, 0.34], power: [0.2, 1.4], size: b.lava ? [0.5, 1.1] : [0.22, 0.5], n: 7, c: b.lava ? C.fire : C.burner }, cone(d.map((v) => -v), 0.3)))
		if (show.rate < 1 && !b.lava) { // スローの間は、砲弾のまわりに空気の輪が見える
			particles(Object.assign({ life: [0.1, 0.2], power: [1, 5], size: [0.1, 0.22], n: 12, c: C.vapor }, { d1: [-1, -1, -0.1], d2: [1, 1, 0.1] }, around(p, 0.15)))
		}
		if (k >= 1) {
			b.done = true
			dropMesh(b.id)
			b.hit()
		}
	}
}
// ----- 大型輸送機（C-130風、10部品。プロペラは粒で描く）-----
const PLANE_SCALE = 1.5
const PLANE_GREY = [122, 130, 134], PLANE_DARK = [92, 100, 106]
const PLANE_PARTS = [
	{ size: [2.7, 2.7, 9.4], pos: [0, 0, 0.6], color: PLANE_GREY },
	{ size: [2.2, 1.9, 2], pos: [0, -0.25, 6], rot: [0.22, 0, 0], color: PLANE_DARK },
	{ size: [1.7, 1.5, 4.6], pos: [0, 0.75, -5.8], rot: [-0.2, 0, 0], color: PLANE_GREY }, // せり上がった後部
	{ size: [17.6, 0.3, 2.3], pos: [0, 1.55, 1.4], color: PLANE_DARK },
	{ size: [0.3, 3.3, 2.1], pos: [0, 2.7, -7.1], rot: [-0.3, 0, 0], color: PLANE_DARK },
	{ size: [6.6, 0.22, 1.5], pos: [0, 1.35, -7.3], color: PLANE_GREY },
	{ size: [0.72, 0.72, 2.9], pos: [2.9, 1.2, 2.3], color: STEEL },
	{ size: [0.72, 0.72, 2.9], pos: [-2.9, 1.2, 2.3], color: STEEL },
	{ size: [0.66, 0.66, 2.6], pos: [5.8, 1.25, 2.3], color: STEEL },
	{ size: [0.66, 0.66, 2.6], pos: [-5.8, 1.25, 2.3], color: STEEL },
]
const flyPlane = (a, frame, s) => {
	poseModel(a.plane, { main: frame })
	a.planeFrame = frame
	often(a, "props", s, 0.05, () => {
		for (const x of [2.9, -2.9, 5.8, -5.8]) { // 回るプロペラ
			const hub = at(frame, [x, 1.22, 3.95], PLANE_SCALE)
			const ang = s * 31 + x
			for (let i = 0; i < 3; i++) {
				const w = ang + (i * Math.PI * 2) / 3
				const tip = at(frame, [x + Math.sin(w) * 1.25, 1.22 + Math.cos(w) * 1.25, 3.95], PLANE_SCALE)
				particles(Object.assign({ a: hub, b: tip, life: [0.05, 0.08], power: [0, 0.1], size: [0.16, 0.24], n: 6, c: [shade(0, [60, 64, 70, 0.8])] }, UP))
			}
			particles({ tex: "pixel_puff_6", a: at(frame, [x, 1, 0.6], PLANE_SCALE), d1: matVec(frame.m, [-0.05, -0.05, -1]), d2: matVec(frame.m, [0.05, 0.05, -1]), life: [0.4, 0.9], power: [2, 5], size: [0.3, 0.7], n: 1, c: [shade(0, [120, 120, 120, 0.3]), shade(1, [150, 150, 150, 0])] })
		}
	})
}

// ----- 空挺兵のハンググライダー（3部品）-----
const GLIDER_PARTS = [
	{ size: [2.9, 0.07, 1.5], pos: [1.35, 0, -0.1], rot: [0, 0.3, 0.1], color: [44, 98, 216], glow: 0.5 },
	{ size: [2.9, 0.07, 1.5], pos: [-1.35, 0, -0.1], rot: [0, -0.3, -0.1], color: [44, 98, 216], glow: 0.5 },
	{ size: [0.22, 0.14, 2.5], pos: [0, 0.06, 0.1], color: [232, 238, 244] },
]
const createTrooper = () => {
	const t = createSoldier({ far: true })
	if (t) {
		t.wing = createModel(GLIDER_PARTS, 1)
	}
	return t
}
// 腹ばいに近い姿勢で翼にぶら下がり、曲がる向きへ体を傾けて飛ぶ
const flyTrooper = (k, f) => {
	k.p = f.p
	k.v = f.v
	k.yaw = nearAngle(yawTo(f.v), k.yaw)
	k.lean = clamp(0.95 + pitchTo(f.v) * 0.35, 0.5, 1.35)
	k.roll = f.bank * 0.7
	const m = eulerToMat(clamp(pitchTo(f.v) * 0.7, -0.4, 0.75), k.yaw, k.roll)
	k.aim = matVec(m, [0.1, -0.25, 1])
	drawSoldier(k)
	poseModel(k.wing, { main: { p: add(add(f.p, matVec(m, [0, 1, 0]), 1.9), matVec(m, [0, 0, 1]), 0.75), m } })
}

// ============================================================================
// 12. 司令室の3D戦略地図
// 高さ h は机の上から数える。右が東（+x）、奥が北（+z）
// ============================================================================
const DESK = 4 // 作戦机の上の高さ
const M_GRASS = [96, 158, 66], M_PLAIN = [128, 176, 84], M_FOREST = [48, 104, 52], M_SNOW = [226, 236, 246], M_SAND = [214, 190, 126], M_DARK = [46, 28, 66], M_SEA = [38, 92, 158], M_STONE = [132, 136, 142], M_MOON = [120, 140, 236]
const BLUE_GLOW = [40, 130, 255], PURPLE_GLOW = [190, 60, 255]
// { 中心 x・z, 底の高さ h, 大きさ, 色, 光り方 }
const LAND = [
	{ x: 0, z: 0, h: 0, size: [19.4, 0.2, 13.4], color: M_SEA, glow: 0.5 },
	{ x: -0.6, z: -3.9, h: 0.2, size: [15.4, 0.4, 4.4], color: M_GRASS },
	{ x: 0.5, z: 0.5, h: 0.2, size: [15.8, 0.36, 3.6], color: M_PLAIN },
	{ x: -0.2, z: 3.7, h: 0.2, size: [14.6, 0.44, 2.9], color: M_SNOW },
	{ x: 0.6, z: 5.5, h: 0.2, size: [9.4, 0.6, 1.9], color: M_DARK, glow: 0.6 },
	{ x: 7.6, z: -2.9, h: 0.24, size: [2.8, 0.42, 4], color: M_SAND },
	{ x: -7.4, z: -0.2, h: 0.24, size: [2.4, 0.5, 5.4], color: M_FOREST },
	{ x: 0.4, z: -1.5, h: 0.14, size: [16.4, 0.3, 0.7], color: [54, 140, 214], glow: 0.7 }, // 国境の川
	// 山脈
	{ x: -5.2, z: 2.4, h: 0.6, size: [1.7, 0.8, 1.3], color: M_STONE }, { x: -5.1, z: 2.45, h: 1.4, size: [0.9, 0.6, 0.7], color: M_SNOW },
	{ x: -3.4, z: 3.1, h: 0.6, size: [1.4, 1.1, 1.1], color: M_STONE }, { x: -3.4, z: 3.1, h: 1.7, size: [0.7, 0.6, 0.6], color: M_SNOW },
	{ x: 5.4, z: 2.9, h: 0.6, size: [1.8, 1, 1.2], color: M_STONE }, { x: 5.5, z: 2.9, h: 1.6, size: [0.9, 0.6, 0.7], color: M_SNOW },
	// 暗黒城
	{ x: 0.6, z: 5.6, h: 0.8, size: [1.5, 1.3, 0.9], color: [58, 40, 80] }, { x: 0.6, z: 5.6, h: 2.1, size: [0.7, 0.9, 0.6], color: [70, 46, 98] },
	{ x: -0.5, z: 5.5, h: 0.8, size: [0.45, 2.1, 0.45], color: [58, 40, 80] }, { x: 1.7, z: 5.5, h: 0.8, size: [0.45, 2.1, 0.45], color: [58, 40, 80] },
	{ x: 0.6, z: 5.12, h: 0.8, size: [0.5, 0.8, 0.1], color: PURPLE_GLOW, glow: 1 },
	// 国境の町
	{ x: -5, z: -3.2, h: 0.6, size: [0.7, 0.5, 0.7], color: [226, 208, 172] }, { x: -5, z: -3.2, h: 1.1, size: [0.85, 0.3, 0.5], color: [168, 58, 48] },
	{ x: -3.9, z: -3.8, h: 0.6, size: [0.6, 0.6, 0.7], color: [226, 208, 172] }, { x: -3.9, z: -3.8, h: 1.2, size: [0.75, 0.3, 0.5], color: [168, 58, 48] },
	{ x: -5.3, z: -4.5, h: 0.6, size: [0.7, 0.45, 0.6], color: [226, 208, 172] }, { x: -5.3, z: -4.5, h: 1.05, size: [0.85, 0.3, 0.45], color: [60, 98, 168] },
	{ x: -4.2, z: -2.6, h: 0.6, size: [0.35, 1.2, 0.35], color: [236, 226, 200] },
	// 巨大橋
	{ x: 0.6, z: -1.5, h: 0.6, size: [0.8, 0.14, 1.9], color: [176, 172, 164] },
	{ x: 0.24, z: -1.5, h: 0.74, size: [0.1, 0.24, 1.9], color: [150, 160, 170] }, { x: 0.96, z: -1.5, h: 0.74, size: [0.1, 0.24, 1.9], color: [150, 160, 170] },
	// ムーンストーン要塞
	{ x: 4.6, z: -3.6, h: 0.6, size: [2.2, 0.55, 1.2], color: [146, 150, 160] }, { x: 4.6, z: -3.9, h: 1.15, size: [1.4, 0.6, 0.7], color: [160, 164, 176] },
	{ x: 4.6, z: -3.9, h: 1.75, size: [0.6, 0.6, 0.45], color: M_MOON, glow: 0.8 }, { x: 4.6, z: -2.98, h: 0.85, size: [2.2, 0.12, 0.06], color: M_MOON, glow: 1 },
	// 空軍基地
	{ x: 0.2, z: -5, h: 0.6, size: [0.6, 0.05, 1.7], color: [84, 88, 94] }, { x: 1.2, z: -5.1, h: 0.6, size: [0.8, 0.45, 0.7], color: [170, 176, 180] },
	// 森
	{ x: -7.8, z: 1.2, h: 0.7, size: [0.5, 0.8, 0.5], color: [34, 82, 40] }, { x: -7, z: -0.4, h: 0.7, size: [0.5, 0.7, 0.5], color: [40, 92, 46] },
	{ x: -7.9, z: -1.7, h: 0.7, size: [0.5, 0.9, 0.5], color: [34, 82, 40] },
]
const createLand = () => LAND.forEach((q) => {
	place(createBox(q.size, q.color, q.glow === undefined ? 0.48 : q.glow), [q.x, DESK + q.h + q.size[1] / 2, q.z], q.size[1], [0, 0, 0])
})
// 侵攻の矢印。route は通る点（ベジェ）[x, 高さ, z]。parts 個の板が道にそって光り、先端の矢じりが進む
const createArrow = (route, parts, color, late) => {
	const item = (size) => createBox(size, color, 1)
	return { route, late: late || 0, body: Array.from({ length: parts }, () => item([0.46, 0.1, 0.62])), head: [item([0.36, 0.12, 1.1]), item([0.36, 0.12, 1.1])] }
}
const under = (p) => [p[0], DESK - 0.8, p[2]] // まだ光っていない板や、明滅で消えている板は、真下の机の中に隠す
// grow は 0〜1 の伸び具合。blink は先端が激しく明滅しているか
const tickArrow = (a, s, grow, blink) => {
	const g = clamp(grow, 0, 1)
	const point = (k) => { const p = bezier(a.route, k); return [p[0], DESK + p[1], p[2]] }
	const n = a.body.length
	a.body.forEach((id, i) => {
		const k = (i + 0.4) / (n + 0.6)
		const on = k < g - 0.02 && !(blink && i > n - 4 && Math.sin(s * 19 + i) > 0.35)
		const p = point(k), d = sub(point(Math.min(1, k + 0.02)), point(k))
		const pulse = Math.sin(s * 5 - i * 0.8) * 0.05
		place(id, on ? add(p, [0, pulse, 0]) : under(p), 0.1, on ? [pitchTo(d), yawTo(d), 0] : [0, 0, 0])
	})
	const tip = point(g), d = sub(point(Math.min(1, g + 0.02)), point(Math.max(0, g - 0.02)))
	const yaw = yawTo(d)
	a.tip = tip
	a.head.forEach((id, i) => {
		const side = i === 0 ? 1 : -1
		const m = eulerToMat(0, yaw, 0)
		place(id, g > 0.02 ? add(tip, matVec(m, [side * 0.34, 0.03, -0.1])) : under(tip), 0.12, [0, yaw - side * 0.72, 0])
	})
}
const mapSpark = (p, color, n) => particles(Object.assign({ life: [0.25, 0.6], power: [0.8, 2.6], size: [0.05, 0.13], n, c: color, g: [0, -4, 0], add: true }, UP, around(p, 0.2)))
// 戦線。青と紫の板が並び、交互に明滅する。points は [x, z] の一覧
const createFront = (points) => points.map((p, i) => {
	const next = points[Math.min(i + 1, points.length - 1)], prev = points[Math.max(0, i - 1)]
	const yaw = Math.atan2(next[0] - prev[0], next[1] - prev[1])
	const side = [Math.cos(yaw), 0, -Math.sin(yaw)]
	return { p: [p[0], DESK + 0.78, p[1]], yaw, side, blue: createBox([0.24, 0.12, 1], BLUE_GLOW, 1), purple: createBox([0.24, 0.12, 1], PURPLE_GLOW, 1) }
})
const tickFront = (front, s, push) => front.forEach((f, i) => {
	const beat = Math.sin(s * 2.4 + i * 0.7)
	const north = f.side[2] >= 0 ? 1 : -1
	const sway = push * Math.sin(s * 1.1 + i * 0.5) * 0.18
	place(f.blue, add([f.p[0], f.p[1] + Math.max(0, beat) * 0.12, f.p[2] + sway], f.side, -0.17 * north), 0.12, [0, f.yaw, 0])
	place(f.purple, add([f.p[0], f.p[1] + Math.max(0, -beat) * 0.12, f.p[2] + sway], f.side, 0.17 * north), 0.12, [0, f.yaw, 0])
})
// 地図の上を動く、小さな兵器と軍勢の印
const createIcon = (kind) => (kind === "tank"
	? createModel([{ size: [0.5, 0.2, 0.7], pos: [0, 0.1, 0], color: [60, 120, 220], glow: 0.7 }, { size: [0.3, 0.16, 0.34], pos: [0, 0.28, -0.04], color: [80, 144, 240], glow: 0.7 }, { size: [0.08, 0.08, 0.5], pos: [0, 0.3, 0.34], color: [200, 224, 255], glow: 0.8 }], 1)
	: kind === "jet"
		? createModel([{ size: [0.14, 0.12, 0.9], pos: [0, 0, 0], color: [190, 214, 255], glow: 0.8 }, { size: [0.9, 0.05, 0.34], pos: [0, 0, -0.08], color: [80, 144, 240], glow: 0.8 }], 1)
		: createModel([{ size: [0.36, 0.42, 0.3], pos: [0, 0.21, 0], color: [96, 40, 140], glow: 0.7 }, { size: [0.3, 0.26, 0.28], pos: [0, 0.55, 0], color: [120, 170, 96], glow: 0.6 }], 1))
const setIcon = (model, p, yaw, bob) => poseModel(model, { main: { p: [p[0], DESK + p[1] + bob, p[2]], m: eulerToMat(0, yaw, 0) } })

// ============================================================================
// 13. 全6チャプター。1つのカットは次の形
//   set … 使うセット / sec … 長さ / cam … カメラの動き / look … 空と霧 / tint(t) … 画面の色あい / slow … バレットタイム
//   start() … 出演者を作る / open() … 始まりの音 / tick(a, s, t) … 毎tick の動き。s はスロー込みの時間、t は実際の秒数
// ============================================================================
const NO_LOOK = { fogBlockDistanceOverride: null, fogColourOverride: null, fogOnSkybox: false, skyLightColourOverride: null, visionMinLightColour: null }
const mood = (o) => Object.assign({}, NO_LOOK, o)
const LOOKS = {
	peace: mood({ fogBlockDistanceOverride: 130, fogColourOverride: "#cfe4f2" }),
	omen: mood({ fogBlockDistanceOverride: 105, fogColourOverride: "#a3a4c8", fogOnSkybox: true, skyLightColourOverride: "#d6cfec" }),
	room: mood({ visionMinLightColour: "#a8a4b4" }),
	dark: mood({ fogBlockDistanceOverride: 115, fogColourOverride: "#5b4586", fogOnSkybox: true, skyLightColourOverride: "#c0b0e4", visionMinLightColour: "#7a7090" }),
	base: mood({ fogBlockDistanceOverride: 150, fogColourOverride: "#d8c8b4" }),
	street: mood({ fogBlockDistanceOverride: 95, fogColourOverride: "#b09a84", fogOnSkybox: true }),
	raid: mood({ fogBlockDistanceOverride: 170, fogColourOverride: "#b8a690" }),
	canyon: mood({ fogBlockDistanceOverride: 110, fogColourOverride: "#d0a684", fogOnSkybox: true }),
	field: mood({ fogBlockDistanceOverride: 105, fogColourOverride: "#a08e7c", fogOnSkybox: true }),
	sky: mood({ fogBlockDistanceOverride: 150, fogColourOverride: "#b4a090" }),
	ashes: mood({ fogBlockDistanceOverride: 135, fogColourOverride: "#8c7a78", fogOnSkybox: true, skyLightColourOverride: "#d8c4b8" }),
}
const each = (list, fn) => list.forEach((v, i) => v && fn(v, i))
const still = (color) => () => color
const WARM = [1, 0.62, 0.32, 0.07], SMOKE = [0.62, 0.5, 0.3, 0.09], NIGHT = [0.4, 0.18, 0.75, 0.12]

// ----------------------------------------------------------------------------
// 第1章：平和な日常と不穏な影（30秒）
// ----------------------------------------------------------------------------
const OMEN_AT = 24
const peaceCut = {
	set: "B", sec: 30, handheld: 0.35, look: LOOKS.peace,
	tint: (t) => mix4([1, 0.86, 0.6, 0.05], [0.5, 0.2, 0.85, 0.12 + Math.sin(t * 7) * 0.025], smooth((t - OMEN_AT) / 1.6)),
	cam: [
		// 上空から通りへ、滑るように降りてくるドローン
		{ t: [0, 12], pos: [[-9, 31, -40], [6, 27, -35], [4.4, 5, -27], [-1.6, 2.5, -13.5]], look: [[0, 3, 2], [0, 5, 4], [0, 2.6, 8], [0.4, 2.7, 9]], fov: [62, 56], ease: "smooth", near: 20 },
		// 広場をゆっくり回り込む
		{ t: [12, 24], pos: orbit([0, 0, 8], [12.4, 9.6], [4.6, 2.3], [214, 118]), look: [[0, 1.8, 8], [0, 1.9, 7.6]], lookV: [[-3.6, 2, 5.6], [-3, 2.2, 6], [2.6, 2.2, 6], [4, 2, 5.6]], fov: [54, 48], ease: "drift", near: 3 },
		// 住民の足元から、北の空へゆっくり見上げる
		{ t: [24, 30], pos: [[-1.6, 1.5, -1.4], [-1.3, 1.35, -2.4], [-1, 1.2, -4], [-0.6, 1.1, -5.6]], look: [[-0.4, 2.4, 9], [0, 4.4, 14], [0, 13, 25], [0, 17, 27]], fov: [54, 62], ease: "smooth", hand: 1, near: 8 },
	],
	start() {
		const talk = (x, z, yaw) => () => [x, z, yaw, false]
		return {
			folk: [
				createFolk(0, (s) => [-1.9, -24 + 1.25 * Math.min(s, 21), 0, s < 21]), // 通りを北へ歩く人
				createFolk(1, (s) => [2.4, 1.6 - 1.15 * s + (s > 13 ? 1.15 * (s - 13) * 2 : 0), s > 13 ? 0 : Math.PI, true]), // 南へ歩いて引き返す人
				createFolk(2, talk(-5.1, 4.4, 0.95)), createFolk(3, talk(-3.5, 5.6, 0.95 + Math.PI)), // 立ち話の2人
				createFolk(4, talk(4.6, 5.2, -0.4)),
				createFolk(5, (s) => { const a = s * 0.34 + 1; return [Math.sin(a) * 5.4, 8 + Math.cos(a) * 5.4, a + Math.PI / 2, true] }, 0.72), // 噴水のまわりを歩く子ども
			],
			birds: loopSound("parkBirds", 0.5, 1), crowd: loopSound("crowdMurmur", 0.22, 1),
		}
	},
	tick(a, s) {
		each(a.folk, (f, i) => tickFolk(f, s, i, OMEN_AT + 0.5))
		often(a, "fountain", s, 0.1, () => {
			particles({ a: [-0.2, 4.9, 7.8], b: [0.7, 5.2, 8.7], d1: [-0.5, 1, -0.5], d2: [0.5, 1.4, 0.5], life: [0.7, 1.1], power: [2.4, 3.8], size: [0.08, 0.2], n: 9, c: C.water, g: [0, -9, 0] })
		})
		often(a, "chimney", s, 0.5, () => particles({ tex: "pixel_puff_6", a: [-14.6, 16, -12.6], b: [-13.6, 16.3, -11.6], d1: [-0.1, 0.8, -0.1], d2: [0.3, 1.2, 0.2], life: [2.5, 4.5], power: [0.8, 1.6], size: [0.5, 1.2], n: 1, c: C.white }))
		if (s < OMEN_AT) {
			often(a, "kids", s, 9, () => hear("kidsPlaying", 0.2, 1))
			often(a, "petals", s, 0.4, () => fallAround(add(show.camPos, [0, -4, 6]), [shade(0, [255, 214, 226, 0.9]), shade(1, [250, 190, 210, 0.2])], 2))
			return
		}
		once(a, "omen", true, () => {
			safe(() => api.setClientOptions(show.by, LOOKS.omen))
			tuneSound(a.birds, 0, 1)
			tuneSound(a.crowd, 0.05, 0.6)
			safe(() => api.setClientOption(show.by, "music", null))
			hear("hauntedHorrorImpact", 0.7, 0.55)
			hear("pulseFromTheDark", 0.9, 0.7)
		})
		often(a, "rumble", s, 0.62, () => {
			hear("lowDrum" + (1 + Math.floor(Math.random() * 3)), 0.5 + (s - OMEN_AT) * 0.07, 0.5)
			shake("small", 0.35 + (s - OMEN_AT) * 0.09)
			particles(Object.assign({ tex: "pixel_puff_6", life: [0.5, 1], power: [0.6, 1.6], size: [0.2, 0.5], n: 8, c: C.dust }, FLAT, { a: [-6, 1.05, -4], b: [6, 1.1, 14] }))
		})
		often(a, "ash", s, 0.12, () => fallAround(add(show.camPos, [0, -3, 8]), C.purple, 3))
	},
}
const mix4 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k))

// ----------------------------------------------------------------------------
// 第2章：モブの王の覚醒と大侵攻（35秒）
// ----------------------------------------------------------------------------
const FROM_CASTLE = [0.6, 1.1, 4.9]
const invasionCut = {
	set: "A", sec: 14, handheld: 0.25, look: LOOKS.room, tint: still([0.25, 0.3, 0.7, 0.08]),
	cam: [
		{ t: [0, 8], pos: orbit([0, 0, 0.6], [11.2, 9.6], [13.2, 9.4], [206, 152]), look: [[0, 4.6, 0.8], [0.4, 4.7, 1.6]], fov: [54, 50], ease: "smooth", near: 12, tight: 0.7 },
		// 地図すれすれまで降りて、町へ迫る矢印を見る
		{ t: [8, 14], pos: [[-10.5, 7.8, -8.6], [-9.6, 6.9, -8.8], [-8.2, 6.3, -8.6], [-7, 6, -8.2]], look: [[-1.6, 4.8, 1.6], [-2.2, 4.8, 0], [-3.4, 4.9, -2]], fov: [50, 46], ease: "drift", near: 9 },
	],
	start() {
		createLand()
		return {
			arrows: [
				createArrow([FROM_CASTLE, [-3, 2.3, 3.4], [-6.6, 1.7, 0.4], [-4.7, 1.2, -2.2]], 7, PURPLE_GLOW),
				createArrow([FROM_CASTLE, [1.6, 2, 3], [0.1, 1.4, 1], [0.6, 1.1, -0.3]], 6, PURPLE_GLOW),
				createArrow([FROM_CASTLE, [5, 2.6, 3.8], [7.2, 1.8, 0.4], [5, 1.2, -2.5]], 7, PURPLE_GLOW),
			],
			icons: ["mob", "mob", "mob"].map(createIcon),
		}
	},
	open() {
		hear("suspenseRiser", 0.8, 0.8)
		hear("ominousBellHit", 0.9, 0.7)
	},
	tick(a, s) {
		a.arrows.forEach((r, i) => {
			const grow = smooth((s - 3 - i * 1.1) / 7.5)
			tickArrow(r, s, grow)
			setIcon(a.icons[i], [r.tip[0], grow > 0.05 ? r.tip[1] - DESK + 0.16 : -2, r.tip[2]], yawTo(sub(r.tip, [0.6, 5, 4.9])), Math.abs(Math.sin(s * 7 + i)) * 0.12)
			once(a, "go" + i, s > 3 + i * 1.1, () => {
				hear("bigDrumSwish1", 0.9, 0.6 + i * 0.08)
				hear("zapAccent1", 0.5, 0.6)
				shake("small", 0.7)
				mapSpark(add(r.tip, [0, 0.2, 0]), C.bolt, 30)
			})
			if (grow > 0.05 && grow < 0.98) {
				mapSpark(r.tip, C.purple, 3)
			}
		})
		often(a, "castle", s, 0.12, () => mapSpark([0.6, DESK + 2.6, 5.5], C.purple, 4))
		once(a, "town", s > 11.4, () => {
			hear("horrorAccent1", 0.8, 0.8)
			mapSpark([-4.6, DESK + 1.2, -2.6], C.ember, 40)
			shake("small")
		})
	},
}

const KING_SPOT = [0, THRONE_Y, 13]
const stairsCut = {
	set: "C", sec: 10, handheld: 0.4, look: LOOKS.dark, tint: still(NIGHT),
	cam: [
		// 石段の下から一気に駆けのぼる
		{ t: [0, 6], pos: [[-2.8, 1.5, -31], [-2.7, 1.3, -24], [-3, 6, -9], [-3, 13.6, 4.2]], look: [[0, 9, 13], [0, 11, 13], [0, 14, 13.5], [0, 17.4, 13.2]], fov: [66, 58], ease: "cubic", hand: 0.7, near: 7 },
		// 玉座の王を真下から見上げる
		{ t: [6, 10], pos: [[-3.2, 14.5, 8.2], [-2.6, 14.4, 7.8], [-1.8, 14.35, 7.5], [-1, 14.4, 7.3]], look: [[0, 18.2, 13], [0, 18.8, 13]], fov: [66, 60], ease: "drift", near: 3 },
	],
	start: () => ({ king: createKing(KING_SPOT, Math.PI) }),
	open() {
		hear("horrorMaleDrone", 0.9, 0.7)
		hear("bigDrumSwish2", 1, 0.6)
	},
	tick(a, s) {
		poseKing(a.king, s)
		kingAura(a.king, a, s)
		often(a, "snow", s, 0.1, () => fallAround(show.camPos, C.snow, 9))
		often(a, "steps", s, 0.9, () => { hear("lowDrum1", 0.7, 0.6); shake("small", 0.5) })
		often(a, "brazier", s, 0.14, () => [-7, 7].forEach((x) => [1, 4, 7, 10].forEach((i) => particles(Object.assign({ life: [0.4, 0.9], power: [0.8, 2], size: [0.2, 0.55], n: 3, c: C.purple }, UP, around([x + 0.5, i + 6.4, STAIR_Z + i * 2 + 0.5], 0.3))))))
		once(a, "face", s > 6, () => { hear("reaverGrunt1", 1, 0.55); hear("ominousBellHit", 0.8, 0.5) })
	},
}

// 城門の扉。左右2枚ずつ、光る帯つき
const createGates = () => [-GATE_X, GATE_X].map((x) => ({
	x, leaves: [-1, 1].map((side) => ({ side, model: createModel([{ size: [3.4, 8.8, 0.4], pos: [-side * 1.75, 4.5, 0], color: [58, 48, 70] }, { size: [0.3, 8.2, 0.5], pos: [-side * 2.6, 4.5, 0], color: VIOLET, glow: 1 }], 1) })),
}))
const tickGates = (gates, open) => gates.forEach((g) => g.leaves.forEach((leaf) => {
	poseModel(leaf.model, { main: { p: [g.x + 0.5 + leaf.side * 3.6, 1, 7], m: eulerToMat(0, leaf.side * open * 1.75, 0) } })
}))
const marchCut = {
	set: "C", sec: 11, handheld: 0.7, look: LOOKS.dark, tint: still(NIGHT),
	cam: [
		// 剣を天に掲げる王
		{ t: [0, 3.6], pos: [[-2.8, 14.8, 7.4], [-2.4, 14.6, 6.6], [-1.6, 14.4, 5.6], [-0.9, 14.3, 4.8]], look: [[0, 18, 13], [0, 21.4, 13], [0, 21.6, 13]], fov: [62, 74], ease: "smooth", near: 3 },
		// 開く城門から、軍勢があふれ出す
		{ t: [3.6, 7.4], pos: [[16.4, 1.6, -9], [16.8, 1.5, -10.6], [17, 1.6, -12.6], [17, 2, -15]], look: [[14.4, 4.6, 8], [13.8, 4.4, 4], [12.6, 4.6, 2]], fov: [58, 64], ease: "drift", hand: 1.2, near: 5 },
		// 雪原を埋めて進む大軍と、その上に立つ王
		{ t: [7.4, 11], pos: [[-2, 4, -25], [-1, 5.6, -28], [0, 7.6, -31], [0, 9.4, -33]], look: [[0, 6, 4], [0, 8, 8]], fov: [66, 62], ease: "drift", near: 10 },
	],
	start() {
		const king = createKing(KING_SPOT, Math.PI)
		const gates = createGates()
		const used = { "-1": 0, 1: 0 }
		const army = createArmy(CFG.mobs.march, (i, kind) => {
			const side = i % 2 === 0 ? 1 : -1
			const n = used[side]++
			const big = kind === "golem" || kind === "magma"
			const lane = big ? 0 : (n % 2 === 0 ? -1.5 : 1.5)
			return { p: [side * GATE_X + 0.5 + lane, 1, 8.6 + n * 1.35], x: side * (GATE_X - 2) + 0.5 + lane * 1.9, speed: 4.4 }
		})
		return { king, gates, army }
	},
	open() {
		hear("reaverAttack1", 1, 0.5)
		hear("suspenseRiser", 0.9, 1.3)
	},
	tick(a, s) {
		const k = a.king
		k.raise = cubic((s - 0.2) / 1.2)
		poseKing(k, s)
		kingAura(k, a, s)
		for (const at0 of [1.5, 2.1, 2.7]) {
			once(a, "bolt" + at0, s >= at0, () => {
				lightning(at0 === 1.5 ? k.tip : [pick([-1, 1]) * rnd(6, 16), rnd(14, 18), rnd(8, 18)], 26)
				flash("purple")
				shake(at0 === 1.5 ? "huge" : "mid")
			})
		}
		once(a, "roar", s >= 1.5, () => { hear("bearRoar1", 1, 0.5); hear("gorillaRoar1", 0.9, 0.5) })
		once(a, "gate", s >= 3.1, () => { hear("gateCreak", 1, 0.6); hear("stone1", 1, 0.5); shake("mid") })
		tickGates(a.gates, cubic((s - 3.1) / 1.8))
		// 門が開いてから、列の前から順に歩き出す
		tickArmy(a.army, s, (m) => (s > 3.5 ? [m.p[2] < 4 ? (m.x - m.p[0]) * 0.5 : 0, 0, -m.speed] : [0, 0, 0]))
		if (s > 3.7) {
			often(a, "march", s, 0.42, () => { hear("lowDrum2", 0.8, 0.6); hear(pick(["step_snow1", "step_snow2", "step_stone3"]), 0.8, 0.6); shake("small", 0.45) })
			often(a, "voice", s, 0.55, () => growl(a.army))
		}
		often(a, "snow", s, 0.1, () => fallAround(show.camPos, C.snow, 9))
	},
}

// ----------------------------------------------------------------------------
// 第3章：スクランブル発進と、町の市街戦・空爆（40秒）
// ----------------------------------------------------------------------------
// 滑走路での加速。start 秒に走り出し、z = lift で浮く
const runway = (x, z, start, lift) => {
	const keys = []
	for (let i = 0; i <= 14; i++) {
		const u = i * 0.34
		const q = z + 4.4 * u * u
		const up = Math.max(0, q - lift)
		keys.push({ t: start + u, p: [x, 1.35 + up * 0.13 + up * up * 0.0042, q] })
	}
	const end = keys[keys.length - 1], v = sub(end.p, keys[keys.length - 2].p).map((n) => n / 0.34)
	const turn = -1 // 2機とも西の前線へ
	keys.push({ t: end.t + 1, p: add(add(end.p, v, 1), [turn * 5, 3, 0]) }, { t: end.t + 2.2, p: add(add(end.p, v, 2.1), [turn * 26, 6, -6]) }, { t: end.t + 3.6, p: add(add(end.p, v, 3), [turn * 66, 9, -26]) })
	return keys
}
const TAKEOFF = [runway(-2.3, -21, 3.2, 1), runway(2.3, -29, 4.3, -1)]
const passTime = (keys, z) => { let s = keys[0].t; while (flightAt(keys, s).p[2] < z && s < 20) { s += 0.05 } return s }
const LOW_CAM = 21 // 離陸を真下から撮るカメラの z
const PASS = TAKEOFF.map((k) => passTime(k, LOW_CAM))
const scrambleCut = {
	set: "D", sec: 14, handheld: 0.7, look: LOOKS.base, tint: still([1, 0.7, 0.4, 0.06]),
	cam: [
		// ノズルに青い火が入る。機体の後ろを低く回り込む
		{ t: [0, 3.4], pos: [[-8.6, 1.5, -35.5], [-6, 1.35, -36.6], [-2, 1.3, -37], [1, 1.5, -37.4]], look: [[-2, 2.2, -24], [0, 2.4, -22]], fov: [56, 60], ease: "drift", near: 7 },
		// 滑走路すれすれで待ち構え、真上を抜けていく機体を追って空を仰ぐ
		{
			t: [3.4, 9.4], pos: [[0.2, 1.22, LOW_CAM + 1], [0.2, 1.2, LOW_CAM + 0.6], [0.1, 1.2, LOW_CAM], [0, 1.25, LOW_CAM - 0.6]], fov: [52, 74], ease: "linear", near: 1, hand: 1,
			look: (k, s) => {
				const lead = flightAt(TAKEOFF[0], s).p, second = flightAt(TAKEOFF[1], s).p
				const near = smooth((s - PASS[0] + 0.05) / 0.5) // 1番機が抜けたら2番機へ、2番機が抜けたら後を追う
				const p = mix(add(lead, [0, 0.6, 0]), second, s < PASS[0] ? 0.35 : near)
				return s > PASS[1] ? mix(second, lead, smooth((s - PASS[1]) / 1.4) * 0.5) : p
			},
		},
		// 2番機のすぐ後ろに食らいつき、前線へ旋回する編隊を追う
		{ t: [9.4, 14], pos: chase((s) => flightAt(TAKEOFF[1], s), [[-5, 4, -21], [-6, 3, -16], [5, 1.4, -13], [6, 2, -12]], 0.14), look: (k, s) => mix(flightAt(TAKEOFF[1], s + 0.12).p, flightAt(TAKEOFF[0], s).p, 0.35), fov: [64, 74], ease: "smooth", near: 7 },
	],
	start: () => ({ jets: TAKEOFF.map(createJet), engine: loopSound("rocketEngineLoop", 0.35, 0.7) }),
	open() {
		hear("sirenWail", 0.45, 1)
		hear("radioChatter", 0.5, 1)
	},
	tick(a, s) {
		each(a.jets, (j, i) => {
			const from = TAKEOFF[i][0].t
			flyJet(j, s, clamp((s - from + 2.2) / 1.8, 0.05, 1))
			if (s > from - 1 && s < from + 3.2) {
				often(a, "blast" + i, s, 0.08, () => {
					const n = at(j.frame, [0, -0.4, -5], JET_SCALE)
					particles(Object.assign({ tex: "pixel_puff_6", a: add(n, [-1, -0.4, 0]), b: add(n, [1, 0.2, 0]), d1: [-0.5, 0.05, -1], d2: [0.5, 0.4, -0.6], life: [0.6, 1.3], power: [5, 12], size: [0.5, 1.4], n: 4, c: C.white, slow: 0.3 }))
				})
			}
			once(a, "go" + i, s >= from, () => { hear("cannonFire3", 0.8, 0.5); hear("bigDrumSwish1", 1, 0.8); shake("mid", 0.7) })
			// 真上をかすめる瞬間
			once(a, "pass" + i, s >= PASS[i] - 0.12, () => {
				shake("huge")
				hear("bigDrumSwish3", 1, 0.7)
				hear("cannonFire3", 1, 0.5)
			})
			once(a, "light" + i, s >= PASS[i], () => {
				flash("fire")
				particles(Object.assign({ tex: "pixel_puff_6", a: [-5, 1.1, LOW_CAM - 8], b: [5, 1.4, LOW_CAM + 1], life: [0.6, 1.2], power: [3, 7], size: [0.3, 0.8], n: 26, c: C.dust, slow: 0.2 }, cone([0, 0.25, 1], 0.4)))
			})
		})
		const near = Math.min(...a.jets.map((j) => (j ? len(sub(j.frame.p, show.camPos)) : 99)))
		often(a, "tone", s, 0.1, () => tuneSound(a.engine, clamp(24 / (near + 8), 0.3, 1), s < PASS[0] ? 0.8 + s * 0.06 : 0.8))
	},
}

const STREET_LANES = [[-3.2, -8.6], [2.4, -8], [-0.9, -9.8], [0.9, -6.8], [-4.4, -11.6], [-2.2, -6.4], [4.4, -6]]
const streetCut = {
	set: "B", sec: 12, handheld: 1.7, look: LOOKS.street, tint: still(SMOKE),
	cam: [
		// 兵士の横を、腰の高さで並走する
		{ t: [0, 4.2], pos: [[5, 1.5, -19], [5.1, 1.3, -15.5], [5.1, 1.35, -11.5], [4.8, 1.6, -9]], look: [[-1, 2, -13], [-1, 2, -8], [-1.4, 1.9, 0]], fov: [60, 64], ease: "drift", near: 5 },
		// 兵士の肩ごしに、通りを埋めて迫る大群
		{ t: [4.2, 8], pos: [[0.5, 2.4, -14], [0.8, 2.3, -13.4], [1.1, 2.2, -12.8], [1.4, 2.2, -12.2]], look: [[0, 1.9, 4], [0, 1.7, 2]], fov: [58, 52], ease: "drift", near: 3 },
		// 突っこんでくるモブと一緒に、銃火へ向かって走る
		{ t: [8, 12], pos: [[6, 1.7, 6], [5.4, 1.4, 3.4], [4, 1.35, 1], [3, 1.5, -1]], look: [[-0.4, 1.9, -7], [-0.6, 1.9, -8]], fov: [66, 60], ease: "drift", near: 4 },
	],
	start() {
		const men = STREET_LANES.slice(0, CFG.soldiers.street).map((l, i) => createSoldier({ lane: l[0], stop: l[1], p: [l[0], 1, l[1] - 11], aim: norm([0, 0.05, 1]), far: i > 4 }))
		each(men, (m) => animateLegs(m, true))
		const army = createArmy(CFG.mobs.street, (i, kind) => {
			const row = Math.floor(i / 3)
			const x = [-2.9, 0.2, 3][i % 3] + rnd(-0.5, 0.5)
			const side = [-5, 5, -6.4, 6.4][i % 4]
			// 噴水の両わきを通って、通りへ雪崩れこむ
			return { p: [row === 0 ? x : side + rnd(-0.4, 0.4), 1, row === 0 ? 1.6 : 3 + row * 3.1 + rnd(-0.6, 0.6)], x, side, speed: kind === "gorilla" ? 3.8 : rnd(3, 3.6), wait: rnd(-6, -3.4), dieAt: 2.8 + row * 1.9 + (i * 1.37) % 1.6, hold: kind === "skeleton" }
		})
		return { men, army }
	},
	open() {
		hear("lowDrum1", 1, 0.8)
		burn([-9, 3.5, -17], 1)
		burn([20, 7, 6], 1.4)
	},
	tick(a, s) {
		const front = alive(a.army)
		each(a.men, (m, i) => {
			const target = front.length > 0 ? front.reduce((best, q) => (Math.abs(q.p[0] - m.p[0]) + q.p[2] < Math.abs(best.p[0] - m.p[0]) + best.p[2] ? q : best)) : null
			const goal = target ? add(target.p, [0, target.k.height * 0.6, 0]) : [m.lane, 2, 20]
			aimAt(m, goal)
			if (m.p[2] < m.stop) {
				runSoldier(m, [Math.sin(s * 1.3 + i) * 0.3, 0, 5.2])
			} else {
				once(a, "halt" + i, true, () => animateLegs(m, false))
				standSoldier(m, i % 2 === 0 ? 0.12 : 0)
			}
			shootSoldier(m, s, goal, 0.5)
			drawSoldier(m)
		})
		tickArmy(a.army, s, (m) => {
			const stop = m.hold ? 3 : m.wait
			const go = clamp((m.p[2] - stop) / 2, 0, 1)
			return [((m.p[2] > 4 ? m.side : m.x) + Math.sin(s * 1.4 + m.phase * 20) * 0.5 - m.p[0]) * 0.9, 0, -m.speed * go]
		})
		often(a, "arrows", s, 1.15, () => {
			const archers = front.filter((m) => m.kind === "skeleton")
			if (archers.length > 0) {
				arrowRain(archers[0].p, [0, 1, -11], archers.length * 2)
			}
		})
		often(a, "voice", s, 0.5, () => growl(a.army))
		often(a, "near", s, 0.12, () => { // 足元や壁をかすめる弾
			const p = [rnd(-5, 5), 1.05, rnd(-9, 8)]
			particles(Object.assign({ life: [0.3, 0.55], power: [2.5, 5], size: [0.07, 0.18], n: 6, c: C.rubble, g: [0, -16, 0] }, UP, around(p, 0.05)))
		})
		for (const b of [[2.4, [-6, 1, 4], "mid"], [6, [5.4, 1, 1.4], "mid"], [10.6, [5.6, 1, -2.4], "mid"]]) {
			once(a, "shell" + b[0], s >= b[0], () => {
				mudBlast(b[1], 0.7)
				boom(b[1], 0.8)
				shake(b[2])
				blastArmy(a.army, b[1], 3.4, 0.9)
			})
		}
	},
}

// 編隊の急降下。北の空から通りへ突っこみ、南へ抜ける
const DIVE = [[-3.4, 0, 0], [4.8, 3, 5]].map((o, i) => [
	{ t: 0, p: [70, 66, 118] }, { t: 1.5, p: [30, 49, 84] }, { t: 2.8, p: [6, 33, 46] }, { t: 3.8, p: [0, 23.5, 12] }, { t: 4.5, p: [-1, 23, -16] }, { t: 5.5, p: [-12, 33, -52] }, { t: 7, p: [-54, 56, -92] },
].map((k) => ({ t: k.t + i * 0.22, p: add(k.p, o) })))
const RAID = [ // 落とす時刻、機体、落とす先、建物、屋根を抜く2度目の爆発
	{ t: 3.36, jet: 0, at: [-9.6, 5.4, -19], house: "cottage", radius: 5.7 }, { t: 3.52, jet: 1, at: [9.6, 5.6, -18], house: "bakery", radius: 5.7 }, { t: 3.1, jet: 1, at: [-14.4, 7.4, 6.5], house: "inn", radius: 5.6 },
]
const BOMB_SEC = 1.75
const HIT_AT = RAID[0].t + BOMB_SEC // 最初の着弾（スロー込みの時間）
const raidCut = {
	set: "B", sec: 14, handheld: 1.1, look: LOOKS.raid, tint: still(WARM),
	slow: [{ t: HIT_AT - 0.24, sec: 0.8 }], // 着弾の直前の0.8秒をスローにし、普通の速さに戻った瞬間に炸裂させる
	cam: [
		// 通りから空へ仰ぎ、降ってくる編隊をとらえる
		{ t: [0, 4.1], pos: [[1.6, 1.7, -31], [1.4, 1.6, -31], [1.2, 1.6, -31.4], [1, 1.7, -32]], fov: [58, 66], ease: "smooth", near: 4,
			look: (k, s) => mix([0, 3, -10], mix(flightAt(DIVE[0], s).p, flightAt(DIVE[1], s).p, 0.4), smooth((s - 0.5) / 1.3)) },
		// 屋根へ吸いこまれる爆弾を、通りの低い位置から見上げる
		{ t: [4.1, 6.3], pos: [[2.6, 1.8, -29.5], [2.4, 1.8, -29.7], [2, 1.9, -30], [1.6, 2, -30.4]], look: [[-6, 13, -14], [-5.6, 9, -14.5], [-4.6, 7, -14]], fov: [58, 64], ease: "drift", near: 6 },
		// 燃える建物の間を、通りにそって後ろへ引いていく
		{ t: [6.3, 14], pos: [[1, 2.1, -25.5], [0.8, 2.7, -27.6], [0.3, 5.4, -31], [0, 9.4, -35]], look: [[-0.8, 5.8, -10], [0, 5.2, -9], [0, 4, -7]], fov: [66, 62], ease: "drift", near: 6 },
	],
	start() {
		const jets = DIVE.map(createJet)
		const men = [[-2.6, -24], [2.8, -22.6], [-3.8, -20]].map((p) => createSoldier({ p: [p[0], 1, p[1]], far: true, aim: [0, 0.1, 1] }))
		const army = createArmy({ zombie: 5, skeleton: 2, gorilla: 1 }, (i) => ({ p: [i < 4 ? rnd(-3.4, 3.4) : i % 2 ? 4.8 : -4.8, 1, -8 + i * 2.6], x: rnd(-3.4, 3.4), speed: rnd(2.6, 3.4), wait: rnd(-14, -9) }))
		return { jets, men, army, hits: RAID.map((r) => ({ r, house: HOUSES[r.house], hit: false, second: false, slumps: 0, next: 0 })), engine: loopSound("rocketEngineLoop", 0.1, 1.1) }
	},
	open() {
		hear("bigDrumSwish2", 1, 0.7)
	},
	tick(a, s) {
		if (s < 8) {
			each(a.jets, (j) => flyJet(j, s, 0.8))
			const near = Math.min(...a.jets.map((j) => len(sub(j.frame.p, show.camPos))))
			often(a, "tone", s, 0.1, () => tuneSound(a.engine, clamp(30 / (near + 6), 0.05, 1), s < 4.1 ? 1.2 : 0.7))
		} else {
			once(a, "gone", true, () => { a.jets.forEach((j) => dropModel(j.model)); dropMesh(a.engine) })
		}
		once(a, "flyby", s >= 4.2, () => { hear("bigDrumSwish3", 1, 0.7); hear("cannonFire3", 0.9, 0.5); shake("mid") })
		RAID.forEach((r, i) => once(a, "drop" + i, s >= r.t, () => { dropBomb(a.jets[r.jet], r.at, BOMB_SEC + i * 0.28, i % 2 ? 0.35 : -0.35, 1.5); hear("bigDrumSwish3", 0.6, 1.6) }))
		tickBombs((b) => {
			const k = a.hits.find((q) => q.r.at === b.to)
			k.hit = true
			k.at = s
			k.next = s + 0.2
			const { r, house } = k
			houseBlast(add(r.at, house.out, 0.8), 1.35, house.out)
			const names = carve(r.at, r.radius).filter((n) => !/Glass/.test(n))
			debris(add(r.at, house.out, 1), names, 11, 13, house.out)
			boom(r.at, 1)
			hear("glass" + (1 + Math.floor(Math.random() * 3)), 1, 0.7, r.at)
			shake("huge")
			flash("fire")
			burn([r.at[0] - house.out[0] * 1.6, 2.4, r.at[2]], 1.05)
			blastArmy(a.army, [house.out[0] * -3, 1, r.at[2]], 7, 1)
		})
		for (const k of a.hits) {
			if (!k.hit) {
				continue
			}
			const { r, house } = k
			// 少し遅れて2度目の爆発が屋根を抜き、残った上の階が下へ崩れ落ちる
			if (!k.second && s >= k.at + 0.24) {
				k.second = true
				const up = [lerp(r.at[0], (house.x[0] + house.x[1]) / 2, 0.5), house.h + 1, lerp(r.at[2], (house.z[0] + house.z[1]) / 2, 0.5)]
				const names = carve(up, r.radius * 0.95)
				particles(Object.assign({ d1: [-0.4, 0.8, -0.4], d2: [0.4, 1.7, 0.4], life: [0.5, 1.2], power: [8, 18], size: [1, 2.4], n: 50, c: C.fire, slow: 0.35 }, around(up, 1.4)))
				particles(Object.assign({ tex: "pixel_puff_6", d1: [-0.5, 0.6, -0.5], d2: [0.5, 1.5, 0.5], life: [1.4, 2.8], power: [5, 11], size: [1.6, 3.4], n: 16, c: C.black, slow: 0.3 }, around(up, 1.6)))
				debris(up, names, 5, 13, house.out)
				hear("cannonFire1", 0.9, 0.5, up)
				shake("mid")
			}
			if (s >= k.next && k.slumps < 14) {
				k.next = s + 0.12
				k.slumps++
				slump(house, r.at, r.radius + 3.6)
				particles(Object.assign({ tex: "pixel_puff_6", d1: [-0.8, 0.1, -0.8], d2: [0.8, 0.7, 0.8], life: [0.7, 1.3], power: [2, 5], size: [0.7, 1.5], n: 6, c: C.dust, slow: 0.25 }, around([r.at[0] + house.out[0], 1.4, r.at[2]], 2)))
				if (k.slumps % 3 === 1) {
					hear("stone" + (1 + (k.slumps % 4)), 0.8, 0.6, r.at)
				}
			}
			if (k.slumps === 14) {
				once(a, "burn2" + r.house, true, () => burn([(house.x[0] + house.x[1]) / 2, 3, (house.z[0] + house.z[1]) / 2], 1.2))
			}
		}
		each(a.men, (m, i) => { // 爆風に身をかがめ、そのあと射撃を続ける
			const duck = smooth((s - HIT_AT) / 0.2) * (1 - smooth((s - HIT_AT - 2) / 1))
			aimAt(m, [m.p[0] * 0.5, 2, 0])
			standSoldier(m, duck * 0.4)
			m.lean += duck * 0.5
			if (duck < 0.1) {
				shootSoldier(m, s, [rnd(-3, 3), 1.8, -4], 0.4)
			}
			drawSoldier(m)
		})
		tickArmy(a.army, s, (m) => [m.p[2] > 4 ? 0 : (m.x - m.p[0]) * 0.5, 0, -m.speed * clamp((m.p[2] - m.wait) / 2, 0, 1)])
		if (s > HIT_AT) {
			often(a, "embers", s, 0.2, () => particles({ a: [-16, 2, -26], b: [16, 14, 6], d1: [-0.4, 0.3, -0.6], d2: [0.4, 1, 0.1], life: [1.4, 3], power: [0.8, 2.4], size: [0.06, 0.16], n: 12, c: C.ember, add: true }))
		}
	},
}

// ----------------------------------------------------------------------------
// 第4章：巨大橋の激突＆要塞総力戦（45秒・ナレーションなし）
// ----------------------------------------------------------------------------
const clashCut = {
	set: "A", sec: 8, handheld: 0.5, look: LOOKS.room, tint: still([0.25, 0.3, 0.7, 0.08]),
	cam: [
		{ t: [0, 4.4], pos: [[-7.6, 10.4, -9.6], [-6, 9, -9], [-3.6, 7.6, -7.6], [-2, 6.9, -6.6]], look: [[1.4, 4.6, -1.2], [1, 4.8, -1.5]], fov: [54, 48], ease: "cubic", near: 9 },
		{ t: [4.4, 8], pos: orbit([4.4, 0, -1.9], [5.2, 4.2], [8, 6.6], [232, 168]), look: [[4.2, 4.9, -1.9], [4.4, 5, -2]], fov: [54, 48], ease: "drift", near: 5 },
	],
	start() {
		createLand()
		return {
			arrows: [
				{ r: createArrow([[0.6, 1.1, 4.4], [-0.6, 1.8, 2.8], [1.4, 1.5, 1], [0.6, 1.1, -1.2]], 6, PURPLE_GLOW), reach: 0.93 },
				{ r: createArrow([[2, 1.1, 4.4], [5.8, 2, 3], [5.4, 1.6, 0.6], [4.5, 1.1, -1.9]], 6, PURPLE_GLOW), reach: 0.92 },
				{ r: createArrow([[0.3, 0.9, -5.6], [-1, 1.4, -4.4], [0.2, 1.3, -3.2], [0.6, 1.1, -1.4]], 5, BLUE_GLOW), reach: 0.93 },
				{ r: createArrow([[2, 0.9, -5.4], [3.2, 1.8, -5.2], [5.6, 2, -3.6], [4.5, 1.2, -2]], 5, BLUE_GLOW), reach: 0.92 },
			],
			tank: createIcon("tank"), jet: createIcon("jet"), mobs: [createIcon("mob"), createIcon("mob")],
		}
	},
	open() {
		hear("bigDrumSwish1", 1, 0.7)
		hear("trumpetFlare", 0.5, 0.7)
	},
	tick(a, s) {
		const hit = s > 2.6
		a.arrows.forEach((q, i) => {
			const push = hit ? Math.sin(s * 6 + (i % 2) * 1.7) * 0.045 * (i < 2 ? 1 : -1) : 0
			tickArrow(q.r, s, smooth((s - 0.3) / 2.3) * q.reach + push, hit)
		})
		setIcon(a.tank, [-0.4, 0.76, -3 + smooth(s / 3) * 0.9], 0.35, 0)
		const ang = s * 1.3
		setIcon(a.jet, [4.4 + Math.sin(ang) * 2.2, 2.3, -2.8 + Math.cos(ang) * 1.5], ang + Math.PI / 2, Math.sin(s * 5) * 0.05)
		a.mobs.forEach((m, i) => setIcon(m, [i ? 6.2 : 1.7, 0.66, (i ? 0.6 : 0.4) - smooth(s / 4) * 0.8], Math.PI, Math.abs(Math.sin(s * 7 + i)) * 0.14))
		once(a, "clash", hit, () => { shake("mid"); flash("white"); hear("cannonFire1", 0.9, 0.6); hear("zapAccent2", 0.7, 0.7) })
		if (hit) {
			often(a, "sparks", s, 0.1, () => {
				mapSpark([0.6, DESK + 1.1, -1.35], pick([C.bolt, C.ember, C.core]), 14)
				mapSpark([4.5, DESK + 1.2, -1.95], pick([C.bolt, C.ember, C.core]), 14)
			})
			often(a, "drum", s, 0.5, () => { hear("lowDrum" + (1 + Math.floor(Math.random() * 3)), 0.9, 0.8); shake("small", 0.8) })
			often(a, "guns", s, 0.34, () => hear(pick(["cannonFire2", "firecracker1", "rifle_shot_01"]), 0.3, rnd(0.5, 0.8)))
		}
	},
}

// 橋の上の戦車2台。前へ進む量は計算で決まっているので、カメラも同じ式で追える
const LEAD_X = 2.2, WING_X = -2.7
const leadZ = (s) => -19 + 2 * Math.min(s, 9)
const BIG_SHOT = 6.6 // バレットタイムで撃つ時刻（スロー込みの時間）
const BRIDGE_SHOTS = [ // 時刻、撃つ戦車、着弾点、えぐる半径、飛ぶ秒数
	{ t: 3.2, tank: 1, to: [-3.4, 0.6, 20], r: 2.7, sec: 0.5 },
	{ t: BIG_SHOT, tank: 0, to: [2, 0.6, 7.6], r: 3.4, sec: 0.27 },
	{ t: 10.1, tank: 1, to: [-7, 1.4, 17], r: 3, sec: 0.32 },
	{ t: 11.7, tank: 0, to: [3.6, 0.6, 13.6], r: 3, sec: 0.28 },
	{ t: 13.2, tank: 1, to: [-2.6, 0.4, 10.4], r: 3.3, sec: 0.3 },
]
const bridgeCut = {
	set: "E", sec: 16, handheld: 1.1, look: LOOKS.canyon, tint: still(WARM),
	slow: [{ t: BIG_SHOT - 0.05, sec: 0.95 }], // 発砲の瞬間。砲弾が当たる直前に普通の速さへ戻る
	cam: [
		// 谷の上空から橋へ舞い降り、進む戦車の後ろにつく
		{ t: [0, 4.6], pos: [[15, 25, -41], [6, 20, -40], [1, 10, -33], [0, 5.4, -26.5]], look: [[0, -3, 0], [0, 0, 4], [0, 1.6, 6]], fov: [62, 56], ease: "smooth", near: 12 },
		// 長い砲身のすぐ横、路面すれすれ
		{ t: [4.6, 9.4], pos: (k, s) => [lerp(-2.9, -2.1, k), lerp(1.5, 1.42, k), leadZ(s) + lerp(2.6, 4.2, k)], look: (k, s) => [lerp(2.4, 2.1, smooth(k * 1.6)), lerp(2.6, 2.3, k), leadZ(s) + lerp(7.4, 12.5, smooth(k * 1.4))], fov: [62, 68], ease: "drift", near: 3 },
		// 2台の間から、砲塔ごしに見る前線
		{ t: [9.4, 12.6], pos: [[0, 5.4, -15], [0, 5, -13], [0, 4.6, -11]], look: [[0, 1.6, 8], [0, 1.5, 9]], fov: [62, 56], ease: "drift", near: 4 },
		// 押し寄せるモブの頭ごしに、撃ち抜かれた穴と、その先の戦車を見下ろす
		{ t: [12.6, 16], pos: [[5, 6.6, 29], [4.6, 7.4, 27.4], [3.8, 8.4, 25]], look: [[-0.6, 0.4, 9], [-0.6, 0, 7]], fov: [56, 60], ease: "drift", near: 7 },
	],
	start() {
		const tanks = [createTank(LEAD_X, leadZ(0)), createTank(WING_X, leadZ(0) - 7.6)]
		const seen = {}
		const army = createArmy(CFG.mobs.bridge, (i, kind) => {
			const n = seen[kind] = (seen[kind] || 0) + 1
			const big = kind === "golem" || kind === "magma"
			const row = kind === "golem" && n > 2 ? 4 : Math.floor(i / 3)
			const x = big ? [3.4, 1, 2.2, 3.9, -3, -1][(n - 1 + (kind === "golem" ? 2 : 0)) % 6] : [-3.6, 0, 3.6][i % 3] + rnd(-0.6, 0.6)
			const late = i >= 12 || kind === "golem" && n > 2 // 橋の向こうで待ち、あとから押し寄せる第2波
			return { p: [x, 1, late ? 32 + (i % 4) * 2.3 + rnd(-0.4, 0.4) : 27.5 + row * 2.6 + rnd(-0.5, 0.5)], x, big, speed: big ? 3.15 : rnd(3, 3.5), wait: late ? rnd(3.4, 6.4) : 0 }
		})
		return { tanks, army, engine: loopSound("carDriveLoop", 0.5, 0.5) }
	},
	open() {
		hear("golemGrunt1", 1, 0.6)
		hear("lowDrum3", 1, 0.7)
	},
	tick(a, s) {
		const front = alive(a.army)
		a.tanks.forEach((k, i) => {
			const next = BRIDGE_SHOTS.find((q) => q.tank === i && s < q.t + 0.1)
			tickTank(k, s, s < 9 ? 2 : 0, next ? next.to : [k.x * 0.6, 1.6, 16], 3.4)
		})
		BRIDGE_SHOTS.forEach((q, i) => once(a, "shot" + i, s >= q.t, () => {
			const k = a.tanks[q.tank]
			fireTank(k)
			if (i === 1) {
				shake("huge")
			}
			launch(k.muzzle, q.to, q.sec, false, () => {
				const rail = Math.abs(q.to[0]) > 5
				const out = rail ? [Math.sign(q.to[0]), 0, 0.2] : [0, 0, 1]
				houseBlast(q.to, 1.15, [0, 0, 0])
				mudBlast(add(q.to, [0, 0.4, 0]), 0.8)
				const names = carve(q.to, q.r)
				debris(add(q.to, [0, 1, 0]), names, i === 1 ? 12 : 7, i === 1 ? 14 : 11, out)
				boom(q.to, 1)
				hear("stone" + (1 + (i % 4)), 1, 0.5, q.to)
				shake(i === 1 ? "huge" : "mid")
				flash(i === 1 ? "white" : "fire")
				blastArmy(a.army, q.to, i === 1 ? 6 : 4.4, i === 1 ? 1.35 : 1.05)
				if (i < 2) {
					burn([Math.sign(q.to[0]) * 5.2, 1, q.to[2] + 2.6], 0.6)
				}
			})
		}))
		// ゴーレムは戦車の目の前まで来て、腕を振り下ろす。ほかは突撃を続ける
		tickArmy(a.army, s, (m) => {
			if (s < m.wait) {
				return [0, 0, 0]
			}
			const k = a.tanks[m.x > -0.3 ? 0 : 1]
			const stop = k.z + (m.big ? 5 : 6.2)
			const gap = m.p[2] - stop
			let turn = 0.9
			if (changed.size > 0) { // 撃ち抜かれた穴をよけて進む。よけられなければ、ふちで立ち止まる
				if (s >= (m.lookAt || 0)) {
					m.lookAt = s + 0.15 + m.phase * 0.1
					const lane = freeLane(m.p)
					m.stuck = lane === null
					m.dodge = lane !== null && lane !== m.p[0]
					if (m.dodge) {
						m.x = lane
					}
				}
				turn = m.dodge ? 3.2 : 0.9
				if (m.stuck || m.dodge) {
					return [m.stuck ? 0 : clamp((m.x - m.p[0]) * turn, -4, 4), 0, m.stuck || Math.abs(m.x - m.p[0]) > 0.5 ? 0 : -m.speed]
				}
			}
			// 前の仲間に重ならないよう、間をあける
			if (a.army.some((o) => o !== m && (o.mode === "walk" || o.mode === "stand") && o.p[2] < m.p[2] && m.p[2] - o.p[2] < (o.big ? 1.9 : 1.1) && Math.abs(o.p[0] - m.p[0]) < (o.big ? 1.3 : 0.7))) {
				return [0, 0, 0]
			}
			if (gap < 0.3) {
				m.beat = (m.beat || 0) + show.ds
				m.slam = Math.max(0, Math.sin(m.beat * 5.5))
				if (m.slam > 0.95 && !m.struck) {
					m.struck = true
					k.dip = 0.5
					particles(Object.assign({ life: [0.2, 0.5], power: [3, 9], size: [0.06, 0.15], n: 20, c: C.ember, g: [0, -14, 0], add: true }, UP, around([m.p[0], 2.2, m.p[2] - 1.4], 0.3)))
					hear("metalDoorKnock", 0.8, 0.6, m.p)
					shake("small")
				} else if (m.slam < 0.3) {
					m.struck = false
				}
			}
			return [(m.x + (gap < 4 && !m.big ? Math.sin(s * 3 + m.phase * 30) * 0.7 : 0) - m.p[0]) * turn, 0, -m.speed * clamp(gap / 1.6, 0, 1)]
		})
		if (front.length > 0) { // 砲塔の機関銃
			often(a, "coax", s, 0.09, () => {
				const k = a.tanks[Math.floor(s * 0.8) % 2]
				if (Math.sin(s * 4) > -0.2 && Math.abs(s - BIG_SHOT) > 0.7) {
					const m = at(k.hull, [-0.6, 2.75, 1.5], TANK_SCALE)
					const t = add(pick(front).p, [rnd(-0.5, 0.5), 1.4, 0])
					muzzleFlash(m, norm(sub(t, m)), 1)
					tracer(m, t, C.tracer, 100, 0.1)
					hear("submachine_shot_02", 0.35, 0.7, m)
				}
			})
		}
		often(a, "voice", s, 0.45, () => growl(a.army))
		often(a, "tone", s, 0.2, () => tuneSound(a.engine, 0.5, show.rate < 1 ? 0.5 : 0.6))
	},
}

// 要塞の戦いで共通のもの
const fortGuns = () => [createTurret("mg", GUNS_F[0]), createTurret("at", GUNS_F[1]), createTurret("mg", GUNS_F[2])]
const WRECKS = [[-17, 1.6, 14, 1.3], [19, 1.6, 10, 1.1], [-8, 1.4, 30, 1.5], [-29, 1.6, 24, 1.4]] // 燃え続ける残骸
const fieldFire = (list) => list.forEach((i) => { const w = WRECKS[i]; burn([w[0], w[1], w[2]], w[3]) })
const fortHorde = (counts, near, far) => createArmy(counts, (i, kind) => {
	const big = kind === "golem" || kind === "magma"
	const x = big ? [-6, 7, 0, -13, 13][i % 5] : ((i * 7.3) % 34) - 17
	return { p: [x, 1, lerp(near, far, hash(i, 91)) + (big ? 0 : 1.5)], x, big, speed: big ? 3 : rnd(3.4, 4.2) }
})
// 荒野に落ちる砲弾。近くのモブを吹き飛ばす
const shellField = (a, p, size) => {
	mudBlast(p, size)
	boom(p, 0.7)
	shake("small", 1.2)
	blastArmy(a.army, p, 3.4 * size, 1)
}
const rampartCut = {
	set: "F", sec: 11, handheld: 1.2, look: LOOKS.field, tint: still(SMOKE),
	cam: [
		// 城壁の上を、撃ち続ける兵士の背中ごしに横へ流れる
		{ t: [0, 5.2], pos: [[-16, 11.6, -17.6], [-13, 11, -17.4], [-9, 10.7, -17], [-6, 10.8, -16.8]], look: [[-5, 5, 8], [-3, 4.6, 9], [-1, 4.8, 10]], lookV: [[1, 5.6, 6], [2, 5.4, 6], [3, 5.6, 6]], fov: [62, 58], ease: "smooth", near: 4 },
		// 壁に砲弾が当たり、兵士が飛ばされる
		{ t: [5.2, 11], pos: [[1.6, 10.3, -15.4], [2.2, 10.2, -15.2], [2.8, 10.3, -15.2], [3.4, 10.6, -15.4]], look: [[10, 8.6, -10], [11, 8.4, -8], [12, 7.6, -4]], fov: [62, 66], ease: "drift", near: 4 },
	],
	start() {
		const spots = [[-7.4, -13.2], [-3.4, -13.4], [6, -13.4], [10.4, -13.2], [14.4, -13.4], [-11.4, -13.2], [18, -13.2]]
		return {
			guns: fortGuns(),
			men: spots.slice(0, CFG.soldiers.rampart).map((p, i) => createSoldier({ p: [p[0], WALL_Y, p[1]], floor: WALL_Y, aim: norm([0, -0.3, 1]), far: i > 3 })),
			army: fortHorde(CFG.mobs.fort, 12, 36),
		}
	},
	open() {
		fieldFire([0, 1, 2, 3])
		hear("sirenWail", 0.35, 0.8)
		hear("lowDrum1", 1, 0.7)
	},
	tick(a, s) {
		const front = alive(a.army).sort((m, n) => m.p[2] - n.p[2])
		const aimFor = (x) => {
			const m = front.length > 0 ? front.slice(0, 6).reduce((b, q) => (Math.abs(q.p[0] - x) < Math.abs(b.p[0] - x) ? q : b)) : null
			return m ? add(m.p, [0, m.k.height * 0.5, 0]) : [x * 0.8, 1.5, 18]
		}
		a.guns.forEach((g) => tickTurret(g, s, aimFor(g.p[0])))
		each(a.men, (m) => {
			if (isDown(m)) {
				flySoldier(m)
				return
			}
			const target = aimFor(m.p[0])
			aimAt(m, target)
			standSoldier(m, 0)
			shootSoldier(m, s, target, 0.5)
			drawSoldier(m)
		})
		tickArmy(a.army, s, (m) => [(m.x + Math.sin(s * 1.5 + m.phase * 20) * 0.6 - m.p[0]) * 0.6, 0, -m.speed * clamp((m.p[2] + (m.big ? 1 : 3)) / 3, 0, 1)])
		for (const b of [[1.2, [-9, 1, 13]], [2.7, [5, 1, 11]], [4.2, [-2, 1, 8]], [6.9, [16, 1, 6]], [8.9, [9, 1, 3]]]) {
			once(a, "shell" + b[0], s >= b[0], () => shellField(a, b[1], 1))
		}
		often(a, "arrows", s, 1.25, () => arrowRain([rnd(-10, 10), 1, 16], [show.camPos[0] + rnd(-2, 6), WALL_Y, -13], 9))
		// 溶岩の岩が城壁をくずす
		for (const b of [[3.4, [-14.5, 6.4, -11], [-13, 3, 26], 2.8, 1.1], [6.2, [11.4, 6.8, -11.2], [9, 4, 24], 3.7, 1.05], [9.2, [18, 7.4, -11.2], [14, 4, 22], 3, 1]]) {
			once(a, "lava" + b[0], s >= b[0], () => {
				hear("golemGrunt2", 0.8, 0.6)
				launch(b[2], b[1], b[4], true, () => {
					houseBlast(b[1], 1.05, [0, 0, 1])
					const names = carve(b[1], b[3])
					debris(add(b[1], [0, 1, 0.6]), names, 10, 11, [0, 0, 0.7])
					boom(b[1], 1)
					hear("stone2", 1, 0.5, b[1])
					shake("huge")
					flash("fire")
					burn(add(b[1], [0, 0.6, -0.6]), 0.8)
					each(a.men, (m) => {
						if (!isDown(m) && Math.abs(m.p[0] - b[1][0]) < 3.4) {
							blowSoldier(m, b[1], [-1.6 + rnd(-0.6, 0.6), 0, -0.4], 0.8)
						}
					})
				})
			})
		}
		often(a, "voice", s, 0.6, () => growl(a.army))
	},
}
const chargeCut = {
	set: "F", sec: 10, handheld: 1.8, look: LOOKS.field, tint: still(SMOKE),
	cam: [
		// 突撃するゴーレムの足元を並んで走る。前には火を噴く要塞
		{ t: [0, 4.8], pos: [[11, 1.9, 29], [10.4, 1.5, 24], [9.6, 1.4, 19], [9, 1.7, 14.6]], look: [[-1, 4.6, 8], [-1, 5, 3], [-1, 6, -6]], fov: [64, 66], ease: "drift", near: 5 },
		// 土のうの内側から見る、正面の大群
		{ t: [4.8, 10], pos: [[-3.6, 2.5, -6.2], [-2.4, 2.3, -5.6], [-0.6, 2.2, -5.2], [0.8, 2.3, -5]], look: [[2, 2.8, 14], [1, 2.7, 12]], fov: [60, 54], ease: "drift", near: 4 },
	],
	start() {
		return {
			guns: fortGuns(),
			men: [[-6.6, -4.4], [6.4, -4.4], [3.4, -4], [-9.4, -4.5]].map((p, i) => createSoldier({ p: [p[0], 1, p[1]], aim: [0, 0.1, 1], far: i > 1 })),
			army: createArmy(CFG.mobs.fort, (i, kind) => {
				const big = kind === "golem" || kind === "magma"
				const x = big ? [3, -3.4, -9, 5.8, -6][i % 5] : ((i * 5.7) % 20) - 14
				return { p: [x, 1, big ? 20 + i * 2.4 : 15 + hash(i, 92) * 20], x, big, speed: big ? 3.5 : rnd(3.5, 4.3) }
			}),
		}
	},
	open() {
		fieldFire([0, 1, 2])
		hear("golemGrunt1", 1, 0.5)
		hear("gorillaRoar1", 0.9, 0.7)
	},
	tick(a, s) {
		const front = alive(a.army).sort((m, n) => m.p[2] - n.p[2])
		const aimFor = (x) => {
			const m = front.length > 0 ? front.slice(0, 7).reduce((b, q) => (Math.abs(q.p[0] - x) < Math.abs(b.p[0] - x) ? q : b)) : null
			return m ? add(m.p, [0, m.k.height * 0.5, 0]) : [x * 0.8, 1.5, 18]
		}
		a.guns.forEach((g) => tickTurret(g, s, aimFor(g.p[0])))
		each(a.men, (m, i) => {
			if (isDown(m)) {
				flySoldier(m)
				return
			}
			const target = aimFor(m.p[0])
			aimAt(m, target)
			standSoldier(m, i % 2 ? 0.1 : 0.2)
			shootSoldier(m, s, target, 0.5)
			drawSoldier(m)
		})
		tickArmy(a.army, s, (m) => [(m.x + Math.sin(s * 1.5 + m.phase * 20) * 0.6 - m.p[0]) * 0.6, 0, -m.speed * clamp((m.p[2] - (m.big ? 1 : -0.5)) / 3, 0, 1)])
		for (const b of [[0.9, [1, 1, 16]], [2, [-5, 1, 10]], [3.2, [3, 1, 6]], [5.7, [-6, 1, 9]], [6.8, [6, 1, 11]], [7.9, [-2, 1, 14]]]) {
			once(a, "shell" + b[0], s >= b[0], () => shellField(a, b[1], 0.95))
		}
		often(a, "arrows", s, 1.05, () => arrowRain([rnd(-8, 8), 1, 18], [rnd(-6, 6), 1, -4], 10))
		once(a, "last", s >= 8.7, () => {
			launch([5, 4, 24], [4.6, 1.4, -3], 0.75, true, () => {
				mudBlast([4.6, 1, -3], 1.2)
				houseBlast([4.6, 1.4, -3], 0.9, [0, 0, 0])
				boom([4.6, 1, -3], 1)
				shake("huge")
				flash("white")
				each(a.men, (m) => { if (!isDown(m) && m.p[0] > 1) { blowSoldier(m, [4.6, 1, -1], [rnd(-0.5, 0.5), 0, -1], 0.9) } })
			})
		})
		often(a, "rain", s, 0.13, () => { // 要塞から降る弾の土けむり
			const p = [rnd(-9, 9), 0, rnd(2, 20)]
			p[1] = footY(p[0], p[2])
			particles(Object.assign({ life: [0.3, 0.6], power: [3, 6], size: [0.08, 0.22], n: 7, c: C.mud, g: [0, -16, 0] }, UP, around(p, 0.05)))
		})
		often(a, "voice", s, 0.45, () => growl(a.army))
	},
}

// ----------------------------------------------------------------------------
// 第5章：空挺降下＆全面決戦（40秒）
// ----------------------------------------------------------------------------
const AIRLIFT = [] // 重い機体なので、ゆっくり加速して長く走る
for (let i = 0; i <= 16; i++) {
	const u = i * 0.625
	const z = -30 + 0.66 * u * u + 1.4 * u
	const up = Math.max(0, z - 4)
	AIRLIFT.push({ t: u, p: [-0.6, 3.5 + up * up * 0.0052, z] })
}
const airliftCut = {
	set: "D", sec: 10, handheld: 0.7, look: LOOKS.base, tint: still([1, 0.7, 0.4, 0.06]),
	cam: [
		// 走り出した巨体の前を、滑走路の脇で低く引いていく
		{ t: [0, 5], pos: [[7.6, 1.5, -13], [7.8, 1.5, -9], [8, 1.7, -2], [8.4, 2, 7]], look: (k, s) => add(flightAt(AIRLIFT, s).p, [0, 0.4, 2]), fov: [60, 64], ease: "smooth", near: 6 },
		// 後ろ斜め上へ回りこみながら、離陸を追いかけるドローン
		{ t: [5, 10], pos: chase((s) => flightAt(AIRLIFT, s), [[-9.4, -1.7, 11], [-13, -1.4, -2], [-10, 4, -17], [-5, 7, -25]], 0.22), look: chaseLook((s) => flightAt(AIRLIFT, s), 0.16), fov: [62, 68], ease: "smooth", near: 9 },
	],
	start: () => ({ plane: createModel(PLANE_PARTS, PLANE_SCALE), engine: loopSound("vanIdleLoop", 0.9, 0.7) }),
	open() {
		hear("radioChatter", 0.6, 1)
		hear("bigDrumSwish2", 0.8, 0.5)
	},
	tick(a, s) {
		const f = flightAt(AIRLIFT, s)
		const shiver = f.p[1] < 4 ? Math.sin(s * 27) * 0.03 : 0
		flyPlane(a, { p: add(f.p, [0, shiver, 0]), m: eulerToMat(pitchTo(f.v) * 0.9, 0, Math.sin(s * 1.3) * 0.015) }, s)
		often(a, "tone", s, 0.1, () => tuneSound(a.engine, 1, 0.7 + s * 0.06))
		if (f.p[1] < 5) {
			often(a, "dust", s, 0.08, () => particles({ tex: "pixel_puff_6", a: add(f.p, [-6, -2.3, -9]), b: add(f.p, [6, -1.8, -6]), d1: [-0.4, 0.1, -1], d2: [0.4, 0.5, -0.5], life: [0.7, 1.5], power: [4, 9], size: [0.4, 1.2], n: 5, c: C.white, slow: 0.3 }))
			often(a, "roll", s, 0.4, () => shake("small", 0.6 + s * 0.12))
		}
		once(a, "lift", s >= 5, () => { hear("bigDrumSwish3", 1, 0.5); hear("cannonFire3", 0.6, 0.5); shake("mid") })
	},
}

// 要塞の上空を、輸送機が南から北へ横切る
const planeOver = (s) => ({ p: [2, 62, -46 + 11 * s], v: [0, 0, 11] })
const JUMP_AT = (i) => 1.3 + i * 0.28
const TROOPERS = Array.from({ length: 6 }, (v, i) => {
	const t = JUMP_AT(i)
	const p = add(planeOver(t).p, [i % 2 ? 0.6 : -0.6, -1.6, -10.5])
	const lane = (i - 2.5) * 4.6, turn = i % 2 ? 1 : -1
	// 飛び出し → 急降下 → S字に曲がりながら要塞の壁をかすめて、前線へ
	return [
		{ t, p }, { t: t + 0.7, p: add(p, [lane * 0.06, -2.6, 4.4]) }, { t: t + 2, p: [lane * 0.4 + turn * 1.5, 47 - i, -26 + i] }, { t: t + 3.6, p: [lane * 0.7 + turn * 4, 33 - i, -15 + i] },
		{ t: t + 5.4, p: [lane * 0.95 - turn * 2.5, 22 - i * 0.6, -4 + i] }, { t: t + 7.4, p: [lane + turn * 2, 12.5, 2 + i * 0.7] }, { t: t + 9.6, p: [lane * 1.05, 4.2, 9 + i * 0.6] }, { t: t + 11.6, p: [lane * 1.1, 2.2, 15 + i * 0.6] },
	]
})
const dropCut = {
	set: "F", sec: 14, handheld: 0.8, look: LOOKS.sky, tint: still(WARM),
	cam: [
		// 開いた後部のすぐ後ろ。次々に飛び出してくる兵士
		{ t: [0, 3.9], pos: (k, s) => add(planeOver(s).p, bezier([[9, 1.5, -21], [6, 0.4, -24], [2.6, -1.6, -25], [0, -5, -23]], k)), look: (k, s) => add(planeOver(s).p, [0, lerp(-0.4, -7, smooth((k - 0.35) * 1.5)), -9]), fov: [58, 66], ease: "drift", near: 10 },
		// 空挺兵のすぐ横を、一緒に落ちていく
		{ t: [3.9, 10.4], pos: chase((s) => flightAt(TROOPERS[2], s), [[-3.4, 2.4, -5.4], [-3.6, 1.8, -3.4], [-3.2, 2, -4.4], [-1.6, 2.6, -5.8]], 0.14), look: (k, s) => { const f = flightAt(TROOPERS[2], s); return add(add(f.p, f.v, 0.5), [1.2, lerp(-1.6, -0.4, k), 0]) }, fov: [70, 78], ease: "smooth", near: 3, tight: 0.7, roll: (s) => clamp(flightAt(TROOPERS[2], s - 0.15).bank * 0.35, -0.3, 0.3) },
		// 前線の低い所から、頭の上を抜けていく翼を見上げる
		{ t: [10.4, 14], pos: [[-1, 2.4, 19], [-0.6, 2.4, 19.6], [0, 2.5, 20.4]], look: (k, s) => mix(flightAt(TROOPERS[2], s).p, flightAt(TROOPERS[3], s).p, 0.5), fov: [60, 66], ease: "drift", near: 4 },
	],
	start() {
		return {
			plane: createModel(PLANE_PARTS, PLANE_SCALE), men: TROOPERS.map(createTrooper), guns: fortGuns(),
			army: fortHorde({ zombie: 6, skeleton: 2, golem: 2, magma: 1 }, 14, 34), wind: loopSound("rocketEngineLoop", 0.12, 0.5),
		}
	},
	open() {
		fieldFire([0, 1, 2, 3])
		burn([-13, 9, -14], 1)
		burn([12, 8.6, -13], 1)
		hear("radioChatter", 0.6, 1.1)
	},
	tick(a, s) {
		if (s < 8.5) {
			flyPlane(a, { p: planeOver(s).p, m: eulerToMat(-0.03, 0, Math.sin(s * 1.1) * 0.03) }, s)
		} else {
			once(a, "away", true, () => dropModel(a.plane))
		}
		each(a.men, (m, i) => {
			const f = flightAt(TROOPERS[i], s)
			const before = s < JUMP_AT(i)
			if (before) { // 飛び出すまでは機内。貨物室の中に隠しておく
				f.p = add(planeOver(s).p, [0, -0.9, -2])
				f.bank = 0
			}
			flyTrooper(m, f)
			once(a, "jump" + i, !before, () => { hear("cryptWhoosh", 0.7, 1.4 + i * 0.05); shake("small", 0.6) })
			once(a, "open" + i, s >= JUMP_AT(i) + 0.45, () => hear("bigDrumSwish1", 0.5, 1.8))
			if (!before && i % 2 === Math.floor(s * 10) % 2) { // 翼の端の白い筋
				const m2 = eulerToMat(pitchTo(f.v) * 0.7, yawTo(f.v), f.bank * 0.7)
				for (const x of [2.7, -2.7]) {
					const p = add(add(f.p, matVec(m2, [x, 1.9, 0])), f.v, -0.1)
					particles({ a: p, b: add(p, f.v, -0.1), d1: [-0.05, -0.05, -0.05], d2: [0.05, 0.05, 0.05], life: [0.4, 0.9], power: [0, 0.3], size: [0.1, 0.22], n: 4, c: C.vapor })
				}
			}
		})
		const dive = s > 3.9 && s < 10.4
		if (dive) {
			often(a, "wind", s, 0.09, () => { // 耳元を流れる風の筋
				const v = flightAt(TROOPERS[2], s).v
				const d = norm(v).map((n) => -n)
				const c = add(show.camPos, v, 0.55)
				particles({ a: add(c, [-6, -4, -3]), b: add(c, [6, 5, 3]), d1: d, d2: d, life: [0.25, 0.4], power: [16, 26], size: [0.05, 0.1], n: 6, c: C.vapor })
			})
		}
		often(a, "tone", s, 0.1, () => tuneSound(a.wind, dive ? 0.5 : 0.25, dive ? 0.9 : 0.55))
		const front = alive(a.army)
		a.guns.forEach((g, i) => tickTurret(g, s, front.length > 0 ? add(front[i % front.length].p, [0, 1.5, 0]) : [g.p[0], 1, 20]))
		tickArmy(a.army, s, (m) => [(m.x - m.p[0]) * 0.5, 0, -m.speed * 0.45 * clamp((m.p[2] - 4) / 3, 0, 1)])
		often(a, "shells", s, 1.1, () => shellField(a, [rnd(-22, 22), 1, rnd(6, 26)], rnd(0.9, 1.3)))
	},
}

// 爆撃機の道筋。南から低く入り、荒野を北へなめる
const CARPET = [[-7, 0, 0], [7.5, 2.5, -9]].map((o, i) => [
	{ t: 0, p: [-22, 34, -96] }, { t: 1.2, p: [-7, 24, -46] }, { t: 2.2, p: [0, 20, -4] }, { t: 3.2, p: [1, 21, 38] }, { t: 4.4, p: [14, 34, 84] }, { t: 5.8, p: [60, 56, 118] },
].map((k) => ({ t: k.t + i * 0.12, p: add(k.p, o) })))
const CARPET_BOMBS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ t: 1.75 + Math.floor(i / 2) * 0.2 + (i % 2) * 0.08, jet: i % 2, to: [(i % 2 ? 9 : -9) + Math.sin(i * 2.7) * 3, 1, 13 + Math.floor(i / 2) * 5.4], sec: 1.05 }))
const landedMen = (list) => list.slice(0, CFG.soldiers.final).map((p, i) => createSoldier({ p: [p[0], 1, p[1]], aim: [0, 0.05, 1], far: i > 2 }))
const chargeMen = (a, s, front, limit) => each(a.men, (m, i) => {
	if (isDown(m)) {
		flySoldier(m)
		return
	}
	const near = front.length > 0 ? front.reduce((b, q) => (len(sub(q.p, m.p)) < len(sub(b.p, m.p)) ? q : b)) : null
	const target = near ? add(near.p, [0, near.k.height * 0.55, 0]) : [m.p[0], 2, 40]
	aimAt(m, target)
	if (m.p[2] < limit + (i % 3) * 1.2) {
		runSoldier(m, [Math.sin(s * 1.4 + i * 2) * 0.4, 0, 5.4])
	} else {
		once(a, "halt" + i, true, () => animateLegs(m, false))
		standSoldier(m, 0.08)
	}
	shootSoldier(m, s, target, 0.42)
	drawSoldier(m)
})
// その場で撃ち続ける
const holdMen = (a, s, target) => each(a.men, (m) => {
	if (isDown(m)) {
		flySoldier(m)
		return
	}
	const p = target(m)
	aimAt(m, p)
	standSoldier(m, 0.1)
	shootSoldier(m, s, p, 0.45)
	drawSoldier(m)
})
const finalCut = {
	set: "F", sec: 7, handheld: 1.5, look: LOOKS.field, tint: still(WARM),
	cam: [
		// 戦車の間から。頭上を編隊が抜け、荒野が端から爆発していく
		{ t: [0, 3.9], pos: [[4.4, 2.3, -6], [4, 2.3, -5.4], [3.4, 2.5, -4.4], [3, 2.9, -3.4]], look: [[-3.4, 8, 14], [-3, 7, 16], [-2, 4.6, 18], [-1.4, 3.8, 18]], fov: [66, 62], ease: "drift", near: 4 },
		// 突撃する兵士の列を、斜め前から並走して撮る
		{ t: [3.9, 7], pos: [[11, 1.7, 11.4], [10.6, 1.5, 15], [9.8, 1.5, 19]], look: [[1, 2.2, 5], [0.4, 2.2, 12]], fov: [62, 58], ease: "drift", near: 5 },
	],
	start() {
		return {
			jets: CARPET.map(createJet), tanks: [createTank(-4.8, 2.4), createTank(-12.6, 1)],
			men: landedMen([[0.6, -0.6], [4.4, 1.4], [2.4, -2], [7.2, 0], [-1.2, 1.6], [6, -1.6], [9.4, 1.8]]),
			army: createArmy(CFG.mobs.final, (i, kind) => {
				const big = kind === "golem" || kind === "magma"
				const x = big ? [-4, 5, 0.6, -10, -7][i % 5] : ((i * 6.1) % 21) - 15
				return { p: [x, 1, 16 + hash(i, 93) * 20], x, big, speed: big ? 2.6 : rnd(3, 3.8) }
			}),
			engine: loopSound("rocketEngineLoop", 0.2, 1),
		}
	},
	open() {
		fieldFire([1, 2, 3])
		hear("trumpetFlare", 0.7, 0.8)
		hear("crowdCheer", 0.5, 0.8)
	},
	tick(a, s) {
		const front = alive(a.army)
		if (s < 5.6) {
			each(a.jets, (j) => flyJet(j, s, 0.9))
			const near = Math.min(...a.jets.map((j) => len(sub(j.frame.p, show.camPos))))
			often(a, "tone", s, 0.1, () => tuneSound(a.engine, clamp(26 / (near + 6), 0.05, 1), s < 2 ? 1.2 : 0.7))
		} else {
			once(a, "gone", true, () => { a.jets.forEach((j) => dropModel(j.model)); dropMesh(a.engine) })
		}
		once(a, "over", s >= 1.75, () => { shake("huge", 0.8); hear("bigDrumSwish3", 1, 0.7); hear("cannonFire3", 0.9, 0.5) })
		CARPET_BOMBS.forEach((b, i) => once(a, "bomb" + i, s >= b.t, () => dropBomb(a.jets[b.jet], b.to, b.sec, i % 4 < 2 ? 0.3 : -0.3, 0.9)))
		tickBombs((b) => {
			mudBlast(b.to, 1.45)
			boom(b.to, 0.9)
			shake("mid")
			flash("fire")
			blastArmy(a.army, b.to, 5.4, 1.2)
		})
		a.tanks.forEach((k, i) => {
			tickTank(k, s, 0.9, [k.x * 0.7, 2, 24], 3)
			for (const t of [0.7, 3.5, 5.6]) {
				once(a, "fire" + i + t, s >= t + i * 0.12, () => {
					fireTank(k)
					const to = [k.x * 0.7 + rnd(-2, 2), 1, rnd(18, 25)]
					launch(k.muzzle, to, 0.36, false, () => shellField(a, to, 1.2))
				})
			}
		})
		if (s > 2.3) { // 空爆を見届けてから、一斉に走り出す
			once(a, "go", true, () => { each(a.men, (m) => animateLegs(m, true)); hear("crowdCheer", 0.7, 0.8) })
			chargeMen(a, s, front, 16)
		} else {
			holdMen(a, s, (m) => [m.p[0] * 0.6, 1.8, 17])
		}
		tickArmy(a.army, s, (m) => [(m.x - m.p[0]) * 0.5, 0, -m.speed * clamp((m.p[2] - 9) / 3, 0, 1)])
		often(a, "arrows", s, 1.1, () => arrowRain([rnd(-8, 8), 1, 26], [rnd(-6, 6), 1, 2], 8))
		often(a, "voice", s, 0.5, () => growl(a.army))
	},
}
const KING_FIELD = [2, 0, 21.5]
const SLAM_AT = 2.5
const kingCut = {
	set: "F", sec: 9, handheld: 1.4, look: LOOKS.field, tint: still([0.7, 0.4, 0.55, 0.1]),
	cam: [
		// 剣を掲げる王を、兵士の足元の高さから見上げる
		{ t: [0, 3.5], pos: [[-3.8, 2, 5.4], [-3.4, 1.8, 5.8], [-2.8, 1.7, 6], [-2.4, 1.7, 6]], look: [[1.4, 3.8, 21], [1.7, 6.6, 21], [1.8, 6.2, 21], [1.8, 3.2, 20.4]], fov: [48, 56], ease: "smooth", near: 4 },
		// 両軍がぶつかる中を、ドローンが一気に上へ引いていく
		{ t: [3.5, 9], pos: [[-15, 5, 5], [-17, 7, 2], [-18, 12, -3], [-16, 19, -8]], look: [[0, 2.4, 13], [0, 2.2, 13], [0.6, 2, 14]], fov: [60, 66], ease: "smooth", near: 9 },
	],
	start() {
		return {
			king: createKing(add(KING_FIELD, [0, footY(KING_FIELD[0], KING_FIELD[2]), 0]), Math.PI),
			tanks: [createTank(-10, 1), createTank(11, 1.6)],
			men: landedMen([[-0.8, 11.4], [2.2, 11.8], [5, 10.4], [-5.8, 10], [7.8, 9], [0.8, 8.6], [3.8, 7.4]]),
			army: createArmy(CFG.mobs.final, (i, kind) => {
				const big = kind === "golem" || kind === "magma"
				const x = big ? [-3.2, 7.4, -7.6, 12, 0.4][i % 5] : ((i * 6.1) % 30) - 15
				return { p: [x, 1, big ? 20 + (i % 2) * 2.4 : 22 + hash(i, 94) * 12], x, big, speed: big ? 3 : rnd(3.4, 4.4) }
			}),
		}
	},
	open() {
		fieldFire([1, 2, 3])
		hear("bearRoar1", 1, 0.5)
		hear("suspenseRiser", 0.9, 1.5)
	},
	tick(a, s) {
		const front = alive(a.army)
		const k = a.king
		const again = s > 5.4 // 2度目の一撃
		k.raise = again ? cubic((s - 5.4) / 0.9) : cubic((s - 0.2) / 1.2)
		k.swing = again ? cubic((s - 6.9) / 0.3) : cubic((s - SLAM_AT + 0.3) / 0.3) * (1 - smooth((s - 4) / 1.2))
		if (s > 4 && !again) {
			k.raise = 1 - smooth((s - 4) / 1.2)
		}
		poseKing(k, s)
		kingAura(k, a, s)
		once(a, "bolt", s >= 1.4, () => { lightning(k.tip, 24); flash("purple"); shake("mid"); hear("reaverGrunt1", 1, 0.5) })
		for (const t of [SLAM_AT, 7.2]) {
			once(a, "slam" + t, s >= t, () => {
				const p = [KING_FIELD[0], footY(1, 18) + 0.2, KING_FIELD[2] - 3.8]
				shockRing(p, 17)
				lightning(add(p, [rnd(-6, 6), 0, -4]), 24)
				lightning(add(p, [rnd(-9, 9), 0, 1]), 24)
				boom(p, 1)
				hear("pulseFromTheDark", 1, 0.6)
				shake("huge")
				flash("purple")
				each(a.men, (m, i) => { if (!isDown(m) && (t < 5 ? i < 3 : m.p[2] > 11)) { blowSoldier(m, p, [0, 0, -2], 1.05) } })
			})
		}
		a.tanks.forEach((q, i) => {
			tickTank(q, s, s > 3 ? 1.6 : 0, add(k.p, [i ? 6 : -6, 2, 2]), 3)
			for (const t of [3.3, 5.1, 6.4, 7.9]) {
				once(a, "fire" + i + t, s >= t + i * 0.3, () => {
					fireTank(q)
					const to = [rnd(-10, 12), 1, rnd(17, 27)]
					launch(q.muzzle, to, 0.3, false, () => shellField(a, to, 1.15))
				})
			}
		})
		// 衝撃波のあと、残った全員が突っこむ
		if (s > 3) {
			chargeMen(a, s, front, 13)
		} else {
			holdMen(a, s, () => k.head)
		}
		once(a, "go", s > 3, () => each(a.men, (m) => !isDown(m) && animateLegs(m, true)))
		tickArmy(a.army, s, (m) => (s > 2.9 ? [(m.x * 0.8 - m.p[0]) * 0.4, 0, -m.speed * clamp((m.p[2] - 10) / 3, 0, 1)] : [0, 0, m.big ? 0 : -0.6]))
		once(a, "cry", s > 3, () => { hear("crowdCheer", 0.7, 0.8); hear("gorillaRoar1", 0.9, 0.6) })
		if (s > 3.4) {
			often(a, "chaos", s, 0.62, () => shellField(a, [rnd(-14, 14), 1, rnd(9, 24)], rnd(0.8, 1.2)))
			often(a, "arrows", s, 0.9, () => arrowRain([rnd(-10, 10), 1, 26], [rnd(-8, 8), 1, 4], 9))
			often(a, "guns", s, 0.07, () => tracer([rnd(-22, 22), 9.6, -9], [rnd(-12, 12), 1.6, rnd(14, 26)], C.tracer, 110, 0.13))
		}
		often(a, "voice", s, 0.5, () => growl(a.army))
	},
}

// ----------------------------------------------------------------------------
// 第6章：続く戦争・エピローグ（25秒）
// ----------------------------------------------------------------------------
const duskCut = {
	set: "F", sec: 12, handheld: 0.35, look: LOOKS.ashes, tint: still([0.5, 0.34, 0.4, 0.12]),
	cam: [
		// 城壁の兵士の背中ごしに、ゆっくり横へ流れる。遠くの丘に王の影
		{ t: [0, 12], pos: [[-4.6, 10.5, -17.4], [-3.2, 10.4, -17.2], [-1.4, 10.4, -17], [0, 10.5, -17]], posV: [[-2.7, 10.5, -17.4], [-2, 10.4, -17.2], [-0.8, 10.4, -17], [0.1, 10.5, -17]], look: [[0.4, 9.6, 6], [0.3, 9.8, 12]], lookV: [[1.4, 9.6, 6], [0.3, 9.8, 12]], fov: [44, 38], ease: "smooth", near: 3 },
	],
	start() {
		return {
			men: [
				createSoldier({ p: [-0.9, WALL_Y, -13.3], floor: WALL_Y, aim: norm([0.35, -1, 0.5]) }), createSoldier({ p: [5.8, WALL_Y, -13.2], floor: WALL_Y, aim: norm([0.2, -0.3, 1]), far: true }),
				createSoldier({ p: [-7.6, WALL_Y, -13.4], floor: WALL_Y, aim: norm([-0.2, -0.3, 1]), far: true }),
			],
			king: createKing([KING_HILL.x + 1.5, KING_HILL.h + 1, KING_HILL.z - 1], Math.PI),
			wind: loopSound("fireBurn", 0.25, 0.7),
		}
	},
	open() {
		fieldFire([0, 1, 2, 3])
		hear("ominousBellHit", 0.5, 0.5)
	},
	tick(a, s) {
		// 下げていた銃を、静かに構え直す
		const up = smooth((s - 4.2) / 1.5)
		each(a.men, (m, i) => {
			m.aim = norm(i === 0 ? mix([0.4, -1, 0.45], [0.04, 0.02, 1], up) : [i === 1 ? 0.25 : -0.2, -0.28 + Math.sin(s * 0.6 + i) * 0.04, 1])
			standSoldier(m, 0)
			m.yaw = i === 0 ? lerp(0.32, 0.03, up) : m.yaw
			m.lean = 0.03 + Math.sin(s * 1.5 + i * 2) * 0.018 + (i === 0 ? up * 0.07 : 0)
			drawSoldier(m)
		})
		once(a, "ready", s >= 4.6, () => hear("rifle_cock_01", 0.6, 0.9))
		poseKing(a.king, s)
		often(a, "aura", s, 0.25, () => particles(Object.assign({ life: [1, 2], power: [0.6, 1.8], size: [0.3, 0.8], n: 5, c: C.purple }, UP, around(add(a.king.p, [0, 2, 0]), 2))))
		often(a, "smoke", s, 0.4, () => [[-22, 9, -9], [15, 9, -11], [-30, 1, 22], [24, 1, 18], [8, 1, 30]].forEach((p) => smokePlume(p, 1.5)))
		often(a, "ash", s, 0.12, () => fallAround(add(show.camPos, [0, -3, 9]), C.ember, 1))
		often(a, "ash2", s, 0.12, () => fallAround(add(show.camPos, [0, -2, 9]), [shade(0, [120, 112, 110, 0.8]), shade(1, [90, 86, 86, 0.2])], 4))
		often(a, "far", s, 2.3, () => { hear("cannonFire1", 0.16, 0.5); hear("lowDrum1", 0.3, 0.5) })
	},
}
const FRONT_LINE = [[-8.4, 0.3], [-7.1, 0.1], [-5.8, -0.5], [-4.5, -0.7], [-3.2, -0.3], [-1.9, -0.2], [-0.6, -0.7], [0.7, -1.1], [2, -0.9], [3.3, -1.2], [4.6, -1.7], [5.9, -1.3], [7.2, -0.6], [8.4, -0.3]]
const epilogueCut = {
	set: "A", sec: 13, handheld: 0.2, look: LOOKS.room, tint: still([0.2, 0.24, 0.6, 0.1]),
	cam: [
		// 戦線をなぞるように近づき、そのまま真上へ引いていく
		{ t: [0, 13], pos: [[-6.4, 7.4, -8.4], [-3, 9.4, -8.6], [-0.2, 14.6, -5.4], [0, 20.2, -1.2]], look: [[-0.6, 4.7, -0.6], [0, 4.6, -0.2], [0, 4.4, 0.4]], fov: [50, 56], ease: "smooth", near: 9, tight: 0.5 },
	],
	start() {
		createLand()
		return { front: createFront(FRONT_LINE), tank: createIcon("tank"), jet: createIcon("jet"), mobs: [createIcon("mob"), createIcon("mob")] }
	},
	open() {
		hear("ominousBellHit", 0.6, 0.6)
	},
	tick(a, s) {
		tickFront(a.front, s, 1)
		setIcon(a.tank, [-2.6, 0.76, -1.9 + Math.sin(s * 0.7) * 0.15], 0.15, 0)
		setIcon(a.jet, [3 + Math.sin(s * 0.6) * 2.4, 2.1, -3 + Math.cos(s * 0.6) * 1.4], s * 0.6 + Math.PI / 2, 0)
		a.mobs.forEach((m, i) => setIcon(m, [i ? 3.2 : -4.8, 0.66, 0.7 + Math.sin(s * 0.8 + i * 2) * 0.12], Math.PI, Math.abs(Math.sin(s * 4 + i)) * 0.08))
		often(a, "sparks", s, 0.22, () => {
			const p = pick(FRONT_LINE)
			mapSpark([p[0], DESK + 0.95, p[1]], pick([C.bolt, C.core]), 8)
		})
	},
}
const CHAPTERS = [
	{ cuts: [peaceCut] },
	{ cuts: [invasionCut, stairsCut, marchCut] },
	{ cuts: [scrambleCut, streetCut, raidCut] },
	{ cuts: [clashCut, bridgeCut, rampartCut, chargeCut] },
	{ cuts: [airliftCut, dropCut, finalCut, kingCut] },
	{ cuts: [duskCut, epilogueCut], fadeOut: 2.2 },
]

// ============================================================================
// 14. 再生の進行
// ============================================================================
const chapterSec = (n) => CHAPTERS[n - 1].cuts.reduce((sum, c) => sum + c.sec, 0)
const useSet = (cut) => {
	show.set = cut.set
	base = SETS[cut.set].at
}
// 前のカットのメッシュ・モブ・音をすべて消してから、このカットの出演者だけを作る
const beginCut = (cut) => {
	dropAll()
	show.actors = {}
	show.debris = []
	show.bombs = []
	show.shells = []
	show.walkers = new Set()
	show.mobsFull = false
	show.s = 0
	show.ds = 0
	show.rate = 1
	const a = cut.start()
	a.done = {}
	a.next = {}
	show.actors = a
	safe(() => cut.tick(a, 0, 0)) // 作った同じ瞬間に、正しい場所へ並べる
	saveIds()
}
const enterCut = (cut) => {
	show.kicks = []
	show.fires = []
	show.flash = null
	show.t = 0
	show.s = 0
	show.ds = 0
	show.rate = 1
	useSet(cut)
}
const showCut = (cut, black) => {
	tickTint(cut, 0, black)
	moveCamera(cut, 0)
	safe(() => api.setClientOptions(show.by, cut.look))
	if (cut.open) {
		safe(cut.open)
	}
}
const showLine = (text) => {
	if (text !== show.line) {
		show.line = text
		safe(() => api.setClientOption(show.by, "dialogue", text ? { line: text, animateIn: false } : null))
	}
}
const lineAt = (n, t) => {
	const q = subsOn ? (CFG.subs[n] || []).find((v) => t >= v.t && t < v.t + v.sec) : null
	return q ? q.text : null
}
const playMusic = (n) => {
	const song = CFG.music && n ? CFG.songs[n] || null : null
	if (song !== show.song) {
		show.song = song
		safe(() => api.setClientOption(show.by, "music", song))
	}
}
// 章の始まり。画面を黒くしたまま、次の場所の地形が届くのを待つ
const enterChapter = () => {
	const cut = CHAPTERS[show.list[show.index] - 1].cuts[0]
	dropAll()
	showLine(null)
	if (show.song && CFG.songs[show.list[show.index]] !== show.song) {
		playMusic(0)
	}
	enterCut(cut)
	show.phase = "load"
	show.waited = 0
	show.cut = 0
	tickTint(cut, 0, 1)
	moveCamera(cut, 0)
}
const startShow = (id, list, vertical) => {
	backupPlayer(id)
	api.setPlayerOpacity(id, 0)
	api.setClientOptions(id, { invincible: true, gravityMultiplier: 0, speedMultiplier: 0, minChunkAddDist: [4, 3], cameraRollTransitionMs: 100, musicVolumeLevel: CFG.musicVolume })
	show = { by: id, list, vertical, index: 0, camPos: [0, 0, 0], song: null, line: null, tint: "", roll: 0, walkers: new Set(), debris: [], bombs: [], shells: [] }
	enterChapter()
}
const setLoaded = () => {
	const b = SETS[show.set].box
	let ok = true
	for (const x of [b.x[0], 0, b.x[1]]) {
		for (const z of [b.z[0], 0, b.z[1]]) {
			const p = world([x, 1, z])
			if (!api.isBlockInLoadedChunk(p[0], p[1], p[2])) {
				api.getBlock(p[0], p[1], p[2])
				ok = false
			}
		}
	}
	return ok
}
const endShow = (text) => {
	const id = show.by
	show = null
	dropAll()
	if (api.playerIsInGame(id)) {
		restorePlayer(id)
		say(id, text)
	}
	if (setInfo && setInfo.dirty) {
		repairSet(id, false)
	}
}
const tickShow = (now) => {
	const id = show.by
	if (!api.playerIsInGame(id)) {
		endShow("")
		return
	}
	const n = show.list[show.index]
	const chapter = CHAPTERS[n - 1]
	if (show.phase === "load") {
		show.waited++
		moveCamera(chapter.cuts[0], 0)
		if (show.waited >= 8 && (plan.step >= PLAN_STEPS.length && setLoaded() || show.waited > 160)) {
			show.phase = "ready"
			show.at = now
			beginCut(chapter.cuts[0])
		}
		return
	}
	if (show.phase === "ready") {
		if (now - show.at < 250) { // 作ったメッシュが画面に届くまでの間
			return
		}
		show.phase = "play"
		show.at = now
		playMusic(n)
		showCut(chapter.cuts[0], 1)
	}
	if (show.phase === "play") {
		const time = (now - show.at) / 1000
		let start = 0, i = 0
		while (i < chapter.cuts.length && time >= start + chapter.cuts[i].sec - 0.001) {
			start += chapter.cuts[i].sec
			i++
		}
		if (i >= chapter.cuts.length) {
			show.index++
			if (show.index < show.list.length) {
				enterChapter()
				return
			}
			dropAll()
			showLine(null)
			show.phase = "end"
			show.at = now
			tickTint(chapter.cuts[i - 1], 9, 1)
			safe(() => api.setClientOption(id, "music", null))
			return
		}
		const cut = chapter.cuts[i]
		if (i !== show.cut) {
			show.cut = i
			enterCut(cut)
			showCut(cut, 0) // カメラを先に切り替える。メッシュを作る計算が打ち切られても、カメラは必ず動く
			beginCut(cut)
			showLine(lineAt(n, time))
			return
		}
		const t = time - start
		const s = slowed(cut, t)
		const rate = rateAt(cut, t)
		show.t = t
		// サーバーが重くて間があいたときは、そのぶんまとめて進める
		show.ds = clamp(s - show.s, 0, 0.25)
		show.s = s
		const slow = show.rate < 1
		show.rate = rate
		if (slow !== rate < 1) {
			show.walkers.forEach((w) => animateLegs(w, true, w.swing))
		}
		moveCamera(cut, t)
		cut.tick(show.actors, s, t)
		tickShells()
		tickFires(s)
		tickDebris()
		const left = chapterSec(n) - time
		tickTint(cut, t, Math.max(1 - time / 0.5, 1 - left / (chapter.fadeOut || 0.35)))
		showLine(lineAt(n, time))
		show.kicks = show.kicks.filter((q) => t - q.t < q.sec)
		saveIds()
		return
	}
	if (show.phase === "end" && now - show.at >= CFG.repairAfterSec * 1000) {
		endShow("再生が終わりました")
	}
}

// ============================================================================
// 15. コマンドと、ゲームからの呼び出し
// ============================================================================
const HELP = "THE MOB WAR   !buildset 建築   !playall 全編   !chapter 1〜6 章ごと（後ろに short で縦画面）   !sub on / off 字幕   !stop 停止   !resetset 修復"
const COMMANDS = ["!buildset", "!chapter", "!playall", "!sub", "!stop", "!resetset"]
const canDirect = (id) => CFG.anyoneCanDirect || CFG.directors.includes(api.getEntityName(id)) || (!!api.ownerDbId && api.getPlayerDbId(id) === api.ownerDbId)
const runCommand = (id, text) => {
	const words = text.trim().toLowerCase().split(/\s+/)
	if (!COMMANDS.includes(words[0])) {
		return false
	}
	if (!canDirect(id)) {
		say(id, "撮影できるのは、ワールドの持ち主と CFG.directors に名前がある人だけです", "#ff9a8a")
		return true
	}
	if (words[0] === "!sub") {
		if (words[1] !== "on" && words[1] !== "off") {
			say(id, "!sub on か !sub off と打ってください。今は" + (subsOn ? "表示" : "非表示") + "です", "#ffcf6b")
			return true
		}
		subsOn = words[1] === "on"
		safe(() => api.setLobbyDbValue(DB_SUB, words[1]))
		say(id, subsOn ? "字幕を表示します" : "字幕を表示しません")
		return true
	}
	if (words[0] === "!stop") {
		if (builder) {
			stopBuild("建築を中止しました。もう一度 !buildset を打つと、最初から建て直します")
		} else if (show) {
			endShow("再生を止めました")
		} else {
			dropAll()
			restorePlayer(id)
			if (setInfo && setInfo.dirty && !repairing) {
				repairSet(id, broken.length === 0)
			}
			say(id, "再生はしていません。残っているものを片づけました")
		}
		return true
	}
	if (show || builder) {
		say(id, (show ? "再生中です" : "建築中です") + "。止めるには !stop", "#ffcf6b")
		return true
	}
	if (words[0] === "!buildset") {
		startBuild(id)
		return true
	}
	if (!setInfo || !setInfo.built) {
		say(id, "先に !buildset で撮影セットを建ててください", "#ffcf6b")
		return true
	}
	if (words[0] === "!resetset") {
		repairSet(id, true)
		say(id, "セットを直しています")
		return true
	}
	if (repairing || blockQueue.length > 0) {
		say(id, "セットを直している途中です。数秒待ってからもう一度どうぞ", "#ffcf6b")
		return true
	}
	if (words[0] === "!playall") {
		startShow(id, [1, 2, 3, 4, 5, 6], words[1] === "short")
		return true
	}
	const n = Number(words[1])
	if (![1, 2, 3, 4, 5, 6].includes(n)) {
		say(id, "章の番号を 1 〜 6 で付けてください。例: !chapter 3   縦画面は !chapter 3 short", "#ffcf6b")
		return true
	}
	startShow(id, [n], words[2] === "short")
	return true
}
const boot = () => {
	booted = true
	clearLeftovers()
	setInfo = safe(() => JSON.parse(api.getLobbyDbValue(DB_SET))) || null
	if (setInfo && setInfo.o.join() !== CFG.origin.join()) {
		setInfo = null // 原点を変えたら、建て直しが必要
	}
	const saved = safe(() => api.getLobbyDbValue(DB_SUB))
	subsOn = saved ? saved === "on" : CFG.subtitles
	for (const id of api.getPlayerIds()) {
		if (safe(() => api.getPlayerDbValue(id, DB_PLAYER))) {
			restorePlayer(id)
		}
	}
	if (setInfo && setInfo.built && setInfo.dirty) {
		repairSet(null, true) // 壊れたまま保存し直されたセットを、設計図と見比べて直す
	}
}

tick = () => {
	if (!booted) {
		safe(boot)
	}
	if (!builder && setInfo && setInfo.built && plan.step < PLAN_STEPS.length) {
		safe(planReady) // ワールドを開き直したとき。設計図がないと、どこを壊せるかが分からない
	}
	if (builder) {
		if (api.playerIsInGame(builder.by)) {
			safe(tickBuilder)
		} else {
			builder = null
		}
	}
	if (show) {
		safe(() => tickShow(api.now()))
	}
	if (blockQueue.length > 0 || sweeping || repairing) {
		safe(tickBlocks)
	}
}
onPlayerChat = (playerId, text) => {
	if (safe(() => runCommand(playerId, String(text)))) {
		return false
	}
}
onPlayerJoin = (playerId) => {
	if (safe(() => api.getPlayerDbValue(playerId, DB_PLAYER))) {
		restorePlayer(playerId)
	} else if (safe(() => canDirect(playerId))) {
		say(playerId, HELP, "#ffd27a")
	}
}
onPlayerLeave = (playerId) => {
	if (show && show.by === playerId) {
		show = null
		dropAll()
		if (setInfo && setInfo.dirty) {
			repairSet(null, false)
		}
	}
	if (builder && builder.by === playerId) {
		builder = null
	}
}
onClose = () => {
	if (show) {
		const id = show.by
		show = null
		dropAll()
		safe(() => restorePlayer(id))
	}
	dropAll()
}
})()
