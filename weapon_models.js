// ============================================================================
// WEAPON MODELS  現代兵器 6種類の3Dメッシュ展示（見た目専用）
//
//   !spawn <名前>     前方に1つ出す（mine / mortar / mg / turret / missile / heli）
//   !showcase         6種類を前方に横一列で並べる（前に出した物は片づける）
//   !clearweapons     出した兵器をすべて消す
//
// 部品の書き方（WEAPONS の parts）
//   { size: [幅, 高さ, 奥行き], pos: [右, 上, 前], rot: [縦, 横, ロール], color: [r, g, b], glow, blink, spin }
//   pos は部品の中心。地面が y = 0、兵器の正面が +z。rot はラジアンで、縦は + が下向き
//   glow: true   … 影の影響を受けずに光る
//   blink: 秒    … その周期で点滅する
//   spin         … 動き。1つか、内側から順に並べた配列
//     { axis: "x" | "y" | "z", speed: 毎秒ラジアン, pivot: 回転の中心（省くと部品の中心）, swing: 首振りの角度（省くと回り続ける） }
// ほかのコードからは globalThis.weaponModels.spawn(名前, [x, y, z], 向き, 大きさ) で使える
// ============================================================================
(() => {
const CFG = {
	maxMeshes: 100, // 同時に出すメッシュの上限（1人の画面に出るのは近い順に100個まで）
	hideDist: 160, // これより遠いと見えなくなる距離
	showcaseDistance: 12, // !showcase の列までの距離
	showcaseGap: 0.8, // 兵器どうしのすき間
	showcaseOrder: ["missile", "turret", "mortar", "mine", "mg", "heli"], // 左からの並び。大きい物を両端に置く
}
const DB_KEY = "weapon_models_ids_v1"

// ---- 計算 ----
const DEG = Math.PI / 180
const TICK = 0.05
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const eulerToMat = (r) => {
	const cx = Math.cos(r[0]), sx = Math.sin(r[0])
	const cy = Math.cos(r[1]), sy = Math.sin(r[1])
	const cz = Math.cos(r[2]), sz = Math.sin(r[2])
	return [
		cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
		cx * sz, cx * cz, -sx,
		-sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
	]
}
const matToEuler = (m) => [-Math.asin(Math.max(-1, Math.min(1, m[5]))), Math.atan2(m[2], m[8]), Math.atan2(m[3], m[4])]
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

// 2点を結ぶ棒。脚・銃身・砲身のように、両端の位置から形を決めたい部品に使う
const bar = (from, to, w, h, color, more) => {
	const d = sub(to, from)
	const flat = Math.sqrt(d[0] * d[0] + d[2] * d[2])
	const part = {
		size: [w, h, Math.sqrt(flat * flat + d[1] * d[1])],
		pos: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
		rot: [-Math.atan2(d[1], flat), Math.atan2(d[0], d[2]), 0],
		color,
	}
	return Object.assign(part, more)
}
// 45度ひねる。同じ太さの棒に重ねると八角形になり、丸く見える
const twist = (part) => Object.assign(part, { rot: [part.rot[0], part.rot[1], 45 * DEG] })

// ---- 塗装 ----
const OLIVE = [98, 106, 62]
const OLIVE_LIGHT = [116, 124, 76]
const OLIVE_DARK = [70, 77, 47]
const STEEL = [84, 88, 94]
const GUNMETAL = [62, 66, 73]
const BLACK = [42, 44, 48]
const NAVY_LIGHT = [196, 202, 206]
const NAVY_WHITE = [232, 235, 236]
const SAND = [176, 160, 122]
const BRASS = [214, 168, 66]
const GLASS = [30, 54, 88]
const GLASS_REAR = [46, 80, 122] // 後席。少し明るくして、前後2座の境目を見せる
const RED = [255, 46, 36]
const LENS = [70, 170, 255]

// ============================================================================
// 6種類の兵器。show は展示の設定
//   radius … 横一列に並べるときに取る幅の半分、near … !spawn で出す距離、turn … こちらを向いた状態からの斜めの角度
// ============================================================================
const SCAN = { axis: "y", speed: 0.55, pivot: [0, 0, 0], swing: 50 * DEG } // 砲塔の索敵スイング
const MUZZLE = 58 * DEG // 迫撃砲の仰角
const TUBE = -40 * DEG // ミサイル発射筒の仰角（上向きは -）
// 発射筒の中心から見た [右, 上, 前] を、傾けた後の位置に直す
const inTube = (x, y, z) => add([0, 2.2, -0.5], matVec(eulerToMat([TUBE, 0, 0]), [x, y, z]))
const tip = (x, y) => ({ size: [0.36, 0.36, 0.4], pos: inTube(x, y, 1.74), rot: [TUBE, 0, 0], color: NAVY_WHITE })
const onBarrel = (d) => [0, 0.1 + Math.sin(MUZZLE) * d, -0.55 + Math.cos(MUZZLE) * d]

const WEAPONS = {
	// 地雷（4）
	mine: {
		label: "対人・対戦車地雷",
		show: { radius: 0.8, near: 3, turn: 20 * DEG },
		parts: [
			{ size: [0.9, 0.22, 0.9], pos: [0, 0.11, 0], rot: [0, 0, 0], color: OLIVE },
			{ size: [0.9, 0.23, 0.9], pos: [0, 0.115, 0], rot: [0, 45 * DEG, 0], color: OLIVE },
			{ size: [0.5, 0.1, 0.5], pos: [0, 0.27, 0], rot: [0, 22.5 * DEG, 0], color: GUNMETAL },
			{ size: [0.13, 0.08, 0.13], pos: [0, 0.35, 0], rot: [0, 22.5 * DEG, 0], color: RED, glow: true, blink: 1 },
		],
	},
	// 81mm 迫撃砲（7）
	mortar: {
		label: "81mm 迫撃砲",
		show: { radius: 1.1, near: 4, turn: 48 * DEG },
		parts: [
			{ size: [0.95, 0.16, 0.95], pos: [0, 0.06, -0.6], rot: [-9 * DEG, 0, 0], color: STEEL },
			bar(onBarrel(0), onBarrel(2), 0.17, 0.17, GUNMETAL),
			twist(bar(onBarrel(0), onBarrel(1.98), 0.17, 0.17, GUNMETAL)),
			twist(bar(onBarrel(1.88), onBarrel(2.04), 0.25, 0.25, BLACK)),
			bar(onBarrel(1.36), [0.58, 0, 0.82], 0.075, 0.075, STEEL),
			bar(onBarrel(1.36), [-0.58, 0, 0.82], 0.075, 0.075, STEEL),
			{ size: [0.36, 0.34, 0.62], pos: [0.92, 0.17, -0.3], rot: [0, 14 * DEG, 0], color: OLIVE },
		],
	},
	// M2 風の固定重機関銃（9）
	mg: {
		label: "固定重機関銃 M2",
		show: { radius: 1.3, near: 4, turn: 58 * DEG },
		parts: [
			bar([0, 0.94, 0], [0, 0, 0.95], 0.09, 0.09, GUNMETAL),
			bar([0, 0.94, 0], [0.72, 0, -1.05], 0.09, 0.09, GUNMETAL),
			bar([0, 0.94, 0], [-0.72, 0, -1.05], 0.09, 0.09, GUNMETAL),
			{ size: [0.24, 0.32, 1.1], pos: [0, 1.08, -0.2], rot: [0, 0, 0], color: BLACK },
			{ size: [0.42, 0.24, 0.09], pos: [0, 1.1, -0.85], rot: [0, 0, 0], color: GUNMETAL },
			bar([0, 1.12, 0.35], [0, 1.12, 1.1], 0.18, 0.18, GUNMETAL),
			twist(bar([0, 1.12, 1.1], [0, 1.12, 2], 0.095, 0.095, BLACK)),
			{ size: [0.26, 0.34, 0.5], pos: [-0.36, 0.97, 0.02], rot: [0, 0, 0], color: OLIVE },
			bar([-0.4, 1.13, 0.02], [0.02, 1.27, 0.02], 0.3, 0.09, BRASS),
		],
	},
	// CIWS 風の自動迎撃タレット（9）
	turret: {
		label: "自動迎撃タレット CIWS",
		show: { radius: 1.8, near: 5.5, turn: 30 * DEG },
		parts: [
			{ size: [1.6, 0.5, 1.6], pos: [0, 0.25, 0], rot: [0, 0, 0], color: GUNMETAL },
			{ size: [1, 1.1, 1.15], pos: [0, 1.05, 0], rot: [0, 0, 0], color: NAVY_LIGHT, spin: SCAN },
			{ size: [0.74, 0.86, 0.74], pos: [0, 2.02, -0.05], rot: [0, 0, 0], color: NAVY_WHITE, spin: SCAN },
			{ size: [0.72, 1.04, 0.72], pos: [0, 2.1, -0.05], rot: [0, 45 * DEG, 0], color: NAVY_WHITE, spin: SCAN },
			{ size: [0.14, 0.12, 0.14], pos: [0, 2.67, -0.05], rot: [0, 0, 0], color: RED, glow: true, spin: SCAN },
			{ size: [0.25, 0.25, 1.5], pos: [0, 1.18, 1.3], rot: [0, 0, 0], color: GUNMETAL, spin: [{ axis: "z", speed: 5 }, SCAN] },
			{ size: [0.21, 0.21, 1.8], pos: [0, 1.18, 1.4], rot: [0, 0, 45 * DEG], color: BLACK, spin: [{ axis: "z", speed: 5 }, SCAN] },
			{ size: [0.32, 0.44, 0.74], pos: [-0.65, 1.24, 0.25], rot: [0, 0, 0], color: GUNMETAL, spin: SCAN },
			{ size: [0.22, 0.24, 0.08], pos: [-0.65, 1.27, 0.63], rot: [0, 0, 0], color: LENS, glow: true, spin: SCAN },
		],
	},
	// パトリオット風の地対空ミサイルランチャー（11）
	// 発射筒は左右2列の箱に、上下を分ける黒い溝を1本巻いて4連装に見せる（4本別々に作るより1個少ない）
	missile: {
		label: "地対空ミサイルランチャー SAM",
		show: { radius: 2.1, near: 7, turn: 42 * DEG },
		parts: [
			{ size: [1.5, 0.5, 3.5], pos: [0, 0.37, 0], rot: [0, 0, 0], color: OLIVE_DARK },
			{ size: [3.5, 0.2, 0.34], pos: [0, 0.1, 1.35], rot: [0, 0, 0], color: GUNMETAL },
			{ size: [3.5, 0.2, 0.34], pos: [0, 0.1, -1.35], rot: [0, 0, 0], color: GUNMETAL },
			{ size: [0.63, 1.32, 3.6], pos: inTube(0.345, 0, 0), rot: [TUBE, 0, 0], color: OLIVE },
			{ size: [0.63, 1.32, 3.6], pos: inTube(-0.345, 0, 0), rot: [TUBE, 0, 0], color: OLIVE },
			{ size: [1.34, 0.07, 3.63], pos: inTube(0, 0, 0), rot: [TUBE, 0, 0], color: BLACK },
			tip(0.345, 0.345),
			tip(-0.345, 0.345),
			tip(0.345, -0.345),
			tip(-0.345, -0.345),
			{ size: [0.95, 0.9, 0.13], pos: [1.45, 0.68, 1.35], rot: [-14 * DEG, 0, 0], color: SAND, spin: { axis: "y", speed: 1.1 } },
		],
	},
	// AH-64 アパッチ風の攻撃ヘリ（15）
	// 機首とテイルブームは、胴体を貫く1本の棒。主脚の車輪も、胴体の下を左右に貫く1個で両側に見せる
	heli: {
		label: "攻撃ヘリコプター AH-64",
		show: { radius: 3.4, near: 9, turn: 52 * DEG },
		parts: [
			{ size: [0.94, 1.2, 2.9], pos: [0, 0.98, 0.2], rot: [0, 0, 0], color: OLIVE },
			bar([0, 0.88, 3.3], [0, 1.6, -5.2], 0.54, 0.56, OLIVE),
			{ size: [0.58, 0.5, 1.4], pos: [0, 1.25, 2.05], rot: [20 * DEG, 0, 0], color: GLASS, glow: true },
			{ size: [0.64, 0.56, 1.3], pos: [0, 1.68, 0.95], rot: [10 * DEG, 0, 0], color: GLASS_REAR, glow: true },
			{ size: [1.64, 0.56, 1.6], pos: [0, 1.74, -0.55], rot: [0, 0, 0], color: OLIVE_DARK },
			{ size: [0.4, 0.38, 0.4], pos: [0, 0.8, 3.42], rot: [0, 0, 0], color: BLACK },
			bar([0, 0.48, 1.5], [0, 0.4, 3.2], 0.13, 0.13, BLACK),
			{ size: [3.8, 0.1, 0.8], pos: [0, 1.16, 0.1], rot: [0, 0, 0], color: OLIVE },
			{ size: [0.44, 0.44, 1.5], pos: [-1.55, 0.84, 0.2], rot: [0, 0, 45 * DEG], color: GUNMETAL },
			{ size: [0.56, 0.5, 1.4], pos: [1.55, 0.86, 0.2], rot: [0, 0, 0], color: BLACK },
			{ size: [1.34, 0.44, 0.44], pos: [0, 0.22, 1.05], rot: [0, 0, 0], color: BLACK },
			bar([0, 1.4, -4.7], [0, 2.9, -5.4], 0.14, 0.72, OLIVE),
			{ size: [1.7, 0.17, 0.05], pos: [-0.2, 2.5, -5.2], rot: [0, 90 * DEG, 0], color: BLACK, spin: { axis: "x", speed: 17 } },
			{ size: [8, 0.06, 0.32], pos: [0, 2.16, -0.1], rot: [0, 0, 0], color: BLACK, spin: { axis: "y", speed: 13 } },
			{ size: [8, 0.06, 0.32], pos: [0, 2.16, -0.1], rot: [0, 90 * DEG, 0], color: BLACK, spin: { axis: "y", speed: 13 } },
		],
	},
}

// ============================================================================
// メッシュの生成・配置・削除
// ============================================================================
const weapons = [] // いま出ている兵器 { name, pos, yaw, scale, age, parts: [{ id, def, euler }] }
let meshIds = [] // いま出ているメッシュ全部。ロビーDBにも同じ物を控える
let booted = false

const logged = new Set()
const safe = (fn) => {
	try {
		return fn()
	} catch (error) {
		const text = String(error)
		if (!logged.has(text) && logged.size < 20) {
			logged.add(text)
			console.log("WEAPON MODELS: " + text)
		}
		return undefined
	}
}
const saveIds = () => {
	safe(() => (meshIds.length > 0 ? api.setLobbyDbValue(DB_KEY, JSON.stringify(meshIds)) : api.deleteLobbyDbValue(DB_KEY)))
}
// 前回のコードが残したメッシュを、控えを見て消す
const clearLeftovers = () => {
	const text = safe(() => api.getLobbyDbValue(DB_KEY))
	const old = text ? safe(() => JSON.parse(text)) : null
	if (Array.isArray(old)) {
		old.forEach((id) => safe(() => api.deleteMeshEntity(id)))
	}
	saveIds()
}

// 日陰の面が真っ黒につぶれないよう、色の一部を自分で光る分に回す
const paint = (def, dim) => {
	const mix = def.glow ? [0.3, 0.9] : [0.64, 0.4]
	const k = dim ? 0.22 : 1
	return {
		diffuseColor: def.color.map((v) => Math.round(v * mix[0] * k)),
		emissiveColor: def.color.map((v) => Math.round(v * mix[1] * k)),
	}
}
const boxOpts = (def, scale, dim) => Object.assign({
	width: def.size[0] * scale,
	height: def.size[1] * scale,
	depth: def.size[2] * scale,
	hideDist: CFG.hideDist,
}, paint(def, dim))

const AXES = { x: 0, y: 1, z: 2 }
// 部品の中心と向きを、兵器の中での値で返す。spin は内側から順にかける
const localPose = (def, age) => {
	let p = def.pos, m = eulerToMat(def.rot || [0, 0, 0])
	const spins = def.spin ? (Array.isArray(def.spin) ? def.spin : [def.spin]) : []
	for (const s of spins) {
		const r = [0, 0, 0]
		r[AXES[s.axis]] = s.swing ? s.swing * Math.sin(age * s.speed) : (age * s.speed) % (Math.PI * 2)
		const turn = eulerToMat(r)
		const pivot = s.pivot || def.pos
		p = add(pivot, matVec(turn, sub(p, pivot)))
		m = matMul(turn, m)
	}
	return { p, m }
}
const nearAngle = (a, prev) => a + Math.round((prev - a) / (Math.PI * 2)) * Math.PI * 2
const placePart = (weapon, part) => {
	const base = eulerToMat([0, weapon.yaw, 0])
	const local = localPose(part.def, weapon.age)
	const at = add(weapon.pos, matVec(base, local.p.map((v) => v * weapon.scale)))
	// 角度が1周して飛ぶと逆回りに見えるので、前の値に近い方の数え方を続ける
	const raw = matToEuler(matMul(base, local.m))
	part.euler = part.euler ? raw.map((v, i) => nearAngle(v, part.euler[i])) : raw
	// ゲーム側の基準は箱の底なので、高さの半分だけ下げる。縦とロールの向きは、このコードの計算と逆
	api.setPosition(part.id, at[0], at[1] - (part.def.size[1] * weapon.scale) / 2, at[2])
	api.setEntityRotation(part.id, -part.euler[0], part.euler[1], -part.euler[2])
}

const remove = (weapon) => {
	const ids = new Set(weapon.parts.map((part) => part.id))
	ids.forEach((id) => safe(() => api.deleteMeshEntity(id)))
	meshIds = meshIds.filter((id) => !ids.has(id))
	const at = weapons.indexOf(weapon)
	if (at >= 0) {
		weapons.splice(at, 1)
	}
	saveIds()
}
const clearAll = () => {
	const count = meshIds.length
	meshIds.forEach((id) => safe(() => api.deleteMeshEntity(id)))
	meshIds = []
	weapons.length = 0
	saveIds()
	return count
}
// 兵器を1つ出す。pos は地面の上の位置、yaw は正面の向き（0 で +z）。出せないときは、途中までの分も消して null を返す
const spawn = (name, pos, yaw = 0, scale = 1) => {
	const kind = Object.prototype.hasOwnProperty.call(WEAPONS, name) ? WEAPONS[name] : null
	if (!kind || meshIds.length + kind.parts.length > CFG.maxMeshes) {
		return null
	}
	const weapon = { name, pos, yaw, scale, age: 0, parts: [] }
	for (const def of kind.parts) {
		const id = safe(() => api.attemptCreateMeshEntity("Box", boxOpts(def, scale, false)))
		if (id === null || id === undefined) {
			remove(weapon)
			return null
		}
		meshIds.push(id)
		const part = { id, def, euler: null, dim: false }
		weapon.parts.push(part)
		safe(() => placePart(weapon, part))
	}
	weapons.push(weapon)
	saveIds()
	return weapon
}
// 出した兵器を動かす
const move = (weapon, pos, yaw) => {
	weapon.pos = pos
	weapon.yaw = yaw
	weapon.parts.forEach((part) => safe(() => placePart(weapon, part)))
}
const animate = (weapon) => {
	weapon.age += TICK
	for (const part of weapon.parts) {
		if (part.def.spin) {
			safe(() => placePart(weapon, part))
		}
		if (part.def.blink) {
			const dim = (weapon.age / part.def.blink) % 1 >= 0.5
			if (dim !== part.dim) {
				part.dim = dim
				safe(() => api.updateMeshEntity(part.id, "Box", boxOpts(part.def, weapon.scale, dim)))
			}
		}
	}
}
globalThis.weaponModels = { WEAPONS, spawn, move, remove, clearAll }

// ============================================================================
// 置く場所とコマンド
// ============================================================================
// x, z の地面の高さ。見つからなければ feet のまま
const groundAt = (x, z, feet) => {
	const top = Math.floor(feet) + 4
	const solid = (y) => api.getBlockSolidity(Math.floor(x), y, Math.floor(z))
	if (solid(top)) {
		return feet
	}
	for (let y = top - 1; y > top - 20; y--) {
		if (solid(y)) {
			return y + 1
		}
	}
	return feet
}
// 段差に埋まらないよう、足元の5か所でいちばん高い所に合わせる
const groundUnder = (x, z, radius, feet) => {
	const r = radius * 0.5
	return Math.max(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map((d) => groundAt(x + d[0], z + d[1], feet)))
}
const viewOf = (playerId) => {
	const dir = api.getPlayerFacingInfo(playerId).dir
	const yaw = Math.atan2(dir[0], dir[2])
	return { feet: api.getPosition(playerId), yaw, ahead: [Math.sin(yaw), Math.cos(yaw)], right: [Math.cos(yaw), -Math.sin(yaw)] }
}
// 見ている人から前に ahead、右に side の所へ、斜め前がこちらに向くように置く
const spawnInView = (name, view, ahead, side) => {
	const show = WEAPONS[name].show
	const x = view.feet[0] + view.ahead[0] * ahead + view.right[0] * side
	const z = view.feet[2] + view.ahead[1] * ahead + view.right[1] * side
	return spawn(name, [x, groundUnder(x, z, show.radius, view.feet[1]), z], view.yaw + Math.PI + show.turn)
}
const say = (playerId, text, color = "#d8e4ee") => api.sendMessage(playerId, text, { color })
const NAMES = Object.keys(WEAPONS)
const runCommand = (playerId, text) => {
	const words = text.trim().toLowerCase().split(/\s+/)
	if (words[0] === "!clearweapons") {
		say(playerId, "兵器をすべて消しました（" + clearAll() + " メッシュ）")
		return true
	}
	if (words[0] === "!spawn") {
		const name = words[1]
		if (!NAMES.includes(name)) {
			say(playerId, "使い方: !spawn <名前>   名前: " + NAMES.join(" / "), "#ffcf6b")
			return true
		}
		const kind = WEAPONS[name]
		const made = spawnInView(name, viewOf(playerId), kind.show.near, 0)
		if (made) {
			say(playerId, kind.label + " を出しました（" + kind.parts.length + " メッシュ、合計 " + meshIds.length + "）")
		} else {
			say(playerId, "メッシュの上限のため出せません。!clearweapons で片づけてください", "#ff9a8a")
		}
		return true
	}
	if (words[0] === "!showcase") {
		clearAll()
		const view = viewOf(playerId)
		const order = CFG.showcaseOrder
		const total = order.reduce((sum, name) => sum + WEAPONS[name].show.radius * 2, 0) + CFG.showcaseGap * (order.length - 1)
		let side = -total / 2
		let count = 0
		for (const name of order) {
			const radius = WEAPONS[name].show.radius
			count += spawnInView(name, view, CFG.showcaseDistance, side + radius) ? 1 : 0
			side += radius * 2 + CFG.showcaseGap
		}
		if (count === order.length) {
			say(playerId, count + " 種類を並べました（合計 " + meshIds.length + " メッシュ）")
		} else {
			say(playerId, "メッシュの上限のため、" + count + " 種類だけ並べました", "#ff9a8a")
		}
		return true
	}
	return false
}

// 先に読み込まれたコードがあれば、その処理も続けて呼ぶ
const before = { tick: globalThis.tick, chat: globalThis.onPlayerChat }
tick = (ms) => {
	if (typeof before.tick === "function") {
		before.tick(ms)
	}
	if (!booted) {
		booted = true
		clearLeftovers()
	}
	weapons.forEach(animate)
}
onPlayerChat = (playerId, message, channel) => {
	if (safe(() => runCommand(playerId, message))) {
		return false // コマンドはチャットに流さない
	}
	return typeof before.chat === "function" ? before.chat(playerId, message, channel) : undefined
}
})()
