// modern_warfare.js と jet_fighter.js をつなげて縮め、World Code に貼る all_in_one.js を作る
// 使い方 : npm install --no-save terser acorn のあとに node build.js
// 設定（CFG）は、貼ったあとでも書き換えられるよう、説明付きの元の形で残す
const fs = require("fs")
const path = require("path")
const acorn = require("acorn")
const { minify_sync } = require("terser")

const MARK = '"@@CFG@@"'
// 新しい書き方に変えられるとゲーム内で動かないおそれがあるので、式の書き換え（compress）は使わず、名前と空白だけを縮める
const OPTIONS = { compress: false, mangle: { reserved: ["CFG"] }, format: { comments: false, keep_quoted_props: true, max_line_len: 400 } }

const shrink = (file) => {
	const src = fs.readFileSync(path.join(__dirname, file), "utf8")
	const statements = acorn.parse(src, { ecmaVersion: "latest" }).body.flatMap((node) => (node.expression && node.expression.callee ? node.expression.callee.body.body : []))
	const config = statements.find((node) => node.type === "VariableDeclaration" && node.declarations[0].id.name === "CFG").declarations[0].init
	const parts = minify_sync(src.slice(0, config.start) + MARK + src.slice(config.end), OPTIONS).code.split(MARK)
	if (parts.length !== 2) {
		throw new Error(file + " の CFG を見つけられません")
	}
	const header = src.slice(0, src.indexOf("\n;(() => {") + 1)
	return header + ";" + parts[0].replace(/^;+/, "") + src.slice(config.start, config.end) + parts[1]
}

const note = "// このファイルは build.js で縮めたもの。設定は、2か所ある CFG の中だけを書き換える\n"
const out = note + ["modern_warfare.js", "jet_fighter.js"].map(shrink).join("\n\n") + "\n"
fs.writeFileSync(path.join(__dirname, "all_in_one.js"), out)
console.log(`all_in_one.js ${out.length}文字`)
