// キャラクターの追加・編集はここだけ。並び順 = 表示順。
// image に画像パス（例 "images/alpha.png"）を入れると絵文字の代わりに表示
const defaultLabels = ["パワー","スピード","テクニック","防御","運"];
const titles = ["紅蓮の剣士","不動の盾","炎の申し子","月下の影","雷光","氷原の守人","竜を継ぐ者","花霞"];
const defaults = [
  ["alpha","ALPHA","⚔️","#e0605a"],["bravo","BRAVO","🛡️","#5a8de0"],
  ["charlie","CHARLIE","🔥","#f08a3c"],["delta","DELTA","🌙","#9b7be8"],
  ["echo","ECHO","⚡","#e8c84a"],["foxtrot","FOXTROT","❄️","#6fd0e8"],
  ["golf","GOLF","🐉","#4fbf83"],["hotel","HOTEL","🌸","#ea83b0"]
].map(([id,name,emoji,color], i) => ({ title: titles[i], stats: [0,1,2,3,4].map(k => 3 + (i*3 + k*5) % 8), id, name, emoji, color, image: "", desc: `Character ${name}` }));
