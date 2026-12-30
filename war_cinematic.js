// ============================================================================
// WAR CINEMATIC DIRECTOR  15秒の戦争アニメを全自動で撮影・再生する World Code
// 撮影専用の単独ファイル。ゲーム本体とは別のワールドに、このファイルだけを貼る
//
// 使い方（チャットに打つ）
//   !buildset        撮影セットを自動で建てる（最初に1回）。!buildset new で今いる場所に建て直す
//   !play            横画面 16:9 用の15秒を再生
//   !play short      縦画面 9:16 ショート用の15秒を再生
//   !stop            途中で止めて、すべて元に戻す
//   !resetset        壊れたセットを直す
//   !camera          カメラの動かし方を切り替える（カメラが動かないときに使う）
//
// 座標はすべて「セットの原点から見た位置」[x, y, z]。地面に立つ高さが y = 1、敵の要塞は +z の方向
// ============================================================================
(() => {
const CFG = {
	directors: [], // 撮影できる人の名前。ワールドの持ち主は書かなくても使える
	anyoneCanDirect: false, // true にすると、だれでも撮影できる

	repairAfterSec: 3, // 終わってから、セットの修復とカメラマンの復元までの秒数

	camera: {
		handheld: 1, // 手ブレの強さ。0 で無し
		blastShake: 1, // 爆発の揺れの強さ
		delaySec: 0.1, // 人や戦車は少し遅れて画面に出る。そのぶんカメラも遅らせて、ずれを防ぐ
		letterbox: true, // 横画面で上下に映画の黒帯を出す
	},

	// カメラの通り道。t はそのカットが始まってからの秒数、pos はカメラの位置、look は見る場所、fov は画角（小さいほど寄る）
	// 点を足したり数字を変えたりするだけで、間はなめらかにつながる
	shots: {
		charge: {
			wide: [
				{ t: 0, pos: [-44.9, 1.35, -14.8], look: [-52, 3, -13], fov: 62 },
				{ t: 1.2, pos: [-45.2, 1.2, -9.4], look: [-52.4, 3.1, -4.6], fov: 63 },
				{ t: 2.4, pos: [-45.5, 1.25, -3.6], look: [-52, 3.2, 4.4], fov: 62 },
				{ t: 3.1, pos: [-45.8, 1.35, -1.2], look: [-51.8, 3.6, 8.5], fov: 62 },
				{ t: 4, pos: [-46.4, 1.55, 1.4], look: [-50.8, 4.2, 14], fov: 60 },
			],
			short: [
				{ t: 0, pos: [-46.6, 1.3, -21.4], look: [-49.9, 3.1, -11], fov: 54 },
				{ t: 1.2, pos: [-46.7, 1.2, -14.8], look: [-50.2, 3.1, -3.6], fov: 54 },
				{ t: 2.4, pos: [-47, 1.25, -8.4], look: [-50.8, 3.4, 3], fov: 56 },
				{ t: 3.1, pos: [-47.4, 1.35, -5.8], look: [-51, 4.2, 6.4], fov: 58 },
				{ t: 4, pos: [-47.8, 1.6, -2.6], look: [-50.6, 5, 12], fov: 56 },
			],
		},
		tank: {
			wide: [
				{ t: 0, pos: [-44.6, 1.5, 1.6], look: [-50, 2.4, -7], fov: 58 },
				{ t: 1, pos: [-41.6, 1.6, -0.6], look: [-49.6, 2.8, -4.4], fov: 58 },
				{ t: 1.9, pos: [-41.2, 1.9, -6], look: [-49.4, 3.1, 0.4], fov: 60 },
				{ t: 2.2, pos: [-41.3, 2, -6.4], look: [-49.6, 3.5, 3], fov: 60 },
				{ t: 2.65, pos: [-43.4, 2.8, -4], look: [-55.6, 7.2, 36], fov: 38 },
				{ t: 3.3, pos: [-44, 3.2, 0], look: [-54.2, 8.6, 36], fov: 36 },
				{ t: 4, pos: [-44.6, 3.6, 3.4], look: [-53, 9, 36], fov: 34 },
			],
			short: [
				{ t: 0, pos: [-47.6, 1.3, 3.8], look: [-50, 3, -6], fov: 52 },
				{ t: 1.2, pos: [-47.4, 1.35, 6.2], look: [-50.1, 3.3, -4], fov: 53 },
				{ t: 2.05, pos: [-47.4, 1.5, 8.8], look: [-50.5, 3.5, -1.6], fov: 56 },
				{ t: 2.24, pos: [-47.4, 1.6, 9], look: [-50.6, 3.7, -0.6], fov: 56 },
				{ t: 2.62, pos: [-47.2, 2.2, 9], look: [-55.6, 7.4, 36], fov: 48 },
				{ t: 3.3, pos: [-47.1, 2.8, 9.8], look: [-55.2, 8.4, 36], fov: 44 },
				{ t: 4, pos: [-47, 3.3, 11], look: [-54.8, 8.8, 36], fov: 42 },
			],
		},
		// follow の時刻から次の時刻までは、look のかわりに戦闘機を追いかける
		strike: {
			wide: [
				{ t: 0, pos: [42.6, 1.5, -13], look: [47, 6, 20], fov: 62 },
				{ t: 1, pos: [42.5, 1.6, -13.6], look: [47, 12, 20], fov: 64 },
				{ t: 3.5, pos: [42.2, 1.9, -15.4], look: [40, 20, -60], fov: 66 },
			],
			short: [
				{ t: 0, pos: [43.8, 1.5, -13], look: [46.4, 7, 20], fov: 72 },
				{ t: 1, pos: [43.7, 1.6, -13.6], look: [46.4, 13, 20], fov: 72 },
				{ t: 3.5, pos: [43.4, 1.9, -15.4], look: [41, 20, -60], fov: 74 },
			],
			follow: [0.45, 1],
		},
		bombing: {
			wide: [
				{ t: 0, pos: [45, 1.8, 7], look: [45, 7, 31], fov: 62 },
				{ t: 0.9, pos: [45.6, 2, 2.4], look: [42.8, 6.6, 24], fov: 64 },
				{ t: 1.6, pos: [44.8, 2.2, -3], look: [46.8, 6.6, 18], fov: 66 },
				{ t: 2.3, pos: [45.8, 2.6, -9], look: [43.2, 6.2, 10], fov: 68 },
				{ t: 3.5, pos: [45.2, 3.6, -17], look: [44.8, 6.6, 12], fov: 68 },
			],
			short: [
				{ t: 0, pos: [45, 1.7, 6], look: [45, 7.6, 31], fov: 72 },
				{ t: 0.9, pos: [46.8, 1.9, 0], look: [40.4, 7, 20], fov: 74 },
				{ t: 1.6, pos: [43.4, 2.2, -6], look: [49.2, 7, 12], fov: 76 },
				{ t: 2.3, pos: [46.8, 2.6, -12.6], look: [41.2, 6.6, 4], fov: 76 },
				{ t: 3.5, pos: [45.2, 3.8, -22], look: [44.8, 7.4, 10], fov: 74 },
			],
		},
	},

	soldiers: {
		attackers: 8, // 突撃する人数（最大 10）
		escorts: 3, // 戦車に続く人数（最大 4）
		defenders: 4, // 要塞の上の人数（最大 6）
		runSpeed: 5.6,
		legSwing: 0.95, // 走るときの足の振り（ラジアン）。0 にすると足の動きをゲーム任せにする
	},
	// カット1の着弾。blow は吹き飛ぶ兵士の番号（0 から。減らした人数より大きい番号は無視）
	shell: { t: 2.5, at: [-51.8, 1, 5.6], blow: [7, 2] },
	// カット2の砲撃。hit は要塞の壁の着弾点
	cannon: { t: 2.05, hit: [-55.5, 6.5, 36] },
	// カット4の空爆。t はカット4が始まってからの秒数、at は着弾点、radius は吹き飛ぶ広さ。building は崩れる建物（hall / shop / flats / hotel）
	bombs: [
		{ t: 0.5, at: [45, 6, 30], radius: 4.6, building: "hall" },
		{ t: 1.15, at: [38, 5, 15], radius: 4.4, building: "shop" },
		{ t: 1.8, at: [52, 6, 7], radius: 4.8, building: "hotel" },
		{ t: 2.4, at: [38, 5, 0], radius: 4.4, building: "flats" },
	],

	blocksPerTick: 260, // 壊す・直すときに1tickで変えるブロックの数
	rectsPerTick: 14, // 建築の速さ
	meshLimit: 96, // 1つのカットで出すメッシュの上限
}

// ============================================================================
// 1. 計算
// ============================================================================
const DEG = Math.PI / 180
const TICK = 0.05
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const lerp = (a, b, k) => a + (b - a) * k
const smooth = (k) => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c) }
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
// 2. 共通の道具（通知・メッシュ・粒・音）
// ============================================================================
const DB_MESHES = "warCineMeshes" // 出ているメッシュ。保存し直しで変数が消えても、次の起動で消せる
const DB_SET = "warCineSet" // セットの原点と、壊れたままかどうか
const DB_CAMERA = "warCineCamera" // !camera で選んだカメラの方式
const DB_PLAYER = "warCineRestore" // カメラマンを元に戻すための控え

let show = null // 再生中の情報
let builder = null
let setInfo = null // { o: 原点, built, dirty }
let booted = false

const logged = new Set()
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
const safeLog = (text) => {
	try {
		api.log("WAR CINEMATIC: " + text)
	} catch (error) { /* ログが出せないだけなら続ける */ }
}
const say = (id, text, color = "#d8e4ee") => {
	safe(() => {
		if (api.playerIsInGame(id)) {
			api.sendMessage(id, text, { color })
		}
	})
}
const world = (p) => [p[0] + setInfo.o[0], p[1] + setInfo.o[1], p[2] + setInfo.o[2]]

const meshes = new Set() // いま出ている全部
let meshesDirty = false
const saveMeshes = () => {
	if (!meshesDirty) {
		return
	}
	meshesDirty = false
	safe(() => (meshes.size > 0 ? api.setLobbyDbValue(DB_MESHES, JSON.stringify([...meshes])) : api.deleteLobbyDbValue(DB_MESHES)))
}
const dropMesh = (id) => {
	safe(() => api.deleteMeshEntity(id))
	safe(() => api.deleteAudioEntity(id))
	meshes.delete(id)
	rots.delete(id)
	meshesDirty = true
}
const dropAllMeshes = () => {
	for (const id of [...meshes]) {
		dropMesh(id)
	}
	meshes.clear()
	rots.clear()
	meshesDirty = true
	saveMeshes()
}
const clearLeftovers = () => {
	safe(() => {
		const text = api.getLobbyDbValue(DB_MESHES)
		if (text) {
			JSON.parse(text).forEach((id) => {
				safe(() => api.deleteMeshEntity(id))
				safe(() => api.deleteAudioEntity(id))
			})
			api.deleteLobbyDbValue(DB_MESHES)
		}
	})
}
const track = (id) => {
	if (id === null || id === undefined) {
		return null
	}
	meshes.add(id)
	meshesDirty = true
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
	api.setPosition(id, w[0], w[1] - height / 2, w[2])
	setRot(id, rot)
}

// 部品を集めた模型。parts は { mount, size, pos, rot, color, glow }。mount ごとに動かせる
const createModel = (parts, scale) => parts.map((part) => ({
	part, scale, id: createBox(part.size.map((v) => v * scale), part.color, part.glow),
	mat: part.rot ? eulerToMat(part.rot[0], part.rot[1], part.rot[2]) : null,
}))
// frames は mount の名前 → { p: 位置, m: 向きの行列 }
const poseModel = (model, frames) => {
	for (const item of model) {
		const f = frames[item.part.mount || "main"]
		const m = item.mat ? matMul(f.m, item.mat) : f.m
		place(item.id, add(f.p, matVec(f.m, item.part.pos), item.scale), item.part.size[1] * item.scale, matToEuler(m))
	}
}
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
	tracer: [shade(0, [255, 236, 150, 1], [255, 170, 60, 1])],
	redTracer: [shade(0, [255, 150, 110, 1], [255, 70, 40, 1])],
	brass: [shade(0, [235, 190, 80, 1], [200, 150, 50, 1])],
	ember: [shade(0, [255, 200, 90, 1], [255, 120, 30, 1]), shade(1, [255, 60, 10, 0])],
}
const particles = (o) => {
	const p1 = world(o.a), p2 = world(o.b || o.a)
	safe(() => api.playParticleEffect({
		texture: o.tex || "square_particle",
		pos1: p1.map((v, i) => Math.min(v, p2[i])), pos2: p1.map((v, i) => Math.max(v, p2[i])),
		dir1: o.d1, dir2: o.d2 || o.d1,
		minLifeTime: o.life[0], maxLifeTime: o.life[1],
		minEmitPower: o.power[0], maxEmitPower: o.power[1],
		minSize: o.size[0], maxSize: o.size[1],
		manualEmitCount: o.n, gravity: o.g || [0, 0, 0],
		colorGradients: o.c, velocityGradients: [{ timeFraction: 0, factor: 1, factor2: 1 }, { timeFraction: 1, factor: o.slow || 1, factor2: o.slow || 1 }],
		blendMode: o.add ? 2 : 1, hideDist: HIDE,
	}))
}
const around = (p, r) => ({ a: add(p, [-r, -r, -r]), b: add(p, [r, r, r]) })
const cone = (d, spread) => ({ d1: d.map((v) => v - spread), d2: d.map((v) => v + spread) })

// 音はカメラマンの耳に直接届ける。遠い音ほど小さくする
const hear = (name, volume, rate, p) => {
	const near = p && show && show.camPos ? clamp(1.25 - len(sub(p, show.camPos)) / 90, 0.25, 1) : 1
	safe(() => api.playSound(show.by, name, clamp(volume * near, 0, 1), clamp(rate, 0.5, 4)))
}
const loopSound = (name, volume, rate) => {
	const p = world(show.camPos)
	return track(safe(() => api.attemptCreateAudioEntity(p[0], p[1], p[2], name, volume, { refDistance: 200, maxHearDist: 400, rate })))
}
const shake = (power, ms) => safe(() => api.shakePlayerCamera(show.by, clamp(power * CFG.camera.blastShake, 0, 1), ms))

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
// 建物の爆発。火の玉、炎の柱、黒煙、がれき、火の粉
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
const tickFires = (t) => {
	for (const f of show.fires) {
		if (t < f.next) {
			continue
		}
		f.next = t + 0.14
		const b = { a: add(f.p, [-f.size, -0.3, -0.4 * f.size]), b: add(f.p, [f.size, 0.5, 0.4 * f.size]) }
		particles(Object.assign({ d1: [-0.2, 0.7, -0.2], d2: [0.2, 1.4, 0.2], life: [0.35, 0.8], power: [2, 4.5], size: [0.5 * f.size, 1.15 * f.size], n: 8, c: C.fire }, b))
		particles(Object.assign({ tex: "pixel_puff_6", d1: [-0.35, 0.9, -0.2], d2: [0.15, 1.5, 0.2], life: [1.8, 3.4], power: [3, 6], size: [1.1 * f.size, 2.6 * f.size], n: 4, c: C.black }, b))
	}
}

// ============================================================================
// 4. セットの設計図
// ============================================================================
const BOX_A = { x: [-78, -23], z: [-36, 54], top: 24 } // 戦場と要塞
const BOX_B = { x: [18, 74], z: [-38, 50], top: 26 } // 町
const VIEW_A = [-34, 24, 4] // 地形が届くまで、カメラマンの体を浮かせておく場所

// 砲弾の穴 [x, z, 半径, 深さ]
const CRATERS = [
	[-59, -8, 3.2, 2], [-41, -13, 2.6, 1], [-61.5, 6, 2.6, 2], [-56.5, 17, 3.4, 2], [-43.5, 18, 2.8, 2],
	[-60, -22, 2.6, 1], [-38, 4, 2.6, 2], [-50, 26, 2.4, 1], [-64, 22, 2.8, 2], [-37, 25, 2.4, 1], [-46, -27, 2.4, 1],
]
const groundTop = (x, z) => {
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
// 足をつく高さ。穴のふちで急に落ちないよう、まわりとならす
const footY = (x, z) => {
	let sum = 0
	for (const o of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) {
		sum += groundTop(Math.floor(x + o[0]), Math.floor(z + o[1]))
	}
	return 1 + sum / 5
}

// 建物の範囲。壊す・崩す・直すのに使う
const HOUSES = {
	flats: { x: [27, 38], z: [-9, 3], h: 13, out: [1, 0, 0] },
	shop: { x: [27, 38], z: [9, 20], h: 9, out: [1, 0, 0] },
	hotel: { x: [52, 63], z: [1, 13], h: 14, out: [-1, 0, 0] },
	hall: { x: [37, 53], z: [30, 41], h: 13, out: [0, 0, -1] },
}
// 直すときに調べる範囲。飛び散ったがれきも入るよう、建物より少し広い
const ZONES = Object.keys(HOUSES).map((k) => {
	const h = HOUSES[k]
	return { x: [h.x[0] - 5, h.x[1] + 5], y: [1, h.h + 7], z: [h.z[0] - 5, h.z[1] + 5] }
}).concat([{ x: [CFG.cannon.hit[0] - 6, CFG.cannon.hit[0] + 6].map(Math.floor), y: [1, 15], z: [32, 43] }])

let plan = null // { jobs, map }。使うときに1回だけ作る
const cellKey = (x, y, z) => (x + 512) * 1048576 + (y + 64) * 2048 + (z + 512)
const keyCell = (k) => [Math.floor(k / 1048576) - 512, (Math.floor(k / 2048) % 512) - 64, (k % 2048) - 512]

const makePlan = () => {
	const jobs = []
	const map = new Map()
	const inZone = (x, y, z) => ZONES.some((q) => x >= q.x[0] && x <= q.x[1] && y >= q.y[0] && y <= q.y[1] && z >= q.z[0] && z <= q.z[1])
	const fill = (x1, y1, z1, x2, y2, z2, block) => {
		const a = [Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)]
		const b = [Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2)]
		jobs.push({ a, b, block })
		if (b[1] < 1 || a[1] > 20 && block === "Air") {
			return
		}
		if (!ZONES.some((q) => b[0] >= q.x[0] && a[0] <= q.x[1] && b[2] >= q.z[0] && a[2] <= q.z[1])) {
			return
		}
		for (let x = a[0]; x <= b[0]; x++) {
			for (let z = a[2]; z <= b[2]; z++) {
				for (let y = Math.max(1, a[1]); y <= b[1]; y++) {
					if (inZone(x, y, z)) {
						if (block === "Air") {
							map.delete(cellKey(x, y, z))
						} else {
							map.set(cellKey(x, y, z), block)
						}
					}
				}
			}
		}
	}
	const dot = (x, y, z, block) => fill(x, y, z, x, y, z, block)

	// --- 空き地にならす。先に上を空にしてから土台を敷く ---
	for (const s of [BOX_A, BOX_B]) {
		for (let y = 1; y <= s.top; y += 7) {
			jobs.push({ a: [s.x[0], y, s.z[0]], b: [s.x[1], Math.min(s.top, y + 6), s.z[1]], block: "Air" })
		}
	}

	// ===== セットA：泥の戦場 =====
	fill(BOX_A.x[0], -4, BOX_A.z[0], BOX_A.x[1], 0, BOX_A.z[1], "Messy Dirt")
	for (let i = 0; i < 330; i++) {
		const x = Math.floor(lerp(BOX_A.x[0], BOX_A.x[1] - 3, hash(i, 1))), z = Math.floor(lerp(BOX_A.z[0], 33, hash(i, 2)))
		const block = hash(i, 3) < 0.45 ? "Dirt" : hash(i, 3) < 0.75 ? "Rocky Dirt" : hash(i, 3) < 0.9 ? "Gravel" : "Brown Concrete"
		fill(x, 0, z, x + Math.floor(hash(i, 4) * 4), 0, z + Math.floor(hash(i, 5) * 4), block)
	}
	for (const c of CRATERS) {
		for (let z = Math.floor(c[1] - c[2] - 1); z <= c[1] + c[2] + 1; z++) {
			for (let x = Math.floor(c[0] - c[2] - 1); x <= c[0] + c[2] + 1; x++) {
				const top = groundTop(x, z)
				if (top < 0) {
					fill(x, top + 1, z, x, 0, z, "Air")
					dot(x, top, z, hash(x, z) < 0.6 ? "Rocky Dirt" : "Gravel")
				}
			}
		}
	}
	// 戦場を囲む丘。セットの端を隠す
	const hill = (x1, z1, x2, z2, height) => {
		for (let x = x1; x <= x2; x += 3) {
			for (let z = z1; z <= z2; z += 3) {
				const h = Math.round(height(x + 1, z + 1) + hash(x, z, 9) * 2)
				if (h > 0) {
					fill(x, 1, z, Math.min(x + 2, x2), h, Math.min(z + 2, z2), hash(x, z, 5) < 0.6 ? "Messy Dirt" : "Rocky Dirt")
				}
			}
		}
	}
	hill(-78, -36, -67, 32, (x) => (-66 - x) * 0.75)
	hill(-33, -36, -23, 32, (x) => (x + 34) * 0.5)
	hill(-66, -36, -34, -31, (x, z) => (-30 - z) * 0.9)
	// 焼けた木
	for (const tr of [[-63, -14, 6], [-65, 2, 7], [-62, 14, 5], [-65, -25, 6], [-36, 12, 5], [-58, 28, 4], [-39, -6, 5], [-55, -29, 6]]) {
		fill(tr[0], 1, tr[1], tr[0], tr[2], tr[1], "Barkless Cedar Log")
		fill(tr[0], tr[2] - 1, tr[1] - 2, tr[0], tr[2] - 1, tr[1] - 1, "Barkless Cedar Log")
		fill(tr[0] + 1, tr[2] - 2, tr[1], tr[0] + 2, tr[2] - 2, tr[1], "Barkless Cedar Log")
		dot(tr[0], tr[2], tr[1] - 2, "Barkless Cedar Log")
	}
	// くずれた壁と、戦車を止める障害物
	for (const w of [[-64, 10, 1, 4], [-62, -3, 1, 3], [-40, 20, 3, 1], [-58, 23, 4, 1], [-37, -18, 1, 4]]) {
		for (let i = 0; i < Math.max(w[2], w[3]); i++) {
			const x = w[0] + (w[2] > 1 ? i : 0), z = w[1] + (w[3] > 1 ? i : 0)
			fill(x, 1, z, x, 1 + Math.floor(hash(x, z, 3) * 3), z, hash(x, z, 4) < 0.5 ? "Cracked Stone Bricks" : "Mossy Stone Bricks")
		}
	}
	for (const s of [[-57, 13], [-47.5, 22], [-42, 24], [-53, 22], [-60, 19], [-45, 13]]) {
		const x = Math.floor(s[0]), z = s[1]
		fill(x - 1, 1, z, x + 1, 1, z, "Gray Concrete")
		fill(x, 1, z - 1, x, 2, z + 1, "Gray Concrete")
		dot(x, 3, z, "Gray Concrete")
	}
	// 要塞の手前の土のう
	for (let x = -68; x <= -33; x++) {
		if (Math.abs(x + 50) > 4 && hash(x, 7) < 0.8) {
			fill(x, 1, 30, x, hash(x, 8) < 0.5 ? 2 : 1, 30, hash(x, 6) < 0.5 ? "Sandstone" : "Smooth Sandstone")
		}
	}

	// --- 要塞 ---
	fill(-74, 1, 36, -27, 9, 38, "Stone Bricks")
	fill(-74, 1, 36, -27, 2, 36, "Andesite Bricks")
	fill(-74, 8, 36, -27, 8, 36, "Smooth Stone")
	for (let i = 0; i < 90; i++) {
		const x = Math.floor(lerp(-74, -28, hash(i, 21))), y = 1 + Math.floor(hash(i, 22) * 8)
		fill(x, y, 36, x + Math.floor(hash(i, 23) * 2), y, 36, hash(i, 24) < 0.6 ? "Cracked Stone Bricks" : "Mossy Stone Bricks")
	}
	for (let x = -74; x <= -27; x += 5) { // 壁の柱と、銃眼
		fill(x, 1, 35, x, 8, 35, "Andesite Bricks")
		fill(x + 2, 5, 36, x + 3, 5, 36, "Air")
		fill(x + 2, 5, 37, x + 3, 5, 37, "Black Concrete")
	}
	for (let x = -74; x <= -27; x++) { // 胸壁と土のう
		dot(x, 10, 36, x % 4 === 0 || x % 4 === -1 ? "Stone Bricks" : hash(x, 31) < 0.5 ? "Sandstone" : "Smooth Sandstone")
		if (x % 8 === 0 || x % 8 === -1) {
			dot(x, 11, 36, "Stone Bricks")
		}
	}
	for (const x of [-72, -36]) { // 塔
		fill(x, 1, 33, x + 8, 14, 41, "Andesite Bricks")
		fill(x + 1, 10, 34, x + 7, 13, 40, "Air")
		fill(x, 3, 33, x + 8, 3, 33, "Smooth Stone")
		fill(x, 9, 33, x + 8, 9, 33, "Smooth Stone")
		fill(x + 3, 11, 33, x + 5, 12, 33, "Air")
		fill(x - 1, 14, 32, x + 9, 14, 42, "Smooth Stone")
		for (let i = -1; i <= 9; i += 2) {
			dot(x + i, 15, 32, "Stone Bricks")
			dot(x + i, 15, 42, "Stone Bricks")
		}
	}
	fill(-54, 1, 35, -46, 11, 38, "Andesite Bricks") // 門
	fill(-52, 1, 35, -48, 6, 35, "Air")
	fill(-52, 1, 36, -48, 6, 36, "Black Concrete")
	for (const x of [-52, -50, -48]) {
		fill(x, 1, 36, x, 6, 36, "Block of Iron")
	}
	fill(-54, 9, 34, -46, 9, 34, "Smooth Stone")
	fill(-54, 12, 35, -46, 12, 35, "Stone Bricks")
	fill(-53, 11, 36, -47, 11, 38, "Smooth Stone")
	fill(-51, 12, 35, -49, 12, 35, "Smooth Sandstone")
	fill(-61, 1, 44, -39, 15, 52, "Stone Bricks") // 奥の本丸
	fill(-61, 12, 44, -39, 12, 44, "Smooth Stone")
	for (let x = -59; x <= -41; x += 3) {
		fill(x, 13, 44, x, 14, 44, "Black Concrete")
		dot(x, 16, 44, "Stone Bricks")
	}
	fill(-50, 16, 47, -50, 22, 47, "Gray Concrete")
	fill(-49, 20, 47, -46, 22, 47, "Blue Wool")

	// ===== セットB：町 =====
	fill(BOX_B.x[0], -4, BOX_B.z[0], BOX_B.x[1], -1, BOX_B.z[1], "Dirt")
	fill(BOX_B.x[0], 0, BOX_B.z[0], BOX_B.x[1], 0, BOX_B.z[1], "Green Concrete")
	fill(38, 0, BOX_B.z[0], 52, 0, 29, "Light Gray Concrete") // 歩道
	fill(41, 0, BOX_B.z[0], 49, 0, 26, "Gray Concrete") // 車道
	fill(BOX_B.x[0], 0, 23, BOX_B.x[1], 0, 29, "Light Gray Concrete")
	fill(BOX_B.x[0], 0, 24, BOX_B.x[1], 0, 28, "Gray Concrete")
	for (let z = BOX_B.z[0] + 1; z < 20; z += 5) {
		fill(45, 0, z, 45, 0, z + 2, "White Concrete")
	}
	for (let x = 41; x <= 49; x += 2) {
		fill(x, 0, 20, x, 0, 22, "White Concrete")
	}
	const wallsOf = (x1, y1, z1, x2, y2, z2, block) => {
		fill(x1, y1, z1, x2, y2, z1, block)
		fill(x1, y1, z2, x2, y2, z2, block)
		fill(x1, y1, z1, x1, y2, z2, block)
		fill(x2, y1, z1, x2, y2, z2, block)
	}
	// 階ごとに床と窓がある建物。壊れたときに中の部屋が見える
	const house = (h, o) => {
		const x1 = h.x[0], x2 = h.x[1], z1 = h.z[0], z2 = h.z[1]
		wallsOf(x1, 1, z1, x2, h.h, z2, o.wall)
		for (let y = 0; y < h.h - 1; y += 4) {
			fill(x1 + 1, y === 0 ? 0 : y, z1 + 1, x2 - 1, y === 0 ? 0 : y, z2 - 1, o.floor)
			if (y > 0) {
				wallsOf(x1, y, z1, x2, y, z2, o.trim)
			}
			for (let x = x1 + 2; x + 1 < x2; x += 3) {
				fill(x, y + 2, z1, x + 1, y + 3, z1, o.glass)
				fill(x, y + 2, z2, x + 1, y + 3, z2, o.glass)
			}
			for (let z = z1 + 2; z + 1 < z2; z += 3) {
				fill(x1, y + 2, z, x1, y + 3, z + 1, o.glass)
				fill(x2, y + 2, z, x2, y + 3, z + 1, o.glass)
			}
			// 家具と間仕切り
			fill(x1 + 4, y + 1, z1 + 1, x1 + 4, y + 3, z1 + 4, o.inner)
			fill(x2 - 3, y + 1, z2 - 4, x2 - 3, y + 1, z2 - 2, o.furniture)
			fill(x1 + 2, y + 1, z2 - 3, x1 + 2, y + 2, z2 - 3, o.furniture)
		}
		for (const c of [[x1, z1], [x1, z2], [x2, z1], [x2, z2]]) {
			fill(c[0], 1, c[1], c[0], h.h, c[1], o.trim)
		}
		fill(x1, h.h, z1, x2, h.h, z2, o.roof)
	}
	const flatRoof = (h, block) => {
		wallsOf(h.x[0], h.h + 1, h.z[0], h.x[1], h.h + 1, h.z[1], block)
		fill(h.x[0] + 3, h.h + 1, h.z[0] + 3, h.x[0] + 5, h.h + 2, h.z[0] + 5, "Light Gray Concrete")
	}
	const H = HOUSES
	house(H.flats, { wall: "Bricks", trim: "White Concrete", floor: "Pine Wood Planks", glass: "Light Blue Glass", inner: "White Baked Clay", furniture: "Cedar Wood Planks", roof: "Gray Concrete" })
	flatRoof(H.flats, "White Concrete")
	for (let y = 4; y < 12; y += 4) { // 通り側のバルコニー
		fill(39, y, -6, 39, y, -1, "White Concrete")
		fill(39, y + 1, -6, 39, y + 1, -1, "Black Concrete Slab")
	}
	fill(38, 1, -4, 38, 2, -3, "Cedar Wood Planks")
	house(H.shop, { wall: "Yellow Baked Clay", trim: "Pine Wood Planks", floor: "Maple Wood Planks", glass: "Glass", inner: "White Baked Clay", furniture: "Pine Wood Planks", roof: "Pine Wood Planks" })
	fill(38, 1, 11, 38, 3, 18, "Glass")
	fill(38, 1, 14, 38, 2, 15, "Pine Wood Planks")
	fill(39, 4, 10, 40, 4, 19, "Red Wool") // 日よけ
	for (let z = 11; z <= 19; z += 2) {
		fill(39, 4, z, 40, 4, z, "White Wool")
	}
	for (let i = 0; i < 6; i++) { // 三角屋根
		fill(26 + i, 10 + i, 8, 26 + i, 10 + i, 21, "Dark Red Brick")
		fill(39 - i, 10 + i, 8, 39 - i, 10 + i, 21, "Dark Red Brick")
		if (i > 0) {
			fill(27 + i, 9 + i, 9, 38 - i, 9 + i, 9, "Yellow Baked Clay")
			fill(27 + i, 9 + i, 20, 38 - i, 9 + i, 20, "Yellow Baked Clay")
		}
	}
	fill(32, 16, 8, 33, 16, 21, "Dark Red Brick")
	house(H.hotel, { wall: "White Baked Clay", trim: "Sandstone Bricks", floor: "Maple Wood Planks", glass: "Cyan Glass", inner: "Light Gray Baked Clay", furniture: "Red Wool", roof: "Light Gray Concrete" })
	flatRoof(H.hotel, "Sandstone Bricks")
	fill(52, 1, 6, 52, 2, 7, "Jungle Wood Planks")
	fill(50, 4, 4, 51, 4, 9, "Sandstone Bricks")
	fill(51, 5, 4, 51, 11, 4, "Blue Wool") // 縦の看板
	house(H.hall, { wall: "Sandstone Bricks", trim: "Smooth Sandstone", floor: "Smooth Stone", glass: "Light Gray Glass", inner: "White Baked Clay", furniture: "Cedar Wood Planks", roof: "Smooth Sandstone" })
	for (let x = 38; x <= 52; x += 2) { // 正面の柱
		if (Math.abs(x - 45) > 1) {
			fill(x, 1, 28, x, 8, 28, "White Concrete")
		}
	}
	fill(37, 9, 28, 53, 9, 29, "Smooth Sandstone")
	fill(43, 1, 30, 47, 4, 30, "Cedar Wood Planks")
	fill(42, 14, 30, 48, 17, 36, "Sandstone Bricks") // 時計塔
	fill(43, 14, 31, 47, 17, 35, "Air")
	fill(41, 18, 29, 49, 18, 37, "Dark Red Brick")
	fill(43, 19, 31, 47, 19, 35, "Dark Red Brick")
	fill(44, 15, 30, 46, 17, 30, "White Concrete")
	dot(45, 16, 30, "Black Concrete")
	dot(45, 17, 30, "Black Concrete")

	// 壊れない背景の家
	const back = (x1, z1, x2, z2, h, wall, roof) => {
		wallsOf(x1, 1, z1, x2, h, z2, wall)
		fill(x1, h, z1, x2, h, z2, roof)
		wallsOf(x1, h + 1, z1, x2, h + 1, z2, roof)
		for (let y = 2; y + 1 < h; y += 4) {
			for (let z = z1 + 2; z + 1 < z2; z += 3) {
				fill(x1, y, z, x1, y + 1, z + 1, "Light Blue Glass")
				fill(x2, y, z, x2, y + 1, z + 1, "Light Blue Glass")
			}
			for (let x = x1 + 2; x + 1 < x2; x += 3) {
				fill(x, y, z1, x + 1, y + 1, z1, "Light Blue Glass")
				fill(x, y, z2, x + 1, y + 1, z2, "Light Blue Glass")
			}
		}
	}
	back(52, -15, 62, -4, 9, "Orange Baked Clay", "Gray Concrete")
	back(27, -26, 38, -14, 10, "Light Gray Baked Clay", "Gray Concrete")
	back(52, -33, 63, -20, 12, "Brown Baked Clay", "Light Gray Concrete")
	back(20, 31, 33, 43, 11, "Red Baked Clay", "Gray Concrete")
	back(57, 31, 71, 44, 10, "Cyan Baked Clay", "Light Gray Concrete")
	back(27, -37, 38, -30, 8, "White Baked Clay", "Dark Red Brick")
	// 街灯と街路樹
	for (const z of [-27, 9, 21]) {
		for (const s of [40, 50]) {
			fill(s, 1, z, s, 5, z, "Gray Concrete")
			dot(s === 40 ? 41 : 49, 5, z, "Gray Concrete")
			dot(s === 40 ? 41 : 49, 4, z, "Dim Lamp On")
		}
	}
	for (const tr of [[51, 17], [36, 26], [54, 26]]) {
		fill(tr[0], 1, tr[1], tr[0], 4, tr[1], "Maple Log")
		fill(tr[0] - 1, 4, tr[1] - 1, tr[0] + 1, 5, tr[1] + 1, "Maple Leaves")
		dot(tr[0], 6, tr[1], "Maple Leaves")
	}
	// 止まっている車
	for (const car of [[42, 14, "Red Concrete"], [49, 9, "White Concrete"], [49, -34, "Blue Concrete"]]) {
		fill(car[0] - 1, 1, car[1], car[0], 1, car[1] + 3, car[2])
		fill(car[0] - 1, 2, car[1] + 1, car[0], 2, car[1] + 2, "Light Blue Glass")
	}
	hill(18, -38, 25, 50, (x) => 3 + (26 - x) * 0.5)
	hill(66, -38, 74, 50, (x) => 3 + (x - 65) * 0.5)
	hill(26, 45, 65, 50, (x, z) => 2 + (z - 44) * 0.8)
	return { jobs, map }
}
const getPlan = () => {
	if (!plan) {
		plan = makePlan()
	}
	return plan
}

// ============================================================================
// 5. 壊す・崩す・直す
// ============================================================================
const damage = new Map() // 設計図と変わっている場所 → いまのブロック
const blockQueue = [] // これから置くブロック [x, y, z, 名前]
let sweeping = null // 控えが残っていないときに、範囲を全部調べて直す

const planned = (k) => getPlan().map.get(k) || "Air"
const current = (k) => { const d = damage.get(k); return d === undefined ? planned(k) : d }
const setCell = (x, y, z, block) => {
	const k = cellKey(x, y, z)
	if (current(k) === block) {
		return
	}
	if (planned(k) === block) {
		damage.delete(k)
	} else {
		damage.set(k, block)
	}
	blockQueue.push([x, y, z, block])
}
const markDirty = (dirty) => {
	if (setInfo && setInfo.dirty !== dirty) {
		setInfo.dirty = dirty
		safe(() => api.setLobbyDbValue(DB_SET, JSON.stringify(setInfo)))
	}
}
const inAnyZone = (x, y, z) => ZONES.some((q) => x >= q.x[0] && x <= q.x[1] && y >= q.y[0] && y <= q.y[1] && z >= q.z[0] && z <= q.z[1])
// 球の形にえぐる。ふちは不規則に残し、吹き飛んだブロックの種類を返す
const carve = (p, r) => {
	markDirty(true)
	const cells = []
	for (let x = Math.floor(p[0] - r); x <= p[0] + r; x++) {
		for (let y = Math.max(1, Math.floor(p[1] - r)); y <= p[1] + r; y++) {
			for (let z = Math.floor(p[2] - r); z <= p[2] + r; z++) {
				const d = len([x + 0.5 - p[0], (y + 0.5 - p[1]) * 0.9, z + 0.5 - p[2]])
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
	cells.forEach((c) => setCell(c[1], c[2], c[3], "Air"))
	return cells.map((c) => c[4])
}
// 支えを失ったブロックを1段落とす。くり返すと、上の階が下へ崩れていく
const slump = (h, p, reach) => {
	// ひさしや看板も落ちるよう、建物より1つ外側まで見る
	for (let x = h.x[0] - 1; x <= h.x[1] + 1; x++) {
		for (let z = h.z[0] - 1; z <= h.z[1] + 1; z++) {
			if (Math.abs(x - p[0]) > reach || Math.abs(z - p[2]) > reach) {
				continue
			}
			for (let y = 1; y < h.h + 6; y++) {
				const k = cellKey(x, y, z)
				if (current(k) !== "Air") {
					continue
				}
				const above = current(cellKey(x, y + 1, z))
				if (above !== "Air") {
					const gone = Math.random() < 0.16
					setCell(x, y, z, gone ? "Air" : Math.random() < 0.12 ? "Messy Stone" : above)
					setCell(x, y + 1, z, "Air")
				}
			}
		}
	}
}
const tickBlocks = () => {
	let left = CFG.blocksPerTick
	let i = 0
	while (i < blockQueue.length && left > 0 && !(i % 32 === 31 && api.isNearInterrupt())) {
		const b = blockQueue[i]
		const p = world(b)
		safe(() => api.setBlock(p[0], p[1], p[2], b[3]))
		i++
		left--
	}
	if (i > 0) {
		blockQueue.splice(0, i)
	}
	if (sweeping) {
		tickSweep(left)
	}
}
// 覚えている壊れた場所をすべて設計図どおりに戻す
const repairSet = () => {
	blockQueue.length = 0
	const back = []
	for (const k of damage.keys()) {
		const c = keyCell(k)
		back.push([c[0], c[1], c[2], planned(k)])
	}
	damage.clear()
	back.sort((a, b) => a[1] - b[1])
	back.forEach((b) => blockQueue.push(b))
	sweeping = { zone: 0, n: 0, wait: 0, by: null }
}
// 保存し直しなどで控えが消えていても直せるよう、範囲を1つずつ設計図と見比べる
const tickSweep = (budget) => {
	if (blockQueue.length > 0) {
		return
	}
	const map = getPlan().map
	for (let i = 0; i < 900; i++) {
		if (sweeping.zone >= ZONES.length) {
			const by = sweeping.by
			sweeping = null
			markDirty(false)
			if (by) {
				say(by, "セットを元どおりに直しました", "#8fd18a")
			}
			return
		}
		if (i % 32 === 31 && api.isNearInterrupt() || budget <= 0) {
			return
		}
		const q = ZONES[sweeping.zone]
		const w = q.x[1] - q.x[0] + 1, d = q.z[1] - q.z[0] + 1, h = q.y[1] - q.y[0] + 1
		const n = sweeping.n
		const x = q.x[0] + (n % w), z = q.z[0] + (Math.floor(n / w) % d), y = q.y[0] + Math.floor(n / (w * d))
		const p = world([x, y, z])
		if (n === 0 && !api.isBlockInLoadedChunk(p[0], p[1], p[2])) {
			api.getBlock(p[0], p[1], p[2])
			sweeping.wait++
			if (sweeping.wait < 200) {
				return
			}
		}
		const want = map.get(cellKey(x, y, z)) || "Air"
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
const startBuild = (id, fresh) => {
	if (fresh || !setInfo) {
		const p = api.getPosition(id)
		setInfo = { o: [Math.floor(p[0]), Math.floor(p[1]) - 1, Math.floor(p[2])], built: false, dirty: false }
	}
	setInfo.built = false
	setInfo.dirty = false
	safe(() => api.setLobbyDbValue(DB_SET, JSON.stringify(setInfo)))
	damage.clear()
	blockQueue.length = 0
	sweeping = null
	backupPlayer(id)
	api.setClientOptions(id, { invincible: true, gravityMultiplier: 0, minChunkAddDist: [4, 3] })
	builder = { by: id, next: 0, pieces: [], rects: CFG.rectsPerTick, max: 343, wait: 0, said: 0, fails: 0 }
	say(id, "撮影セットを建てています。完成までそのままお待ちください", "#ffd27a")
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
	const jobs = getPlan().jobs
	for (let n = 0; n < builder.rects && builder.next < jobs.length; n++) {
		if (n > 0 && api.isNearInterrupt()) {
			break
		}
		const job = jobs[builder.next]
		if (builder.pieces.length === 0) {
			builder.pieces = splitRect(world(job.a), world(job.b), builder.max)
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
	if (percent >= builder.said + 25 && percent < 100) {
		builder.said = percent
		say(builder.by, "建築中 " + percent + "%")
	}
	if (builder.next >= jobs.length) {
		setInfo.built = true
		safe(() => api.setLobbyDbValue(DB_SET, JSON.stringify(setInfo)))
		stopBuild("撮影セットが完成しました。!play で横画面用、!play short で縦画面用を撮影できます")
	}
}
// 遠くてまだ読み込まれていない所は、建てる人をその上空へ運んで待つ
const waitForChunk = (r) => {
	builder.wait++
	api.getBlock(r.a[0], r.a[1], r.a[2])
	if (builder.wait % 10 === 1) {
		api.setPosition(builder.by, (r.a[0] + r.b[0]) / 2, setInfo.o[1] + 30, (r.a[2] + r.b[2]) / 2)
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
	"invincible", "gravityMultiplier", "speedMultiplier", "minChunkAddDist", "cameraTint", "fogBlockDistanceOverride", "fogColourOverride",
	"fogOnSkybox",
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
// 体はカメラの近くの上空に、見えない状態で浮かせておく。ゲームは体の近くしか画面に送らないため
const parkBody = (id, spot) => {
	const p = world(spot)
	api.setPosition(id, p[0], p[1], p[2])
	api.setVelocity(id, 0, 0, 0)
}

// ============================================================================
// 8. カメラ。1カットぶんの動きを先に計算し、ゲームのカメラ機能に渡して画面側でなめらかに再生する
// ============================================================================
const KEYS = 62 // ゲームが受け付ける点は64個まで
const wave = (t, seed) => Math.sin(t * 5.3 + seed) * 0.5 + Math.sin(t * 9.1 + seed * 2.3) * 0.3 + Math.sin(t * 15.7 + seed * 4.1) * 0.2
const cameraAt = (cut, vertical, time) => {
	const shot = CFG.shots[cut.name]
	const keys = vertical ? shot.short : shot.wide
	const t = clamp(time, 0, cut.sec)
	let pos = curve(keys, t, (k) => k.pos)
	let look = curve(keys, t, (k) => k.look)
	const fov = curve(keys, t, (k) => [k.fov])[0]
	let dir = norm(sub(look, pos))
	if (shot.follow && cut.lead) {
		dir = norm(mix(dir, norm(sub(cut.lead(t), pos)), smooth((t - shot.follow[0]) / (shot.follow[1] - shot.follow[0]))))
	}
	// 手持ちカメラのかすかな揺れと、爆発の衝撃
	let move = 0.035 * CFG.camera.handheld * (cut.handheld || 1), turn = 0.0085 * CFG.camera.handheld * (cut.handheld || 1)
	let kick = 0
	for (const s of cut.shakes()) {
		const k = (time - s.t) / s.sec
		if (k >= 0 && k < 1) {
			kick += s.power * (1 - k) * (1 - k)
		}
	}
	kick *= CFG.camera.blastShake
	const j = (seed) => Math.sin(time * 71 + seed * 5.1) * 0.6 + Math.sin(time * 47 + seed * 9.7) * 0.4
	pos = add(pos, [wave(t, 1) * move + j(1) * kick * 0.16, wave(t, 2) * move + j(2) * kick * 0.2, wave(t, 3) * move + j(3) * kick * 0.16])
	dir = norm(add(dir, [wave(t, 4) * turn + j(4) * kick * 0.045, wave(t, 5) * turn + j(5) * kick * 0.055, wave(t, 6) * turn + j(6) * kick * 0.045]))
	return { pos, dir, fov }
}
const round3 = (v) => v.map((n) => Math.round(n * 1000) / 1000)
// カメラの動かし方は2つ。!camera で切り替える
//   step … 1tick ごとに次の1コマを渡す。コマの間は画面側がなめらかにつなぐ（標準）
//   path … カット全体の通り道を先に渡し、画面側だけで再生する。通り道は、カットが始まる前に数点ずつ計算しておく
let stepOnly = true
const bakeSome = (baked, i, count) => {
	const cut = CUTS[i]
	const keys = baked[i] = baked[i] || []
	for (let n = 0; n < count && keys.length < KEYS; n++) {
		if (n > 0 && api.isNearInterrupt()) {
			break
		}
		const t = (keys.length / (KEYS - 1)) * cut.sec
		const c = cameraAt(cut, show.vertical, t - CFG.camera.delaySec)
		keys.push({ timeMs: Math.round(t * 1000), position: round3(world(c.pos)), lookDirection: round3(c.dir), fov: Math.round(c.fov * 100) / 100 })
	}
	return keys.length >= KEYS
}
const frameStyle = () => ({ letterbox: !show.vertical && CFG.camera.letterbox, hideHud: true })
const startCamera = (i) => {
	show.step = stepOnly || show.trouble !== ""
	if (show.step) {
		return
	}
	try {
		if (!bakeSome(show.baked, i, 8)) {
			throw new Error("通り道の計算が間に合いませんでした")
		}
		api.setClientOption(show.by, "gameCamera", Object.assign({ mode: "path", keyframes: show.baked[i] }, frameStyle()))
		const now = api.getClientOption(show.by, "gameCamera")
		if (now && now.mode !== "path") {
			throw new Error("通り道が受け付けられませんでした")
		}
	} catch (error) {
		show.step = true
		show.trouble = String(error)
		safeLog(show.trouble)
	}
}
// 毎tick 呼ぶ。撮影者の体もカメラと一緒に動かすので、gameCamera が効かない場合でも視点は通り道をたどる
const EYE = 1.6
const moveCamera = (cut, t) => {
	const c = cameraAt(cut, show.vertical, t), next = cameraAt(cut, show.vertical, t + TICK)
	show.camPos = c.pos
	if (show.step) {
		safe(() => api.setClientOption(show.by, "gameCamera", Object.assign({
			mode: "fixed", position: round3(world(c.pos)), lookDirection: round3(c.dir), fov: Math.round(c.fov * 100) / 100,
			blendInMs: t < TICK ? 0 : 100, blendEasing: "linear",
		}, frameStyle())))
	}
	const feet = (p) => world([p[0], Math.max(footY(p[0], p[2]), p[1] - EYE), p[2]])
	const a = feet(c.pos), b = feet(next.pos)
	safe(() => {
		api.setPosition(show.by, a[0], a[1], a[2])
		api.setVelocity(show.by, (b[0] - a[0]) / TICK, (b[1] - a[1]) / TICK, (b[2] - a[2]) / TICK)
		api.setCameraDirection(show.by, c.dir)
	})
}

// ============================================================================
// 9. 兵士
// ============================================================================
const TEAMS = {
	attack: { helmet: [66, 72, 42], vest: [78, 80, 50], pack: [62, 62, 40], pants: [84, 82, 56], band: [190, 32, 28], body: "body_0_5", legs: "legs_0_0", tracer: "tracer" },
	defend: { helmet: [26, 34, 56], vest: [34, 42, 66], pack: [28, 34, 52], pants: [36, 42, 58], band: [44, 92, 200], body: "body_0_0", legs: "legs_0_1", tracer: "redTracer" },
}
const GUN_BLACK = [40, 42, 46], GUN_STEEL = [66, 70, 76]
// 銃。原点は右肩、+z が銃口の方向
const RIFLE = [
	{ size: [0.1, 0.17, 0.62], pos: [0, 0, 0.42], color: GUN_STEEL },
	{ size: [0.06, 0.07, 0.72], pos: [0, 0.03, 1.06], color: GUN_BLACK },
	{ size: [0.08, 0.34, 0.15], pos: [0, -0.22, 0.52], rot: [-0.3, 0, 0], color: GUN_BLACK },
	{ size: [0.09, 0.2, 0.32], pos: [0, -0.03, -0.03], color: GUN_BLACK },
]
const MUZZLE = [0, 0.03, 1.46]
const SHOULDER = [0.33, 1.53, 0.12]
const STEP_SEC = 0.44 // 左右の足を1回ずつ出す時間

const attach = (id, node, size, offset, color) =>
	safe(() => api.updateEntityNodeMeshAttachment(id, node, "Box", Object.assign({ width: size[0], height: size[1], depth: size[2] }, paint(color)), offset, [0, 0, 0]))
const createSoldier = (o) => {
	const team = TEAMS[o.team]
	const id = create("Person", {
		size: 1, pose: "zombie", // 両腕を前へ出す標準の姿勢。銃を構える腕に使う
		textures: { head: pick(["head_0", "head_1_0", "head_4_0"]), body: team.body, legs: team.legs, shoes: "shoes_0_0" },
	})
	if (id === null) {
		return null
	}
	safe(() => api.setTargetedPlayerSettingForEveryone(id, "lockHeadToBody", true, true))
	attach(id, "HeadMesh", [0.68, 0.32, 0.7], [0, 0.46, 0], team.helmet)
	attach(id, "TorsoNode", [0.58, 0.46, 0.4], [0, 0.36, 0], team.vest)
	attach(id, "ArmLeftMesh", [0.32, 0.17, 0.32], [0.06, -0.1, 0], team.band)
	attach(id, "ArmRightMesh", [0.32, 0.17, 0.32], [-0.06, -0.1, 0], team.band)
	attach(id, "LegLeftMesh", [0.3, 0.46, 0.31], [0, -0.24, 0], team.pants)
	attach(id, "LegRightMesh", [0.3, 0.46, 0.31], [0, -0.24, 0], team.pants)
	const s = Object.assign({
		id, team, pack: createBox([0.46, 0.52, 0.26], team.pack), gun: o.noGun ? [] : createModel(RIFLE, 1),
		p: [0, 1, 0], yaw: 0, lean: 0, roll: 0, aim: [0, 0, 1], recoil: 0, nextShot: rnd(0, 0.4), burst: 0, phase: Math.random() * STEP_SEC, mode: "stand",
	}, o)
	s.team = team
	return s
}
// 走る足の動き。画面側で再生されるので、とてもなめらか
const animateLegs = (s, on) => {
	const a = CFG.soldiers.legSwing
	if (a <= 0) {
		return
	}
	const leg = (k) => ({ timeline: [0, 0.25, 0.5, 0.75, 1].map((f) => ({ timeFraction: f, rotation: [Math.sin(f * Math.PI * 2) * a * k, 0, 0] })) })
	safe(() => (on
		? api.animateEntity(s.id, { animationDurationMs: STEP_SEC * 1000, loop: true, nodeAnimations: { LegLeftMesh: leg(1), LegRightMesh: leg(-1) } }, s.phase / STEP_SEC, 1)
		: api.animateEntity(s.id, null, 0, 1)))
}
const drawSoldier = (s) => {
	const m = eulerToMat(s.lean, s.yaw, s.roll)
	const body = { p: s.p, m }
	const w = world(s.p)
	api.setPosition(s.id, w[0], w[1], w[2])
	setRot(s.id, [s.lean, s.yaw, s.roll])
	place(s.pack, at(body, [0, 1.13, -0.33]), 0.52, matToEuler(m))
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
	const from = add(s.p, [0, 1.5, 0])
	s.aim = norm(mix(s.aim, norm(sub(target, from)), 0.5))
}
// 数発ずつ撃つ。撃った瞬間に銃と体が後ろへはね、光・曳光弾・薬きょう・音が出る
const shootSoldier = (s, t, target, volume) => {
	s.recoil = Math.max(0, s.recoil - TICK * 9)
	if (t < s.nextShot || !s.muzzle) {
		return
	}
	s.burst = s.burst > 0 ? s.burst - 1 : Math.floor(rnd(2, 5))
	s.nextShot = t + (s.burst > 0 ? 0.1 : rnd(0.25, 0.7))
	s.recoil = 1
	const mouth = add(s.muzzle, [0, 0, s.speed || 0], -CFG.camera.delaySec)
	muzzleFlash(mouth, s.aim, 1)
	tracer(add(mouth, s.aim, 0.4), add(target, [rnd(-1.6, 1.6), rnd(-0.8, 1.4), rnd(-1, 1)]), C[s.team.tracer], 95, 0.085)
	particles({ a: add(mouth, s.aim, -0.95), d1: [0.6, 0.8, -0.2], d2: [1, 1.3, 0.2], life: [0.4, 0.6], power: [2, 3.2], size: [0.05, 0.08], n: 1, c: C.brass, g: [0, -14, 0] })
	hear(pick(["rifle_shot_01", "rifle_shot_02", "semiAuto_shot_01", "semiAuto_shot_03"]), volume, rnd(0.88, 1.08), s.p)
}
// 前かがみで、一歩ごとに体がはね、左右へ揺れながら走る。足元から土煙が上がる
const runSoldier = (s, t, dz) => {
	const beat = ((t + s.phase) / STEP_SEC) * Math.PI * 2
	s.p[2] += dz
	s.speed = show.frames > 0 ? dz / (TICK * show.frames) : 0
	const x = s.lane + Math.sin(t * 1.3 + s.phase * 9) * 0.18
	s.yaw = Math.atan2((x - s.p[0]) / (TICK * 6), 1) * 0.8 + Math.sin(beat) * 0.05
	s.p[0] = x
	s.p[1] = footY(s.p[0], s.p[2]) + Math.abs(Math.sin(beat)) * 0.13
	s.lean = 0.26 + Math.sin(beat * 2) * 0.03 - s.recoil * 0.07
	s.roll = Math.sin(beat) * 0.055
	const side = Math.sin(beat) > 0 ? 1 : -1
	if (side !== s.side) {
		s.side = side
		particles({
			tex: "pixel_puff_6", a: add(s.p, [side * 0.13 - 0.1, 0.02, -0.25]), b: add(s.p, [side * 0.13 + 0.1, 0.12, 0]), d1: [-0.4, 0.3, -1], d2: [0.4, 0.9, -0.3],
			life: [0.35, 0.75], power: [0.8, 2], size: [0.28, 0.62], n: 5, c: C.dust,
		})
		particles({ a: add(s.p, [side * 0.13, 0.05, -0.1]), d1: [-0.5, 0.7, -1], d2: [0.5, 1.4, -0.2], life: [0.25, 0.5], power: [1.5, 3.2], size: [0.05, 0.12], n: 4, c: C.mud, g: [0, -14, 0] })
	}
}
// 爆風で宙に飛ばす。銃は手を離れて別に回る
const blowSoldier = (s, from) => {
	const away = norm([s.p[0] - from[0] + 1.3, 0, Math.min(-0.5, s.p[2] - from[2])]) // カメラのある側（+x）へ寄せて、画面の中で飛ばす
	s.mode = "fly"
	s.v = [away[0] * 4.2, rnd(9.4, 10.6), away[2] * 4.2]
	s.spin = [rnd(5.5, 7.5) * (away[2] > 0 ? 1 : -1), rnd(2, 4), rnd(-3, 3)]
	animateLegs(s, false)
	safe(() => api.updateMeshEntity(s.id, "Person", { size: 1, pose: "standing", hideDist: HIDE }))
	s.loose = { frame: { p: add(s.p, [0.3, 1.4, 0.3]), m: eulerToMat(0, 0, 0) }, v: [away[0] * 1.4, rnd(8, 10), away[2] * 1.6], r: [0, 0, 0], spin: [9, 4, 6] }
}
const flySoldier = (s) => {
	if (s.mode === "fly") {
		s.v[1] -= 19 * TICK
		s.p = add(s.p, s.v, TICK)
		s.lean += s.spin[0] * TICK
		s.yaw += s.spin[1] * TICK
		s.roll += s.spin[2] * TICK
		const ground = footY(s.p[0], s.p[2])
		if (s.v[1] < 0 && s.p[1] <= ground + 0.25) {
			// あおむけに倒れこむ。どちら向きの回転で落ちても、近いほうの寝た角度へ合わせる
			s.mode = "down"
			s.p[1] = ground + 0.2
			s.landLean = nearAngle(-Math.PI / 2, s.lean)
			s.landRoll = nearAngle(0, s.roll)
			s.slide = 0.35
			particles({ tex: "pixel_puff_6", a: add(s.p, [-0.8, 0, -0.8]), b: add(s.p, [0.8, 0.2, 0.8]), d1: [-1, 0.1, -1], d2: [1, 0.5, 1], life: [0.5, 1.1], power: [1.5, 3.5], size: [0.5, 1.1], n: 16, c: C.dust, slow: 0.2 })
			hear("stone2", 0.8, 0.7, s.p)
		}
	} else {
		s.lean = lerp(s.lean, s.landLean, 0.45)
		s.roll = lerp(s.roll, s.landRoll, 0.45)
		s.slide = Math.max(0, s.slide - TICK)
		s.p = add(s.p, [s.v[0], 0, s.v[2]], TICK * s.slide)
	}
	const g = s.loose
	if (g.frame.p[1] > footY(g.frame.p[0], g.frame.p[2]) + 0.1 || g.v[1] > 0) {
		g.v[1] -= 19 * TICK
		g.r = add(g.r, g.spin, TICK)
		g.frame = { p: add(g.frame.p, g.v, TICK), m: eulerToMat(g.r[0], g.r[1], g.r[2]) }
	}
}

// ============================================================================
// 10. 飛び散るブロック（放物線で飛び、地面で止まる）
// ============================================================================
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
	for (const d of show.debris) {
		if (d.rest) {
			continue
		}
		d.v[1] -= 20 * TICK
		d.p = add(d.p, d.v, TICK)
		d.r = add(d.r, d.spin, TICK)
		const floor = (d.p[0] < 0 ? footY(d.p[0], d.p[2]) : 1) + d.size / 2
		if (d.p[1] <= floor) {
			d.p[1] = floor
			if (d.v[1] < -7) {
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

// ============================================================================
// 11. 固定砲台・戦車・戦闘機・爆弾の形
// ============================================================================
const OLIVE = [98, 104, 64], OLIVE_DARK = [74, 80, 50], CAMO_BROWN = [104, 86, 58], TRACK_BLACK = [38, 37, 36], STEEL = [70, 74, 78]
const NAVY = [44, 52, 72]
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
	mg: { parts: MG_PARTS, pivot: [0, 1.15, 0], muzzle: [0, 0.03, 2], gap: 0.07, flash: 1.7 },
	at: { parts: AT_PARTS, pivot: [0, 1.05, 0], muzzle: [0, 0.04, 3.95], gap: 1.15, flash: 3.4 },
}
const createTurret = (kind, p, target) => ({ kind: TURRETS[kind], heavy: kind === "at", p, target, recoil: 0, next: rnd(0, 0.5), model: createModel(TURRETS[kind].parts, 1) })
// 首をわずかに振って目標を追いながら撃ち続ける
const tickTurret = (g, t, target) => {
	const goal = add(target, [Math.sin(t * 2.1 + g.p[0]) * 3.2, Math.sin(t * 3.3) * 0.6, Math.cos(t * 1.7 + g.p[0]) * 3])
	const base = { p: g.p, m: eulerToMat(0, yawTo(sub(goal, g.p)), 0) }
	const d = norm(sub(goal, at(base, g.kind.pivot)))
	g.recoil = Math.max(0, g.recoil - TICK * (g.heavy ? 2.4 : 12))
	const gun = { p: add(at(base, g.kind.pivot), d, -(g.heavy ? 0.7 : 0.12) * g.recoil), m: eulerToMat(pitchTo(d), yawTo(d), 0) }
	poseModel(g.model, { main: base, gun })
	if (t < g.next) {
		return
	}
	g.next = t + g.kind.gap
	g.recoil = 1
	const m = at(gun, g.kind.muzzle)
	muzzleFlash(m, d, g.kind.flash)
	tracer(m, add(goal, [rnd(-1.5, 1.5), 0, rnd(-1.5, 1.5)]), C.redTracer, g.heavy ? 130 : 105, g.heavy ? 0.2 : 0.11)
	if (g.heavy) {
		particles(Object.assign({ tex: "pixel_puff_6", a: m, life: [0.6, 1.3], power: [2, 6], size: [0.8, 1.7], n: 14, c: C.white, slow: 0.2 }, cone(d, 0.5)))
		hear("cannonFire2", 0.8, 0.8, g.p)
	} else {
		hear("submachine_shot_01", 0.5, 0.7, g.p)
	}
}

const TANK_SCALE = 1.12
const TANK_PARTS = [
	{ size: [0.8, 0.96, 6.1], pos: [1.44, 0.5, 0], color: TRACK_BLACK },
	{ size: [0.8, 0.96, 6.1], pos: [-1.44, 0.5, 0], color: TRACK_BLACK },
	{ size: [3.92, 0.88, 5.3], pos: [0, 0.97, -0.4], color: OLIVE }, // 車体の上半分と、履帯を覆うサイドスカート
	{ size: [2.3, 0.5, 2.2], pos: [0, 0.94, 2.5], rot: [0.42, 0, 0], color: OLIVE_DARK }, // 傾いた前面装甲
	{ size: [2.2, 0.3, 1.7], pos: [0, 1.46, -2.15], color: CAMO_BROWN }, // 後ろの機関室
	{ mount: "turret", size: [2.5, 0.74, 2.7], pos: [0, 0.4, -0.75], color: OLIVE },
	{ mount: "turret", size: [1.8, 0.68, 1.8], pos: [0, 0.38, 0.72], rot: [0, 45 * DEG, 0], color: CAMO_BROWN }, // くさび形の砲塔前面
	{ mount: "gun", size: [0.27, 0.27, 5.2], pos: [0, 0, 3.5], rot: [0, 0, 45 * DEG], color: OLIVE_DARK },
	{ mount: "turret", size: [0.17, 0.2, 1.7], pos: [-0.6, 1.06, 0.4], color: GUN_BLACK },
]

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

// ============================================================================
// 12. 4つのカット
// ============================================================================
const FORT_TARGET = [-50, 10.5, 36.5]
const each = (list, fn) => list.forEach((v, i) => v && fn(v, i))

// ----- カット1：突撃 -----
const LANES = [[-48.4, 0], [-50.4, -2.6], [-52.2, 1.8], [-54.4, -1.2], [-49.4, -5.6], [-53.2, -6], [-56.6, 1], [-51.2, 5], [-55.6, 5.4], [-47.6, -9]]
const defenderSpots = [[-60.5, 36.95], [-44.5, 36.95], [-57.5, 36.95], [-41.5, 36.95], [-63, 36.95], [-39, 36.95]]
const createFort = () => {
	const men = defenderSpots.slice(0, CFG.soldiers.defenders).map((d) => createSoldier({ team: "defend", spot: d, p: [d[0], 10, d[1]], yaw: Math.PI, aim: [0, -0.2, -1] }))
	return {
		men,
		gunner: createSoldier({ team: "defend", noGun: true, p: [-50, 12, 38], yaw: Math.PI }),
		mg: createTurret("mg", [-50, 12, 36.6], [-50, 1, 0]),
		at: createTurret("at", [-34.4 - 1.6, 15, 35], [-50, 1, 0]),
	}
}
// 守備兵は土のうから身を乗り出して撃ち、すぐに隠れる
const tickFort = (fort, t, target) => {
	each(fort.men, (s, i) => {
		const cycle = (t * 0.55 + i * 0.37) % 1
		const up = cycle < 0.72 ? smooth(cycle / 0.12) : 1 - smooth((cycle - 0.72) / 0.12)
		s.p = [s.spot[0] + Math.sin(t * 1.9 + i * 2) * 0.12, 9.3 + 0.7 * up, s.spot[1] - 0.12 * up]
		s.lean = 0.2 * up - s.recoil * 0.06
		const goal = add(target, [Math.sin(i * 3 + t) * 4, 1, Math.cos(i * 5 + t) * 4])
		aimAt(s, goal)
		s.yaw = yawTo(s.aim)
		if (up > 0.9) {
			shootSoldier(s, t, goal, 0.35)
		} else {
			s.recoil = 0
		}
		drawSoldier(s)
	})
	if (fort.gunner) {
		const g = fort.gunner
		g.yaw = yawTo(sub(target, g.p)) + Math.sin(t * 2) * 0.06
		g.lean = 0.14 - fort.mg.recoil * 0.05
		drawSoldier(g)
	}
	tickTurret(fort.mg, t, target)
	tickTurret(fort.at, t, add(target, [4, 0, 8]))
}
// 遠くの着弾や、足元をかすめる弾で画面を埋める
const battleNoise = (t, center) => {
	if (t >= show.nextNear) {
		show.nextNear = t + rnd(0.05, 0.13)
		const p = add(center, [rnd(-6, 3), 0, rnd(-4, 9)])
		p[1] = footY(p[0], p[2])
		particles({ a: p, d1: [-0.3, 1, -0.4], d2: [0.3, 1.6, 0.2], life: [0.3, 0.55], power: [3, 6], size: [0.09, 0.24], n: 8, c: C.mud, g: [0, -16, 0] })
	}
	if (t >= show.nextFar) {
		show.nextFar = t + rnd(0.45, 0.8)
		// 主砲の着弾を見せる間は、煙がカメラと要塞のあいだに入らない場所だけに落とす
		const clear = show.cut === 1 && t > 1.2
		const p = [pick(clear ? [rnd(-67, -63), rnd(-35, -30)] : [rnd(-65, -58), rnd(-44, -36)]), 1, rnd(8, 27)]
		mudBlast(p, rnd(0.6, 0.95))
		hear("cannonFire3", 0.6, rnd(0.6, 0.8), p)
	}
}
const chargeCut = {
	name: "charge", sec: 4, handheld: 1.7,
	mood: { cameraTint: [0.62, 0.5, 0.3, 0.1], fogBlockDistanceOverride: 105, fogColourOverride: "#a89a82", fogOnSkybox: true },
	shakes: () => [{ t: CFG.shell.t + 0.03, power: 1.9, sec: 1.1 }, { t: 0.9, power: 0.35, sec: 0.4 }],
	start() {
		const men = LANES.slice(0, CFG.soldiers.attackers).map((l) => createSoldier({ team: "attack", lane: l[0], p: [l[0], 1, l[1] - 15.4], aim: norm([0, 0.12, 1]) }))
		each(men, (s) => animateLegs(s, true))
		return { men, fort: createFort(), hit: false }
	},
	opening() {
		hear("bigDrumSwish1", 1, 0.7)
		hear("lowDrum1", 1, 0.8)
	},
	tick(a, t) {
		const front = -15.4 + CFG.soldiers.runSpeed * t
		each(a.men, (s) => {
			if (s.mode === "fly" || s.mode === "down") {
				flySoldier(s)
			} else {
				runSoldier(s, t, CFG.soldiers.runSpeed * TICK * show.frames)
				aimAt(s, add(FORT_TARGET, [(s.lane + 50) * 1.6, 0, 0]))
				shootSoldier(s, t, add(FORT_TARGET, [(s.lane + 50) * 2.4, rnd(-3, 1), 0]), 0.5)
			}
			drawSoldier(s)
		})
		tickFort(a.fort, t, [-51, 1, front + 2])
		battleNoise(t, [-50, 1, front + 3])
		if (t >= CFG.shell.t - 0.42 && !a.whistle) {
			a.whistle = true
			hear("bigDrumSwish3", 1, 1.6)
			tracer(add(CFG.shell.at, [6, 30, 26]), CFG.shell.at, C.flash, 95, 0.6)
		}
		if (t >= CFG.shell.t && !a.hit) {
			a.hit = true
			mudBlast(CFG.shell.at, 1.45)
			boom(CFG.shell.at, 1)
			shake(1, 900)
			debris(CFG.shell.at, ["Messy Dirt", "Rocky Dirt", "Dirt"], 9, 9, [0, 0, 0.2], 0.6)
			CFG.shell.blow.forEach((i) => a.men[i] && blowSoldier(a.men[i], CFG.shell.at))
		}
		if (Math.floor(t * 20) % 5 === 0) {
			hear("step_gravel1", 0.35, rnd(0.9, 1.2))
		}
	},
}

// ----- カット2：戦車 -----
const TANK_FROM = -8.5, TANK_SPEED = 1.9
const tankCut = {
	name: "tank", sec: 4, handheld: 1.1,
	mood: { cameraTint: [0.62, 0.5, 0.3, 0.1], fogBlockDistanceOverride: 105, fogColourOverride: "#a89a82", fogOnSkybox: true },
	shakes: () => [{ t: CFG.cannon.t + 0.02, power: 1.5, sec: 0.7 }, { t: CFG.cannon.t + 0.5, power: 0.5, sec: 0.6 }],
	start() {
		const spots = [[-53.4, -11.5], [-46.9, -13.2], [-54.6, -7.6], [-47.4, -16.6]]
		const men = spots.slice(0, CFG.soldiers.escorts).map((l) => createSoldier({ team: "attack", lane: l[0], p: [l[0], 1, l[1]], aim: [0, 0.1, 1] }))
		each(men, (s) => animateLegs(s, true))
		return { men, fort: createFort(), tank: createModel(TANK_PARTS, TANK_SCALE), z: TANK_FROM, recoil: 0, dip: 0, engine: loopSound("vanIdleLoop", 0.8, 0.6) }
	},
	opening() {
		hear("lowDrum2", 1, 0.7)
	},
	tick(a, t) {
		const { cannon } = CFG
		const fired = t >= cannon.t
		// 撃つ少し前に止まりかけ、撃ったあとまた進む
		const speed = TANK_SPEED * (1 - 0.75 * smooth((t - cannon.t + 0.6) / 0.5) + 0.75 * smooth((t - cannon.t - 0.5) / 0.7))
		a.z += speed * TICK * show.frames
		a.recoil = Math.max(0, a.recoil - TICK * 1.9)
		a.dip *= 0.86
		const bump = Math.sin(a.z * 3.1) * 0.03 + Math.sin(a.z * 7.3) * 0.018 + Math.sin(t * 34) * 0.007
		const hull = { p: [-50, 1 + bump + 0.03, a.z], m: eulerToMat(Math.sin(a.z * 2.3) * 0.02 - a.dip * 0.075, 0, Math.sin(a.z * 1.7 + 1) * 0.014) }
		const from = add(hull.p, [0, 2, 0])
		const aim = sub(cannon.hit, from)
		// 横を向いていた砲塔が、要塞へゆっくり回って止まる
		const yaw = lerp(0.95, yawTo(aim), smooth(t / (cannon.t - 0.25)))
		const turret = childFrame(hull, [0, 1.38, -0.1], TANK_SCALE, [0, yaw, 0])
		const gun = childFrame(turret, [0, 0.4, 0.4 - a.recoil * a.recoil * 0.95], TANK_SCALE, [pitchTo(aim) * smooth(t / (cannon.t - 0.25)), 0, 0])
		poseModel(a.tank, { main: hull, turret, gun })

		if (t >= (a.nextDust || 0)) {
			a.nextDust = t + 0.05
			for (const side of [1.6, -1.6]) {
				const p = at(hull, [side, 0.25, -3.2], TANK_SCALE)
				particles({ tex: "pixel_puff_6", a: add(p, [-0.35, 0, -0.2]), b: add(p, [0.35, 0.5, 0.2]), d1: [-0.6, 0.25, -1], d2: [0.6, 0.95, -0.5], life: [0.8, 1.8], power: [1.4, 3.6], size: [0.6, 1.5], n: 4, c: C.dust, slow: 0.3 })
				particles({ a: p, d1: [-0.4, 0.5, -1], d2: [0.4, 1.2, -0.5], life: [0.4, 0.7], power: [2, 4.5], size: [0.06, 0.18], n: 4, c: C.mud, g: [0, -15, 0] })
			}
			particles({ tex: "pixel_puff_6", a: at(hull, [0.7, 1.7, -3], TANK_SCALE), d1: [-0.2, 0.7, -0.5], d2: [0.2, 1.3, -0.2], life: [0.6, 1.2], power: [0.8, 1.8], size: [0.3, 0.7], n: 1, c: C.black })
		}
		if (fired && !a.fired) {
			a.fired = true
			a.recoil = 1
			a.dip = 1
			const d = norm(aim)
			const m = at(gun, [0, 0, 6.2], TANK_SCALE)
			muzzleFlash(m, d, 7)
			particles(Object.assign({ a: m, b: add(m, d, 2.4), life: [0.1, 0.32], power: [8, 26], size: [0.8, 2.3], n: 60, c: C.fire, slow: 0.2 }, cone(d, 0.3)))
			particles(Object.assign({ tex: "pixel_puff_6", a: m, b: add(m, d, 1.5), life: [0.6, 1.5], power: [4, 12], size: [0.8, 2], n: 30, c: C.white, slow: 0.12 }, cone(d, 0.42)))
			particles({ tex: "pixel_puff_6", a: [m[0] - 2, 1.05, m[2] - 3], b: [m[0] + 2, 1.3, m[2] + 1], d1: [-1, 0.05, -1], d2: [1, 0.4, 1], life: [0.5, 1.1], power: [4, 8], size: [0.5, 1.2], n: 26, c: C.dust, slow: 0.15 })
			tracer(m, cannon.hit, C.flash, 170, 0.75)
			boom(m, 1)
			hear("cannonFire2", 1, 0.5)
			shake(0.9, 600)
		}
		if (t >= cannon.t + 0.26 && !a.struck) {
			a.struck = true
			const p = cannon.hit
			houseBlast(add(p, [0, 0, -0.6]), 1.05, [0, 0, -1])
			const names = carve(add(p, [0, 0, 0.8]), 3.6)
			debris(add(p, [0, 0, -0.8]), names, 12, 12, [0, 0, -1])
			boom(p, 1)
			burn(add(p, [0, -0.8, 0.9]), 1.8)
			burn(add(p, [1.8, 3.6, 0.6]), 1.1)
		}
		each(a.men, (s) => {
			runSoldier(s, t, 2.5 * TICK * show.frames)
			aimAt(s, add(FORT_TARGET, [(s.lane + 50) * 2, 0, 0]))
			shootSoldier(s, t, add(FORT_TARGET, [(s.lane + 50) * 2, rnd(-2, 1), 0]), 0.45)
			drawSoldier(s)
		})
		tickFort(a.fort, t, [-49, 1.5, a.z + 5])
		battleNoise(t, [-52, 1, a.z + 9])
	},
}

// ----- カット3：戦闘機 -----
// 2機の飛ぶ道。1番機を基準に、2番機は右後ろにつく
const FLIGHT = [
	{ t: 0, p: [86, 58, 112], bank: 62 }, { t: 0.6, p: [64, 44, 78], bank: 48 }, { t: 1.2, p: [50.5, 27, 38], bank: 26 },
	{ t: 1.7, p: [46.2, 16.5, 6], bank: 8 }, { t: 2.1, p: [44.4, 15.6, -20], bank: 20 }, { t: 2.7, p: [42.6, 24, -56], bank: 58 }, { t: 3.5, p: [33, 43, -104], bank: 78 },
]
const WINGMAN = { late: 0.17, off: [6.5, 2.4, 0] }
const flightAt = (i, t) => {
	const s = i === 0 ? t : t - WINGMAN.late
	const p = curve(FLIGHT, s, (k) => k.p)
	// 始まりより前は、同じ速さでまっすぐ来たことにする
	const v = sub(curve(FLIGHT, clamp(s, 0, 3.5) + 0.03, (k) => k.p), curve(FLIGHT, clamp(s, 0, 3.47), (k) => k.p)).map((n) => n / 0.03)
	const q = s < 0 ? add(p, sub(FLIGHT[1].p, FLIGHT[0].p), s / FLIGHT[1].t) : p
	return { p: i === 0 ? q : add(q, WINGMAN.off), v, bank: curve(FLIGHT, s, (k) => [k.bank])[0] * DEG }
}
const DROPS = [{ jet: 0, t: 1.62 }, { jet: 1, t: 1.86 }, { jet: 0, t: 1.94 }, { jet: 1, t: 2.18 }]
const strikeCut = {
	name: "strike", sec: 3.5, handheld: 0.9,
	mood: { cameraTint: [0.9, 0.7, 0.5, 0.05], fogBlockDistanceOverride: 230, fogColourOverride: "#c4c8cc", fogOnSkybox: false },
	lead: (t) => mix(flightAt(0, t).p, flightAt(1, t).p, 0.35),
	shakes: () => [{ t: 1.75, power: 1.1, sec: 1.2 }],
	start() {
		return { jets: [0, 1].map((i) => ({ i, model: createModel(JET_PARTS, JET_SCALE), last: null })), bombs: [], engine: loopSound("rocketEngineLoop", 0.15, 0.8) }
	},
	opening() {
		hear("suspenseRiser", 0.7, 1.2)
	},
	tick(a, t) {
		for (const j of a.jets) {
			const f = flightAt(j.i, t)
			const m = eulerToMat(pitchTo(f.v), yawTo(f.v), -f.bank * Math.sign(-f.v[2]))
			const frame = { p: f.p, m }
			j.frame = frame
			poseModel(j.model, { main: frame })
			// 機体は少し遅れて画面に出る。炎と筋は、いま見えている位置から出す
			const s = flightAt(j.i, t - CFG.camera.delaySec)
			const sm = eulerToMat(pitchTo(s.v), yawTo(s.v), -s.bank * Math.sign(-s.v[2]))
			const seen = { p: s.p, m: sm }
			const back = matVec(sm, [0, 0, -1])
			for (const side of [0.42, -0.42]) { // 左右のノズル。青白い芯と、外側のオレンジの炎
				const n = at(seen, [side, 0, -4.3], JET_SCALE)
				const prev = j.last ? add(n, sub(j.last, s.p), 0.55) : n
				particles(Object.assign({ a: n, b: add(n, back, 1.6), life: [0.05, 0.1], power: [2, 10], size: [0.55, 0.95], n: 8, c: C.core }, cone(back, 0.05)))
				particles(Object.assign({ a: n, b: prev, life: [0.08, 0.2], power: [2, 9], size: [0.5, 1.1], n: 10, c: C.burner }, cone(back, 0.1)))
			}
			if (j.last) { // 翼端から引く白い筋と、うすい排気
				for (const side of [2.95, -2.95]) {
					const n = at(seen, [side, 0.06, -1.1], JET_SCALE)
					for (let k = 0; k < 3; k++) {
						const q = add(n, sub(j.last, s.p), k / 3)
						particles({ a: q, b: add(q, sub(j.last, s.p), 1 / 3), d1: [-0.05, -0.05, -0.05], d2: [0.05, 0.05, 0.05], life: [0.5, 1.1], power: [0, 0.3], size: [0.16, 0.36], n: 4, c: C.vapor })
					}
				}
			}
			j.last = s.p
		}
		DROPS.forEach((d, i) => {
			if (t >= d.t && !a.bombs[i]) {
				const j = a.jets[d.jet]
				const f = flightAt(d.jet, t)
				a.bombs[i] = { p: at(j.frame, [i % 2 ? 0.35 : -0.35, -0.7, -0.6], JET_SCALE), v: [f.v[0] * 0.6, -5, f.v[2] * 0.52], model: createModel(BOMB_PARTS, 1.1), t0: t }
				hear("carDoorClose", 0.6, 0.6)
			}
		})
		for (const b of a.bombs) {
			if (b) {
				b.v = [b.v[0] * 0.965, b.v[1] - 11 * TICK, b.v[2] * 0.95]
				b.p = add(b.p, b.v, TICK)
				if (b.p[1] < 1.4) {
					b.p[1] = 1.4
				}
				poseModel(b.model, { main: { p: b.p, m: eulerToMat(pitchTo(b.v) + Math.sin(t * 9) * 0.05, yawTo(b.v), (t - b.t0) * 3) } })
			}
		}
		// 近づくほど大きく、通り過ぎると低くなる爆音
		const dist = len(sub(a.jets[0].frame.p, show.camPos))
		if (a.engine !== null && Math.floor(t * 20) % 2 === 0) {
			safe(() => api.updateAudioEntity(a.engine, { volume: clamp(26 / (dist + 8), 0.12, 1), rate: t < 1.75 ? 1.15 : 0.75 }))
		}
		if (t >= 1.72 && !a.passed) {
			a.passed = true
			hear("bigDrumSwish3", 1, 0.7)
			hear("cannonFire3", 0.9, 0.5)
			shake(0.7, 1000)
			particles({ tex: "pixel_puff_6", a: [40, 1.1, -5], b: [50, 1.4, 14], d1: [-0.8, 0.1, -1], d2: [0.8, 0.4, -0.3], life: [0.6, 1.2], power: [2, 5], size: [0.5, 1.2], n: 40, c: C.dust, slow: 0.2 })
		}
	},
}

// ----- カット4：空爆 -----
const BOMB_FALL = 0.5 // 着弾の何秒前から落ちてくる爆弾を見せるか
const bombingCut = {
	name: "bombing", sec: 3.5, handheld: 1.2,
	mood: { cameraTint: [1, 0.5, 0.2, 0.07], fogBlockDistanceOverride: 200, fogColourOverride: "#b8a690", fogOnSkybox: false },
	shakes: () => CFG.bombs.map((b) => ({ t: b.t + 0.03, power: 1.7, sec: 0.8 })),
	start() {
		return { bombs: CFG.bombs.map((b) => ({ b, house: HOUSES[b.building], model: null, hit: false, slumps: 0, next: 0, second: false })) }
	},
	opening() {
		hear("bigDrumSwish2", 1, 0.7)
	},
	tick(a, t) {
		for (const k of a.bombs) {
			const { b, house } = k
			const left = b.t - t
			if (left > 0 && left <= BOMB_FALL) {
				if (!k.model) {
					k.model = createModel(BOMB_PARTS, 1.5)
					hear("bigDrumSwish3", 0.8, 1.5)
				}
				const from = add(b.at, [house.out[0] * 5, 24, house.out[2] * 3 - 9])
				const d = norm(sub(b.at, from))
				const p = mix(b.at, from, left / BOMB_FALL)
				poseModel(k.model, { main: { p, m: eulerToMat(pitchTo(d), yawTo(d), t * 4) } })
			}
			if (left <= 0 && !k.hit) {
				k.hit = true
				if (k.model) {
					k.model.forEach((item) => item.id !== null && dropMesh(item.id))
				}
				houseBlast(add(b.at, house.out, 0.8), 1.35, house.out)
				const names = carve(b.at, b.radius).filter((n) => !/Glass/.test(n))
				debris(add(b.at, house.out, 1), names, 15, 13, house.out)
				boom(b.at, 1)
				hear("glass" + (1 + Math.floor(Math.random() * 3)), 1, 0.7, b.at)
				shake(1, 700)
				burn(add(b.at, [house.out[0] * -1.5, -1, house.out[2] * -1.5]), 2.1)
				k.next = t + 0.18
			}
			// 少し遅れて2度目の爆発が屋根を抜き、残った上の階が下へ崩れ落ちる
			if (k.hit && !k.second && t >= b.t + 0.22) {
				k.second = true
				const up = [lerp(b.at[0], (house.x[0] + house.x[1]) / 2, 0.45), house.h - 0.5, lerp(b.at[2], (house.z[0] + house.z[1]) / 2, 0.45)]
				const names = carve(up, b.radius * 0.72)
				particles(Object.assign({ d1: [-0.4, 0.8, -0.4], d2: [0.4, 1.7, 0.4], life: [0.5, 1.2], power: [8, 18], size: [1, 2.4], n: 50, c: C.fire, slow: 0.35 }, around(up, 1.4)))
				particles(Object.assign({ tex: "pixel_puff_6", d1: [-0.5, 0.6, -0.5], d2: [0.5, 1.5, 0.5], life: [1.4, 2.8], power: [5, 11], size: [1.6, 3.4], n: 18, c: C.black, slow: 0.3 }, around(up, 1.6)))
				debris(up, names, 5, 13, house.out)
			}
			if (k.hit && t >= k.next && k.slumps < 11) {
				k.next = t + 0.1
				k.slumps++
				slump(house, b.at, b.radius + 2.8)
				const foot = [b.at[0] + house.out[0], 1.3, b.at[2] + house.out[2]]
				particles(Object.assign({ tex: "pixel_puff_6", d1: [-0.8, 0.1, -0.8], d2: [0.8, 0.7, 0.8], life: [0.7, 1.3], power: [2, 5], size: [0.8, 1.7], n: 7, c: C.dust, slow: 0.25 }, around(foot, 2)))
				if (k.slumps % 3 === 1) {
					hear("stone" + (1 + (k.slumps % 4)), 0.8, 0.6, b.at)
				}
			}
		}
	},
}
const CUTS = [chargeCut, tankCut, strikeCut, bombingCut]

// ============================================================================
// 13. 進行
// ============================================================================
const beginCut = (i) => {
	dropAllMeshes() // 前のカットのメッシュを全部消してから、次のカットのメッシュだけを作る
	const cut = CUTS[i]
	Object.assign(show, { cut: i, fires: [], debris: [], nextNear: 0, nextFar: 0.3, frames: 0, last: 0, camPos: cameraAt(cut, show.vertical, 0).pos })
	show.actors = cut.start()
	safe(() => cut.tick(show.actors, 0)) // 作った同じ瞬間に正しい場所へ並べる
	saveMeshes()
}
const showCut = (i) => {
	const cut = CUTS[i]
	startCamera(i)
	moveCamera(cut, 0)
	safe(() => api.setClientOptions(show.by, cut.mood))
	safe(() => cut.opening())
}
const startShow = (id, vertical) => {
	backupPlayer(id)
	api.setPlayerOpacity(id, 0)
	api.setClientOptions(id, { invincible: true, gravityMultiplier: 0, speedMultiplier: 0, minChunkAddDist: [4, 3] })
	show = { by: id, vertical, phase: "load", waited: 0, cut: 0, fires: [], debris: [], camPos: [0, 0, 0], baked: [], step: false, trouble: "" }
	parkBody(id, VIEW_A)
	getPlan()
}
const cornersLoaded = () => [[-66, 1, -20], [-34, 1, -20], [-66, 1, 40], [-34, 1, 40], [30, 1, -20], [60, 1, -20], [45, 1, 36]].every((c) => {
	const p = world(c)
	if (api.isBlockInLoadedChunk(p[0], p[1], p[2])) {
		return true
	}
	api.getBlock(p[0], p[1], p[2])
	return false
})
const endShow = (text) => {
	const id = show.by, trouble = show.trouble
	show = null
	dropAllMeshes()
	if (api.playerIsInGame(id)) {
		restorePlayer(id)
		say(id, text)
		if (trouble) {
			say(id, "カメラは「1コマずつ動かす方式」で動かしました。理由: " + trouble, "#ffcf6b")
		}
	}
	if (setInfo && setInfo.dirty) {
		repairSet()
	}
}
const tickShow = (now) => {
	const id = show.by
	if (!api.playerIsInGame(id)) {
		endShow("")
		return
	}
	if (show.phase === "load") {
		// 地形が届いて、最初のカットの通り道の計算が終わったら、数えずにすぐ始める
		show.waited++
		const baked = stepOnly || bakeSome(show.baked, 0, 8)
		if (baked && (cornersLoaded() || show.waited > 160)) {
			show.phase = "ready"
			show.at = now
			beginCut(0)
		}
		return
	}
	if (show.phase === "ready") {
		if (now - show.at < 250) { // 作ったメッシュが画面に届くまでの間
			return
		}
		show.phase = "play"
		show.at = now
		showCut(0)
	}
	if (show.phase === "play") {
		const t = (now - show.at) / 1000
		let start = 0, i = 0
		while (i < CUTS.length && t >= start + CUTS[i].sec - 0.001) {
			start += CUTS[i].sec
			i++
		}
		if (i >= CUTS.length) {
			dropAllMeshes()
			show.phase = "end"
			safe(() => api.setVelocity(id, 0, 0, 0))
			show.at = now
			const ms = Math.max(1200, CFG.repairAfterSec * 1000)
			safe(() => api.setClientOption(id, "gameCamera", { mode: "default", hideHud: true, transition: { outMs: 300, holdMs: Math.min(5000, ms - 700), inMs: 300 } }))
			return
		}
		if (i !== show.cut) {
			showCut(i) // カメラを先に切り替える。メッシュを作る計算が打ち切られても、カメラは必ず動く
			beginCut(i)
			return
		}
		const cut = CUTS[i]
		const local = t - start
		// サーバーが重くて間があいたときは、そのぶんまとめて進める
		show.frames = clamp((local - show.last) / TICK, 0, 4)
		show.last = local
		moveCamera(cut, local)
		if (i + 1 < CUTS.length && !stepOnly) {
			bakeSome(show.baked, i + 1, 3)
		}
		cut.tick(show.actors, local)
		tickFires(local)
		tickDebris()
		saveMeshes()
		return
	}
	if (show.phase === "end" && now - show.at >= CFG.repairAfterSec * 1000) {
		endShow("撮影が終わりました。セットを自動で直しています")
	}
}

// ============================================================================
// 14. コマンドと、ゲームからの呼び出し
// ============================================================================
const canDirect = (id) => CFG.anyoneCanDirect || CFG.directors.includes(api.getEntityName(id)) || (!!api.ownerDbId && api.getPlayerDbId(id) === api.ownerDbId)
const runCommand = (id, text) => {
	const words = text.trim().toLowerCase().split(/\s+/)
	if (!["!buildset", "!play", "!stop", "!resetset", "!camera"].includes(words[0])) {
		return false
	}
	if (!canDirect(id)) {
		say(id, "撮影できるのは、ワールドの持ち主と CFG.directors に名前がある人だけです", "#ff9a8a")
		return true
	}
	if (words[0] === "!stop") {
		if (builder) {
			stopBuild("建築を中止しました。続きからではなく、!buildset で最初から建て直します")
		} else if (show) {
			endShow("撮影を止めました")
		} else {
			dropAllMeshes()
			restorePlayer(id)
			if (setInfo && setInfo.dirty) {
				repairSet()
			}
			say(id, "撮影はしていません。残っているものを片づけました")
		}
		return true
	}
	if (show || builder) {
		say(id, show ? "撮影中です。止めるには !stop" : "建築中です。止めるには !stop", "#ffcf6b")
		return true
	}
	if (words[0] === "!camera") {
		stepOnly = !stepOnly
		safe(() => (stepOnly ? api.deleteLobbyDbValue(DB_CAMERA) : api.setLobbyDbValue(DB_CAMERA, "path")))
		say(id, stepOnly ? "カメラを「1コマずつ動かす方式」に戻しました（標準）" : "カメラを「通り道を先に渡す方式」にしました。もう一度 !camera で戻ります")
		return true
	}
	if (words[0] === "!buildset") {
		startBuild(id, words[1] === "new")
		return true
	}
	if (!setInfo || !setInfo.built) {
		say(id, "先に !buildset で撮影セットを建ててください", "#ffcf6b")
		return true
	}
	if (words[0] === "!resetset") {
		repairSet()
		sweeping.by = id
		return true
	}
	if (blockQueue.length > 0 || sweeping) {
		say(id, "セットを直している途中です。数秒待ってからもう一度どうぞ", "#ffcf6b")
		return true
	}
	startShow(id, words[1] === "short")
	return true
}
const boot = () => {
	booted = true
	clearLeftovers()
	setInfo = safe(() => JSON.parse(api.getLobbyDbValue(DB_SET))) || null
	stepOnly = safe(() => api.getLobbyDbValue(DB_CAMERA)) !== "path"
	for (const id of api.getPlayerIds()) {
		if (safe(() => api.getPlayerDbValue(id, DB_PLAYER))) {
			restorePlayer(id)
		}
	}
	if (setInfo && setInfo.built && setInfo.dirty) {
		repairSet() // 壊れたまま保存し直された町を直す
	}
}

tick = () => {
	if (!booted) {
		safe(boot)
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
	if (setInfo && (blockQueue.length > 0 || sweeping)) {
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
		say(playerId, "WAR CINEMATIC DIRECTOR   !buildset 建築   !play 横画面   !play short 縦画面   !stop 停止   !resetset 修復   !camera カメラの方式", "#ffd27a")
	}
}
onPlayerLeave = (playerId) => {
	if (show && show.by === playerId) {
		show = null
		dropAllMeshes()
		if (setInfo && setInfo.dirty) {
			repairSet()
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
		dropAllMeshes()
		safe(() => restorePlayer(id))
	}
	dropAllMeshes()
}
})()
