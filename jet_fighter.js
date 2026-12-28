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
// 共通   : 左クリック 爆弾・主砲  右クリック（長押し） 機銃  X 航空機のミサイル  R フレア・スモーク  V 視点  F 降りる  H 操作ガイドの表示を切り替え
// 言語   : !lang で日本語と英語を切り替える。選んだ言語は人ごとに保存される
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
	language: "ja", // まだ言語を選んでいない人に出す言語（ja 日本語 / en 英語）。MODERN WARFARE があるときは、あちらの CFG.language が優先
	// --- 操作キー。名前は Bloxd の keycode（KeyA から KeyZ、ArrowUp、Space など）。下降は、しゃがみキー（Shift）で固定 ---
	// KeyG は、ゲームがリーダーボードを開くキーなので使わない
	// missile は航空機のミサイル。gun は、スマホにだけ出す機銃のボタンに付ける名前で、パソコンでは使わない（機銃は右クリック）
	keys: { forward: "KeyW", back: "KeyS", left: "KeyA", right: "KeyD", up: "Space", flare: "KeyR", missile: "KeyX", gun: "KeyJ", view: "KeyV", exit: "KeyF", help: "KeyH" },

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
	jetHp: 500,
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
	gunLoad: 300, // 積める弾の数（1秒に10発）

	// --- ミサイル ---
	missileDamage: 70, // 爆心のダメージ。端に向かって減衰する
	missileRadius: 6,
	missileKnockback: 14,
	missileSpeed: 55,
	missileLifeMs: 4000,
	missileCooldownMs: 5000,
	missileLoad: 4, // 積める数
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
	bombCooldownMs: 100, // 長押しでこの間隔ごとに連続投下
	bombBreakBlocks: false, // true で着弾点のブロックを破壊する（戦場では同上）
	bombBreakRadius: 3,
	bombSight: true, // 爆弾が残っている間、落ちる場所に赤い輪を出す

	// --- 燃料と補給 ---
	// 燃料と弾は、自陣にいる間だけ回復する。MODERN WARFARE が無いときは、地上で止まっている間に回復する
	fuelSec: 120, // 満タンの燃料で飛べる秒数。全速では2倍、止まって浮いている間は半分の速さで減る
	resupplySec: 10, // 空から満タンまで補給するのにかかる秒数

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
		hp: 550,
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
		gunLoad: 600,
		missileDamage: 60, // 対戦車ミサイル
		missileTankMult: 3,
		missileRadius: 4,
		missileKnockback: 10,
		missileSpeed: 70,
		missileCooldownMs: 4500,
		missileLoad: 6,
		fuelSec: 150,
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
	transport: { fuelSec: 180, hp: 600, hoverSpeed: 4, cruiseSpeed: 16, afterburnerSpeed: 23, scale: 1 },

	// --- 主力戦車（!tank） ---
	maxTanks: 6, // 同時に存在できる戦車の数（2種類の合計）
	tank: {
		hp: 500, // 撃たれても自動では直らない
		maxSpeed: 12,
		reverseSpeed: 6,
		accel: 9, // 1秒で増える速さ
		brake: 18, // しゃがみキーで1秒に減る速さ
		turnRate: 1.6, // 車体が1秒に回る角度（ラジアン）
		turretRate: 3.4, // 砲塔が1秒に回る角度（ラジアン）
		maxElevation: 10, // 主砲・機銃・重機関銃を、水平からこの角度（度）より上へは向けられない。空の航空機をねらえないようにする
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
		cannonLoad: 15, // 積める砲弾の数
		coaxDamage: 7, // 同軸機銃
		coaxIntervalMs: 100,
		coaxRange: 90,
		coaxLoad: 400,
		mgDamage: 9, // 2番席の12.7mm重機関銃
		mgIntervalMs: 100,
		mgRange: 140,
		mgLoad: 400,
		smokeMs: 5000, // スモークでダメージを減らす時間
		smokeCooldownMs: 12000,
		smokeDamageMult: 0.25,
		views: [
			{ name: "標準", zoom: 11, lift: 2.5 },
			{ name: "遠め", zoom: 18, lift: 4.5 },
			{ name: "照準器", zoom: 0, lift: 0 }, // 自分の戦車は自分にだけ見えなくなる
		],
	},

	// --- 軽戦車（!tank light）。1人乗り。速いが、装甲と主砲は主力戦車より弱い ---
	lightTank: {
		hp: 320,
		maxSpeed: 17,
		reverseSpeed: 7,
		accel: 13,
		brake: 22,
		turnRate: 2.2,
		turretRate: 4.2,
		maxElevation: 10,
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
		cannonLoad: 20,
		coaxLoad: 400,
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
	parkedDespawnMs: 60000, // 誰も乗っていない戦車と機体が、自動で消えるまでの時間
	keepJetWhenLanded: false, // true で、着陸して降りたときに機体を残す
	summonCooldownMs: 2000,
	ignorePvpSetting: true, // false で、canAttack が許可された相手にだけダメージを与える

	// --- 見た目・カメラ ---
	// 視点。視点切替のスロットを選ぶたびに上から順に切り替わる（増減・並べ替えも可。先頭が最初の視点）
	// zoom はカメラを後ろへ離す距離で、0 は一人称。lift は自機が照準に重ならないようカメラを上げる量
	views: [
		{ name: "コックピット", zoom: 0, lift: 0 }, // 自分の機体は自分にだけ見えなくなる
		{ name: "標準", zoom: 18, lift: 4 },
		{ name: "遠め", zoom: 28, lift: 6.5 },
	],
	hidePilot: true, // 乗員の体を隠す（通信の遅れや機体の傾きで、機体の外に飛び出して見えるため）。戦車の車長と砲台の射手は、本人には見える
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
		cooldownMs: CFG.bombCooldownMs, breakBlocks: CFG.bombBreakBlocks, breakRadius: CFG.bombBreakRadius,
	},
	antiTank: {
		label: "対戦車ミサイル", lifeMs: 4000, blast: 1.2, damage: CFG.attacker.missileDamage, tankMult: CFG.attacker.missileTankMult,
		radius: CFG.attacker.missileRadius, knockback: CFG.attacker.missileKnockback, topSpeed: CFG.attacker.missileSpeed,
		cooldownMs: CFG.attacker.missileCooldownMs, breakRadius: CFG.attacker.missileBreakRadius,
	},
	cluster: {
		label: "クラスター爆弾", block: CFG.bombBlock, size: [1.3, 1.3, 1.3], color: [200, 50, 40], lifeMs: 10000, gravity: CFG.bombGravity, ...BOMBLET, blast: 1,
		cooldownMs: CFG.attacker.clusterCooldownMs, scatter: BOMBLET,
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
//   stock      積める燃料（秒）と弾の数。書いていない物は無制限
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
		stock: { fuel: CFG.fuelSec, gun: CFG.gunLoad, missile: CFG.missileLoad, bomb: CFG.bombLoad },
		parts: STEALTH_PARTS, parkedY: 0.6, core: [0, 0, 0], hit: [{ at: [0, 0, 0], half: [2.9, 0.9, 4.4] }], blastInset: 2,
		glow: { part: 9, colors: [null, [64, 30, 18], [255, 84, 16]] }, // 噴射口の色。modes と同じ並び
		exhausts: [[0.62, 0, -3.8], [-0.62, 0, -3.8]], wingtips: [[2.95, 0.12, -1.25], [-2.95, 0.12, -1.25]], tailAt: [0, 0.1, -4],
		missile: WEAPONS.missile, missileAt: [1.6, -0.4, 1], bomb: WEAPONS.bomb, bombAt: [0, -0.7, -0.6], flare: AIR_FLARE, exits: [[1.8, 0, 0]],
		crew: [{
			role: "操縦士", seat: SEAT, tools: CFG.tools, views: CFG.views, viewSet: "air", leftAct: "bomb", firstSlot: 1, mobileSlot: 5,
			gun: GUNS.vulcan, muzzles: [[-0.25, -0.1, 4.7], [0.25, -0.1, 4.7]],
			guide: [`ステルス戦闘機に搭乗しました。${AIR_KEYS}`, "左クリック 爆弾（長押しで連続。赤い輪の所に落ちる）   右クリック長押し 機銃   X 追尾ミサイル   R フレア   V 視点   F 降りる"],
		}],
	},
	attacker: {
		name: "対地攻撃機", noun: "対地攻撃機", command: "!jet attacker", group: "jet", scale: CFG.attacker.scale, hp: CFG.attacker.hp, modes: airModes(CFG.attacker),
		stock: { fuel: CFG.attacker.fuelSec, gun: CFG.attacker.gunLoad, missile: CFG.attacker.missileLoad, bomb: CFG.attacker.clusterLoad },
		parts: ATTACKER_PARTS, parkedY: 0.62, core: [0, 0, 0],
		hit: [{ at: [0, 0.3, 0], half: [1.4, 0.9, 4.2] }, { at: [0, -0.2, 0.3], half: [4.7, 0.4, 1] }, { at: [0, 0.4, -3.5], half: [2, 0.9, 0.8] }],
		exhausts: [[0.92, 0.72, -2.9], [-0.92, 0.72, -2.9]], wingtips: [[4.7, -0.2, -0.4], [-4.7, -0.2, -0.4]], tailAt: [0, 0.6, -3],
		missile: WEAPONS.antiTank, missileAt: [2.6, -0.5, 0.8], bomb: WEAPONS.cluster, bombAt: [0, -0.9, 0], flare: AIR_FLARE, exits: [[1.8, 0, 2.4]],
		crew: [{
			role: "操縦士", seat: [0, 0.42, 1.95], tools: ATTACKER_TOOLS, views: CFG.views, viewSet: "air", leftAct: "bomb", firstSlot: 1, mobileSlot: 5,
			gun: GUNS.gatling, muzzles: [[0, -0.3, 4.4]],
			guide: [`対地攻撃機に搭乗しました。${AIR_KEYS}`, "左クリック クラスター爆弾（赤い輪の所に落ちる）   右クリック長押し ガトリング砲   X 追尾ミサイル   R フレア   V 視点   F 降りる"],
		}],
	},
	transport: {
		name: "輸送機", noun: "輸送機", command: "!transport", group: "transport", scale: CFG.transport.scale, hp: CFG.transport.hp, modes: airModes(CFG.transport),
		stock: { fuel: CFG.transport.fuelSec },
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
		stock: { cannon: CFG.tank.cannonLoad, gun: CFG.tank.coaxLoad, mg: CFG.tank.mgLoad },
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
				gun: GUNS.heavy, ammo: "mg", muzzles: [[0, 0.02, 1.9]], gunMount: "mg",
				guide: ["戦車の車長席に乗りました。クリック長押しで、見ている方向へ重機関銃を撃てます。V 視点   F 降りる"],
			},
		],
	},
	lightTank: {
		name: "軽戦車", noun: "軽戦車", command: "!tank light", group: "tank", ground: true, scale: 1, hp: CFG.lightTank.hp, bulletMult: CFG.lightTank.bulletDamageMult,
		stock: { cannon: CFG.lightTank.cannonLoad, gun: CFG.lightTank.coaxLoad },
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
// 機銃は右クリックで撃つので、ボタンはスマホにだけ出す
const buttonsFor = ({ ground, fixed, flare, bomb }, index, mobile) => {
	const drives = index === 0 && !fixed
	return [
		...(drives ? [
			rideButton("forward", "arrow-up", ground ? "前へ" : "全速"),
			rideButton("back", "caret-down", ground ? "後ろへ" : "減速・停止"),
			rideButton("left", "arrow-left", "左へ"),
			rideButton("right", "arrow-right", "右へ"),
			...(ground ? [] : [rideButton("up", "arrow-up-from-line", "上昇")]),
			...(bomb && mobile ? [rideButton("gun", "Ammo", "機銃")] : []),
			...(bomb ? [rideButton("missile", "Siege Core", "ミサイル")] : []),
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
	prompts.delete(id)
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
// MODERN WARFARE があれば、言語の切り替えはあちらに任せる。無いときは、ここから下の同じしくみで訳す。訳は最後の TEXTS にある
const hasWarLanguage = () => typeof globalThis.localizeWar === "function"
const LANGS = { ja: "日本語", en: "English" }
const DB_LANG = "war_lang" // MODERN WARFARE と同じ保存先
const languages = new Map() // プレイヤーのID -> 選んだ言語。まだ選んでいなければ null
const chosenLang = (pid) => {
	if (!languages.has(pid)) {
		const saved = String(safe(() => api.getPlayerDbValue(pid, DB_LANG), "") || "")
		languages.set(pid, Object.prototype.hasOwnProperty.call(LANGS, saved) ? saved : null)
	}
	return languages.get(pid)
}
const langOf = (pid) => chosenLang(pid) || CFG.language
const JAPANESE = /[\u3040-\u30ff\u4e00-\u9fff]/
// 訳の見出しの {0} は何にでも、{0#} は数にだけ当てはまる。文字の多い見出しから順に試す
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
let dictionary = null // 英語の辞書。初めて使うときに作る
const translateText = (lang, text) => {
	if (lang === "ja" || !JAPANESE.test(text)) {
		return text
	}
	const { exact, patterns, done } = (dictionary = dictionary || createDictionary(TEXTS.en))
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
const localize = (pid, value) => (hasWarLanguage() ? globalThis.localizeWar(pid, value) : translate(langOf(pid), value))
// 「右クリックで乗る」の文字。見る人の言語に合わせて、別々に送る
const prompts = new Map() // 部品のID -> 文字
const showPromptTo = (pid, id) => safe(() => api.setOtherEntitySetting(pid, id, "interactionPrompt", localize(pid, prompts.get(id))))
const setPrompt = (id, text) => {
	if (typeof globalThis.setWarLabel === "function") {
		globalThis.setWarLabel(id, "interactionPrompt", text)
		return
	}
	prompts.set(id, text)
	api.setTargetedPlayerSettingForEveryone(id, "interactionPrompt", translate(CFG.language, text), true)
	api.getPlayerIds().filter((pid) => langOf(pid) !== CFG.language).forEach((pid) => showPromptTo(pid, id))
}
// 入ってきた人に、選んである言語で出し直す。まだ選んでいなければ、切り替え方を知らせる
const greetInLanguage = (pid) => {
	if (langOf(pid) !== CFG.language) {
		prompts.forEach((_, id) => showPromptTo(pid, id))
	}
	if (!chosenLang(pid)) {
		safe(() => api.sendMessage(pid, "Language: type !lang to switch to English / 言語は !lang で切り替えられます", { color: "#8fd3ff" }))
	}
}
const chooseLanguage = (pid, lang) => {
	languages.set(pid, lang)
	safe(() => api.setPlayerDbValue(pid, DB_LANG, lang))
	prompts.forEach((_, id) => showPromptTo(pid, id))
	globalThis.refreshRideTexts(pid)
	say(pid, "表示を日本語にしました", "#8fe388")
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
const TAG_COLORS = { red: "rgba(150, 30, 30, 0.75)", blue: "rgba(30, 70, 160, 0.75)" }
// 真ん中あたりにある、いちばん高い部品。動く砲身と機銃は選ばない
const highestPart = (type) => {
	const heights = type.parts.map(({ pos, size, mount }) =>
		(mount === "gun" || mount === "mg" || Math.abs(pos[0]) > 1 || Math.abs(pos[2]) > 2.5 ? -Infinity : pos[1] + (mount ? type.mountAt[mount][1] : 0) + size[1] / 2))
	return heights.indexOf(Math.max(...heights))
}
const createVehicle = (type, { owner, team, center, yaw, tops, parkedUntil }) => {
	const jet = {
		type,
		owner,
		team,
		crew: new Array(type.crew.length).fill(null),
		pilot: null, // 操縦席にいる人のID
		state: "parked",
		hp: type.hp,
		stock: { ...type.stock },
		tagPart: highestPart(type), // 名札を付ける部品
		tagId: null,
		tagTexts: new Map(), // 見る人のID -> いま見せている名札
		supplying: false, // 補給しているところか
		fuelNotice: 0, // 燃料の知らせをどこまで出したか（1 残り少ない、2 燃料切れ）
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
		customButtons: localize(pid, buttonsFor(type, index, mobile)),
		...Object.fromEntries(turnOff.map((key) => [key, false])),
	})
	giveTools(pid, crew)
	api.setSelectedInventorySlotI(pid, firstSlot)
	altInput.set(pid, { at: now, slot: firstSlot })
	safe(() => api.setPlayerPose(pid, crew.exposed ? "standing" : "sitting"))
	setView(m, (lastView.get(pid) || {})[crew.viewSet] || 0)
	showJetTo(m, !isCockpit(m))
	showBody(m, false)
	crew.guide.forEach((line) => say(pid, line))
	if (type.stock && (index === 0 || crew.gun)) {
		say(pid, `${type.ground ? "弾" : crew.gun ? "燃料と弾" : "燃料"}には限りがあります。${isWarOn(jet) ? "自陣に" : "地上で止まって"}${CFG.resupplySec}秒ほどいると、満タンになります`)
	}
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
		api.setClientOption(pid, "customButtons", localize(pid, buttonsFor(m.jet.type, m.index, m.mobile)))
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
		// 体はいつもまっすぐ立つので、機体が傾いたり揺れたりすると外へはみ出す。中に座る席では、本人の画面でも隠す
		safe(() => api.setPlayerOpacityForOnePlayer(m.pid, m.pid, visible || m.crew.exposed ? 1 : 0))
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
// --- 燃料と弾 ---
const isWarOn = (jet) => typeof askWar("canWarResupply", jet.team, jet.center) === "boolean"
const isOut = (jet, key) => jet.stock[key] !== undefined && jet.stock[key] < 1
const useOne = (jet, key) => {
	if (jet.stock[key] !== undefined) {
		jet.stock[key]--
	}
}
const isOutOfFuel = (jet) => jet.stock.fuel !== undefined && jet.stock.fuel <= 0
const sayOut = (m, label, now) => {
	if (now >= (m.outNoticeAt || 0)) {
		m.outNoticeAt = now + 3000
		say(m.pid, `${label}の弾が切れました。${isWarOn(m.jet) ? "自陣に戻る" : "地上で止まる"}と補給されます`, "#ffcf6b")
	}
}
const gunName = (crew) => crew.tools.find((tool) => tool.act === "gun").name
// 自陣にいる間は、燃料と弾を少しずつ満タンまで戻す
const SUPPLY_TICKS = 5
const resupply = (jet, now, dt) => {
	const full = jet.type.stock
	if (!full || jet.state === "wreck" || tickCount % SUPPLY_TICKS !== 0) {
		return
	}
	const pilot = jet.pilot
	const flying = !jet.type.ground && jet.state === "active" && !jet.hold && isAirborne(jet)
	const war = askWar("canWarResupply", jet.team, jet.center)
	const atDepot = typeof war === "boolean" ? war : jet.speed < 1 && (!flying || blockDistance(jet.center, [0, -1, 0], 4) >= 0)
	const lacking = Object.keys(full).filter((key) => jet.stock[key] < full[key])
	if (atDepot) {
		lacking.forEach((key) => (jet.stock[key] = Math.min(full[key], jet.stock[key] + (full[key] * dt * SUPPLY_TICKS) / CFG.resupplySec)))
		if (jet.supplying && lacking.length === 0) {
			crewOf(jet).forEach((m) => say(m.pid, "補給が終わりました", "#8fe388"))
		}
	} else if (flying) {
		const { modes } = jet.type
		const burn = jet.speed < 1 ? 0.5 : jet.speed > (modes[1].speed + modes[2].speed) / 2 ? 2 : 1
		jet.stock.fuel = Math.max(0, jet.stock.fuel - burn * dt * SUPPLY_TICKS)
	}
	jet.supplying = atDepot && lacking.length > 0
	if (full.fuel) {
		const level = jet.stock.fuel <= 0 ? 2 : jet.stock.fuel < full.fuel * 0.25 ? 1 : 0
		if (level > jet.fuelNotice && pilot && !atDepot) {
			say(pilot, level === 2 ? "燃料が切れました。ゆっくり降下します" : "燃料が残り少なくなりました。自陣に戻って補給してください", "#ff8f8f")
			safe(() => api.playSound(pilot, "beep", 0.5, 1.2))
		}
		jet.fuelNotice = level
	}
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
	const ammo = crew.ammo || "gun"
	if (isOut(jet, ammo)) {
		sayOut(m, gunName(crew), now)
		return
	}
	useOne(jet, ammo)
	m.barrel = (m.barrel + 1) % muzzles.length
	const muzzle = pointOn(jet, muzzles[m.barrel], gunMount)
	const dir = jitter(limitElevation(jet, aimFrom(m, muzzle, gun)), gun.spread)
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
	if (isOut(jet, "missile")) {
		sayOut(m, missile.label, now)
		return
	}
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
		useOne(jet, "missile")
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
	if (isOut(jet, "cannon")) {
		sayOut(m, shell.label, now)
		return
	}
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
	const aimed = dot(wanted, barrel) > 0.96 ? wanted : barrel
	const dir = limitElevation(jet, aimed)
	const flightTime = len(sub(target, muzzle)) / shell.speed
	const vel = dir.map((v) => v * shell.speed)
	if (dir === aimed) {
		vel[1] += (shell.gravity * flightTime) / 2
	}
	const shot = launch(m, shell, muzzle, vel, now)
	if (!shot) {
		return
	}
	useOne(jet, "cannon")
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
	const { jet } = m
	const { bomb, bombAt } = jet.type
	if (isOut(jet, "bomb")) {
		sayOut(m, bomb.label, now)
		return
	}
	if (now < jet.bombReadyAt) {
		return
	}
	jet.bombReadyAt = now + bomb.cooldownMs
	const from = pointOn(jet, bombAt)
	const shot = launch(m, bomb, from, bombVelocity(m, from), now)
	if (shot) {
		useOne(jet, "bomb")
		sound("carDoorOpen", 0.6, 0.8, shot.pos, 50)
	} else {
		jet.bombReadyAt = now + 1000 // 上限の知らせを何度も出さない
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
	} else if (key === "missile") {
		fireMissile(m, now)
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
	const dry = isOutOfFuel(jet)
	const landing = jet.height < 4 && (dry || (!m.keys.has("forward") && api.isPlayerCrouching(m.pid)))
	const slower = m.keys.has("back") || landing
	const faster = !slower && !dry && m.keys.has("forward")
	if (CFG.autoCruise && !jet.cruising && now >= jet.takeoffUntil) {
		jet.cruising = true
		jet.throttle = Math.max(jet.throttle, modes[1].speed)
	}
	jet.braking = slower
	const target = slower ? 0 : faster ? top : dry ? Math.min(jet.throttle, modes[1].speed * 0.6) : jet.throttle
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
	const climb = (m.keys.has("up") && !dry ? 1 : 0) - (api.isPlayerCrouching(m.pid) ? 1 : 0)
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
		climb = isOutOfFuel(jet) ? climb : 18
		const slow = clamp((gap - 5) / (speed * 0.7), 0.1, 1)
		want[0] *= slow
		want[2] *= slow
	}
	// 少し先の足元。下降のキーを押している間は、着陸や低空飛行のために降りさせる
	if (!api.isPlayerCrouching(m.pid) && !isOutOfFuel(jet)) {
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
	} else if (isOutOfFuel(jet)) {
		want[1] = Math.min(want[1], -4) // 滑空しながら降りる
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
	if (CFG.bombSight && tickCount % 4 === 0 && jet.type.bomb && !isOut(jet, "bomb") && isAirborne(jet)) {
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

// 戦車の武器を向けられる、いちばん上の角度。坂では、坂に沿って撃てる所まで上がる
const maxElevation = (jet, dir) => {
	const top = [jet.mat[1], jet.mat[4], jet.mat[7]] // 車体の真上の向き
	const flat = Math.hypot(dir[0], dir[2]) || 1
	const slope = Math.atan2(-(top[0] * dir[0] + top[2] * dir[2]) / flat, top[1])
	return Math.max(jet.type.drive.maxElevation * DEG, slope)
}
// 戦車の武器の向きを、上へ向けられる角度までに抑える。航空機と固定砲台には、この制限は無い
const limitElevation = (jet, dir) => {
	if (!jet.type.drive) {
		return dir
	}
	const limit = maxElevation(jet, dir)
	if (Math.asin(clamp(dir[1], -1, 1)) <= limit) {
		return dir
	}
	const flat = Math.hypot(dir[0], dir[2])
	const ahead = flat > 0.001 ? [dir[0] / flat, dir[2] / flat] : [Math.sin(jet.yaw), Math.cos(jet.yaw)]
	return [ahead[0] * Math.cos(limit), Math.sin(limit), ahead[1] * Math.cos(limit)]
}
// 視線が、武器を向けられる角度より上を向いているか
const looksTooHigh = ({ jet, pid }) => {
	const dir = norm(api.getPlayerFacingInfo(pid).dir, jet.forward)
	return limitElevation(jet, dir) !== dir
}

// 車体から見た、乗員の視線の角度
const lookFrom = (jet, m) => {
	const d = matTVec(jet.mat, limitElevation(jet, norm(api.getPlayerFacingInfo(m.pid).dir, jet.forward)))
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

// しばらく撃たれていない固定砲台を、少しずつ直す。戦車は直らない
const repairTurret = (jet, now) => {
	if (tickCount % 20 === 0 && jet.hp < jet.type.hp && now - (jet.hurtAt || 0) > CFG.turret.repairDelayMs) {
		jet.hp = Math.min(jet.type.hp, jet.hp + CFG.turret.repairPerSec)
	}
}
const tickTank = (jet, now, dt) => {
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
	repairTurret(jet, now)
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
const loadRow = (jet, key, label) => [`${label}  残り ${Math.floor(jet.stock[key])} / ${jet.type.stock[key]}`, isOut(jet, key) ? "#ff7b7b" : GOOD]
// 残りの数と、次に撃てるまでの時間を1行にまとめる
const shotRow = (jet, key, label, readyAt, now) =>
	(isOut(jet, key) ? [`${label}  弾切れ`, "#ff7b7b"] : readyRow(`${label} ${Math.floor(jet.stock[key])}/${jet.type.stock[key]}`, readyAt, now))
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
		const fuel = jet.stock.fuel / jet.type.stock.fuel
		rows.push([`燃料  ${Math.ceil(fuel * 100)}%`, fuel > 0.5 ? GOOD : fuel > 0.25 ? "#ffd86b" : "#ff7b7b"])
		if (jet.supplying) {
			rows.push(["補給中", GOOD])
		}
		if (jet.type.stock.gun) {
			rows.push(loadRow(jet, "gun", gunName(m.crew)))
		}
		const locked = missile ? lockTarget(m) : null
		if (locked) {
			rows.push([`ロックオン  ${locked.type.noun}`, "#ff9a4d"])
		}
		if (missile) {
			rows.push(shotRow(jet, "missile", missile.label, jet.missileReadyAt, now))
		}
		if (bomb) {
			rows.push(loadRow(jet, "bomb", bomb.label))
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
	if (index === 0) {
		rows.push(shotRow(jet, "cannon", cannon.shell.label, jet.cannonReadyAt, now))
	} else if (!jet.pilot) {
		rows.push(["操縦手がいません", WARN])
	}
	rows.push(loadRow(jet, m.crew.ammo || "gun", gunName(m.crew)))
	if (jet.supplying) {
		rows.push(["補給中", GOOD])
	}
	rows.push(flareRow(jet, now))
	if (looksTooHigh(m)) {
		rows.push(["これより上は撃てません", WARN])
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

// 味方の戦車や航空機の上に、名札を出す。敵には出さず、乗っている本人にも出さない
const updateVehicleTag = (jet) => {
	const { type, team } = jet
	const part = jet.parts[jet.tagPart]
	if (!team || type.fixed || !part || tickCount % 10 !== 0) {
		return
	}
	const old = jet.tagId === part.id ? jet.tagTexts : new Map()
	const count = crewOf(jet).length
	const label = {
		backgroundColor: TAG_COLORS[team],
		content: [{ str: `味方の${type.noun}`, style: { color: "#ffffff" } }],
		subtitle: [count > 0 ? { str: `乗員  ${count}/${type.crew.length}人`, style: { color: "#e8e8e8" } } : { str: "空席", style: { color: GOOD } }],
	}
	const texts = new Map()
	for (const id of api.getPlayerIds()) {
		const ally = jet.state !== "wreck" && isAllyJet(id, jet) && !jet.crew.some((m) => m && m.pid === id)
		const shown = ally ? localize(id, label) : null
		const text = shown ? JSON.stringify(shown) : ""
		if (text !== (old.get(id) || "")) {
			safe(() => api.setOtherEntitySetting(id, part.id, "nameTagInfo", shown))
		}
		texts.set(id, text)
	}
	Object.assign(jet, { tagId: part.id, tagTexts: texts })
}

const tickJet = (jet, now, dt) => {
	updateVehicleTag(jet)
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
		resupply(jet, now, dt)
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

if (!hasWarLanguage()) {
	COMMANDS["!lang"] = (pid, now, word) => {
		const lang = word === "" ? (langOf(pid) === "ja" ? "en" : "ja") : Object.keys(LANGS).find((key) => key === word || LANGS[key].toLowerCase() === word)
		if (lang) {
			chooseLanguage(pid, lang)
		} else {
			say(pid, "!lang ja 日本語   !lang en English")
		}
	}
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
	if (Object.prototype.hasOwnProperty.call(COMMANDS, name) && extra === undefined && (word === "" || ["!jet", "!tank", "!lang"].includes(name))) {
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
	if (!hasWarLanguage()) {
		greetInLanguage(playerId)
	}
})

const prevLeave = existing(typeof onPlayerLeave === "undefined" ? null : onPlayerLeave)
onPlayerLeave = mark((playerId, serverIsShuttingDown) => {
	safe(() => onLeave(playerId))
	languages.delete(playerId)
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
		"左クリック 爆弾（長押しで連続。赤い輪の所に落ちる）   右クリック長押し 機銃   X 追尾ミサイル   R フレア   V 視点   F 降りる": "Left-click bombs (hold; they land on the red ring)   Hold right-click gun   X homing missile   R flares   V view   F exit",
		"対地攻撃機に搭乗しました。{0}": "You are flying the Attack Jet. {0}",
		"左クリック クラスター爆弾（赤い輪の所に落ちる）   右クリック長押し ガトリング砲   X 追尾ミサイル   R フレア   V 視点   F 降りる": "Left-click cluster bombs (they land on the red ring)   Hold right-click gatling gun   X homing missile   R flares   V view   F exit",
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
		"表示を日本語にしました": "Language set to English", "!lang ja 日本語   !lang en English": "!lang ja Japanese   !lang en English",
		"乗り物や砲台に乗っていません": "You are not in a vehicle or turret",
		"敵チームの{0}は使えません": "You cannot use the enemy's {0}", "敵チームの{0}には乗れません": "You cannot board the enemy's {0}",

		// --- 戦闘 ---
		"{0}が破壊されました": "{0} destroyed",
		"敵の{0}を破壊しました": "You destroyed an enemy {0}", "敵の{0}を撃破しました": "You destroyed an enemy {0}", "敵機を撃墜しました": "You shot down an enemy aircraft",
		"無人の{0}を破壊しました": "You destroyed an empty {0}",
		"同時に飛ばせるミサイルと爆弾の上限に達しています": "Too many missiles and bombs are in the air",
		"{0}再装填中 残り {1#}秒": "{0} reloading: {1}s", "{0}を装填中 残り {1#}秒": "{0} loading: {1}s", "{0}準備中 残り {1#}秒": "{0} recharging: {1}s",
		"{0}の弾が切れました。{1}と補給されます": "Out of ammo: {0}. {1} to resupply", "自陣に戻る": "Return to your base", "地上で止まる": "Stop on the ground",
		"{0}には限りがあります。{1}{2#}秒ほどいると、満タンになります": "Limited supply: {0}. {1} for about {2}s to refill", "弾": "ammo", "燃料と弾": "fuel and ammo", "燃料": "fuel", "自陣に": "Stay at your base", "地上で止まって": "Stop on the ground",
		"補給が終わりました": "Resupplied", "燃料が切れました。ゆっくり降下します": "Out of fuel. You are gliding down", "燃料が残り少なくなりました。自陣に戻って補給してください": "Low fuel. Return to your base to refuel",
		"燃料  {0#}%": "Fuel  {0}%", "補給中": "Resupplying", "{0}  弾切れ": "{0}  EMPTY", "{0} {1#}/{2#}": "{0} {1}/{2}", "味方の{0}": "Friendly {0}", "空席": "Empty",

		// --- 右側の表示 ---
		"主砲": "Main Gun", "ミサイル": "Missile",
		"低速": "Slow", "巡航": "Cruise", "全速": "Full speed", "搭乗待ち": "Boarding", "減速中": "Slowing", "停止中": "Stopped",
		"{0}  READY": "{0}  READY", "{0}CT  READY": "{0} CD  READY", "{0}  {1#}秒": "{0}  {1}s", "{0}CT  {1#}秒": "{0} CD  {1}s", "{0}CT  作動中": "{0}  ACTIVE",
		"{0}HP  {1#} / {2#}": "{0} HP  {1} / {2}", "{0}  残り {1#} / {2#}": "{0}  {1} / {2} left",
		"搭乗人数  {0}人": "Aboard  {0}", "乗員  {0}人": "Crew  {0}",
		"速度  {0#}  {1}": "Speed  {0}  {1}", "速度  {0#} / {1#}": "Speed  {0} / {1}", "速度  {0#} / {1#}  ブレーキ": "Speed  {0} / {1}  Brake", "速度  {0#} / {1#}  自動前進": "Speed  {0} / {1}  Auto-drive",
		"発進・加速  Wキー": "Go / boost  W key", "ロックオン  {0}": "Lock-on  {0}", "高度  {0#}": "Altitude  {0}", "視点  {0}": "View  {0}",
		"空挺降下  Fキー": "Airdrop  F key", "離陸  Wキー": "Take off  W key", "空挺降下  乗客 {0#}人が降下できます": "Airdrop  {0} passenger(s) ready",
		"操縦手がいません": "No driver", "これより上は撃てません": "Cannot aim any higher", "離れる  Fキー": "Leave  F key",
		"35mm対空機関砲  航空機に特効": "35mm Anti-Air Cannon  strong vs aircraft", "重機関銃  歩兵の足止め向け": "Heavy Machine Gun  strong vs infantry",
	},
}
globalThis.getWarVehicleTexts = (lang) => TEXTS[lang] || {}
})()
